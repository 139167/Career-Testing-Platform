import { describe, expect, it } from 'vitest'
import golden from './__fixtures__/golden.json'
import { buildSeedAssessments, scoreAssessment, type ScoringQuestion } from './engine'
import type { ReportData } from '../db/schema'

type GoldenVector = {
  code: string
  variant: string
  answers: number[]
  expected: {
    score: number
    level: string
    dimensions: Record<string, number>
    summary: string
    recommendation: string
    top_dimensions: [string, number][]
    chart: { label: string; value: number }[]
  }
}

const vectors = golden as unknown as GoldenVector[]
const seedByCode = new Map(buildSeedAssessments().map((item) => [item.code, item]))

function scoringQuestions(code: string): ScoringQuestion[] {
  const assessment = seedByCode.get(code)
  if (!assessment) throw new Error(`missing seed for ${code}`)
  return assessment.questions.map((question, index) => ({
    id: index + 1,
    position: index + 1,
    dimension: question.dimension,
    reverseScore: question.reverseScore ?? false,
    metadata: question.metadata ?? {},
  }))
}

describe('assessment seed data', () => {
  it('contains five instruments with the expected item counts', () => {
    const seed = buildSeedAssessments()
    expect(seed.map((item) => [item.code, item.questions.length])).toEqual([
      ['career_maturity', 51],
      ['career_values', 41],
      ['study_choice', 45],
      ['holland_interest', 66],
      ['personality_type', 60],
    ])
    expect(seed.reduce((sum, item) => sum + item.questions.length, 0)).toBe(263)
  })

  it('marks 17 reverse-scored career maturity items and covers every item', () => {
    const maturity = seedByCode.get('career_maturity')!
    const reverse = maturity.questions.filter((question) => question.reverseScore)
    expect(reverse).toHaveLength(17)
    expect(maturity.questions.filter((question) => question.dimension === '职业成熟度')).toHaveLength(0)
  })
})

describe.each(vectors)(
  'score parity with the legacy Python engine: $code / $variant',
  ({ code, answers, expected }) => {
    it('matches score, level, dimensions, summary and chart', () => {
      const result: ReportData = scoreAssessment(
        code,
        answers.map((value, index) => ({ questionId: index + 1, value })),
        scoringQuestions(code),
      )
      expect(result.score).toBeCloseTo(expected.score, 6)
      expect(result.level).toBe(expected.level)
      expect(result.summary).toBe(expected.summary)
      expect(result.recommendation).toBe(expected.recommendation)
      expect(result.topDimensions).toEqual(expected.top_dimensions)
      expect(result.chart).toEqual(expected.chart)
      expect(Object.keys(result.dimensions)).toEqual(Object.keys(expected.dimensions))
      for (const [name, value] of Object.entries(expected.dimensions)) {
        expect(result.dimensions[name]).toBeCloseTo(value, 6)
      }
    })
  },
)

describe('generic scorer', () => {
  it('scores counselor-authored Likert questionnaires', () => {
    const questions: ScoringQuestion[] = [
      { id: 1, position: 1, dimension: '沟通', reverseScore: false, metadata: {} },
      { id: 2, position: 2, dimension: '沟通', reverseScore: false, metadata: {} },
      { id: 3, position: 3, dimension: '执行', reverseScore: false, metadata: {} },
      { id: 4, position: 4, dimension: '执行', reverseScore: false, metadata: {} },
    ]
    const answers = [
      { questionId: 1, value: 5 },
      { questionId: 2, value: 4 },
      { questionId: 3, value: 2 },
      { questionId: 4, value: 5 },
    ]
    const result = scoreAssessment(null, answers, questions)
    expect(result.score).toBe(16)
    expect(result.level).toBe('优势明显')
    expect(result.dimensions).toEqual({ 沟通: 9, 执行: 7 })
    expect(result.topDimensions[0]).toEqual(['沟通', 9])
  })
})
