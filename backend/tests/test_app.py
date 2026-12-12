import io
import json
import pytest
import httpx
from fastapi.testclient import TestClient
from pypdf import PdfWriter
from backend import main, ai
from backend.models import Course, GeneratedCourse, Settings

SOURCE = 'Water follows a cycle. First water evaporates, then it condenses into clouds, and finally precipitation returns it to the ground.'
COURSE = {
    'title': 'The water cycle', 'summary': 'Explore how water moves.', 'subject': 'Science',
    'scenes': [
        {'id': 'choose', 'type': 'decision', 'title': 'What comes next?', 'objective': 'Choose the step after evaporation.',
         'explanation': 'Water vapor condenses.', 'hint': 'Think of clouds.', 'quote': 'then it condenses into clouds',
         'context': 'Water has evaporated. What happens next?', 'options': [
             {'id': 'yes', 'text': 'Condensation', 'correct': True, 'feedback': 'Correct: clouds form.'},
             {'id': 'no', 'text': 'No change', 'correct': False, 'feedback': 'Water continues to cycle.'}]},
        {'id': 'order', 'type': 'sort', 'title': 'Order the cycle', 'objective': 'Order these steps.',
         'explanation': 'Evaporation, condensation, precipitation.', 'hint': 'Start at the surface.', 'quote': 'invented quotation',
         'items': [{'id': 'a', 'text': 'Evaporation'}, {'id': 'b', 'text': 'Condensation'}, {'id': 'c', 'text': 'Precipitation'}],
         'correct_order': ['a', 'b', 'c']}
    ]
}
LEGACY_COURSE = json.loads(json.dumps(COURSE))
COURSE['learning_goals'] = ['Explain how cooling changes water vapor.', 'Apply the water cycle to a new setting.']
COURSE['scenes'][0].update(
    phase='guided',
    introduction='Water moves between the ground and atmosphere. Heating and cooling help explain its changes.',
    worked_example='On a cool lid above warm water, vapor cools and becomes droplets. The droplets are liquid, not newly created water.')
COURSE['scenes'][1]['phase'] = 'practice'
COURSE['scenes'].append({
    'id': 'transfer', 'type': 'recall', 'phase': 'transfer', 'title': 'Explain a new case',
    'objective': 'Apply condensation to a new setting.', 'question': 'Why might droplets form outside a cold glass on a humid day?',
    'reference_answer': 'Water vapor in the surrounding air cools near the glass and condenses into liquid droplets.',
    'checkpoints': ['Identify vapor in the surrounding air.', 'Connect cooling to condensation.'],
    'explanation': 'Droplets can come from surrounding vapor, rather than from inside the glass. Cooling causes condensation.',
    'hint': 'Consider where the water was before the droplets appeared.', 'quote': ''})
COURSE['scenes'].insert(2, dict(COURSE['scenes'][-1], id='teach', phase='practice',
    title='Teach Wonder', question='Explain to a beginner why a bathroom mirror fogs up.',
    teach_back_question='What happens on a warmer surface?', quote='then it condenses into clouds'))
for activity in COURSE['scenes']:
    activity['goal_indices'] = [0, 1]
    activity['support'] = ['Water changes state.', 'Compare the temperatures.', 'Warm breath condenses on a cold mirror.']
COURSE['review_items'] = [dict(COURSE['scenes'][0], id='review', phase=None, goal_indices=[0],
                               title='Morning dew', introduction='', worked_example='', support=[],
                               context='Water vapor cools into droplets on grass overnight. Which change occurred?',
                               explanation='Vapor became liquid on cool grass.', quote='',
                               checkpoints=['Identify the change of state.'])]
SETTINGS = {'base_url': 'https://provider.example/v1', 'model': 'example-model', 'api_key': 'secret-test-key', 'json_mode': True}


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(main, 'DB_PATH', tmp_path / 'test.sqlite3')
    with TestClient(main.app) as c:
        yield c


@pytest.fixture
def mock_ai(monkeypatch):
    async def fake(settings, messages, structured=False):
        assert settings.api_key.get_secret_value() == 'secret-test-key'
        return json.dumps(COURSE) if structured else 'Clouds form through condensation.'
    monkeypatch.setattr(ai, 'complete', fake)
    monkeypatch.setattr(main, 'complete', fake)


def generate(client, **kwargs):
    return client.post('/api/generate', json={'source': SOURCE, 'source_name': 'Science notes', 'source_kind': 'text', 'settings': SETTINGS, 'language': 'en', **kwargs})


def test_generation_citations_and_persistence(client, mock_ai):
    response = generate(client)
    assert response.status_code == 200
    project = response.json()
    assert project['course']['scenes'][0]['quote'] == 'then it condenses into clouds'
    assert project['course']['scenes'][1]['quote'] == ''
    assert 'secret-test-key' not in json.dumps(client.get('/api/projects').json())
    project['progress']['completed'] = ['choose']
    project['progress']['answers'] = {'choose': 'yes'}
    assert client.put('/api/projects/' + project['id'], json=project).status_code == 200
    assert client.get('/api/projects').json()[0]['progress']['completed'] == ['choose']
    assert client.delete('/api/projects/' + project['id']).status_code == 200
    assert client.get('/api/projects').json() == []


def test_topic_has_no_source_quotes(client, mock_ai):
    project = generate(client, source_kind='topic').json()
    assert all(s['quote'] == '' for s in project['course']['scenes'])


@pytest.mark.parametrize('source', ['复利', '熵'])
def test_short_topic_can_generate(client, mock_ai, source):
    response = generate(client, source_kind='topic', source=source)
    assert response.status_code == 200
    assert response.json()['source'] == source


@pytest.mark.parametrize('kind,source', [('topic', '   '), ('text', '复利'), ('text', '   123456789   '), ('pdf', 'short')])
def test_insufficient_source_is_rejected(client, mock_ai, kind, source):
    assert generate(client, source_kind=kind, source=source).status_code == 422
    assert client.get('/api/projects').json() == []


def test_source_length_uses_trimmed_content(client, mock_ai):
    response = generate(client, source='   1234567890   ')
    assert response.status_code == 200
    assert response.json()['source'] == '1234567890'


def test_bad_ai_output_is_not_saved(client, monkeypatch):
    async def invalid(*args, **kwargs):
        return '{"title":"broken"}'
    monkeypatch.setattr(ai, 'complete', invalid)
    assert generate(client).status_code == 502
    assert client.get('/api/projects').json() == []


@pytest.mark.parametrize('content', ['{"title":', '```', '```json\n{"title":'])
def test_invalid_generated_json_has_specific_error(client, monkeypatch, content):
    async def invalid(*args, **kwargs):
        return content
    monkeypatch.setattr(ai, 'complete', invalid)
    response = generate(client)
    assert response.status_code == 502
    assert 'valid JSON' in response.json()['detail']
    assert client.get('/api/projects').json() == []


@pytest.mark.parametrize('kind,expected', [
    ('missing', 'scenes.0.decision.hint: Missing required field'),
    ('order', 'scenes.1.sort: Correct order must contain every item exactly once'),
    ('duplicate', 'course: Scene IDs must be unique'),
    ('tag', 'scenes.0: Unsupported interaction type'),
    ('extra', 'scenes.0.decision: Unexpected field'),
])
def test_generated_course_reports_rule_without_model_content(client, monkeypatch, kind, expected):
    course = json.loads(json.dumps(COURSE))
    private = 'private-source-and-key-must-not-appear'
    if kind == 'missing':
        del course['scenes'][0]['hint']
    elif kind == 'order':
        course['scenes'][1]['correct_order'] = ['a', 'a', 'c']
    elif kind == 'duplicate':
        course['scenes'][1]['id'] = 'choose'
    elif kind == 'tag':
        course['scenes'][0]['type'] = private
    else:
        course['scenes'][0][private] = private
    async def invalid(*args, **kwargs):
        return json.dumps(course)
    monkeypatch.setattr(ai, 'complete', invalid)
    response = generate(client)
    assert response.status_code == 502
    assert expected in response.json()['detail']
    assert private not in response.text
    assert 'secret-test-key' not in response.text
    assert client.get('/api/projects').json() == []


def test_markdown_fenced_course_can_generate(client, monkeypatch):
    async def fenced(*args, **kwargs):
        return '```json\n' + json.dumps(COURSE) + '\n```'
    monkeypatch.setattr(ai, 'complete', fenced)
    assert generate(client).status_code == 200


def test_topic_validation_error_uses_requested_language(client, monkeypatch):
    async def invalid(*args, **kwargs):
        return '{"title":"KV cache"}'
    monkeypatch.setattr(ai, 'complete', invalid)
    response = generate(client, source='kv-cache', source_kind='topic', language='zh',
                        settings={**SETTINGS, 'model': 'openrouter/free'})
    assert response.status_code == 502
    assert 'summary: 缺少必填字段' in response.json()['detail']
    assert 'secret-test-key' not in response.text


def test_tutor_context_and_missing_scene(client, mock_ai):
    project = generate(client).json()
    payload = {'settings': SETTINGS, 'project': project, 'scene_id': 'choose', 'question': 'Why?', 'language': 'en'}
    response = client.post('/api/chat', json=payload)
    assert response.status_code == 200
    assert 'condensation' in response.json()['answer']
    payload['scene_id'] = 'missing'
    assert client.post('/api/chat', json=payload).status_code == 404


def test_no_secret_in_validation_errors(client):
    invalid = {**SETTINGS, 'base_url': 'bad-url'}
    response = client.post('/api/test-connection', json=invalid)
    assert response.status_code == 422
    assert 'secret-test-key' not in response.text


def test_foreign_origin_is_rejected(client):
    assert client.post('/api/test-connection', json=SETTINGS, headers={'Origin': 'https://evil.example'}).status_code == 403


def test_invalid_progress_rejected(client, mock_ai):
    project = generate(client).json()
    project['progress']['completed'] = ['nonexistent']
    assert client.put('/api/projects/' + project['id'], json=project).status_code == 422


def test_bad_sort_order_rejected():
    course = json.loads(json.dumps(COURSE))
    course['scenes'][1]['correct_order'] = ['a', 'a', 'c']
    with pytest.raises(ValueError):
        Course.model_validate(course)


def test_unreachable_experiment_rejected():
    scene = {'id': 'exp', 'type': 'experiment', 'title': 'Test', 'objective': 'Test', 'explanation': 'Test',
             'hint': 'Test', 'quote': '', 'variable': 'x', 'unit': '', 'result_label': 'y', 'result_unit': '',
             'min': 0, 'max': 10, 'step': 3, 'points': [{'x': 0, 'y': 0}, {'x': 10, 'y': 10}], 'target_min': 4, 'target_max': 5}
    with pytest.raises(ValueError):
        Course.model_validate({**COURSE, 'scenes': [scene, COURSE['scenes'][0]]})
    scene.update(target_min=6, target_max=7)
    assert Course.model_validate({**COURSE, 'scenes': [scene, COURSE['scenes'][0]]})


def test_legacy_course_can_still_be_saved(client):
    project = {'id': 'legacy', 'source': SOURCE, 'source_name': 'Old notes', 'source_kind': 'text',
               'course': LEGACY_COURSE, 'progress': {}, 'updated_at': ''}
    assert client.put('/api/projects/legacy', json=project).status_code == 200
    assert len(client.get('/api/projects').json()[0]['course']['scenes']) == 2


def test_lesson_does_not_need_an_interaction_type_quota():
    decisions = [dict(LEGACY_COURSE['scenes'][0], id=f'decision-{i}') for i in range(2)]
    assert Course.model_validate({**LEGACY_COURSE, 'scenes': decisions})
    course = json.loads(json.dumps(COURSE))
    course['scenes'][1] = dict(course['scenes'][0], id='practice', phase='practice',
                              introduction='', worked_example='')
    assert GeneratedCourse.model_validate(course)


@pytest.mark.parametrize('problem,expected', [
    ('phases', 'Use guided, practice and transfer phases in order'),
    ('example', 'Guided activities need an introduction and worked example'),
    ('transfer', 'End with a recall activity for independent transfer'),
    ('ambiguous-choice', 'Decision needs exactly one correct answer'),
    ('blank-checkpoint', 'Recall checkpoints must not be blank'),
    ('always-correct', 'Experiment must include a reachable incorrect answer'),
    ('flat-result', 'Experiment must show a changing result'),
])
def test_poor_generated_design_is_not_saved(client, monkeypatch, problem, expected):
    course = json.loads(json.dumps(COURSE))
    if problem == 'phases':
        course['scenes'][2]['phase'] = 'guided'
    elif problem == 'example':
        course['scenes'][0]['worked_example'] = ' '
    elif problem == 'transfer':
        course['scenes'][-1] = dict(course['scenes'][0], id='last', phase='transfer')
    elif problem == 'ambiguous-choice':
        course['scenes'][0]['options'][1]['correct'] = True
    elif problem == 'blank-checkpoint':
        course['scenes'][-1]['checkpoints'][0] = ' '
    else:
        course['scenes'][1] = {
            'id': 'exp', 'type': 'experiment', 'phase': 'practice', 'title': 'Predict an outcome',
            'objective': 'Reach an output of 10.', 'explanation': 'Observe how the output changes.',
            'hint': 'Compare the values.', 'quote': '', 'variable': 'Input', 'unit': '',
            'result_label': 'Output', 'result_unit': '', 'min': 0, 'max': 10, 'step': 3,
            'points': [{'x': 0, 'y': 10}, {'x': 10, 'y': 10 if problem == 'flat-result' else 20}],
            'target_min': 6 if problem == 'flat-result' else 0, 'target_max': 9}
    async def poor_design(*args, **kwargs):
        return json.dumps(course)
    monkeypatch.setattr(ai, 'complete', poor_design)
    response = generate(client)
    assert response.status_code == 502
    assert expected in response.json()['detail']
    assert client.get('/api/projects').json() == []


def test_new_design_and_recall_answer_persist(client, mock_ai):
    project = generate(client).json()
    assert project['course']['learning_goals'] == COURSE['learning_goals']
    assert project['course']['scenes'][0]['worked_example']
    assert project['course']['scenes'][-1]['type'] == 'recall'
    project['progress']['answers']['transfer'] = 'The surrounding vapor cools and condenses.'
    assert client.put('/api/projects/' + project['id'], json=project).status_code == 200
    assert client.get('/api/projects').json()[0]['progress']['answers']['transfer'].startswith('The surrounding vapor')
    assert GeneratedCourse.model_validate(project['course'])


@pytest.mark.parametrize('kind', ['topic', 'text'])
def test_generation_distinguishes_topic_from_source(client, monkeypatch, kind):
    messages = []
    async def capture(settings, sent, structured=False):
        messages.extend(sent)
        return json.dumps(COURSE)
    monkeypatch.setattr(ai, 'complete', capture)
    assert generate(client, source_kind=kind).status_code == 200
    prompt = messages[0]['content']
    assert ('The input is a TOPIC NAME' in prompt) == (kind == 'topic')
    assert ('The input is SOURCE MATERIAL' in prompt) == (kind == 'text')
    assert json.loads(messages[1]['content'])['source_kind'] == kind


def test_pdf_errors(client):
    assert client.post('/api/pdf', files={'file': ('x.pdf', b'not a PDF', 'application/pdf')}).status_code == 400
    writer = PdfWriter()
    writer.add_blank_page(width=100, height=100)
    buf = io.BytesIO(); writer.write(buf)
    response = client.post('/api/pdf', files={'file': ('scan.pdf', buf.getvalue(), 'application/pdf')})
    assert response.status_code == 422
    assert 'OCR' in response.text


def test_pdf_text_extraction(client):
    from pypdf.generic import DecodedStreamObject, DictionaryObject, NameObject
    writer = PdfWriter(); page = writer.add_blank_page(width=300, height=300)
    font = DictionaryObject({NameObject('/Type'): NameObject('/Font'), NameObject('/Subtype'): NameObject('/Type1'), NameObject('/BaseFont'): NameObject('/Helvetica')})
    page[NameObject('/Resources')] = DictionaryObject({NameObject('/Font'): DictionaryObject({NameObject('/F1'): writer._add_object(font)})})
    stream = DecodedStreamObject(); stream.set_data(b'BT /F1 12 Tf 20 200 Td (The water cycle includes evaporation and condensation.) Tj ET')
    page[NameObject('/Contents')] = writer._add_object(stream)
    buf = io.BytesIO(); writer.write(buf)
    response = client.post('/api/pdf', files={'file': ('notes.pdf', buf.getvalue(), 'application/pdf')})
    assert response.status_code == 200
    assert 'evaporation' in response.json()['text']
    assert response.json()['pages'] == 1


def test_provider_request_and_error_redaction(monkeypatch):
    real_client = httpx.AsyncClient
    captured = []
    def handler(request):
        captured.append(request)
        return httpx.Response(200, json={'choices': [{'message': {'content': '{"ok": true}'}}]})
    monkeypatch.setattr(ai.httpx, 'AsyncClient', lambda **kwargs: real_client(transport=httpx.MockTransport(handler)))
    import asyncio
    assert asyncio.run(ai.complete(Settings(**SETTINGS), [{'role': 'user', 'content': 'json'}], True)) == '{"ok": true}'
    assert str(captured[0].url) == 'https://provider.example/v1/chat/completions'
    assert captured[0].headers['authorization'] == 'Bearer secret-test-key'
    assert json.loads(captured[0].content)['response_format'] == {'type': 'json_object'}
    def denied(request):
        return httpx.Response(401, json={'error': 'secret-test-key'})
    monkeypatch.setattr(ai.httpx, 'AsyncClient', lambda **kwargs: real_client(transport=httpx.MockTransport(denied)))
    from fastapi import HTTPException
    with pytest.raises(HTTPException) as caught:
        asyncio.run(ai.complete(Settings(**SETTINGS), []))
    assert 'secret-test-key' not in caught.value.detail


def test_pilot_roundtrip_and_invalid_observations(client):
    course = json.loads(json.dumps(COURSE))
    decision, _, _, recall = course['scenes']
    experiment = dict(decision, id='growth', type='experiment', variable='Time', unit='yr',
                      result_label='Balance', result_unit='CNY', min=0, max=10, step=1,
                      points=[{'x': 0, 'y': 100}, {'x': 10, 'y': 160}], inquiry=[0, 5, 10])
    del experiment['options'], experiment['context']
    course['scenes'].insert(0, experiment)
    recall['teach_back_question'] = 'What would change?'
    review = dict(decision, id='review', checkpoints=['Explain the base'])
    course['review_items'] = [review]
    project = dict(id='pilot', source=SOURCE, source_name='Example', source_kind='example',
                   course=course, progress={'rounds': {'review': {'first': 'yes', 'reason': 'test'}}},
                   updated_at='')
    assert client.put('/api/projects/pilot', json=project).status_code == 200
    saved = client.get('/api/projects').json()[0]
    assert saved['course']['scenes'][0]['inquiry'] == [0, 5, 10]
    assert saved['course']['scenes'][-1]['teach_back_question'] == 'What would change?'
    assert saved['progress']['rounds']['review']['first'] == 'yes'
    assert client.put('/api/projects/pilot', json=saved).status_code == 200
    for invalid in ([0, 4, 10], [0, 1.5, 3], [-1, 0, 1]):
        experiment['inquiry'] = invalid
        assert client.put('/api/projects/pilot', json=project).status_code == 422
    experiment['inquiry'] = [0, 5, 10]
    review['options'][1]['correct'] = True
    assert client.put('/api/projects/pilot', json=project).status_code == 422
    assert client.delete('/api/projects/pilot').status_code == 200
    assert client.get('/api/projects').json() == []


def test_deep_generation_and_minimal_teach_back(client, monkeypatch):
    course = json.loads(json.dumps(COURSE))
    guided = course['scenes'][0]
    guided['diagnostic'] = {'question': 'What happens to warm vapor?', 'options': guided['options']}
    practice = course['scenes'][2]
    calls = []

    async def reply(settings, messages, structured=False):
        calls.append(messages)
        return json.dumps(course) if structured else 'Why does cooling matter?'

    monkeypatch.setattr(ai, 'complete', reply)
    monkeypatch.setattr(main, 'complete', reply)
    project = generate(client, depth='deep', purpose='  Explain condensation  ').json()
    assert project['course']['purpose'] == 'Explain condensation'
    assert project['course']['depth'] == 'deep'
    assert json.loads(calls[0][1]['content'])['depth'] == 'deep'
    assert project['course']['review_items'][0]['goal_indices'] == [0]
    assert project['course']['scenes'][0]['diagnostic']['question'] == 'What happens to warm vapor?'
    body = dict(project=project, settings=SETTINGS, mode='teach_back', scene_id='teach',
                history=[{'role': 'user', 'content': 'private history'}], question='The air cools.')
    assert client.post('/api/chat', json=body).json() == {'answer': 'Why does cooling matter?'}
    assert len(calls[-1]) == 2
    assert json.loads(calls[-1][1]['content']) == {
        'objective': practice['objective'], 'task': practice['question'], 'draft': body['question'],
        'excerpt': practice['quote']}

    async def timeout(*args, **kwargs):
        raise TimeoutError()

    monkeypatch.setattr(main, 'complete', timeout)
    assert client.post('/api/chat', json=body).json() == {'answer': practice['teach_back_question'], 'fallback': True}
    assert client.post('/api/chat', json={**body, 'scene_id': guided['id']}).status_code == 422
    project['progress']['rounds']['teach'] = dict(first='The air cools.', reflection=['missed', 'verify'],
                                                  help_level=3, follow_up_requested=True)
    saved = client.put('/api/projects/' + project['id'], json=project).json()
    assert saved['progress']['rounds']['teach']['reflection'] == ['missed', 'verify']
    assert saved['progress']['rounds']['teach']['help_level'] == 3
    assert client.post('/api/chat', json={**body, 'question': 'A revision'}).status_code == 422


@pytest.mark.parametrize('indices', [[], [0, 0], [2], [-1]])
def test_reject_invalid_goal_mapping(indices):
    course = json.loads(json.dumps(COURSE))
    course['scenes'][0]['goal_indices'] = indices
    with pytest.raises(ValueError):
        GeneratedCourse.model_validate(course)


def test_require_teaching_before_independent_transfer():
    course = json.loads(json.dumps(COURSE))
    course['scenes'][-1]['teach_back_question'] = 'A hint?'
    with pytest.raises(ValueError, match='Missing fixed follow-up'):
        GeneratedCourse.model_validate(course)
    with pytest.raises(ValueError, match='Missing fixed follow-up'):
        GeneratedCourse.model_validate({**COURSE, 'scenes': COURSE['scenes'][:2] + COURSE['scenes'][-1:]})


def test_reject_missing_practice_and_review():
    course = json.loads(json.dumps(COURSE))
    for scene in course['scenes'][1:]:
        scene['goal_indices'] = [0]
    with pytest.raises(ValueError, match='Missing goal coverage'):
        GeneratedCourse.model_validate(course)
    with pytest.raises(ValueError):
        GeneratedCourse.model_validate({**COURSE, 'review_items': []})


def test_depth_and_generation_metrics(client, mock_ai, caplog):
    with caplog.at_level('INFO', logger='uvicorn.error'):
        assert generate(client, depth='deep').status_code == 502
        project = generate(client).json()
    assert project['course']['depth'] == 'quick'
    assert 'generation status=502 elapsed_ms=' in caplog.text
    assert 'generation status=200 elapsed_ms=' in caplog.text
    assert SOURCE not in caplog.text and SETTINGS['api_key'] not in caplog.text


@pytest.mark.parametrize('answer', ['', 'One? Two?', 'Here is a solution.'])
def test_invalid_follow_up_uses_fixed_question(client, mock_ai, monkeypatch, answer):
    async def respond(*args):
        return answer

    monkeypatch.setattr(main, 'complete', respond)
    body = dict(project=generate(client).json(), settings=SETTINGS, mode='teach_back',
                scene_id='teach', question='Water changes state.')
    assert client.post('/api/chat', json=body).json() == {
        'answer': COURSE['scenes'][2]['teach_back_question'], 'fallback': True}


def test_review_must_use_a_new_question():
    review = dict(COURSE['review_items'][0], context=COURSE['scenes'][-1]['question'])
    with pytest.raises(ValueError, match='Invalid review item'):
        GeneratedCourse.model_validate({**COURSE, 'review_items': [review]})
