import asyncio
import io
import json
import sys
from collections import Counter

import pytest
from fastapi import HTTPException

from backend import ai, main
from backend.models import Settings
from backend.tests.test_app import COURSE
from scripts import evaluate_generation as evaluation


def test_offline_by_default_even_with_credentials(tmp_path, monkeypatch, capsys):
    def unexpected(*args, **kwargs):
        pytest.fail('Dry mode must not request generation or save projects')

    monkeypatch.setattr(ai, 'create_course', unexpected)
    monkeypatch.setattr(main, 'store', unexpected)
    monkeypatch.setenv('WONDERLAB_BASE_URL', 'https://example.invalid')
    monkeypatch.setenv('WONDERLAB_MODEL', 'test-model')
    monkeypatch.setenv('WONDERLAB_API_KEY', 'secret-test-key')
    output = tmp_path / 'dry.jsonl'
    monkeypatch.setattr(sys, 'argv', ['evaluate_generation', '--output', str(output)])
    evaluation.main()
    summary = json.loads(capsys.readouterr().out)
    assert summary['cases'] == 36 and summary['attempted'] == 0
    assert summary['first_pass_rate'] is None
    data = output.read_text()
    assert 'secret-test-key' not in data
    rows = list(map(json.loads, data.splitlines()))
    counts = Counter((r['category'], r['request']['language'], r['request']['source_kind']) for r in rows)
    assert len(counts) == 18 and set(counts.values()) == {2}
    for row in rows:
        request = row['request']
        topic, material = evaluation.SAMPLES[row['category']]
        assert ' '.join(request['source'].split()) == (topic if request['source_kind'] == 'topic' else material)
        assert 'settings' not in request and row['structure_pass'] is None
    with pytest.raises(FileExistsError):
        evaluation.main()


def test_offline_generation_replay_separates_validation_and_manual_review(monkeypatch):
    calls = []

    async def reply(settings, messages, structured):
        calls.append(messages)
        assert structured
        if len(calls) == 1:
            return '{}'
        if len(calls) == 2:
            raise HTTPException(502, 'secret-test-key')
        return json.dumps(COURSE)

    monkeypatch.setattr(ai, 'complete', reply)
    output = io.StringIO()
    config = Settings(base_url='https://example.invalid', model='mock', api_key='secret-test-key')
    summary = asyncio.run(evaluation.evaluate(output, config))
    data = output.getvalue()
    assert 'secret-test-key' not in data
    rows = list(map(json.loads, data.splitlines()))
    assert len(calls) == len(rows) == summary['attempted'] == 36
    assert len({r['generation_sha256'] for r in rows}) == 1
    assert summary['first_pass_rate'] == 34 / 36 and summary['failure_rate'] == 2 / 36
    assert summary['pending_content_review'] == 34
    assert rows[0]['validation_error'] and not rows[0]['structure_pass']
    assert rows[1]['status'] == 502 and 'course' not in rows[1]
    assert rows[2]['structure_pass'] and rows[2]['course']['title'] == COURSE['title']
    assert all(r['manual_review']['content_pass'] is None and r['elapsed_ms'] >= 0 for r in rows)
