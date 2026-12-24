import rawData from './data.json'
import type { Answer, Dimensions, ReportData } from '../db/schema'

/**
 * Scoring engine for the five validated instruments plus the generic scorer
 * used by counselor-authored questionnaires. This is a TypeScript port of the
 * previous Python implementation; the numbers and Chinese wording are kept
 * identical so historical reports remain comparable.
 */

type AssessmentData = {
  career_maturity_questions: string[]
  career_maturity_dims: Record<string, number[]>
  values_questions: string[]
  values_dims: Record<string, number[]>
  study_pairs: [string, string][]
  study_category_map: [string, string][]
  interest_items: string[]
  mbti_items: {
    text: string
    dimension: string
    options: { label: string; value: number }[]
  }[]
}

const DATA = rawData as unknown as AssessmentData

export const LIKERT_5_OPTIONS = [
  { label: '很不赞同', value: 1 },
  { label: '不赞同', value: 2 },
  { label: '难以判断', value: 3 },
  { label: '赞同', value: 4 },
  { label: '很赞同', value: 5 },
]

export const LIKERT_10_OPTIONS = Array.from({ length: 10 }, (_, index) => ({
  label: String(index + 1),
  value: index + 1,
}))

export const YES_NO_OPTIONS = [
  { label: 'A. 是', value: 1 },
  { label: 'B. 否', value: 0 },
]

export const INTEREST_DIMS = ['现实型 R', '研究型 I', '艺术型 A', '社会型 S', '企业型 E', '常规型 C']
export const STUDY_CATEGORIES = ['人文', '社会', '理科', '工科', '农业', '医科', '家政', '教育', '艺术', '体育']

export const VALUE_DESCRIPTIONS: Record<string, string> = {
  '技术/职能型': '重视专业技能成长、技术深耕和在特定领域持续精进。',
  管理型: '追求承担组织管理责任，愿意整合资源、领导团队并对结果负责。',
  '自主/独立型': '重视自由、自主安排和摆脱组织限制的工作方式。',
  '安全/稳定型': '重视长期稳定、保障、可预期发展和固定环境。',
  服务型: '重视帮助他人、改善社会或服务重要价值目标。',
  挑战型: '喜欢竞争、困难任务和解决看似无法解决的问题。',
  生活型: '重视事业、家庭和个人生活方式之间的平衡。',
  创造型: '重视创造产品、开创新事业和将想法落地。',
}

export const MBTI_POLES: Record<string, [string, string]> = {
  'E/I': ['E', 'I'],
  'S/N': ['S', 'N'],
  'T/F': ['T', 'F'],
  'J/P': ['J', 'P'],
}

export const MBTI_DESCRIPTIONS: Record<string, string> = {
  ISTJ: '务实可靠，重视规则、责任与稳定执行。',
  ISFJ: '细致体贴，重视支持他人和稳定秩序。',
  INFJ: '有洞察力，重视意义、愿景与帮助他人成长。',
  INTJ: '独立理性，擅长系统规划和长期策略。',
  ISTP: '务实灵活，擅长分析问题和动手解决。',
  ISFP: '温和敏感，重视个人价值和实际体验。',
  INFP: '理想主义，重视内在一致性和创造表达。',
  INTP: '分析型，喜欢抽象问题和独立思考。',
  ESTP: '行动导向，喜欢机会、挑战和现实反馈。',
  ESFP: '热情灵活，喜欢人与活动中的即时体验。',
  ENFP: '富有创意，善于发现可能性并连接他人。',
  ENTP: '机敏好奇，喜欢辩论、创新和解决难题。',
  ESTJ: '组织能力强，重视效率、秩序和明确目标。',
  ESFJ: '合作负责，重视关系、照顾和团队和谐。',
  ENFJ: '善于鼓舞他人，重视成长、协作和价值引导。',
  ENTJ: '目标明确，擅长领导、规划和推动系统改进。',
}

export const CAREER_MATURITY_DESCRIPTIONS: Record<string, string> = {
  信息应用: '收集、整理并运用职业与升学信息的准备程度。',
  职业认知: '对职业世界、专业路径和进入条件的基本了解。',
  自我认知: '对自身兴趣、能力、价值与限制的认识程度。',
  个人调适: '面对选择压力、变化和不确定时的调整能力。',
  职业态度: '投入职业探索、承担责任和持续行动的态度。',
  价值观念: '对工作意义、回报和个人价值排序的清晰程度。',
  职业选择: '形成方向、比较选项并作出阶段性选择的能力。',
  条件评估: '结合现实条件判断目标是否可行、需要哪些准备。',
}

export const INTEREST_DESCRIPTIONS: Record<string, string> = {
  '现实型 R': '偏好动手实践、工具操作和看得见结果的具体任务。',
  '研究型 I': '偏好观察分析、推理求证和解决较复杂的问题。',
  '艺术型 A': '偏好表达创造、形式创新和较少固定的工作方式。',
  '社会型 S': '偏好帮助、教育、沟通和促进他人成长。',
  '企业型 E': '偏好影响他人、组织协调、竞争和推动结果。',
  '常规型 C': '偏好规则清晰、细致准确和稳定有序的工作。',
}

export const MBTI_POLE_DESCRIPTIONS: Record<string, string> = {
  '外向 E': '较容易从与人互动和外部活动中获得能量。',
  '内向 I': '较容易从独立思考、安静环境和内在体验中恢复能量。',
  '感觉 S': '更关注具体事实、实际经验和可验证的信息。',
  '直觉 N': '更关注联系、可能性、整体模式与未来方向。',
  '思考 T': '作决定时更重视逻辑、一致性和客观标准。',
  '情感 F': '作决定时更重视价值、关系和对人的影响。',
  '判断 J': '更偏好计划、明确节点和相对有序的安排。',
  '知觉 P': '更偏好开放选择、灵活调整和随情况探索。',
}

export const ASSESSMENT_SCORING_GUIDES: Record<string, string> = {
  career_maturity: '5 级计分，17 道反向题转为正向后再计算各维度均分；总体分为 8 个维度均分的平均，3 分及以上为“较成熟”。',
  career_values: '每题 1-10 分，按 8 类职业价值倾向分别计算维度均分，以均分最高的前三项作为主要倾向。',
  study_choice: '二选一时命中范畴计 2 分；选择“两者都可以”时两个范畴各计 1 分，再按累计分识别主要兴趣范畴。',
  holland_interest: '回答“是”时计入对应兴趣维度，统计 R、I、A、S、E、C 六型得分并取前三项形成兴趣代码。',
  personality_type: '每题二选一，分别比较 E/I、S/N、T/F、J/P 四组偏好票数，每组取票数较高的一侧形成四字母类型。',
  generic: '5 级李克特计分；反向题先转换为正向分，再按各维度题目数计算均分，避免题量较多的维度仅因题目多而占优。',
}

export function scoringGuideFor(code: string | null | undefined): string {
  return (code && ASSESSMENT_SCORING_GUIDES[code]) || ASSESSMENT_SCORING_GUIDES.generic
}

export type SeedOption = { label: string; value: number }
export type SeedQuestion = {
  text: string
  dimension: string
  reverseScore?: boolean
  metadata?: Record<string, unknown>
  options: SeedOption[]
}
export type SeedAssessment = {
  code: string
  title: string
  category: string
  description: string
  questions: SeedQuestion[]
}

/** Build the five built-in assessments that are inserted into the database. */
export function buildSeedAssessments(): SeedAssessment[] {
  const maturityDimensionByPosition = new Map<number, { name: string; reverse: boolean }>()
  for (const [name, indexes] of Object.entries(DATA.career_maturity_dims)) {
    for (const index of indexes) {
      maturityDimensionByPosition.set(Math.abs(index), { name, reverse: index < 0 })
    }
  }
  const valueDimensionByPosition = new Map<number, string>()
  for (const [name, indexes] of Object.entries(DATA.values_dims)) {
    for (const index of indexes) valueDimensionByPosition.set(index, name)
  }

  return [
    {
      code: 'career_maturity',
      title: '职业成熟度量表',
      category: '职业测评',
      description:
        '根据真实量表题目评估职业信息应用、职业认知、自我认知、个人调适、职业态度、价值观念、职业选择和条件评估。',
      questions: DATA.career_maturity_questions.map((text, index) => {
        const position = index + 1
        const dim = maturityDimensionByPosition.get(position)
        return {
          text,
          dimension: dim?.name ?? '职业成熟度',
          reverseScore: dim?.reverse ?? false,
          options: LIKERT_5_OPTIONS,
        }
      }),
    },
    {
      code: 'career_values',
      title: '职业价值倾向测量',
      category: '职业测评',
      description:
        '基于职业锚理论，评估技术/职能、管理、自主、安全、服务、挑战、生活和创造八种职业价值倾向。',
      questions: DATA.values_questions.map((text, index) => ({
        text,
        dimension: valueDimensionByPosition.get(index + 1) ?? '职业价值倾向',
        options: LIKERT_10_OPTIONS,
      })),
    },
    {
      code: 'study_choice',
      title: '升学选择测验',
      category: '升学测评',
      description:
        '通过 45 组 A/B 活动偏好，识别人文、社会、理科、工科、农业、医科、家政、教育、艺术、体育等升学兴趣范畴。',
      questions: DATA.study_pairs.map(([a, b], index) => ({
        text: `${a} / ${b}`,
        dimension: '升学兴趣',
        metadata: {
          aCategory: DATA.study_category_map[index]?.[0] ?? '',
          bCategory: DATA.study_category_map[index]?.[1] ?? '',
        },
        options: [
          { label: `A. ${a}`, value: 1 },
          { label: `B. ${b}`, value: 2 },
          { label: '△. 两者都可以', value: 3 },
        ],
      })),
    },
    {
      code: 'holland_interest',
      title: '职业兴趣测量',
      category: '兴趣测评',
      description:
        '基于霍兰德六型职业兴趣理论，评估现实型、研究型、艺术型、社会型、企业型和常规型兴趣倾向。',
      questions: DATA.interest_items.map((text, index) => ({
        text,
        dimension: INTEREST_DIMS[index % 6],
        options: YES_NO_OPTIONS,
      })),
    },
    {
      code: 'personality_type',
      title: '职业人格类型测量',
      category: '人格测评',
      description:
        '通过 60 道二选一题目评估 E/I、S/N、T/F、J/P 四组职业人格偏好，并生成类似 MBTI 的类型结果。',
      questions: DATA.mbti_items.map((item) => ({
        text: item.text,
        dimension: item.dimension,
        options: item.options,
      })),
    },
  ]
}

export type ScoringQuestion = {
  id: number
  position: number
  dimension: string
  reverseScore: boolean
  metadata: Record<string, unknown>
}

function round2(value: number): number {
  return Math.round(value * 100) / 100
}

/** Format a number the way Python's str(float) does (6 → "6.0"), keeping summaries identical. */
function pyFloat(value: number): string {
  return Number.isInteger(value) ? value.toFixed(1) : String(value)
}

function emptyReport(): ReportData {
  return {
    score: 0,
    level: '',
    dimensions: {},
    summary: '',
    recommendation: '',
    topDimensions: [],
    dimensionDescriptions: {},
    actions: [],
    chart: [],
  }
}

export function reportPayload(
  score: number,
  level: string,
  dimensions: Dimensions,
  summary: string,
  recommendation: string,
  descriptions: Record<string, string> = {},
  actions: string[] = [
    '未来 7 天：阅读报告中的前三个高分维度，并记录与自己经历相符的例子。',
    '未来 30 天：围绕最高维度选择 2 个专业或职业方向做资料搜集。',
    '如结果与你的自我感受差异较大，建议预约咨询师进行报告解读。',
  ],
): ReportData {
  const top = Object.entries(dimensions)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3) as [string, number][]
  return {
    score,
    level,
    dimensions,
    summary,
    recommendation,
    topDimensions: top,
    dimensionDescriptions: descriptions,
    actions,
    chart: Object.entries(dimensions).map(([label, value]) => ({ label, value })),
  }
}

/**
 * Score a completed set of answers. `questions` must be sorted by position and
 * contain all questions of the questionnaire; the caller validates completeness.
 */
export function scoreAssessment(
  code: string | null | undefined,
  answers: Answer[],
  questions: ScoringQuestion[],
): ReportData {
  const ordered = [...questions].sort((a, b) => a.position - b.position)
  const byQuestionId = new Map(answers.map((answer) => [answer.questionId, answer.value]))

  if (code === 'career_maturity') {
    // The persisted dimension and reverseScore are the scoring contract. Item
    // order is presentation only and can change without changing a result.
    const groups = new Map<string, { total: number; count: number }>()
    for (const question of ordered) {
      const name = question.dimension || '职业成熟度'
      const raw = byQuestionId.get(question.id) ?? 3
      const scored = question.reverseScore ? 6 - raw : raw
      const group = groups.get(name) ?? { total: 0, count: 0 }
      group.total += scored
      group.count += 1
      groups.set(name, group)
    }
    const dimensions: Dimensions = {}
    const names = [
      ...Object.keys(DATA.career_maturity_dims),
      ...[...groups.keys()].filter((name) => !(name in DATA.career_maturity_dims)),
    ]
    for (const name of names) {
      const group = groups.get(name)
      if (group) dimensions[name] = round2(group.total / group.count)
    }
    const overall = round2(
      Object.values(dimensions).reduce((sum, value) => sum + value, 0) /
        Object.keys(dimensions).length,
    )
    const level = overall >= 3 ? '较成熟' : '欠成熟'
    const low = Object.entries(dimensions)
      .filter(([, value]) => value < 3)
      .map(([name]) => name)
    const recommendation = '建议优先关注：' + (low.length ? low.join('、') : '保持优势维度并形成行动计划。')
    return reportPayload(
      overall,
      level,
      dimensions,
      `总体职业成熟度平均分为 ${pyFloat(overall)}，${level}。`,
      recommendation,
      CAREER_MATURITY_DESCRIPTIONS,
      [
        low.length
          ? `未来 7 天：围绕“${low[0]}”记录一个真实经历，再找一个可验证的小行动。`
          : '未来 7 天：选一个优势维度，写下一个真实例子和它能支持的学习或职业选择。',
        '未来 30 天：分别向一位在读学生或从业者了解一个专业的日常学习与真实要求。',
        '把结果当作当前状态的快照；如与自我感受差异较大，可与咨询师一起复盘。',
      ],
    )
  }

  if (code === 'career_values') {
    const groups = new Map<string, { total: number; count: number }>()
    for (const question of ordered) {
      const name = question.dimension || '职业价值倾向'
      const raw = byQuestionId.get(question.id) ?? 1
      const scored = question.reverseScore ? 11 - raw : raw
      const group = groups.get(name) ?? { total: 0, count: 0 }
      group.total += scored
      group.count += 1
      groups.set(name, group)
    }
    const dimensions: Dimensions = {}
    const names = [
      ...Object.keys(DATA.values_dims),
      ...[...groups.keys()].filter((name) => !(name in DATA.values_dims)),
    ]
    for (const name of names) {
      const group = groups.get(name)
      if (group) dimensions[name] = round2(group.total / group.count)
    }
    const top = Object.entries(dimensions)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3) as [string, number][]
    const recommendation = '前三项倾向：' + top.map(([key, value]) => `${key}(${pyFloat(value)})`).join('、')
    return reportPayload(
      top[0][1],
      top[0][0],
      dimensions,
      `最突出的职业价值倾向是${top[0][0]}。`,
      recommendation,
      VALUE_DESCRIPTIONS,
      [
        `未来 7 天：比较前三项“${top.map(([name]) => name).join('、')}”，各写一个不能妥协的选择标准。`,
        '未来 30 天：找两个真实学习或工作场景，判断它们能否满足你的前两项职业价值。',
        '价值排序会随阶段变化，可间隔一段时间后再测，并比较变化。',
      ],
    )
  }

  if (code === 'study_choice') {
    const counter: Dimensions = Object.fromEntries(STUDY_CATEGORIES.map((name) => [name, 0]))
    for (const question of ordered) {
      const value = byQuestionId.get(question.id)
      const fallback = DATA.study_category_map[question.position - 1]
      const aCategory = String(question.metadata.aCategory ?? fallback?.[0] ?? '')
      const bCategory = String(question.metadata.bCategory ?? fallback?.[1] ?? '')
      if (value === 1) counter[aCategory] = (counter[aCategory] ?? 0) + 2
      else if (value === 2) counter[bCategory] = (counter[bCategory] ?? 0) + 2
      else if (value === 3) {
        counter[aCategory] = (counter[aCategory] ?? 0) + 1
        counter[bCategory] = (counter[bCategory] ?? 0) + 1
      }
    }
    const top = Object.entries(counter)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3) as [string, number][]
    const level = top[0][1] >= 13 ? '特别感兴趣' : top[0][1] >= 10 ? '感兴趣' : '兴趣待探索'
    return reportPayload(
      top[0][1],
      level,
      counter,
      `最高兴趣范畴为${top[0][0]}，得分 ${top[0][1]}。`,
      '得分 10 及以上代表感兴趣，13 及以上代表特别感兴趣。',
      {},
      [
        `未来 7 天：查看“${top[0][0]}”和“${top[1][0]}”各两个代表性专业的人才培养方案。`,
        '未来 30 天：分别找一位相关专业学生或从业者，询问课程难度、日常任务和就业方向。',
        '兴趣是线索，不替代对成绩基础、招生要求和家庭现实条件的核对。',
      ],
    )
  }

  if (code === 'holland_interest') {
    const dimensions: Dimensions = Object.fromEntries(INTEREST_DIMS.map((name) => [name, 0]))
    for (const question of ordered) {
      if (byQuestionId.get(question.id) === 1) {
        const fallback = INTEREST_DIMS[(question.position - 1) % 6]
        const dimension = question.dimension || fallback
        dimensions[dimension] = (dimensions[dimension] ?? 0) + 1
      }
    }
    const top = Object.entries(dimensions)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3) as [string, number][]
    const holland = top.map(([name]) => name.split(' ').at(-1)).join('')
    return reportPayload(
      top[0][1],
      holland,
      dimensions,
      `霍兰德兴趣代码为 ${holland}。`,
      '建议结合前三项兴趣类型筛选专业和职业环境。',
      INTEREST_DESCRIPTIONS,
      [
        `未来 7 天：把代码 ${holland} 拆开，分别查找与每一型相符的学习或工作任务。`,
        '未来 30 天：选两个同时涉及前两型的环境做对照，例如课程、社团、实习或职业访谈。',
        '兴趣代码描述偏好，不代表能力上限；请结合学科基础与现实条件判断。',
      ],
    )
  }

  if (code === 'personality_type') {
    const poles: Record<string, number> = { E: 0, I: 0, S: 0, N: 0, T: 0, F: 0, J: 0, P: 0 }
    const dims = ['E/I', 'S/N', 'T/F', 'J/P']
    for (const question of ordered) {
      const value = byQuestionId.get(question.id)
      const dimension = MBTI_POLES[question.dimension]
        ? question.dimension
        : dims[(question.position - 1) % 4]
      const [a, b] = MBTI_POLES[dimension]
      if (value === 1) poles[a] += 1
      else if (value === 2) poles[b] += 1
    }
    const mbti = [
      poles.E >= poles.I ? 'E' : 'I',
      poles.S >= poles.N ? 'S' : 'N',
      poles.T >= poles.F ? 'T' : 'F',
      poles.J >= poles.P ? 'J' : 'P',
    ].join('')
    const dimensions: Dimensions = {
      '外向 E': poles.E,
      '内向 I': poles.I,
      '感觉 S': poles.S,
      '直觉 N': poles.N,
      '思考 T': poles.T,
      '情感 F': poles.F,
      '判断 J': poles.J,
      '知觉 P': poles.P,
    }
    return reportPayload(
      Math.max(...Object.values(poles)),
      mbti,
      dimensions,
      `职业人格类型倾向为 ${mbti}。`,
      MBTI_DESCRIPTIONS[mbti] ?? '建议结合人格偏好理解适合的学习、沟通和职业环境。',
      MBTI_POLE_DESCRIPTIONS,
      [
        '未来 7 天：为四组偏好各写一个具体例子，区分“我习惯这样做”和“我只能这样做”。',
        '未来 30 天：在小组学习或实践中尝试一次与习惯不同的方式，观察自己的感受与效果。',
        '人格偏好不是能力标签，也不应作为专业或录用决策的唯一依据。',
      ],
    )
  }

  // Generic scorer for counselor-authored questionnaires.
  const genericGroups = new Map<string, { total: number; count: number }>()
  let transformedTotal = 0
  for (const question of ordered) {
    const raw = byQuestionId.get(question.id) ?? 0
    const value = question.reverseScore ? 6 - raw : raw
    transformedTotal += value
    const dimension = question.dimension || '总体'
    const group = genericGroups.get(dimension) ?? { total: 0, count: 0 }
    group.total += value
    group.count += 1
    genericGroups.set(dimension, group)
  }
  const dimensionScores: Dimensions = Object.fromEntries(
    [...genericGroups.entries()].map(([name, group]) => [name, round2(group.total / group.count)]),
  )
  const overall = ordered.length ? round2(transformedTotal / ordered.length) : 0
  const ratio = overall / 5
  let level: string
  let summary: string
  let recommendation: string
  if (ratio >= 0.8) {
    level = '优势明显'
    summary = '测评结果显示，你在本项能力或倾向上表现突出，具备较好的自我认知和行动基础。'
    recommendation = '建议继续保持当前优势，并将测评结果转化为阶段目标和具体行动计划。'
  } else if (ratio >= 0.6) {
    level = '发展良好'
    summary = '测评结果显示，你已经具备一定基础，但仍有部分维度可以继续深化。'
    recommendation = '建议结合报告中的高低分维度，优先选择一到两个方向进行探索和练习。'
  } else {
    level = '需要支持'
    summary = '测评结果显示，你在相关领域仍处于探索阶段，可能需要更多信息、陪伴或专业支持。'
    recommendation = '建议与咨询师进一步沟通，拆解困惑来源，并制定更小、更可执行的改进步骤。'
  }
  return {
    score: overall,
    level,
    dimensions: dimensionScores,
    summary,
    recommendation,
    topDimensions: Object.entries(dimensionScores)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3) as [string, number][],
    dimensionDescriptions: {},
    actions: [
      '未来 7 天：给得分较低的维度写一个近期真实例子，确认它是暂时情境还是稳定困难。',
      '未来 30 天：选一个希望提升的维度，设定可观察的小目标和一次复盘时间。',
      '通用问卷未建立常模，结果适合用于讨论和行动起点，不宜单独作为诊断或决策依据。',
    ],
    chart: Object.entries(dimensionScores).map(([label, value]) => ({ label, value })),
  }
}

export function emptyScoringReport(): ReportData {
  return emptyReport()
}
