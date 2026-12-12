import type { Progress, Project } from "./types";

type Work = NonNullable<Progress["work"]>;

export function canCreate({ course, progress }: Project) {
  const transfer = course.scenes.find((scene) => scene.phase === "transfer");
  return (
    !!course.creation &&
    (transfer
      ? progress.completed.includes(transfer.id)
      : course.scenes.every((s) => progress.completed.includes(s.id)))
  );
}

export function submitWork(project: Project, work: Work): Work | undefined {
  const task = project.course.creation;
  const draft = work.draft?.trim();
  if (!task || !canCreate(project) || !draft || work.completed_at) return;
  const required = work.submitted_at
    ? task.change_checkpoints
    : task.checkpoints;
  const checked = work.submitted_at ? work.change_checks : work.checks;
  if (!required.every((c) => checked?.includes(c))) return;
  const now = new Date().toISOString();
  return work.submitted_at
    ? { ...work, draft: "", revision: draft, completed_at: now }
    : { ...work, draft: "", first: draft, submitted_at: now };
}
