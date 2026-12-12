<script setup lang="ts">
import { computed } from "vue";
import type { LearningRound, Scene } from "../types";
import { t } from "../i18n";

const props = defineProps<{ round: LearningRound; scene?: Scene }>();
const emit = defineEmits<{ record: [patch: LearningRound] }>();
const prompts = computed(() => ({
  prerequisite: t("忘记或缺前置知识", "Missing background knowledge"),
  confusion: t("混淆规则或直觉有误", "Mixed up rules"),
  application: t("推理中断或不会应用", "Could not apply the idea"),
  oversight: t(
    "漏看条件或计算疏漏",
    "Missed a condition or made a calculation slip",
  ),
  unknown: t("还不确定", "Unsure"),
}));
function choose(event: Event) {
  const value = (event.target as HTMLSelectElement).value;
  emit(
    "record",
    value
      ? { cause: value as LearningRound["cause"] }
      : { cause: null, check_action: "" },
  );
}
</script>

<template>
  <div
    v-if="
      round.submitted_at &&
      (!scene ||
        round.cause ||
        round.correct === false ||
        round.confidence === 'guess' ||
        round.assisted ||
        (round.reference_seen && round.correct == null))
    "
    class="note"
  >
    <p v-if="scene?.type === 'decision' && !round.correct">
      <template v-if="round.confidence === 'sure'">
        {{ t("我的初答", "First choice") }} ·
        {{ scene.options.find((o) => o.id === round.first)?.text }}
        <br />
        {{ scene.options.find((o) => o.correct)?.feedback }}
        {{
          t(
            "哪个条件改变了你的判断？",
            "Which condition changes your conclusion?",
          )
        }}
      </template>
      <template v-else>
        {{ scene.support?.[1] || scene.hint }}
        {{ t("下一步会得到什么？", "What follows from that step?") }}
      </template>
    </p>
    <p
      v-else-if="
        scene?.type === 'decision' &&
        (round.confidence === 'guess' || round.assisted)
      "
    >
      {{
        t(
          "不用提示，你能说出选择的依据吗？",
          "Can you explain this choice without help?",
        )
      }}
    </p>
    <label>
      {{ t("我卡在哪一步？（可选）", "Where did I get stuck? (optional)") }}
      <select :value="round.cause || ''" @change="choose">
        <option value="">
          {{ t("不记入错误日志", "Leave out of mistake log") }}
        </option>
        <option v-for="(label, key) in prompts" :key="key" :value="key">
          {{ label }}
        </option>
      </select>
    </label>
    <label v-if="round.cause">
      {{ t("下次我会检查什么？", "What will I check next time?") }}
      <input
        type="text"
        :value="round.check_action"
        maxlength="1000"
        @change="
          emit('record', {
            check_action: ($event.target as HTMLInputElement).value,
          })
        "
        :placeholder="
          {
            prerequisite: t(
              '写下需要先回忆的概念',
              'Name the concept to recall',
            ),
            confusion: t(
              '圈出决定用哪条规则的条件',
              'Identify the condition that selects the rule',
            ),
            application: t(
              '写出从条件到结论缺的那一步',
              'Write the missing step in the argument',
            ),
            oversight: t(
              '列出要核对的单位和条件',
              'List units and conditions to check',
            ),
            unknown: t(
              '记下还需要弄清的问题',
              'Write one question to investigate',
            ),
          }[round.cause]
        "
      />
    </label>
  </div>
</template>

<style scoped>
.note {
  margin: 16px 0;
  font-size: 13px;
  line-height: 1.7;
  color: #46613d;
}
.note p {
  margin-bottom: 12px;
}
.note label {
  display: block;
  margin-top: 10px;
}
.note select,
.note input {
  width: 100%;
  padding: 10px;
  border: 1px solid #c3d5ad;
  background: white;
  color: inherit;
  border-radius: 6px;
  margin-top: 5px;
}
</style>
