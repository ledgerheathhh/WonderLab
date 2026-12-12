import { expect, it } from "vitest";
import { compoundExample } from "./compound";
import { compareRetention } from "./retention";

function attempt(index: number, hit: boolean) {
  const project = compoundExample("en");
  const date = (day: number) =>
    new Date(2026, 0, index * 10 + day).toISOString();
  project.progress.rounds = {
    guild: { completed_at: date(0) },
    club: { submitted_at: date(2), completed_at: date(3), correct: hit },
  };
  return project;
}
it("compares recall only on later unseen answers without changing the schedule", () => {
  const projects = Array.from({ length: 30 }, (_, i) =>
    attempt(i, i % 2 === 1),
  );
  const before = JSON.stringify(projects);
  const { result } = compareRetention(projects);
  expect(result?.tested).toBe(6);
  expect(result?.fixed.brier).toBeCloseTo(0.34);
  expect(result?.personal.brier).toBeLessThan(result!.fixed.brier);
  expect(result?.personal.burden).toBeGreaterThan(result!.fixed.burden);
  expect(JSON.stringify(projects)).toBe(before);
  const changed = projects.map((p, i) => (i < 24 ? p : attempt(i, true)));
  expect(compareRetention(changed).result?.scale).toBe(result?.scale);
});
it("requires enough history with mixed outcomes, excludes help, guesses and repeats", () => {
  const projects = Array.from({ length: 36 }, (_, i) => attempt(i, true));
  expect(compareRetention(projects).result).toBeUndefined();
  for (const [i, p] of projects.entries()) {
    const r = p.progress.rounds!.club;
    if (i < 10) r.repeated = true;
    else if (i < 20) r.assisted = true;
    else if (i < 30) r.confidence = "guess";
  }
  expect(compareRetention(projects)).toEqual({ count: 6 });
});
