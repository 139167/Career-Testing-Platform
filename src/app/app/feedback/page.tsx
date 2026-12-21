import { redirect } from 'next/navigation'
import { getSessionUser } from '@/lib/auth/session'
import { listFeedback } from '@/lib/data'
import FeedbackPanel from '@/components/feedback-panel'

export const metadata = { title: '问题反馈' }
export const dynamic = 'force-dynamic'

export default async function FeedbackPage() {
  const user = await getSessionUser()
  if (!user) redirect('/login')
  const items = await listFeedback(user)

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <p className="eyebrow">问题反馈</p>
          <h1>{user.role === 'user' ? '遇到问题，告诉我们' : '处理用户反馈'}</h1>
          <p>
            {user.role === 'user'
              ? '页面故障、数据异常或功能建议，都可以通过这里提交给平台工作人员。'
              : '查看用户反馈并更新处理状态，形成沟通与维护闭环。'}
          </p>
        </div>
      </div>
      <FeedbackPanel items={items} user={user} />
    </div>
  )
}
