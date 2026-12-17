import { createFileRoute, Link } from "@tanstack/react-router";
import { motion, AnimatePresence } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { X, Info, Filter, ArrowRight, ShieldCheck, Plus, Minus, Loader2 } from "lucide-react";
import { Navbar } from "../components/Navbar";
import { useCart } from "../contexts/CartContext";
import { toast } from "sonner";
import { getPublicProducts } from "../lib/catalog.functions";
import shrimpBlueDream from "@/assets/shrimp-blue-dream.jpg";
import storyHabitat from "@/assets/story-habitat.jpg";
import storyHeritage from "@/assets/story-heritage.jpg";
import heroAquarium from "@/assets/hero-aquarium.jpg";

export const Route = createFileRoute("/products")({
  head: () => ({
    meta: [
      { title: "JalPearl — Curated Aquascaping & Shrimp Ecosystems" },
      {
        name: "description",
        content:
          "Browse our premium Neocaridina shrimp strains, botanicals, plants, accessories, and aquascaping tools. Designed for living art.",
      },
    ],
  }),
  component: ProductsPage,
});

/* ---------- Product Data Types ---------- */
interface Product {
  id: string;
  name: string;
  price: number;
  shortDesc: string;
  longDesc: string;
  image: string;
  category: "shrimps" | "accessories" | "plants" | "botanicals" | "aquascaping";
  status: "Available" | "Low Stock" | "Out of Stock";
  specs: Record<string, string>;
  features: string[];
}

interface ProductRow {
  id: string;
  name: string;
  category:
    | "NEOCARIDINA SHRIMPS"
    | "SHRIMP"
    | "ACCESSORIES"
    | "PLANTS"
    | "BOTANICALS"
    | "AQUASCAPING";
  status: "available" | "low stock" | "out of stock";
  price: number | string;
  info: string | null;
  image_url: string | null;
  ecosystem_parameters: Record<string, unknown> | null;
}

const DEFAULT_FEATURES = [
  "Conditioned and packed for aquarium-safe delivery",
  "Verified by our quality team before listing",
  "Suitable for curated freshwater ecosystem builds",
];

const FALLBACK_IMAGE_BY_CATEGORY: Record<Product["category"], string> = {
  shrimps: shrimpBlueDream,
  accessories: storyHabitat,
  plants: heroAquarium,
  botanicals: storyHeritage,
  aquascaping: storyHabitat,
};

const CATEGORIES = [
  { id: "all", name: "All Products" },
  { id: "shrimps", name: "Neocaridina Shrimps" },
  { id: "accessories", name: "Shrimp Accessories" },
  { id: "plants", name: "Plants" },
  { id: "botanicals", name: "Botanicals" },
  { id: "aquascaping", name: "Aquascaping" },
] as const;

function ProductsPage() {
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [quantity, setQuantity] = useState(1);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const modalCloseRef = useRef<HTMLButtonElement>(null);
  const { addToCart } = useCart();

  const productsQuery = useQuery({
    queryKey: ["products-catalog"],
    queryFn: async () => {
      const data = await getPublicProducts();
      return (data as ProductRow[]).map(mapProductRowToUiProduct);
    },
  });

  const products = useMemo(() => productsQuery.data ?? [], [productsQuery.data]);

  useEffect(() => {
    if (!selectedProduct) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    modalCloseRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelectedProduct(null);
      if (event.key !== "Tab") return;
      const dialog = modalCloseRef.current?.closest<HTMLElement>('[role="dialog"]');
      if (!dialog) return;
      const focusable = [
        ...dialog.querySelectorAll<HTMLElement>(
          'button:not(:disabled), a[href], input:not(:disabled), [tabindex="0"]',
        ),
      ];
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      returnFocusRef.current?.focus();
    };
  }, [selectedProduct]);

  const filteredProducts = useMemo(
    () =>
      products.filter((product) => {
        const matchesCat = selectedCategory === "all" || product.category === selectedCategory;
        const query = searchQuery.trim().toLowerCase();
        const matchesSearch =
          !query ||
          product.name.toLowerCase().includes(query) ||
          product.shortDesc.toLowerCase().includes(query);

        return matchesCat && matchesSearch;
      }),
    [products, searchQuery, selectedCategory],
  );

  return (
    <main className="bg-aquarium text-foreground font-sans antialiased min-h-screen overflow-x-hidden pt-28 pb-20">
      <Navbar />

      {/* Caustic Ambient Overlay */}
      <div
        className="absolute inset-0 caustic-overlay opacity-30 pointer-events-none z-0"
        style={{ height: "450px" }}
      />

      {/* Page Title & Intro */}
      <section className="relative z-10 max-w-7xl mx-auto px-6 md:px-10 mb-16 mt-6">
        <div className="max-w-3xl">
          <span className="text-[10px] uppercase tracking-[0.4em] text-leaf font-semibold mb-3 block">
            Ecosystem Catalog
          </span>
          <h1 className="font-display italic text-5xl md:text-7xl text-bone leading-none mb-6">
            Curated Essentials<span className="text-leaf">.</span>
          </h1>
          <p className="text-stone leading-relaxed text-sm md:text-base text-pretty">
            Explore our precision-bred Neocaridina shrimp strains, hand-selected hardscapes,
            botanical humics, and live flora. Every item is verified safe and conditioned for living
            aquariums.
          </p>
        </div>
      </section>

      {/* Controls & Tab Filters */}
      <section className="relative z-10 max-w-7xl mx-auto px-6 md:px-10 mb-12">
        <div className="flex flex-col lg:flex-row gap-6 justify-between items-start lg:items-center pb-6 border-b border-border">
          {/* Sub-tabs switch */}
          <div className="flex flex-wrap gap-2 md:gap-3">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                aria-pressed={selectedCategory === cat.id}
                className={`relative px-4 py-2 text-[10px] uppercase tracking-[0.2em] font-medium transition-all ${
                  selectedCategory === cat.id ? "text-bone" : "text-stone-soft hover:text-bone"
                }`}
              >
                {selectedCategory === cat.id && (
                  <motion.div
                    layoutId="activeTabGlow"
                    className="absolute inset-0 bg-leaf/10 border border-leaf/40 rounded-sm"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                  />
                )}
                <span className="relative z-10">{cat.name}</span>
              </button>
            ))}
          </div>

          {/* Search bar */}
          <div className="relative w-full lg:w-72">
            <input
              type="text"
              aria-label="Search products by name or description"
              placeholder="Search products..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-aquarium-2/50 text-xs border border-border px-4 py-2.5 rounded-sm focus:outline-none focus:border-leaf text-bone placeholder-stone-soft font-mono"
            />
            <Filter
              className="pointer-events-none absolute right-3 top-3 size-3.5 text-stone-soft"
              aria-hidden="true"
            />
          </div>
        </div>
      </section>

      {/* Products Grid */}
      <section className="relative z-10 max-w-7xl mx-auto px-6 md:px-10">
        <AnimatePresence mode="popLayout">
          {productsQuery.isLoading ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-center py-20 border border-dashed border-border/30 rounded-sm"
            >
              <Loader2 className="size-8 text-stone-soft mx-auto mb-4 animate-spin" />
              <p role="status" className="text-sm text-stone-soft font-mono">
                Loading products...
              </p>
            </motion.div>
          ) : productsQuery.isError ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-center py-20 border border-dashed border-border/30 rounded-sm"
            >
              <Info className="size-8 text-stone-soft mx-auto mb-4" />
              <p className="text-sm text-stone-soft font-mono">
                Could not load products from database.
              </p>
              <button
                type="button"
                onClick={() => void productsQuery.refetch()}
                className="mt-4 min-h-10 rounded-md border border-leaf/40 px-4 text-sm font-medium text-leaf transition hover:bg-leaf/10"
              >
                Try again
              </button>
            </motion.div>
          ) : filteredProducts.length > 0 ? (
            <motion.div
              layout
              className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-6"
            >
              {filteredProducts.map((product) => (
                <motion.article
                  layout
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ duration: 0.3 }}
                  key={product.id}
                  onClick={(event) => {
                    returnFocusRef.current = event.currentTarget;
                    setQuantity(1);
                    setSelectedProduct(product);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      returnFocusRef.current = event.currentTarget;
                      setQuantity(1);
                      setSelectedProduct(product);
                    }
                  }}
                  role="button"
                  tabIndex={0}
                  aria-label={`View details for ${product.name}`}
                  className="group cursor-pointer bg-aquarium-2/20 hover:bg-aquarium-2/40 border border-border/40 hover:border-leaf/30 transition-all duration-300 p-3 sm:p-5 flex flex-col justify-between rounded-sm"
                >
                  <div>
                    {/* Image Area */}
                    <div className="relative overflow-hidden aspect-square sm:aspect-4/3 rounded-sm mb-3 sm:mb-5 bg-aquarium-2">
                      <ProductImage
                        src={product.image}
                        fallbackSrc={FALLBACK_IMAGE_BY_CATEGORY[product.category]}
                        alt={product.name}
                        className="w-full h-full object-cover scale-105 group-hover:scale-100 transition-transform duration-700 ease-out"
                      />
                      <div className="absolute inset-0 ring-1 ring-inset ring-white/5 rounded-sm pointer-events-none" />

                      {/* Availability Tag */}
                      <span className="absolute top-2.5 left-2.5 flex items-center gap-1 text-[8px] font-mono uppercase tracking-widest text-bone bg-aquarium/80 px-2 py-0.5 rounded-full">
                        <span
                          className={`size-1 rounded-full ${
                            product.status === "Available"
                              ? "bg-leaf"
                              : product.status === "Low Stock"
                                ? "bg-amber-400"
                                : "bg-crustacean"
                          }`}
                        />
                        {product.status}
                      </span>
                    </div>

                    {/* Metadata */}
                    <div className="flex justify-between items-start mb-2">
                      <span className="text-[8px] font-mono uppercase tracking-widest text-stone-soft">
                        {product.category}
                      </span>
                    </div>

                    <h3 className="font-display italic text-lg sm:text-2xl text-bone mb-1 sm:mb-2 group-hover:text-leaf transition-colors leading-tight">
                      {product.name}
                    </h3>
                    <p className="text-[10px] sm:text-xs text-stone line-clamp-2 leading-relaxed mb-3 sm:mb-4">
                      {product.shortDesc}
                    </p>
                  </div>

                  <div className="pt-3 sm:pt-4 border-t border-border/40 flex flex-col sm:flex-row justify-between items-start sm:items-center mt-auto gap-2 sm:gap-0">
                    <span className="text-sm sm:text-base font-mono text-leaf">
                      ₹{product.price.toFixed(2)}
                    </span>
                    <span className="text-[8px] uppercase tracking-[0.2em] text-stone-soft group-hover:text-bone group-hover:translate-x-1 transition-all flex items-center gap-1.5 font-medium">
                      Details <ArrowRight className="size-3" />
                    </span>
                  </div>
                </motion.article>
              ))}
            </motion.div>
          ) : (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-center py-20 border border-dashed border-border/30 rounded-sm"
            >
              <Info className="size-8 text-stone-soft mx-auto mb-4" />
              <p className="text-sm text-stone-soft font-mono">No products match your search.</p>
              {(searchQuery || selectedCategory !== "all") && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setSelectedCategory("all");
                  }}
                  className="mt-4 min-h-10 rounded-md border border-leaf/40 px-4 text-sm font-medium text-leaf transition hover:bg-leaf/10"
                >
                  Clear filters
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* Expanded Product Detail Modal */}
      <AnimatePresence>
        {selectedProduct && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-aquarium/90 backdrop-blur-md"
            onClick={() => setSelectedProduct(null)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="product-modal-title"
              tabIndex={-1}
              initial={{ scale: 0.95, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 15 }}
              transition={{ type: "spring", duration: 0.5 }}
              className="bg-aquarium-2 border border-border max-w-4xl w-full rounded-md overflow-hidden relative shadow-2xl z-10 flex flex-col md:flex-row max-h-[90vh] md:max-h-[80vh]"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Close Button */}
              <button
                ref={modalCloseRef}
                type="button"
                onClick={() => setSelectedProduct(null)}
                aria-label="Close product details"
                className="absolute top-4 right-4 z-20 text-stone hover:text-bone bg-aquarium/60 hover:bg-aquarium p-2 rounded-full border border-border/40 transition-all"
              >
                <X className="size-4" />
              </button>

              {/* Product Image Area */}
              <div className="w-full md:w-1/2 relative bg-aquarium h-64 md:h-auto min-h-62.5">
                <ProductImage
                  src={selectedProduct.image}
                  fallbackSrc={FALLBACK_IMAGE_BY_CATEGORY[selectedProduct.category]}
                  alt={selectedProduct.name}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-linear-to-t md:bg-linear-to-r from-aquarium-2 via-transparent to-transparent opacity-80" />
              </div>

              {/* Product Details Content */}
              <div className="aqua-scrollbar w-full md:w-1/2 p-6 md:p-8 overflow-y-auto overflow-x-hidden flex flex-col justify-between">
                <div>
                  {/* Category & Status */}
                  <div className="flex items-center gap-3 mb-4">
                    <span className="text-[9px] font-mono uppercase tracking-widest text-leaf border border-leaf/30 px-2.5 py-0.5 rounded-full">
                      {selectedProduct.category}
                    </span>
                    <span className="text-[9px] font-mono uppercase tracking-widest text-stone-soft">
                      Status: {selectedProduct.status}
                    </span>
                  </div>

                  {/* Title & Price */}
                  <h2
                    id="product-modal-title"
                    className="font-display italic text-3xl md:text-4xl text-bone mb-3 leading-tight"
                  >
                    {selectedProduct.name}
                  </h2>
                  <div className="flex items-baseline gap-4 mb-6">
                    <span className="text-2xl font-mono text-leaf">
                      ₹{selectedProduct.price.toFixed(2)}
                    </span>
                  </div>

                  {/* Description */}
                  <p className="text-stone text-xs md:text-sm leading-relaxed mb-6 text-pretty wrap-anywhere">
                    {selectedProduct.longDesc}
                  </p>

                  {/* Key Parameters / Specifications */}
                  <div className="mb-6">
                    <h4 className="text-[10px] uppercase tracking-[0.2em] text-bone font-semibold mb-3">
                      Ecosystem Parameters
                    </h4>
                    <dl className="grid grid-cols-2 gap-3">
                      {Object.entries(selectedProduct.specs).map(([key, value]) => (
                        <div
                          key={key}
                          className="min-w-0 bg-aquarium/50 border border-border/40 p-3 rounded-sm"
                        >
                          <dt className="text-[8px] font-mono uppercase tracking-widest text-stone-soft mb-1 wrap-anywhere">
                            {key}
                          </dt>
                          <dd className="text-xs text-bone font-medium wrap-anywhere">{value}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>

                  {/* Key Features List */}
                  <div className="mb-8">
                    <h4 className="text-[10px] uppercase tracking-[0.2em] text-bone font-semibold mb-3">
                      Ecosystem Features
                    </h4>
                    <ul className="space-y-2">
                      {selectedProduct.features.map((feat, idx) => (
                        <li key={idx} className="flex items-start gap-2.5 text-xs text-stone">
                          <ShieldCheck className="size-4 text-leaf shrink-0 mt-0.5" />
                          <span className="wrap-anywhere">{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* CTA Action */}
                <div className="flex gap-4 pt-4 border-t border-border/40 mt-auto">
                  <button
                    type="button"
                    onClick={() => {
                      addToCart({
                        id: selectedProduct.id,
                        name: selectedProduct.name,
                        price: selectedProduct.price,
                        image: selectedProduct.image,
                        quantity: quantity,
                      });
                      toast.success(`${selectedProduct.name} added to your cart.`);
                      setSelectedProduct(null);
                    }}
                    disabled={selectedProduct.status === "Out of Stock"}
                    className="flex-1 bg-bone text-aquarium hover:bg-leaf hover:text-bone text-xs font-semibold uppercase tracking-[0.2em] py-3.5 transition-colors duration-300 rounded-sm disabled:cursor-not-allowed disabled:bg-border disabled:text-stone-soft"
                  >
                    {selectedProduct.status === "Out of Stock" ? "Out of Stock" : "Add to Cart"}
                  </button>
                  <div className="flex items-center border border-border/60 text-stone rounded-sm">
                    <button
                      onClick={() => setQuantity(Math.max(1, quantity - 1))}
                      disabled={quantity <= 1}
                      className="p-3 hover:text-bone transition-colors disabled:cursor-not-allowed disabled:text-stone-soft"
                    >
                      <Minus className="size-4" />
                    </button>
                    <span className="w-8 text-center font-mono text-sm">{quantity}</span>
                    <button
                      onClick={() => setQuantity(quantity + 1)}
                      disabled={quantity >= 50}
                      className="p-3 hover:text-bone transition-colors disabled:cursor-not-allowed disabled:text-stone-soft"
                    >
                      <Plus className="size-4" />
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Shared Footer */}
      <footer className="border-t border-border/40 px-6 md:px-10 pt-20 pb-12 mt-20 relative z-10 bg-aquarium">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-12 md:gap-16 mb-16">
            <div className="col-span-2 space-y-5">
              <div className="font-display italic text-2xl text-bone tracking-tight">
                JalPearl<span className="text-leaf">—</span>
              </div>
              <p className="text-xs text-stone-soft max-w-[34ch] leading-loose">
                Dedicated to the quiet beauty of the freshwater world. We provide more than just
                inhabitants; we provide the spark for your own aquatic story.
              </p>
            </div>

            <div className="space-y-4">
              <span className="block text-[10px] uppercase tracking-[0.35em] text-bone font-semibold">
                Discover
              </span>
              <ul className="space-y-2.5 text-xs text-stone-soft">
                <li>
                  <Link to="/products" className="hover:text-bone transition-colors">
                    All products
                  </Link>
                </li>
                <li>
                  <Link to="/guides" className="hover:text-bone transition-colors">
                    Care guides
                  </Link>
                </li>
                <li>
                  <Link to="/about" className="hover:text-bone transition-colors">
                    About JalPearl
                  </Link>
                </li>
                <li>
                  <Link to="/cart" className="hover:text-bone transition-colors">
                    Shopping cart
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-4">
              <span className="block text-[10px] uppercase tracking-[0.35em] text-bone font-semibold">
                Orders & support
              </span>
              <ul className="space-y-2.5 text-xs text-stone-soft">
                <li>
                  <Link to="/orders" className="hover:text-bone transition-colors">
                    My orders
                  </Link>
                </li>
                <li>
                  <Link to="/help" className="hover:text-bone transition-colors">
                    Order information
                  </Link>
                </li>
                <li>
                  <Link to="/privacy" className="hover:text-bone transition-colors">
                    Privacy overview
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="flex flex-col md:flex-row justify-between items-center pt-8 border-t border-border/40 gap-3 text-[9px] uppercase tracking-[0.4em] text-stone-soft font-medium">
            <span>© 2026 JALPEARL COLLECTIVE</span>
            <span>CURATED FOR THE NATURALIST'S EYE</span>
          </div>
        </div>
      </footer>
    </main>
  );
}

function ProductImage({
  src,
  fallbackSrc,
  alt,
  className,
}: {
  src: string;
  fallbackSrc: string;
  alt: string;
  className: string;
}) {
  const [imageSrc, setImageSrc] = useState(src || fallbackSrc);

  useEffect(() => {
    setImageSrc(src || fallbackSrc);
  }, [fallbackSrc, src]);

  return (
    <img
      src={imageSrc}
      alt={alt}
      loading="lazy"
      onError={() => {
        if (imageSrc !== fallbackSrc) {
          setImageSrc(fallbackSrc);
        }
      }}
      className={className}
    />
  );
}

function mapProductRowToUiProduct(row: ProductRow): Product {
  const category = mapCategory(row.category);
  const longDesc = row.info?.trim() || "More product details will be added soon.";
  const ecosystem =
    row.ecosystem_parameters && typeof row.ecosystem_parameters === "object"
      ? row.ecosystem_parameters
      : {};

  return {
    id: row.id,
    name: row.name,
    price: Number(row.price),
    shortDesc: getShortDescription(longDesc),
    longDesc,
    image: row.image_url || FALLBACK_IMAGE_BY_CATEGORY[category],
    category,
    status: mapStatus(row.status),
    specs: mapSpecs(ecosystem),
    features: mapFeatures(ecosystem),
  };
}

function mapCategory(category: ProductRow["category"]): Product["category"] {
  if (category === "NEOCARIDINA SHRIMPS" || category === "SHRIMP") {
    return "shrimps";
  }

  if (category === "ACCESSORIES") {
    return "accessories";
  }

  if (category === "PLANTS") {
    return "plants";
  }

  if (category === "BOTANICALS") {
    return "botanicals";
  }

  return "aquascaping";
}

function mapStatus(status: ProductRow["status"]): Product["status"] {
  if (status === "available") {
    return "Available";
  }

  if (status === "low stock") {
    return "Low Stock";
  }

  return "Out of Stock";
}

function mapSpecs(ecosystemParameters: Record<string, unknown>) {
  const entries = Object.entries(ecosystemParameters)
    .filter(([, value]) => typeof value === "string" || typeof value === "number")
    .slice(0, 6)
    .map(([key, value]) => [toTitleCase(key), String(value)] as const);

  if (entries.length === 0) {
    return {
      "Ecosystem Data": "Not specified",
    };
  }

  return Object.fromEntries(entries);
}

function mapFeatures(ecosystemParameters: Record<string, unknown>) {
  const features = ecosystemParameters.features;

  if (Array.isArray(features)) {
    const safeFeatures = features.filter((item): item is string => typeof item === "string");

    if (safeFeatures.length > 0) {
      return safeFeatures.slice(0, 5);
    }
  }

  return DEFAULT_FEATURES;
}

function getShortDescription(text: string) {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (!normalized) {
    return "Premium item curated for freshwater ecosystem setups.";
  }

  const firstSentence = normalized.split(/(?<=[.!?])\s/)[0] || normalized;
  if (firstSentence.length <= 120) {
    return firstSentence;
  }

  return `${firstSentence.slice(0, 117)}...`;
}

function toTitleCase(value: string) {
  return value
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}
