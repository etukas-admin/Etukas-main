export type SandPolicyModel =
  | "FREE_SAND_LOGISTICS_ONLY"
  | "STATE_MONOPOLY_PORTAL"
  | "PRIVATE_EAUCTION_LICENSED"
  | "NORTHEAST_PERMIT_FOREST";

export type IndianStateCode =
  | "AP"
  | "TS"
  | "TN"
  | "KA"
  | "KL"
  | "MH"
  | "GJ"
  | "RJ"
  | "GA"
  | "UP"
  | "PB"
  | "HR"
  | "HP"
  | "UK"
  | "JK"
  | "MP"
  | "CG"
  | "BR"
  | "OD"
  | "JH"
  | "WB"
  | "AS"
  | "ML"
  | "TR"
  | "MN"
  | "MZ"
  | "NL"
  | "AR"
  | "SK"
  | "DL"
  | "PY"
  | "CH"
  | "LA";

export interface StateStockyardDef {
  name: string;
  district: string;
  latitude?: number;
  longitude?: number;
}

export interface StateRiverSandTypeDef {
  id: string;
  label: string;
  useCase: string;
}

export interface StateSandPolicyConfig {
  stateCode: IndianStateCode;
  stateName: string;
  region: "South" | "West" | "North" | "Central" | "East" | "Northeast";
  policyModel: SandPolicyModel;
  canSellRiverSandDirectly: boolean;
  isRiverSandFree: boolean;
  mSandHighlightBadge: string;
  riverTabTitle: string;
  riverTabBadge: string;
  authorityName: string;
  portalName: string;
  portalUrl?: string;
  complianceBadge: string;
  complianceBannerTitle: string;
  complianceBannerBody: string;
  sandCostDisplayLabel: string;
  sandCostShortBadge: string;
  sandCostInvoiceLabel: string;
  sandCostInvoiceNote: string;
  orderIdLabel: string;
  orderIdPlaceholder: string;
  primaryFlowButtonLabel: string;
  assistedFlowTitle: string;
  assistedFlowDescription: string;
  assistedFlowButtonLabel: string;
  requiresAis140GpsAndHsrp: boolean;
  enforceIntraStateGeoFence: boolean;
  pinRanges: Array<[number, number]>;
  stockyards: StateStockyardDef[];
  riverSandTypes: StateRiverSandTypeDef[];
  districts: readonly string[];
  partnerModeBTitle: string;
  partnerModeBSubtitle: string;
  partnerModeBDescription: string;
  partnerRegistrationLabel: string;
  partnerRegistrationPlaceholder: string;
  partnerSandCostPolicyNote: string;
  monsoonBaselineNote: string;
}

export const NATIONAL_SAND_BASELINE_NOTE =
  "MMDR Act 1957 & MoEF&CC Guidelines (2016/2020): District Survey Reports (DSR), Environmental Clearances (EC), and peak monsoon riverbed mining bans apply nationwide. M-Sand / P-Sand is fully legal for private commercial sale across all 28 States & UTs.";

export const AP_DISTRICTS: readonly string[] = [
  "Alluri Sitharama Raju",
  "Anakapalli",
  "Ananthapuramu",
  "Annamayya",
  "Bapatla",
  "Chittoor",
  "Dr. B.R. Ambedkar Konaseema",
  "East Godavari",
  "Eluru",
  "Guntur",
  "Kakinada",
  "Krishna",
  "Kurnool",
  "Nandyal",
  "NTR",
  "Palnadu",
  "Parvathipuram Manyam",
  "Prakasam",
  "Sri Potti Sriramulu Nellore",
  "Sri Sathya Sai",
  "Srikakulam",
  "Tirupati",
  "Visakhapatnam",
  "Vizianagaram",
  "West Godavari",
  "YSR Kadapa"
];

export const TS_DISTRICTS: readonly string[] = [
  "Adilabad",
  "Bhadradri Kothagudem",
  "Hanumakonda",
  "Hyderabad",
  "Jagtial",
  "Jangaon",
  "Jayashankar Bhupalpally",
  "Jogulamba Gadwal",
  "Kamareddy",
  "Karimnagar",
  "Khammam",
  "Kumuram Bheem Asifabad",
  "Mahabubabad",
  "Mahabubnagar",
  "Mancherial",
  "Medak",
  "Medchal-Malkajgiri",
  "Mulugu",
  "Nagarkurnool",
  "Nalgonda",
  "Narayanpet",
  "Nirmal",
  "Nizamabad",
  "Peddapalli",
  "Rajanna Sircilla",
  "Rangareddy",
  "Sangareddy",
  "Siddipet",
  "Suryapet",
  "Vikarabad",
  "Wanaparthy",
  "Warangal",
  "Yadadri Bhuvanagiri"
];

function buildEAuctionPolicy(params: {
  stateCode: IndianStateCode;
  stateName: string;
  region: StateSandPolicyConfig["region"];
  authorityName: string;
  portalName: string;
  portalUrl?: string;
  passName: string;
  bannerTitle: string;
  bannerBody: string;
  mSandBadge: string;
  pinRanges: Array<[number, number]>;
  stockyards: StateStockyardDef[];
  sandTypes?: StateRiverSandTypeDef[];
  districts?: readonly string[];
  regLabel?: string;
  regPlaceholder?: string;
}): StateSandPolicyConfig {
  return {
    stateCode: params.stateCode,
    stateName: params.stateName,
    region: params.region,
    policyModel: "PRIVATE_EAUCTION_LICENSED",
    canSellRiverSandDirectly: true,
    isRiverSandFree: false,
    mSandHighlightBadge: params.mSandBadge,
    riverTabTitle: `River Sand (${params.passName})`,
    riverTabBadge: "Licensed Lease",
    authorityName: params.authorityName,
    portalName: params.portalName,
    portalUrl: params.portalUrl,
    complianceBadge: `${params.stateName} e-Auction & ${params.passName} Compliant`,
    complianceBannerTitle: params.bannerTitle,
    complianceBannerBody: params.bannerBody,
    sandCostDisplayLabel: `As per ${params.passName} Royalty + Lease Quote`,
    sandCostShortBadge: `${params.passName} Verified`,
    sandCostInvoiceLabel: `Govt Royalty / Material Pass (${params.passName})`,
    sandCostInvoiceNote: `Dispatched with valid ${params.portalName} transit pass (${params.passName})`,
    orderIdLabel: `${params.passName} / Lease Booking ID *`,
    orderIdPlaceholder: `e.g. ${params.stateCode}-${params.passName.replace(/[^A-Z0-9]/gi, "").toUpperCase()}-2026-412`,
    primaryFlowButtonLabel: "Book Licensed Dispatch",
    assistedFlowTitle: `Request Leaseholder Dispatch & ${params.passName} Quote`,
    assistedFlowDescription: `Need an approved leaseholder / stockist quote with ${params.passName} transit pass for ${params.stateName}? Submit your site details below.`,
    assistedFlowButtonLabel: `Request ${params.passName} Dispatch Quote`,
    requiresAis140GpsAndHsrp: false,
    enforceIntraStateGeoFence: false,
    pinRanges: params.pinRanges,
    stockyards: params.stockyards,
    riverSandTypes: params.sandTypes ?? [
      {
        id: `${params.stateCode.toLowerCase()}_coarse_river`,
        label: `${params.stateName} River Sand (Coarse - Concrete)`,
        useCase: "RCC Slabs, Beams & Foundations"
      },
      {
        id: `${params.stateCode.toLowerCase()}_fine_river`,
        label: `${params.stateName} River Sand (Fine - Plastering)`,
        useCase: "Smooth Wall Plastering & Brickwork"
      }
    ],
    districts: params.districts ?? [params.stockyards[0]?.district || params.stateName],
    partnerModeBTitle: `2. Sell / Transport Licensed River Sand (${params.stateCode})`,
    partnerModeBSubtitle: "For Approved e-Auction Leaseholders & Registered Stockists",
    partnerModeBDescription: `Register approved mining lease / stockyard dispatch with mandatory ${params.passName} (${params.portalName}) compliance.`,
    partnerRegistrationLabel:
      params.regLabel ?? `${params.authorityName} Lease / ${params.passName} ID *`,
    partnerRegistrationPlaceholder:
      params.regPlaceholder ?? `e.g. ${params.stateCode}MINES-2026-8812`,
    partnerSandCostPolicyNote: `Licensed private e-Auction lease & stockist dispatches in ${params.stateName} must carry a valid ${params.passName} transit pass via ${params.portalName}.`,
    monsoonBaselineNote: NATIONAL_SAND_BASELINE_NOTE
  };
}

function buildNortheastPolicy(params: {
  stateCode: IndianStateCode;
  stateName: string;
  region?: StateSandPolicyConfig["region"];
  authorityName: string;
  portalName: string;
  pinRanges: Array<[number, number]>;
  stockyards: StateStockyardDef[];
}): StateSandPolicyConfig {
  return {
    stateCode: params.stateCode,
    stateName: params.stateName,
    region: "Northeast",
    policyModel: "NORTHEAST_PERMIT_FOREST",
    canSellRiverSandDirectly: false,
    isRiverSandFree: false,
    mSandHighlightBadge: "IS 383 M-Sand • Year-Round Supply",
    riverTabTitle: "River Sand (Forest / Mahal Permit)",
    riverTabBadge: "Permit Required",
    authorityName: params.authorityName,
    portalName: params.portalName,
    complianceBadge: `${params.stateName} Forest Dept. & ADC Permit Rules`,
    complianceBannerTitle: `${params.stateName}: Governed by ${params.authorityName}, Mining Mahals & Customary/ADC Permits.`,
    complianceBannerBody: `Only Forest Dept. / Mining Mahal / Autonomous District Council (ADC) permitted sand dispatches with digital transit passes are allowed within approved post-monsoon windows.`,
    sandCostDisplayLabel: "Paid directly per Forest Permit / Mahal Rate",
    sandCostShortBadge: "Forest / Mahal Permit",
    sandCostInvoiceLabel: "Sand Material (Settled via Forest Permit / Mahal)",
    sandCostInvoiceNote: `Permit & royalty settled with ${params.authorityName}`,
    orderIdLabel: "Forest Transit Pass / Mahal Permit ID *",
    orderIdPlaceholder: `e.g. ${params.stateCode}-FOREST-TP-2026-109`,
    primaryFlowButtonLabel: "Book Permitted Transport",
    assistedFlowTitle: "Request Permit & Local Mahal Transport Assistance",
    assistedFlowDescription: `Our ${params.stateName} logistics desk connects you with Forest/ADC-permitted transport operators for compliant site delivery.`,
    assistedFlowButtonLabel: "Request Permit Transport Assistance",
    requiresAis140GpsAndHsrp: false,
    enforceIntraStateGeoFence: false,
    pinRanges: params.pinRanges,
    stockyards: params.stockyards,
    riverSandTypes: [
      {
        id: `${params.stateCode.toLowerCase()}_coarse`,
        label: `${params.stateName} River Sand (Coarse - Concrete)`,
        useCase: "RCC & Foundation Works"
      },
      {
        id: `${params.stateCode.toLowerCase()}_fine`,
        label: `${params.stateName} River Sand (Fine - Masonry)`,
        useCase: "Brickwork & Plastering"
      }
    ],
    districts: [params.stockyards[0]?.district || params.stateName],
    partnerModeBTitle: `2. Offer Forest / Mahal Permitted Sand Delivery (${params.stateCode})`,
    partnerModeBSubtitle: "For Forest Dept. / Mining Mahal / ADC Permitted Transporters",
    partnerModeBDescription: `Provide logistics for ${params.authorityName} permitted river sand mahals with valid transit pass numbers.`,
    partnerRegistrationLabel: `${params.authorityName} Permit / Mahal Reg ID *`,
    partnerRegistrationPlaceholder: `e.g. ${params.stateCode}-MAHAL-2026-441`,
    partnerSandCostPolicyNote: `Extraction & sale in ${params.stateName} requires ${params.authorityName} permits / Mining Mahal auctions.`,
    monsoonBaselineNote: NATIONAL_SAND_BASELINE_NOTE
  };
}

export const INDIAN_STATE_SAND_POLICIES: Record<IndianStateCode, StateSandPolicyConfig> = {
  AP: {
    stateCode: "AP",
    stateName: "Andhra Pradesh",
    region: "South",
    policyModel: "FREE_SAND_LOGISTICS_ONLY",
    canSellRiverSandDirectly: false,
    isRiverSandFree: true,
    mSandHighlightBadge: "IS 383 Commercial Sale • No Restrictions",
    riverTabTitle: "River Sand Delivery",
    riverTabBadge: "Govt Free • ₹0",
    authorityName: "AP Dept. of Mines & Geology / DLSC",
    portalName: "sand.ap.gov.in / Village & Ward Secretariats",
    portalUrl: "https://sand.ap.gov.in",
    complianceBadge: "Logistics-Only Service • AP Free Sand Policy (2024–2026)",
    complianceBannerTitle: "AP Govt Free Sand (₹0). Pay only for Loading & Transport within DLSC limits.",
    complianceBannerBody:
      "Private sale & inter-state transport of river sand are strictly banned. Online booking opens via sand.ap.gov.in (12 PM slot) or Village/Ward Secretariats.",
    sandCostDisplayLabel: "₹0 (Govt Free Sand)",
    sandCostShortBadge: "Sand Cost: ₹0",
    sandCostInvoiceLabel: "Sand Cost (AP Govt Free Sand)",
    sandCostInvoiceNote: "Govt Free Sand — Zero seigniorage/royalty; never billed by Etukas",
    orderIdLabel: "sand.ap.gov.in Order ID *",
    orderIdPlaceholder: "e.g. APSAND-2026-84920",
    primaryFlowButtonLabel: "Book Transport",
    assistedFlowTitle: "Assisted 12:00 PM Slot Booking",
    assistedFlowDescription:
      "Our team / verified transport partner will call you to assist with your 12:00 PM sand.ap.gov.in portal booking using your preferred sand type & vehicle size.",
    assistedFlowButtonLabel: "Request Assisted Booking",
    requiresAis140GpsAndHsrp: false,
    enforceIntraStateGeoFence: true,
    pinRanges: [[515, 535]],
    stockyards: [
      { name: "Rajahmundry", district: "East Godavari", latitude: 17.0005, longitude: 81.804 },
      { name: "Ravulapalem", district: "Dr. B.R. Ambedkar Konaseema", latitude: 16.7647, longitude: 81.8424 },
      { name: "Kovvur", district: "East Godavari", latitude: 17.0189, longitude: 81.7279 },
      { name: "Dowleswaram", district: "East Godavari", latitude: 16.9392, longitude: 81.7878 },
      { name: "Vijayawada", district: "NTR", latitude: 16.5062, longitude: 80.648 },
      { name: "Other", district: "Andhra Pradesh", latitude: 16.5062, longitude: 80.648 }
    ],
    riverSandTypes: [
      {
        id: "godavari_coarse_concrete",
        label: "Godavari River Sand (Coarse - Concrete)",
        useCase: "RCC Slab, Footings & Columns"
      },
      {
        id: "godavari_fine_plastering",
        label: "Godavari River Sand (Fine - Plastering)",
        useCase: "Wall Plastering & Brickwork"
      },
      {
        id: "krishna_river_sand",
        label: "Krishna River Sand",
        useCase: "General Construction & Masonry"
      }
    ],
    districts: AP_DISTRICTS,
    partnerModeBTitle: "2. Offer River Sand Delivery (AP Free Sand)",
    partnerModeBSubtitle: "For Mines-Registered Lorry / Tipper Owners",
    partnerModeBDescription:
      "Logistics-only (Sand Cost locked to ₹0). Add AP operating stockyards, Vehicle RC, AP Mines Reg ID, GPS & per-km rates.",
    partnerRegistrationLabel: "AP Dept. of Mines & Geology Registration ID *",
    partnerRegistrationPlaceholder: "e.g. APMINES-EG-90412",
    partnerSandCostPolicyNote:
      "Under AP Free Sand Policy (2024–2026), river sand cost is ₹0. Partners may charge only Loading + DLSC-capped transport.",
    monsoonBaselineNote: NATIONAL_SAND_BASELINE_NOTE
  },

  TS: {
    stateCode: "TS",
    stateName: "Telangana",
    region: "South",
    policyModel: "STATE_MONOPOLY_PORTAL",
    canSellRiverSandDirectly: false,
    isRiverSandFree: false,
    mSandHighlightBadge: "IS 383 M-Sand • Direct Commercial Sale",
    riverTabTitle: "River Sand (TGMDC)",
    riverTabBadge: "SSMMS / Mana Isuka",
    authorityName: "Telangana State Mineral Development Corporation (TGMDC)",
    portalName: "SSMMS (sand.telangana.gov.in) & Mana Isuka Vahanam",
    portalUrl: "https://sand.telangana.gov.in",
    complianceBadge: "Telangana State Monopoly • TGMDC / SSMMS Compliant",
    complianceBannerTitle:
      "Managed by TGMDC via SSMMS & Sand Bazaars (₹1,450–₹1,800/tonne govt rate + transport).",
    complianceBannerBody:
      "River sand in Telangana is sold strictly via sand.telangana.gov.in (SSMMS) & Mana Isuka Vahanam. Etukas facilitates verified AIS-140 GPS & HSRP logistics + booking assistance.",
    sandCostDisplayLabel: "Paid on TGMDC Portal (₹1,450–₹1,800/T Sand Bazaar rate)",
    sandCostShortBadge: "Paid via TGMDC SSMMS",
    sandCostInvoiceLabel: "Sand Cost (Paid directly on TGMDC / SSMMS Portal)",
    sandCostInvoiceNote:
      "Settled directly with TGMDC (₹1,450–₹1,800/tonne) — never billed as private sand sale",
    orderIdLabel: "SSMMS / Mana Isuka Order ID *",
    orderIdPlaceholder: "e.g. TGMDC-SSMMS-2026-44120",
    primaryFlowButtonLabel: "Book TGMDC Vehicle",
    assistedFlowTitle: "Assisted SSMMS / Sand Bazaar Booking",
    assistedFlowDescription:
      "Need help booking on sand.telangana.gov.in (SSMMS) or Mana Isuka Vahanam? Our Telangana dispatch desk & AIS-140 registered fleet will assist you.",
    assistedFlowButtonLabel: "Request TGMDC Assisted Booking",
    requiresAis140GpsAndHsrp: true,
    enforceIntraStateGeoFence: true,
    pinRanges: [[500, 509]],
    stockyards: [
      { name: "Hyderabad Sand Bazaar", district: "Hyderabad", latitude: 17.385, longitude: 78.4867 },
      { name: "Bhadrachalam", district: "Bhadradri Kothagudem", latitude: 17.6688, longitude: 80.8936 },
      { name: "Mancherial", district: "Mancherial", latitude: 18.8756, longitude: 79.4591 },
      { name: "Karimnagar (Manair)", district: "Karimnagar", latitude: 18.4386, longitude: 79.1288 },
      { name: "Khammam", district: "Khammam", latitude: 17.2473, longitude: 80.1514 },
      { name: "Nalgonda", district: "Nalgonda", latitude: 17.0575, longitude: 79.2684 },
      { name: "Other", district: "Telangana", latitude: 17.385, longitude: 78.4867 }
    ],
    riverSandTypes: [
      {
        id: "godavari_mancherial_coarse",
        label: "Godavari River Sand (Mancherial / Bhadrachalam - Coarse)",
        useCase: "RCC Slabs, Columns & Footings"
      },
      {
        id: "manair_karimnagar_fine",
        label: "Manair River Sand (Karimnagar - Fine)",
        useCase: "Plastering & Brick Masonry"
      },
      {
        id: "tgmdc_sand_bazaar_graded",
        label: "TGMDC Sand Bazaar (Graded Concrete / Plaster)",
        useCase: "Year-round Hyderabad & Urban Supply"
      }
    ],
    districts: TS_DISTRICTS,
    partnerModeBTitle: "2. Offer TGMDC River Sand Transport",
    partnerModeBSubtitle: "For SSMMS / Mana Isuka Registered Fleet (AIS-140 GPS & HSRP)",
    partnerModeBDescription:
      "Transport-only under Telangana TGMDC rules. Add Sand Bazaar / reach stockyards, AIS-140 GPS, HSRP RC & per-km rates.",
    partnerRegistrationLabel: "TGMDC / SSMMS Fleet Registration ID *",
    partnerRegistrationPlaceholder: "e.g. TGMDC-SSMMS-VEH-8812",
    partnerSandCostPolicyNote:
      "Telangana TGMDC Monopoly: Customers pay Sand Bazaar / reach rate directly to TGMDC via SSMMS. AIS-140 GPS & HSRP are mandatory.",
    monsoonBaselineNote: NATIONAL_SAND_BASELINE_NOTE
  },

  TN: {
    stateCode: "TN",
    stateName: "Tamil Nadu",
    region: "South",
    policyModel: "STATE_MONOPOLY_PORTAL",
    canSellRiverSandDirectly: false,
    isRiverSandFree: false,
    mSandHighlightBadge: "BIS Compliant M-Sand • Promoted by TN Govt",
    riverTabTitle: "River Sand (TNSand)",
    riverTabBadge: "PWD Depot",
    authorityName: "TN Water Resources Dept. / PWD",
    portalName: "TNSand Online Portal (tnsand.in)",
    portalUrl: "https://tnsand.in",
    complianceBadge: "Tamil Nadu PWD / TNSand Fixed-Rate Depot Policy",
    complianceBannerTitle:
      "River sand is extracted and sold exclusively by TN PWD / WRD through TNSand stockyards at fixed govt rates.",
    complianceBannerBody:
      "Private sale or inter-state movement of river sand is prohibited. Book TNSand transport below or buy BIS-certified M-Sand / P-Sand directly.",
    sandCostDisplayLabel: "Paid on TNSand Portal (Fixed PWD Depot Rate)",
    sandCostShortBadge: "Paid via TNSand",
    sandCostInvoiceLabel: "Sand Cost (Paid directly on TNSand PWD Portal)",
    sandCostInvoiceNote: "Settled directly with TN PWD / TNSand depot",
    orderIdLabel: "TNSand Booking Order ID *",
    orderIdPlaceholder: "e.g. TNSAND-2026-55210",
    primaryFlowButtonLabel: "Book PWD Depot Transport",
    assistedFlowTitle: "Assisted TNSand Portal Booking",
    assistedFlowDescription:
      "Need assistance booking a slot at a TN PWD stockyard on tnsand.in? Request a callback for lorry dispatch.",
    assistedFlowButtonLabel: "Request TNSand Assistance",
    requiresAis140GpsAndHsrp: false,
    enforceIntraStateGeoFence: true,
    pinRanges: [[600, 643]],
    stockyards: [
      { name: "Trichy (Cauvery)", district: "Tiruchirappalli", latitude: 10.7905, longitude: 78.7047 },
      { name: "Karur Depot", district: "Karur", latitude: 10.9601, longitude: 78.0766 },
      { name: "Vellore (Palar)", district: "Vellore", latitude: 12.9165, longitude: 79.1325 },
      { name: "Thanjavur Depot", district: "Thanjavur", latitude: 10.787, longitude: 79.1378 },
      { name: "Other", district: "Tamil Nadu" }
    ],
    riverSandTypes: [
      { id: "cauvery_coarse", label: "Cauvery River Sand (Coarse)", useCase: "Concrete & Structural Works" },
      { id: "cauvery_fine", label: "Cauvery River Sand (Fine)", useCase: "Plastering & Finishing" },
      { id: "palar_river_sand", label: "Palar / PWD Depot Sand", useCase: "General Masonry" }
    ],
    districts: ["Chennai", "Coimbatore", "Madurai", "Tiruchirappalli", "Salem", "Vellore", "Karur", "Thanjavur", "Tirunelveli", "Erode"],
    partnerModeBTitle: "2. Offer TNSand PWD Depot Transport",
    partnerModeBSubtitle: "For TNSand Registered Lorry & Tipper Owners",
    partnerModeBDescription:
      "Logistics-only pickup from PWD / WRD depots for customers holding valid TNSand receipts.",
    partnerRegistrationLabel: "TNSand / TN Mines Transporter Reg ID *",
    partnerRegistrationPlaceholder: "e.g. TNSAND-TRN-2026-304",
    partnerSandCostPolicyNote:
      "Tamil Nadu PWD controls river sand pricing via TNSand. Partners provide approved depot-to-site transport only.",
    monsoonBaselineNote: NATIONAL_SAND_BASELINE_NOTE
  },

  KA: {
    stateCode: "KA",
    stateName: "Karnataka",
    region: "South",
    policyModel: "STATE_MONOPOLY_PORTAL",
    canSellRiverSandDirectly: false,
    isRiverSandFree: false,
    mSandHighlightBadge: "KMMCR M-Sand • Dominant Urban Choice",
    riverTabTitle: "River Sand (KSMCL)",
    riverTabBadge: "State Controlled",
    authorityName: "Karnataka State Minerals Corp. (KSMCL) / Hutti Gold Mines",
    portalName: "Karnataka Mines / Gram Panchayat Portal",
    complianceBadge: "Karnataka Fixed-Rate Govt & Panchayat Sand Policy",
    complianceBannerTitle:
      "River sand blocks are reserved for KSMCL / govt agencies at fixed per-tonne rates; M-Sand is standardized under KMMCR.",
    complianceBannerBody:
      "Order BIS/KMMCR-compliant M-Sand & P-Sand commercially on Tab 1, or book verified transport for KSMCL / Gram Panchayat sand allotments.",
    sandCostDisplayLabel: "Paid to KSMCL / Panchayat (Fixed Rate)",
    sandCostShortBadge: "KSMCL Fixed Rate",
    sandCostInvoiceLabel: "Sand Cost (Paid directly to KSMCL / Gram Panchayat)",
    sandCostInvoiceNote: "Govt mineral cost settled with KSMCL / Panchayat authority",
    orderIdLabel: "KSMCL / Mineral Dispatch Permit ID *",
    orderIdPlaceholder: "e.g. KA-MDP-2026-7120",
    primaryFlowButtonLabel: "Book KSMCL Transport",
    assistedFlowTitle: "Assisted KSMCL / Panchayat Allotment Booking",
    assistedFlowDescription:
      "Request local fleet dispatch or help verifying KSMCL / Gram Panchayat river sand stock availability in your district.",
    assistedFlowButtonLabel: "Request Karnataka Booking Help",
    requiresAis140GpsAndHsrp: false,
    enforceIntraStateGeoFence: true,
    pinRanges: [[560, 591]],
    stockyards: [
      { name: "Mysuru Yard", district: "Mysuru", latitude: 12.2958, longitude: 76.6394 },
      { name: "Mandya Depot", district: "Mandya", latitude: 12.5218, longitude: 76.8951 },
      { name: "Raichur Reach", district: "Raichur", latitude: 16.212, longitude: 77.3439 },
      { name: "Kalaburagi Yard", district: "Kalaburagi", latitude: 17.3297, longitude: 76.8343 },
      { name: "Other", district: "Karnataka" }
    ],
    riverSandTypes: [
      { id: "ksmcl_coarse", label: "KSMCL River Sand (Coarse - Concrete)", useCase: "RCC & Structural Works" },
      { id: "ksmcl_fine", label: "KSMCL / Panchayat Fine Sand", useCase: "Plastering & Brickwork" }
    ],
    districts: ["Bengaluru Urban", "Bengaluru Rural", "Mysuru", "Mandya", "Mangaluru (Dakshina Kannada)", "Hubballi-Dharwad", "Belagavi", "Kalaburagi", "Raichur", "Tumakuru"],
    partnerModeBTitle: "2. Offer KSMCL / Govt Yard Transport",
    partnerModeBSubtitle: "For KMMCR Compliant Mines-Registered Fleet",
    partnerModeBDescription:
      "Provide loading & transport for KSMCL / Hutti / Gram Panchayat river sand allotments.",
    partnerRegistrationLabel: "Karnataka DMG / ILMS Transporter ID *",
    partnerRegistrationPlaceholder: "e.g. KADMG-MDP-9021",
    partnerSandCostPolicyNote:
      "Karnataka KSMCL reserves river sand blocks at fixed per-tonne rates; M-Sand is strongly recommended under KMMCR.",
    monsoonBaselineNote: NATIONAL_SAND_BASELINE_NOTE
  },

  KL: {
    stateCode: "KL",
    stateName: "Kerala",
    region: "South",
    policyModel: "STATE_MONOPOLY_PORTAL",
    canSellRiverSandDirectly: false,
    isRiverSandFree: false,
    mSandHighlightBadge: "Primary Legal Sand • M-Sand / P-Sand Recommended",
    riverTabTitle: "Natural Sand (Kadavu)",
    riverTabBadge: "Strict Control",
    authorityName: "Kerala Kadavu Committees / Irrigation Desilting",
    portalName: "LSGD Kadavu / Mining & Geology Kerala",
    complianceBadge: "Kerala Protection of River Banks Act • Strict Control",
    complianceBannerTitle:
      "River sand extraction is strictly capped via local Kadavu committees & dam desilting.",
    complianceBannerBody:
      "Due to ecological scarcity, M-Sand & P-Sand (Tab 1) are the primary legal aggregates across Kerala. Use this tab only for valid Kadavu-committee / desilted sand permits.",
    sandCostDisplayLabel: "Paid to Kadavu Committee / Dam Desilting Pass",
    sandCostShortBadge: "Kadavu Permit Only",
    sandCostInvoiceLabel: "Sand Cost (Settled via Kadavu / LSGD Pass)",
    sandCostInvoiceNote: "Settled directly with local Kadavu committee / govt agency",
    orderIdLabel: "Kadavu Permit / LSGD Pass Number *",
    orderIdPlaceholder: "e.g. KL-KDV-2026-1190",
    primaryFlowButtonLabel: "Book Permit Transport",
    assistedFlowTitle: "Check Kadavu Availability or Switch to M-Sand",
    assistedFlowDescription:
      "Our Kerala dispatch desk can coordinate approved Kadavu / dam-desilted transport or immediate Double-Washed M-Sand.",
    assistedFlowButtonLabel: "Request Dispatch Callback",
    requiresAis140GpsAndHsrp: false,
    enforceIntraStateGeoFence: true,
    pinRanges: [[670, 695]],
    stockyards: [
      { name: "Ernakulam Desilting Yard", district: "Ernakulam", latitude: 9.9312, longitude: 76.2673 },
      { name: "Thrissur Kadavu", district: "Thrissur", latitude: 10.5276, longitude: 76.2144 },
      { name: "Kozhikode Kadavu", district: "Kozhikode", latitude: 11.2588, longitude: 75.7804 },
      { name: "Other", district: "Kerala" }
    ],
    riverSandTypes: [
      { id: "kadavu_coarse", label: "Kadavu / Desilted River Sand (Coarse)", useCase: "Permitted Concrete Works" },
      { id: "kadavu_fine", label: "Kadavu Fine Sand", useCase: "Permitted Plastering" }
    ],
    districts: ["Thiruvananthapuram", "Kochi / Ernakulam", "Thrissur", "Kozhikode", "Kollam", "Kottayam", "Malappuram", "Kannur", "Palakkad"],
    partnerModeBTitle: "2. Offer Kadavu / Desilted Sand Transport",
    partnerModeBSubtitle: "For Kerala Mining & Geology / LSGD Permitted Fleet",
    partnerModeBDescription:
      "Register transport for local Kadavu committee or dam desilting allotments under Kerala River Banks Protection Act.",
    partnerRegistrationLabel: "Kerala DMG / LSGD Permit ID *",
    partnerRegistrationPlaceholder: "e.g. KLDMG-TRN-4410",
    partnerSandCostPolicyNote:
      "Kerala enforces strict river sand caps. M-Sand / P-Sand has the highest adoption across Kerala.",
    monsoonBaselineNote: NATIONAL_SAND_BASELINE_NOTE
  },

  MH: {
    stateCode: "MH",
    stateName: "Maharashtra",
    region: "West",
    policyModel: "PRIVATE_EAUCTION_LICENSED",
    canSellRiverSandDirectly: true,
    isRiverSandFree: false,
    mSandHighlightBadge: "Mandatory M-Sand Policy 2025 • Royalty ₹200/Brass",
    riverTabTitle: "River Sand (e-Auction 2025)",
    riverTabBadge: "Licensed / e-TP",
    authorityName: "Maharashtra Revenue & Forests Dept. (Sand Policy 2025/2026)",
    portalName: "MahaKhanij Portal (mahakhanij.maharashtra.gov.in)",
    portalUrl: "https://mahakhanij.maharashtra.gov.in",
    complianceBadge: "Maharashtra Sand Policy 2025–26 + Mandatory M-Sand Policy",
    complianceBannerTitle:
      "M-Sand is compulsory for Govt works (₹200/brass royalty vs ₹600/brass natural). Licensed 1-yr e-Auction river sand requires e-TP.",
    complianceBannerBody:
      "Licensed e-Auction ghat holders & registered Konkan boat/truck operators can dispatch river sand commercially with MahaKhanij e-Transit Passes.",
    sandCostDisplayLabel: "Licensed e-Auction Quote + MahaKhanij Royalty",
    sandCostShortBadge: "MahaKhanij e-TP",
    sandCostInvoiceLabel: "Licensed Sand / Royalty (MahaKhanij e-TP)",
    sandCostInvoiceNote: "Includes valid Maharashtra Sand Policy 2025–26 e-Transit Pass",
    orderIdLabel: "MahaKhanij e-TP / Lease ID *",
    orderIdPlaceholder: "e.g. MH-ETP-2026-77301",
    primaryFlowButtonLabel: "Book Licensed Dispatch",
    assistedFlowTitle: "Request e-Auction Leaseholder / M-Sand Quote",
    assistedFlowDescription:
      "Request verified MahaKhanij leaseholder river sand availability or lower-royalty (₹200/brass) Artificial M-Sand bulk supply.",
    assistedFlowButtonLabel: "Request Maharashtra Sand Quote",
    requiresAis140GpsAndHsrp: false,
    enforceIntraStateGeoFence: false,
    pinRanges: [[400, 445]],
    stockyards: [
      { name: "Pune e-Auction Depot", district: "Pune", latitude: 18.5204, longitude: 73.8567 },
      { name: "Nagpur Wainganga Ghat", district: "Nagpur", latitude: 21.1458, longitude: 79.0882 },
      { name: "Thane / Konkan Jetty", district: "Thane", latitude: 19.2183, longitude: 72.9781 },
      { name: "Nashik Depot", district: "Nashik", latitude: 19.9975, longitude: 73.7898 },
      { name: "Other", district: "Maharashtra" }
    ],
    riverSandTypes: [
      { id: "wainganga_coarse", label: "Licensed River Sand (Coarse - Concrete)", useCase: "RCC & Structural Concrete" },
      { id: "konkan_creek_washed", label: "Konkan Registered Sand (Fine)", useCase: "Plastering & Brickwork" }
    ],
    districts: ["Mumbai Suburban", "Pune", "Thane", "Nagpur", "Nashik", "Chhatrapati Sambhajinagar", "Kolhapur", "Raigad", "Solapur", "Satara"],
    partnerModeBTitle: "2. Sell / Transport Licensed River Sand (MH)",
    partnerModeBSubtitle: "For MahaKhanij e-Auction Leaseholders & Registered Boats/Trucks",
    partnerModeBDescription:
      "List 1-year e-Auction ghat supply with mandatory MahaKhanij e-TP & flying-squad compliance.",
    partnerRegistrationLabel: "MahaKhanij Lease / Boat-Truck Reg ID *",
    partnerRegistrationPlaceholder: "e.g. MAHAKHANIJ-2026-9912",
    partnerSandCostPolicyNote:
      "Under Maharashtra Artificial Sand Promotion Policy (2025), M-Sand carries ₹200/brass royalty vs ₹600/brass for natural sand.",
    monsoonBaselineNote: NATIONAL_SAND_BASELINE_NOTE
  },

  GJ: buildEAuctionPolicy({
    stateCode: "GJ",
    stateName: "Gujarat",
    region: "West",
    authorityName: "Gujarat Commissioner of Geology & Mining (ILMS)",
    portalName: "ILMS Portal (All Time Royalty Pass)",
    portalUrl: "https://ilms.gujarat.gov.in",
    passName: "ATR Pass",
    bannerTitle: "Gujarat e-Auction Leases: All movements require an online ATR Pass via ILMS + weighbridge & GPS.",
    bannerBody: "Licensed leaseholders sell sand commercially with valid ILMS All Time Royalty (ATR) passes and GPS-tracked vehicles.",
    mSandBadge: "IS 383 M-Sand • Weighbridge Verified",
    pinRanges: [[360, 396]],
    stockyards: [
      { name: "Ahmedabad (Sabarmati / Mahi)", district: "Ahmedabad", latitude: 23.0225, longitude: 72.5714 },
      { name: "Surat (Tapi Lease)", district: "Surat", latitude: 21.1702, longitude: 72.8311 },
      { name: "Vadodara (Orsang)", district: "Vadodara", latitude: 22.3072, longitude: 73.1812 },
      { name: "Other", district: "Gujarat" }
    ],
    districts: ["Ahmedabad", "Surat", "Vadodara", "Rajkot", "Bharuch", "Anand", "Gandhinagar", "Bhavnagar"]
  }),

  RJ: buildEAuctionPolicy({
    stateCode: "RJ",
    stateName: "Rajasthan",
    region: "West",
    authorityName: "Rajasthan Dept. of Mines & Geology",
    portalName: "RajMines e-Ravanna Portal",
    passName: "e-Ravanna",
    bannerTitle: "Rajasthan 5-Year Bajri e-Auction Leases + Subsidized M-Sand Units.",
    bannerBody: "River sand (Bajri) is supplied by 5-year e-auction leaseholders with mandatory e-Ravanna electronic transit passes.",
    mSandBadge: "Govt Subsidized M-Sand • Industry Status",
    pinRanges: [[301, 345]],
    stockyards: [
      { name: "Jaipur Bajri Depot", district: "Jaipur", latitude: 26.9124, longitude: 75.7873 },
      { name: "Tonk (Banas Lease)", district: "Tonk", latitude: 26.1664, longitude: 75.7885 },
      { name: "Jodhpur Depot", district: "Jodhpur", latitude: 26.2389, longitude: 73.0243 },
      { name: "Other", district: "Rajasthan" }
    ],
    districts: ["Jaipur", "Jodhpur", "Udaipur", "Kota", "Tonk", "Ajmer", "Bikaner", "Bhilwara"]
  }),

  GA: buildEAuctionPolicy({
    stateCode: "GA",
    stateName: "Goa",
    region: "West",
    authorityName: "Goa Directorate of Mines & Geology / CRZ",
    portalName: "Goa DMG & Boat Permit System",
    passName: "DMG Permit",
    bannerTitle: "Goa Regulated Traditional Sand Extraction (Mandovi & Zuari CRZ Zones).",
    bannerBody: "Manual extraction with registered boats is allowed strictly in permitted non-monsoon CRZ zones with DMG transit passes.",
    mSandBadge: "IS 383 M-Sand • Recommended Alternative",
    pinRanges: [[403, 403]],
    stockyards: [
      { name: "Mandovi Permitted Zone", district: "North Goa", latitude: 15.4909, longitude: 73.8278 },
      { name: "Zuari Permitted Zone", district: "South Goa", latitude: 15.4119, longitude: 73.8788 },
      { name: "Other", district: "Goa" }
    ],
    districts: ["North Goa", "South Goa"]
  }),

  UP: buildEAuctionPolicy({
    stateCode: "UP",
    stateName: "Uttar Pradesh",
    region: "North",
    authorityName: "UP Directorate of Geology & Mining (Mine Mitra)",
    portalName: "Mine Mitra Portal (minemitra.up.gov.in)",
    portalUrl: "https://minemitra.up.gov.in",
    passName: "e-MM11",
    bannerTitle: "Uttar Pradesh 5-Year e-Tendering Leases with Mine Mitra e-MM11 Pass & Weighbridge CCTV.",
    bannerBody: "Every commercial river sand dispatch in UP requires a verified e-MM11 transit pass generated via Mine Mitra with GPS tracking.",
    mSandBadge: "IS 383 M-Sand • Direct Commercial Sale",
    pinRanges: [[201, 285]],
    stockyards: [
      { name: "Lucknow Depot", district: "Lucknow", latitude: 26.8467, longitude: 80.9462 },
      { name: "Prayagraj (Yamuna/Ganga)", district: "Prayagraj", latitude: 25.4358, longitude: 81.8463 },
      { name: "Banda (Ken) Lease", district: "Banda", latitude: 25.4752, longitude: 80.3358 },
      { name: "Noida / NCR Hub", district: "Gautam Buddha Nagar", latitude: 28.5355, longitude: 77.391 },
      { name: "Other", district: "Uttar Pradesh" }
    ],
    districts: ["Lucknow", "Gautam Buddha Nagar", "Ghaziabad", "Kanpur Nagar", "Varanasi", "Prayagraj", "Banda", "Agra", "Meerut"]
  }),

  PB: buildEAuctionPolicy({
    stateCode: "PB",
    stateName: "Punjab",
    region: "North",
    authorityName: "Punjab Dept. of Mines & Geology",
    portalName: "Punjab Mines Portal (Public & Commercial Sites)",
    passName: "e-Permit",
    bannerTitle: "Punjab Dual Model: Capped Public Mining Sites & Commercial e-Auction Sites.",
    bannerBody: "Citizens can source sand from Public Mining Sites at capped per-cft rates or order commercial e-Auction lease dispatches.",
    mSandBadge: "IS 383 M-Sand • Commercial Sale",
    pinRanges: [[140, 160]],
    stockyards: [
      { name: "Ludhiana Public Site", district: "Ludhiana", latitude: 30.901, longitude: 75.8573 },
      { name: "Ropar (Sutlej) Lease", district: "Rupnagar", latitude: 30.9661, longitude: 76.5231 },
      { name: "Amritsar Depot", district: "Amritsar", latitude: 31.634, longitude: 74.8723 },
      { name: "Other", district: "Punjab" }
    ],
    districts: ["Ludhiana", "Amritsar", "Jalandhar", "SAS Nagar (Mohali)", "Patiala", "Rupnagar"]
  }),

  HR: buildEAuctionPolicy({
    stateCode: "HR",
    stateName: "Haryana",
    region: "North",
    authorityName: "Haryana Dept. of Mines & Geology",
    portalName: "Haryana Mining Portal (e-Rawaana)",
    passName: "e-Rawaana",
    bannerTitle: "Haryana e-Auction Riverbed & Agri-Land Blocks with Mandatory e-Rawaana Pass.",
    bannerBody: "All Haryana river sand dispatches carry e-Rawaana transit passes with strict inter-state checkpost monitoring.",
    mSandBadge: "IS 383 M-Sand • NCR Ready Supply",
    pinRanges: [[121, 136]],
    stockyards: [
      { name: "Yamunanagar Block", district: "Yamunanagar", latitude: 30.129, longitude: 77.2674 },
      { name: "Gurugram Supply Hub", district: "Gurugram", latitude: 28.4595, longitude: 77.0266 },
      { name: "Faridabad Depot", district: "Faridabad", latitude: 28.4089, longitude: 77.3178 },
      { name: "Other", district: "Haryana" }
    ],
    districts: ["Gurugram", "Faridabad", "Yamunanagar", "Panipat", "Sonipat", "Karnal"]
  }),

  HP: buildEAuctionPolicy({
    stateCode: "HP",
    stateName: "Himachal Pradesh",
    region: "North",
    authorityName: "HP State Forest Dev. Corp. & Industries (Mining)",
    portalName: "HP Mining Online Portal",
    passName: "M-Form e-Pass",
    bannerTitle: "Himachal Pradesh Post-Monsoon Replenishment & Forest Corp. Controlled Leases.",
    bannerBody: "Sand & boulder collection is restricted to approved post-monsoon replenishment zones & Forest Corp. depots.",
    mSandBadge: "Crushed Stone & M-Sand • Year-Round",
    pinRanges: [[171, 177]],
    stockyards: [
      { name: "Baddi / Solan Yard", district: "Solan", latitude: 30.9578, longitude: 76.7914 },
      { name: "Kangra River Zone", district: "Kangra", latitude: 32.0998, longitude: 76.2691 },
      { name: "Other", district: "Himachal Pradesh" }
    ],
    districts: ["Shimla", "Solan", "Kangra", "Mandi", "Una", "Sirmaur"]
  }),

  UK: buildEAuctionPolicy({
    stateCode: "UK",
    stateName: "Uttarakhand",
    region: "North",
    authorityName: "Uttarakhand Forest Dev. Corp. (UKFDC) & Mining Dept.",
    portalName: "UKFDC / e-Ravanna Uttarakhand",
    passName: "UKFDC e-Ravanna",
    bannerTitle: "Uttarakhand Himalayan Replenishment Zones managed via UKFDC & Auctioned Leases.",
    bannerBody: "Dispatches require UKFDC / Mining Dept. e-Ravanna permits strictly within approved post-monsoon seasons.",
    mSandBadge: "Crushed Aggregate & M-Sand • Legal",
    pinRanges: [[244, 263]],
    stockyards: [
      { name: "Haldwani (Gaula) UKFDC", district: "Nainital", latitude: 29.2183, longitude: 79.513 },
      { name: "Dehradun / Haridwar Yard", district: "Dehradun", latitude: 30.3165, longitude: 78.0322 },
      { name: "Other", district: "Uttarakhand" }
    ],
    districts: ["Dehradun", "Haridwar", "Nainital", "Udham Singh Nagar", "Tehri Garhwal"]
  }),

  JK: buildEAuctionPolicy({
    stateCode: "JK",
    stateName: "Jammu & Kashmir",
    region: "North",
    authorityName: "J&K Geology & Mining Dept.",
    portalName: "J&K Mining e-Challan Portal",
    passName: "e-Challan",
    bannerTitle: "J&K e-Auction Blocks with Mandatory e-Challan & Local Permit Support.",
    bannerBody: "All commercial minor mineral blocks carry digital e-Challans.",
    mSandBadge: "IS 383 M-Sand • Year-Round",
    pinRanges: [[180, 194]],
    stockyards: [
      { name: "Jammu (Tawi) Yard", district: "Jammu", latitude: 32.7266, longitude: 74.857 },
      { name: "Srinagar Depot", district: "Srinagar", latitude: 34.0837, longitude: 74.7973 },
      { name: "Other", district: "Jammu & Kashmir" }
    ],
    districts: ["Jammu", "Srinagar", "Kathua", "Samba", "Baramulla", "Anantnag"]
  }),

  MP: buildEAuctionPolicy({
    stateCode: "MP",
    stateName: "Madhya Pradesh",
    region: "Central",
    authorityName: "MP Mineral Resources Dept. (e-Khanij)",
    portalName: "e-Khanij Portal (ekhanij.mp.gov.in)",
    portalUrl: "https://ekhanij.mp.gov.in",
    passName: "e-TP",
    bannerTitle: "Madhya Pradesh Group E-Auction Model with Mandatory e-Khanij e-TP & GPS.",
    bannerBody: "District-level 3-year group lease contractors issue verified e-Khanij electronic Transit Passes (e-TP) for every GPS-tracked load.",
    mSandBadge: "IS 383 M-Sand • Direct E-Commerce",
    pinRanges: [[450, 488]],
    stockyards: [
      { name: "Narmadapuram (Narmada)", district: "Narmadapuram", latitude: 22.747, longitude: 77.727 },
      { name: "Indore Supply Hub", district: "Indore", latitude: 22.7196, longitude: 75.8577 },
      { name: "Jabalpur Depot", district: "Jabalpur", latitude: 23.1815, longitude: 79.9864 },
      { name: "Bhopal Yard", district: "Bhopal", latitude: 23.2599, longitude: 77.4126 },
      { name: "Other", district: "Madhya Pradesh" }
    ],
    districts: ["Bhopal", "Indore", "Jabalpur", "Gwalior", "Narmadapuram", "Ujjain", "Rewa"]
  }),

  CG: buildEAuctionPolicy({
    stateCode: "CG",
    stateName: "Chhattisgarh",
    region: "Central",
    authorityName: "Chhattisgarh Directorate of Geology & Mining",
    portalName: "Khanij Online CG (e-Transit Pass)",
    passName: "CG e-TP",
    bannerTitle: "Chhattisgarh Reverse-Auction / Panchayat Sand Ghats with Strict e-Transit Passes.",
    bannerBody: "Sand ghats operate under reverse-auction/lottery price caps with Gram Panchayat revenue sharing and online e-TP verification.",
    mSandBadge: "IS 383 M-Sand • Direct Commercial Sale",
    pinRanges: [[490, 497]],
    stockyards: [
      { name: "Raipur (Mahanadi)", district: "Raipur", latitude: 21.2514, longitude: 81.6296 },
      { name: "Bilaspur Ghat", district: "Bilaspur", latitude: 22.0797, longitude: 82.1409 },
      { name: "Durg Depot", district: "Durg", latitude: 21.1904, longitude: 81.2849 },
      { name: "Other", district: "Chhattisgarh" }
    ],
    districts: ["Raipur", "Bilaspur", "Durg", "Korba", "Raigarh", "Bastar"]
  }),

  BR: buildEAuctionPolicy({
    stateCode: "BR",
    stateName: "Bihar",
    region: "East",
    authorityName: "Bihar Mines & Geology Dept. (BSMC)",
    portalName: "Bihar Mines e-Challan & K-License Stockists",
    passName: "K-License e-Challan",
    bannerTitle: "Bihar Cluster E-Auction & K-License Stockists (Sone, Ganga & Kiul Rivers).",
    bannerBody: "Commercial sand resale in Bihar is strictly permitted for valid K-License stockists & cluster leaseholders issuing e-Challans.",
    mSandBadge: "IS 383 M-Sand • Unlicensed Yard Option",
    pinRanges: [[800, 855]],
    stockyards: [
      { name: "Patna K-License Yard", district: "Patna", latitude: 25.5941, longitude: 85.1376 },
      { name: "Koilwar (Sone) Ghat", district: "Bhojpur", latitude: 25.5736, longitude: 84.797 },
      { name: "Gaya (Phalgu/Kiul)", district: "Gaya", latitude: 24.7914, longitude: 85.0002 },
      { name: "Other", district: "Bihar" }
    ],
    districts: ["Patna", "Bhojpur", "Gaya", "Muzaffarpur", "Bhagalpur", "Darbhanga", "Purnia"],
    regLabel: "Bihar K-License / Cluster Lease Reg ID *",
    regPlaceholder: "e.g. BR-KLIC-2026-3081"
  }),

  OD: buildEAuctionPolicy({
    stateCode: "OD",
    stateName: "Odisha",
    region: "East",
    authorityName: "Odisha Directorate of Mines (i3MS)",
    portalName: "i3MS Portal (i3ms.orissaminerals.gov.in)",
    passName: "i3MS e-TP",
    bannerTitle: "Odisha 5-Year Sairat Auctions tracked through i3MS Electronic Transit Passes.",
    bannerBody: "Approved Sairat leaseholders & Tahasil depots issue i3MS e-TP passes for compliant river sand transport.",
    mSandBadge: "IS 383 M-Sand • Commercial Sale",
    pinRanges: [[751, 770]],
    stockyards: [
      { name: "Cuttack (Mahanadi Sairat)", district: "Cuttack", latitude: 20.4625, longitude: 85.883 },
      { name: "Bhubaneswar Kuakhai", district: "Khordha", latitude: 20.2961, longitude: 85.8245 },
      { name: "Sambalpur Sairat", district: "Sambalpur", latitude: 21.4669, longitude: 83.9812 },
      { name: "Other", district: "Odisha" }
    ],
    districts: ["Khordha", "Cuttack", "Sambalpur", "Ganjam", "Puri", "Sundargarh", "Balasore"],
    regLabel: "Odisha i3MS / Sairat Lease ID *",
    regPlaceholder: "e.g. OD-I3MS-SAIRAT-512"
  }),

  JH: {
    stateCode: "JH",
    stateName: "Jharkhand",
    region: "East",
    policyModel: "STATE_MONOPOLY_PORTAL",
    canSellRiverSandDirectly: false,
    isRiverSandFree: false,
    mSandHighlightBadge: "IS 383 M-Sand • Direct E-Commerce Sale",
    riverTabTitle: "River Sand (JSMDC)",
    riverTabBadge: "JSMDC Online",
    authorityName: "Jharkhand State Mineral Dev. Corp. (JSMDC)",
    portalName: "JSMDC Sand Portal (jsmdc.in)",
    portalUrl: "https://www.jsmdc.in",
    complianceBadge: "Jharkhand JSMDC Cat-2 State Control Policy",
    complianceBannerTitle:
      "Commercial Category-2 sand ghats are managed directly by JSMDC with online booking & JIMMS challans.",
    complianceBannerBody:
      "Etukas provides verified JIMMS-registered transport for your JSMDC ghat booking or direct commercial M-Sand / P-Sand delivery.",
    sandCostDisplayLabel: "Paid on JSMDC Portal (Category-2 Govt Rate)",
    sandCostShortBadge: "Paid via JSMDC",
    sandCostInvoiceLabel: "Sand Cost (Paid directly on JSMDC Portal)",
    sandCostInvoiceNote: "Commercial Cat-2 sand billed directly by JSMDC",
    orderIdLabel: "JSMDC Booking / JIMMS Challan ID *",
    orderIdPlaceholder: "e.g. JSMDC-2026-19044",
    primaryFlowButtonLabel: "Book JSMDC Transport",
    assistedFlowTitle: "Assisted JSMDC Cat-2 Portal Booking",
    assistedFlowDescription:
      "Request dispatch assistance for JSMDC Category-2 commercial sand ghats or Category-1 local Gram Panchayat allotments.",
    assistedFlowButtonLabel: "Request JSMDC Assistance",
    requiresAis140GpsAndHsrp: false,
    enforceIntraStateGeoFence: false,
    pinRanges: [[813, 835]],
    stockyards: [
      { name: "Ranchi JSMDC Stockyard", district: "Ranchi", latitude: 23.3441, longitude: 85.3096 },
      { name: "Dhanbad Barakar Ghat", district: "Dhanbad", latitude: 23.7957, longitude: 86.4304 },
      { name: "Jamshedpur Subarnarekha", district: "East Singhbhum", latitude: 22.8046, longitude: 86.2029 },
      { name: "Other", district: "Jharkhand" }
    ],
    riverSandTypes: [
      { id: "jsmdc_subarnarekha", label: "JSMDC Subarnarekha River Sand (Coarse)", useCase: "RCC & General Construction" },
      { id: "jsmdc_barakar", label: "JSMDC Barakar / Damodar Sand (Fine)", useCase: "Plastering & Brickwork" }
    ],
    districts: ["Ranchi", "East Singhbhum", "Dhanbad", "Bokaro", "Hazaribagh", "Deoghar", "Giridih"],
    partnerModeBTitle: "2. Offer JSMDC River Sand Transport",
    partnerModeBSubtitle: "For JIMMS / JSMDC Registered Fleet Owners",
    partnerModeBDescription:
      "Transport-only from JSMDC Category-2 commercial stockyards with valid JIMMS transit pass.",
    partnerRegistrationLabel: "JIMMS / JSMDC Transporter ID *",
    partnerRegistrationPlaceholder: "e.g. JSMDC-JIMMS-7741",
    partnerSandCostPolicyNote:
      "Jharkhand JSMDC manages commercial Cat-2 ghats directly via online booking.",
    monsoonBaselineNote: NATIONAL_SAND_BASELINE_NOTE
  },

  WB: buildEAuctionPolicy({
    stateCode: "WB",
    stateName: "West Bengal",
    region: "East",
    authorityName: "WBMDTCL & District Land / Mining Authorities",
    portalName: "WBMDTCL Online Portal (e-Challan)",
    passName: "WB e-Challan",
    bannerTitle: "West Bengal WBMDTCL & District e-Auction Sand Blocks with Online e-Challan.",
    bannerBody: "Sand blocks are supplied through WBMDTCL & district e-auctions with mandatory online e-Challans.",
    mSandBadge: "IS 383 M-Sand • Commercial Sale",
    pinRanges: [[700, 743]],
    stockyards: [
      { name: "Burdwan (Damodar) WBMDTCL", district: "Purba Bardhaman", latitude: 23.2324, longitude: 87.8615 },
      { name: "Bankura Sand Block", district: "Bankura", latitude: 23.2313, longitude: 87.0784 },
      { name: "Kolkata Transit Yard", district: "Kolkata", latitude: 22.5726, longitude: 88.3639 },
      { name: "Other", district: "West Bengal" }
    ],
    districts: ["Kolkata", "Howrah", "North 24 Parganas", "South 24 Parganas", "Purba Bardhaman", "Bankura", "Paschim Medinipur", "Siliguri / Darjeeling"],
    regLabel: "WBMDTCL / District Lease e-Challan ID *",
    regPlaceholder: "e.g. WBMDTCL-2026-4402"
  }),

  AS: buildNortheastPolicy({
    stateCode: "AS",
    stateName: "Assam",
    region: "Northeast",
    authorityName: "Assam Forest Dept. & Mining Mahals",
    portalName: "Assam e-Tendering / Digital Forest Transit Pass",
    pinRanges: [[781, 788]],
    stockyards: [
      { name: "Guwahati (Brahmaputra Mahal)", district: "Kamrup Metropolitan", latitude: 26.1445, longitude: 91.7362 },
      { name: "Jorhat Mahal", district: "Jorhat", latitude: 26.7509, longitude: 94.2037 },
      { name: "Silchar Barak Yard", district: "Cachar", latitude: 24.8333, longitude: 92.7789 },
      { name: "Other", district: "Assam" }
    ]
  }),
  ML: buildNortheastPolicy({
    stateCode: "ML",
    stateName: "Meghalaya",
    region: "Northeast",
    authorityName: "Meghalaya Forest Dept. & Autonomous District Councils (ADC)",
    portalName: "Meghalaya ADC / Mining Permit Desk",
    pinRanges: [[793, 794]],
    stockyards: [
      { name: "Shillong Permit Yard", district: "East Khasi Hills", latitude: 25.5788, longitude: 91.8933 },
      { name: "Other", district: "Meghalaya" }
    ]
  }),
  TR: buildNortheastPolicy({
    stateCode: "TR",
    stateName: "Tripura",
    region: "Northeast",
    authorityName: "Tripura Forest & Industries Dept.",
    portalName: "Tripura Mining / Forest Transit Pass",
    pinRanges: [[799, 799]],
    stockyards: [
      { name: "Agartala Yard", district: "West Tripura", latitude: 23.8315, longitude: 91.2868 },
      { name: "Other", district: "Tripura" }
    ]
  }),
  MN: buildNortheastPolicy({
    stateCode: "MN",
    stateName: "Manipur",
    region: "Northeast",
    authorityName: "Manipur Forest Dept. & Trade/Mining Authority",
    portalName: "Manipur Forest Transit Permit",
    pinRanges: [[795, 795]],
    stockyards: [
      { name: "Imphal Yard", district: "Imphal West", latitude: 24.817, longitude: 93.9368 },
      { name: "Other", district: "Manipur" }
    ]
  }),
  MZ: buildNortheastPolicy({
    stateCode: "MZ",
    stateName: "Mizoram",
    region: "Northeast",
    authorityName: "Mizoram Environment, Forests & ADC Authorities",
    portalName: "Mizoram Minor Mineral Permit",
    pinRanges: [[796, 796]],
    stockyards: [
      { name: "Aizawl Yard", district: "Aizawl", latitude: 23.7271, longitude: 92.7176 },
      { name: "Other", district: "Mizoram" }
    ]
  }),
  NL: buildNortheastPolicy({
    stateCode: "NL",
    stateName: "Nagaland",
    region: "Northeast",
    authorityName: "Nagaland Geology & Mining / Traditional Land Council",
    portalName: "Nagaland Minor Mineral Permit",
    pinRanges: [[797, 798]],
    stockyards: [
      { name: "Dimapur Yard", district: "Dimapur", latitude: 25.9091, longitude: 93.7266 },
      { name: "Other", district: "Nagaland" }
    ]
  }),
  AR: buildNortheastPolicy({
    stateCode: "AR",
    stateName: "Arunachal Pradesh",
    region: "Northeast",
    authorityName: "Arunachal Forest & Geology Dept.",
    portalName: "Arunachal Mining Permit Portal",
    pinRanges: [[790, 792]],
    stockyards: [
      { name: "Itanagar Yard", district: "Papum Pare", latitude: 27.0844, longitude: 93.6053 },
      { name: "Other", district: "Arunachal Pradesh" }
    ]
  }),
  SK: buildNortheastPolicy({
    stateCode: "SK",
    stateName: "Sikkim",
    region: "Northeast",
    authorityName: "Sikkim Mines & Geology / Forest Dept.",
    portalName: "Sikkim Mineral Transit Permit",
    pinRanges: [[737, 737]],
    stockyards: [
      { name: "Gangtok Yard", district: "Gangtok", latitude: 27.3314, longitude: 88.6138 },
      { name: "Other", district: "Sikkim" }
    ]
  }),

  DL: buildEAuctionPolicy({
    stateCode: "DL",
    stateName: "Delhi NCR",
    region: "North",
    authorityName: "NCR Inter-State Transit Compliance (UP e-MM11 / HR e-Rawaana)",
    portalName: "Mine Mitra / Haryana Mining Portal",
    passName: "e-MM11 / e-Rawaana",
    bannerTitle: "Delhi NCR Receives Sand via Approved UP (e-MM11) & Haryana (e-Rawaana) Transit Passes.",
    bannerBody: "All incoming river sand vehicles must carry valid origin state e-MM11 or e-Rawaana passes. Commercial M-Sand is available year-round.",
    mSandBadge: "IS 383 M-Sand • NCR Green Compliant",
    pinRanges: [[110, 110]],
    stockyards: [
      { name: "Okhla / South Delhi Hub", district: "New Delhi", latitude: 28.5355, longitude: 77.2732 },
      { name: "Other", district: "New Delhi" }
    ],
    districts: ["Central Delhi", "East Delhi", "New Delhi", "North Delhi", "South Delhi", "West Delhi"]
  }),

  PY: buildEAuctionPolicy({
    stateCode: "PY",
    stateName: "Puducherry",
    region: "South",
    authorityName: "Puducherry Dept. of Industries & Mines",
    portalName: "Origin State e-Transit / TNSand Permit",
    passName: "Transit Permit",
    bannerTitle: "Puducherry Regulated Mineral Supply & M-Sand Direct Sale.",
    bannerBody: "M-Sand & P-Sand are open for commercial e-commerce delivery; river sand requires valid origin transit passes.",
    mSandBadge: "IS 383 M-Sand • Commercial Sale",
    pinRanges: [[605, 609]],
    stockyards: [
      { name: "Puducherry Yard", district: "Puducherry", latitude: 11.9416, longitude: 79.8083 },
      { name: "Other", district: "Puducherry" }
    ],
    districts: ["Puducherry", "Karaikal", "Yanam", "Mahe"]
  }),

  CH: buildEAuctionPolicy({
    stateCode: "CH",
    stateName: "Chandigarh",
    region: "North",
    authorityName: "UT Administration / Punjab-Haryana Mineral Transit",
    portalName: "Punjab / Haryana e-Transit Pass",
    passName: "e-Permit",
    bannerTitle: "Chandigarh Regulated Supply via Valid Origin State Mining Passes.",
    bannerBody: "River sand deliveries require origin-state e-Permits or choose IS 383 M-Sand directly.",
    mSandBadge: "IS 383 M-Sand • Commercial Sale",
    pinRanges: [[160, 160]],
    stockyards: [
      { name: "Chandigarh Supply Hub", district: "Chandigarh", latitude: 30.7333, longitude: 76.7794 },
      { name: "Other", district: "Chandigarh" }
    ],
    districts: ["Chandigarh"]
  }),

  LA: buildEAuctionPolicy({
    stateCode: "LA",
    stateName: "Ladakh",
    region: "North",
    authorityName: "Ladakh Geology & Mining Dept.",
    portalName: "UT Mineral Permit Desk",
    passName: "Permit Pass",
    bannerTitle: "Ladakh High-Altitude Fragile Ecology Mineral Permits.",
    bannerBody: "Extraction & transport require UT Mines Dept. seasonal permits.",
    mSandBadge: "Crushed Aggregate • Legal Supply",
    pinRanges: [[194, 194]],
    stockyards: [
      { name: "Leh Supply Hub", district: "Leh", latitude: 34.1526, longitude: 77.5771 },
      { name: "Other", district: "Ladakh" }
    ],
    districts: ["Leh", "Kargil"]
  })
};

export const ALL_INDIAN_STATES_LIST: ReadonlyArray<{
  code: IndianStateCode;
  name: string;
}> = Object.values(INDIAN_STATE_SAND_POLICIES)
  .map((cfg) => ({ code: cfg.stateCode, name: cfg.stateName }))
  .sort((a, b) => a.name.localeCompare(b.name));

const STATE_NAME_ALIASES: Array<[RegExp, IndianStateCode]> = [
  [/\b(andhra\s*pradesh|ap)\b/i, "AP"],
  [/\b(telangana|ts|tg)\b/i, "TS"],
  [/\b(tamil\s*nadu|tn)\b/i, "TN"],
  [/\b(karnataka|ka)\b/i, "KA"],
  [/\b(kerala|kl)\b/i, "KL"],
  [/\b(maharashtra|mh)\b/i, "MH"],
  [/\b(gujarat|gj)\b/i, "GJ"],
  [/\b(rajasthan|rj)\b/i, "RJ"],
  [/\b(goa|ga)\b/i, "GA"],
  [/\b(uttar\s*pradesh|up)\b/i, "UP"],
  [/\b(punjab|pb)\b/i, "PB"],
  [/\b(haryana|hr)\b/i, "HR"],
  [/\b(himachal\s*pradesh|hp)\b/i, "HP"],
  [/\b(uttarakhand|uttaranchal|uk|ua)\b/i, "UK"],
  [/\b(jammu\s*&?\s*kashmir|jammu\s*and\s*kashmir|jk|j&k)\b/i, "JK"],
  [/\b(madhya\s*pradesh|mp)\b/i, "MP"],
  [/\b(chhattisgarh|cg)\b/i, "CG"],
  [/\b(bihar|br)\b/i, "BR"],
  [/\b(odisha|orissa|od|or)\b/i, "OD"],
  [/\b(jharkhand|jh)\b/i, "JH"],
  [/\b(west\s*bengal|wb)\b/i, "WB"],
  [/\b(assam|as)\b/i, "AS"],
  [/\b(meghalaya|ml)\b/i, "ML"],
  [/\b(tripura|tr)\b/i, "TR"],
  [/\b(manipur|mn)\b/i, "MN"],
  [/\b(mizoram|mz)\b/i, "MZ"],
  [/\b(nagaland|nl)\b/i, "NL"],
  [/\b(arunachal\s*pradesh|ar)\b/i, "AR"],
  [/\b(sikkim|sk)\b/i, "SK"],
  [/\b(delhi|new\s*delhi|dl)\b/i, "DL"],
  [/\b(puducherry|pondicherry|py)\b/i, "PY"],
  [/\b(chandigarh|ch)\b/i, "CH"],
  [/\b(ladakh|la)\b/i, "LA"]
];

const CITY_DISTRICT_HINTS: Array<[RegExp, IndianStateCode]> = [
  [/\b(hyderabad|secunderabad|gachibowli|warangal|hanumakonda|karimnagar|khammam|nizamabad|nalgonda|mahabubnagar|mancherial|bhadrachalam|suryapet|siddipet|sangareddy|medchal|rangareddy|adilabad|ramagundam|miryalaguda)\b/i, "TS"],
  [/\b(kakinada|rajahmundry|rajamahendravaram|vijayawada|visakhapatnam|vizag|guntur|tirupati|nellore|kurnool|anantapur|kadapa|eluru|ongole|srikakulam|vizianagaram|bhimavaram|tenali|machilipatnam|chittoor|amalapuram|ravulapalem|kovvur|amaravati|karapa|anakapalli)\b/i, "AP"],
  [/\b(chennai|coimbatore|madurai|trichy|tiruchirappalli|salem|vellore|karur|thanjavur|erode|tirunelveli|hosur)\b/i, "TN"],
  [/\b(bengaluru|bangalore|mysuru|mysore|mangaluru|mangalore|hubballi|hubli|belagavi|belgaum|kalaburagi|raichur|mandya|tumakuru)\b/i, "KA"],
  [/\b(kochi|ernakulam|thiruvananthapuram|trivandrum|kozhikode|calicut|thrissur|kollam|kannur|palakkad|kottayam)\b/i, "KL"],
  [/\b(mumbai|pune|nagpur|thane|nashik|aurangabad|sambhajinagar|kolhapur|solapur|navi\s*mumbai)\b/i, "MH"],
  [/\b(ahmedabad|surat|vadodara|baroda|rajkot|gandhinagar|bharuch|bhavnagar|jamnagar)\b/i, "GJ"],
  [/\b(jaipur|jodhpur|udaipur|kota|ajmer|bikaner|bhilwara|tonk)\b/i, "RJ"],
  [/\b(lucknow|noida|greater\s*noida|ghaziabad|kanpur|varanasi|prayagraj|agra|meerut|banda|gorakhpur)\b/i, "UP"],
  [/\b(ludhiana|amritsar|jalandhar|mohali|patiala)\b/i, "PB"],
  [/\b(gurugram|gurgaon|faridabad|panipat|sonipat|yamunanagar|karnal)\b/i, "HR"],
  [/\b(bhopal|indore|jabalpur|gwalior|ujjain|narmadapuram|rewa)\b/i, "MP"],
  [/\b(raipur|bilaspur|durg|bhilai|korba)\b/i, "CG"],
  [/\b(patna|gaya|muzaffarpur|bhagalpur|darbhanga|bhojpur|koilwar)\b/i, "BR"],
  [/\b(bhubaneswar|cuttack|rourkela|sambalpur|puri|berhampur)\b/i, "OD"],
  [/\b(ranchi|jamshedpur|dhanbad|bokaro|hazaribagh)\b/i, "JH"],
  [/\b(kolkata|howrah|siliguri|durgapur|asansol|burdwan|bankura)\b/i, "WB"],
  [/\b(guwahati|silchar|dibrugarh|jorhat|tezpur)\b/i, "AS"],
  [/\b(shillong|agartala|imphal|aizawl|kohima|dimapur|itanagar|gangtok)\b/i, "ML"]
];

export function resolveIndianStateFromPinCode(postalCode?: string | null): IndianStateCode | null {
  const cleaned = (postalCode ?? "").trim();
  if (!/^\d{6}$/.test(cleaned)) return null;
  const prefix = Number.parseInt(cleaned.slice(0, 3), 10);

  // Explicit Puducherry exception (605, 609) vs TN
  if (prefix === 605 || prefix === 607 || prefix === 609) {
    // Only match 605 specifically to PY when state wasn't given? Wait: TN spans 600-643; keep TN priority unless state is PY.
  }

  for (const cfg of Object.values(INDIAN_STATE_SAND_POLICIES)) {
    if (cfg.stateCode === "PY" || cfg.stateCode === "CH") continue;
    for (const [minPrefix, maxPrefix] of cfg.pinRanges) {
      if (prefix >= minPrefix && prefix <= maxPrefix) {
        return cfg.stateCode;
      }
    }
  }
  return null;
}

export function resolveIndianStateCode(input?: {
  state?: string | null;
  postalCode?: string | null;
  city?: string | null;
  district?: string | null;
}): IndianStateCode {
  const rawState = (input?.state ?? "").trim();
  if (rawState) {
    const upper = rawState.toUpperCase();
    if (upper in INDIAN_STATE_SAND_POLICIES) {
      return upper as IndianStateCode;
    }
    for (const [pattern, code] of STATE_NAME_ALIASES) {
      if (pattern.test(rawState)) {
        return code;
      }
    }
  }

  const fromPin = resolveIndianStateFromPinCode(input?.postalCode);
  if (fromPin) return fromPin;

  const locationText = `${input?.city ?? ""} ${input?.district ?? ""}`.trim();
  if (locationText) {
    for (const [pattern, code] of CITY_DISTRICT_HINTS) {
      if (pattern.test(locationText)) {
        return code;
      }
    }
  }

  return "AP";
}

export function getStateSandPolicy(
  input?:
    | IndianStateCode
    | {
        state?: string | null;
        postalCode?: string | null;
        city?: string | null;
        district?: string | null;
      }
): StateSandPolicyConfig {
  if (typeof input === "string") {
    return INDIAN_STATE_SAND_POLICIES[input] ?? INDIAN_STATE_SAND_POLICIES.AP;
  }
  const code = resolveIndianStateCode(input);
  return INDIAN_STATE_SAND_POLICIES[code] ?? INDIAN_STATE_SAND_POLICIES.AP;
}
