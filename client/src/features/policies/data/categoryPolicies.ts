import type { PolicyDocument } from "./policyConfig";

export const CATEGORY_POLICIES: PolicyDocument[] = [
  {
    slug: "sand-policy",
    navLabel: "Sand & River Sand",
    title: "Sand & River Sand Policy",
    group: "categories",
    summary:
      "Important rules distinguishing commercial M-Sand/P-Sand orders from state-regulated River Sand transport/logistics facilitation in Andhra Pradesh & Telangana.",
    sections: [
      {
        id: "m-sand-vs-river-sand",
        roman: "I",
        heading: "Commercial M-Sand / P-Sand vs. River Sand",
        blocks: [
          {
            type: "p",
            text: "Manufactured Sand (M-Sand), Plastering Sand (P-Sand), and Robo Sand supplied by verified crushing units and depots may be ordered directly through Etukas partners subject to local service radius and vehicle availability."
          },
          {
            type: "callout",
            tone: "warning",
            title: "State-Regulated River Sand Notice (AP / TS)",
            text: "Where state government mines and geology regulations restrict direct private sale of natural River Sand, Etukas acts strictly as a verified transport and logistics-partner matching platform. Etukas does not mine or sell government-allocated River Sand directly."
          }
        ]
      },
      {
        id: "permits-and-waybills",
        roman: "II",
        heading: "Permits, waybills & compliance",
        blocks: [
          {
            type: "bullets",
            items: [
              "Buyers ordering River Sand must hold any required official state sand-portal booking confirmation or permit where mandated by local authorities.",
              "Transporters and sand partners must carry valid transit passes/waybills during vehicle movement and comply with regional weight and check-post rules.",
              "Orders requesting illegal or unpermitted riverbed extraction are strictly prohibited and may be cancelled immediately."
            ]
          }
        ]
      },
      {
        id: "volume-inspection",
        roman: "III",
        heading: "Load volume & quality check before tipping",
        blocks: [
          {
            type: "p",
            text: "Bulk sand is sold by tractor load, tipper load, cubic feet (cft), or metric tonne as labeled on the listing. Please inspect sand grain quality (silt content, cleanliness, moisture) and approximate load level inside the vehicle body before authorizing tipping. Once dumped onto ground soil, sand cannot be picked back up or returned."
          }
        ]
      }
    ]
  },
  {
    slug: "cement-policy",
    navLabel: "Cement",
    title: "Cement Policy",
    group: "categories",
    summary:
      "Standards for OPC 43/53, PPC, and PSC cement bags, HDPE vs laminated packaging, manufacturing batch freshness, bulk slabs, and monsoon storage.",
    sections: [
      {
        id: "grades-and-packaging",
        roman: "I",
        heading: "Grades, packaging & authenticity",
        blocks: [
          {
            type: "bullets",
            items: [
              "Verify the exact cement grade ordered (OPC 43, OPC 53, PPC, or PSC) and brand printed on the factory-sealed bag.",
              "Listings distinguish standard woven HDPE bags from moisture-resistant Laminated (LPP/Paper) bags where available.",
              "Every bag should arrive stitched, factory-sealed, and displaying its BIS/ISI mark and printed manufacturing week/year."
            ]
          }
        ]
      },
      {
        id: "batch-freshness",
        roman: "II",
        heading: "Manufacturing batch freshness",
        blocks: [
          {
            type: "p",
            text: "Etukas encourages partners to supply fresh cement batches (typically within 3 months of the printed week of manufacture). Check the manufacturing week/year stamped on bag edges before unloading. Any hardened, lumpy, wet, or torn bags must be set aside and photographed before the truck leaves."
          }
        ]
      },
      {
        id: "storage-and-returns",
        roman: "III",
        heading: "Site storage & non-returnable condition",
        blocks: [
          {
            type: "p",
            text: "Cement absorbs atmospheric moisture rapidly. Once unloaded, the buyer is responsible for stacking bags on dry elevated wooden planks/tarpaulins away from damp walls and rain exposure."
          },
          {
            type: "p",
            text: "Opened, wet, rain-damaged, or site-stored bags cannot be returned or exchanged. Unused, factory-sealed bags may only be exchanged at the fulfilling partner's discretion and with buyer-paid return freight."
          }
        ]
      }
    ]
  },
  {
    slug: "tmt-steel-policy",
    navLabel: "TMT Steel & Iron",
    title: "TMT Steel & Iron Bars Policy",
    group: "categories",
    summary:
      "Rules covering IS 1786 grades, diameter sizes, mill seals, weighbridge verification, weight tolerance, and safe unloading of steel bundles.",
    sections: [
      {
        id: "grades-and-mill-seals",
        roman: "I",
        heading: "IS grades, diameters & brand embossment",
        blocks: [
          {
            type: "p",
            text: "TMT bars ordered through Etukas specify brand, IS 1786 grade (such as Fe 500, Fe 500D, or Fe 550D), and diameter (6mm to 32mm). Check that every bar/bundle carries the matching mill logo embossment and tag prior to unloading."
          }
        ]
      },
      {
        id: "weighbridge-verification",
        roman: "II",
        heading: "Weighbridge slip & weight tolerance",
        blocks: [
          {
            type: "bullets",
            items: [
              "Commercial TMT billing is typically based on actual weighbridge weight (net vehicle weight minus tare weight) or standard bundle count where clearly stated.",
              "Buyers are entitled to request the original computerized weighbridge slip accompanying bulk deliveries and cross-check at a nearby certified weighbridge before unloading if weight appears short.",
              "Minor rolling tolerance per meter is governed by BIS IS 1786 standards."
            ]
          }
        ]
      },
      {
        id: "unloading-and-cutting",
        roman: "III",
        heading: "Unloading safety & cut-to-length orders",
        blocks: [
          {
            type: "p",
            text: "Full-length 12m (40 ft) bars require adequate space for long-bed vehicles and safe manual or crane unloading. Custom bent, ring-fabricated, or cut-to-length steel orders are non-cancellable and non-returnable once processing begins."
          }
        ]
      }
    ]
  },
  {
    slug: "bricks-blocks-policy",
    navLabel: "Bricks & AAC Blocks",
    title: "Bricks & AAC Blocks Policy",
    group: "categories",
    summary:
      "MOQ rules, bulk slabs, per-km distance delivery charges, breakage tolerance, and unloading expectations for red clay bricks, fly ash bricks, and AAC blocks.",
    sections: [
      {
        id: "moq-and-bulk-delivery",
        roman: "I",
        heading: "MOQ, bulk slabs & distance delivery",
        blocks: [
          {
            type: "p",
            text: "Brick kilns and AAC block yards set Minimum Order Quantities (e.g., 1,000+ bricks or 100+ blocks) and tiered bulk pricing slabs. For bricks and blocks, delivery fees are calculated transparently based on seller distance (per unit per km) or full vehicle load, plus applicable unloading charges."
          }
        ]
      },
      {
        id: "breakage-tolerance",
        roman: "II",
        heading: "Transit chipping & breakage tolerance",
        blocks: [
          {
            type: "bullets",
            items: [
              "Red clay and fly-ash bricks are natural kiln/cured products; minor edge chipping or 2–3% transit breakage during manual loading/unloading is considered standard industry tolerance.",
              "If broken or unusable units visibly exceed 3% upon arrival, capture photos before dismissing the vehicle and report within 24 hours so the partner can compensate or replace excess damaged pieces.",
              "AAC blocks are lightweight and should be stacked carefully on flat ground to prevent corner chipping."
            ]
          }
        ]
      },
      {
        id: "stacking-and-color",
        roman: "III",
        heading: "Natural kiln color & size variation",
        blocks: [
          {
            type: "p",
            text: "Slight shade variations in kiln-fired red clay bricks are normal and reflect firing position inside the kiln rather than structural defect unless bricks are clearly under-burnt or crumbling."
          }
        ]
      }
    ]
  },
  {
    slug: "aggregates-policy",
    navLabel: "Crushed Stone & Aggregates",
    title: "Crushed Stone & Aggregates Policy",
    group: "categories",
    summary:
      "Ordering terms for 6mm, 12mm, 20mm, 40mm metal, GSB, and WMM loads, MDL compliance, and tipper dumping clearance.",
    sections: [
      {
        id: "sizing-and-compliance",
        roman: "I",
        heading: "Aggregate sizes & crusher compliance",
        blocks: [
          {
            type: "p",
            text: "Etukas connects buyers with local crushers and depots supplying 6mm, 12mm, 20mm, 40mm crushed stone, GSB, and WMM. Supplying partners are responsible for maintaining valid Mineral Dealer Licences (MDL), crusher permits, and GST compliance where applicable."
          }
        ]
      },
      {
        id: "load-measurement",
        roman: "II",
        heading: "Load volume & moisture",
        blocks: [
          {
            type: "p",
            text: "Verify the nominal aggregate size and load unit (tractor/tipper load, cubic feet, or metric tonne) before the vehicle tips. Slight stone dust content or natural angularity differences between quarries are normal."
          }
        ]
      },
      {
        id: "tipping-safety",
        roman: "III",
        heading: "Safe tipping clearance",
        blocks: [
          {
            type: "p",
            text: "Hydraulic tippers require firm level ground and high vertical clearance free of overhead cables, balconies, or canopies. Drivers reserve the right to tip at the nearest safe point if site conditions pose rollover or electrical hazards."
          }
        ]
      }
    ]
  },
  {
    slug: "tiles-marbles-policy",
    navLabel: "Tiles & Marbles",
    title: "Tiles & Marbles Policy",
    group: "categories",
    summary:
      "Boxed tile lot/shade matching, wastage buffers, natural marble veining disclosures, and mandatory pre-laying inspection rules.",
    sections: [
      {
        id: "wastage-and-shade-lots",
        roman: "I",
        heading: "Wastage buffer & batch/shade matching",
        blocks: [
          {
            type: "p",
            text: "When using our area-to-box calculator, we recommend adding 10–15% extra boxes to account for room-edge cutting, skirting, and future repairs. Always verify that every box delivered for the same room carries the identical manufacturer batch/lot, shade code, and caliber number."
          }
        ]
      },
      {
        id: "pre-laying-inspection",
        roman: "II",
        heading: "Mandatory inspection before installation",
        blocks: [
          {
            type: "bold",
            text: "Inspect every tile box and marble slab for shade mismatch, cracks, corner damage, or quantity shortage BEFORE laying/fixing begins. No claims for shade variation, defects, or breakage will be accepted after tiles or stones are laid or cut."
          }
        ]
      },
      {
        id: "natural-marble-granite",
        roman: "III",
        heading: "Natural marble & granite variations",
        blocks: [
          {
            type: "p",
            text: "Natural stones such as marble, granite, and kota display inherent veining, mineral streaks, and subtle color variations across slabs. Digital photos on screen may differ slightly under site lighting."
          }
        ]
      }
    ]
  },
  {
    slug: "paints-policy",
    navLabel: "Paints, Putty & Waterproofing",
    title: "Paints, Putty & Waterproofing Policy",
    group: "categories",
    summary:
      "Strict non-returnable rules for custom-tinted shades, factory-sealed pack verification, JSW One Price vs tint quote workflow, and Painter's List quotes.",
    sections: [
      {
        id: "partner-sourced-inventory",
        roman: "I",
        heading: "Nearest partner inventory & factory-sealed packs",
        blocks: [
          {
            type: "p",
            text: "Paint brands, pack sizes, and net rupee selling prices shown on Etukas come exclusively from approved local partners near your site. All wall paints, primers, enamels, putty bags, and waterproofing buckets must arrive factory-sealed with original manufacturer lids/tokens intact."
          }
        ]
      },
      {
        id: "custom-tinting-rules",
        roman: "II",
        heading: "Custom-tinted shades & dealer confirmation",
        blocks: [
          {
            type: "p",
            text: "Certain brands (such as JSW Paints 'Any Color, One Price' ranges) offer uniform pricing across shades, while other tintable emulsions require colorant dosing priced by the dealer's tinting software. Only partners equipped with an authorized tinting machine for that brand fulfill custom-tinted orders."
          },
          {
            type: "callout",
            tone: "warning",
            title: "Strict No Cancellation / No Return After Tinting Starts",
            text: "Custom-tinted paint shades are mixed specifically for your order and cannot be resold. Once you confirm the dealer's shade quote and mixing/tinting is locked and initiated, the order is strictly NON-CANCELLABLE and NON-RETURNABLE."
          }
        ]
      },
      {
        id: "shade-display-and-quotes",
        roman: "III",
        heading: "Screen color accuracy & Painter's List quotes",
        blocks: [
          {
            type: "p",
            text: "Digital screens cannot replicate exact paint sheen or room lighting. Always cross-check the official physical shade code (e.g., fan deck card) before locking a tint order. Coverage figures (sq.ft/L or sq.ft/kg) are standard estimates for properly primed walls and vary with surface porosity and painter technique."
          }
        ]
      }
    ]
  },
  {
    slug: "plumbing-electricals-policy",
    navLabel: "Plumbing & Electricals",
    title: "Plumbing & Electricals Policy",
    group: "categories",
    summary:
      "Standards for BIS/ISI certified pipes, tanks, bathware, wires, conduits, switchgear, modular switch series compatibility, and slip quotes.",
    sections: [
      {
        id: "standards-and-series",
        roman: "I",
        heading: "BIS/ISI standards & series compatibility",
        blocks: [
          {
            type: "p",
            text: "Plumbing (CPVC, uPVC, SWR pipes, fittings, tanks, bathware) and Electrical items (FR/FR-LSH house wires, conduits, MCBs/RCCBs, modular switches, LED lights, fans) reference standard Indian specifications (e.g., IS 15778, IS 13592, IS 694, IS 9537). Modular switch modules and cover plates are series-locked—verify your chosen brand and series match your concealed box and electrician plan."
          }
        ]
      },
      {
        id: "lead-time-and-slip-quotes",
        roman: "II",
        heading: "Stocked vs. 24–48h lead-time items & quote slips",
        blocks: [
          {
            type: "bullets",
            items: [
              "Fast-moving pipes, wires, and basic switchgear are generally stocked locally for same-day or next-day dispatch.",
              "Specialty sanitaryware, concealed diverters, decorative fans, or premium switch plates may carry a 24–48 hour distributor-sourced lead time shown on the listing.",
              "Handwritten Plumber's and Electrician's Slip quotes uploaded on Etukas represent bundled dealer estimates valid for the timeframe stated by the responding partner."
            ]
          }
        ]
      },
      {
        id: "warranty-and-returns",
        roman: "III",
        heading: "Color/CCT selection & returns",
        blocks: [
          {
            type: "p",
            text: "Selected wire colors (Red, Black, Yellow, Blue, Green) and LED color temperatures (3000K, 4000K, 6500K) must be verified before checkout. Cut wire coils, installed sanitaryware/taps, glued solvent fittings, and burnt electrical items caused by improper wiring are ineligible for return. Brand warranties are fulfilled per manufacturer terms."
          }
        ]
      }
    ]
  },
  {
    slug: "cement-articles-policy",
    navLabel: "Cement Articles & Hardware",
    title: "Cement Articles & Hardware Policy",
    group: "categories",
    summary:
      "Delivery, inspection, and unloading guidelines for precast RCC poles, rings, vents, jali, manhole covers, and general construction hardware.",
    sections: [
      {
        id: "product-scope",
        roman: "I",
        heading: "Scope of precast & general supplies",
        blocks: [
          {
            type: "p",
            text: "This category covers precast concrete articles (fencing poles, well/septic rings, ventilation jali, drain slabs, manhole covers) as well as miscellaneous site hardware, binding wire, nails, adhesives, and tools."
          }
        ]
      },
      {
        id: "unloading-and-inspection",
        roman: "II",
        heading: "Heavy precast unloading & crack inspection",
        blocks: [
          {
            type: "p",
            text: "Precast concrete articles are heavy and susceptible to fracture if dropped onto hard surfaces. Buyers should inspect for structural cracks or exposed rebar upon delivery before signing receipt and arrange appropriate unloading labor or lifting gear where required."
          }
        ]
      },
      {
        id: "returns",
        roman: "III",
        heading: "Custom-cast items & returns",
        blocks: [
          {
            type: "p",
            text: "Made-to-order precast sizes cannot be cancelled or returned once casting has started. Standard unused hardware items may be exchanged in original packaging subject to partner approval."
          }
        ]
      }
    ]
  },
  {
    slug: "technicians-policy",
    navLabel: "Technicians & Professionals",
    title: "Technicians & Professionals Policy",
    group: "categories",
    summary:
      "Booking rules, service estimates, 4-digit completion PIN verification, site safety, and verified ratings for Etukas technicians.",
    sections: [
      {
        id: "booking-and-estimates",
        roman: "I",
        heading: "Independent professionals & estimates",
        blocks: [
          {
            type: "p",
            text: "Etukas connects customers with independent electricians, plumbers, masons, painters, carpenters, and civil engineers. Displayed hourly, daily, or site-visit rates are base estimates for standard work. Complex jobs requiring extra labor, scaffolding, or replacement parts must be mutually quoted and approved on site before work begins."
          }
        ]
      },
      {
        id: "completion-pin-and-privacy",
        roman: "II",
        heading: "4-digit completion PIN & phone masking",
        blocks: [
          {
            type: "bullets",
            items: [
              "Share your 4-digit job completion PIN with the technician ONLY after verifying the assigned task is finished satisfactorily.",
              "For safety and spam prevention, phone numbers are masked from unauthenticated guests browsing technician listings.",
              "Keep a record of service booking IDs (e.g., ETPS...) for post-service support or warranty follow-ups."
            ]
          }
        ]
      },
      {
        id: "conduct-and-safety",
        roman: "III",
        heading: "Site safety & conduct",
        blocks: [
          {
            type: "p",
            text: "Both customers and technicians must maintain a safe, respectful working environment. Do not request work on energized high-voltage lines or unsafe structural heights without appropriate protective gear and qualified supervision."
          }
        ]
      }
    ]
  },
  {
    slug: "ranking-ads-policy",
    navLabel: "Ranking, Featured Ads & Offers",
    title: "Ranking, Featured Ads & Offers Policy",
    group: "categories",
    summary:
      "Transparency on how Etukas orders products and sellers organically versus clearly labeled Featured/Sponsored placements and promotional discounts.",
    sections: [
      {
        id: "organic-ranking",
        roman: "I",
        heading: "How organic ranking works",
        blocks: [
          {
            type: "p",
            text: "Our default 'Recommended' sort ranks products and local dealers by real local buyer value—not raw sticker price or advertising spend. Signals include landed price (material + estimated delivery), distance to your site, seller reliability (order acceptance, dispatch performance, low cancellations), Bayesian-smoothed verified ratings, recent completed orders, and price/stock freshness."
          }
        ]
      },
      {
        id: "paid-promotions",
        roman: "II",
        heading: "Paid promotions & quality gates",
        blocks: [
          {
            type: "bold",
            text: "Core rule: Money can buy labeled visibility, never customer trust."
          },
          {
            type: "bullets",
            items: [
              "Partner subscription tiers (Basic, Pro, Pro Ultra) never alter or inflate organic ranking scores.",
              "Paid placements are clearly marked with a 'Featured' or 'Sponsored' badge and appear only in capped feed slots.",
              "Every promoted partner must pass strict quality gates (verified account, active stock, serviceable radius, minimum rating threshold, and low cancellation rate)."
            ]
          }
        ]
      },
      {
        id: "offers-and-coupons",
        roman: "III",
        heading: "Coupons, discounts & offers",
        blocks: [
          {
            type: "p",
            text: "Promotional coupons and wholesale discounts are subject to category eligibility, minimum cart value, partner participation, and validity dates. Etukas reserves the right to revoke misused, duplicate, or fraudulent coupon redemptions."
          }
        ]
      }
    ]
  },
  {
    slug: "reviews-feedback-policy",
    navLabel: "Reviews & Customer Feedback",
    title: "Customer Reviews & Feedback Policy",
    group: "categories",
    summary:
      "Guidelines protecting authentic verified-buyer reviews, preventing fake ratings, and explaining how submitted app feedback is handled.",
    sections: [
      {
        id: "verified-reviews",
        roman: "I",
        heading: "Verified-order reviews only",
        blocks: [
          {
            type: "p",
            text: "To protect construction buyers from manipulated ratings, seller and product rating metrics prioritize reviews linked to verified, completed Etukas orders and technician appointments."
          }
        ]
      },
      {
        id: "moderation-standards",
        roman: "II",
        heading: "Prohibited review content",
        blocks: [
          {
            type: "bullets",
            items: [
              "No paid, incentivized, self-written, or competitor-sabotaging fake reviews.",
              "No profanity, threats, hate speech, or posting of another individual's private phone number or address.",
              "Etukas may hide or remove reviews violating these standards without notice."
            ]
          }
        ]
      },
      {
        id: "app-feedback",
        roman: "III",
        heading: "How Give Feedback submissions are used",
        blocks: [
          {
            type: "p",
            text: "Suggestions and bug reports submitted via My Account → Give Feedback are stored securely and reviewed by the Etukas Admin & Operations team to improve pricing accuracy, category coverage, and app usability. Submitting feedback grants Etukas permission to evaluate and implement suggested product improvements without obligation."
          }
        ]
      }
    ]
  }
];
