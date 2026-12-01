// Shared layout for the Privacy and Terms pages. Plain text only, so anyone can read it without signing in.
import Link from 'next/link'

/** A simple text page with a title, a last updated line and a list of sections. */
export function LegalPage({ title, sections }: { title: string; sections: { heading: string; body: string }[] }) {
  return (
    <main className="mx-auto max-w-3xl px-5 py-16">
      <p className="font-mono text-xs uppercase tracking-widest text-black/55">FlatFit / Last updated 2 Dec 2026</p>
      <h1 className="mt-4 font-display text-5xl font-extrabold tracking-[-.06em]">{title}</h1>
      {sections.map((s) => (
        <section key={s.heading} className="mt-10">
          <h2 className="font-display text-2xl font-bold">{s.heading}</h2>
          <p className="mt-3 leading-relaxed text-black/70">{s.body}</p>
        </section>
      ))}
      <p className="mt-12 text-black/70">
        Questions? Email{' '}
        <a className="underline" href="mailto:codewithvarun123@gmail.com">
          codewithvarun123@gmail.com
        </a>
        .
      </p>
      <Link href="/" className="mt-8 inline-block font-mono text-xs font-bold uppercase underline">
        ← Back home
      </Link>
    </main>
  )
}
