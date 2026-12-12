import type { LearningRound, Project } from "./types";

export function reviewDate(project: Project) {
  const item = project.course.review_items?.[0];
  const rounds = project.progress.rounds;
  if (!item || rounds?.[item.id]?.completed_at) return;
  const transfer = project.course.scenes.find((s) => s.phase === "transfer");
  const completed = transfer && rounds?.[transfer.id]?.completed_at;
  if (!completed) return;
  const due = new Date(completed);
  due.setHours(0, 0, 0, 0);
  due.setDate(due.getDate() + 2);
  return due;
}

export function firstAttempt(
  round: LearningRound,
  first: string,
  correct?: boolean,
): LearningRound {
  if (round.submitted_at) return {};
  return { first, correct, submitted_at: new Date().toISOString() };
}
