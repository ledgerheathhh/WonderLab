import { reviewItem } from "./reviewExamples";
import type { Language } from "./i18n";
import type { Project } from "./types";

export function compoundExample(language: Language): Project {
  const text = (zh: string, en: string) => (language === "zh" ? zh : en);
  const quote = text(
    "每年末把利息留在账户里，下一年按包含这笔利息的新余额计息。取走利息，下一年的计息本金就保持原值。",
    "Interest left in the account at year-end earns interest the next year. Withdrawing it keeps the principal unchanged.",
  );
  const assumptions = text(
    "本金 10,000 元，年利率固定为 5%，每年末结息，无额外存取和费用。",
    "Start with ¥10,000 at a fixed 5% annual rate, credited at year-end. No extra deposits, withdrawals or fees.",
  );
  const comparison = text(
    "甲按 10,000 元计息，乙按 10,500 元计息。第二年分别得到 500 元和 525 元。",
    "A earns 5% on ¥10,000 and B on ¥10,500. Their second-year interest is ¥500 and ¥525.",
  );
  const hint = text(
    "找出每次计算时，百分比乘的是哪个数。",
    "Which number is multiplied by the rate each time?",
  );
  const support = [
    text(
      "利率是比例，计息基数是这个比例作用的金额。",
      "A rate is a proportion of the amount earning interest.",
    ),
    text(
      "分别写下第一年末的余额和取出的金额，再做减法。",
      "Write down the first year-end balance and subtract any withdrawal.",
    ),
    text(
      "200 元每年增长 10%，第一年末有 220 元。全部保留时次年增加 22 元，取出 20 元后次年增加 20 元。",
      "At 10%, ¥200 grows to ¥220. Keeping it all earns ¥22 next year. Withdrawing ¥20 leaves ¥200 and earns ¥20.",
    ),
  ];
  const objective = text(
    "先独立选择，再写下理由。",
    "Choose independently and explain why.",
  );
  const review = text(
    "第二年年初有 110 人。110 × 10% = 11 人。",
    "Year two starts with 110 members. 110 × 10% = 11 new members.",
  );
  return {
    id: crypto.randomUUID(),
    source_kind: "example",
    source_name: text("WonderLab 精选示例", "WonderLab curated example"),
    source: assumptions + "\n" + quote + "\n" + comparison,
    updated_at: new Date().toISOString(),
    progress: {
      active: "growth",
      completed: [],
      answers: {},
      attempts: {},
      rounds: {},
    },
    course: {
      title: text("看见复利的力量", "The power of compounding"),
      subject: text("经济学", "Economics"),
      summary: text(
        "跟踪一笔钱的十年变化，再把你的发现讲给 Wonder。",
        "Track ten years of growth and explain your findings to Wonder.",
      ),
      learning_goals: [
        text(
          "解释每年用哪笔钱计算利息",
          "Explain how the interest base changes each year",
        ),
        text(
          "判断取出或保留利息会怎样影响增长",
          "Predict what changes when interest is withdrawn or retained",
        ),
      ],
      scenes: [
        {
          id: "growth",
          support: [
            text("增量是余额的变化量。", "A gain is a change in balance."),
            text(
              "先用第 5 年末的余额减去起始金额。",
              "Subtract the starting amount from the year-five balance.",
            ),
            text(
              "某积分卡余额依次为 50、55、62，前段增加 55 − 50 = 5，后段增加 62 − 55 = 7。",
              "For balances of 50, 55 and 62 points, the gains are 55 − 50 = 5 and 62 − 55 = 7.",
            ),
          ],
          goal_indices: [0],
          type: "experiment",
          phase: "guided",
          quote,
          title: text("两个五年，哪段增长更多？", "Which five years add more?"),
          objective: assumptions,
          hint: text(
            "分别比较每段结束和开始时的余额。",
            "Compare the end and start balances of each period.",
          ),
          variable: text("持有年数", "Time"),
          unit: text("年", "yr"),
          result_label: text("账户余额", "Balance"),
          result_unit: text("元", "CNY"),
          min: 0,
          max: 10,
          step: 1,
          inquiry: [0, 5, 10],
          points: Array.from({ length: 11 }, (_, x) => ({
            x,
            y: 10000 * 1.05 ** x,
          })),
          introduction: quote,
          worked_example: text(
            "100 元按年利率 10% 计息。第一年利息为 10 元，第二年为 110 × 10% = 11 元。",
            "At 10%, ¥100 earns ¥10 in year one. In year two, ¥110 × 10% earns ¥11.",
          ),
          explanation: text(
            "后五年增加得更多，因为第一段积累的利息也开始产生利息。这个模型假设利率固定。",
            "The last five years add more because earlier interest earns interest too. This model assumes a fixed rate.",
          ),
        },
        {
          id: "compare",
          goal_indices: [0, 1],
          support,
          type: "decision",
          phase: "practice",
          quote,
          hint,
          title: text("如果取走利息呢？", "What if you withdraw the interest?"),
          objective: text(
            "对比两种处理利息的方式。",
            "Compare two ways of handling interest.",
          ),
          context: text(
            "甲、乙各存 10,000 元，年利率均为 5%。每年末甲取走利息，乙把利息留在账户继续计息。谁第二年的利息更多？",
            "A and B each deposit ¥10,000 at 5% annually. A withdraws the interest each year. B leaves it to earn interest. Who earns more interest in year two?",
          ),
          options: [
            {
              id: "a",
              text: text("甲", "A"),
              correct: false,
              feedback: text(
                "取走的利息还会参与下一年的计算吗？",
                "Does withdrawn interest still earn anything?",
              ),
            },
            {
              id: "b",
              text: text("乙", "B"),
              correct: true,
              feedback: comparison,
            },
            {
              id: "same",
              text: text("一样多", "Equal amounts"),
              correct: false,
              feedback: text(
                "第二年甲有 10,000 元，乙有 10,500 元。同样的 5% 分别乘什么？",
                "A starts year two with ¥10,000 and B with ¥10,500. What do you multiply by 5% in each case?",
              ),
            },
          ],
          explanation: comparison,
        },
        {
          id: "teach",
          goal_indices: [0],
          support,
          type: "recall",
          phase: "practice",
          quote,
          hint,
          title: text("教会 Wonder", "Teach Wonder"),
          objective: text(
            "用一个例子向初学者解释复利。",
            "Use an example to explain compounding to a beginner.",
          ),
          question: text(
            "Wonder 只知道利率。利率没变，为什么每年的利息会变多？",
            "Wonder knows what a rate is. Why can interest grow if the rate stays the same?",
          ),
          teach_back_question: text(
            "如果我每年都取走利息，你的解释中哪一步会改变？",
            "If I take out the interest every year, which step in your explanation changes?",
          ),
          reference_answer: quote + " " + comparison,
          checkpoints: [
            text("说明了利息的去向", "Explained where interest goes"),
            text(
              "说清了下一年的计算基数",
              "Identified the base for the next year",
            ),
          ],
          explanation: text(
            "利率决定比例，账户余额决定这个比例乘以多少。",
            "The rate gives the proportion. The balance determines what it applies to.",
          ),
        },
        {
          id: "guild",
          goal_indices: [0, 1],
          support,
          type: "recall",
          phase: "transfer",
          quote,
          hint,
          title: text("公会的每周奖励", "Weekly guild rewards"),
          objective: text(
            "在新情境中判断两种奖励规则的差异。",
            "Compare two reward rules in a new setting.",
          ),
          question: text(
            "甲乙两个公会起初各有 100 积分，每周奖励 10%，积分都保留。甲按最初积分算，乙按每周初余额算。第二周奖励一样吗？为什么？",
            "Two guilds start with 100 points each and keep all rewards. A earns 10% of its original points each week. B earns 10% of its balance at the start of each week. Are the second-week rewards equal? Why?",
          ),
          reference_answer: text(
            "第一周各得 10 分。第二周甲仍按 100 分算，得 10 分。乙按 110 分算，得 11 分。",
            "Both earn 10 points in week one. In week two A still earns 10 on 100, while B earns 11 on 110.",
          ),
          checkpoints: [
            text("区分两种计算基数", "Distinguished the two bases"),
            text(
              "说明第一周奖励的作用",
              "Explained how week one affects week two",
            ),
            text("比较第二周奖励", "Compared the second-week rewards"),
          ],
          explanation: text(
            "只有乙将上周奖励计入下一周的计算基数。",
            "Only B includes previous rewards in the next calculation.",
          ),
        },
      ],
      review_items: [
        reviewItem(
          "club",
          text("社团的新成员", "New club members"),
          text(
            "某社团最初有 100 人，每年新增人数是当年年初人数的 10%，无人退出。第二年新增多少人？",
            "A club starts with 100 members. Each year it adds 10% of that year’s starting membership. Nobody leaves. How many join in year two?",
          ),
          ["10", "11", text("信息不足", "Not enough information")],
          1,
          review,
          text(
            "我说明了为什么第二年按 110 人计算",
            "I explained why the second year starts with 110",
          ),
          hint,
          objective,
        ),
        reviewItem(
          "trees",
          text("苗圃的第二批幼苗", "The second crop"),
          text(
            "苗圃起初有 80 株树。每季按最初株数的 25% 增种，所有树均存活。第二季新种几株？",
            "A nursery starts with 80 trees. Each season it plants 25% of the original number. All survive. How many new trees are planted in season two?",
          ),
          ["20", "25", "100"],
          0,
          text(
            "每次都按最初的 80 株算，80 × 25% = 20。上一季的新树不参与计算。",
            "The base stays at the original 80. New trees are excluded, so 80 × 25% = 20.",
          ),
          text(
            "我区分了最初株数与当季株数",
            "I distinguished original and current counts",
          ),
          hint,
          objective,
        ),
        reviewItem(
          "credits",
          text("转出的积分", "Moving points"),
          text(
            "账户有 200 分。每月末按月初余额奖励 20%，第一个月末把奖励的一半转出，其余留在账户。没有其他变动，第二个月奖励多少分？",
            "An account starts with 200 points. At each month’s end it earns 20% of the opening balance. Half of the first reward is moved out immediately and the rest stays. With no other changes, what is the second reward?",
          ),
          ["40", "48", "44"],
          2,
          text(
            "首月得 40 分，转出 20 分。次月按 220 分计算，奖励 44 分。",
            "Of the first 40 points, 20 stay. The next reward is 20% of 220, or 44.",
          ),
          text(
            "我指出了多少奖励进入下个月的余额",
            "I identified the amount carried into month two",
          ),
          hint,
          objective,
        ),
      ],
      creation: {
        task: text(
          "出一道能难住 Wonder 的题。为同样的起始积分设计两套规则，让第一年奖励相同、第二年不同。写出规则和两年的计算过程。",
          "Challenge Wonder. Design two plans with equal starting points and equal rewards in year one but different rewards in year two. Show both rules and calculations.",
        ),
        checkpoints: [
          text(
            "写明相同起点和两套规则",
            "Specified the same starting points and both rules",
          ),
          text("第一年奖励相等", "Equal first-year rewards"),
          text(
            "第二年的差异可由规则推出",
            "Derived the second-year difference from the rules",
          ),
        ],
        change: text(
          "现在每年一到账就转走全部奖励，其他条件不变。重算第二年，解释哪个结果会变、为什么。",
          "Now move every reward out as soon as it arrives. Keep everything else fixed. Recalculate year two and explain what changes and why.",
        ),
        change_checkpoints: [
          text("按新条件列出两个计算基数", "Identified both new bases"),
          text(
            "比较改动前后的结果并解释原因",
            "Compared the results and explained the change",
          ),
        ],
        support: [
          hint,
          support[0],
          text(
            "把初始值和每年年初余额列在不同的列里。",
            "Use separate columns for the initial amount and each opening balance.",
          ),
          text(
            "两座果园各有 50 棵树。每年按初始数或当年年初数的 20% 补种，首年都种 10 棵，次年分别种 10 和 12 棵。",
            "Two orchards start with 50 trees each. Adding 20% of the original or current count each year adds 10 trees to both in year one, then 10 and 12 in year two.",
          ),
        ],
      },
    },
  };
}
