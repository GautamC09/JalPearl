import { createFileRoute, Link } from "@tanstack/react-router";
import { motion, useScroll, useTransform } from "framer-motion";
import { useRef } from "react";
import { BookOpen, HeartPulse, Droplets } from "lucide-react";
import { Navbar } from "../components/Navbar";

import heroAquarium from "@/assets/hero-aquarium.jpg";
import storyHeritage from "@/assets/story-heritage.jpg";
import storyHabitat from "@/assets/story-habitat.jpg";
import shrimpFireRed from "@/assets/shrimp-fire-red.jpg";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "JalPearl — About Us & Care Guide" },
      {
        name: "description",
        content:
          "Learn about the passion behind JalPearl, our commitment to natural aquascaping, and read our expert care guides.",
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

      <motion.div style={{ opacity }} className="relative z-10 px-6 max-w-4xl text-center">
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
          JalPearl was born from a deep reverence for the delicate balance of aquatic ecosystems. We
          don't just sell shrimp; we curate living masterpieces, focusing on the harmony between
          flora, fauna, and the water that sustains them.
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
      desc: "We believe a successful aquarist is an educated one. Our guides and editorial notes are built to help you understand water parameters, humic acids, and the art of breeding.",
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
            <div
              className={`flex flex-col gap-12 lg:gap-20 items-center ${sec.align === "right" ? "lg:flex-row-reverse" : "lg:flex-row"}`}
            >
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
              Dedicated to the quiet beauty of the freshwater world. We provide more than just
              inhabitants; we provide the spark for your own aquatic story.
            </p>
          </div>

          <FooterCol
            title="Shop & learn"
            items={[
              { label: "Browse products", to: "/products" },
              { label: "Care guides", to: "/guides" },
              { label: "Order information", to: "/help" },
            ]}
          />
          <FooterCol
            title="Your account"
            items={[
              { label: "Shopping cart", to: "/cart" },
              { label: "My orders", to: "/orders" },
              { label: "Privacy overview", to: "/privacy" },
            ]}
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

function FooterCol({
  title,
  items,
}: {
  title: string;
  items: {
    label: string;
    to: "/products" | "/guides" | "/help" | "/cart" | "/orders" | "/privacy";
  }[];
}) {
  return (
    <div className="space-y-5">
      <span className="block text-[10px] uppercase tracking-[0.35em] text-bone font-semibold">
        {title}
      </span>
      <ul className="space-y-3 text-xs text-stone-soft">
        {items.map((item) => (
          <li key={item.label}>
            <Link
              to={item.to}
              className="transition-colors hover:text-bone focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf"
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
