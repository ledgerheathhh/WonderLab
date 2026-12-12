<script setup lang="ts">
import { computed } from "vue";
import type { LearningRound, Project } from "../types";
import { t } from "../i18n";
import { firstAnswer, mistakeGroups } from "../mistakes";
import MistakeNote from "./MistakeNote.vue";

const props = defineProps<{ project: Project }>();
const emit = defineEmits<{ record: [roundId: string, patch: LearningRound] }>();
const groups = computed(() => mistakeGroups(props.project));
</script>

<template>
  <section v-if="groups.length" class="learning-goals">
    <h2>{{ t("我的错误日志", "My mistake log") }}</h2>
    <div v-for="({ goal, entries, recurrent }, index) in groups" :key="index">
      <h3>{{ goal }}</h3>
      <p v-if="recurrent.size">
        {{
          t(
            "同类问题在不同题目中出现过至少两次，展开对照初答。",
            "The same difficulty came up on different questions. Compare the first answers below.",
          )
        }}
      </p>
      <details v-for="{ item, roundId, round } in entries" :key="roundId">
        <summary>
          {{ item.title }}
          {{
            recurrent.has(roundId) ? t(" · 重复错因", " · Recurring issue") : ""
          }}
          · {{ t("查看初答", "View first answer") }}
        </summary>
        <p>
          {{
            item.type === "decision"
              ? item.context
              : item.type === "recall"
                ? item.question
                : item.objective
          }}
        </p>
        <p>{{ firstAnswer(item, round.first ?? "") }}</p>
        <p v-if="round.reason">{{ round.reason }}</p>
        <p v-if="round.correction">
          {{ t("订正", "Correction") }} · {{ round.correction }}
        </p>
        <MistakeNote :round="round" @record="emit('record', roundId, $event)" />
      </details>
    </div>
  </section>
</template>

<style scoped>
h3 {
  margin: 14px 0 4px;
}
summary {
  padding: 7px 0;
  cursor: pointer;
  color: var(--green);
}
p {
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}
</style>
