// /account/reset: opened from the emailed link.
import type { Metadata } from 'next'
import { AccountLinkPage } from '@/components/account-link-page'

export const metadata: Metadata = { title: 'Reset password', robots: { index: false } }

export default function Page() {
  return <AccountLinkPage kind="reset" />
}
