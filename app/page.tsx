// Home route. Returning users with a finished profile go to /discover; everyone else sees the landing page.
import { LandingPage } from '@/components/landing-page'
import { ReturningUser } from '@/components/returning-user'

/** Home page at "/". */
export default function Page() {
  return (
    <ReturningUser>
      <LandingPage />
    </ReturningUser>
  )
}
