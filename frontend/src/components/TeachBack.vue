<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from "vue";
import type { LearningRound, Project, Recall, Settings } from "../types";
import { firstAttempt } from "../learning";
import { request } from "../api";
import { t, language } from "../i18n";

const props = defineProps<{
  project: Project;
  scene: Recall;
  round: LearningRound;
  settings: Settings;
}>();
const emit = defineEmits<{
  record: [patch: LearningRound];
  draft: [value: string];
  answer: [value: string, correct: boolean];
  next: [];
}>();

const previous = props.project.progress.answers[props.scene.id];
const draft = ref(
  typeof previous === "string"
    ? previous
    : props.round.revision || props.round.first || "",
);
const reflection = ref(
  props.round.reflection?.length
    ? [...props.round.reflection]
    : props.scene.checkpoints.map(() => "" as const),
);
const covered = ref(
  draft.value === props.round.revision
    ? [...(props.round.checkpoints ?? [])]
    : [],
);
const blank = computed(() => props.round.blank_recall && !props.round.first);
const connected = computed(
  () => !!(props.settings.api_key && props.settings.model),
);
const complete = ref(
  !!props.round.completed_at &&
    covered.value.length === props.scene.checkpoints.length,
);
const pending = ref(false);
let active: AbortController | undefined;
function cancel() {
  active?.abort();
  active = undefined;
  pending.value = false;
}
onBeforeUnmount(cancel);

function compare() {
  if (!draft.value.trim()) return;
  emit("record", {
    ...firstAttempt(props.round, draft.value.trim()),
    reference_seen: true,
    revision: draft.value,
  });
  emit("draft", draft.value);
}
async function ask() {
  if (props.round.follow_up_requested || pending.value) return;
  const first = props.round.first || draft.value.trim();
  if (!first) return;
  emit("draft", draft.value);
  emit("record", {
    ...firstAttempt(props.round, first),
    revision: draft.value,
    follow_up_requested: true,
    follow_up: props.scene.teach_back_question ?? "",
  });
  if (!connected.value) return;
  const controller = new AbortController();
  active = controller;
  pending.value = true;
  const timeout = window.setTimeout(() => controller.abort(), 18000);
  try {
    const result = await request<{ answer: string }>("/chat", {
      method: "POST",
      signal: controller.signal,
      body: JSON.stringify({
        mode: "teach_back",
        question: first,
        language: language.value,
        project: props.project,
        scene_id: props.scene.id,
        settings: props.settings,
      }),
    });
    if (
      active === controller &&
      !controller.signal.aborted &&
      result.answer?.trim()
    )
      emit("record", { follow_up: result.answer.trim() });
  } catch {
    // The fixed question is already saved, including when the learner leaves mid-request.
  } finally {
    clearTimeout(timeout);
    if (active === controller) cancel();
  }
}
function edit() {
  covered.value = [];
  complete.value = false;
  if (props.round.checkpoints?.length) emit("record", { checkpoints: [] });
}
function reset() {
  cancel();
  draft.value = "";
  edit();
  emit("draft", "");
}
function finish() {
  if (
    !draft.value.trim() ||
    complete.value ||
    covered.value.length !== props.scene.checkpoints.length
  )
    return;
  complete.value = true;
  emit("record", { revision: draft.value, checkpoints: [...covered.value] });
  emit("answer", draft.value, true);
}
</script>

<template>
  <div class="scene-body">
    <div class="recall-board">
      <template v-if="!round.first">
        <button
          class="text-button"
          @click="emit('record', { blank_recall: !blank })"
        >
          {{
            blank
              ? t("返回引导问题", "Show guiding question")
              : t("先自己写 · 白纸回忆", "Write from memory")
          }}
        </button>
        <p v-if="blank">
          {{ project.course.title }} ·
          {{
            t(
              "凭记忆写下原理、例子和一个还没想清的问题。",
              "Write the principle, an example and one open question from memory.",
            )
          }}
        </p>
        <p v-else>{{ scene.question }}</p>
      </template>
      <div v-else class="draft-pair">
        <div>
          <strong>{{ t("我的初答", "My first answer") }}</strong>
          <p>{{ round.first }}</p>
        </div>
        <div v-if="round.reference_seen">
          <strong>{{ t("参考思路", "Reference reasoning") }}</strong>
          <p>{{ scene.reference_answer }}</p>
        </div>
      </div>
      <div
        v-if="round.blank_recall && round.reference_seen"
        class="reference-answer"
      >
        <strong>{{
          t("初稿中有哪些遗漏？", "What did your first draft miss?")
        }}</strong>
        <label
          v-for="(point, i) in scene.checkpoints"
          :key="i"
          class="reflection"
        >
          {{ point }}
          <select
            v-model="reflection[i]"
            @change="emit('record', { reflection: [...reflection] })"
          >
            <option value="">{{ t("未标记", "Unmarked") }}</option>
            <option value="covered">{{ t("已写到", "Covered") }}</option>
            <option value="missed">{{ t("漏掉", "Missed") }}</option>
            <option value="verify">{{ t("需要核对", "Verify") }}</option>
          </select>
        </label>
      </div>
      <p v-if="pending" role="status">
        {{ t("Wonder 正在读你的初稿…", "Wonder is reading your draft…") }}
      </p>
      <p
        v-else-if="round.follow_up_requested"
        class="context-card"
        role="status"
      >
        <strong
          >Wonder ·
          {{
            round.follow_up === scene.teach_back_question
              ? t("固定追问", "Practice question")
              : t("AI 追问", "AI question")
          }}</strong
        ><br />
        {{ round.follow_up || scene.teach_back_question }}
      </p>
      <label for="teach-draft">{{
        round.first
          ? t("修订解释", "Revise your explanation")
          : t("我的解释", "My explanation")
      }}</label>
      <textarea
        id="teach-draft"
        v-model="draft"
        rows="5"
        maxlength="6000"
        @input="edit"
        @change="emit('draft', draft)"
      />
      <template v-if="!round.follow_up_requested && !complete">
        <button class="text-button" :disabled="!draft.trim()" @click="ask">
          {{
            connected
              ? t("请 AI 根据初稿追问一次", "Ask AI about the first draft")
              : t("听听 Wonder 的追问", "Ask Wonder")
          }}
        </button>
        <p class="small muted" v-if="connected">
          {{
            t(
              "仅向模型发送初稿、题干、目标和相关摘录。",
              "Shares the first draft, question, objective and relevant excerpt with your model.",
            )
          }}
        </p>
      </template>
      <div v-if="round.reference_seen" class="reference-answer">
        <strong>{{
          t("当前解释已覆盖 · 自查", "Self-check your current explanation")
        }}</strong>
        <label
          v-for="point in scene.checkpoints"
          :key="point"
          class="checkpoint"
        >
          <input
            type="checkbox"
            v-model="covered"
            :value="point"
            @change="
              complete = false;
              emit('record', { checkpoints: [...covered], revision: draft });
            "
          />
          {{ point }}
        </label>
      </div>
      <p v-if="complete">{{ scene.explanation }}</p>
      <div class="scene-actions">
        <button class="button secondary" @click="reset">
          {{ t("重置", "Reset") }}
        </button>
        <button
          v-if="!round.reference_seen"
          class="button primary"
          :disabled="!draft.trim()"
          @click="compare"
        >
          {{ t("对照参考思路", "Compare with reference") }}
        </button>
        <button
          v-else-if="complete"
          class="button primary"
          @click="emit('next')"
        >
          {{ t("继续学习", "Continue") }}
        </button>
        <button
          v-else
          class="button primary"
          :disabled="
            !draft.trim() || covered.length !== scene.checkpoints.length
          "
          @click="finish"
        >
          {{ t("提交自查", "Submit self-check") }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.draft-pair {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 230px), 1fr));
  gap: 18px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.draft-pair p,
.recall-board > p {
  margin: 10px 0;
}
.reflection {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin: 10px 0;
}
select {
  padding: 6px;
  border: 1px solid #c3d5ad;
  color: inherit;
  background: white;
  border-radius: 6px;
}
</style>
