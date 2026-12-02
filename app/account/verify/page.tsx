// /account/verify: opened from the emailed link.
import type { Metadata } from 'next'
import { AccountLinkPage } from '@/components/account-link-page'

export const metadata: Metadata = { title: 'Confirm email', robots: { index: false } }

export default function Page() {
  return <AccountLinkPage kind="verify" />
}
