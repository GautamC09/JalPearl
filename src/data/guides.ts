import storyHeritage from "@/assets/story-heritage.jpg";
import storyHabitat from "@/assets/story-habitat.jpg";
import shrimpFireRed from "@/assets/shrimp-fire-red.jpg";

export interface GuideSection {
  type: "paragraph" | "heading" | "quote" | "list";
  text?: string;
  items?: string[];
}

export interface Guide {
  id: string;
  title: string;
  excerpt: string;
  date: string;
  category: string;
  image: string;
  content: GuideSection[];
}

export const guidesData: Guide[] = [
  {
    id: "1",
    title: "The Complete Guide to Neocaridina Water Parameters",
    excerpt: "Understanding GH, KH, and pH to create the perfect breeding grounds for your shrimp.",
    date: "Mar 12, 2026",
    category: "Water Science",
    image: storyHeritage,
    content: [
      {
        type: "paragraph",
        text: "Maintaining optimal water parameters is the cornerstone of successful Neocaridina keeping. Unlike fish, which can tolerate a wider swing in chemistry, shrimp are highly sensitive to osmotic changes. The big three you need to understand are General Hardness (GH), Carbonate Hardness (KH), and pH."
      },
      {
        type: "heading",
        text: "General Hardness (GH)"
      },
      {
        type: "paragraph",
        text: "GH measures the concentration of calcium and magnesium in your water. These minerals are essential for shrimp to build strong carapaces (shells) and molt successfully. For Neocaridina, a GH between 6 and 8 dGH is ideal. If the GH is too low, shrimp will struggle to molt, leading to 'white ring of death'. If it's too high, the shell becomes too hard to shed."
      },
      {
        type: "heading",
        text: "Carbonate Hardness (KH) & pH"
      },
      {
        type: "paragraph",
        text: "KH acts as a buffer for your pH, preventing dangerous, rapid fluctuations. A KH between 2 and 5 dKH will typically keep your pH stable around 6.8 to 7.5, which is perfectly suited for Neocaridina. Fluctuations are far more dangerous than slightly suboptimal but consistent parameters."
      },
      {
        type: "quote",
        text: "Stability is more important than chasing the 'perfect' number. A stable pH of 7.6 is far better than a pH that swings wildly between 6.8 and 7.2."
      },
      {
        type: "heading",
        text: "Key Takeaways"
      },
      {
        type: "list",
        items: [
          "Always use a reliable liquid test kit, not test strips.",
          "If using RO water, remineralize it specifically for Neocaridina to hit the precise GH/KH targets.",
          "Perform small, regular water changes (10-15%) rather than large ones to minimize parameter shock."
        ]
      }
    ]
  },
  {
    id: "2",
    title: "Mastering Humic Acids with Botanicals",
    excerpt: "How Indian Almond Leaves and Alder Cones mimic natural biotopes and prevent infections.",
    date: "Apr 05, 2026",
    category: "Botanicals",
    image: storyHabitat,
    content: [
      {
        type: "paragraph",
        text: "In the wild, shrimp often inhabit leaf-littered streams. The decomposition of these leaves releases a cocktail of tannins and humic acids into the water. Adding botanicals to your home aquarium isn't just an aesthetic choice—it's a massive health booster for your colony."
      },
      {
        type: "heading",
        text: "The Power of Tannins"
      },
      {
        type: "paragraph",
        text: "Botanicals like Catappa (Indian Almond) leaves and Alder cones bring these humic acids into your aquarium. These compounds naturally lower pH slightly and, more importantly, possess mild antibacterial and antifungal properties. This naturally shields your shrimp from common bacterial infections."
      },
      {
        type: "heading",
        text: "A Natural Food Source"
      },
      {
        type: "paragraph",
        text: "As botanicals break down, they foster the explosive growth of infusoria and biofilm. This microscopic life is the primary, most nutrient-dense food source for newborn shrimplets, significantly increasing their survival rate during the first few vulnerable weeks."
      },
      {
        type: "list",
        items: [
          "Always boil new botanicals for 5-10 minutes to sterilize them and help them sink faster.",
          "Don't remove breaking-down leaves; let the shrimp consume them entirely.",
          "Add botanicals gradually to prevent sudden drops in pH."
        ]
      }
    ]
  },
  {
    id: "3",
    title: "Acclimation Secrets from the Breeding Room",
    excerpt: "Why the drip-acclimation method is crucial, and the exact steps we use before shipping.",
    date: "May 22, 2026",
    category: "Care Guide",
    image: shrimpFireRed,
    content: [
      {
        type: "paragraph",
        text: "Shrimp are incredibly sensitive to sudden changes in osmotic pressure and temperature. When receiving new shrimp, rushing the introduction is the number one cause of early mortality. The drip-acclimation method solves this by introducing your tank's water to their bag water at an incredibly slow rate."
      },
      {
        type: "heading",
        text: "The Drip Method"
      },
      {
        type: "paragraph",
        text: "Empty your new arrivals and their shipping water into a clean container. Set up a siphon from your main tank using airline tubing, tying a loose knot in the line to restrict the flow. You are aiming for a rate of 1 to 2 drops per second."
      },
      {
        type: "quote",
        text: "Patience is a virtue in aquascaping, and nowhere is it more critical than in acclimation."
      },
      {
        type: "paragraph",
        text: "Wait until the water volume in the container has at least tripled (this usually takes 1.5 to 2.5 hours). Only then should you gently net the shrimp and introduce them to their new home."
      },
      {
        type: "list",
        items: [
          "Never pour the shipping water directly into your display tank to avoid introducing foreign pathogens or ammonia.",
          "Keep the room lights dim during acclimation to reduce stress on the shrimp.",
          "Avoid feeding on the first day to let them adjust to their new environment peacefully."
        ]
      }
    ]
  }
];
