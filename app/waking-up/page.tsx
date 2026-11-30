// Page shown when the free-tier backend is asleep and still starting up.
import Link from 'next/link'
/** Tells the user the server is waking up and offers a link back home. */
export default function WakingUpPage() {
  return (
    <main className="mx-auto flex min-h-[calc(100vh-100px)] max-w-3xl flex-col justify-center px-5 pb-24">
      <p className="font-mono text-xs uppercase tracking-[.2em]">System status / 408</p>
      <h1 className="mt-5 font-display text-6xl font-extrabold leading-[.9] tracking-[-.07em] md:text-8xl">
        The server is having a{' '}
        <span className="font-serif font-normal italic text-[#ff4d2e]">little nap.</span>
      </h1>
      <p className="mt-8 max-w-md text-lg text-black/65">
        Free hosting goes to sleep sometimes. We&apos;re waking it up now, your flatmate search will be right
        here.
      </p>
      <Link
        href="/"
        className="mt-8 w-fit border-2 border-[#111] bg-[#c8ff3d] px-5 py-3 font-mono text-xs font-bold uppercase shadow-[4px_4px_0_#111]"
      >
        Back home
      </Link>
    </main>
  )
}
