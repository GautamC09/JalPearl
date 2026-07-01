import { createFileRoute, Link } from "@tanstack/react-router";
import { motion, useScroll, useTransform, AnimatePresence } from "framer-motion";
import { useRef, useState } from "react";
import { ArrowRight, BookOpen, HeartPulse, Droplets } from "lucide-react";
import { Navbar } from "../components/Navbar";

import heroAquarium from "@/assets/hero-aquarium.jpg";
import storyHeritage from "@/assets/story-heritage.jpg";
import storyHabitat from "@/assets/story-habitat.jpg";
import shrimpFireRed from "@/assets/shrimp-fire-red.jpg";
import { guidesData } from "@/data/guides";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "JalPearl — About Us & Care Guide" },
      {
        name: "description",
        content: "Learn about the passion behind JalPearl, our commitment to natural aquascaping, and read our expert care guides.",
      },
    ],
  }),
  component: AboutPage,
});

/* ---------- Reveal helper ---------- */
const EASE_OUT_EXPO = [0.16, 1, 0.3, 1] as const;
const reveal = {
  hidden: { opacity: 0, y: 28 },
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
      viewport={{ once: true, margin: "-80px" }}
      transition={{ delay }}
    >
      {children}
    </motion.div>
  );
}

function AboutPage() {
  return (
    <main className="bg-aquarium text-foreground font-sans antialiased overflow-x-hidden min-h-screen">
      <Navbar />
      <Hero />
      <StorySections />
      <CareGuide />
      <Footer />
    </main>
  );
}



/* ---------- Hero ---------- */
function Hero() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], ["0%", "30%"]);
  const opacity = useTransform(scrollYProgress, [0, 0.8], [1, 0]);

  return (
    <section
      ref={ref}
      className="relative min-h-[100svh] flex flex-col items-center justify-center overflow-hidden border-b border-border pt-24"
    >
      {/* Background image — full bleed, parallax */}
      <motion.div className="absolute inset-0" style={{ y }}>
        <img
          src={storyHeritage}
          alt="Aquascape background"
          className="w-full h-full object-cover opacity-40"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-aquarium/80 via-aquarium/50 to-aquarium" />
      </motion.div>

      {/* Caustic overlay */}
      <div className="absolute inset-0 caustic-overlay pointer-events-none opacity-50" />

      {/* Drifting glow orbs */}
      <div className="absolute inset-0 pointer-events-none">
        <div
          className="absolute top-[20%] right-[10%] w-80 h-40 rounded-full blur-[100px] bg-leaf/20"
          style={{ animation: "var(--animate-drift)" }}
        />
        <div
          className="absolute bottom-[10%] left-[15%] w-[400px] h-[200px] rounded-full blur-[140px] bg-crustacean/15"
          style={{ animation: "var(--animate-drift-slow)", animationDelay: "-5s" }}
        />
        <div
          className="absolute top-[60%] left-[40%] w-64 h-32 rounded-full blur-[80px] bg-leaf/10"
          style={{ animation: "var(--animate-drift)", animationDelay: "-2s" }}
        />
      </div>

      {/* Bubble particles */}
      <Bubbles />

      <motion.div
        style={{ opacity }}
        className="relative z-10 px-6 max-w-4xl text-center"
      >
        <motion.span
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, ease: EASE_OUT_EXPO, delay: 0.1 }}
          className="block text-[10px] md:text-xs uppercase tracking-[0.4em] text-leaf font-medium mb-6"
        >
          Our Passion
        </motion.span>

        <motion.h1
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1.2, ease: EASE_OUT_EXPO, delay: 0.2 }}
          className="font-display italic text-bone text-balance leading-[0.95] text-5xl sm:text-6xl md:text-7xl lg:text-[6.5rem] mb-8"
        >
          The Journey to <br className="hidden md:block" />
          <span className="text-leaf">Living Art.</span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, ease: EASE_OUT_EXPO, delay: 0.4 }}
          className="text-base md:text-xl text-stone max-w-[50ch] mx-auto text-pretty leading-relaxed mb-12"
        >
          JalPearl was born from a deep reverence for the delicate balance of aquatic ecosystems. We don't just sell shrimp; we curate living masterpieces, focusing on the harmony between flora, fauna, and the water that sustains them.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, ease: EASE_OUT_EXPO, delay: 0.6 }}
        >
          <a
            href="#story-sections"
            className="inline-flex items-center gap-3 px-6 py-3 text-[11px] uppercase tracking-[0.25em] text-bone border border-bone/20 hover:border-bone/60 transition-colors bg-aquarium/50 backdrop-blur-sm"
          >
            Read Our Story
          </a>
        </motion.div>
      </motion.div>
    </section>
  );
}

function Bubbles() {
  const bubbles = Array.from({ length: 15 }, (_, i) => {
    const left = (i * 67) % 100;
    const size = 3 + ((i * 13) % 8);
    const delay = -(i * 1.7) % 15;
    const dur = 10 + ((i * 4) % 12);
    return { left, size, delay, dur, i };
  });
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden opacity-50">
      {bubbles.map((b) => (
        <span
          key={b.i}
          className="absolute bottom-0 rounded-full bg-bone/40"
          style={{
            left: `${b.left}%`,
            width: b.size,
            height: b.size,
            animation: `rise ${b.dur}s linear ${b.delay}s infinite`,
            filter: "blur(0.5px)",
          }}
        />
      ))}
    </div>
  );
}

/* ---------- Story Sections ---------- */
function StorySections() {
  const sections = [
    {
      title: "What We Offer",
      desc: "A carefully curated selection of precision-bred Neocaridina shrimp, wild-harvested botanicals, and premium aquascaping materials. Every element is chosen to help you craft a thriving, natural biotope in your own home.",
      icon: <Droplets className="size-6 text-leaf mb-4" />,
      align: "left",
      img: shrimpFireRed,
    },
    {
      title: "Learn With Us",
      desc: "We believe a successful aquarist is an educated one. Our care guides and detailed journals shed light on water parameters, humic acids, and the art of breeding, giving you the knowledge to build a sustainable environment.",
      icon: <BookOpen className="size-6 text-leaf mb-4" />,
      align: "right",
      img: storyHabitat,
    },
    {
      title: "Our Commitment",
      desc: "We prioritize the health and vitality of our livestock over mass production. Every shrimp undergoes a rigorous 14-day acclimation process before it reaches you, ensuring they arrive ready to thrive, not just survive.",
      icon: <HeartPulse className="size-6 text-leaf mb-4" />,
      align: "left",
      img: heroAquarium,
    },
  ];

  return (
    <section id="story-sections" className="relative py-24 md:py-32 px-6 md:px-10 bg-aquarium-2/20">
      <div className="max-w-6xl mx-auto space-y-24 md:space-y-32">
        {sections.map((sec, i) => (
          <Reveal key={sec.title} delay={0.1}>
            <div className={`flex flex-col gap-12 lg:gap-20 items-center ${sec.align === "right" ? "lg:flex-row-reverse" : "lg:flex-row"}`}>
              {/* Image Side */}
              <div className="w-full lg:w-1/2">
                <div className="relative overflow-hidden rounded-sm aspect-[4/3] outline outline-1 -outline-offset-1 outline-white/5 bg-aquarium">
                  <img
                    src={sec.img}
                    alt={sec.title}
                    className="w-full h-full object-cover opacity-80 hover:opacity-100 transition-opacity duration-700 hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-aquarium/50 to-transparent pointer-events-none" />
                </div>
              </div>

              {/* Text Side */}
              <div className="w-full lg:w-1/2">
                {sec.icon}
                <h2 className="font-display italic text-3xl md:text-4xl text-bone mb-6 leading-tight">
                  {sec.title}
                </h2>
                <p className="text-stone leading-relaxed text-base md:text-lg text-pretty">
                  {sec.desc}
                </p>
              </div>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

/* ---------- Care Guide (Blogs) ---------- */
function CareGuide() {
  return (
    <section className="relative py-24 md:py-32 px-6 md:px-10 border-t border-border/40">
      <div className="max-w-7xl mx-auto">
        <Reveal>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-16">
            <div>
              <span className="block text-[10px] uppercase tracking-[0.4em] text-leaf font-semibold mb-4">
                From The Owner's Desk
              </span>
              <h2 className="font-display italic text-4xl md:text-5xl text-bone leading-[1.05]">
                Care Guides & Journals.
              </h2>
            </div>
            <button className="flex items-center gap-2 text-[10px] uppercase tracking-[0.2em] text-stone-soft hover:text-bone transition-colors border-b border-border pb-1 hover:border-bone">
              View All Entries <ArrowRight className="size-3" />
            </button>
          </div>
        </Reveal>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {guidesData.map((blog, i) => (
            <Reveal key={blog.id} delay={i * 0.1}>
              <Link 
                to="/guides/$guideId" 
                params={{ guideId: blog.id }}
                className="block group cursor-pointer"
              >
                <article>
                  <div className="relative overflow-hidden aspect-[16/10] bg-aquarium-2 rounded-sm mb-6">
                    <img
                      src={blog.image}
                      alt={blog.title}
                      className="w-full h-full object-cover opacity-80 group-hover:opacity-100 group-hover:scale-105 transition-all duration-700"
                    />
                    <div className="absolute top-4 left-4 bg-aquarium/80 backdrop-blur-sm px-3 py-1.5 rounded-full border border-border/50 text-[9px] uppercase tracking-[0.2em] text-bone">
                      {blog.category}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 text-[10px] font-mono text-stone-soft mb-3 uppercase tracking-widest">
                    <span>{blog.date}</span>
                  </div>

                  <h3 className="font-display italic text-2xl text-bone mb-3 group-hover:text-leaf transition-colors leading-snug text-balance">
                    {blog.title}
                  </h3>

                  <p className="text-stone text-sm leading-relaxed mb-5">
                    {blog.excerpt}
                  </p>

                  <div className="text-[10px] uppercase tracking-[0.2em] text-stone-soft group-hover:text-bone transition-colors flex items-center gap-1.5 font-medium">
                    Read Journal <ArrowRight className="size-3" />
                  </div>
                </article>
              </Link>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------- Footer ---------- */
function Footer() {
  return (
    <footer className="border-t border-border px-6 md:px-10 pt-24 pb-12 bg-aquarium">
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-12 md:gap-16 mb-24">
          <div className="col-span-2 space-y-6">
            <div className="font-display italic text-2xl text-bone tracking-tight">
              JalPearl<span className="text-leaf">—</span>
            </div>
            <p className="text-sm text-stone-soft max-w-[34ch] leading-loose">
              Dedicated to the quiet beauty of the freshwater world. We provide more than
              just inhabitants; we provide the spark for your own aquatic story.
            </p>
          </div>

          <FooterCol
            title="Discovery"
            items={["The Gallery", "Living Scapes", "Rare Finds", "Botanicals"]}
          />
          <FooterCol
            title="Studio"
            items={["Breeder's Journal", "Care Philosophy", "Contact", "Archive"]}
          />
        </div>

        <div className="flex flex-col md:flex-row justify-between items-center pt-8 border-t border-border gap-3 text-[10px] uppercase tracking-[0.4em] text-stone-soft font-medium">
          <span>© 2026 JALPEARL COLLECTIVE</span>
          <span>CURATED FOR THE NATURALIST'S EYE</span>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="space-y-5">
      <span className="block text-[10px] uppercase tracking-[0.35em] text-bone font-semibold">
        {title}
      </span>
      <ul className="space-y-3 text-xs text-stone-soft">
        {items.map((it) => (
          <li
            key={it}
            className="hover:text-bone transition-colors cursor-pointer"
          >
            {it}
          </li>
        ))}
      </ul>
    </div>
  );
}
