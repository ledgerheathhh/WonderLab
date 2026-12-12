<script setup lang="ts">
import { computed, ref } from "vue";
import type { Experiment, LearningRound } from "../types";
import { interpolate } from "../types";
import { firstAttempt } from "../learning";
import { t } from "../i18n";

const props = defineProps<{ scene: Experiment; round: LearningRound }>();
const emit = defineEmits<{
  record: [patch: LearningRound];
  answer: [value: string, correct: boolean];
}>();
const prediction = ref("");
const reason = ref(props.round.reason ?? "");
const explanation = ref(props.round.revision ?? "");
const values = computed(() =>
  props.scene.inquiry!.map((x) => interpolate(props.scene.points, x)),
);
const intervals = computed(() => {
  const [a, b, c] = props.scene.inquiry!;
  return [
    a + "–" + b + " " + props.scene.unit,
    b + "–" + c + " " + props.scene.unit,
  ];
});
const fmt = (n: number) =>
  n.toLocaleString(undefined, { maximumFractionDigits: 2 });

function predict(skip: boolean) {
  const choice = skip ? t("跳过预测", "Skipped") : prediction.value;
  emit("record", {
    ...firstAttempt(props.round, choice),
    reason: skip ? "" : reason.value,
  });
}
function compare() {
  emit("record", { revision: explanation.value, reference_seen: true });
}
</script>

<template>
  <div v-if="!round.submitted_at" class="recall-board">
    <strong>{{
      t("先预测，再看曲线", "Predict before seeing the graph")
    }}</strong>
    <p>
      {{ scene.result_label }} ·
      {{ t("哪一段增量更大？", "Which interval has the larger increase?") }}
    </p>
    <div class="options">
      <button
        v-for="choice in [
          intervals[0],
          t('一样多', 'Equal gains'),
          intervals[1],
          t('暂不确定', 'Unsure'),
        ]"
        :key="choice"
        class="option"
        :aria-pressed="prediction === choice"
        :class="{ selected: prediction === choice }"
        @click="prediction = choice"
      >
        {{ choice }}
      </button>
    </div>
    <label
      >{{ t("你是怎么想的？", "What makes you think so?") }}
      <textarea
        v-model="reason"
        rows="2"
        maxlength="1000"
        @change="emit('record', { reason })"
      />
    </label>
    <div class="scene-actions">
      <button class="text-button" @click="predict(true)">
        {{ t("跳过预测", "Skip prediction") }}
      </button>
      <button
        class="button primary"
        :disabled="!prediction || !reason.trim()"
        @click="predict(false)"
      >
        {{ t("观察曲线", "See graph") }}
      </button>
    </div>
  </div>
  <template v-else>
    <p class="context-card">
      {{ t("我的预测", "My prediction") }} · {{ round.first }}
      {{ round.reason }}
    </p>
    <slot />
    <div class="recall-board">
      <table>
        <thead>
          <tr>
            <th>{{ scene.variable }}</th>
            <th>{{ scene.result_label }} ({{ scene.result_unit }})</th>
            <th>{{ t("区间增量", "Increase") }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(x, i) in scene.inquiry" :key="x">
            <td>{{ x }} {{ scene.unit }}</td>
            <td>{{ fmt(values[i]!) }}</td>
            <td>{{ i ? "+" + fmt(values[i]! - values[i - 1]!) : "—" }}</td>
          </tr>
        </tbody>
      </table>
      <label
        >{{
          t(
            "比较两段增量。数据支持你的预测吗？为什么？",
            "Compare the gains. Do the figures support your prediction? Why?",
          )
        }}
        <textarea
          v-model="explanation"
          rows="3"
          maxlength="6000"
          @change="emit('record', { revision: explanation })"
        />
      </label>
      <button
        v-if="!round.reference_seen"
        class="button primary"
        :disabled="!explanation.trim()"
        @click="compare"
      >
        {{ t("对照原理", "Compare reasoning") }}
      </button>
      <div v-else class="reference-answer">
        <strong>{{ scene.explanation }}</strong>
        <p>{{ scene.introduction }}</p>
        <p>{{ scene.worked_example }}</p>
        <button
          class="button primary"
          :disabled="!explanation.trim()"
          @click="emit('answer', explanation, true)"
        >
          {{ t("已对照，完成自查", "Complete self-check") }}
        </button>
      </div>
    </div>
  </template>
</template>

<style scoped>
table {
  width: 100%;
  margin: 12px 0;
  font-variant-numeric: tabular-nums;
}
td,
th {
  text-align: right;
  padding: 5px 0;
  border-bottom: 1px solid #dce7df;
}
td:first-child,
th:first-child {
  text-align: left;
}
.recall-board {
  margin-top: 16px;
}
.context-card {
  overflow-wrap: anywhere;
}
</style>
