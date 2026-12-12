<script setup lang="ts">
import { computed } from "vue";
import type { Project } from "../types";
import { compareRetention, minObservations } from "../retention";
import { t } from "../i18n";
const props = defineProps<{ projects: Project[] }>();
const comparison = computed(() => compareRetention(props.projects));
const result = computed(() => comparison.value.result);
</script>
<template>
  <details class="teaching-card" v-if="comparison.count">
    <summary>
      {{
        t(
          "记忆预测对照 · 本机实验",
          "Recall model comparison · local experiment",
        )
      }}
      · {{ comparison.count }}
      {{ t("次独立首答", "independent first choices") }}
    </summary>
    <template v-if="result">
      <p>
        {{
          t(
            "用较早记录估计个人记忆半衰期，留出最近的记录评估。预测误差越低越好。",
            "Earlier choices fit a personal half-life. Lower prediction error on recent held-out choices is better.",
          )
        }}
        (n={{ result.tested }})
      </p>
      <table>
        <thead>
          <tr>
            <th>{{ t("模型", "Model") }}</th>
            <th>{{ t("预测误差", "Brier error") }}</th>
            <th>
              {{ t("预计每月题数 / 目标", "Est. monthly reviews per goal") }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="key in ['fixed', 'personal'] as const" :key="key">
            <td>
              {{
                key === "fixed"
                  ? t("固定间隔", "Fixed")
                  : t("个人半衰期", "Personal")
              }}
            </td>
            <td>{{ result[key].brier.toFixed(3) }}</td>
            <td>{{ result[key].burden.toFixed(1) }}</td>
          </tr>
        </tbody>
      </table>
      <p>
        {{
          t(
            "按相同的 80% 记忆目标估算，实际学习负担仍需验证。",
            "Both estimates assume an 80% recall target. Actual workload still needs testing.",
          )
        }}
      </p>
    </template>
    <p v-else>
      {{
        t(
          "至少需要 " +
            minObservations +
            " 次独立新题首答，较早的记录需同时有答对和答错。",
          "At least " +
            minObservations +
            " independent new questions and a mix of earlier correct and incorrect choices are needed.",
        )
      }}
    </p>
    <p>
      {{
        t(
          "排除猜测、求助和同源重练。只比较选项预测，解释质量需单独核对。复习日期不受影响。",
          "Excludes guesses, help and repeated cases. Only predicts choices. Check explanations separately. Review dates are unchanged.",
        )
      }}
    </p>
  </details>
</template>
<style scoped>
table {
  width: 100%;
  text-align: left;
  font-size: 13px;
}
td,
th {
  padding: 6px;
  border-bottom: 1px solid var(--border);
}
</style>
