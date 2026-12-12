import { reviewItem } from "./reviewExamples";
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
      goal: "一根理想弹簧的劲度系数为 100 N/m。比较它在弹性限度内两段相同伸长量对应的弹力增量。",
      explanation:
        "在弹性限度内，F = kx。伸长量加倍，弹力也加倍。这里使用理想线性模型，不能外推到超过弹性限度的情况。",
      hint: "怎样从每段的两次测量中求出增量？",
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
      goal: "Compare force increases over equal extensions of an ideal 100 N/m spring within its elastic limit.",
      explanation:
        "Within the elastic limit, F = kx. Doubling extension doubles force. This ideal linear model cannot be extrapolated beyond the elastic limit.",
      hint: "How could you use the two measurements in each interval to find the increase?",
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
  const text = (zh: string, en: string) => (lang === "zh" ? zh : en);
  const spring = index === 1;
  const sentences = c.source.split(text("。", ". "));
  const quote = sentences[0]!;
  const objective = text(
    "独立作答，解释你怎样使用题目中的条件。",
    "Answer independently and explain how you used the conditions.",
  );
  const hint = spring
    ? text(
        "算式里的长度表示什么？单位一致吗？",
        "Which length belongs in the equation? Are the units consistent?",
      )
    : text(
        "这条分支需要先满足什么条件？",
        "Which conditions must be met to take this branch?",
      );
  const support = spring
    ? [
        text(
          "伸长量是弹簧长度相对原长的改变量。",
          "Extension is the change from the spring’s original length.",
        ),
        text(
          "把伸长量换算成米，再与劲度系数相乘。",
          "Convert the extension to meters before multiplying by the spring constant.",
        ),
        text(
          "一根理想弹簧原长 8 cm，拉到 13 cm，伸长 0.05 m。若 k = 40 N/m，弹力为 2 N。",
          "An ideal spring stretched from 8 cm to 13 cm extends by 0.05 m. With k = 40 N/m, its force is 2 N.",
        ),
      ]
    : [
        text(
          "先前的判断决定程序能否执行后面的步骤。",
          "Earlier decisions control which later steps can run.",
        ),
        text(
          "针对一条输入，写出它通过的条件和第一个不满足的条件。",
          "Trace one input through the checks until the first failure.",
        ),
        text(
          "借书先查借书证，再查库存。证件有效但库存为零时，返回缺书，记录库存检查失败。",
          "A library checks the card, then stock. With a valid card but no copies, it reports unavailability and logs a stock check failure.",
        ),
      ];
  const scenes: Scene[] = [];
  if (spring)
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
      phase: "guided",
      goal_indices: [0],
      inquiry: [0, 0.25, 0.5],
      introduction: quote,
      worked_example: support[2],
      support: [
        text(
          "增量比较的是两次读数的差。",
          "The increase is the difference between the readings.",
        ),
        text(
          "用中点读数减起点读数，再用终点读数减中点读数。",
          "Subtract the start from the midpoint, then the midpoint from the end.",
        ),
        text(
          "一台秤依次显示 1、3、6 N。两段增加量分别为 2 N 和 3 N。",
          "A scale reads 1, 3 and 6 N in sequence. The increases are 2 N and 3 N.",
        ),
      ],
    });
  scenes.push({
    id: "decision",
    type: "decision",
    phase: spring ? "practice" : "guided",
    goal_indices: spring ? [1] : [0, 1],
    introduction: spring
      ? ""
      : text(
          "一个判断可以把流程分成两条路径。排查问题时，先弄清走了哪条路径，再定位使流程改变的条件。",
          "A condition splits a process into paths. To investigate a problem, trace the path taken and identify the condition that changed the outcome.",
        ),
    worked_example: spring ? "" : support[2],
    support: spring
      ? [
          text(
            "一个模型只在满足其假设时适用。",
            "A model relies on specific assumptions.",
          ),
          text(
            "比较卸载前后的自然长度。",
            "Compare the rest lengths before and after the test.",
          ),
          text(
            "匀速模型预测 2 秒走 4 米，若中途停车，就要分段计算。",
            "At 2 m/s a walker covers 4 m in 2 seconds. A stop along the way changes that prediction.",
          ),
        ]
      : support,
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
    phase: "practice",
    goal_indices: spring ? [1] : [0],
    support: spring
      ? [
          text("实验步骤有前后依赖。", "Each step builds on previous results."),
          text(
            "写下每一步需要什么资料。",
            "List the evidence needed for each step.",
          ),
          text(
            "测速度需要路程和时间。先确定起点和终点，再记录用时，最后用路程除以时间。",
            "Speed needs distance and time. Mark the route, time the journey, then divide distance by time.",
          ),
        ]
      : support,
    title: c.sortTitle,
    objective: c.sortGoal,
    items: c.steps.map((text, i) => ({ id: String(i), text })),
    correct_order: ["0", "1", "2", "3"],
    explanation: c.steps.join(" → "),
    hint:
      lang === "zh"
        ? "先确定目标或输入，再进行判断和行动，最后检查结果。"
        : "Begin with the goal or input, then act, and check the outcome.",
    quote: sentences[spring ? 3 : 1]!,
  });
  scenes.push({
    id: "teach",
    type: "recall",
    phase: "practice",
    goal_indices: spring ? [0] : [0, 1],
    hint,
    support,
    quote,
    title: text("教会 Wonder", "Teach Wonder"),
    objective: text(
      "用一个例子讲给初学者听。",
      "Explain the mechanism to a beginner.",
    ),
    question: spring
      ? text(
          "同一理想弹簧在弹性限度内从伸长 2 cm 变为伸长 4 cm。向 Wonder 解释，弹力为什么会变？",
          "An ideal spring within its elastic limit extends by 2 cm and then by 4 cm. Explain to Wonder how and why the force changes.",
        )
      : text(
          "登录输入格式正确，但凭证验证失败。向 Wonder 解释程序应返回什么，怎样记录失败原因。",
          "The login input is well formed, but verification fails. Explain the result to Wonder and what you would record for debugging.",
        ),
    teach_back_question: spring
      ? text(
          "如果第二次换了一根弹簧，还能得出同样的结论吗？",
          "Would the same conclusion hold with a different spring?",
        )
      : text(
          "如果格式检查就失败了，记录的步骤会如何改变？",
          "What changes in your log if the format check fails first?",
        ),
    reference_answer: spring
      ? text(
          "同一弹簧的 k 不变，由 F = kx 可知，伸长量从 2 cm 增至 4 cm，弹力加倍。",
          "The spring constant stays fixed. In F = kx, doubling x from 2 cm to 4 cm doubles the force.",
        )
      : text(
          "格式通过只说明输入符合要求。凭证验证失败应返回登录失败，只记录出错阶段和脱敏信息。",
          "A format check establishes only the input shape. A failed verification means login fails. Record the failed stage and redacted details.",
        ),
    checkpoints: spring
      ? [
          text("说明了哪个量不变", "Identified the constant"),
          text("联系伸长量与弹力的变化", "Linked the two changes"),
        ]
      : [
          text("区分格式与凭证验证", "Distinguished format and verification"),
          text("给出安全的记录内容", "Gave a safe log entry"),
        ],
    explanation: spring ? c.explanation : c.feedback[1]!,
  });
  scenes.push({
    id: "transfer",
    type: "recall",
    phase: "transfer",
    goal_indices: [0, 1],
    hint,
    support,
    quote,
    title: spring
      ? text("调试测力计", "Calibrate a force gauge")
      : text("活动入场", "Event check-in"),
    objective,
    question: spring
      ? text(
          "测力计中的理想弹簧原长 10 cm，劲度系数为 20 N/m。在弹性限度内拉到 18 cm，读数是多少？后来一次过载使弹簧永久变长，还能直接沿用原刻度吗？",
          "An ideal 20 N/m spring in a gauge stretches from its original 10 cm to 18 cm within its elastic limit. What reading do you expect? Later an overload permanently lengthens the spring. Can you still trust the original scale?",
        )
      : text(
          "入场先检查票号格式，再检查有效期。两项都通过才能入场。票号格式正确但已过期，应返回什么结果？怎样在不保存票号的前提下定位失败？",
          "Check a ticket’s format and then its expiry date. Both checks must pass for entry. If the format is valid but the ticket expired, what result should be returned? How can you locate the failure without storing the ticket number?",
        ),
    reference_answer: spring
      ? text(
          "伸长 8 cm，即 0.08 m，读数为 20 × 0.08 = 1.6 N。永久变形后零点发生了变化，需要重新校准。",
          "Extension is 8 cm or 0.08 m, so the reading is 20 × 0.08 = 1.6 N. Permanent deformation shifts the zero point and calls for recalibration.",
        )
      : text(
          "格式检查通过但有效期检查失败，应拒绝入场。只记录失败阶段和过期状态即可。",
          "Format passes but expiry fails. Deny entry and record only the check that failed and the expired status.",
        ),
    checkpoints: spring
      ? [
          text("算出伸长量并换算单位", "Converted the extension"),
          text("计算弹力并写明单位", "Calculated force with units"),
          text("解释过载的影响", "Explained the overload"),
        ]
      : [
          text("逐项检查入场条件", "Checked each condition"),
          text("说明返回结果", "Explained the result"),
          text("保留必要的诊断信息", "Recorded only necessary details"),
        ],
    explanation: spring
      ? c.explanation
      : text(
          "所有必要条件都满足时，才能进入成功分支。",
          "The success branch requires every condition to pass.",
        ),
  });
  const course: Course = {
    title: c.title,
    subject: c.subject,
    summary: c.summary,
    scenes,
    learning_goals: spring
      ? [
          text("用伸长量预测理想弹簧的弹力", "Predict force from extension"),
          text(
            "设计实验并识别线性模型的适用范围",
            "Design a test and identify the limits of a linear model",
          ),
        ]
      : [
          text(
            "按条件和顺序预测程序的下一步",
            "Trace conditions to predict a program’s next step",
          ),
          text(
            "用脱敏信息定位失败环节",
            "Locate failures with redacted diagnostics",
          ),
        ],
    review_items: spring
      ? [
          reviewItem(
            "scale",
            text("小秤读数", "Scale reading"),
            text(
              "理想弹簧在弹性限度内伸长 3 cm，劲度系数为 100 N/m。弹力有多大？",
              "An ideal 100 N/m spring extends by 3 cm within its elastic limit. How large is the force?",
            ),
            ["0.3 N", "3 N", "300 N"],
            1,
            text(
              "3 cm = 0.03 m，100 × 0.03 = 3 N。",
              "3 cm = 0.03 m, so 100 × 0.03 = 3 N.",
            ),
            text("说明了厘米和米的换算", "Converted cm to m"),
            hint,
            objective,
          ),
          reviewItem(
            "length",
            text("标尺读数", "Ruler readings"),
            text(
              "原长 15 cm 的理想弹簧在弹性限度内被拉至 19 cm。劲度系数为 50 N/m，弹力是多少？",
              "An ideal 50 N/m spring of original length 15 cm stretches to 19 cm within its elastic limit. What force does it exert?",
            ),
            ["2 N", "9.5 N", "7.5 N"],
            0,
            text(
              "伸长量为 19 − 15 = 4 cm，即 0.04 m，50 × 0.04 = 2 N。",
              "Extension is 19 − 15 = 4 cm or 0.04 m. The force is 50 × 0.04 = 2 N.",
            ),
            text(
              "先求出了相对原长的变化",
              "Used the change from the original length",
            ),
            hint,
            objective,
          ),
          reviewItem(
            "ratio",
            text("更换弹簧", "Changing springs"),
            text(
              "两根理想弹簧均在弹性限度内，伸长量相同且非零。甲的劲度系数是乙的 3 倍。甲的弹力是乙的几倍？",
              "Two ideal springs have the same nonzero extension within their elastic limits. A is three times as stiff as B. What is the ratio of A’s force to B’s?",
            ),
            ["1/3", "1", "3"],
            2,
            text(
              "伸长量相同时，劲度系数加至 3 倍，弹力也变为 3 倍。",
              "With equal extensions, tripling the spring constant triples the force.",
            ),
            text("说明了保持相同的量", "Identified the quantity held fixed"),
            text("哪个量发生了变化？", "Which quantity changed?"),
            objective,
          ),
        ]
      : [
          reviewItem(
            "booking",
            text("提交预约", "Book a slot"),
            text(
              "预约流程依次检查日期、检查资格、写入记录。任一检查失败立即结束。日期有效但资格不符，最后执行哪一步？",
              "A booking checks the date, checks eligibility, then saves. It stops at the first failed check. With a valid date but no eligibility, which step runs last?",
            ),
            [
              text("检查日期", "Date check"),
              text("检查资格", "Eligibility check"),
              text("写入记录", "Save"),
            ],
            1,
            text(
              "日期检查通过，资格检查失败，流程在写入前结束。",
              "The date passes. Eligibility fails, ending the process before saving.",
            ),
            text("找到了第一个失败条件", "Identified the first failure"),
            hint,
            objective,
          ),
          reviewItem(
            "parcel",
            text("分拣包裹", "Sort a parcel"),
            text(
              "先检查地址。地址无效直接退回。地址有效时，超过 5 kg 走重件通道，其余走普通通道。地址有效、恰好 5 kg 的包裹走哪条路径？",
              "Invalid addresses cause returns. With a valid address, parcels over 5 kg go to the heavy lane and all others to the standard lane. Where does a 5 kg parcel with a valid address go?",
            ),
            [
              text("退回", "Return"),
              text("重件通道", "Heavy lane"),
              text("普通通道", "Standard lane"),
            ],
            2,
            text(
              "地址有效，5 kg 没有超过 5 kg，应走普通通道。",
              "The address is valid and 5 kg does not exceed 5 kg, so use the standard lane.",
            ),
            text("解释了边界值如何处理", "Explained the exact threshold"),
            hint,
            objective,
          ),
          reviewItem(
            "loan",
            text("借用设备", "Borrow equipment"),
            text(
              "借用设备先检查会员状态，非会员直接拒绝。会员再检查库存，有库存才发放。非会员申请且有库存，结果是什么？",
              "An equipment desk first rejects nonmembers, then checks stock for members. If a nonmember requests an available item, what happens?",
            ),
            [
              text("拒绝借用", "Reject request"),
              text("发放设备", "Issue item"),
              text("等待补货", "Wait for stock"),
            ],
            0,
            text(
              "会员检查失败，流程在查库存前结束。",
              "Membership fails before the stock check.",
            ),
            text(
              "指出库存条件是否会被检查",
              "Explained whether stock is checked",
            ),
            hint,
            objective,
          ),
        ],
    creation: spring
      ? {
          task: text(
            "为一根劲度系数为 60 N/m 的理想弹簧制作测力计刻度表。分别标出伸长 1 cm 和 2 cm 时的读数，并说明模型适用条件。",
            "Make a gauge scale for an ideal 60 N/m spring. Show readings for 1 cm and 2 cm extensions and state when the model applies.",
          ),
          checkpoints: [
            text(
              "两处刻度都有计算过程和单位",
              "Included calculations and units for both marks",
            ),
            text("写明模型适用条件", "Stated the model limits"),
          ],
          change: text(
            "改用劲度系数为 90 N/m 的理想弹簧。保持刻度位置不变，更新读数并解释比例。",
            "Replace it with an ideal 90 N/m spring. Keep the marks fixed, update the readings and explain their ratio to the original readings.",
          ),
          change_checkpoints: [
            text(
              "按相同伸长量重算两处读数",
              "Recalculated both forces at fixed extensions",
            ),
            text(
              "解释读数为什么按相同比例改变",
              "Explained the common scale factor",
            ),
          ],
          support: [hint, ...support],
        }
      : {
          task: text(
            "用文字或伪代码设计报名流程。先校验输入格式，再检查资格。写明输入、判断、成功结果和两种失败结果。",
            "Design a signup flow in words or pseudocode. Validate format before eligibility. Specify the inputs, checks, success outcome and both failure outcomes.",
          ),
          checkpoints: [
            text("写明输入和判断顺序", "Specified inputs and check order"),
            text(
              "正常和异常输入都有明确结果",
              "Defined outcomes for valid and invalid inputs",
            ),
          ],
          change: text(
            "增加名额限制。只有格式正确且资格通过的人在满员时进入候补。更新流程并给出候补示例。",
            "Add a capacity limit. Only eligible applicants with valid input join the waitlist when full. Revise the flow and show a waitlist example.",
          ),
          change_checkpoints: [
            text("保留原有失败分支", "Kept both failure branches"),
            text(
              "区分报名成功和进入候补",
              "Distinguished acceptance from waitlisting",
            ),
            text("给出一个满员时的例子", "Included a full-capacity example"),
          ],
          support: [hint, ...support],
        },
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
      rounds: {},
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
