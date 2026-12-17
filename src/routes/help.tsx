import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  CircleHelp,
  ClipboardList,
  CreditCard,
  PackageCheck,
  Truck,
} from "lucide-react";
import { Navbar } from "../components/Navbar";

export const Route = createFileRoute("/help")({
  head: () => ({
    meta: [
      { title: "JalPearl — Order information" },
      {
        name: "description",
        content: "How JalPearl order requests, review, payment, and delivery details work.",
      },
    ],
  }),
  component: HelpPage,
});

const topics = [
  {
    icon: ClipboardList,
    title: "How does an order work?",
    body: "Checkout submits an order request. The JalPearl team reviews the items and availability, then accepts or declines the request. You can check the latest status from My Orders after signing in.",
  },
  {
    icon: CreditCard,
    title: "When do I pay?",
    body: "The website does not collect payment. If the team accepts your request, they will contact you to arrange payment manually.",
  },
  {
    icon: PackageCheck,
    title: "When is stock confirmed?",
    body: "Availability is checked when the team reviews your request. Items are reserved while a request is pending review; declined requests release the reserved stock.",
  },
  {
    icon: Truck,
    title: "Where and when do you deliver?",
    body: "Delivery area, timing, and any delivery charges are confirmed by the team for each accepted request. The storefront does not currently publish a delivery area or standard delivery estimate, so confirm these details before proceeding.",
  },
  {
    icon: CircleHelp,
    title: "What if I need to change or cancel a request?",
    body: "A public cancellation, returns, and live-arrival policy is not currently published. Check My Orders for status; contact details for changes to a pending request still need to be configured by the store.",
  },
];

function HelpPage() {
  return (
    <main className="min-h-screen bg-aquarium pb-20 pt-28 text-foreground">
      <Navbar />
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-10">
        <Link
          to="/products"
          className="inline-flex min-h-10 items-center gap-2 text-sm text-stone-soft transition hover:text-leaf focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf"
        >
          <ArrowLeft className="size-4" aria-hidden="true" /> Back to the collection
        </Link>
        <header className="mt-7 border-b border-border/40 pb-7">
          <p className="text-[10px] font-semibold uppercase tracking-[0.3em] text-leaf">
            Customer information
          </p>
          <h1 className="mt-2 font-display text-4xl italic text-bone sm:text-5xl">Order help</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-stone-soft">
            A clear guide to order review, manual payment, availability, and delivery details.
          </p>
        </header>
        <section aria-label="Order help topics" className="mt-7 space-y-3">
          {topics.map(({ icon: Icon, title, body }) => (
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
        <div className="mt-7 flex flex-col gap-3 rounded-xl border border-leaf/20 bg-leaf/5 p-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-stone-soft">Already submitted an order request?</p>
          <Link
            to="/orders"
            className="inline-flex min-h-11 items-center justify-center rounded-md bg-leaf px-5 font-semibold text-aquarium transition hover:bg-leaf/90"
          >
            View my orders
          </Link>
        </div>
        <p className="mt-5 text-xs leading-5 text-stone-soft">
          A public support email or contact form is not configured on this site yet. For accepted or
          declined requests, you can reply to the JalPearl status email; pending requests can be
          monitored here.
        </p>
      </div>
    </main>
  );
}
