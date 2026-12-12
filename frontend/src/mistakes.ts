import type { Project, Scene } from "./types";
import { reviewHistory } from "./learning";

export function mistakeGroups(project: Project) {
  const scenes = project.course.scenes.map((item) => ({
    item,
    roundId: item.id,
    round: project.progress.rounds?.[item.id],
  }));
  const notes = [...scenes, ...reviewHistory(project)].flatMap(
    ({ item, round, roundId }) => {
      if (!round?.completed_at || !round.cause) return [];
      const origin = ("source_id" in item && item.source_id) || item.id;
      return [{ item, round, roundId, origin }];
    },
  );
  return (project.course.learning_goals ?? []).flatMap((goal, index) => {
    const entries = notes.filter(({ item }) =>
      item.goal_indices?.[0] == null
        ? index === 0
        : item.goal_indices.includes(index),
    );
    if (!entries.length) return [];
    const recurrent = new Set(
      entries
        .filter(
          (a) =>
            a.round.cause !== "unknown" &&
            entries.some(
              (b) => a.origin !== b.origin && a.round.cause === b.round.cause,
            ),
        )
        .map(({ roundId }) => roundId),
    );
    return [{ goal, entries, recurrent }];
  });
}

export function firstAnswer(item: Scene, first: string) {
  if (item.type === "decision")
    return item.options.find((option) => option.id === first)?.text ?? first;
  if (item.type === "sort") {
    try {
      const ids = JSON.parse(first);
      if (Array.isArray(ids))
        return ids
          .map((id) => item.items.find((i) => i.id === id)?.text ?? id)
          .join(" → ");
    } catch {
      // Older projects may already have a plain text answer.
    }
  }
  return first;
}
