import { ETUKAS_LEGAL_CONFIG, type PolicyDocument } from "./policyConfig";

const D = ETUKAS_LEGAL_CONFIG.domain;
const SUPPORT = ETUKAS_LEGAL_CONFIG.supportEmail;
const PARTNER = ETUKAS_LEGAL_CONFIG.partnerEmail;
const GRIEVANCE = ETUKAS_LEGAL_CONFIG.grievanceEmail;

export const CORE_POLICIES: PolicyDocument[] = [
  {
    slug: "guidelines",
    navLabel: "Guidelines & Policies",
    title: "Guidelines & Policies",
    group: "core",
    summary:
      "An overview of the legal terms, privacy standards, partner obligations, and material-specific guidelines that govern the Etukas marketplace.",
    sections: [
      {
        id: "overview",
        roman: "I",
        heading: "How the Etukas marketplace works",
        blocks: [
          {
            type: "p",
            text: `Etukas (${D}) is a digital construction materials and technical services marketplace serving ${ETUKAS_LEGAL_CONFIG.operatingRegion}. We connect homeowners, contractors, civil engineers, and builders directly with verified local dealers, brick kilns, sand transporters, crusher depots, manufacturers, and certified technicians.`
          },
          {
            type: "bold",
            text: "Etukas acts as a technology intermediary and facilitator. Unless explicitly stated otherwise, building materials and site services are supplied, invoiced, and fulfilled directly by independent partner businesses and technicians."
          },
          {
            type: "p",
            text: "These Guidelines and Policies explain how pricing, local delivery, live vehicle tracking, cancellations, warranties, privacy, and fair ranking operate on our website, mobile web app, and Android/PWA applications."
          }
        ]
      },
      {
        id: "core-standards",
        roman: "II",
        heading: "Community and marketplace standards",
        blocks: [
          {
            type: "p",
            text: "Every customer, contractor, seller, driver, and technician using Etukas is expected to follow clear standards of honesty, safety, and mutual respect:"
          },
          {
            type: "bullets",
            items: [
              "Provide accurate delivery site addresses, phone numbers, road-width details, and material specifications before placing an order.",
              "Honor confirmed orders and appointments; notify the assigned partner or support desk promptly if site conditions change.",
              "Verify brand seals, manufacturing batch dates, bag counts, weighbridge slips, and box/shade lots at the time of unloading.",
              "Refrain from abusive behavior, fraudulent bookings, spam reviews, or circumventing statutory permits (including state sand permits and GST invoicing)."
            ]
          }
        ]
      },
      {
        id: "material-specific-policies",
        roman: "III",
        heading: "Material & service-specific policies",
        blocks: [
          {
            type: "p",
            text: "Construction materials vary significantly in weight, regulation, breakage tolerance, and returnability. In addition to our Terms of Service, each major category has a dedicated policy accessible from the Categories & Services menu:"
          },
          {
            type: "bullets",
            items: [
              "Bulk & Raw Materials: Sand & River Sand, Cement, TMT Steel & Iron, Bricks & AAC Blocks, and Crushed Stone & Aggregates.",
              "Finishing & Systems: Tiles & Marbles, Paints/Putty/Waterproofing (including custom-tinting non-return rules), Plumbing & Electricals, and Cement Articles & Hardware.",
              "Services & Platform Rules: Technicians & Professionals, Ranking/Featured Ads & Offers, and Customer Reviews & Feedback."
            ]
          },
          {
            type: "callout",
            tone: "info",
            title: "Priority of specific terms",
            text: "If a category-specific policy (for example, non-returnable custom-tinted paints or state-regulated river sand transport) sets a stricter rule than the general Terms of Service, the category-specific rule applies to that order."
          }
        ]
      },
      {
        id: "policy-updates",
        roman: "IV",
        heading: "Updates and product warranty overview",
        blocks: [
          {
            type: "p",
            text: "Branded goods such as Cement, TMT Steel, Tiles, Paints, Wires, Pipes, Switchgear, Fans, and Sanitaryware carry warranties strictly as offered by their respective manufacturers. Etukas helps connect you with the supplying dealer and original invoice to assist with manufacturer warranty claims where applicable."
          },
          {
            type: "p",
            text: `We may update these policies from time to time to reflect new categories, payment methods, statutory requirements, or platform features. Changes take effect once published on ${D} with an updated revision date. Questions may be sent to ${SUPPORT}.`
          }
        ]
      }
    ]
  },
  {
    slug: "privacy",
    navLabel: "Privacy Policy",
    title: "Privacy Policy",
    group: "core",
    summary:
      "How Etukas collects, uses, protects, and shares personal and usage information in alignment with India's Digital Personal Data Protection Act, 2023 (DPDP Act) and IT Rules.",
    sections: [
      {
        id: "scope-and-consent",
        roman: "I",
        heading: "Scope and consent",
        blocks: [
          {
            type: "p",
            text: `This Privacy Policy describes how Etukas (${D}) collects, stores, uses, and protects your personal information when you browse, register, place material orders, request quote slips, book technicians, or use our Partner Hub.`
          },
          {
            type: "bold",
            text: "By accessing or using Etukas, you consent to the collection and processing of information strictly as described in this Privacy Policy and in alignment with India's Digital Personal Data Protection Act, 2023 (DPDP Act) and the Information Technology (Reasonable Security Practices and Procedures and Sensitive Personal Data or Information) Rules, 2011."
          }
        ]
      },
      {
        id: "information-collected",
        roman: "II",
        heading: "Information we collect",
        blocks: [
          {
            type: "p",
            text: "We collect only the information needed to match you with nearby construction suppliers, fulfill deliveries, ensure security, and improve our marketplace:"
          },
          {
            type: "bullets",
            items: [
              "Account & Signup Details: Full name, mobile number, email address, account role (customer, partner, technician), and cryptographically hashed passwords (we never store plain-text passwords).",
              "Location & Delivery Site Data: Saved delivery addresses, pin codes, landmarks, and optional GPS coordinates used to verify seller delivery radius, estimate landed delivery charges, and route trucks accurately.",
              "Order, Service & Business Details: Cart and order history, optional GSTIN and legal business name for B2B invoices, technician booking descriptions, quote requests, and uploaded images (such as handwritten plumber, electrician, or painter material slips).",
              "Reviews & Feedback: Product/seller ratings, written reviews, technician completion feedback, and suggestions submitted through the Give Feedback screen.",
              "First-Party Visit & Session Analytics: Pages viewed, session duration, device type, browser/app version, and approximate city/region derived from network metadata to measure traffic, fix bugs, and generate strictly aggregated marketplace insights."
            ]
          }
        ]
      },
      {
        id: "how-we-use-data",
        roman: "III",
        heading: "How we use your information",
        blocks: [
          {
            type: "bullets",
            items: [
              "To display in-stock building materials and verified technicians serviceable at your construction site.",
              "To process orders, coordinate truck loading and unloading, enable live vehicle tracking links, and send order/appointment updates.",
              "To generate customer quotes when you upload handwritten material lists or request custom paint shade confirmations.",
              "To prevent fraud, fake reviews, spam signups, and unauthorized access across Customer and Partner accounts.",
              "To improve marketplace performance and produce aggregated, non-identifiable category insights (for example, anonymized regional visits and demand trends for building-material brands such as cement, steel, tiles, and electricals)."
            ]
          },
          {
            type: "callout",
            tone: "info",
            title: "We do not sell your personal data",
            text: "Etukas never sells, rents, or trades your personal mobile number, email address, or exact construction site address to third-party advertisers or data brokers."
          }
        ]
      },
      {
        id: "sharing-and-masking",
        roman: "IV",
        heading: "Data sharing & phone masking",
        blocks: [
          {
            type: "p",
            text: "Your contact and site details are shared strictly on a need-to-know basis for order or service fulfillment:"
          },
          {
            type: "bullets",
            items: [
              "Assigned Local Partners & Drivers: Receive the buyer's name, site address/pin, contact number, and order items required to load, dispatch, and deliver your order.",
              "Booked Technicians: Receive job details and site contact information only after a booking request is assigned.",
              "Guest Privacy Protection: Technician and customer phone numbers are masked from unauthenticated visitors browsing public listings.",
              "Service Providers & Legal Requests: Secure cloud hosting, database, email/notification providers, or law-enforcement/regulatory authorities where legally mandated."
            ]
          }
        ]
      },
      {
        id: "cookies-storage-security",
        roman: "V",
        heading: "Cookies, local storage & security",
        blocks: [
          {
            type: "p",
            text: "Etukas uses essential browser cookies and local storage to maintain signed-in sessions, CSRF security tokens, selected delivery locations, language preferences, recently viewed products, and checkout drafts. You can clear browser storage at any time, though doing so may sign you out or reset local preferences."
          },
          {
            type: "p",
            text: "All traffic is encrypted in transit over HTTPS/TLS. Passwords are stored using secure one-way hashing, live tracking links rely on scoped access tokens that expire after terminal order delivery, and role-based access controls strictly separate Customer, Partner, and Admin views."
          }
        ]
      },
      {
        id: "retention-and-rights",
        roman: "VI",
        heading: "Data retention and your rights",
        blocks: [
          {
            type: "p",
            text: "We retain account, order, and invoice-related records for as long as your account remains active or as required for tax, accounting, dispute-resolution, and statutory compliance under Indian law. Aggregated analytics contain no personally identifiable information."
          },
          {
            type: "bullets",
            items: [
              "Access & Correction: Update your name, mobile number, and saved addresses anytime from My Account.",
              "Clear History: Clear locally saved Recently Viewed history directly inside My Account.",
              "Withdrawal of Consent & Deletion: Request account deactivation or personal data deletion by contacting our support or Grievance Officer (subject to pending orders and legally required retention)."
            ]
          }
        ]
      },
      {
        id: "privacy-grievance",
        roman: "VII",
        heading: "Privacy contact & Grievance Officer",
        blocks: [
          {
            type: "p",
            text: `For privacy requests, data corrections, deletion requests, or concerns regarding how your information is handled, please contact the ${ETUKAS_LEGAL_CONFIG.grievanceOfficerTitle} at ${GRIEVANCE} or our general desk at ${SUPPORT}. We acknowledge complaints within 48 hours and aim to resolve them within 15–30 days in line with applicable Indian law.`
          }
        ]
      }
    ]
  },
  {
    slug: "terms",
    navLabel: "Terms of Service",
    title: "Terms of Service",
    group: "core",
    summary:
      "The core legal agreement governing your access to and use of Etukas websites, mobile applications, marketplace ordering, and partner business tools.",
    sections: [
      {
        id: "acceptance-of-terms",
        roman: "I",
        heading: "Acceptance of terms",
        blocks: [
          {
            type: "p",
            text: `Thank you for using Etukas. These Terms of Service (the "Terms") are intended to make you aware of your legal rights and responsibilities with respect to your access to and use of the Etukas website at ${D} (the "Site") and any related mobile, Progressive Web App (PWA), or software applications (the "Etukas Platform"), including the Partner Hub, Technician listings, and order tracking tools (collectively, the "Services").`
          },
          {
            type: "bold",
            text: "These Terms are effective for all existing and future Etukas customers, contractors, builders, and visitors, including business users accessing the Partner Dashboard to manage claimed depots, stores, kilns, products, or technician profiles."
          },
          {
            type: "p",
            text: "Please read these Terms carefully. By accessing, browsing, registering on, or placing an order through the Etukas Platform, you agree to be bound by these Terms and our Privacy Policy. If you do not agree, please discontinue use of the Services."
          }
        ]
      },
      {
        id: "eligibility-and-role",
        roman: "II",
        heading: "Eligibility & marketplace intermediary role",
        blocks: [
          {
            type: "p",
            text: "You must be at least 18 years old and legally capable of entering into binding contracts under Indian law to register an account, place material orders, or onboard as a Partner or Technician."
          },
          {
            type: "p",
            text: "Etukas operates as a neutral digital intermediary under the Information Technology Act, 2000 and Consumer Protection (E-Commerce) Rules, 2020. We facilitate discovery, transparent landed-price comparison, order routing, quote-slip exchange, and delivery tracking between buyers and independent local suppliers or technicians."
          },
          {
            type: "bullets",
            items: [
              "Independent Sellers: Materials listed on Etukas are owned, stocked, priced, billed, and dispatched by independent verified local partners unless explicitly sold directly by Etukas.",
              "Independent Technicians: Electricians, plumbers, masons, painters, carpenters, and civil engineers are independent service professionals responsible for workmanship, on-site safety, and final scope confirmation.",
              "Category-Specific Terms: Every order is also governed by the applicable category policy (e.g., Sand, Cement, TMT Steel, Bricks, Tiles, Paints, Plumbing & Electricals)."
            ]
          }
        ]
      },
      {
        id: "pricing-rates-taxes",
        roman: "III",
        heading: "Pricing, market rates & GST invoicing",
        blocks: [
          {
            type: "p",
            text: "Construction material prices—especially Cement, TMT Steel, Sand, and Crushed Stone—fluctuate daily based on mill rates, fuel costs, quarry availability, and regional demand. Rates displayed on Etukas are set directly by the respective local partner and confirmed when your order is placed."
          },
          {
            type: "bullets",
            items: [
              "Prices are shown in Indian Rupees (INR) and indicate applicable taxes, partner discounts, bulk slabs, and estimated delivery/handling charges prior to order confirmation.",
              "B2B buyers may enter an optional valid 15-character GSTIN during checkout so the fulfilling partner can issue a GST tax invoice where applicable.",
              "In the rare event of an obvious pricing error or sudden mill-rate suspension prior to partner confirmation, the partner or Etukas may cancel the order and notify you immediately with updated rates."
            ]
          }
        ]
      },
      {
        id: "user-conduct",
        roman: "IV",
        heading: "User conduct & prohibited activities",
        blocks: [
          {
            type: "p",
            text: "You agree not to misuse the Etukas Platform. Prohibited actions include:"
          },
          {
            type: "bullets",
            items: [
              "Placing fake, prank, or intentionally unaccepted Cash on Delivery (COD) orders or spam technician requests.",
              "Uploading false business licences, forged GSTIN certificates, deceptive product images, or non-buyer fake reviews.",
              "Scraping, reverse-engineering, overloading, or attempting to bypass authentication, CSRF protections, or tracking tokens.",
              "Using Etukas to procure, transport, or advertise illegal or unlicensed mining materials in violation of state or central laws."
            ]
          }
        ]
      },
      {
        id: "intellectual-property",
        roman: "V",
        heading: "Intellectual property & brand assets",
        blocks: [
          {
            type: "p",
            text: "The Etukas name, logo, software code, design system, ranking logic, icons, and platform layout are the proprietary intellectual property of Etukas. Third-party construction brand names, logos, and product trademarks (such as cement, steel, tile, paint, pipe, wire, and switch brands) belong to their respective owners and are used solely to identify genuine products."
          }
        ]
      },
      {
        id: "liability-force-majeure",
        roman: "VI",
        heading: "Limitation of liability & force majeure",
        blocks: [
          {
            type: "p",
            text: "To the fullest extent permitted by applicable law, Etukas is not liable for indirect, incidental, or consequential losses arising from project delays, labor idle time, weather disruptions, road closures, quarry/mill shutdowns, natural shade or grain variations in marble/clay/wood, or improper on-site storage and installation after delivery."
          },
          {
            type: "p",
            text: "Where a dispute arises regarding shortages, wrong grade, or transit damage, Etukas will actively mediate between the buyer and fulfilling partner under our Order, Cancellation & Refund Policy."
          }
        ]
      },
      {
        id: "governing-law",
        roman: "VII",
        heading: "Governing law & dispute resolution",
        blocks: [
          {
            type: "p",
            text: `These Terms are governed by the ${ETUKAS_LEGAL_CONFIG.governingLaw}. Any dispute that cannot be resolved amicably through our Customer Support and Grievance Officer shall be referred to the competent courts within that jurisdiction.`
          }
        ]
      }
    ]
  },
  {
    slug: "orders-cancellation",
    navLabel: "Orders, Cancellation & Refunds",
    title: "Order, Cancellation & Refund Policy",
    group: "core",
    summary:
      "Clear rules for placing orders, fees, Cash on Delivery payments, cancellation windows before vehicle loading, shortages, damages, and refunds.",
    sections: [
      {
        id: "placing-orders",
        roman: "I",
        heading: "Placing material orders & MOQ",
        blocks: [
          {
            type: "p",
            text: "Orders are routed directly to the selected local partner within your serviceable delivery radius. Bulk construction products such as Red Clay Bricks, AAC Blocks, Cement, Sand, and Crushed Stone may carry a partner-defined Minimum Order Quantity (MOQ) and bulk slab discounts."
          },
          {
            type: "p",
            text: "An order moves through clear status stages: PLACED → CONFIRMED → PREPARING / LOADING → OUT FOR DELIVERY (DISPATCHED) → DELIVERED (or CANCELLED). Always keep your site contact phone reachable for dispatch confirmation."
          }
        ]
      },
      {
        id: "fees-and-delivery-threshold",
        roman: "II",
        heading: "Pricing, handling & delivery fees",
        blocks: [
          {
            type: "bullets",
            items: [
              "Partner Discounts: Shown dynamically based on the exact active discount configured by the selected partner for that SKU or brand.",
              "Protect Promise & Handling Fee: A flat ₹49 Protect Promise & Handling Fee applies once per checkout to cover order verification, live tracking infrastructure, and dispute assistance.",
              "Standard Delivery Charge: Standard delivery is FREE on eligible material orders above ₹5,000, and ₹250 on orders at or below ₹5,000—except for bulk distance-based categories (such as Bricks, Blocks, Sand, or Aggregates) where delivery is calculated per unit/km or per tractor/tipper load.",
              "Upper-Floor Unloading: Standard pricing assumes road-front ground-floor unloading where the vehicle can safely park. Manual carrying to upper floors or long internal lanes may carry an extra unloading charge disclosed by the partner."
            ]
          }
        ]
      },
      {
        id: "payment-modes",
        roman: "III",
        heading: "Payment modes",
        blocks: [
          {
            type: "p",
            text: "Cash on Delivery (COD) is currently active on Etukas—customers may inspect materials upon arrival and pay cash or directly via UPI at the delivery site to the authorized partner/driver. Integrated online payment options (UPI, Cards, Net Banking, and EMI) are planned for upcoming releases and will be clearly labeled once enabled."
          },
          {
            type: "bold",
            text: "Always obtain a printed bill, digital order receipt, or signed delivery challan when settling payment at the site."
          }
        ]
      },
      {
        id: "cancellation-window",
        roman: "IV",
        heading: "Cancellation policy",
        blocks: [
          {
            type: "p",
            text: "Because construction materials involve heavy vehicle scheduling, crane/labor loading, and custom preparation, cancellations follow a strict loading cutoff:"
          },
          {
            type: "bullets",
            items: [
              "Free Cancellation (Before Loading): You may cancel an order free of charge while its status is PLACED or CONFIRMED and before vehicle loading begins.",
              "Locked After Loading / Dispatch: Once the partner starts loading the truck/tractor, cuts/bends steel to order, mixes custom paint shades, or dispatches the driver, cancellation is locked. Refusing a dispatched load without valid quality cause may result in return transport/unloading charges and account restrictions.",
              "Partner Cancellations: If a partner cannot fulfill due to sudden stock-out or vehicle breakdown, Etukas notifies you immediately so you can re-order from another nearby dealer."
            ]
          }
        ]
      },
      {
        id: "damages-returns-refunds",
        roman: "V",
        heading: "Shortages, damages & refund resolution",
        blocks: [
          {
            type: "p",
            text: "Please inspect all delivered goods at the time of unloading before signing the challan. To report a shortage, wrong grade/brand, or excessive transit damage:"
          },
          {
            type: "bullets",
            items: [
              "Report the issue within 24 hours of delivery via My Orders, Support Chat, or email to " + SUPPORT + ".",
              "Attach clear photos/videos showing the batch code, brand seal, damaged count, or weighbridge slip.",
              "Verified shortages or wrong items are resolved via quick replacement dispatch, adjusted COD balance at site, or refund within 5–7 business days (for prepaid/UPI settlements) once verified by the partner and Etukas Trust Desk."
            ]
          },
          {
            type: "callout",
            tone: "warning",
            title: "Non-returnable items",
            text: "Opened or moisture-exposed cement bags, custom-tinted paints once mixing starts, cut-to-length wires/pipes/TMT bars, installed/laid tiles, and special-order distributor items cannot be returned except for proven manufacturing defects or wrong supply."
          }
        ]
      }
    ]
  },
  {
    slug: "delivery-tracking",
    navLabel: "Delivery & Live Tracking",
    title: "Delivery, Unloading & Live Tracking Policy",
    group: "core",
    summary:
      "Rules covering serviceable distance radii, heavy vehicle site access, unloading responsibilities, and live GPS truck tracking.",
    sections: [
      {
        id: "service-radius",
        roman: "I",
        heading: "Serviceable radius & ETA estimates",
        blocks: [
          {
            type: "p",
            text: "Etukas filters products based on each partner's configured delivery radius (in kilometers) from your selected site pin. Delivery timeframes are best-effort estimates based on loading queues, traffic, weather, and material type."
          },
          {
            type: "p",
            text: "Distributor-sourced items (such as specialty sanitaryware, modular switch plates, or specific tile lots) may display a 24–48 hour lead time prior to dispatch."
          }
        ]
      },
      {
        id: "vehicle-access",
        roman: "II",
        heading: "Road-front access & heavy vehicles",
        blocks: [
          {
            type: "p",
            text: "Construction orders are frequently delivered by pickup trucks, tractors, 6-wheel tippers, or heavy flatbed lorries. Buyers are responsible for ensuring:"
          },
          {
            type: "bullets",
            items: [
              "Approach roads are wide enough and structurally safe for the delivery vehicle.",
              "There are no low-hanging electrical wires, tree branches, or municipal no-entry bans blocking safe tipping or unloading.",
              "Any society/gated-community gate pass, security clearance, or daytime unloading permission is arranged in advance."
            ]
          }
        ]
      },
      {
        id: "unloading-responsibility",
        roman: "III",
        heading: "Unloading & stacking",
        blocks: [
          {
            type: "p",
            text: "Standard site unloading covers ground-level placement within immediate reach of the parked vehicle. For tipper loads (sand and crushed stone), material is dumped at the nearest safe flat surface designated by the site contact. Carrying bags, boxes, or rods upstairs or deep inside narrow plots requires separate labor or pre-agreed unloading fees."
          }
        ]
      },
      {
        id: "live-gps-tracking",
        roman: "IV",
        heading: "Live vehicle GPS tracking",
        blocks: [
          {
            type: "p",
            text: "When a partner dispatches an order with live tracking enabled, Etukas generates a secure, token-authenticated tracking link for the driver's mobile browser. No app installation is required for the driver."
          },
          {
            type: "bullets",
            items: [
              "Customers can view real-time vehicle location updates on the live tracking map inside My Orders.",
              "GPS tracking automatically stops and tokens expire once the order reaches a terminal status (DELIVERED or CANCELLED).",
              "Tracking accuracy depends on mobile network availability and device GPS permissions along the route."
            ]
          }
        ]
      },
      {
        id: "failed-delivery",
        roman: "V",
        heading: "Site unavailability & re-dispatch",
        blocks: [
          {
            type: "p",
            text: "If the site contact is unreachable, the gate is locked, or the road cannot accommodate the vehicle upon arrival, the driver will wait for a reasonable grace window (typically 20–30 minutes). Re-dispatching a returned vehicle or waiting beyond the grace window may incur additional freight or detention charges payable directly to the partner."
          }
        ]
      }
    ]
  },
  {
    slug: "seller-partner",
    navLabel: "Seller & Partner Policy",
    title: "Seller & Partner Policy",
    group: "core",
    summary:
      "Onboarding, KYC verification, pricing accuracy, fulfillment SLAs, ranking integrity, and quality standards for Etukas material dealers, manufacturers, and service partners.",
    sections: [
      {
        id: "onboarding-verification",
        roman: "I",
        heading: "Eligibility, KYC & verification",
        blocks: [
          {
            type: "p",
            text: "Only legitimate building-material dealers, wholesalers, stockists, brick kilns, sand transporters, crusher depots, manufacturers, and certified technicians may operate on the Etukas Partner Hub. During onboarding, partners must provide accurate legal identity, business address, contact details, and applicable statutory records (such as GSTIN, Trade Licence, PAN, or Mineral Dealer Licence / MDL where required)."
          },
          {
            type: "p",
            text: "Etukas reserves the right to verify, approve, temporarily pause, or permanently revoke partner listings if documentation is expired, inaccurate, or unverifiable."
          }
        ]
      },
      {
        id: "catalog-and-freshness",
        roman: "II",
        heading: "Accurate catalog, rates & stock freshness",
        blocks: [
          {
            type: "bullets",
            items: [
              "Keep daily rates, blanket brand discounts, unit labels, delivery radii, MOQ, and stock toggles accurate and updated—especially for daily-fluctuating cement, TMT steel, sand, and aggregate pricing.",
              "Upload genuine product photos representing the actual material, grade, or packaging supplied.",
              "For Paints, declare accurately whether you operate a brand-authorized tinting machine before accepting custom-shaded orders.",
              "For Plumbing, Electricals, and Tiles, clearly indicate stocked items versus 24–48 hour distributor lead-time items."
            ]
          }
        ]
      },
      {
        id: "fulfillment-sla",
        roman: "III",
        heading: "Order acceptance & fulfillment SLAs",
        blocks: [
          {
            type: "p",
            text: "Partners are expected to accept or decline incoming orders promptly, avoid unjustified seller-initiated cancellations, load genuine material matching the ordered grade/brand/batch, and dispatch within promised ETA windows."
          },
          {
            type: "bold",
            text: "Frequent seller-initiated cancellations, late dispatches, short-weight loads, or unverified price hikes after order confirmation negatively impact organic visibility and may trigger suspension."
          }
        ]
      },
      {
        id: "ranking-and-promotions",
        roman: "IV",
        heading: "Organic ranking & paid promotion integrity",
        blocks: [
          {
            type: "p",
            text: "Etukas ranks partners fairly on real local buyer value—landed price (material + delivery), distance, order reliability, Bayesian-smoothed verified ratings, recent completed orders, and rate freshness."
          },
          {
            type: "p",
            text: "Paid promotion or subscription tiers (Basic, Pro, Pro Ultra) only provide clearly labeled Featured/Sponsored visibility slots and never alter or inflate organic trust scores. Partners must pass strict quality gates (verified status, active stock, serviceable radius, minimum rating, and low cancellation rate) to remain eligible for promoted placement."
          }
        ]
      },
      {
        id: "compliance-and-suspension",
        roman: "V",
        heading: "Legal compliance, suspension & payouts",
        blocks: [
          {
            type: "p",
            text: "Partners are solely responsible for GST collection, e-way bills, weighbridge slips, river-sand transport compliance, genuine manufacturer sourcing, and safe vehicle operation. Selling counterfeit branded materials, manipulating reviews, or harassing buyers will result in immediate account suspension and potential reporting to relevant authorities."
          },
          {
            type: "p",
            text: `For partner onboarding support, policy clarifications, or settlement queries, contact ${PARTNER}.`
          }
        ]
      }
    ]
  },
  {
    slug: "account-security",
    navLabel: "Account, Login & Security",
    title: "Account, Login, Signup & Security Policy",
    group: "core",
    summary:
      "How customer and partner authentication works, guest checkout sign-in protection, session safety, and vulnerability reporting.",
    sections: [
      {
        id: "registration-and-guest-gate",
        roman: "I",
        heading: "Account creation & guest checkout gate",
        blocks: [
          {
            type: "p",
            text: "Anyone may browse Etukas categories, compare local partner prices, and explore materials without signing in. To protect order integrity, site contact privacy, and live tracking access, placing a material order, submitting quote slips, saving addresses, writing verified reviews, or sending feedback requires a signed-in customer account."
          },
          {
            type: "p",
            text: "When a guest taps Proceed to Checkout, Etukas safely preserves their pending checkout selection and prompts sign-in or registration before returning them to checkout."
          }
        ]
      },
      {
        id: "credentials-and-devices",
        roman: "II",
        heading: "Password hygiene & device management",
        blocks: [
          {
            type: "bullets",
            items: [
              "Keep your password unique and confidential; never share login credentials or verification OTPs with anyone, including callers claiming to be support staff.",
              "You can inspect your current signed-in device and sign out anytime via My Account → Manage Devices.",
              "Always log out when accessing Etukas on shared office computers or site supervisor devices."
            ]
          }
        ]
      },
      {
        id: "role-separation",
        roman: "III",
        heading: "Customer & Partner account separation",
        blocks: [
          {
            type: "p",
            text: "Customer Marketplace accounts and Partner Dashboard accounts operate under strict role-based isolation. Authenticated sellers/partners are routed inside the Partner Dashboard to manage inventory, quotes, and orders cleanly without mixing personal buyer carts with business operations."
          }
        ]
      },
      {
        id: "reporting-security",
        roman: "IV",
        heading: "Unauthorized access & vulnerability reporting",
        blocks: [
          {
            type: "p",
            text: `If you suspect unauthorized access to your account, phishing messages impersonating Etukas, or a security vulnerability in our website or app, notify us immediately at ${SUPPORT} or ${GRIEVANCE}. Please avoid publicly disclosing security issues or accessing other users' data during good-faith testing.`
          }
        ]
      }
    ]
  },
  {
    slug: "licences-grievance",
    navLabel: "Licences, Compliance & Grievances",
    title: "Licences, Compliance & Grievance Redressal",
    group: "core",
    summary:
      "Statutory marketplace disclosures, seller licence verification requirements, and how to escalate complaints to the Etukas Grievance Officer.",
    sections: [
      {
        id: "intermediary-disclosure",
        roman: "I",
        heading: "Platform & intermediary compliance",
        blocks: [
          {
            type: "p",
            text: `Etukas (${D}) operates in compliance with applicable Indian e-commerce, information technology, and data-protection frameworks, including the Information Technology Act, 2000, the Consumer Protection (E-Commerce) Rules, 2020, and the Digital Personal Data Protection Act, 2023.`
          }
        ]
      },
      {
        id: "seller-statutory-licences",
        roman: "II",
        heading: "Statutory seller licences & certifications",
        blocks: [
          {
            type: "p",
            text: "Depending on the product category supplied, independent partners on Etukas are required to hold and maintain valid licences and product certifications:"
          },
          {
            type: "bullets",
            items: [
              "GST Registration (GSTIN) where required under CGST/SGST thresholds or for issuing B2B tax invoices.",
              "Mineral Dealer Licence (MDL), crusher/quarry permissions, and valid waybills/transit passes for Aggregates and regulated Sand movements.",
              "BIS / ISI product conformity marks on branded regulated goods such as Cement, TMT Steel (IS 1786), CPVC/uPVC/SWR pipes (IS 15778 / IS 13592), Electrical Wires (IS 694), and Conduits (IS 9537)."
            ]
          }
        ]
      },
      {
        id: "grievance-officer",
        roman: "III",
        heading: "Grievance Officer & escalation timeline",
        blocks: [
          {
            type: "p",
            text: "If your issue is not resolved through regular Customer Support chat or partner communication, you may escalate directly to our Grievance Officer:"
          },
          {
            type: "bullets",
            items: [
              `Designation: ${ETUKAS_LEGAL_CONFIG.grievanceOfficerTitle}`,
              `Grievance Email: ${GRIEVANCE}`,
              `General Support Email: ${SUPPORT}`,
              `Partner Support Email: ${PARTNER}`,
              `Platform: ${ETUKAS_LEGAL_CONFIG.websiteUrl}`,
              "Acknowledgment SLA: Within 48 hours of receiving a complete written complaint.",
              "Resolution SLA: Within 15–30 days from receipt, depending on verification complexity and partner/statutory involvement."
            ]
          }
        ]
      },
      {
        id: "complaint-checklist",
        roman: "IV",
        heading: "Information to include in a grievance",
        blocks: [
          {
            type: "p",
            text: "To help us investigate quickly, please include your Order ID or Service Booking ID (e.g., ETPS...), registered mobile/email, partner store name, brief summary of the issue, and clear site photographs or invoice copies where relevant."
          }
        ]
      }
    ]
  }
];
