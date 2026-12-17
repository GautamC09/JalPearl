import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowUpRight, BookOpenText } from "lucide-react";
import { Navbar } from "../components/Navbar";
import { guidesData } from "../data/guides";

export const Route = createFileRoute("/guides")({
  head: () => ({
    meta: [
      { title: "JalPearl — Aquarium care guides" },
      {
        name: "description",
        content: "Browse JalPearl's freshwater aquarium and shrimp care guides.",
      },
    ],
  }),
  component: GuidesPage,
});

function GuidesPage() {
  return (
    <main className="min-h-screen bg-aquarium pb-20 pt-28 text-foreground">
      <Navbar />
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        <Link
          to="/"
          className="inline-flex min-h-10 items-center gap-2 text-sm text-stone-soft transition hover:text-leaf focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf"
        >
          <ArrowLeft className="size-4" aria-hidden="true" /> Home
        </Link>
        <header className="mt-7 max-w-3xl border-b border-border/40 pb-7">
          <BookOpenText className="size-7 text-leaf" aria-hidden="true" />
          <p className="mt-5 text-[10px] font-semibold uppercase tracking-[0.3em] text-leaf">
            JalPearl journal
          </p>
          <h1 className="mt-2 font-display text-4xl italic text-bone sm:text-6xl">Care guides</h1>
          <p className="mt-4 text-sm leading-6 text-stone-soft">
            Notes on freshwater shrimp, aquarium care, and botanicals. Read the details and adapt
            them to your tank and livestock source.
          </p>
        </header>

        {guidesData.length ? (
          <section
            aria-label="Available care guides"
            className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
          >
            {guidesData.map((guide) => (
              <article
                key={guide.id}
                className="group overflow-hidden rounded-2xl border border-border/40 bg-aquarium-2/40 transition hover:border-leaf/40"
              >
                <Link
                  to="/guides/$guideId"
                  params={{ guideId: guide.id }}
                  className="block h-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-leaf"
                >
                  <div className="aspect-[4/3] overflow-hidden bg-aquarium">
                    <img
                      src={guide.image}
                      alt=""
                      loading="lazy"
                      className="size-full object-cover transition duration-700 group-hover:scale-105"
                    />
                  </div>
                  <div className="p-5 sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-medium uppercase tracking-[0.15em] text-leaf">
                      <span>{guide.category}</span>
                      <time>{guide.date}</time>
                    </div>
                    <h2 className="mt-3 font-display text-2xl italic leading-tight text-bone group-hover:text-leaf">
                      {guide.title}
                    </h2>
                    <p className="mt-3 line-clamp-3 text-sm leading-6 text-stone-soft">
                      {guide.excerpt}
                    </p>
                    <span className="mt-5 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.15em] text-bone">
                      Read guide <ArrowUpRight className="size-4" aria-hidden="true" />
                    </span>
                  </div>
                </Link>
              </article>
            ))}
          </section>
        ) : (
          <p className="mt-8 rounded-xl border border-border/40 p-8 text-center text-sm text-stone-soft">
            Care guides are being prepared.
          </p>
        )}
        <div className="mt-10 rounded-xl border border-leaf/20 bg-leaf/5 p-5 text-sm leading-6 text-stone-soft">
          Aquarium conditions vary by tank and livestock. Use these articles as general information
          and confirm care requirements with a qualified source before making changes.
        </div>
      </div>
    </main>
  );
}
