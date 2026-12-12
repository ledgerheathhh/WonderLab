<script setup lang="ts">
import { computed, ref } from "vue";
import { ArrowUp, X } from "lucide-vue-next";
import type { Progress, Project } from "../types";
import { t } from "../i18n";

const props = defineProps<{ project: Project; projects: Project[] }>();
const emit = defineEmits<{
  route: [route: Progress["route"]];
  open: [project: Project];
}>();
const route = computed(() => props.project.progress.route);
const options = computed(() =>
  props.projects.filter((p) => p.id !== props.project.id),
);
const editing = ref(false);
const goal = ref("");
const ids = ref<string[]>([]);
const lessons = computed(() => {
  const order = editing.value ? ids.value : (route.value?.project_ids ?? []);
  // Deleted lessons no longer block the route and are dropped on the next save.
  const byId = new Map(options.value.map((p) => [p.id, p]));
  return order.map((id) => byId.get(id)).filter((p): p is Project => !!p);
});
function edit() {
  goal.value =
    route.value?.goal ||
    props.project.course.purpose ||
    props.project.course.title;
  ids.value = lessons.value.map((p) => p.id);
  editing.value = true;
}
function save() {
  if (!goal.value.trim()) return;
  emit("route", {
    goal: goal.value.trim(),
    project_ids: lessons.value.map((p) => p.id),
  });
  editing.value = false;
}
function add(event: Event) {
  const select = event.target as HTMLSelectElement;
  if (select.value) ids.value.push(select.value);
  select.value = "";
}
</script>

<template>
  <div class="reference-answer">
    <strong>{{ t("跨课学习路线", "Across lessons") }}</strong>
    <button class="text-button" v-if="!editing" @click="edit">
      {{
        route
          ? t("调整路线", "Edit route")
          : t("规划前置课程", "Plan prerequisites")
      }}
    </button>
    <template v-if="editing">
      <p>
        {{
          t(
            "从作品要满足的条件出发，挑选需要先学的课程，熟悉的可以跳过。",
            "Start with what your work must do. Choose lessons to prepare and skip familiar ones.",
          )
        }}
      </p>
      <label
        >{{ t("我想完成什么？", "What do I want to create?") }}
        <input v-model="goal" maxlength="300" />
      </label>
      <ul v-if="project.course.creation">
        <li
          v-for="criterion in project.course.creation.checkpoints"
          :key="criterion"
        >
          {{ criterion }}
        </li>
      </ul>
      <p v-if="!options.length">
        {{
          t(
            "先保存目标，再为每个难点创建一门短课，回到这里添加。",
            "Save the goal, then create a short lesson for each gap and return to link it here.",
          )
        }}
      </p>
      <select
        v-else
        @change="add"
        :aria-label="t('添加前置课', 'Add prerequisite')"
        :disabled="ids.length >= 20 || ids.length === options.length"
      >
        <option value="">{{ t("选择前置课", "Choose a prerequisite") }}</option>
        <option
          v-for="p in options.filter((p) => !ids.includes(p.id))"
          :key="p.id"
          :value="p.id"
        >
          {{ p.course.title }}
        </option>
      </select>
    </template>
    <p v-else-if="route">{{ route.goal }}</p>
    <ol v-if="editing || route">
      <li v-for="(p, i) in lessons" :key="p.id">
        <template v-if="editing">
          {{ p.course.title }}
          <button
            class="icon-button"
            :disabled="!i"
            :aria-label="t('上移', 'Move up') + ' ' + p.course.title"
            @click="ids.splice(i - 1, 2, p.id, ids[i - 1])"
          >
            <ArrowUp :size="15" />
          </button>
          <button
            class="icon-button"
            :aria-label="t('移除', 'Remove') + ' ' + p.course.title"
            @click="ids.splice(i, 1)"
          >
            <X :size="15" />
          </button>
          <p v-if="p.course.learning_goals?.length" class="small">
            {{ p.course.learning_goals.join(" · ") }}
          </p>
        </template>
        <button v-else class="text-button" @click="emit('open', p)">
          {{ p.course.title }} · {{ p.progress.completed.length }}/{{
            p.course.scenes.length
          }}
        </button>
      </li>
      <li>
        {{ project.course.title }} · {{ t("独立创作", "Final challenge") }}
      </li>
    </ol>
    <div v-if="editing">
      <button class="button secondary" :disabled="!goal.trim()" @click="save">
        {{ t("保存路线", "Save route") }}
      </button>
      <button class="text-button" @click="editing = false">
        {{ t("取消", "Cancel") }}
      </button>
      <button
        class="text-button"
        v-if="route"
        @click="
          emit('route', null);
          editing = false;
        "
      >
        {{ t("移除路线", "Remove route") }}
      </button>
    </div>
  </div>
</template>

<style scoped>
input,
select {
  display: block;
  width: 100%;
  font: inherit;
  margin: 8px 0;
  padding: 8px;
  border-radius: 6px;
  color: inherit;
  background: white;
  border: 1px solid #c3d5ad;
}
ol {
  padding-left: 20px;
}
.text-button {
  max-width: 100%;
  text-align: left;
}
</style>
