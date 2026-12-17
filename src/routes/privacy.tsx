import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Database, Mail, ShoppingCart, UserRound } from "lucide-react";
import { Navbar } from "../components/Navbar";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "JalPearl — Privacy overview" },
      {
        name: "description",
        content:
          "Learn what information the JalPearl storefront uses to manage accounts and order requests.",
      },
    ],
  }),
  component: PrivacyPage,
});

const sections = [
  {
    icon: UserRound,
    title: "Account information",
    body: "The storefront uses your account to identify you and associate your order requests with you. Your account email is used for order decision notifications.",
  },
  {
    icon: Database,
    title: "Order information",
    body: "When you request an order, the site stores the name, phone number, shipping address, requested products, quantities, total, status, and account reference needed to review and manage that request.",
  },
  {
    icon: ShoppingCart,
    title: "Cart on this device",
    body: "Your cart is saved in this browser so it can be restored when you return. A signed-in cart is kept separate by account on this device; cart contents are not a server-side order until you submit a request.",
  },
  {
    icon: Mail,
    title: "Order email",
    body: "Transactional order emails are sent through Brevo. New request notifications sent to the store include customer contact and delivery details; accepted or declined messages sent to the customer include the order reference and item summary.",
  },
];

function PrivacyPage() {
  return (
    <main className="min-h-screen bg-aquarium pb-20 pt-28 text-foreground">
      <Navbar />
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-10">
        <Link
          to="/"
          className="inline-flex min-h-10 items-center gap-2 text-sm text-stone-soft transition hover:text-leaf focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf"
        >
          <ArrowLeft className="size-4" aria-hidden="true" /> Home
        </Link>
        <header className="mt-7 border-b border-border/40 pb-7">
          <p className="text-[10px] font-semibold uppercase tracking-[0.3em] text-leaf">
            Your information
          </p>
          <h1 className="mt-2 font-display text-4xl italic text-bone sm:text-5xl">
            Privacy overview
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-stone-soft">
            This page summarizes information the current storefront uses to provide accounts and
            manage order requests.
          </p>
        </header>
        <section aria-label="Information used by the storefront" className="mt-7 space-y-3">
          {sections.map(({ icon: Icon, title, body }) => (
            <article
              key={title}
              className="rounded-xl border border-border/40 bg-aquarium-2/40 p-5 sm:p-6"
            >
              <div className="flex gap-3">
                <Icon className="mt-0.5 size-5 shrink-0 text-leaf" aria-hidden="true" />
                <div>
                  <h2 className="font-semibold text-bone">{title}</h2>
                  <p className="mt-2 text-sm leading-6 text-stone-soft">{body}</p>
                </div>
              </div>
            </article>
          ))}
        </section>
        <aside className="mt-7 rounded-xl border border-amber-300/25 bg-amber-300/5 p-5 text-sm leading-6 text-stone-soft">
          <h2 className="font-semibold text-bone">Details still to publish</h2>
          <p className="mt-2">
            The storefront does not currently state data retention periods, a privacy contact, or a
            self-service account and data deletion process. Those details need to be set by JalPearl
            before the site is presented as a complete privacy policy.
          </p>
        </aside>
      </div>
    </main>
  );
}
