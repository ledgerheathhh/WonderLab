<script setup lang="ts">
import { computed, ref } from "vue";
import {
  ArrowDown,
  ArrowUp,
  Check,
  GripVertical,
  RotateCcw,
  Sparkles,
  ArrowRight,
} from "lucide-vue-next";
import type { Scene, Progress, LearningRound } from "../types";
import { firstAttempt } from "../learning";
import ExperimentBoard from "./ExperimentBoard.vue";
import Observation from "./Observation.vue";
import { t } from "../i18n";
const props = defineProps<{
  scene: Scene;
  progress: Progress;
  round?: LearningRound;
}>();
const emit = defineEmits<{
  answer: [value: string | number | string[], correct: boolean];
  draft: [value: string];
  record: [patch: LearningRound];
  next: [];
}>();
const diagnostic = computed(() => props.scene.diagnostic);
const diagnosing = computed(
  () =>
    diagnostic.value && props.round && props.round.diagnostic_choice == null,
);
const diagnosticAnswer = computed(() =>
  diagnostic.value?.options.find(
    (o) => o.id === props.round?.diagnostic_choice,
  ),
);
const confidence = ref(props.round?.confidence);
const inquiry = computed(
  () => props.scene.type === "experiment" && props.scene.inquiry,
);
const previous = props.progress.answers[props.scene.id];
const value = ref(
  props.scene.type === "experiment"
    ? typeof previous === "number"
      ? previous
      : props.scene.min
    : 0,
);
const selected = ref(typeof previous === "string" ? previous : "");
const response = ref(typeof previous === "string" ? previous : ""),
  reviewed = ref(
    !!props.round?.reference_seen &&
      previous === props.round.revision &&
      !!response.value.trim(),
  ),
  checkpoints = ref<string[]>(
    reviewed.value ? [...(props.round?.checkpoints ?? [])] : [],
  );
const order = ref(
  props.scene.type === "sort"
    ? Array.isArray(previous)
      ? previous
      : shuffled(props.scene.items.map((x) => x.id))
    : [],
);
const feedback = ref(""),
  checked = ref(false),
  correct = ref(false),
  dragging = ref<number | null>(null);
const done = computed(() => props.progress.completed.includes(props.scene.id));
function shuffled(ids: string[]) {
  const result = [...ids];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  if (result.join() === ids.join()) result.reverse();
  return result;
}
function move(index: number, target: number) {
  if (target < 0 || target >= order.value.length) return;
  const next = [...order.value];
  next.splice(target, 0, next.splice(index, 1)[0]!);
  order.value = next;
  checked.value = false;
}
function drop(index: number) {
  if (dragging.value !== null) move(dragging.value, index);
  dragging.value = null;
}
function submit() {
  const s = props.scene;
  let answer: string | number | string[];
  if (s.type === "experiment") {
    correct.value =
      value.value >= s.target_min! - 1e-8 &&
      value.value <= s.target_max! + 1e-8;
    answer = value.value;
    feedback.value = correct.value
      ? s.explanation
      : t(
          "对照目标结果，观察参数变化如何影响结果，再试一次。",
          "Compare the result with the goal. Observe how changing the parameter affects it, then try again.",
        );
  } else if (s.type === "decision") {
    const option = s.options.find((o) => o.id === selected.value);
    if (!option) return;
    correct.value = option.correct;
    answer = selected.value;
    feedback.value = option.feedback;
  } else if (s.type === "recall") {
    if (!reviewed.value || !response.value.trim()) return;
    correct.value = s.checkpoints.every((point) =>
      checkpoints.value.includes(point),
    );
    answer = response.value.trim();
    if (props.round)
      emit("record", { checkpoints: [...checkpoints.value], revision: answer });
    feedback.value = correct.value
      ? s.explanation
      : t(
          "还有要点未覆盖。对照参考思路补充你的解释，再重新自查。",
          "Some points still need work. Revise your explanation using the reference, then check again.",
        );
  } else {
    correct.value = order.value.every((id, i) => id === s.correct_order[i]);
    answer = [...order.value];
    const conflict = s.correct_order.findIndex(
      (id, i, ids) =>
        i > 0 && order.value.indexOf(ids[i - 1]) > order.value.indexOf(id),
    );
    const label = (i: number) =>
      s.items.find((item) => item.id === s.correct_order[i])!.text;
    feedback.value = correct.value
      ? s.explanation
      : t(
          `「${label(conflict - 1)}」应排在「${label(conflict)}」前面。先调整这两步，再看看后续顺序。`,
          `“${label(conflict - 1)}” should precede “${label(conflict)}”. Revisit these two steps first.`,
        );
  }
  if (props.round && !props.round.submitted_at && s.type !== "recall") {
    emit("record", {
      ...firstAttempt(
        props.round,
        Array.isArray(answer) ? JSON.stringify(answer) : String(answer),
        correct.value,
      ),
      confidence: confidence.value,
    });
  }
  checked.value = true;
  emit("answer", answer, correct.value);
}
function reset() {
  checked.value = false;
  feedback.value = "";
  selected.value = "";
  confidence.value = null;
  response.value = "";
  reviewed.value = false;
  checkpoints.value = [];
  if (props.round && props.scene.type === "recall") emit("draft", "");
  if (props.scene.type === "experiment") value.value = props.scene.min;
  if (props.scene.type === "sort")
    order.value = shuffled(props.scene.items.map((x) => x.id));
}
function finishObservation(answer: string) {
  emit("answer", answer, true);
  emit("next");
}
function submitExplanation() {
  if (props.round) {
    emit("record", {
      ...firstAttempt(props.round, response.value.trim()),
      revision: response.value,
      checkpoints: [...checkpoints.value],
      reference_seen: true,
    });
  }
  emit("draft", response.value);
  reviewed.value = true;
}
</script>
<template>
  <div v-if="diagnosing && diagnostic" class="scene-body">
    <div class="recall-board">
      <strong>{{
        t("先试一道 · 不计入进度", "Quick precheck · ungraded")
      }}</strong>
      <p>{{ diagnostic.question }}</p>
      <div class="options">
        <button
          class="option"
          v-for="option in diagnostic.options"
          :key="option.id"
          @click="emit('record', { diagnostic_choice: option.id })"
        >
          {{ option.text }}
        </button>
      </div>
      <button
        class="text-button"
        @click="emit('record', { diagnostic_choice: '' })"
      >
        {{ t("跳过，直接学习", "Skip to lesson") }}
      </button>
    </div>
  </div>
  <div v-else class="scene-body">
    <p v-if="diagnosticAnswer" class="context-card" role="status">
      {{ diagnosticAnswer.feedback }}
    </p>
    <div class="scene-goal">
      <span class="eyebrow">{{ t("本次探索目标", "YOUR MISSION") }}</span>
      <p>{{ scene.objective }}</p>
    </div>
    <details
      v-if="!inquiry && (scene.introduction || scene.worked_example)"
      class="teaching-card"
      :open="scene.phase === 'guided' && !diagnosticAnswer?.correct"
    >
      <summary>
        {{ t("理解概念与推理示例", "Concept & worked example") }}
      </summary>
      <p v-if="scene.introduction">{{ scene.introduction }}</p>
      <template v-if="scene.worked_example">
        <strong>{{ t("跟着推理一次", "Follow the reasoning") }}</strong>
        <p>{{ scene.worked_example }}</p>
      </template>
    </details>
    <template v-if="scene.type === 'experiment'">
      <Observation
        v-if="scene.inquiry && round"
        :round="round"
        :scene="scene"
        @record="emit('record', $event)"
        @answer="finishObservation"
      >
        <ExperimentBoard v-model="value" :scene="scene" />
      </Observation>
      <ExperimentBoard
        v-else
        v-model="value"
        :scene="scene"
        @update:model-value="checked = false"
      />
    </template>
    <template v-else-if="scene.type === 'decision'">
      <div class="context-card">
        <span class="eyebrow">{{ t("进入情境", "THE SCENARIO") }}</span>
        <p>{{ scene.context }}</p>
      </div>
      <div class="options">
        <button
          v-for="(option, i) in scene.options"
          :key="option.id"
          :class="['option', { selected: selected === option.id }]"
          @click="
            selected = option.id;
            checked = false;
          "
        >
          <span class="option-letter">{{ String.fromCharCode(65 + i) }}</span
          ><span>{{ option.text }}</span
          ><Check v-if="selected === option.id" :size="18" />
        </button>
      </div>
      <fieldset v-if="round && !round.submitted_at" class="confidence">
        <legend>
          {{ t("有多少把握？（可选）", "How confident are you? (optional)") }}
        </legend>
        <label v-for="key in ['sure', 'unsure', 'guess'] as const" :key="key">
          <input type="radio" v-model="confidence" :value="key" />
          {{
            key === "sure"
              ? t("确定", "Sure")
              : key === "guess"
                ? t("靠猜", "Guessing")
                : t("有点把握", "Somewhat sure")
          }}
        </label>
      </fieldset>
    </template>
    <template v-else-if="scene.type === 'recall'">
      <div class="recall-board">
        <label for="recall-response">{{ scene.question }}</label>
        <p class="small muted">
          {{
            t(
              "先用自己的话作答，再对照参考思路。这是自我检查，不是 AI 评分。",
              "Answer in your own words before viewing the reference. This is self-assessment, not AI grading.",
            )
          }}
        </p>
        <div v-if="round?.first" class="reference-answer">
          <strong>{{ t("我的初答", "My first answer") }}</strong>
          <p>{{ round.first }}</p>
          <p>
            {{
              t(
                "可以修改下方解释，再对照参考思路。",
                "Revise your explanation below or compare it with the reference.",
              )
            }}
          </p>
        </div>
        <textarea
          id="recall-response"
          v-model="response"
          rows="5"
          maxlength="6000"
          @input="
            reviewed = false;
            checked = false;
            checkpoints = [];
          "
          @change="emit('draft', response)"
        />
        <div v-if="reviewed" class="reference-answer">
          <strong>{{ t("参考思路", "Reference reasoning") }}</strong>
          <p>{{ scene.reference_answer }}</p>
          <strong>{{ t("我的解释已经覆盖", "My explanation covers") }}</strong>
          <label
            v-for="point in scene.checkpoints"
            :key="point"
            class="checkpoint"
          >
            <input
              v-model="checkpoints"
              type="checkbox"
              :value="point"
              @change="
                checked = false;
                if (round) emit('record', { checkpoints: [...checkpoints] });
              "
            />
            <span>{{ point }}</span>
          </label>
        </div>
      </div>
    </template>
    <template v-else>
      <p class="small muted">
        {{
          t(
            "拖拽卡片，或使用上下箭头调整顺序。",
            "Drag the cards or use the arrows to reorder them.",
          )
        }}
      </p>
      <div class="sort-list">
        <div
          v-for="(id, i) in order"
          :key="id"
          class="sort-item"
          draggable="true"
          @dragstart="dragging = i"
          @dragend="dragging = null"
          @dragover.prevent
          @drop.prevent="drop(i)"
        >
          <GripVertical :size="18" class="muted" /><span class="sort-number">{{
            i + 1
          }}</span
          ><span class="sort-text">{{
            scene.items.find((x) => x.id === id)?.text
          }}</span>
          <div>
            <button
              class="icon-button"
              :disabled="i === 0"
              :aria-label="t('上移', 'Move up')"
              @click="move(i, i - 1)"
            >
              <ArrowUp :size="17" /></button
            ><button
              class="icon-button"
              :disabled="i === order.length - 1"
              :aria-label="t('下移', 'Move down')"
              @click="move(i, i + 1)"
            >
              <ArrowDown :size="17" />
            </button>
          </div>
        </div>
      </div>
    </template>
    <div v-if="checked" class="feedback" :class="{ correct }" role="status">
      <span class="feedback-title"
        ><Sparkles :size="18" />{{
          scene.type === "recall" && correct
            ? t("自查完成", "Self-check complete")
            : correct
              ? t("你发现了！", "You got it!")
              : t("再探索一下", "Keep exploring")
        }}</span
      >
      <p>{{ feedback }}</p>
    </div>
    <div v-if="done && !checked" class="done-note">
      <Check :size="16" />{{
        t(
          "已完成 · 你可以随时重新探索",
          "Completed · You can explore again anytime",
        )
      }}
    </div>
    <div v-if="!inquiry" class="scene-actions">
      <button class="button secondary" @click="reset">
        <RotateCcw :size="16" />{{ t("重置", "Reset") }}</button
      ><button
        v-if="scene.type === 'recall' && !reviewed"
        class="button primary"
        :disabled="!response.trim()"
        @click="submitExplanation()"
      >
        {{ t("对照参考思路", "Compare with reference")
        }}<ArrowRight :size="16" /></button
      ><button
        v-else-if="checked && correct"
        class="button primary"
        @click="emit('next')"
      >
        {{ t("继续学习", "Continue") }}<ArrowRight :size="16" /></button
      ><button
        v-else
        class="button primary"
        :disabled="scene.type === 'decision' && !selected"
        @click="submit"
      >
        {{
          scene.type === "recall"
            ? t("提交自查", "Submit self-check")
            : t("验证我的发现", "Check my discovery")
        }}<ArrowRight :size="16" />
      </button>
    </div>
  </div>
</template>
