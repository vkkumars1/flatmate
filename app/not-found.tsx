// 404 page Next.js shows when no route matches the URL.
import Link from 'next/link'
/** Simple not found screen with a link back home. */
export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-3xl flex-col justify-center px-5">
      <p className="font-mono text-xs uppercase tracking-widest">404 / No room here</p>
      <h1 className="mt-4 font-display text-6xl font-extrabold tracking-[-.07em]">Not found or not yours.</h1>
      <p className="mt-5 text-lg text-black/60">This page moved out. Let&apos;s get you somewhere better.</p>
      <Link
        href="/"
        className="mt-8 w-fit border-2 border-[#111] bg-[#c8ff3d] px-5 py-3 font-mono text-xs font-bold uppercase shadow-[4px_4px_0_#111]"
      >
        Go home
      </Link>
    </main>
  )
}
