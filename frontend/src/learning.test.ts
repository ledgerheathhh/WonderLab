import { describe, expect, it } from "vitest";
import { compoundExample } from "./compound";
import { firstAttempt, reviewDate } from "./learning";
import { interpolate } from "./types";

describe("compounding pilot", () => {
  for (const language of ["zh", "en"] as const) {
    it(`has four activities and a separate review in ${language}`, () => {
      const { course } = compoundExample(language);
      expect(course.scenes.map((s) => s.phase)).toEqual([
        "guided",
        "practice",
        "practice",
        "transfer",
      ]);
      const experiment = course.scenes[0]!;
      if (experiment.type !== "experiment") throw Error("Missing experiment");
      const amounts = experiment.inquiry!.map((x) =>
        interpolate(experiment.points, x),
      );
      expect(amounts[1]! - amounts[0]!).toBeCloseTo(2762.82);
      expect(amounts[2]! - amounts[1]!).toBeCloseTo(3526.13);
      const review = course.review_items![0]!;
      expect(
        review.options.filter((o) => o.correct).map((o) => o.text),
      ).toEqual(["11"]);
      expect(course.scenes.some((s) => s.id === review.id)).toBe(false);
    });
  }

  it("keeps first choice and confidence through a retry", () => {
    const first = {
      ...firstAttempt({}, "same", false),
      confidence: "sure" as const,
    };
    expect({ ...first, ...firstAttempt(first, "b", true) }).toEqual(first);
  });

  it("uses local midnight two calendar days after transfer, independent of navigation and order", () => {
    const project = compoundExample("zh");
    project.course.review_items = project.course.review_items!.slice(0, 1);
    const rounds = project.progress.rounds!;
    rounds.guild = firstAttempt({}, "draft");
    expect(reviewDate(project)).toBeUndefined();
    rounds.guild.completed_at = new Date(2026, 11, 31, 23, 59).toISOString();
    project.course.scenes.reverse();
    project.updated_at = new Date(2027, 0, 4).toISOString();
    expect(reviewDate(project)).toEqual(new Date(2027, 0, 2));
    rounds.club = { completed_at: new Date().toISOString() };
    expect(reviewDate(project)).toBeUndefined();
    expect(project.progress.completed).toEqual([]);
  });
});
