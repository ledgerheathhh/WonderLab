from typing import Annotated, Literal
from urllib.parse import urlparse
from pydantic import BaseModel, ConfigDict, Field, SecretStr, model_validator


class Settings(BaseModel):
    base_url: str = Field(min_length=8, max_length=500)
    model: str = Field(min_length=1, max_length=100)
    api_key: SecretStr
    json_mode: bool = True

    @model_validator(mode='after')
    def valid_url(self):
        url = urlparse(self.base_url)
        if url.scheme not in ('https', 'http') or not url.hostname or url.username or url.password or url.query or url.fragment:
            raise ValueError('Invalid API base URL')
        if url.scheme == 'http' and url.hostname not in ('localhost', '127.0.0.1', '::1'):
            raise ValueError('Use HTTPS for remote API services')
        if not self.api_key.get_secret_value().strip():
            raise ValueError('API key is required')
        return self


class Option(BaseModel):
    id: str = Field(min_length=1)
    text: str = Field(min_length=1)
    correct: bool
    feedback: str = Field(min_length=1)


class Diagnostic(BaseModel):
    question: str = Field(min_length=1, max_length=1000)
    options: list[Option] = Field(min_length=2, max_length=4)

    @model_validator(mode='after')
    def valid_choices(self):
        if len({o.id for o in self.options}) != len(self.options) or sum(o.correct for o in self.options) != 1:
            raise ValueError('Diagnostic needs unique options and one correct answer')
        return self


class BaseScene(BaseModel):
    model_config = ConfigDict(extra='forbid')
    id: str = Field(min_length=1, max_length=80)
    title: str = Field(min_length=1, max_length=160)
    objective: str = Field(min_length=1, max_length=1000)
    explanation: str = Field(min_length=1, max_length=4000)
    hint: str = Field(min_length=1, max_length=1000)
    quote: str = Field(max_length=2000)
    goal_indices: list[Annotated[int, Field(strict=True, ge=0)]] = Field(default_factory=list, max_length=4)
    diagnostic: Diagnostic | None = None
    support: list[str] = Field(default_factory=list, max_length=3)
    phase: Literal['guided', 'practice', 'transfer'] | None = None
    introduction: str = Field(default='', max_length=4000)
    worked_example: str = Field(default='', max_length=4000)


class Point(BaseModel):
    x: float = Field(allow_inf_nan=False)
    y: float = Field(allow_inf_nan=False)


class ExperimentData(BaseScene):
    type: Literal['experiment']
    variable: str = Field(min_length=1, max_length=100)
    unit: str = Field(max_length=40)
    result_label: str = Field(min_length=1, max_length=100)
    result_unit: str = Field(max_length=40)
    min: float = Field(allow_inf_nan=False)
    max: float = Field(allow_inf_nan=False)
    step: float = Field(gt=0, allow_inf_nan=False)
    points: list[Point] = Field(min_length=2, max_length=30)

    @model_validator(mode='after')
    def valid_range(self):
        xs = [p.x for p in self.points]
        if not self.min < self.max:
            raise ValueError('Invalid experiment range')
        if xs != sorted(set(xs)) or xs[0] != self.min or xs[-1] != self.max:
            raise ValueError('Points must cover the range and have strictly increasing x')
        if self.step > self.max - self.min:
            raise ValueError('Step exceeds range')
        return self


class Experiment(ExperimentData):
    target_min: float = Field(allow_inf_nan=False)
    target_max: float = Field(allow_inf_nan=False)

    @model_validator(mode='after')
    def valid_target(self):
        if not self.min <= self.target_min <= self.target_max <= self.max:
            raise ValueError('Invalid experiment range')
        from math import ceil
        reachable = self.min + ceil((self.target_min - self.min) / self.step - 1e-8) * self.step
        if reachable > self.target_max + 1e-8:
            raise ValueError('Experiment target is unreachable with this step')
        return self


class Decision(BaseScene):
    type: Literal['decision']
    context: str = Field(min_length=1, max_length=4000)
    options: list[Option] = Field(min_length=2, max_length=5)

    @model_validator(mode='after')
    def valid_options(self):
        if not any(o.correct for o in self.options) or len({o.id for o in self.options}) != len(self.options):
            raise ValueError('Decision needs unique options and a correct answer')
        return self


class Item(BaseModel):
    id: str = Field(min_length=1)
    text: str = Field(min_length=1)


class SortScene(BaseScene):
    type: Literal['sort']
    items: list[Item] = Field(min_length=3, max_length=7)
    correct_order: list[str]

    @model_validator(mode='after')
    def valid_order(self):
        ids = [item.id for item in self.items]
        if len(set(ids)) != len(ids) or sorted(ids) != sorted(self.correct_order):
            raise ValueError('Correct order must contain every item exactly once')
        return self


class RecallScene(BaseScene):
    type: Literal['recall']
    teach_back_question: str | None = Field(default=None, min_length=1, max_length=1000)
    question: str = Field(min_length=1, max_length=2000)
    reference_answer: str = Field(min_length=1, max_length=4000)
    checkpoints: list[str] = Field(min_length=2, max_length=5)


Scene = Annotated[Experiment | Decision | SortScene | RecallScene, Field(discriminator='type')]


class ReviewItem(Decision):
    checkpoints: list[str] = Field(min_length=1, max_length=5)

    @model_validator(mode='after')
    def single_answer(self):
        if sum(o.correct for o in self.options) != 1:
            raise ValueError('Review needs a single correct answer')
        return self


class Course(BaseModel):
    title: str = Field(min_length=1, max_length=160)
    summary: str = Field(min_length=1, max_length=2000)
    subject: str = Field(min_length=1, max_length=80)
    learning_goals: list[str] = Field(default_factory=list, max_length=4)
    review_items: list[ReviewItem] = Field(default_factory=list, max_length=1)
    scenes: list[Scene] = Field(min_length=2, max_length=6)

    @model_validator(mode='after')
    def valid_scenes(self):
        for scene in [*self.scenes, *self.review_items]:
            indices = scene.goal_indices
            if len(set(indices)) != len(indices) or any(i >= len(self.learning_goals) for i in indices):
                raise ValueError('Invalid learning goal indices')
            if scene.diagnostic and scene.phase != 'guided':
                raise ValueError('Diagnostic must be guided')
            if scene.support and (len(scene.support) != 3 or any(not step.strip() for step in scene.support)):
                raise ValueError('Expected three support steps')
        if len({s.id for s in self.scenes}) != len(self.scenes):
            raise ValueError('Scene IDs must be unique')
        return self


class GeneratedCourse(Course):
    review_items: list[ReviewItem] = Field(min_length=1, max_length=1)
    learning_goals: list[str] = Field(min_length=2, max_length=4)
    scenes: list[Scene] = Field(min_length=3, max_length=6)

    @model_validator(mode='after')
    def valid_learning_design(self):
        phases = [s.phase for s in self.scenes]
        rank = {'guided': 0, 'practice': 1, 'transfer': 2}
        if (set(phases) != set(rank)
                or [rank.get(p, -1) for p in phases] != sorted(rank.get(p, -1) for p in phases)):
            raise ValueError('Use guided, practice and transfer phases in order')
        if any(not s.introduction.strip() or not s.worked_example.strip()
               for s in self.scenes if s.phase == 'guided'):
            raise ValueError('Guided activities need an introduction and worked example')
        if self.scenes[-1].type != 'recall':
            raise ValueError('End with a recall activity for independent transfer')
        for scene in self.scenes:
            if scene.type == 'decision' and sum(o.correct for o in scene.options) != 1:
                raise ValueError('Decision needs exactly one correct answer')
            if scene.type == 'recall' and any(not c.strip() for c in scene.checkpoints):
                raise ValueError('Recall checkpoints must not be blank')
            if scene.type == 'experiment':
                from math import floor
                last = scene.min + floor((scene.max - scene.min) / scene.step + 1e-8) * scene.step
                if scene.target_min <= scene.min and scene.target_max >= last:
                    raise ValueError('Experiment must include a reachable incorrect answer')
                if len({p.y for p in scene.points}) < 2:
                    raise ValueError('Experiment must show a changing result')
        if phases.count('transfer') != 1:
            raise ValueError('Expected one final transfer')
        review = self.review_items[0]
        prompts = {s.context.strip() for s in self.scenes if s.type == 'decision'}
        prompts.update(s.question.strip() for s in self.scenes if s.type == 'recall')
        if (review.id in {s.id for s in self.scenes} or not all(c.strip() for c in review.checkpoints)
                or review.diagnostic or review.context.strip() in prompts):
            raise ValueError('Invalid review item')
        if any(not s.goal_indices for s in self.scenes) or review.goal_indices != [0]:
            raise ValueError('Invalid learning goal indices')
        practiced = {i for s in self.scenes if s.phase != 'guided' for i in s.goal_indices}
        if practiced != set(range(len(self.learning_goals))) or review.goal_indices[0] not in self.scenes[-1].goal_indices:
            raise ValueError('Missing goal coverage')
        if any(not s.support for s in self.scenes):
            raise ValueError('Expected three support steps')
        recalls = [s for s in self.scenes if s.type == 'recall']
        teaching = [s for s in recalls if s.phase == 'practice']
        if (not teaching or any(not (s.teach_back_question or '').strip() for s in teaching)
                or any(s.teach_back_question is not None for s in recalls if s.phase != 'practice')):
            raise ValueError('Missing fixed follow-up')
        return self


class Inquiry(ExperimentData):
    inquiry: tuple[float, float, float]

    @model_validator(mode='after')
    def valid_observations(self):
        from math import isclose
        a, b, c = self.inquiry
        if not self.min <= a < b < c <= self.max or not isclose(b - a, c - b):
            raise ValueError('Expected three evenly spaced observations')
        for x in self.inquiry:
            steps = (x - self.min) / self.step
            if not isclose(steps, round(steps), abs_tol=1e-8):
                raise ValueError('Unreachable observation')
        return self


class StoredCourse(Course):
    scenes: list[Scene | Inquiry] = Field(min_length=2, max_length=6)
    purpose: str = Field(default='', max_length=300)
    depth: Literal['quick', 'deep'] = 'quick'

    @model_validator(mode='after')
    def review_target(self):
        if self.review_items:
            if self.review_items[0].id in {s.id for s in self.scenes}:
                raise ValueError('Review must have a separate ID')
            if sum(s.phase == 'transfer' for s in self.scenes) != 1:
                raise ValueError('Review needs one transfer activity')
        return self


class LearningRound(BaseModel):
    help_level: int = Field(default=0, ge=0, le=4)
    diagnostic_choice: str | None = None
    blank_recall: bool = False
    reflection: list[Literal['covered', 'missed', 'verify', '']] = Field(default_factory=list, max_length=5)
    follow_up: str = Field(default='', max_length=1000)
    follow_up_requested: bool = False
    first: str = ''
    submitted_at: str = ''
    completed_at: str = ''
    assisted: bool = False
    confidence: Literal['sure', 'unsure', 'guess'] | None = None
    correct: bool | None = None
    reason: str = ''
    revision: str = ''
    checkpoints: list[str] = []
    reference_seen: bool = False


class Progress(BaseModel):
    rounds: dict[str, LearningRound] = {}
    completed: list[str] = []
    active: str = ''
    attempts: dict[str, int] = {}
    answers: dict[str, str | float | list[str]] = {}


class Project(BaseModel):
    id: str
    source: str = Field(max_length=60000)
    source_name: str = Field(max_length=200)
    source_kind: Literal['text', 'pdf', 'topic', 'example']
    course: StoredCourse
    progress: Progress
    updated_at: str


class GenerateRequest(BaseModel):
    purpose: str = Field(default='', max_length=300)
    depth: Literal['quick', 'deep'] = 'quick'
    source: str = Field(min_length=1, max_length=60000)
    source_name: str = Field(min_length=1, max_length=200)
    source_kind: Literal['text', 'pdf', 'topic']
    language: Literal['zh', 'en'] = 'zh'
    settings: Settings

    @model_validator(mode='after')
    def valid_source(self):
        self.source = self.source.strip()
        minimum = 1 if self.source_kind == 'topic' else 10
        if len(self.source) < minimum:
            raise ValueError(f'Source needs at least {minimum} characters')
        return self


class ChatRequest(BaseModel):
    mode: Literal['tutor', 'teach_back'] = 'tutor'
    settings: Settings
    project: Project
    scene_id: str
    question: str = Field(min_length=1, max_length=6000)
    language: Literal['zh', 'en'] = 'zh'
    history: list[dict[str, str]] = Field(default_factory=list, max_length=10)

    @model_validator(mode='after')
    def valid_question(self):
        if not self.question.strip() or (self.mode == 'tutor' and len(self.question) > 2000):
            raise ValueError('Invalid question')
        return self
