<script setup lang="ts">
import { ref } from "vue";
import type { LearningRound, ReviewItem } from "../types";
import { firstAttempt } from "../learning";
import { t } from "../i18n";

const props = defineProps<{ item: ReviewItem; round: LearningRound }>();
const emit = defineEmits<{ record: [patch: LearningRound]; finish: [] }>();
const choice = ref(props.round.first || props.round.revision || "");
const reason = ref(props.round.reason || "");
const checks = ref(props.round.checkpoints || []);

function submit() {
  const option = props.item.options.find((o) => o.id === choice.value);
  if (!option || !reason.value.trim() || props.round.submitted_at) return;
  emit("record", {
    ...firstAttempt(props.round, choice.value, option.correct),
    reason: reason.value.trim(),
    reference_seen: true,
  });
}
</script>

<template>
  <section class="activity-panel">
    <div class="activity-heading">
      <span class="eyebrow">{{ t("到期复习", "Review") }}</span>
      <h1>{{ item.title }}</h1>
    </div>
    <div class="scene-body">
      <p>{{ item.objective }}</p>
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
        <button
          v-if="!round.submitted_at"
          class="button primary"
          @click="submit"
          :disabled="!choice || !reason.trim()"
        >
          {{ t("提交回答", "Submit answer") }}
        </button>
        <div v-else class="reference-answer" role="status">
          <strong>{{
            round.correct
              ? t("选择正确", "Correct choice")
              : t("选择有误", "Incorrect choice")
          }}</strong>
          <p>{{ item.explanation }}</p>
          <p>
            {{
              t(
                "自查理由，未提到的要点留空。",
                "Check your reasoning. Leave missing points unchecked.",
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
          <button class="button primary" @click="emit('finish')">
            {{ t("完成复习", "Finish review") }}
          </button>
        </div>
      </div>
    </div>
  </section>
</template>
