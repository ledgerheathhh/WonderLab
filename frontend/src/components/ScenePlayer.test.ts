import { describe, expect, it, vi } from "vitest";
import { createSSRApp } from "vue";
import { renderToString } from "vue/server-renderer";
import TeachBack from "./TeachBack.vue";
import ScenePlayer from "./ScenePlayer.vue";
import type { Recall, Decision } from "../types";

vi.mock("../i18n", () => ({ t: (_zh: string, en: string) => en }));

const progress = { completed: [], active: "", attempts: {}, answers: {} };
const recall: Recall = {
  id: "transfer", type: "recall", phase: "transfer", title: "A new situation",
  objective: "Explain a new situation.", question: "Why does it happen?",
  reference_answer: "The reference must stay hidden before an attempt.",
  checkpoints: ["Explain the cause.", "State the boundary."],
  explanation: "The full explanation.", hint: "Think about the cause.", quote: "",
};
const decision: Decision = {
  id: "guided", type: "decision", phase: "guided", title: "Learn a principle",
  objective: "Apply the principle.", introduction: "A necessary concept.",
  worked_example: "A different example with reasoning.", explanation: "Why it works.",
  hint: "Think again.", quote: "", context: "Choose a consequence.",
  options: [{ id: "a", text: "A consequence", correct: true, feedback: "A reason." }],
};

describe("learning scaffolds", () => {
  it("requires an attempt before revealing the recall reference", async () => {
    const html = await renderToString(createSSRApp(ScenePlayer, { scene: recall, progress }));
    expect(html).toContain("Why does it happen?");
    expect(html).not.toContain(recall.reference_answer);
    expect(html).not.toContain(recall.checkpoints[0]);
    expect(html).toMatch(/<button[^>]*disabled[^>]*>\s*Compare with reference/);
  });

  it("opens instruction and a worked example in the guided phase", async () => {
    const html = await renderToString(createSSRApp(ScenePlayer, { scene: decision, progress }));
    expect(html).toMatch(/<details[^>]*class="teaching-card"[^>]*open/);
    expect(html).toContain(decision.introduction);
    expect(html).toContain(decision.worked_example);
  });

  it("fades the example in the practice phase", async () => {
    const html = await renderToString(createSSRApp(ScenePlayer, {
      scene: { ...decision, phase: "practice" }, progress,
    }));
    expect(html).toContain("teaching-card");
    expect(html).not.toMatch(/<details[^>]*open/);
  });

  it("renders an older activity without the new teaching fields", async () => {
    const { phase, introduction, worked_example, ...legacy } = decision;
    const html = await renderToString(createSSRApp(ScenePlayer, { scene: legacy, progress }));
    expect(html).toContain(legacy.context);
    expect(html).not.toContain("teaching-card");
  });
});

describe("optional precheck", () => {
  const scene = {
    ...decision,
    diagnostic: {
      question: "Check a prerequisite",
      options: [...decision.options, { id: "b", text: "Other", correct: false, feedback: "Try again" }],
    },
  };
  it("withholds the worked example and task until the precheck ends", async () => {
    const html = await renderToString(createSSRApp(ScenePlayer, { scene, progress, round: {} }));
    expect(html).toContain("Skip to lesson");
    expect(html).not.toContain(decision.context);
    expect(html).not.toContain(decision.worked_example);
  });
  it.each(["a", "b", ""])("adapts the example for choice '%s'", async (choice) => {
    const html = await renderToString(createSSRApp(ScenePlayer, {
      scene, progress, round: { diagnostic_choice: choice },
    }));
    expect(html).toContain(decision.context);
    expect(/<details[^>]*open/.test(html)).toBe(choice !== "a");
  });
});

describe("teach-back from memory", () => {
  const scene = { ...recall, phase: "practice" as const, teach_back_question: "What if?" };
  const props = {
    scene,
    project: { id: "p", progress, source: "", source_kind: "topic" as const, source_name: "Topic",
      updated_at: "", course: { title: "Topic", summary: "", subject: "", scenes: [scene] } },
    settings: { api_key: "", model: "", base_url: "", json_mode: true },
  };
  it("hides prompts and checkpoints in blank mode", async () => {
    const html = await renderToString(createSSRApp(TeachBack, { ...props, round: { blank_recall: true } }));
    expect(html).toContain("Topic");
    for (const text of [scene.question, scene.reference_answer, scene.teach_back_question, ...scene.checkpoints])
      expect(html).not.toContain(text);
  });
  it("restores a marked draft, a revision and a single fixed question", async () => {
    const html = await renderToString(createSSRApp(TeachBack, { ...props, round: {
      blank_recall: true, first: "My original", revision: "My revision", reference_seen: true,
      reflection: ["missed", "verify"], follow_up_requested: true, follow_up: scene.teach_back_question,
    } }));
    expect(html).toContain("My original");
    expect(html).toContain("My revision");
    expect(html).toContain(scene.reference_answer);
    expect(html).toContain(scene.teach_back_question);
    expect(html).not.toContain("Ask Wonder");
    expect(html).toMatch(/value="missed"[^>]* selected/);
  });
});

describe("prediction before observation", () => {
  it("hides the chart and reference across a reload and compares measured gains before revealing reasoning", async () => {
    const { compoundExample } = await import("../compound");
    const scene = compoundExample("en").course.scenes[0]!;
    const render = (round: object) => renderToString(createSSRApp(ScenePlayer, { scene, progress, round }));
    const before = await render({ reason: "Working on a prediction" });
    expect(before).toContain("Working on a prediction");
    expect(before).not.toContain("experiment-board");
    expect(before).not.toContain(scene.explanation);
    expect(before).not.toContain(scene.worked_example);
    const prediction = { first: "Equal gains", reason: "Same rate", submitted_at: "2026-12-12T00:00:00Z" };
    const observing = await render(prediction);
    expect(observing).toContain("experiment-board");
    expect(observing).toContain("Same rate");
    expect(observing).toContain("<table");
    expect(observing).not.toContain(scene.explanation);
    const reasoning = await render({ ...prediction, reference_seen: true, revision: "Base changes" });
    expect(reasoning).toContain(scene.explanation);
    expect(reasoning).toContain(scene.worked_example);
  });
});
