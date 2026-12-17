import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, BookOpenText, CircleHelp, FileText } from "lucide-react";

export const Route = createFileRoute("/admin/guides")({
  component: AdminGuides,
});

function AdminGuides() {
  return (
    <div className="space-y-7">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#68816e]">
          Store content
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#18372a] sm:text-4xl">
          Care guides
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#65786b] sm:text-base">
          A home for the practical advice that helps customers care for their aquatic life.
        </p>
      </div>

      <section className="mx-auto max-w-3xl rounded-3xl border border-[#e2e8df] bg-white p-6 shadow-[0_10px_30px_-24px_rgba(22,54,37,0.35)] sm:p-10">
        <div className="mx-auto flex max-w-xl flex-col items-center text-center">
          <span className="grid size-14 place-items-center rounded-2xl bg-[#eaf2e8] text-[#4f7957]">
            <BookOpenText size={24} aria-hidden="true" />
          </span>
          <p className="mt-5 text-xs font-bold uppercase tracking-[0.15em] text-[#78907a]">
            Content editor coming later
          </p>
          <h2 className="mt-2 text-xl font-semibold text-[#203b2c] sm:text-2xl">
            Guide editing is not available yet
          </h2>
          <p className="mt-3 text-sm leading-6 text-[#5f7064]">
            The storefront can display care guides, but this admin workspace does not yet have tools
            to create or edit them. No content changes can be made here today.
          </p>
          <div className="mt-7 grid w-full gap-3 text-left sm:grid-cols-2">
            <div className="rounded-2xl bg-[#f6f8f4] p-4">
              <FileText size={18} className="text-[#64806a]" aria-hidden="true" />
              <p className="mt-3 text-sm font-semibold text-[#304637]">What will be managed</p>
              <p className="mt-1 text-xs leading-5 text-[#5f7064]">
                Guide titles, content, images, and publishing status.
              </p>
            </div>
            <div className="rounded-2xl bg-[#f6f8f4] p-4">
              <CircleHelp size={18} className="text-[#64806a]" aria-hidden="true" />
              <p className="mt-3 text-sm font-semibold text-[#304637]">Until then</p>
              <p className="mt-1 text-xs leading-5 text-[#5f7064]">
                Existing guide pages remain available on the storefront.
              </p>
            </div>
          </div>
          <Link
            to="/admin"
            className="mt-7 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#285b3e] px-5 text-sm font-semibold text-white transition hover:bg-[#214b34] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4b7c56] focus-visible:ring-offset-2"
          >
            Back to overview <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}
