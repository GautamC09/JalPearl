import { createFileRoute, Link } from "@tanstack/react-router";
import { motion, useScroll, useTransform } from "framer-motion";
import { useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { Navbar } from "../components/Navbar";
import { getPublicProducts } from "../lib/catalog.functions";

import heroAquarium from "@/assets/hero-aquarium.jpg";
import storyHeritage from "@/assets/story-heritage.jpg";
import storyHabitat from "@/assets/story-habitat.jpg";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "JalPearl — Build a Living Ecosystem" },
      {
        name: "description",
        content:
          "Precision-bred Neocaridina shrimp, botanicals, and aquascaping essentials. A premium freshwater shrimp brand for the aesthetic eye.",
      },
      { property: "og:title", content: "JalPearl — Build a Living Ecosystem" },
      {
        property: "og:description",
        content:
          "Premium Neocaridina shrimp, plants, and habitats — curated for aquarists who treat their tanks as living art.",
      },
      { property: "og:image", content: heroAquarium },
      { name: "twitter:image", content: heroAquarium },
    ],
  }),
  component: Home,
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

/* ---------- Page ---------- */
function Home() {
  return (
    <main className="bg-aquarium text-foreground font-sans antialiased overflow-x-hidden">
      <Navbar />
      <Hero />
      <Storytelling />
      <Spectrum />
      {/* <ArtOfKeeping /> */}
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
      id="top"
      className="relative min-h-[100svh] flex flex-col items-center justify-center overflow-hidden border-b border-border"
    >
      {/* Background image — full bleed, parallax */}
      <motion.div className="absolute inset-0" style={{ y }}>
        <img
          src={heroAquarium}
          alt="Cinematic underwater scene with a vibrant red Neocaridina shrimp on moss-covered driftwood"
          width={1600}
          height={1024}
          className="w-full h-full object-cover opacity-65"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-aquarium/60 via-aquarium/40 to-aquarium" />
      </motion.div>

      {/* Caustic overlay */}
      <div className="absolute inset-0 caustic-overlay pointer-events-none" />

      {/* Drifting glow orbs (stand in for shrimp/plants) */}
      <div className="absolute inset-0 pointer-events-none">
        <div
          className="absolute top-[18%] left-[12%] w-72 h-36 rounded-full blur-3xl bg-leaf/10"
          style={{ animation: "var(--animate-drift)" }}
        />
        <div
          className="absolute bottom-[22%] right-[14%] w-96 h-44 rounded-full blur-[120px] bg-crustacean/10"
          style={{ animation: "var(--animate-drift-slow)", animationDelay: "-9s" }}
        />
        <div
          className="absolute top-[45%] left-[55%] w-64 h-32 rounded-full blur-3xl bg-leaf/5"
          style={{ animation: "var(--animate-drift)", animationDelay: "-4s" }}
        />
      </div>

      {/* Bubble particles */}
      <Bubbles />

      {/* Content */}
      <motion.div style={{ opacity }} className="relative z-10 px-6 max-w-4xl text-center">
        <motion.span
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, ease: EASE_OUT_EXPO, delay: 0.2 }}
          className="block text-[10px] md:text-xs uppercase tracking-[0.4em] text-leaf font-medium mb-8"
        >
          THE LIVING PALETTE
        </motion.span>

        <motion.h1
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1.2, ease: EASE_OUT_EXPO, delay: 0.35 }}
          className="font-display italic text-bone text-balance leading-[0.95] text-[clamp(2.7rem,10vw,4.6rem)] sm:text-7xl md:text-8xl lg:text-[8.5rem] mb-8"
        >
          Build a Living
          <br />
          <span className="text-leaf">Ecosystem.</span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, ease: EASE_OUT_EXPO, delay: 0.55 }}
          className="text-base md:text-lg text-stone max-w-[52ch] mx-auto text-pretty mb-12 leading-relaxed"
        >
          Precision-bred Neocaridina, plants, and botanicals — curated for aquarists who treat their
          tanks as living art.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, ease: EASE_OUT_EXPO, delay: 0.75 }}
          className="flex flex-wrap items-center justify-center gap-4"
        >
          <Link
            to="/products"
            className="inline-flex min-h-12 items-center justify-center gap-3 bg-leaf px-6 py-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-aquarium transition-colors hover:bg-leaf/90"
          >
            Shop the collection
          </Link>
          <a
            href="#story"
            className="inline-flex min-h-12 items-center gap-3 border border-bone/30 px-5 py-3 text-[11px] uppercase tracking-[0.25em] text-bone transition-colors hover:border-bone/70"
          >
            Our approach
          </a>
        </motion.div>
      </motion.div>

      {/* Descend marker */}
      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-3 opacity-50 z-10">
        <span className="text-[9px] uppercase tracking-[0.5em] text-stone-soft font-medium">
          Descend
        </span>
        <div className="w-px h-14 bg-gradient-to-b from-stone-soft to-transparent" />
      </div>
    </section>
  );
}

function Bubbles() {
  // Deterministic bubble field — pure CSS animation, very lightweight
  const bubbles = Array.from({ length: 14 }, (_, i) => {
    const left = (i * 73) % 100;
    const size = 4 + ((i * 17) % 10);
    const delay = -(i * 1.4) % 14;
    const dur = 12 + ((i * 5) % 10);
    return { left, size, delay, dur, i };
  });
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden">
      {bubbles.map((b) => (
        <span
          key={b.i}
          className="absolute bottom-0 rounded-full bg-bone/30"
          style={{
            left: `${b.left}%`,
            width: b.size,
            height: b.size,
            animation: `rise ${b.dur}s linear ${b.delay}s infinite`,
            filter: "blur(1px)",
          }}
        />
      ))}
    </div>
  );
}

/* ---------- Storytelling ---------- */
const stories = [
  {
    no: "01",
    label: "The Origin of Hue",
    title: "Vibrant Heritage",
    body: "Every colony tells a story of patient observation. We cultivate strains that don't just survive, but radiate color within the lush textures of a planted landscape.",
    meta: [
      ["Browse", "Current catalog"],
      ["Details", "Product listings"],
      ["Availability", "Checked at order"],
    ],
    image: storyHeritage,
    aspect: "aspect-[3/4]",
    align: "left",
  },
  {
    no: "02",
    label: "Botanical Symbiosis",
    title: "Lush Sanctuaries",
    body: "A successful ecosystem is a dialogue between flora and fauna. We design environments where dark wood and verdant moss provide the perfect canvas for life.",
    meta: [
      ["Explore", "Plants & botanicals"],
      ["Plan", "Build your habitat"],
      ["Care", "Read our guides"],
    ],
    image: storyHabitat,
    aspect: "aspect-[16/10]",
    align: "right",
  },
  {
    no: "03",
    label: "The Gentle Cycle",
    title: "Conditioned for Life",
    body: "Live stock can change. Check the listing and care information, then send an order request so the team can review availability before arranging delivery.",
    meta: [
      ["Order", "Request review"],
      ["Payment", "Arranged manually"],
      ["Status", "Follow in My Orders"],
    ],
    image: storyHeritage,
    aspect: "aspect-[4/5]",
    align: "left",
  },
] as const;

function Storytelling() {
  return (
    <section id="story" className="relative py-32 md:py-44 px-6 md:px-10">
      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-16 lg:gap-24">
        {/* Sticky chapter index */}
        <aside className="lg:col-span-4 lg:sticky lg:top-32 h-fit">
          <Reveal>
            <span className="block text-[10px] uppercase tracking-[0.4em] text-leaf font-semibold mb-8">
              Chapters
            </span>
            <h2 className="font-display italic text-4xl md:text-5xl text-bone leading-[1.05] mb-10 text-balance">
              A descent into the planted ecosystem.
            </h2>
            <ol className="space-y-6 border-l border-border pl-6">
              {stories.map((s, i) => (
                <li key={s.no} className={i === 0 ? "" : "opacity-50"}>
                  <span className="block text-[9px] font-mono uppercase tracking-widest text-leaf mb-1">
                    Story {s.no}
                  </span>
                  <span className="text-bone font-medium">{s.label}</span>
                </li>
              ))}
            </ol>
          </Reveal>
        </aside>

        {/* Stories */}
        <div className="lg:col-span-8 space-y-32 md:space-y-48">
          {stories.map((s, i) => (
            <Reveal key={s.no} delay={i * 0.05}>
              <article className="space-y-10">
                <div
                  className={`relative overflow-hidden rounded-sm outline outline-1 -outline-offset-1 outline-white/5 ${s.aspect} bg-aquarium-2`}
                >
                  <img
                    src={s.image}
                    alt={s.title}
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-aquarium/70 via-transparent to-transparent" />
                  <div className="absolute top-4 left-4 flex items-center gap-2 text-[9px] font-mono uppercase tracking-widest text-bone/70">
                    <span className="size-1 rounded-full bg-leaf" />
                    Field Study {s.no}
                  </div>
                </div>

                <div
                  className={`max-w-[46ch] ${s.align === "right" ? "ml-auto text-left md:text-right" : ""}`}
                >
                  <span className="block text-[10px] uppercase tracking-[0.35em] text-leaf font-semibold mb-4">
                    {s.label}
                  </span>
                  <h3 className="font-display italic text-4xl md:text-5xl text-bone mb-6 text-balance leading-[1.05]">
                    {s.title}
                  </h3>
                  <p className="text-stone text-pretty leading-relaxed text-base md:text-lg mb-8">
                    {s.body}
                  </p>
                  <dl className="grid grid-cols-1 gap-px bg-border border border-border text-left sm:grid-cols-3">
                    {s.meta.map(([k, v]) => (
                      <div key={k} className="bg-aquarium px-4 py-3">
                        <dt className="text-[9px] font-mono uppercase tracking-widest text-stone-soft mb-1">
                          {k}
                        </dt>
                        <dd className="text-xs text-bone">{v}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------- Live catalog highlights ---------- */
type HighlightProduct = {
  id: string;
  name: string;
  category: string;
  status: string;
  price: number | string;
  image_url: string | null;
  info: string | null;
};

function Spectrum() {
  const productsQuery = useQuery({
    queryKey: ["products-catalog"],
    queryFn: async () => (await getPublicProducts()) as HighlightProduct[],
  });
  const products = productsQuery.data ?? [];
  const highlights = [
    ...products.filter((product) => product.status !== "out of stock"),
    ...products.filter((product) => product.status === "out of stock"),
  ].slice(0, 3);

  return (
    <section
      id="spectrum"
      className="relative bg-aquarium-2/40 border-y border-border py-32 md:py-44 px-6 md:px-10"
    >
      <div className="max-w-7xl mx-auto">
        <Reveal>
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-8 mb-20">
            <div>
              <span className="text-[10px] text-leaf font-semibold uppercase tracking-[0.4em] mb-6 block">
                From the live catalog
              </span>
              <h2 className="font-display italic text-5xl md:text-7xl text-bone leading-[0.95] text-balance">
                Explore the collection.
              </h2>
            </div>
            <p className="text-stone max-w-[36ch] text-sm md:text-base leading-relaxed">
              See current products, listed prices, and availability. The team confirms stock when
              reviewing each order request.
            </p>
          </div>
        </Reveal>

        {productsQuery.isLoading ? (
          <p
            role="status"
            className="border border-border/40 p-8 text-center text-sm text-stone-soft"
          >
            Loading current collection…
          </p>
        ) : productsQuery.isError ? (
          <p
            role="status"
            className="border border-border/40 p-8 text-center text-sm text-stone-soft"
          >
            The collection is temporarily unavailable. Visit the catalog to try again.
          </p>
        ) : highlights.length > 0 ? (
          <div className="grid grid-cols-1 gap-px bg-border sm:grid-cols-2 lg:grid-cols-3">
            {highlights.map((product, index) => (
              <Reveal key={product.id} delay={index * 0.08} className="bg-aquarium">
                <article className="group flex h-full flex-col p-5 sm:p-7">
                  <Link
                    to="/products"
                    className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf"
                  >
                    <div className="relative mb-5 aspect-square overflow-hidden rounded-sm bg-aquarium-2">
                      <img
                        src={product.image_url || heroAquarium}
                        alt={product.name}
                        loading="lazy"
                        className="size-full object-cover transition-transform duration-700 group-hover:scale-105"
                      />
                      <span
                        className={`absolute left-3 top-3 rounded-full bg-aquarium/85 px-3 py-1 text-[10px] font-medium uppercase tracking-wider ${product.status === "available" ? "text-leaf" : product.status === "low stock" ? "text-amber-200" : "text-stone-soft"}`}
                      >
                        {product.status}
                      </span>
                    </div>
                    <p className="text-[9px] uppercase tracking-[0.25em] text-stone-soft">
                      {product.category}
                    </p>
                    <h3 className="mt-2 font-display text-2xl italic text-bone group-hover:text-leaf">
                      {product.name}
                    </h3>
                    <p className="mt-2 line-clamp-2 min-h-10 text-sm leading-5 text-stone-soft">
                      {product.info || "See the catalog for product details."}
                    </p>
                  </Link>
                  <div className="mt-5 flex items-center justify-between border-t border-border/40 pt-4">
                    <span className="font-mono text-leaf">₹{Number(product.price).toFixed(2)}</span>
                    <Link
                      to="/products"
                      className="text-xs font-semibold uppercase tracking-[0.15em] text-bone hover:text-leaf"
                    >
                      View catalog →
                    </Link>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        ) : (
          <p className="border border-border/40 p-8 text-center text-sm text-stone-soft">
            Products will appear here when they are added to the catalog.
          </p>
        )}
        <div className="mt-8 text-center">
          <Link
            to="/products"
            className="inline-flex min-h-12 items-center justify-center border border-leaf/40 px-6 text-xs font-semibold uppercase tracking-[0.2em] text-leaf transition hover:bg-leaf/10"
          >
            Browse all products
          </Link>
        </div>
      </div>
    </section>
  );
}

/* ---------- Art of Keeping / Ecosystem teaser ---------- */
function ArtOfKeeping() {
  return (
    <section id="keeping" className="relative py-40 md:py-52 px-6 md:px-10 overflow-hidden">
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-[60vw] h-[60vw] rounded-full bg-leaf/5 blur-[140px] pointer-events-none" />
      <div className="max-w-5xl mx-auto relative">
        <div className="relative p-px rounded-2xl bg-gradient-to-br from-leaf/30 via-border to-transparent">
          <div className="relative bg-aquarium rounded-[15px] px-8 py-16 md:px-20 md:py-28 text-center overflow-hidden">
            <div className="absolute inset-0 caustic-overlay opacity-60 pointer-events-none" />

            <Reveal>
              <span className="text-[10px] uppercase tracking-[0.4em] text-leaf font-semibold mb-6 block">
                Coming Soon
              </span>
              <h2 className="font-display italic text-5xl md:text-7xl text-bone mb-8 leading-[0.95] text-balance relative">
                The Art of Keeping.
              </h2>
              <p className="text-stone max-w-[46ch] mx-auto mb-12 text-base md:text-lg leading-relaxed text-pretty relative">
                Our drag-and-drop ecosystem builder pairs shrimp, plants, leaves, and substrates —
                and tells you whether your tank will thrive before the first drop of water.
              </p>

              <div className="grid grid-cols-3 gap-px bg-border max-w-md mx-auto mb-12 text-left">
                {[
                  ["6.8", "Target pH"],
                  ["22°C", "Stable temp"],
                  ["24", "Shrimp capacity"],
                ].map(([v, l]) => (
                  <div key={l} className="bg-aquarium px-4 py-4 text-center">
                    <div className="font-display italic text-3xl text-leaf mb-1">{v}</div>
                    <div className="text-[9px] uppercase tracking-widest text-stone-soft">{l}</div>
                  </div>
                ))}
              </div>

              <div className="flex flex-col sm:flex-row justify-center gap-4 relative">
                <button className="border border-border text-bone px-8 py-3 text-[11px] uppercase tracking-[0.3em] hover:bg-aquarium-2 transition-colors">
                  Read the Philosophy
                </button>
                <button className="bg-bone text-aquarium px-8 py-3 text-[11px] uppercase tracking-[0.3em] hover:bg-leaf hover:text-bone transition-colors">
                  Join the Waitlist
                </button>
              </div>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- Footer ---------- */
function Footer() {
  return (
    <footer className="border-t border-border px-6 md:px-10 pt-24 pb-12">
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
            title="Shop"
            items={[
              { label: "Browse products", to: "/products" },
              { label: "Shopping cart", to: "/cart" },
              { label: "My orders", to: "/orders" },
            ]}
          />
          <FooterCol
            title="Discover"
            items={[
              { label: "About JalPearl", to: "/about" },
              { label: "Care guides", to: "/guides" },
              { label: "Order information", to: "/help" },
              { label: "Privacy overview", to: "/privacy" },
            ]}
          />
        </div>

        <div className="flex flex-col md:flex-row justify-between items-center pt-8 border-t border-border gap-3 text-[10px] uppercase tracking-[0.4em] text-stone-soft font-medium">
          <span>© 2026\u00a0JALPEARL COLLECTIVE</span>
          <span>CURATED FOR THE NATURALIST'S\u00a0EYE</span>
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
    to: "/products" | "/cart" | "/orders" | "/about" | "/guides" | "/help" | "/privacy";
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
