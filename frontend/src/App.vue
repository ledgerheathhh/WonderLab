<script setup lang="ts">
import { computed, ref, watch, onMounted, onUnmounted, nextTick } from "vue";
import {
  FlaskConical,
  Home,
  LibraryBig,
  Settings2,
  Plus,
  ArrowUpRight,
  ArrowRight,
  ArrowLeft,
  FileText,
  UploadCloud,
  Sparkles,
  Check,
  Clock3,
  MoreHorizontal,
  X,
  Globe2,
  Atom,
  Code2,
  Route,
  BookOpen,
  Trash2,
  LoaderCircle,
  PanelLeftClose,
  ArrowUp,
  ArrowDown,
  CheckCircle2,
  CircleHelp,
} from "lucide-vue-next";
import SettingsModal from "./components/SettingsModal.vue";
import TeachBack from "./components/TeachBack.vue";
import ScenePlayer from "./components/ScenePlayer.vue";
import TutorPanel from "./components/TutorPanel.vue";
import { language, t, switchLanguage } from "./i18n";
import { example, exampleCards } from "./examples";
import { request, saveProject } from "./api";
import { loadSettings, storeSettings } from "./settings";
import ReviewCard from "./components/ReviewCard.vue";
import Creation from "./components/Creation.vue";
import RetentionCheck from "./components/RetentionCheck.vue";
import Portfolio from "./components/Portfolio.vue";
import MistakeNote from "./components/MistakeNote.vue";
import MistakeLog from "./components/MistakeLog.vue";
import { projectSaves } from "./projectSaves";
import {
  dueReviews,
  reviewBatch,
  reviewDate,
  reviewHistory,
  independentPass,
  type ReviewTask,
} from "./learning";
import type { LearningRound, Project, Scene, Settings } from "./types";
const view = ref<"home" | "library" | "path" | "workspace" | "review">("home"),
  projects = ref<Project[]>([]),
  project = ref<Project | null>(null);
const initialSettings = loadSettings(localStorage);
const settings = ref<Settings>(initialSettings.settings);
const rememberKey = ref(initialSettings.rememberKey);
const settingsOpen = ref(false),
  sourceOpen = ref(false),
  sidebarOpen = ref(false),
  helpOpen = ref(false);
const purpose = ref("");
const depth = ref<"quick" | "deep">("quick");
const inputMode = ref<"text" | "pdf" | "topic">("text"),
  material = ref(""),
  sourceName = ref(""),
  parsing = ref(false),
  generating = ref(false),
  loading = ref(true),
  error = ref(""),
  deleteTarget = ref<Project | null>(null);
const uploadInput = ref<HTMLInputElement>(),
  importAbort = ref<AbortController | null>(null);
const sourceLength = computed(() => material.value.trim().length);
const sourceMinimum = computed(() => (inputMode.value === "topic" ? 1 : 10));
const sourceTooShort = computed(() => sourceLength.value < sourceMinimum.value);
const scene = computed(
  () =>
    project.value?.course.scenes.find(
      (s) => s.id === project.value?.progress.active,
    ) || project.value?.course.scenes[0],
);
const now = ref(Date.now());
function updateClock() {
  now.value = Date.now();
}
let midnight: number;
function scheduleMidnight() {
  updateClock();
  const tomorrow = new Date();
  tomorrow.setHours(24, 0, 0, 0);
  midnight = window.setTimeout(
    scheduleMidnight,
    tomorrow.getTime() - now.value,
  );
}
onMounted(() => {
  scheduleMidnight();
  document.addEventListener("visibilitychange", updateClock);
});
onUnmounted(() => {
  clearTimeout(midnight);
  document.removeEventListener("visibilitychange", updateClock);
});
const due = computed(() => dueReviews(projects.value, now.value));
const batch = ref<ReviewTask[]>([]);
const position = ref(0);
const finishing = ref(false);
const continueOldest = ref(false);
const task = computed(() =>
  view.value === "review" ? batch.value[position.value] : undefined,
);
const nextReview = computed(() => project.value && reviewDate(project.value));
const review = computed(
  () => task.value?.item ?? project.value?.course.review_items?.[0],
);
const roundId = computed(() => task.value?.roundId ?? scene.value?.id);
const round = computed(() => {
  if (!roundId.value) return;
  if (
    !review.value &&
    !scene.value?.diagnostic &&
    !(scene.value?.type === "recall" && scene.value.teach_back_question) &&
    !(scene.value?.type === "experiment" && scene.value.inquiry)
  )
    return;
  return project.value?.progress.rounds?.[roundId.value] ?? {};
});
function record(patch: LearningRound) {
  if (!project.value || !roundId.value || !round.value) return;
  updateRound(roundId.value, patch);
}
function updateRound(id: string, patch: LearningRound) {
  if (!project.value) return;
  const rounds = (project.value.progress.rounds ??= {});
  rounds[id] = { ...rounds[id], ...patch };
  persist();
}
const writing = computed(
  () =>
    (round.value?.blank_recall && !round.value.first) ||
    (scene.value?.diagnostic &&
      round.value &&
      round.value.diagnostic_choice == null),
);
function markHelp(level: number) {
  const current = round.value;
  if (current && !current.submitted_at && level > (current.help_level ?? 0))
    record({ assisted: true, help_level: level });
}
function showSource() {
  if (project.value && review.value) {
    const rounds = (project.value.progress.rounds ??= {});
    for (const activity of project.value.course.scenes) {
      const entry = (rounds[activity.id] ??= {});
      if (!entry.submitted_at)
        Object.assign(entry, { assisted: true, help_level: 4 });
    }
    persist();
  }
  sourceOpen.value = true;
}
function beginBatch(size: 1 | 3, selected?: Project) {
  const choices = selected
    ? due.value.filter((r) => r.project.id === selected.id)
    : due.value;
  batch.value = reviewBatch(choices, size, !selected && continueOldest.value);
  position.value = 0;
  if (!batch.value.length) return;
  continueOldest.value =
    size === 1 && batch.value[0].project.id !== due.value[0].project.id;
  beginTask(batch.value[0]);
}
function beginTask(entry: ReviewTask) {
  openProject(entry.project);
  view.value = "review";
  if (!round.value?.started_at) {
    record({
      started_at: new Date().toISOString(),
      item_id: entry.item.id,
      repeated: entry.repeated,
    });
  }
}
function clarifyReview(note: string) {
  const item = task.value?.item;
  const items = project.value?.course.review_items;
  if (!items || !item || items.some((i) => i.source_id === item.id)) return;
  items.push({
    ...item,
    id: crypto.randomUUID(),
    source_id: item.id,
    context: item.context + "\n" + note,
  });
  persist();
}
// Reuse the exact completion time on retry, even if only the response was lost.
const unfinishedSaves = new Map<string, { id: string; at: string }>();
async function finishReview() {
  if (
    finishing.value ||
    !round.value?.submitted_at ||
    !project.value ||
    !task.value
  )
    return;
  finishing.value = true;
  const current = project.value;
  const id = task.value.roundId;
  const retry = unfinishedSaves.get(current.id);
  const completed_at = retry?.id === id ? retry.at : new Date().toISOString();
  const snapshot = JSON.parse(JSON.stringify(current)) as Project;
  snapshot.progress.rounds![id].completed_at = completed_at;
  const saved = await storage.save(snapshot);
  finishing.value = false;
  if (!saved) {
    unfinishedSaves.set(current.id, { id, at: completed_at });
    // Keep a failed completion resumable without advancing its schedule.
    const local = projects.value.find((p) => p.id === current.id);
    if (local?.progress.rounds?.[id]?.completed_at === completed_at)
      delete local.progress.rounds[id].completed_at;
    return;
  }
  unfinishedSaves.delete(current.id);
  if (project.value !== current || view.value !== "review") return;
  current.progress.rounds![id].completed_at = completed_at;
  const next = batch.value[++position.value];
  if (next) beginTask(next);
  else navigate("library");
}
const finished = computed(
  () =>
    !!project.value &&
    project.value.progress.completed.length ===
      project.value.course.scenes.length,
);
const completedCount = computed(() =>
  projects.value.reduce((n, p) => n + p.progress.completed.length, 0),
);
const nameOf = (type: Scene["type"]) =>
  ({
    experiment: t("交互实验", "Experiment"),
    decision: t("情境决策", "Decision"),
    sort: t("排序挑战", "Ordering"),
    recall: t("回忆与迁移", "Recall & transfer"),
  })[type];
const iconOf = (type: Scene["type"]) =>
  ({
    experiment: FlaskConical,
    decision: Route,
    sort: Code2,
    recall: BookOpen,
  })[type];
const phaseName = (phase: Scene["phase"]) =>
  phase
    ? {
        guided: t("理解与示例", "Guided learning"),
        practice: t("应用练习", "Practice"),
        transfer: t("独立迁移", "Transfer"),
      }[phase]
    : "";
const label = (pair: string[]) => pair[language.value === "zh" ? 0 : 1];
watch(
  language,
  () => {
    document.documentElement.lang = language.value === "zh" ? "zh-CN" : "en";
  },
  { immediate: true },
);
watch(
  () => [view.value, project.value?.id, scene.value?.id],
  async () => {
    await nextTick();
    window.scrollTo({ top: 0 });
  },
);
function applySettings(value: Settings, remember: boolean) {
  storeSettings(localStorage, value, remember);
  settings.value = value;
  rememberKey.value = remember;
  settingsOpen.value = false;
}
async function load() {
  loading.value = true;
  error.value = "";
  try {
    projects.value = await request<Project[]>("/projects");
  } catch {
    error.value = t(
      "无法连接本地后端。请使用 ./start.sh 启动，或确认 8000 端口服务已运行。",
      "Cannot reach the local server. Start with ./start.sh or check port 8000.",
    );
  } finally {
    loading.value = false;
  }
}
onMounted(load);
const storage = projectSaves(projects, project);
const saveErrors = computed(() =>
  projects.value.filter((p) =>
    ["failed", "conflict"].includes(storage.state.get(p.id) ?? ""),
  ),
);
const savedStatus = computed(() => {
  const status = project.value && storage.state.get(project.value.id);
  if (status === "saving") return t("正在保存…", "Saving…");
  if (status === "failed")
    return t("保存失败，请点击重试", "Save failed. Click to retry");
  if (status === "conflict") return t("版本冲突", "Version conflict");
  if (status === "saved") return t("已保存在本机", "Saved on this device");
  return "";
});
function persist() {
  if (project.value) storage.save(project.value);
}
function retrySave(p: Project) {
  const retry = unfinishedSaves.get(p.id);
  if (retry && p.progress.rounds?.[retry.id]?.submitted_at) {
    if (project.value?.id !== p.id || task.value?.roundId !== retry.id)
      beginBatch(1, p);
    if (project.value?.id === p.id && task.value?.roundId === retry.id)
      return finishReview();
  }
  return storage.save(p);
}
async function preserveDraft(p: Project) {
  const draft = project.value?.id === p.id ? project.value : p;
  try {
    const copy = await saveProject({
      ...draft,
      course: {
        ...draft.course,
        title: draft.course.title.slice(0, 150) + t(" · 草稿副本", " · Copy"),
      },
      id: crypto.randomUUID(),
      version: 0,
    });
    projects.value.unshift(copy);
    await storage.flush();
    const latest = await request<Project[]>("/projects");
    const original = latest.find((item) => item.id === p.id);
    projects.value = projects.value.filter((item) => item.id !== p.id);
    if (original) projects.value.push(original);
    storage.state.delete(p.id);
    unfinishedSaves.delete(p.id);
    openProject(copy);
  } catch (e) {
    error.value = (e as Error).message;
  }
}
async function openWork(p: Project) {
  openProject(p);
  await nextTick();
  document.getElementById("creation")?.scrollIntoView();
}
function resumeLesson(p: Project) {
  openProject(p);
  selectScene(p.progress.active || p.course.scenes[0].id);
}
async function startExample(index: number) {
  error.value = "";
  const p = example(index, language.value);
  try {
    const stored = await saveProject(p);
    projects.value.unshift(stored);
    project.value = stored;
    view.value = "path";
  } catch (e) {
    error.value = (e as Error).message;
  }
}
function openProject(p: Project) {
  project.value = JSON.parse(JSON.stringify(p));
  view.value = "path";
  sidebarOpen.value = false;
}
function navigate(next: "home" | "library") {
  view.value = next;
  sidebarOpen.value = false;
  error.value = "";
}
async function parseFile(file?: File) {
  if (!file) return;
  error.value = "";
  if (!file.name.toLowerCase().endsWith(".pdf")) {
    error.value = t("请选择 PDF 文件。", "Please choose a PDF file.");
    return;
  }
  if (file.size > 12 * 1024 * 1024) {
    error.value = t("PDF 最大为 12 MB。", "Maximum PDF size is 12 MB.");
    return;
  }
  parsing.value = true;
  try {
    const form = new FormData();
    form.append("file", file);
    const result = await request<{ text: string; name: string; pages: number }>(
      "/pdf",
      { method: "POST", body: form },
    );
    material.value = result.text;
    sourceName.value = result.name;
    inputMode.value = "pdf";
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    parsing.value = false;
  }
}
function mode(next: typeof inputMode.value) {
  inputMode.value = next;
  material.value = "";
  sourceName.value = "";
  error.value = "";
}
async function generateCourse() {
  if (sourceTooShort.value || generating.value || parsing.value) return;
  if (!settings.value.api_key || !settings.value.model) {
    settingsOpen.value = true;
    return;
  }
  generating.value = true;
  error.value = "";
  const controller = new AbortController();
  importAbort.value = controller;
  try {
    const p = await request<Project>("/generate", {
      method: "POST",
      body: JSON.stringify({
        source: material.value.trim(),
        source_name:
          sourceName.value.trim() ||
          t(
            inputMode.value === "topic" ? "学习主题" : "粘贴的资料",
            inputMode.value === "topic" ? "Learning topic" : "Pasted material",
          ),
        source_kind: inputMode.value,
        purpose: purpose.value.trim(),
        depth: depth.value,
        language: language.value,
        settings: settings.value,
      }),
      signal: controller.signal,
    });
    projects.value.unshift(p);
    project.value = p;
    view.value = "path";
    material.value = "";
    purpose.value = "";
    sourceName.value = "";
  } catch (e) {
    if ((e as Error).name !== "AbortError") error.value = (e as Error).message;
  } finally {
    generating.value = false;
    importAbort.value = null;
  }
}
function selectScene(id: string) {
  if (!project.value) return;
  project.value.progress.active = id;
  view.value = "workspace";
  persist();
}
function answer(value: string | number | string[], correct: boolean) {
  if (!project.value || !scene.value) return;
  const progress = project.value.progress,
    id = scene.value.id;
  progress.answers[id] = value;
  progress.attempts[id] = (progress.attempts[id] || 0) + 1;
  if (correct && !progress.completed.includes(id)) {
    progress.completed.push(id);
    if (round.value) {
      const rounds = (progress.rounds ??= {});
      rounds[id] = { ...round.value, completed_at: new Date().toISOString() };
    }
  }
  persist();
}
function saveDraft(value: string) {
  if (!project.value || !scene.value) return;
  project.value.progress.answers[scene.value.id] = value;
  persist();
}
function next() {
  if (!project.value || !scene.value) return;
  const scenes = project.value.course.scenes;
  const index = scenes.findIndex((s) => s.id === scene.value!.id);
  const candidate =
    scenes
      .slice(index + 1)
      .find((s) => !project.value!.progress.completed.includes(s.id)) ||
    scenes.find((s) => !project.value!.progress.completed.includes(s.id));
  if (candidate) selectScene(candidate.id);
  else view.value = "path";
}
function reorder(index: number, delta: number) {
  if (!project.value) return;
  const scenes = project.value.course.scenes,
    target = index + delta;
  if (target < 0 || target >= scenes.length) return;
  scenes.splice(target, 0, scenes.splice(index, 1)[0]!);
  persist();
}
async function remove() {
  if (!deleteTarget.value) return;
  try {
    await storage.flush();
    const latest = projects.value.find((p) => p.id === deleteTarget.value?.id);
    if (!latest) return;
    await request(`/projects/${latest.id}?version=${latest.version ?? 0}`, {
      method: "DELETE",
    });
    storage.state.delete(latest.id);
    unfinishedSaves.delete(latest.id);
    projects.value = projects.value.filter(
      (p) => p.id !== deleteTarget.value!.id,
    );
    if (project.value?.id === deleteTarget.value.id) {
      project.value = null;
      view.value = "library";
    }
    deleteTarget.value = null;
  } catch (e) {
    error.value = (e as Error).message;
  }
}
</script>
<template>
  <div class="app-shell">
    <div
      v-if="sidebarOpen"
      class="sidebar-scrim"
      @click="sidebarOpen = false"
    />
    <aside class="sidebar" :class="{ open: sidebarOpen }">
      <a class="brand" href="#" @click.prevent="navigate('home')"
        ><span class="brand-icon"
          ><FlaskConical :size="23" stroke-width="1.8" /></span
        ><span
          >Wonder<span class="brand-light">Lab</span
          ><small>{{ t("让知识发生", "LEARNING, ALIVE") }}</small></span
        ></a
      >
      <button class="new-button" @click="navigate('home')">
        <Plus :size="19" />{{ t("开启新的探索", "Start a new exploration") }}
      </button>
      <nav class="main-nav">
        <button :class="{ active: view === 'home' }" @click="navigate('home')">
          <Home :size="19" />{{ t("探索首页", "Discover") }}</button
        ><button
          :class="{ active: view === 'library' }"
          @click="navigate('library')"
        >
          <LibraryBig :size="19" />{{ t("我的学习库", "My library")
          }}<span class="nav-count">{{ projects.length }}</span>
        </button>
      </nav>
      <div class="sidebar-section">
        <span>{{ t("最近的探索", "RECENT EXPLORATIONS") }}</span
        ><MoreHorizontal :size="16" />
      </div>
      <div class="recent-list">
        <button
          v-for="p in projects.slice(0, 5)"
          :key="p.id"
          :class="{
            current:
              project?.id === p.id && (view === 'path' || view === 'workspace'),
          }"
          @click="openProject(p)"
        >
          <span
            class="recent-dot"
            :class="{
              complete: p.progress.completed.length === p.course.scenes.length,
            }"
          /><span>{{ p.course.title }}</span>
        </button>
        <p v-if="!projects.length" class="small muted sidebar-empty">
          {{
            t(
              "你的下一次发现，从这里开始。",
              "Your next discovery starts here.",
            )
          }}
        </p>
      </div>
      <div class="sidebar-bottom">
        <div class="curiosity-card">
          <span>✦</span
          ><strong>{{
            t("好奇心，是最好的起点。", "Curiosity is a great beginning.")
          }}</strong>
          <p>
            {{
              t(
                "每一次探索，都让世界更清晰一点。",
                "Every exploration brings the world a little closer.",
              )
            }}
          </p>
        </div>
        <button @click="settingsOpen = true">
          <Settings2 :size="18" />{{
            t("模型与 API 设置", "Model & API settings")
          }}<span
            class="connection-dot"
            :class="{ connected: settings.api_key }"
          /></button
        ><button @click="helpOpen = true">
          <CircleHelp :size="18" />{{ t("关于这个实验室", "About this lab")
          }}<span class="version">MVP 0.1</span>
        </button>
        <div class="local-profile">
          <span class="profile-avatar">W</span>
          <div>
            <strong>{{ t("好奇的探索者", "Curious explorer") }}</strong
            ><small>{{ t("本地学习空间", "Your local learning space") }}</small>
          </div>
          <span class="local-badge">LOCAL</span>
        </div>
      </div>
    </aside>
    <main class="main-content">
      <header class="topbar">
        <div class="breadcrumb">
          <button
            class="icon-button mobile-menu"
            @click="sidebarOpen = true"
            :aria-label="t('打开导航', 'Open navigation')"
          >
            <PanelLeftClose :size="20" /></button
          ><span>Workspace</span><span class="slash">/</span
          ><strong>{{
            view === "home"
              ? t("探索首页", "Discover")
              : view === "library"
                ? t("我的学习库", "My library")
                : view === "path"
                  ? t("学习路线", "Learning path")
                  : t("互动空间", "Interactive workspace")
          }}</strong>
        </div>
        <div class="topbar-right">
          <span class="local-indicator"
            ><span />{{ t("本地模式", "Local mode") }}</span
          ><button class="language-button" @click="switchLanguage">
            <Globe2 :size="16" />{{ language === "zh" ? "EN" : "中文" }}</button
          ><button
            class="avatar"
            @click="settingsOpen = true"
            :aria-label="t('设置', 'Settings')"
          >
            W
          </button>
        </div>
      </header>
      <div v-if="error" class="global-error" role="alert">
        {{ error
        }}<button
          class="icon-button"
          @click="error = ''"
          :aria-label="t('关闭', 'Dismiss')"
        >
          <X :size="17" />
        </button>
      </div>
      <div
        v-for="p in saveErrors"
        :key="p.id"
        class="global-error"
        role="alert"
      >
        {{ p.course.title }}
        <template v-if="storage.state.get(p.id) === 'conflict'">
          {{
            t(
              "其他页面已修改或删除此课。本页保留了草稿。",
              "Another tab changed or deleted this lesson. Your draft is still here.",
            )
          }}
          <button class="text-button" @click="preserveDraft(p)">
            {{ t("另存草稿并重新加载原课", "Keep a copy and reload original") }}
          </button>
        </template>
        <template v-else>
          {{
            t(
              "尚未保存，离开页面前请重试。",
              "Unsaved changes. Retry before leaving this page.",
            )
          }}
          <button class="text-button" @click="retrySave(p)">
            {{ t("重试保存", "Retry save") }}
          </button>
        </template>
      </div>
      <div
        v-if="(view === 'home' || view === 'library') && due[0]"
        class="review-banner"
      >
        <Clock3 :size="19" />
        <span
          >{{ due[0].project.course.title }} · {{ due.length }}
          {{ t("题待复习", "due for review") }}</span
        >
        <button class="button primary" @click="beginBatch(3)">
          {{
            due.length === 1
              ? due[0].unfinished
                ? t("继续上次复习", "Resume review")
                : t("开始复习", "Start review")
              : t("先做", "Review") +
                " " +
                Math.min(3, due.length) +
                t(" 题", " now")
          }}
        </button>
        <button
          v-if="due.length > 1"
          class="text-button"
          @click="beginBatch(1)"
        >
          {{ t("只做一道", "Just one") }}
        </button>
      </div>
      <div v-if="view === 'home'" class="page home-page">
        <section class="hero">
          <div class="hero-copy">
            <span class="hero-kicker"
              ><span /> A LITTLE CURIOSITY. ENDLESS POSSIBILITIES.</span
            >
            <h1>
              {{ t("今天，想探索什么？", "What will you discover today?") }}
            </h1>
            <p>
              {{
                t(
                  "把想学的交给 WonderLab，让知识变成你的亲身发现。",
                  "Bring something you want to learn. Turn knowledge into your own discovery.",
                )
              }}
            </p>
          </div>
          <div class="orbit-art" aria-hidden="true">
            <span class="orbit o1" /><span class="orbit o2" /><span
              class="orbit o3"
            /><span class="orbit-core"
              ><Sparkles :size="34" stroke-width="1.3" /></span
            ><span class="orbit-node n1">✦</span
            ><span class="orbit-node n2">+</span
            ><span class="orbit-node n3">•</span>
          </div>
        </section>
        <section class="input-card">
          <div class="input-tabs">
            <button
              :class="{ active: inputMode === 'text' }"
              :disabled="generating || parsing"
              @click="mode('text')"
            >
              <FileText :size="17" />{{ t("粘贴文本", "Paste text") }}</button
            ><button
              :class="{ active: inputMode === 'pdf' }"
              :disabled="generating || parsing"
              @click="mode('pdf')"
            >
              <UploadCloud :size="18" />{{
                t("上传 PDF", "Upload PDF")
              }}</button
            ><button
              :class="{ active: inputMode === 'topic' }"
              :disabled="generating || parsing"
              @click="mode('topic')"
            >
              <Sparkles :size="17" />{{
                t("输入主题", "Explore a topic")
              }}</button
            ><span class="input-card-label">{{
              t("从一个问题开始", "START WITH A QUESTION")
            }}</span>
          </div>
          <div
            v-if="inputMode === 'pdf' && !material"
            class="upload-zone"
            @dragover.prevent
            @drop.prevent="parseFile($event.dataTransfer?.files[0])"
          >
            <UploadCloud :size="31" stroke-width="1.4" /><strong>{{
              parsing
                ? t("正在提取 PDF 文字…", "Extracting PDF text…")
                : t(
                    "把你的资料，变成一次探索",
                    "Turn your material into an exploration",
                  )
            }}</strong
            ><span>{{
              t(
                "拖入 PDF，或点击选择文件 · 最大 12 MB / 150 页",
                "Drop a PDF or choose a file · Up to 12 MB / 150 pages",
              )
            }}</span
            ><button
              class="button secondary"
              :disabled="parsing"
              @click="uploadInput?.click()"
            >
              {{ t("选择 PDF", "Choose PDF") }}
            </button>
          </div>
          <div v-else class="text-input-area">
            <div v-if="sourceName" class="file-chip">
              <FileText :size="15" />{{ sourceName
              }}<button
                class="icon-button"
                :disabled="generating"
                @click="
                  material = '';
                  sourceName = '';
                "
                :aria-label="t('移除资料', 'Remove material')"
              >
                <X :size="14" />
              </button>
            </div>
            <label class="sr-only" for="material">{{
              t("学习资料或主题", "Learning material or topic")
            }}</label
            ><textarea
              id="material"
              v-model="material"
              maxlength="60000"
              :disabled="generating"
              :aria-describedby="sourceTooShort ? 'source-hint' : undefined"
              :placeholder="
                inputMode === 'topic'
                  ? t(
                      '例如：为什么天空是蓝色的？\n或者，带我理解博弈论的基本思想…',
                      'For example: Why is the sky blue?\nOr help me understand the basics of game theory…',
                    )
                  : t(
                      '粘贴一篇文章、一段笔记，或任何让你好奇的知识…\n我们会一起找到知识点，把它们变成可以动手探索的学习体验。',
                      'Paste an article, a note, or anything that sparks your curiosity…\nWe’ll turn its ideas into something you can explore hands-on.',
                    )
              "
            />
          </div>
          <input
            ref="uploadInput"
            class="sr-only"
            type="file"
            accept="application/pdf,.pdf"
            @change="
              parseFile(($event.target as HTMLInputElement).files?.[0]);
              ($event.target as HTMLInputElement).value = '';
            "
          />
          <p
            v-if="sourceTooShort"
            id="source-hint"
            class="input-hint"
            role="status"
          >
            {{
              inputMode === "topic"
                ? t(
                    "请输入想学习的主题，例如“复利”或“熵”。",
                    "Enter a topic to learn, such as “interest” or “entropy”.",
                  )
                : t(
                    `资料至少需要 ${sourceMinimum} 个字符，当前 ${sourceLength} 个（不计首尾空白）。简短主题请使用“输入主题”。`,
                    `Material needs at least ${sourceMinimum} characters; currently ${sourceLength} (excluding leading and trailing whitespace). For a short topic, choose “Explore a topic”.`,
                  )
            }}
          </p>
          <div class="study-plan">
            <label
              >{{
                t(
                  "学完想做什么？（可选）",
                  "What would you like to do? (optional)",
                )
              }}
              <input
                v-model="purpose"
                :disabled="generating"
                maxlength="300"
                :placeholder="
                  t(
                    '例如，比较两种积分增长方案',
                    'e.g. compare two reward plans',
                  )
                "
              />
            </label>
            <label
              >{{ t("学习深度", "Lesson depth") }}
              <select v-model="depth" :disabled="generating">
                <option value="quick">
                  {{ t("快速探索", "Quick exploration") }}
                </option>
                <option value="deep">
                  {{
                    t("深入理解 · 可选前置题", "Go deeper · optional precheck")
                  }}
                </option>
              </select>
            </label>
          </div>
          <div class="input-footer">
            <span
              ><span class="tiny-spark">✦</span
              >{{
                inputMode === "topic"
                  ? t(
                      "主题模式由 AI 生成内容，不包含原文依据。",
                      "Topic mode generates content without source evidence.",
                    )
                  : t(
                      "从资料出发，保留每一个知识的出处。",
                      "Grounded in your material. Connected to its source.",
                    )
              }}<small v-if="material"
                >{{ material.length.toLocaleString() }} / 60,000</small
              ></span
            ><button
              v-if="generating"
              class="button secondary"
              @click="importAbort?.abort()"
            >
              {{ t("停止等待", "Stop waiting") }}</button
            ><button
              class="button primary generate-button"
              :disabled="sourceTooShort || generating || parsing"
              @click="generateCourse"
            >
              <LoaderCircle
                v-if="generating"
                :size="17"
                class="spin"
              /><Sparkles v-else :size="17" />{{
                generating
                  ? t("正在设计学习体验…", "Designing your experience…")
                  : t("生成我的学习体验", "Create my learning experience")
              }}<ArrowRight v-if="!generating" :size="17" />
            </button>
          </div>
        </section>
        <div class="flow-caption">
          <span>01 {{ t("带来好奇", "Bring curiosity") }}</span
          ><i /><span>02 {{ t("生成路线", "Find a path") }}</span
          ><i /><span>03 {{ t("动手探索", "Explore hands-on") }}</span
          ><i /><span>04 {{ t("真正理解", "Make it yours") }}</span>
        </div>
        <section class="examples-section">
          <div class="section-heading">
            <div>
              <h2>
                {{ t("灵感，从这里开始", "A little inspiration to get started")
                }}<span class="tag">{{ t("精选体验", "CURATED") }}</span>
              </h2>
              <p>
                {{
                  t(
                    "不需要准备资料，也能先体验一次知识的奇妙。",
                    "No material needed. Take your first discovery for a spin.",
                  )
                }}
              </p>
            </div>
            <span class="small muted">{{
              t("无需 API Key", "No API key needed")
            }}</span>
          </div>
          <div class="example-grid">
            <button
              v-for="(card, i) in exampleCards"
              :key="i"
              class="example-card"
              :class="card.color"
              @click="startExample(i)"
            >
              <div class="example-visual">
                <div class="visual-grid" />
                <template v-if="i === 0"
                  ><svg viewBox="0 0 300 120">
                    <path
                      d="M24 101 C70 100 92 92 126 83 S191 64 217 42 S253 17 277 12"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2.5"
                    />
                    <path
                      d="M24 101 C70 100 92 92 126 83 S191 64 217 42 S253 17 277 12 L277 114 L24 114Z"
                      fill="currentColor"
                      opacity=".07"
                    />
                    <circle cx="217" cy="42" r="5" fill="currentColor" />
                    <path
                      d="M217 42V114"
                      stroke="currentColor"
                      stroke-dasharray="3 4"
                      opacity=".4"
                    /></svg
                  ><span class="visual-formula"
                    >A = P(1 + r)<sup>t</sup></span
                  ></template
                ><template v-else-if="i === 1"
                  ><Atom
                    class="atom-visual"
                    :size="104"
                    stroke-width=".8" /><span class="visual-note">F = kx</span
                  ><span class="science-dot" /></template
                ><template v-else
                  ><div class="code-visual">
                    <span>if <i>(curious)</i> {</span
                    ><span class="indent"
                      >explore<span class="code-paren">();</span></span
                    ><span>}</span>
                  </div>
                  <span class="code-bracket">{ }</span></template
                ><span class="visual-index">LAB 00{{ i + 1 }}</span
                ><span class="visual-arrow"><ArrowUpRight :size="18" /></span>
              </div>
              <div class="example-info">
                <span class="subject-label">{{ label(card.subject) }}</span>
                <h3>{{ label(card.title) }}</h3>
                <p>{{ label(card.desc) }}</p>
                <div class="example-meta">
                  <span
                    ><component
                      :is="i === 0 ? FlaskConical : i === 1 ? Atom : Code2"
                      :size="14"
                    />{{
                      i === 0
                        ? t("实验 + 讲解 + 迁移", "Experiment + teach + apply")
                        : i === 2
                          ? t("排序 + 讲解 + 迁移", "Order + teach + apply")
                          : t(
                              "实验 + 对比 + 迁移",
                              "Experiment + compare + apply",
                            )
                    }}</span
                  ><span
                    ><Clock3 :size="13" />{{ card.duration }}
                    {{ t("分钟", "min") }}</span
                  >
                </div>
              </div>
            </button>
          </div>
        </section>
        <section v-if="projects.length" class="continue-section">
          <div class="section-heading">
            <h2>{{ t("接着上一次的好奇", "Pick up your curiosity") }}</h2>
            <button class="text-button" @click="navigate('library')">
              {{ t("查看学习库", "View library") }}<ArrowRight :size="15" />
            </button>
          </div>
          <button class="continue-card" @click="openProject(projects[0]!)">
            <span class="continue-icon"><BookOpen :size="23" /></span>
            <div>
              <strong>{{ projects[0]!.course.title }}</strong>
              <p>
                {{ projects[0]!.progress.completed.length }} /
                {{ projects[0]!.course.scenes.length }}
                {{ t("个探索已完成", "activities completed") }}
              </p>
            </div>
            <div class="progress-track">
              <span
                :style="{
                  width:
                    (projects[0]!.progress.completed.length /
                      projects[0]!.course.scenes.length) *
                      100 +
                    '%',
                }"
              />
            </div>
            <ArrowRight :size="19" />
          </button>
        </section>
        <footer class="page-footer">
          <span class="footer-mark">✦</span
          >{{
            t(
              "知识不只被阅读，更值得被体验。",
              "Knowledge is more than something to read. It is something to experience.",
            )
          }}<span>WONDERLAB / LOCAL MVP</span>
        </footer>
      </div>
      <div v-else-if="view === 'library'" class="page library-page">
        <div class="section-heading">
          <div>
            <span class="eyebrow">YOUR PERSONAL LAB</span>
            <h1>
              {{
                t("每一次探索，都有迹可循。", "Every discovery leaves a trail.")
              }}
            </h1>
            <p>
              {{ projects.length }} {{ t("份学习资料", "learning projects") }} ·
              {{ completedCount }}
              {{ t("个已完成的探索", "completed activities") }}
            </p>
          </div>
          <button class="button primary" @click="navigate('home')">
            <Plus :size="17" />{{ t("新建学习", "New exploration") }}
          </button>
        </div>
        <p v-if="loading" class="muted">
          {{ t("正在读取本地资料…", "Loading local projects…") }}
        </p>
        <div v-else-if="!projects.length" class="empty-state">
          <LibraryBig :size="48" stroke-width="1" />
          <h2>{{ t("这里将装下你的好奇心", "A home for your curiosity") }}</h2>
          <p>
            {{
              t(
                "粘贴资料或体验一个精选示例，开始建立你的学习库。",
                "Paste material or try a curated example to start your library.",
              )
            }}
          </p>
          <button class="button primary" @click="navigate('home')">
            {{ t("开始探索", "Start exploring") }}<ArrowRight :size="16" />
          </button>
        </div>
        <RetentionCheck :projects="projects" />
        <Portfolio :projects="projects" @open="openWork" />
        <div class="library-grid">
          <article v-for="p in projects" :key="p.id" class="library-card">
            <div class="library-card-top">
              <span class="subject-label">{{ p.course.subject }}</span
              ><button
                class="icon-button"
                @click="deleteTarget = p"
                :aria-label="t('删除项目', 'Delete project')"
              >
                <Trash2 :size="16" />
              </button>
            </div>
            <h2>{{ p.course.title }}</h2>
            <p>{{ p.course.summary }}</p>
            <div class="progress-track">
              <span
                :style="{
                  width:
                    (p.progress.completed.length / p.course.scenes.length) *
                      100 +
                    '%',
                }"
              />
            </div>
            <div class="library-card-footer">
              <span
                >{{ p.progress.completed.length }} /
                {{ p.course.scenes.length }}
                {{ t("已完成", "completed") }}</span
              ><button class="text-button" @click="openProject(p)">
                {{ t("继续探索", "Continue") }}<ArrowRight :size="16" />
              </button>
            </div>
            <button
              v-if="
                p.progress.active &&
                p.progress.completed.length < p.course.scenes.length
              "
              class="text-button"
              @click="resumeLesson(p)"
            >
              {{ t("继续上次", "Resume activity") }}
            </button>
            <button
              v-if="due.some((entry) => entry.project.id === p.id)"
              class="text-button"
              @click="beginBatch(1, p)"
            >
              {{ t("复习这门课", "Review this lesson") }}
            </button>
          </article>
        </div>
      </div>
      <div v-else-if="view === 'path' && project" class="page path-page">
        <button class="back-link" @click="navigate('library')">
          <ArrowLeft :size="16" />{{ t("返回学习库", "Back to library") }}
        </button>
        <div class="path-intro">
          <span class="eyebrow"
            >{{ project.course.subject }} / LEARNING PATH</span
          >
          <h1>{{ project.course.title }}</h1>
          <p>{{ project.course.summary }}</p>
          <p v-if="project.course.purpose">
            {{ t("我的目标", "My goal") }} · {{ project.course.purpose }}
          </p>
          <div
            v-if="project.course.learning_goals?.length"
            class="learning-goals"
          >
            <strong>{{
              t("学完你将能够", "After this lesson you can")
            }}</strong>
            <ul>
              <li
                v-for="(goal, index) in project.course.learning_goals"
                :key="index"
              >
                {{ goal }}
                <button
                  v-for="activity in project.course.scenes.filter((s) =>
                    s.goal_indices?.includes(index),
                  )"
                  :key="activity.id"
                  class="goal-link"
                  @click="selectScene(activity.id)"
                >
                  {{ activity.title }}
                </button>
              </li>
            </ul>
          </div>
          <div class="path-metadata">
            <span
              ><Route :size="16" />{{ project.course.scenes.length }}
              {{ t("个互动探索", "interactive activities") }}</span
            ><span
              ><CheckCircle2 :size="16" />{{
                project.progress.completed.length
              }}
              {{ t("个已完成", "completed") }}</span
            ><button class="text-button" @click="showSource">
              <BookOpen :size="16" />{{
                t("查看原始资料", "View original material")
              }}
            </button>
          </div>
        </div>
        <div v-if="finished" class="completion-banner">
          <Sparkles :size="26" />
          <div>
            <h2>
              {{
                t("这一段探索，你已经走过。", "You made this discovery yours.")
              }}
            </h2>
            <template v-if="review">
              <p v-for="activity in project.course.scenes" :key="activity.id">
                {{ activity.title }} ·
                {{
                  !project.progress.rounds?.[activity.id]?.submitted_at
                    ? t("未记录初答", "No first attempt recorded")
                    : project.progress.rounds?.[activity.id]?.assisted
                      ? t("初答前查看了帮助", "Used help before answering")
                      : t("初答前未查看帮助", "No help before answering")
                }}
                <span v-if="project.progress.rounds?.[activity.id]?.help_level">
                  · {{ t("最高帮助级别", "Highest help level") }}
                  {{ project.progress.rounds[activity.id]?.help_level }}/4
                </span>
              </p>
              <p
                v-for="entry in reviewHistory(project).filter(
                  (e) => e.round.completed_at,
                )"
                :key="entry.roundId"
              >
                {{ entry.item.title }} ·
                {{
                  entry.round.repeated
                    ? t("重练", "Repeated")
                    : t("新题", "New")
                }}
                ·
                {{
                  independentPass(entry.item, entry.round)
                    ? t(
                        "独立选对并自查完整",
                        "Independent choice and full self-check",
                      )
                    : entry.round.correct
                      ? t("选对，需再验证", "Correct choice, verify again")
                      : t("首答选错", "Incorrect first choice")
                }}
              </p>
              <p v-if="nextReview">
                {{ t("下次复习", "Next review") }} ·
                {{
                  nextReview.toLocaleDateString(
                    language === "zh" ? "zh-CN" : "en",
                  )
                }}
                {{
                  project.course.learning_goals?.[review.goal_indices?.[0] ?? 0]
                }}
                <button
                  class="text-button"
                  v-if="nextReview.getTime() <= now"
                  @click="beginBatch(1, project)"
                >
                  {{ t("复习这门课", "Review this lesson") }}
                </button>
              </p>
              <p v-else-if="reviewHistory(project).length">
                {{ t("本轮复习已完成", "Review cycle complete") }}
              </p>
            </template>
            <p v-else>
              {{
                t(
                  "所有任务已完成。回顾知识解释，或带着新的问题再试一次。",
                  "All activities completed. Review the explanations or explore again with a new question.",
                )
              }}
            </p>
          </div>
        </div>
        <div class="path-heading">
          <h2>{{ t("你的探索路线", "Your exploration path") }}</h2>
          <span class="small muted">{{
            t(
              "可以调整顺序，按自己的节奏学习",
              "Reorder the activities and learn at your own pace",
            )
          }}</span>
        </div>
        <div class="path-list">
          <article
            v-for="(s, i) in project.course.scenes"
            :key="s.id"
            class="path-card"
          >
            <span
              class="path-number"
              :class="{ done: project.progress.completed.includes(s.id) }"
              ><Check
                v-if="project.progress.completed.includes(s.id)"
                :size="20"
              /><template v-else>{{
                String(i + 1).padStart(2, "0")
              }}</template></span
            >
            <div class="path-card-content">
              <span class="scene-type"
                ><component :is="iconOf(s.type)" :size="14" />{{
                  phaseName(s.phase) || nameOf(s.type)
                }}</span
              >
              <h3>{{ s.title }}</h3>
              <p>{{ s.objective }}</p>
            </div>
            <div class="path-order">
              <button
                class="icon-button"
                :disabled="i === 0"
                :aria-label="t('上移任务', 'Move activity up')"
                @click="reorder(i, -1)"
              >
                <ArrowUp :size="16" /></button
              ><button
                class="icon-button"
                :disabled="i === project.course.scenes.length - 1"
                :aria-label="t('下移任务', 'Move activity down')"
                @click="reorder(i, 1)"
              >
                <ArrowDown :size="16" />
              </button>
            </div>
            <button class="button secondary" @click="selectScene(s.id)">
              {{
                project.progress.completed.includes(s.id)
                  ? t("再探索", "Explore again")
                  : t("开始", "Start")
              }}<ArrowRight :size="16" />
            </button>
          </article>
        </div>
        <MistakeLog :project="project" @record="updateRound" />
        <Creation
          v-if="project.course.creation"
          :key="project.id"
          :project="project"
          :projects="projects"
          @work="
            project.progress.work = $event;
            persist();
          "
          @route="
            project.progress.route = $event;
            persist();
          "
          @open="openProject"
        />
        <button class="saved-status" @click="persist">
          {{
            savedStatus ||
            t(
              "资料和学习进度保存在本机 SQLite 中",
              "Material and progress are saved in local SQLite",
            )
          }}
        </button>
      </div>
      <div
        v-else-if="view === 'review' && project && review && round"
        class="page path-page"
      >
        <div class="workspace-top">
          <button class="back-link" @click="navigate('library')">
            <ArrowLeft :size="16" />{{ t("返回学习库", "Back to library") }}
          </button>
          <button
            class="saved-status"
            :disabled="finishing"
            @click="retrySave(project)"
          >
            {{ savedStatus || t("保存在本机", "Saved locally") }}
          </button>
        </div>
        <p class="eyebrow">
          {{ t("本次复习", "Review session") }} · {{ position + 1 }} /
          {{ batch.length }}
        </p>
        <fieldset class="review-session" :disabled="finishing">
          <ReviewCard
            :key="JSON.stringify([project.id, roundId])"
            :project="project"
            :item="review"
            :round="round"
            @record="record"
            @finish="finishReview"
            @clarify="clarifyReview"
          />
        </fieldset>
        <button
          v-if="position + 1 < batch.length"
          class="text-button"
          :disabled="finishing"
          @click="beginTask(batch[++position])"
        >
          {{ t("先跳过，保留本题", "Skip and keep due") }}
        </button>
      </div>
      <div
        v-else-if="view === 'workspace' && project && scene"
        class="workspace"
      >
        <div class="workspace-top">
          <button class="back-link" @click="view = 'path'">
            <ArrowLeft :size="16" />{{ project.course.title }}</button
          ><button class="saved-status" @click="persist">
            <span class="connection-dot connected" />{{
              savedStatus || t("保存在本机", "Saved locally")
            }}
          </button>
        </div>
        <div class="workspace-grid" :class="{ writing }">
          <section class="activity-panel">
            <div class="activity-tabs" v-if="!writing">
              <button
                v-for="(s, i) in project.course.scenes"
                :key="s.id"
                :class="{
                  active: s.id === scene.id,
                  done: project.progress.completed.includes(s.id),
                }"
                @click="selectScene(s.id)"
              >
                <Check
                  v-if="project.progress.completed.includes(s.id)"
                  :size="14"
                /><span v-else>{{ i + 1 }}</span
                >{{ review ? s.title : nameOf(s.type) }}
              </button>
            </div>
            <div class="activity-heading">
              <span class="eyebrow"
                >{{ phaseName(scene.phase) || nameOf(scene.type) }} /
                {{
                  String(project.course.scenes.indexOf(scene) + 1).padStart(
                    2,
                    "0",
                  )
                }}</span
              >
              <h1>{{ scene.title }}</h1>
            </div>
            <TeachBack
              v-if="
                scene.type === 'recall' && scene.teach_back_question && round
              "
              :key="JSON.stringify([project.id, scene.id])"
              :scene="scene"
              :project="project"
              :round="round"
              :settings="settings"
              @record="record"
              @draft="saveDraft"
              @answer="answer"
              @next="next"
            />
            <ScenePlayer
              v-else
              :key="project.id + scene.id"
              :scene="scene"
              :progress="project.progress"
              :round="round"
              @record="record"
              @answer="answer"
              @draft="saveDraft"
              @next="next"
            />
            <MistakeNote
              v-if="round"
              :key="scene.id"
              class="lesson-note"
              :scene="scene"
              :round="round"
              @record="record"
            />
            <details
              v-if="
                review
                  ? project.progress.completed.includes(scene.id)
                  : scene.type !== 'recall' ||
                    project.progress.completed.includes(scene.id)
              "
              class="explanation-details"
            >
              <summary>
                <BookOpen :size="17" />{{
                  t("知识解释与原文依据", "Explanation & source evidence")
                }}<Plus :size="16" />
              </summary>
              <p>{{ scene.explanation }}</p>
              <blockquote v-if="scene.quote">{{ scene.quote }}</blockquote>
              <p v-else class="small muted">
                {{
                  t(
                    "此知识点暂无可核对的原文摘录。请结合资料或其他可靠来源判断。",
                    "No verified source excerpt for this concept. Check the material or other reliable references.",
                  )
                }}
              </p>
              <button class="text-button" @click="showSource">
                {{ t("打开完整原文", "Open full source")
                }}<ArrowUpRight :size="14" />
              </button>
            </details>
          </section>
          <TutorPanel
            v-show="!writing"
            :project="project"
            :scene="scene"
            :settings="settings"
            @settings="settingsOpen = true"
            @source="showSource"
            @help="markHelp"
          />
        </div>
      </div>
    </main>
    <SettingsModal
      v-if="settingsOpen"
      :settings="settings"
      :remember-key="rememberKey"
      @close="settingsOpen = false"
      @save="applySettings"
      @clear="applySettings({ ...settings, api_key: '' }, false)"
    />
    <div
      v-if="sourceOpen && project"
      class="modal-backdrop"
      @click.self="sourceOpen = false"
    >
      <section
        class="modal source-modal"
        role="dialog"
        aria-modal="true"
        :aria-label="t('原始资料', 'Original material')"
      >
        <div class="modal-top">
          <span class="eyebrow">{{ t("原始资料", "ORIGINAL MATERIAL") }}</span
          ><button
            class="icon-button"
            @click="sourceOpen = false"
            :aria-label="t('关闭', 'Close')"
          >
            <X :size="20" />
          </button>
        </div>
        <h2>{{ project.source_name }}</h2>
        <p v-if="project.source_kind === 'topic'" class="notice">
          {{
            t(
              "这是用户输入的主题，课程内容由 AI 生成，并非原文提取。",
              "This is a user-entered topic. Course content is AI-generated, not extracted from a source.",
            )
          }}
        </p>
        <div class="source-text">{{ project.source }}</div>
      </section>
    </div>
    <div
      v-if="deleteTarget"
      class="modal-backdrop"
      @click.self="deleteTarget = null"
    >
      <section class="modal small-modal" role="dialog" aria-modal="true">
        <h2>{{ t("删除这次探索？", "Delete this exploration?") }}</h2>
        <p>{{ deleteTarget.course.title }}</p>
        <p class="muted">
          {{
            t(
              "资料和学习进度将从本机移除，此操作无法撤销。",
              "Material and progress will be removed from this device. This cannot be undone.",
            )
          }}
        </p>
        <div class="modal-actions">
          <button class="button secondary" @click="deleteTarget = null">
            {{ t("保留", "Keep it") }}</button
          ><button class="button danger" @click="remove">
            {{ t("确认删除", "Delete") }}
          </button>
        </div>
      </section>
    </div>
    <div v-if="helpOpen" class="modal-backdrop" @click.self="helpOpen = false">
      <section class="modal" role="dialog" aria-modal="true">
        <div class="modal-top">
          <FlaskConical :size="27" /><button
            class="icon-button"
            @click="helpOpen = false"
            :aria-label="t('关闭', 'Close')"
          >
            <X :size="20" />
          </button>
        </div>
        <h2>WonderLab · MVP</h2>
        <p>
          {{
            t(
              "先体验精选示例，再连接自己的 API，上传资料并生成学习路线。通过实验、决策和排序探索知识。",
              "Try a curated example, then connect your API and turn your material into a learning path. Explore through experiments, decisions, and ordering challenges.",
            )
          }}
        </p>
        <p class="muted">
          {{
            t(
              "支持可提取文字的 PDF（12 MB / 150 页 / 60,000 字符）。扫描件需先 OCR。学习资料存储在本机；生成与辅导时会发送至所选 API 服务。",
              "Supports text-based PDFs (12 MB / 150 pages / 60,000 characters). Scans require OCR. Material is stored locally and sent to your chosen API provider for generation and tutoring.",
            )
          }}
        </p>
        <button class="button primary" @click="helpOpen = false">
          {{ t("继续探索", "Keep exploring") }}<ArrowRight :size="16" />
        </button>
      </section>
    </div>
  </div>
</template>
