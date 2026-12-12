import { reactive, type Ref } from "vue";
import { saveProject } from "./api";
import type { Project } from "./types";

export function projectSaves(
  projects: Ref<Project[]>,
  active: Ref<Project | null>,
) {
  const state = reactive(
    new Map<string, "saving" | "failed" | "conflict" | "saved">(),
  );
  let pending = Promise.resolve(true);

  function save(project: Project) {
    const { id } = project;
    const index = projects.value.findIndex((p) => p.id === id);
    if (index < 0) return Promise.resolve(false);
    const snapshot: Project = JSON.parse(JSON.stringify(project));
    projects.value[index] = snapshot;
    // Even after a conflict, keep edits visible when returning from another lesson.
    if (state.get(id) === "conflict") return Promise.resolve(false);
    const local = projects.value[index];
    state.set(id, "saving");
    pending = pending.then(async () => {
      const current = projects.value.find((p) => p.id === id);
      if (!current || state.get(id) === "conflict") return false;
      // A newer draft can already be queued while this snapshot is in flight.
      snapshot.version = current.version;
      try {
        const saved = await saveProject(snapshot);
        const latest = projects.value.find((p) => p.id === id);
        if (latest) {
          latest.version = saved.version;
          latest.updated_at = saved.updated_at;
        }
        if (active.value?.id === id) active.value.version = saved.version;
        if (latest === local) state.set(id, "saved");
        return true;
      } catch (error) {
        if ((error as { status?: number }).status === 409)
          state.set(id, "conflict");
        else if (projects.value.includes(local)) state.set(id, "failed");
        return false;
      }
    });
    return pending;
  }
  return { state, save, flush: () => pending };
}
