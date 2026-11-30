'use client'
// Error page Next.js shows when a page crashes while rendering.
// It gives the user a button to try rendering the page again.

/** Friendly error screen with a retry button that calls Next.js reset(). */
export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-3xl flex-col justify-center px-5">
      <p className="font-mono text-xs uppercase tracking-widest text-[#ff4d2e]">Oops / 500</p>
      <h1 className="mt-4 font-display text-6xl font-extrabold tracking-[-.07em]">
        Something went sideways.
      </h1>
      <button
        onClick={() => reset()}
        className="mt-8 w-fit border-2 border-[#111] bg-[#ff4d2e] px-5 py-3 font-mono text-xs font-bold uppercase text-white shadow-[4px_4px_0_#111]"
      >
        Try again
      </button>
    </main>
  )
}
