import { redirect } from 'next/navigation'
import { getSessionUser } from '@/lib/auth/session'
import { listActiveUsers, listMessages } from '@/lib/data'
import MessagesPanel from '@/components/messages-panel'

export const metadata = { title: '信息留言' }
export const dynamic = 'force-dynamic'

export default async function MessagesPage() {
  const user = await getSessionUser()
  if (!user) redirect('/login')
  const messages = await listMessages(user)
  const recipients = user.role === 'user' ? [] : await listActiveUsers()

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <p className="eyebrow">信息留言</p>
          <h1>{user.role === 'user' ? '和工作人员保持联系' : '用户留言与回复'}</h1>
          <p>
            {user.role === 'user'
              ? '关于测评、报告或账号的问题，给平台工作人员留一条消息。'
              : '回复用户的咨询，或向其他成员发送站内留言。'}
          </p>
        </div>
      </div>
      <MessagesPanel messages={messages} recipients={recipients} user={user} />
    </div>
  )
}
