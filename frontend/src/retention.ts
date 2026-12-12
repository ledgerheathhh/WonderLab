import { independentPass, reviewHistory } from "./learning";
import type { Project } from "./types";

// Offline comparison only. The outcome is the first choice, never an explanation grade.
interface Observation {
  at: number;
  delay: number;
  scheduled: number;
  hit: number;
}
const target = 0.8;
export const minObservations = 30;

function observations(project: Project) {
  const transfer = project.course.scenes.find((s) => s.phase === "transfer");
  const completed =
    transfer && project.progress.rounds?.[transfer.id]?.completed_at;
  if (!completed) return [];
  let previous = Date.parse(completed);
  let scheduled = 2;
  let streak = 0;
  const seen = new Set<string>();
  const samples: Observation[] = [];
  for (const { item, round } of reviewHistory(project)) {
    if (!round.completed_at) continue;
    const at = Date.parse(round.submitted_at ?? "");
    const origin = item.source_id || item.id;
    if (
      at > previous &&
      typeof round.correct === "boolean" &&
      !round.assisted &&
      !round.help_level &&
      round.confidence !== "guess" &&
      !round.repeated &&
      !seen.has(origin)
    ) {
      samples.push({
        at,
        delay: (at - previous) / 86400000,
        scheduled,
        hit: Number(round.correct),
      });
    }
    seen.add(origin);
    previous = Date.parse(round.completed_at);
    streak = independentPass(item, round) ? streak + 1 : 0;
    scheduled = streak === 0 ? 1 : streak === 1 ? 7 : 21;
  }
  return samples;
}

// The fixed interval implies P(recall at due date) = target. Fit a personal
// multiplier on half-life by minimizing training Brier error on a log2 grid.
function score(rows: Observation[], scale: number) {
  let error = 0,
    reviews = 0;
  for (const { scheduled, delay, hit } of rows) {
    const interval = Math.max(1, scheduled * scale);
    const predicted = target ** (delay / interval);
    error += (predicted - hit) ** 2;
    reviews += 30 / interval;
  }
  return { brier: error / rows.length, burden: reviews / rows.length };
}

export function compareRetention(projects: Project[]) {
  const rows = projects.flatMap(observations).sort((a, b) => a.at - b.at);
  const count = rows.length;
  if (count < minObservations) return { count };
  const cutoff = rows[Math.floor(count * 0.8)].at;
  const train = rows.filter((row) => row.at < cutoff);
  if (
    train.length < 20 ||
    !train.some((r) => r.hit) ||
    !train.some((r) => !r.hit)
  )
    return { count };
  const test = rows.slice(train.length);
  let scale = 1;
  for (let i = -8; i <= 8; i++) {
    const candidate = 2 ** (i / 4);
    if (score(train, candidate).brier < score(train, scale).brier)
      scale = candidate;
  }
  return {
    count,
    result: {
      tested: test.length,
      scale,
      fixed: score(test, 1),
      personal: score(test, scale),
    },
  };
}
