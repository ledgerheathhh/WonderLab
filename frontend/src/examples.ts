import { compoundExample } from "./compound";
import type { Course, Project, Scene } from "./types";
import type { Language } from "./i18n";
const copy = {
  zh: [
    {
      title: "弹簧里的物理规律",
      subject: "自然科学",
      summary: "动手拉伸一根理想弹簧，探索力、形变与实验推理。",
      source:
        "胡克定律指出，在弹性限度内，弹簧弹力的大小与伸长量成正比，即 F = kx。k 是劲度系数，单位为牛顿每米。超出弹性限度后，这一线性关系不再成立。进行实验时，应先明确问题，再控制变量并测量，最后分析数据并得出结论。",
      variable: "伸长量",
      unit: "m",
      result: "弹力",
      resultUnit: "N",
      goal: "将伸长量调整到 0.3–0.4 m，观察劲度系数为 100 N/m 的理想弹簧。",
      explanation:
        "在弹性限度内，F = kx。伸长量加倍，弹力也加倍。这里使用理想线性模型，不能外推到超过弹性限度的情况。",
      hint: "当伸长量是 0.3 m 时，用 100 × 0.3 计算弹力。",
      context:
        "你发现弹簧被过度拉伸后不再恢复原状。此时还能直接用胡克定律预测弹力吗？",
      options: [
        "可以，所有形变都满足线性关系",
        "不能，应检查是否超出弹性限度",
        "只需把劲度系数随意加倍",
      ],
      feedback: [
        "胡克定律有适用条件。",
        "正确。超出弹性限度，模型可能失效。",
        "模型失效不能通过任意修改参数解决。",
      ],
      sortTitle: "组织一次科学实验",
      sortGoal: "将实验研究步骤排成合理顺序。",
      steps: [
        "明确研究问题",
        "控制变量并测量",
        "分析实验数据",
        "得出结论并说明限制",
      ],
    },
    {
      title: "像程序员一样思考",
      subject: "编程",
      summary: "从一个登录流程出发，练习条件判断、执行顺序和调试。",
      source:
        "条件判断让程序根据条件选择不同的执行分支。处理用户登录时，先接收输入，再校验格式，然后验证凭证，最后返回成功或失败的结果。不要在日志中记录密码明文。调试时，应先稳定复现问题，再定位原因，修改代码，最后重新验证。",
      variable: "",
      unit: "",
      result: "",
      resultUnit: "",
      goal: "",
      explanation: "",
      hint: "",
      context:
        "你在排查登录失败的问题。同事建议把用户的明文密码写入日志。你会怎么做？",
      options: [
        "记录所有密码，方便排查",
        "拒绝记录密码，使用脱敏信息定位问题",
        "跳过凭证验证以修复登录",
      ],
      feedback: [
        "明文日志会暴露敏感凭证。",
        "正确。可以记录失败阶段和脱敏错误信息。",
        "绕过验证会破坏登录机制。",
      ],
      sortTitle: "设计登录流程",
      sortGoal: "将登录处理步骤排列成正确的执行顺序。",
      steps: [
        "接收用户输入",
        "校验输入格式",
        "验证登录凭证",
        "返回成功或失败结果",
      ],
    },
  ],
  en: [
    {
      title: "The physics inside a spring",
      subject: "Natural science",
      summary:
        "Stretch an ideal spring to explore force, deformation, and scientific reasoning.",
      source:
        "Hooke’s law states that within the elastic limit, spring force is proportional to extension: F = kx. The spring constant k is measured in newtons per meter. Beyond the elastic limit, this linear relationship no longer holds. An experiment starts with a question, controls variables and measures, then analyzes data and reaches a conclusion.",
      variable: "Extension",
      unit: "m",
      result: "Force",
      resultUnit: "N",
      goal: "Set the extension to 0.3–0.4 m for an ideal spring with a spring constant of 100 N/m.",
      explanation:
        "Within the elastic limit, F = kx. Doubling extension doubles force. This ideal linear model cannot be extrapolated beyond the elastic limit.",
      hint: "At 0.3 m, calculate force as 100 × 0.3.",
      context:
        "An overstretched spring no longer returns to its original shape. Can you still directly use Hooke’s law?",
      options: [
        "Yes, every deformation is linear",
        "No, check whether the elastic limit was exceeded",
        "Just arbitrarily double the spring constant",
      ],
      feedback: [
        "Hooke’s law has limits.",
        "Correct. Beyond the elastic limit, the model can fail.",
        "Arbitrary parameter changes do not fix a failed model.",
      ],
      sortTitle: "Organize an experiment",
      sortGoal: "Put the experimental steps into a logical order.",
      steps: [
        "Define the research question",
        "Control variables and measure",
        "Analyze the data",
        "Conclude and state limitations",
      ],
    },
    {
      title: "Think like a programmer",
      subject: "Programming",
      summary:
        "Explore a login flow to practice conditions, execution order, and debugging.",
      source:
        "Conditional logic selects a branch based on a condition. A login flow receives input, validates its format, verifies credentials, then returns success or failure. Never log passwords in plain text. Debugging starts by reproducing a problem, locating its cause, modifying the code, and verifying the fix.",
      variable: "",
      unit: "",
      result: "",
      resultUnit: "",
      goal: "",
      explanation: "",
      hint: "",
      context:
        "A colleague suggests logging plain-text passwords to debug a failed login. What do you do?",
      options: [
        "Log every password",
        "Use redacted diagnostics without recording passwords",
        "Skip credential checks",
      ],
      feedback: [
        "Plain-text logs expose sensitive credentials.",
        "Correct. Record the failure stage and redacted diagnostics.",
        "Bypassing validation breaks authentication.",
      ],
      sortTitle: "Design a login flow",
      sortGoal: "Put the login steps in the correct execution order.",
      steps: [
        "Receive user input",
        "Validate input format",
        "Verify credentials",
        "Return success or failure",
      ],
    },
  ],
};
export function example(index: number, lang: Language): Project {
  if (index === 0) return compoundExample(lang);
  const c = copy[lang][index - 1]!;
  const scenes: Scene[] = [];
  if (index === 1)
    scenes.push({
      id: "experiment",
      type: "experiment",
      title: lang === "zh" ? "让规律变得可见" : "Make the relationship visible",
      objective: c.goal,
      explanation: c.explanation,
      hint: c.hint,
      quote:
        lang === "zh"
          ? "胡克定律指出，在弹性限度内，弹簧弹力的大小与伸长量成正比，即 F = kx。"
          : "Hooke’s law states that within the elastic limit, spring force is proportional to extension: F = kx.",
      variable: c.variable,
      unit: c.unit,
      result_label: c.result,
      result_unit: c.resultUnit,
      min: 0,
      max: 0.5,
      step: 0.01,
      points: Array.from({ length: 6 }, (_, i) => ({
        x: i / 10,
        y: i * 10,
      })),
      target_min: 0.3,
      target_max: 0.4,
    });
  scenes.push({
    id: "decision",
    type: "decision",
    title: lang === "zh" ? "做一次有依据的选择" : "Make an informed choice",
    objective:
      lang === "zh"
        ? "结合资料，选择最合理的行动。"
        : "Choose an action based on the source.",
    context: c.context,
    options: c.options.map((text, i) => ({
      id: String(i),
      text,
      correct: i === 1,
      feedback: c.feedback[i]!,
    })),
    explanation: c.feedback[1]!,
    hint:
      lang === "zh"
        ? "先找出这个判断成立的前提。"
        : "First identify the assumptions behind the decision.",
    quote: c.source.split(lang === "zh" ? "。" : ". ")[2]!,
  });
  scenes.push({
    id: "sort",
    type: "sort",
    title: c.sortTitle,
    objective: c.sortGoal,
    items: c.steps.map((text, i) => ({ id: String(i), text })),
    correct_order: ["0", "1", "2", "3"],
    explanation: c.steps.join(" → "),
    hint:
      lang === "zh"
        ? "先确定目标或输入，再进行判断和行动，最后检查结果。"
        : "Begin with the goal or input, then act, and check the outcome.",
    quote: c.source
      .split(lang === "zh" ? "。" : ". ")
      .slice(-2)
      .join(lang === "zh" ? "。" : ". "),
  });
  const course: Course = {
    title: c.title,
    subject: c.subject,
    summary: c.summary,
    scenes,
  };
  return {
    id: crypto.randomUUID(),
    source: c.source,
    source_name:
      lang === "zh" ? "WonderLab 精选示例" : "WonderLab curated example",
    source_kind: "example",
    course,
    progress: {
      completed: [],
      active: scenes[0]!.id,
      attempts: {},
      answers: {},
    },
    updated_at: new Date().toISOString(),
  };
}
export const exampleCards = [
  {
    title: ["看见复利的力量", "The power of compounding"],
    subject: ["经济学", "Economics"],
    desc: [
      "时间，如何让微小的积累产生变化？",
      "How does time turn small gains into growth?",
    ],
    color: "green",
    icon: "trend",
    duration: 8,
  },
  {
    title: ["弹簧里的物理规律", "The physics inside a spring"],
    subject: ["自然科学", "Natural science"],
    desc: [
      "拉一拉，亲手发现力与形变的关系。",
      "Stretch, observe, and discover a physical law.",
    ],
    color: "purple",
    icon: "atom",
    duration: 10,
  },
  {
    title: ["像程序员一样思考", "Think like a programmer"],
    subject: ["编程", "Programming"],
    desc: [
      "拆解一个登录流程，练习逻辑与决策。",
      "Break down a login flow and practice logic.",
    ],
    color: "orange",
    icon: "code",
    duration: 6,
  },
];
