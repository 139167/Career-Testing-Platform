import { z } from 'zod'

const username = z
  .string({ required_error: '请输入用户名' })
  .trim()
  .min(3, '用户名至少 3 个字符')
  .max(32, '用户名最多 32 个字符')
  .regex(/^[A-Za-z0-9_@.-]+$/, '用户名只能包含字母、数字、下划线、@、点和短横线')
  .transform((value) => value.toLowerCase())

const password = z
  .string({ required_error: '请输入密码' })
  .min(10, '密码至少需要 10 个字符')
  .max(128, '密码不能超过 128 个字符')

const optionalText = (max: number, label: string) =>
  z.string().trim().max(max, `${label}不能超过 ${max} 个字符`).optional().default('')

const email = z
  .string()
  .trim()
  .max(120)
  .refine((value) => !value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), '邮箱格式不正确')
  .optional()
  .default('')

export const loginSchema = z.object({
  username: z.string().trim().min(2, '请输入用户名').max(64),
  password: z.string().min(1, '请输入密码').max(128),
})

export const registerSchema = z.object({
  username,
  password,
  displayName: z.string().trim().min(2, '称呼至少 2 个字符').max(80, '称呼最多 80 个字符'),
  department: optionalText(120, '部门'),
  ageGroup: optionalText(40, '年龄段'),
  gender: optionalText(40, '性别'),
  educationStage: optionalText(80, '学段'),
  school: optionalText(120, '学校'),
  majorInterest: optionalText(160, '兴趣方向'),
  assessmentGoal: optionalText(240, '测评目标'),
  phone: optionalText(40, '联系电话'),
  email,
  emergencyContact: optionalText(120, '紧急联系人'),
  consentPrivacy: z.literal(true, {
    errorMap: () => ({ message: '需要阅读并同意隐私说明后才能注册' }),
  }),
})

export const profileSchema = z.object({
  displayName: z.string().trim().min(2, '称呼至少 2 个字符').max(80, '称呼最多 80 个字符'),
  department: optionalText(120, '部门'),
  ageGroup: optionalText(40, '年龄段'),
  gender: optionalText(40, '性别'),
  educationStage: optionalText(80, '学段'),
  school: optionalText(120, '学校'),
  majorInterest: optionalText(160, '兴趣方向'),
  assessmentGoal: optionalText(240, '测评目标'),
  phone: optionalText(40, '联系电话'),
  email,
  emergencyContact: optionalText(120, '紧急联系人'),
})

export const passwordChangeSchema = z.object({
  oldPassword: z.string().min(1, '请输入当前密码').max(128),
  newPassword: password,
})

export const answerSchema = z.object({
  questionId: z.number().int().positive(),
  value: z.number().int(),
})

export const draftSchema = z.object({
  assignmentId: z.number().int().positive().nullable().optional(),
  questionnaireId: z.number().int().positive(),
  answers: z.array(answerSchema).max(300).default([]),
  currentIndex: z.number().int().min(0).max(300).default(0),
  consentStarted: z.boolean().default(false),
})

export const submitSchema = z.object({
  assignmentId: z.number().int().positive().nullable().optional(),
  questionnaireId: z.number().int().positive(),
  answers: z.array(answerSchema).min(1).max(300),
})

export const questionnaireCreateSchema = z.object({
  title: z.string().trim().min(2, '标题至少 2 个字符').max(120, '标题最多 120 个字符'),
  category: z.string().trim().min(2, '分类至少 2 个字符').max(40, '分类最多 40 个字符'),
  description: z.string().trim().min(4, '描述至少 4 个字符').max(1000, '描述最多 1000 个字符'),
  questions: z
    .array(
      z.object({
        text: z.string().trim().min(2, '题目至少 2 个字符').max(500, '题目最多 500 个字符'),
        dimension: z.string().trim().max(40).optional().default('总体'),
        reverseScore: z.boolean().optional().default(false),
      }),
    )
    .min(2, '至少需要 2 道题目')
    .max(200, '最多支持 200 道题目'),
})

export const assignmentCreateSchema = z.object({
  questionnaireId: z.number().int().positive(),
  userId: z.number().int().positive(),
  dueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, '截止日期格式应为 YYYY-MM-DD')
    .nullable()
    .optional(),
})

export const prescriptionSchema = z.object({
  note: z.string().trim().min(2, '咨询建议至少 2 个字符').max(1200, '咨询建议最多 1200 个字符'),
})

export const messageSchema = z.object({
  receiverId: z.number().int().positive().nullable().optional(),
  content: z.string().trim().min(1, '留言内容不能为空').max(2000, '留言最多 2000 个字符'),
})

export const feedbackSchema = z.object({
  title: z.string().trim().min(2, '标题至少 2 个字符').max(120, '标题最多 120 个字符'),
  description: z.string().trim().min(4, '描述至少 4 个字符').max(2000, '描述最多 2000 个字符'),
  severity: z.enum(['low', 'medium', 'high']).default('medium'),
})

export const feedbackStatusSchema = z.object({
  status: z.enum(['open', 'processing', 'resolved']),
})
