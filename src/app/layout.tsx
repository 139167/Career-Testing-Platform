import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: {
    default: '心测 · 职业与心理测评平台',
    template: '%s · 心测',
  },
  description: '面向自我探索、升学与职业规划的在线测评平台。',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  )
}
