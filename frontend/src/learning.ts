import type { LearningRound, Project, ReviewItem } from "./types";

export interface ReviewEntry {
  item: ReviewItem;
  roundId: string;
  round: LearningRound;
}

export interface ReviewTask {
  project: Project;
  item: ReviewItem;
  date: number;
  roundId: string;
  unfinished: boolean;
  repeated: boolean;
  needsPractice: boolean;
}

export function reviewHistory(project: Project): ReviewEntry[] {
  const items = project.course.review_items ?? [];
  return Object.entries(project.progress.rounds ?? {})
    .flatMap(([roundId, round]) => {
      const item = items.find((i) => i.id === (round.item_id || roundId));
      return item ? [{ item, roundId, round }] : [];
    })
    .sort((a, b) => {
      const time = (entry: ReviewEntry) =>
        entry.round.completed_at
          ? Date.parse(entry.round.completed_at)
          : Infinity;
      return time(a) - time(b);
    });
}

export function independentPass(item: ReviewItem, round: LearningRound) {
  return !!(
    round.correct &&
    !round.assisted &&
    !round.help_level &&
    round.confidence !== "guess" &&
    round.reason?.trim() &&
    item.checkpoints.every((point) => round.checkpoints?.includes(point))
  );
}

function reviewPlan(project: Project): ReviewTask | undefined {
  const items = project.course.review_items;
  const transfer = project.course.scenes.find((s) => s.phase === "transfer");
  const rounds = project.progress.rounds;
  const start = transfer && rounds?.[transfer.id]?.completed_at;
  if (!start || !items?.length) return;

  const history = reviewHistory(project);
  const pending = history.find((entry) => !entry.round.completed_at);
  const done = history.filter((entry) => entry.round.completed_at);
  // Previously saved lessons only promised a single review.
  if (done.length && items.length === 1) return;
  let streak = 0;
  for (const { item, round } of done)
    streak = independentPass(item, round) ? streak + 1 : 0;
  if (streak >= 3) return;

  const days = done.length ? [1, 7, 21][streak] : 2;
  const due = new Date(done.at(-1)?.round.completed_at ?? start);
  due.setDate(due.getDate() + days);
  due.setHours(0, 0, 0, 0);

  // Prefer unseen cases, then rewritten cases, then the least recently used.
  const seen = new Set(done.map(({ item }) => item.source_id || item.id));
  const used = done.map(({ item }) => item.id);
  const item =
    pending?.item ??
    items.find((i) => !i.source_id && !seen.has(i.id)) ??
    items.reduce((a, b) =>
      used.lastIndexOf(a.id) <= used.lastIndexOf(b.id) ? a : b,
    );

  let roundId = pending?.roundId ?? item.id;
  if (!pending && rounds?.[roundId]) {
    const reserved = new Set([
      ...items.map((i) => i.id),
      ...project.course.scenes.map((s) => s.id),
      ...Object.keys(rounds),
    ]);
    let index = done.length + 1;
    do roundId = `review:${index++}`;
    while (reserved.has(roundId));
  }
  return {
    project,
    item,
    roundId,
    date: due.getTime(),
    unfinished: !!pending,
    repeated: seen.has(item.source_id || item.id),
    needsPractice:
      done.length >= 2 &&
      done.slice(-2).every((e) => e.round.correct === false),
  };
}

export function reviewDate(project: Project) {
  const task = reviewPlan(project);
  return task && new Date(task.date);
}

export function dueReviews(projects: Project[], now: number) {
  return projects
    .map(reviewPlan)
    .filter((task): task is ReviewTask => !!task && task.date <= now)
    .sort((a, b) => a.date - b.date);
}

export function reviewBatch(
  due: ReviewTask[],
  size: 1 | 3 = 3,
  oldestFirst = false,
) {
  if (!due.length) return [];
  const oldest = due[0];
  if (oldestFirst && size === 1) return [oldest];
  const priority = (task: ReviewTask) =>
    task.unfinished ? 0 : task.needsPractice ? 1 : 2;
  const queue = [...due].sort(
    (a, b) => priority(a) - priority(b) || a.date - b.date,
  );
  const batch: ReviewTask[] = [];
  while (queue.length && batch.length < size) {
    const first = queue[0];
    const previous = batch.at(-1)?.project.course.subject;
    const next =
      queue.find(
        (task) =>
          priority(task) === priority(first) &&
          task.date === first.date &&
          task.project.course.subject !== previous,
      ) ?? first;
    batch.push(next);
    queue.splice(queue.indexOf(next), 1);
  }
  if (size > 1 && !batch.includes(oldest)) batch[size - 1] = oldest;
  return batch;
}

export function firstAttempt(
  round: LearningRound,
  first: string,
  correct?: boolean,
): LearningRound {
  if (round.submitted_at) return {};
  return { first, correct, submitted_at: new Date().toISOString() };
}
