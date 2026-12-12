import type { ReviewItem } from "./types";

// Each card must still make sense weeks later, without opening the source lesson.
export function reviewItem(
  id: string,
  title: string,
  context: string,
  choices: string[],
  correct: number,
  explanation: string,
  checkpoint: string,
  hint: string,
  objective: string,
): ReviewItem {
  return {
    id,
    title,
    context,
    objective,
    hint,
    type: "decision",
    goal_indices: [0],
    quote: "",
    explanation,
    checkpoints: [checkpoint],
    options: choices.map((text, i) => ({
      id: String(i),
      text,
      correct: i === correct,
      feedback: explanation,
    })),
  };
}
