import { describe, expect, it, vi } from "vitest";
import { createSSRApp } from "vue";
import { renderToString } from "vue/server-renderer";
import { compoundExample } from "./compound";
import { example as curated } from "./examples";
import {
  dueReviews,
  independentPass,
  reviewBatch,
  reviewDate,
  reviewHistory,
} from "./learning";
import { mistakeGroups } from "./mistakes";
import type { Project, LearningRound } from "./types";
import ReviewCard from "./components/ReviewCard.vue";
import MistakeLog from "./components/MistakeLog.vue";

vi.mock("./i18n", () => ({ t: (_zh: string, en: string) => en }));

const day = (n: number) => new Date(2026, 2, n);
const late = (day: number) => new Date(2026, 2, day, 23, 59).toISOString();

function example(id = "p", start = 1) {
  const project = compoundExample("en");
  project.id = id;
  project.progress.rounds = {
    guild: { completed_at: late(start), first: "Previous explanation" },
  };
  const item = project.course.review_items![0];
  project.course.review_items = [
    item,
    { ...item, id: "two" },
    { ...item, id: "three" },
  ];
  return project;
}

function complete(project: Project, n: number, patch: LearningRound = {}) {
  const [task] = dueReviews([project], day(n).getTime());
  const { item } = task;
  project.progress.rounds![task.roundId] = {
    item_id: item.id,
    submitted_at: late(n),
    completed_at: late(n),
    correct: true,
    first: "1",
    reason: "The base changes",
    checkpoints: item.checkpoints,
    repeated: task.repeated,
    ...patch,
  };
  return task;
}

describe("spaced reviews", () => {
  for (const lang of ["zh", "en"] as const) {
    it(`supplies a teach-back, independent transfer, review queue and creation in all ${lang} examples`, () => {
      for (const index of [0, 1, 2]) {
        const project = curated(index, lang);
        const { scenes, creation, review_items } = project.course;
        expect(
          scenes.some(
            (s) =>
              s.type === "recall" &&
              s.phase === "practice" &&
              s.teach_back_question,
          ),
        ).toBe(true);
        expect(scenes.at(-1)).toMatchObject({
          type: "recall",
          phase: "transfer",
        });
        expect(creation?.support).toHaveLength(4);
        expect(new Set(review_items?.map((i) => i.context)).size).toBe(3);
        project.progress.rounds = {
          [scenes.at(-1)!.id]: { completed_at: late(1) },
        };
        expect(dueReviews([project], day(3).getTime())[0].item).toEqual(
          review_items![0],
        );
      }
    });
  }
  it("waits two local dates, then counts 7 and 21 dates from actual completion, including DST", () => {
    const project = example();
    expect(dueReviews([project], Date.parse(late(2)))).toEqual([]);
    expect(dueReviews([project], day(3).getTime())).toHaveLength(1);
    const saved = structuredClone(project.progress);
    complete(project, 5);
    expect(reviewDate(project)).toEqual(day(12));
    complete(project, 12);
    expect(reviewDate(project)).toEqual(day(33));
    complete(project, 33);
    expect(reviewDate(project)).toBeUndefined();
    expect(reviewHistory(project).map((x) => x.item.id)).toEqual([
      "club",
      "two",
      "three",
    ]);
    expect({ ...project.progress, rounds: saved.rounds }).toEqual(saved);
    expect(project.progress.rounds!.guild).toEqual(saved.rounds!.guild);
  });
  it.each<LearningRound>([
    { correct: false },
    { confidence: "guess" },
    { assisted: true },
    { help_level: 1 },
    { checkpoints: [] },
    { reason: " " },
  ])("falls back to one day for %j and resets the streak", (patch) => {
    const p = example();
    complete(p, 3);
    complete(p, 10, patch);
    expect(reviewDate(p)).toEqual(day(11));
    complete(p, 11, { confidence: null });
    expect(reviewDate(p)).toEqual(day(18));
  });
  it("cycles exhausted cases with unique keys, skips reserved IDs and resumes the same unfinished round", () => {
    const p = example();
    p.course.scenes[0].id = "review:4";
    for (const n of [3, 4, 5]) complete(p, n, { correct: false });
    const [repeat] = dueReviews([p], day(6).getTime());
    expect(repeat).toMatchObject({
      repeated: true,
      item: { id: "club" },
      roundId: "review:5",
    });
    p.progress.rounds![repeat.roundId] = {
      item_id: "club",
      started_at: late(6),
      repeated: true,
      reason: "Saved draft",
    };
    const snapshot = JSON.parse(JSON.stringify(p));
    const resumed = dueReviews([snapshot], day(9).getTime());
    expect(resumed).toHaveLength(1);
    expect(resumed[0]).toMatchObject({
      roundId: repeat.roundId,
      date: day(6).getTime(),
      unfinished: true,
    });
    complete(snapshot, 9);
    expect(dueReviews([snapshot], day(9).getTime())).toHaveLength(0);
    expect(complete(snapshot, 16)).toMatchObject({
      repeated: true,
      roundId: "review:6",
      item: { id: "two" },
    });
    expect(reviewDate(snapshot)).toEqual(day(37));
  });
  it("prefers a new case over a rewrite and labels same-source practice", () => {
    const p = example();
    p.course.review_items![1].source_id = "club";
    const [original, rewrite, other] = p.course.review_items!;
    p.course.review_items = [rewrite, original, other];
    expect(complete(p, 3).item.id).toBe("club");
    expect(complete(p, 10)).toMatchObject({
      item: { id: "three" },
      repeated: false,
    });
    expect(complete(p, 31)).toMatchObject({
      item: { id: "two" },
      repeated: true,
    });
  });
});

describe("backlog", () => {
  it("resumes unfinished work, prioritizes repeated errors and reserves the oldest date without moving skipped tasks", () => {
    const projects = Array.from({ length: 18 }, (_, i) =>
      example(String(i), i + 1),
    );
    projects[14].progress.rounds!.club = { started_at: late(19) };
    for (const index of [15, 16]) {
      complete(projects[index], 19, { correct: false });
      complete(projects[index], 20, { correct: false });
    }
    const now = day(25).getTime();
    const due = dueReviews(projects, now);
    const original = structuredClone(projects);
    expect(due).toHaveLength(18);
    expect(reviewBatch(due, 1)[0].project.id).toBe("14");
    expect(reviewBatch(due, 1, true)[0].project.id).toBe("0");
    const batch = reviewBatch(due);
    expect(batch.map((t) => t.project.id)).toEqual(["14", "15", "0"]);
    expect(projects).toEqual(original);
    for (const task of batch) complete(task.project, 25);
    expect(
      dueReviews(projects, now).map((t) => [t.project.id, t.date]),
    ).toEqual(
      due.filter((t) => !batch.includes(t)).map((t) => [t.project.id, t.date]),
    );
  });
  it("interleaves subjects at equal priority and date", () => {
    const projects = ["a", "b", "c"].map((id) => example(id));
    projects[2].course.subject = "Physics";
    const due = dueReviews(projects, day(3).getTime());
    expect(reviewBatch(due).map((t) => t.project.id)).toEqual(["a", "c", "b"]);
  });
});

describe("review evidence and privacy", () => {
  it("requires user confirmation on two different cases for a recurring issue, and supports edits", async () => {
    const p = example();
    p.course.review_items![1].source_id = "club";
    complete(p, 3, { correct: false, cause: "confusion" });
    complete(p, 4, { correct: false, cause: "unknown" });
    complete(p, 5, { correct: false, cause: "confusion" });
    expect(mistakeGroups(p)[0].recurrent.size).toBe(0);
    p.progress.rounds!.three.cause = "confusion";
    expect([...mistakeGroups(p)[0].recurrent]).toEqual([
      "club",
      "three",
      "two",
    ]);
    p.progress.rounds!.three.cause = null;
    expect(mistakeGroups(p)[0].recurrent.size).toBe(0);
    const html = await renderToString(createSSRApp(MistakeLog, { project: p }));
    expect(html).toContain("View first answer");
    expect(html).not.toContain("Recurring issue");
  });
  it("withholds hints, feedback, prior attempts and checks before submission, then shows correction guidance", async () => {
    const p = example();
    const item = p.course.review_items![0];
    const render = (round: LearningRound) =>
      renderToString(createSSRApp(ReviewCard, { project: p, item, round }));
    const fresh = await render({});
    for (const content of [
      item.hint,
      item.explanation,
      item.checkpoints[0],
      "Previous explanation",
    ])
      expect(fresh).not.toContain(content);
    const answered = {
      correct: false,
      submitted_at: late(3),
      first: "0",
      confidence: "sure" as const,
      repeated: true,
    };
    expect(independentPass(item, answered)).toBe(false);
    const submitted = await render(answered);
    expect(submitted).toContain("Previous explanation");
    expect(submitted).toContain("Repeat practice");
    expect(submitted).toContain("Which condition changes your conclusion?");
    expect(submitted).toMatch(/<button class="button primary" disabled/);
  });
});
