<script setup lang="ts">
import { computed, ref } from "vue";
import type { LearningRound, Project, ReviewItem } from "../types";
import { firstAttempt, independentPass, reviewHistory } from "../learning";
import { t } from "../i18n";
import MistakeNote from "./MistakeNote.vue";

const props = defineProps<{
  project: Project;
  item: ReviewItem;
  round: LearningRound;
}>();
const emit = defineEmits<{
  record: [patch: LearningRound];
  finish: [];
  clarify: [note: string];
}>();
const choice = ref(props.round.first || props.round.revision || "");
const reason = ref(props.round.reason || "");
const checks = ref([...(props.round.checkpoints ?? [])]);
const correction = ref(props.round.correction || "");
const selection = computed(() =>
  props.item.options.find((o) => o.id === choice.value),
);
const independent = computed(() =>
  independentPass(props.item, {
    ...props.round,
    checkpoints: checks.value,
  }),
);
const unsureMistake = computed(
  () => !props.round.correct && props.round.confidence !== "sure",
);
const prior = computed(() => {
  const previous = reviewHistory(props.project)
    .filter((e) => e.round.completed_at)
    .at(-1);
  if (previous) return previous.round;
  const transfer = props.project.course.scenes.find(
    (s) => s.phase === "transfer",
  );
  return transfer && props.project.progress.rounds?.[transfer.id];
});
const example = computed(() =>
  props.project.course.scenes.find(
    (s) =>
      s.phase === "guided" &&
      s.goal_indices?.includes(props.item.goal_indices?.[0] ?? 0),
  ),
);

const clarification = ref("");
const canClarify = computed(() => {
  const items = props.project.course.review_items ?? [];
  return (
    props.round.correct === false &&
    prior.value?.correct === false &&
    items.length > 1 &&
    items.length < 30 &&
    !props.item.source_id &&
    !items.some((item) => item.source_id === props.item.id) &&
    props.item.context.length < 3900
  );
});

function submit() {
  if (!selection.value || !reason.value.trim() || props.round.submitted_at)
    return;
  emit("record", {
    ...firstAttempt(props.round, choice.value, selection.value.correct),
    reason: reason.value.trim(),
    reference_seen: true,
  });
}

function finish() {
  if (
    !props.round.submitted_at ||
    props.round.completed_at ||
    (!independent.value && !correction.value.trim())
  )
    return;
  if (correction.value !== (props.round.correction ?? ""))
    emit("record", { correction: correction.value });
  emit("finish");
}
</script>

<template>
  <section class="activity-panel">
    <div class="activity-heading">
      <span class="eyebrow">{{ t("到期复习", "Review") }}</span>
      <span v-if="round.repeated" class="eyebrow">{{
        t(" · 同源题重练", " · Repeat practice")
      }}</span>
      <h1>{{ item.title }}</h1>
    </div>
    <div class="scene-body">
      <p class="context-card">{{ item.context }}</p>
      <div class="options">
        <button
          v-for="option in item.options"
          :key="option.id"
          class="option"
          :disabled="!!round.submitted_at"
          :aria-pressed="choice === option.id"
          :class="{ selected: choice === option.id }"
          @click="
            choice = option.id;
            emit('record', { revision: choice });
          "
        >
          {{ option.text }}
        </button>
      </div>
      <div class="recall-board">
        <label
          >{{ t("我的理由", "My reasoning") }}
          <textarea
            v-model="reason"
            rows="3"
            maxlength="6000"
            :readonly="!!round.submitted_at"
            @change="emit('record', { reason })"
          />
        </label>
        <template v-if="!round.submitted_at">
          <fieldset class="confidence">
            <legend>
              {{
                t("有多少把握？（可选）", "How confident are you? (optional)")
              }}
            </legend>
            <label
              v-for="key in ['sure', 'unsure', 'guess'] as const"
              :key="key"
            >
              <input
                type="radio"
                name="review-confidence"
                :checked="round.confidence === key"
                @change="emit('record', { confidence: key })"
              />
              {{
                key === "sure"
                  ? t("确定", "Sure")
                  : key === "guess"
                    ? t("靠猜", "Guessing")
                    : t("有点把握", "Somewhat sure")
              }}
            </label>
          </fieldset>
          <details class="hint-card">
            <summary @click="emit('record', { assisted: true, help_level: 1 })">
              {{
                round.assisted
                  ? t("已查看提示", "Hint used")
                  : t("需要一点提示", "Show a hint")
              }}
            </summary>
            <p v-if="round.assisted">{{ item.hint }}</p>
          </details>
          <button
            class="button primary"
            @click="submit"
            :disabled="!choice || !reason.trim()"
          >
            {{ t("提交回答", "Submit answer") }}
          </button>
        </template>
        <div v-else class="reference-answer">
          <strong role="status">{{
            round.correct
              ? t("选择正确", "Correct choice")
              : t("选择有误", "Incorrect choice")
          }}</strong>
          <template v-if="unsureMistake">
            <p v-if="example?.worked_example || example?.support?.[2]">
              {{ example.worked_example || example.support?.[2] }}
            </p>
            <p>
              {{ item.hint }}
              {{
                t(
                  "试着补上最后一步，再对照答案。",
                  "Try the last step, then compare your solution.",
                )
              }}
            </p>
          </template>
          <div v-else-if="!round.correct" class="comparison">
            <div>
              <strong>{{ t("我的初答", "First choice") }}</strong>
              <p>{{ selection?.text }}</p>
            </div>
            <div>
              <strong>{{ t("核对条件", "Check the conditions") }}</strong>
              <p>{{ selection?.feedback }}</p>
            </div>
          </div>
          <details :open="!unsureMistake" class="teaching-card">
            <summary>
              {{ t("核对答案和理由", "Check the answer and reasoning") }}
            </summary>
            <p>{{ item.options.find((o) => o.correct)?.text }}</p>
            <p>{{ item.explanation }}</p>
          </details>
          <details
            v-if="prior && (prior.reason || prior.first)"
            class="teaching-card"
          >
            <summary>
              {{ t("上次我是怎么解释的？", "My previous explanation") }}
            </summary>
            <p>
              {{
                prior.correction ||
                prior.reason ||
                prior.revision ||
                prior.first
              }}
            </p>
            <p v-if="prior.check_action">{{ prior.check_action }}</p>
          </details>
          <p>
            {{
              t(
                "自查初答的理由，未提到的要点留空。",
                "Check your original reasoning. Leave missing points unchecked.",
              )
            }}
          </p>
          <label
            v-for="point in item.checkpoints"
            :key="point"
            class="checkpoint"
          >
            <input
              type="checkbox"
              v-model="checks"
              :value="point"
              @change="emit('record', { checkpoints: [...checks] })"
            />{{ point }}
          </label>
          <label v-if="!independent" class="correction">
            {{
              round.correct
                ? t("请补充选择的依据。", "Explain the basis for your choice.")
                : round.confidence === "sure"
                  ? t(
                      "哪个条件改变了你的判断？请写出新的理由。",
                      "Which condition changes your conclusion? Explain your correction.",
                    )
                  : t(
                      "补全推理，写下订正后的结论。",
                      "Finish the reasoning and write your corrected conclusion.",
                    )
            }}
            <textarea
              rows="2"
              v-model="correction"
              maxlength="6000"
              @change="emit('record', { correction })"
            />
          </label>
          <details v-if="canClarify" class="teaching-card">
            <summary>
              {{
                t(
                  "连续答错了？给题干补一句说明",
                  "Missed twice? Clarify the question",
                )
              }}
            </summary>
            <label
              >{{
                t(
                  "只补充背景或拆分步骤，不要更改条件、选项或写出答案。新题用尽后按同源题重练。",
                  "Add context or break down the steps. Keep conditions and choices unchanged and omit the answer. This counts as repeat practice after new cases run out.",
                )
              }}
              <textarea
                v-model="clarification"
                rows="2"
                :maxlength="Math.min(300, 3999 - item.context.length)"
              />
            </label>
            <button
              class="text-button"
              :disabled="!clarification.trim()"
              @click="emit('clarify', clarification.trim())"
            >
              {{ t("保存同源题", "Save for repeat practice") }}
            </button>
          </details>
          <MistakeNote
            v-if="!independent || round.cause"
            :round="round"
            @record="emit('record', $event)"
          />
          <p
            v-if="
              !independent && (project.course.review_items?.length ?? 0) > 1
            "
          >
            {{
              t(
                "完成订正后，明天再独立试一次。",
                "After correcting, try again independently tomorrow.",
              )
            }}
          </p>
          <button
            class="button primary"
            :disabled="!independent && !correction.trim()"
            @click="finish"
          >
            {{ t("完成复习", "Finish review") }}
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.recall-board,
.hint-card,
.correction,
.button {
  display: block;
  margin-top: 16px;
}
.comparison {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 180px), 1fr));
  gap: 16px;
  margin-top: 14px;
}
</style>
