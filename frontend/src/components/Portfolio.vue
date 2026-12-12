<script setup lang="ts">
import { computed } from "vue";
import { ArrowRight } from "lucide-vue-next";
import type { Project } from "../types";
import { t } from "../i18n";

const props = defineProps<{ projects: Project[] }>();
defineEmits<{ open: [project: Project] }>();
const entries = computed(() =>
  props.projects.filter(
    ({ progress }) =>
      progress.work?.submitted_at ||
      progress.work?.draft?.trim() ||
      progress.route,
  ),
);
</script>

<template>
  <section v-if="entries.length">
    <h2>{{ t("我的作品集", "My portfolio") }}</h2>
    <button v-for="p in entries" :key="p.id" @click="$emit('open', p)">
      <span>
        <strong>{{ p.course.title }}</strong>
        <span v-if="p.progress.route">{{ p.progress.route.goal }}</span>
      </span>
      <span
        >{{
          p.progress.work?.completed_at
            ? t("查看两版", "View both versions")
            : p.progress.work?.submitted_at
              ? t("继续改作", "Revise")
              : p.progress.work?.draft?.trim()
                ? t("继续初版", "Continue draft")
                : t("查看路线", "View route")
        }}
        <ArrowRight :size="14" />
      </span>
    </button>
  </section>
</template>

<style scoped>
section {
  background: white;
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 20px;
  margin: 24px 0;
}
h2 {
  margin-bottom: 12px;
}
button {
  display: flex;
  align-items: center;
  width: 100%;
  gap: 12px;
  justify-content: space-between;
  border-top: 1px solid var(--border);
  padding: 14px 0;
  text-align: left;
  overflow-wrap: anywhere;
}
strong {
  display: block;
}
button > span:last-child {
  flex: none;
  color: var(--green);
  font-size: 12px;
}
</style>
