<h1 align="center">WonderLab</h1>

<p align="center">
  Turn text, a PDF, or a question into a hands-on lesson.<br>
  Runs locally · English and Simplified Chinese · Three courses with no API key required
</p>

<p align="center">
  <strong>English</strong> · <a href="README.zh-CN.md">简体中文</a>
</p>

[Quick start](#quick-start) · [Try a course](#try-a-course) · [Create a course](#connect-a-model-and-create-a-course) · [Data and privacy](#data-and-privacy) · [Development](#development)

![Compounding experiment with a prediction, a growth curve, and the slider at year 10 showing a balance of 16,288.95 CNY](docs/screenshots/experiment-en.png)

**Which earns more interest, the first five years or the next five?** Make a prediction, then drag the slider to check it against ten years of balances.

## Quick start

Requirements: **Python 3.11+, Node.js 22.12+, and npm**. The first setup needs internet access to download dependencies.

**macOS / Linux**

From the project directory:

```bash
./start.sh
```

The script installs dependencies as needed, builds the frontend, and starts the local server.

<details>
<summary>Windows (PowerShell)</summary>

Run in PowerShell from the project directory:

```powershell
python -m venv .venv
.venv\Scripts\python -m pip install -r backend/requirements.txt
npm ci
npm run build
.venv\Scripts\python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --no-access-log
```

</details>

Once the server starts, open [http://127.0.0.1:8000](http://127.0.0.1:8000). Press `Ctrl+C` in the terminal to stop it.

## Try a course

Choose a course on the home page without configuring a model. To reproduce the graph above, open **The power of compounding** and select **Start** on the first activity.

| Course | What you’ll do | Time |
| --- | --- | --- |
| The power of compounding | Compare gains over two periods, then apply the same idea to weekly guild rewards. | 8 min |
| The physics inside a spring | Stretch a spring and observe how force changes with extension. | 10 min |
| Think like a programmer | Break a login flow into steps and decide which comes first. | 6 min |

| Choose a topic or a curated course | Follow the compounding lesson |
| --- | --- |
| [![Home page with a question about compound interest, a learning goal, and three curated courses](docs/screenshots/home-en.png)](docs/screenshots/home-en.png) | [![Four activities from comparing gains to explaining compounding and applying it to weekly guild rewards](docs/screenshots/path-en.png)](docs/screenshots/path-en.png) |

### After a lesson

- **Recall and revise.** In both curated and newly generated courses, write from memory, compare your draft with the reference reasoning, and revise it. Self-assessment records progress without grading or certifying mastery.
- **Pick up where you left off.** The library saves your answers and progress. Resume, reorder activities, replay a course, or delete it.
- **Review offline.** Two local calendar days after the transfer task, a review appears on the home page and in your library.

<details>
<summary>Review schedule, mistake log, and independent work</summary>

Review one to three due goals at a time. Choose an answer, explain it, then check your reasoning.

| Result | Next review |
| --- | --- |
| Mistake, guess, hint used, or incomplete reasoning | Write a correction and retry tomorrow |
| First independent correct answer with all reasoning checks | In 7 days |
| Second consecutive pass | In 21 days |
| Third consecutive pass | Cycle complete |

Older single-question lessons keep their one review. Local recall estimates do not affect scheduling.

- **Mistake log.** Record what went wrong and what to check next time. Edit labels on the learning path. Repeated cases are marked.
- **Independent work.** After the transfer task, submit a solution to reveal a new requirement. Revise with fewer hints. Your library portfolio keeps both versions and their hint levels. You can also edit your goal, link prerequisites, and reorder courses.
- **Project storage.** Deleting a project removes its notes, work, and paths. If another tab changed the project, save a copy of your draft and reload the original.

</details>

## Connect a model and create a course

Choose an OpenAI-compatible provider. **Course generation sends your material, goal, and learning depth to that provider.** Check that you can share the material before submitting it.

1. Open **Model & API settings** in the sidebar.
2. Enter your provider's **Base URL**, **model ID**, and **API key**. The Base URL should include the API prefix, such as `/v1`, but omit `/chat/completions`.
3. Select **Test connection**, then **Apply settings**.
4. Choose **Paste text**, **Upload PDF**, or **Explore a topic**, enter your material, and create a learning experience.

Choose the interface language before generation to set the course language. Tutor replies follow the current interface language. Changing languages does not translate existing course content.

Optionally add a goal such as “Compare two reward plans.” **Quick exploration** is the default. **Go deeper** adds a skippable precheck.

Each generated course covers 2–4 goals in 3–6 activities, from worked examples to independent application. Depending on the topic, you might run an experiment, make a decision, order steps, or recall an idea. Open a hint, read an explanation, revisit the source, or ask the AI tutor for help.

<details>
<summary>API requirements and JSON mode</summary>

The provider must support non-streaming `POST /chat/completions`. JSON mode is enabled by default using `response_format: {"type":"json_object"}`. If your provider does not support it, disable JSON mode in settings; course validation still applies.

</details>

### Input limits

| Input | Requirements |
| --- | --- |
| Text | 10–60,000 characters, excluding leading and trailing whitespace |
| Topic | Any nonempty topic, such as “entropy” or “compound interest”; up to 60,000 characters |
| PDF | Extractable text; up to 12 MB, 150 pages, and 60,000 extracted characters; at least 10 text characters |

Scanned PDFs need OCR before upload. Topic courses use model knowledge and have no source quotations. For text and PDF courses, quotations are kept only when they match the supplied material after whitespace normalization. A matching quote does not establish factual accuracy.

<details>
<summary>What if generation fails?</summary>

- Check the API address, key, model ID, and JSON mode setting. A successful connection test confirms connectivity, not course-generation quality.
- Valid JSON must also satisfy the course schema and design rules. Errors show up to three specific issues, such as `scenes.1.sort: Correct order must contain every item exactly once`. Scene indexes start at zero.
- Errors do not include the raw model response or submitted material. Real model quality and API compatibility need validation with your chosen provider; curated courses are fixed examples, separate from AI-generated content.

</details>

## Data and privacy

| Data | Storage |
| --- | --- |
| API key, by default | Current page memory; cleared on reload |
| API key with **Remember API key on this device** enabled | Plain text in the current browser's localStorage after applying settings |
| API address and model ID | Browser localStorage |
| Source material, courses, answers, and progress | Local SQLite database at `backend/wonderlab.sqlite3` |

Remembered settings use the same browser and site address, including the port. Enable key storage only on your own device. Disabling Remember and applying settings removes the stored key while keeping it available in the current page. **Clear saved key** removes both the stored and active key immediately.

The backend does not persist API keys or log request bodies. Generation sends the material to your configured API provider. Tutoring also sends the current activity, learner answers, attempt counts, and conversation context. A one-time follow-up on a draft sends the task, objective, first draft, and any verified excerpt. A built-in question is available without a key or if the request fails.

WonderLab includes no hosted service, accounts, or telemetry. Keep the server on localhost; do not expose it to the public internet.

## Scope and limitations

Experiments use piecewise-linear interpolation between numeric data points and do not execute generated code. New course prompts ask for observable result goals without disclosing parameter answers, and require explanations of model limits.

Validation rejects some invalid activities, including experiments where every reachable input is correct or the result never changes. It does not verify all facts, semantic consistency, or teaching effectiveness. Older courses remain usable and are not automatically rewritten.

The MVP does not include OCR, web scraping, accounts, multiple users, adaptive difficulty, model-driven scheduling, sharing, generated HTML, or native Anthropic/Gemini API protocols.

## Development

The app uses Vue 3, TypeScript, and Vite for the frontend, with FastAPI and SQLite for the backend.

After installing dependencies through the quick start, run these commands in **separate terminals**:

```bash
# Terminal 1 — backend
.venv/bin/python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload
```

```bash
# Terminal 2 — frontend
npm run dev
```

Open the [development frontend](http://127.0.0.1:5173). Vite proxies `/api` to FastAPI on port 8000. On Windows, replace `.venv/bin/python` with `.venv\Scripts\python`.

### Checks

```bash
npm run build
npm test
.venv/bin/python -m pytest backend/tests -q
git diff --check
```

### Project map

| Path | Purpose |
| --- | --- |
| [`frontend/src/components/ScenePlayer.vue`](frontend/src/components/ScenePlayer.vue) | Activity rendering and interaction |
| [`backend/ai.py`](backend/ai.py) | Model requests and course-generation prompts |
| [`backend/models.py`](backend/models.py) | Course schema and validation rules |
| [`backend/main.py`](backend/main.py) | Local API, PDF extraction, tutoring, and persistence |
| [`docs/course.schema.json`](docs/course.schema.json) | Exported course schema |
| [`docs/learning-design.md`](docs/learning-design.md) | Teaching rationale, generation contract, and validation boundaries (Chinese) |

### Git workflow

Use `main` as the verified baseline and create `ledgerheath/YYYY-MM-DD-<feature>` branches for changes. Check existing work before editing, preserve unrelated changes, and run checks appropriate to the task. Stage only relevant files and inspect the staged diff before committing. Merge verified changes into `main`; pushes, pull requests, and releases follow the specific task's instructions.

Dependencies, build output, local databases, and `.env*` files are excluded by `.gitignore`.
