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
    actions: [
      '未来 7 天：阅读报告中的前三个高分维度，并记录与自己经历相符的例子。',
      '未来 30 天：围绕最高维度选择 2 个专业或职业方向做资料搜集。',
      '如结果与你的自我感受差异较大，建议预约咨询师进行报告解读。',
    ],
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
  const values = new Map<number, number>()
  for (const question of ordered) {
    const value = byQuestionId.get(question.id)
    if (value !== undefined) values.set(question.position, value)
  }

  if (code === 'career_maturity') {
    const dimensions: Dimensions = {}
    for (const [name, indexes] of Object.entries(DATA.career_maturity_dims)) {
      let total = 0
      for (const index of indexes) {
        const raw = values.get(Math.abs(index)) ?? 3
        total += index < 0 ? 6 - raw : raw
      }
      dimensions[name] = round2(total / indexes.length)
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
    )
  }

  if (code === 'career_values') {
    const dimensions: Dimensions = {}
    for (const [name, indexes] of Object.entries(DATA.values_dims)) {
      const total = indexes.reduce((sum, index) => sum + (values.get(index) ?? 1), 0)
      dimensions[name] = round2(total / indexes.length)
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
    )
  }

  if (code === 'study_choice') {
    const counter: Dimensions = Object.fromEntries(STUDY_CATEGORIES.map((name) => [name, 0]))
    for (const question of ordered) {
      const value = values.get(question.position)
      const aCategory = String(question.metadata.aCategory ?? '')
      const bCategory = String(question.metadata.bCategory ?? '')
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
    )
  }

  if (code === 'holland_interest') {
    const dimensions: Dimensions = Object.fromEntries(INTEREST_DIMS.map((name) => [name, 0]))
    for (const question of ordered) {
      if (values.get(question.position) === 1) {
        const dimension = INTEREST_DIMS[(question.position - 1) % 6]
        dimensions[dimension] += 1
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
    )
  }

  if (code === 'personality_type') {
    const poles: Record<string, number> = { E: 0, I: 0, S: 0, N: 0, T: 0, F: 0, J: 0, P: 0 }
    const dims = ['E/I', 'S/N', 'T/F', 'J/P']
    for (const question of ordered) {
      const value = values.get(question.position)
      const dimension = dims[(question.position - 1) % 4]
      const [a, b] = MBTI_POLES[dimension]
      poles[value === 1 ? a : b] += 1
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
    )
  }

  // Generic scorer for counselor-authored questionnaires.
  const dimensionScores: Dimensions = {}
  let total = 0
  for (const question of ordered) {
    const value = values.get(question.position) ?? 0
    total += value
    const dimension = question.dimension || '总体'
    dimensionScores[dimension] = (dimensionScores[dimension] ?? 0) + value
  }
  const maxScore = Math.max(ordered.length * 5, 1)
  const ratio = total / maxScore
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
    score: total,
    level,
    dimensions: dimensionScores,
    summary,
    recommendation,
    topDimensions: Object.entries(dimensionScores)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3) as [string, number][],
    dimensionDescriptions: {},
    actions: ['与咨询师沟通报告结果。', '选择一个高分维度形成行动计划。'],
    chart: Object.entries(dimensionScores).map(([label, value]) => ({ label, value })),
  }
}

export function emptyScoringReport(): ReportData {
  return emptyReport()
}
