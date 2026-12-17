import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { motion, useScroll, useTransform } from "framer-motion";
import { useRef, useState } from "react";
import { ArrowLeft, Share2, Link as LinkIcon } from "lucide-react";
import { guidesData, GuideSection } from "@/data/guides";
import { toast } from "sonner";

export const Route = createFileRoute("/guides/$guideId")({
  loader: ({ params }) => {
    const guide = guidesData.find((g) => g.id === params.guideId);
    if (!guide) throw notFound();
    return guide;
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: `JalPearl — ${loaderData.title}` },
      { name: "description", content: loaderData.excerpt },
    ],
  }),
  component: GuideArticlePage,
});

/* ---------- Reveal helper ---------- */
const EASE_OUT_EXPO = [0.16, 1, 0.3, 1] as const;
const reveal = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0, transition: { duration: 1, ease: EASE_OUT_EXPO } },
};

function Reveal({
  children,
  delay = 0,
  className,
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.div
      className={className}
      variants={reveal}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: "-50px" }}
      transition={{ delay }}
    >
      {children}
    </motion.div>
  );
}

function GuideArticlePage() {
  const guide = Route.useLoaderData();
  const [sharing, setSharing] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], ["0%", "40%"]);
  const opacity = useTransform(scrollYProgress, [0, 0.8], [1, 0]);

  return (
    <main className="bg-aquarium text-foreground font-sans antialiased overflow-x-hidden min-h-screen pb-32">
      {/* Sticky Header */}
      <header className="fixed top-0 inset-x-0 z-50 bg-aquarium/80 backdrop-blur-md border-b border-border/40">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link
            to="/guides"
            className="group flex items-center gap-2 text-[10px] uppercase tracking-[0.2em] text-stone-soft hover:text-bone transition-colors"
          >
            <ArrowLeft className="size-3 group-hover:-translate-x-1 transition-transform" />
            Back to Guides
          </Link>
          <div className="font-display italic text-lg tracking-tight text-bone">JalPearl</div>
        </div>
      </header>

      {/* Hero Cover */}
      <section
        ref={ref}
        className="relative h-[70svh] min-h-[500px] flex flex-col items-center justify-end overflow-hidden border-b border-border"
      >
        <motion.div className="absolute inset-0" style={{ y }}>
          <img
            src={guide.image}
            alt={guide.title}
            className="w-full h-full object-cover opacity-60"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-aquarium via-aquarium/40 to-aquarium/10" />
        </motion.div>

        <div className="absolute inset-0 caustic-overlay pointer-events-none opacity-30" />

        <motion.div
          style={{ opacity }}
          className="relative z-10 w-full max-w-3xl px-6 md:px-10 pb-16 md:pb-24 text-center"
        >
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1, ease: EASE_OUT_EXPO, delay: 0.1 }}
            className="flex items-center justify-center gap-3 text-[10px] font-mono uppercase tracking-widest text-leaf mb-6"
          >
            <span className="border border-leaf/40 px-3 py-1 rounded-full bg-aquarium/50 backdrop-blur-sm">
              {guide.category}
            </span>
            <span className="text-stone-soft">{guide.date}</span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1.2, ease: EASE_OUT_EXPO, delay: 0.2 }}
            className="font-display italic text-bone text-balance leading-[1.05] text-4xl sm:text-5xl md:text-6xl mb-6"
          >
            {guide.title}
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1, ease: EASE_OUT_EXPO, delay: 0.4 }}
            className="text-stone text-sm md:text-base max-w-[50ch] mx-auto text-pretty leading-relaxed"
          >
            {guide.excerpt}
          </motion.p>
        </motion.div>
      </section>

      {/* Article Content */}
      <article className="relative z-10 max-w-3xl mx-auto px-6 md:px-10 pt-20 md:pt-28">
        <div className="prose prose-invert prose-stone max-w-none space-y-10">
          {guide.content.map((block, idx) => (
            <Reveal key={idx} delay={0.1}>
              <BlockRenderer block={block} isFirst={idx === 0} />
            </Reveal>
          ))}
        </div>

        {/* Share Section */}
        <Reveal delay={0.2}>
          <div className="mt-24 pt-10 border-t border-border/40 flex flex-col items-center text-center gap-6">
            <span className="text-[10px] uppercase tracking-[0.3em] text-stone-soft font-semibold">
              Share this Journal Entry
            </span>
            <div className="flex items-center gap-4">
              <button
                type="button"
                aria-label="Share this guide"
                disabled={sharing}
                onClick={async () => {
                  setSharing(true);
                  try {
                    if (navigator.share) {
                      await navigator.share({
                        title: guide.title,
                        text: guide.excerpt,
                        url: window.location.href,
                      });
                    } else {
                      await navigator.clipboard.writeText(window.location.href);
                      toast.success("Guide link copied.");
                    }
                  } catch (error) {
                    if (!(error instanceof DOMException && error.name === "AbortError")) {
                      toast.error("Could not share this guide.");
                    }
                  } finally {
                    setSharing(false);
                  }
                }}
                className="rounded-full border border-border bg-aquarium-2 p-3 text-stone transition-colors hover:border-leaf hover:text-bone disabled:opacity-50"
              >
                <Share2 className="size-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Copy guide link"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(window.location.href);
                    toast.success("Guide link copied.");
                  } catch {
                    toast.error("Could not copy the guide link.");
                  }
                }}
                className="rounded-full border border-border bg-aquarium-2 p-3 text-stone transition-colors hover:border-leaf hover:text-bone"
              >
                <LinkIcon className="size-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </Reveal>
      </article>
    </main>
  );
}

function BlockRenderer({ block, isFirst }: { block: GuideSection; isFirst: boolean }) {
  switch (block.type) {
    case "paragraph":
      return (
        <p
          className={`text-stone text-base md:text-lg leading-relaxed text-pretty ${
            isFirst
              ? "first-letter:text-5xl first-letter:font-display first-letter:italic first-letter:text-leaf first-letter:mr-3 first-letter:float-left"
              : ""
          }`}
        >
          {block.text}
        </p>
      );
    case "heading":
      return (
        <h2 className="font-display italic text-3xl md:text-4xl text-bone mt-16 mb-8 text-balance">
          {block.text}
        </h2>
      );
    case "quote":
      return (
        <blockquote className="relative p-8 my-12 border-l border-leaf/50 bg-aquarium-2/30 rounded-r-lg">
          <Share2 className="absolute top-4 right-4 size-5 text-stone-soft opacity-20" />
          <p className="text-bone italic text-xl md:text-2xl font-display leading-snug">
            "{block.text}"
          </p>
        </blockquote>
      );
    case "list":
      return (
        <ul className="space-y-4 my-8 pl-0 list-none">
          {block.items?.map((item, i) => (
            <li
              key={i}
              className="flex items-start gap-4 text-stone text-base md:text-lg leading-relaxed"
            >
              <span className="shrink-0 mt-1.5 size-1.5 rounded-full bg-leaf shadow-[0_0_8px_rgba(var(--color-leaf),0.6)]" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      );
    default:
      return null;
  }
}
