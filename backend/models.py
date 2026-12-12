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


class BaseScene(BaseModel):
    model_config = ConfigDict(extra='forbid')
    id: str = Field(min_length=1, max_length=80)
    title: str = Field(min_length=1, max_length=160)
    objective: str = Field(min_length=1, max_length=1000)
    explanation: str = Field(min_length=1, max_length=4000)
    hint: str = Field(min_length=1, max_length=1000)
    quote: str = Field(max_length=2000)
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


class Option(BaseModel):
    id: str = Field(min_length=1)
    text: str = Field(min_length=1)
    correct: bool
    feedback: str = Field(min_length=1)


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
    question: str = Field(min_length=1, max_length=2000)
    reference_answer: str = Field(min_length=1, max_length=4000)
    checkpoints: list[str] = Field(min_length=2, max_length=5)


Scene = Annotated[Experiment | Decision | SortScene | RecallScene, Field(discriminator='type')]


class Course(BaseModel):
    title: str = Field(min_length=1, max_length=160)
    summary: str = Field(min_length=1, max_length=2000)
    subject: str = Field(min_length=1, max_length=80)
    learning_goals: list[str] = Field(default_factory=list, max_length=4)
    scenes: list[Scene] = Field(min_length=2, max_length=6)

    @model_validator(mode='after')
    def valid_scenes(self):
        if len({s.id for s in self.scenes}) != len(self.scenes):
            raise ValueError('Scene IDs must be unique')
        return self


class GeneratedCourse(Course):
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


class TeachBack(RecallScene):
    teach_back_question: str = Field(min_length=1, max_length=1000)


class ReviewItem(Decision):
    checkpoints: list[str] = Field(min_length=1, max_length=5)

    @model_validator(mode='after')
    def single_answer(self):
        if sum(o.correct for o in self.options) != 1:
            raise ValueError('Review needs a single correct answer')
        return self


class StoredCourse(Course):
    # Only curated lessons use the pilot fields. Keep the generation contract separate.
    scenes: list[Scene | Inquiry | TeachBack] = Field(min_length=2, max_length=6)
    review_items: list[ReviewItem] = Field(default_factory=list, max_length=1)

    @model_validator(mode='after')
    def review_target(self):
        if self.review_items:
            if self.review_items[0].id in {s.id for s in self.scenes}:
                raise ValueError('Review must have a separate ID')
            if sum(s.phase == 'transfer' for s in self.scenes) != 1:
                raise ValueError('Review needs one transfer activity')
        return self


class LearningRound(BaseModel):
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
    settings: Settings
    project: Project
    scene_id: str
    question: str = Field(min_length=1, max_length=2000)
    language: Literal['zh', 'en'] = 'zh'
    history: list[dict[str, str]] = Field(default_factory=list, max_length=10)
