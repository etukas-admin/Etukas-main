export interface AboutStoryPillar {
  id: "challenge" | "opportunity" | "vision";
  eyebrow: string;
  title: string;
  description: string;
}

export interface AboutAudienceGroup {
  id: "homeowners" | "contractors" | "professionals" | "businesses" | "suppliers";
  label: string;
  detail: string;
}

export interface AboutProductCategory {
  id: string;
  title: string;
  items: readonly string[];
  image: string;
  href: string;
}

export interface AboutWhyChooseItem {
  id: "convenience" | "choices" | "local" | "journey" | "growth";
  title: string;
  description: string;
}

export interface AboutWorkStep {
  step: string;
  title: string;
  description: string;
}

export interface AboutSupplierType {
  id: "dealers" | "distributors" | "manufacturers" | "local";
  title: string;
  description: string;
}

export const ABOUT_SEO = {
  title: "About Etukas | Building Materials Marketplace & Local Suppliers",
  description:
    "Learn about Etukas, a digital building materials marketplace helping homeowners, contractors, and builders discover cement, sand, bricks and blocks, steel, tiles, and paints from independent suppliers in Andhra Pradesh, with a vision to expand across India.",
  canonicalPath: "/about",
  keywords:
    "building materials marketplace, construction materials online, buy building materials, cement suppliers, sand suppliers, bricks and blocks, construction material suppliers in India, building materials suppliers near me"
} as const;

export const ABOUT_STRUCTURED_DATA: Record<string, unknown> = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": "https://www.etukas.com/#organization",
      name: "Etukas",
      url: "https://www.etukas.com/",
      logo: "https://www.etukas.com/etukas-logo.png",
      description:
        "Etukas is a digital building materials marketplace connecting customers with independent construction material suppliers in Andhra Pradesh, with a long-term vision to expand across India.",
      areaServed: {
        "@type": "AdministrativeArea",
        name: "Andhra Pradesh, India"
      },
      sameAs: [
        "https://www.youtube.com/@Etukas",
        "https://www.instagram.com/etukas_com/",
        "https://www.facebook.com/etukasgroup/",
        "https://x.com/etukas_com",
        "https://www.linkedin.com/in/etukas-b64022210/",
        "https://in.pinterest.com/etukascom/"
      ]
    },
    {
      "@type": "AboutPage",
      "@id": "https://www.etukas.com/about#webpage",
      url: "https://www.etukas.com/about",
      name: ABOUT_SEO.title,
      description: ABOUT_SEO.description,
      isPartOf: {
        "@id": "https://www.etukas.com/#organization"
      }
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "Home",
          item: "https://www.etukas.com/"
        },
        {
          "@type": "ListItem",
          position: 2,
          name: "About Us",
          item: "https://www.etukas.com/about"
        }
      ]
    }
  ]
};

export const ABOUT_TRANSPARENCY_NOTE =
  "Materials listed on Etukas are supplied by independent suppliers. Product availability, brands, quantities, prices, and delivery options may vary depending on the supplier and service location.";

export const ABOUT_STORY_PILLARS: readonly AboutStoryPillar[] = [
  {
    id: "challenge",
    eyebrow: "The Challenge",
    title: "Fragmented calls & manual coordination",
    description:
      "Customers spend valuable time contacting multiple suppliers to check stock, compare prices, and arrange deliveries, while local dealers have limited digital reach."
  },
  {
    id: "opportunity",
    eyebrow: "The Opportunity",
    title: "Organized digital connection",
    description:
      "We started Etukas to bring people who need construction materials together with suppliers who provide them on one accessible platform."
  },
  {
    id: "vision",
    eyebrow: "Regional Roots, National Vision",
    title: "Starting in Tuni, Andhra Pradesh, growing for India",
    description:
      "Etukas currently operates with a growing supplier network in Kakinada, Andhra Pradesh, working toward making construction material sourcing easier across India."
  }
];

export const ABOUT_AUDIENCE_GROUPS: readonly AboutAudienceGroup[] = [
  {
    id: "homeowners",
    label: "Individual homeowners",
    detail: "Discover materials for new homes, extensions, and repairs without starting from scratch."
  },
  {
    id: "contractors",
    label: "Contractors and builders",
    detail: "Explore available supplies and supplier options based on project needs and site location."
  },
  {
    id: "professionals",
    label: "Construction professionals",
    detail: "Review material categories across structural, masonry, and finishing stages in one place."
  },
  {
    id: "businesses",
    label: "Small and medium-sized businesses",
    detail: "Simplify routine construction and renovation procurement through a single digital storefront."
  },
  {
    id: "suppliers",
    label: "Building material suppliers and dealers",
    detail: "Reach customers online, showcase available products, and grow local business visibility."
  }
];

export const ABOUT_PRODUCT_CATEGORIES: readonly AboutProductCategory[] = [
  {
    id: "bricks-blocks",
    title: "Bricks & Blocks",
    items: ["Red bricks", "Concrete blocks", "Other building blocks"],
    image: "/images/pngimages/bricks-blocks.webp",
    href: "/products/bricks-blocks"
  },
  {
    id: "cement",
    title: "Cement",
    items: ["Different cement brands and varieties"],
    image: "/images/pngimages/cement.webp",
    href: "/products/cement"
  },
  {
    id: "sand-aggregates",
    title: "Sand & Aggregates",
    items: ["Construction sand", "Crushed stone", "Other construction aggregates"],
    image: "/images/pngimages/sand.webp",
    href: "/products?category=sand-aggregates"
  },
  {
    id: "steel-iron",
    title: "Steel & Iron",
    items: ["TMT bars", "Iron and steel products"],
    image: "/images/pngimages/steel-iron-bars.webp",
    href: "/categories/tmt-steel"
  },
  {
    id: "tiles-flooring",
    title: "Tiles & Flooring",
    items: ["Different types of tiles and flooring materials"],
    image: "/images/pngimages/tiles-flooring.webp",
    href: "/products?category=tiles-flooring"
  },
  {
    id: "paints-finishes",
    title: "Paints & Finishes",
    items: ["Interior and exterior paints", "Construction finishing materials"],
    image: "/images/pngimages/paints.webp",
    href: "/products?category=paints"
  },
  {
    id: "cement-products",
    title: "Cement Products & Other Materials",
    items: ["Cement statues", "Cement articles", "Other construction-related products"],
    image: "/images/pngimages/cement-articles.webp",
    href: "/products?category=cement-poles"
  }
];

export const ABOUT_WHY_CHOOSE: readonly AboutWhyChooseItem[] = [
  {
    id: "convenience",
    title: "Convenience",
    description:
      "Explore construction materials and connect with suppliers without having to start your search from scratch every time."
  },
  {
    id: "choices",
    title: "More Supplier Choices",
    description:
      "Discover material suppliers through one platform and explore available options based on your requirements and location."
  },
  {
    id: "local",
    title: "Local Supplier Connectivity",
    description:
      "We aim to help customers connect with suppliers in their nearby areas, making local material sourcing more accessible."
  },
  {
    id: "journey",
    title: "Support for Every Construction Journey",
    description:
      "Whether you need materials for a small home renovation or a larger construction project, Etukas aims to make sourcing easier."
  },
  {
    id: "growth",
    title: "Business Growth for Suppliers",
    description:
      "We provide local material suppliers with an additional digital channel to showcase their products, reach potential customers, and grow their businesses."
  }
];

export const ABOUT_HOW_IT_WORKS: readonly AboutWorkStep[] = [
  {
    step: "01",
    title: "Explore Materials",
    description: "Browse the available building materials and find the products you need."
  },
  {
    step: "02",
    title: "Share Your Requirement",
    description: "Select the required material, quantity, and delivery location."
  },
  {
    step: "03",
    title: "Connect with a Supplier",
    description: "Discover or get connected with a suitable supplier for your requirement."
  },
  {
    step: "04",
    title: "Coordinate Your Order",
    description:
      "Confirm the price, availability, delivery details, and other order terms with the supplier."
  },
  {
    step: "05",
    title: "Get Your Materials Delivered",
    description:
      "The supplier coordinates the delivery to your construction site according to the confirmed order."
  }
];

export const ABOUT_SUPPLIER_TYPES: readonly AboutSupplierType[] = [
  {
    id: "dealers",
    title: "Building Material Dealers",
    description:
      "List your daily inventory across bricks, cement, steel, sand, and finishing hardware for local site buyers."
  },
  {
    id: "distributors",
    title: "Distributors",
    description:
      "Extend digital visibility for wholesale brands and regional stockyards without changing how you run your yard."
  },
  {
    id: "manufacturers",
    title: "Manufacturers",
    description:
      "Present kilns, precast articles, concrete blocks, and bulk building lines directly to nearby project teams."
  },
  {
    id: "local",
    title: "Local Suppliers",
    description:
      "Connect with homeowners, masons, and contractors searching for construction material suppliers in their service area."
  }
];

export const ABOUT_COMMITMENT_ITEMS: readonly string[] = [
  "A convenient material discovery experience",
  "Better connections between customers and suppliers",
  "Continuous platform improvements",
  "Responsive customer support",
  "Greater accessibility to local material suppliers"
];
