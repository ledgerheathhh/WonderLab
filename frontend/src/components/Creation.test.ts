import { describe, expect, it, vi } from "vitest";
import { createSSRApp } from "vue";
import { renderToString } from "vue/server-renderer";
import { compoundExample } from "../compound";
import { canCreate, submitWork } from "../works";
import type { Project } from "../types";
import Creation from "./Creation.vue";
import Portfolio from "./Portfolio.vue";

vi.mock("../i18n", () => ({ t: (_zh: string, en: string) => en }));

function lesson() {
  const project = compoundExample("en");
  project.course.creation = {
    task: "Create two reward plans.",
    checkpoints: ["Identical first rewards", "Different second rewards"],
    change: "Members now withdraw their points.",
    change_checkpoints: ["Apply the new condition"],
    support: ["Question", "Concept", "Step", "Example"],
  };
  return project;
}

const render = (project: Project, projects = [project]) =>
  renderToString(createSSRApp(Creation, { project, projects }));
const portfolio = (projects: Project[]) =>
  renderToString(createSSRApp(Portfolio, { projects }));

describe("independent creation", () => {
  it("unlocks only after transfer or all activities when no transfer is defined", async () => {
    const project = lesson();
    const task = project.course.creation!;
    expect(await render(project)).not.toContain(task.task);
    project.progress.completed.push("guild");
    expect(await render(project)).toContain(task.task);
    expect(await render(project)).not.toContain(task.change);
    project.course.scenes = project.course.scenes.filter(
      (s) => s.phase !== "transfer",
    );
    expect(canCreate(project)).toBe(false);
    project.progress.completed = project.course.scenes.map((s) => s.id);
    expect(canCreate(project)).toBe(true);
    delete project.course.creation;
    expect(canCreate(project)).toBe(false);
  });

  it("protects both versions and separates initial and revision support", async () => {
    const project = lesson();
    const task = project.course.creation!;
    const draft = {
      draft: "First solution",
      checks: task.checkpoints,
      initial_help: 3,
    };
    expect(submitWork(project, draft)).toBeUndefined();
    project.progress.completed.push("guild");
    expect(
      submitWork(project, { ...draft, checks: [task.checkpoints[0]] }),
    ).toBeUndefined();
    expect(submitWork(project, { ...draft, draft: " " })).toBeUndefined();
    const first = submitWork(project, draft)!;
    project.progress.work = first;
    expect(first.first).toBe(draft.draft);
    expect(first.draft).toBe("");
    expect(submitWork(project, first)).toBeUndefined();
    const change = await render(project);
    expect(change).toContain(task.change);
    expect(change).not.toContain("Worked example");
    const revision = { ...first, draft: "Changed solution", revision_help: 1 };
    expect(submitWork(project, revision)).toBeUndefined();
    const final = submitWork(project, {
      ...revision,
      change_checks: task.change_checkpoints,
    })!;
    expect(final).toMatchObject({
      first: draft.draft,
      revision: revision.draft,
      initial_help: 3,
      revision_help: 1,
      submitted_at: first.submitted_at,
    });
    expect(
      submitWork(project, { ...final, draft: "Overwrite" }),
    ).toBeUndefined();
    project.progress.work = final;
    const html = await render(project);
    expect(html).toContain(draft.draft);
    expect(html).toContain(revision.draft);
    expect(html).not.toContain("<textarea");
    expect(await portfolio([project])).toContain("View both versions");
    expect(await portfolio([])).not.toContain("My portfolio");
    expect(project.progress.completed).toEqual(["guild"]);
  });

  it("links by project ID in the learner's order and skips deleted lessons", async () => {
    const project = lesson();
    const a = lesson();
    const b = lesson();
    a.course.title = "First prerequisite";
    b.course.title = "Second prerequisite";
    project.progress.route = {
      goal: "Compare two rules",
      project_ids: [a.id, "deleted", b.id],
    };
    const html = await render(project, [b, project, a]);
    expect(html).toContain(project.progress.route.goal);
    expect(html.indexOf(a.course.title)).toBeGreaterThan(-1);
    expect(html.indexOf(a.course.title)).toBeLessThan(
      html.indexOf(b.course.title),
    );
    expect(await render(project, [b, project])).not.toContain(a.course.title);
    expect(project.progress.route.project_ids).toEqual([a.id, "deleted", b.id]);
  });
});
