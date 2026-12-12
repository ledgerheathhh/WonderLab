<script setup lang="ts">
import { computed, ref } from "vue";
import type { Progress, Project } from "../types";
import { canCreate, submitWork } from "../works";
import { t } from "../i18n";
import StudyRoute from "./StudyRoute.vue";

const props = defineProps<{ project: Project; projects: Project[] }>();
type Work = NonNullable<Progress["work"]>;
const emit = defineEmits<{
  work: [work: Work];
  route: [route: Progress["route"]];
  open: [project: Project];
}>();

const task = computed(() => props.project.course.creation);
const work = ref<Work>({
  draft: "",
  checks: [],
  change_checks: [],
  ...props.project.progress.work,
});
const changing = computed(() => !!work.value.submitted_at);
const criteria = computed(() =>
  changing.value ? task.value!.change_checkpoints : task.value!.checkpoints,
);
const checks = computed(() => (changing.value ? "change_checks" : "checks"));
const hint = ref(0);
const levels = computed(() => [
  t("关键问题", "Guiding question"),
  t("相关概念", "Concept"),
  t("局部步骤", "Next step"),
  t("完整示例", "Worked example"),
]);

function save() {
  emit("work", { ...work.value });
}
function help(level: number) {
  hint.value = hint.value === level ? 0 : level;
  const key = changing.value ? "revision_help" : "initial_help";
  if ((work.value[key] ?? 0) < level) {
    work.value[key] = level;
    save();
  }
}
function submit() {
  const next = submitWork(props.project, work.value);
  if (!next) return;
  work.value = next;
  hint.value = 0;
  save();
}
</script>

<template>
  <section v-if="task" id="creation" class="recall-board">
    <span class="eyebrow">{{ t("选做", "OPTIONAL") }}</span>
    <h2>{{ t("独立创作", "Independent challenge") }}</h2>
    <p v-if="!canCreate(project)">
      {{
        project.course.scenes.some((s) => s.phase === "transfer")
          ? t(
              "完成独立迁移后，可以动手创作。",
              "Finish the transfer activity to unlock this challenge.",
            )
          : t(
              "完成本课任务后，可以动手创作。",
              "Finish the lesson to unlock this challenge.",
            )
      }}
    </p>
    <template v-else>
      <p>{{ task.task }}</p>
      <div v-if="changing" class="versions">
        <article>
          <strong
            >{{ t("初版", "First version") }} ·
            {{ t("最高提示级别", "Highest hint level") }}
            {{ work.initial_help || 0 }}/4</strong
          >
          <p>{{ work.first }}</p>
          <ul>
            <li v-for="c in work.checks" :key="c">{{ c }}</li>
          </ul>
        </article>
        <article v-if="work.completed_at">
          <strong
            >{{ t("改版", "Revision") }} ·
            {{ t("最高提示级别", "Highest hint level") }}
            {{ work.revision_help || 0 }}/4</strong
          >
          <p>{{ work.revision }}</p>
          <ul>
            <li v-for="c in work.change_checks" :key="c">{{ c }}</li>
          </ul>
        </article>
      </div>
      <p v-if="changing" class="context-card" role="status">
        <strong>{{ t("条件变化", "Changed conditions") }} · </strong
        >{{ task.change }}
      </p>
      <p v-if="work.completed_at" role="status">
        {{
          t(
            "两版作品已收入学习库的作品集。",
            "Both versions are in your library portfolio.",
          )
        }}
      </p>
      <template v-else>
        <label for="work-draft">
          {{
            changing
              ? t("按新条件改作", "Revise for the new conditions")
              : t("我的初版", "My first version")
          }}
        </label>
        <textarea
          id="work-draft"
          v-model="work.draft"
          rows="5"
          maxlength="6000"
          :placeholder="
            t(
              '可写文字、伪代码或流程说明。',
              'Use text, pseudocode or a process description.',
            )
          "
          @input="work[checks] = []"
          @change="save"
        />
        <div class="help">
          <span>{{
            changing
              ? t("先独立改作，也可以查看提示", "Try on your own first")
              : t("需要提示？", "Need a hint?")
          }}</span>
          <button
            v-for="(label, i) in levels.slice(0, changing ? 2 : 4)"
            :key="i"
            class="text-button"
            :aria-pressed="hint === i + 1"
            @click="help(i + 1)"
          >
            {{ i + 1 }} · {{ label }}
          </button>
        </div>
        <p v-if="hint" class="context-card">{{ task.support[hint - 1] }}</p>
        <div class="reference-answer">
          <strong>{{
            t(
              "逐项自查，提交后本版将保留",
              "Check each criterion. Submitted versions are kept as written.",
            )
          }}</strong>
          <label v-for="point in criteria" :key="point" class="checkpoint">
            <input
              type="checkbox"
              v-model="work[checks]"
              :value="point"
              :disabled="!work.draft?.trim()"
              @change="save"
            />
            {{ point }}
          </label>
        </div>
        <button
          class="button primary"
          :disabled="
            !work.draft?.trim() ||
            !criteria.every((c) => work[checks]?.includes(c))
          "
          @click="submit"
        >
          {{
            changing
              ? t("提交改版", "Submit revision")
              : t("提交初版，查看新条件", "Submit and reveal the change")
          }}
        </button>
      </template>
    </template>
    <StudyRoute
      :project="project"
      :projects="projects"
      @route="emit('route', $event)"
      @open="emit('open', $event)"
    />
  </section>
</template>

<style scoped>
#creation {
  margin-top: 24px;
  scroll-margin-top: 72px;
  background: white;
  overflow-wrap: anywhere;
  color: #405c44;
}
.versions,
.help {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
  margin: 10px 0;
}
article {
  flex: 1 1 250px;
  min-width: 0;
  background: var(--soft);
  padding: 14px;
  border-radius: 8px;
}
p {
  white-space: pre-wrap;
  margin: 8px 0;
}
ul {
  margin: 0;
  padding-left: 18px;
}
.button {
  margin-top: 14px;
}
</style>
