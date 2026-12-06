import { useEffect } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  ClipboardList,
  Compass,
  Factory,
  Handshake,
  HardHat,
  Home,
  Info,
  Layers,
  Mail,
  MapPin,
  MessageSquare,
  Package,
  Search,
  ShieldCheck,
  Sparkles,
  Store,
  Target,
  TrendingUp,
  Truck,
  Users
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { OPEN_SUPPORT_CHAT_EVENT } from "../../components/chat/UserChatWidget";
import { Logo } from "../../components/common/Logo";
import { CustomerSupportPillButton } from "../../components/layout/CustomerSupportPillButton";
import { usePageSeo } from "../../hooks/usePageSeo";
import { createSafeImageHandler, FALLBACK_PRODUCT_IMAGE } from "../../utils/imageFallback";
import {
  ABOUT_AUDIENCE_GROUPS,
  ABOUT_COMMITMENT_ITEMS,
  ABOUT_HOW_IT_WORKS,
  ABOUT_PRODUCT_CATEGORIES,
  ABOUT_SEO,
  ABOUT_STORY_PILLARS,
  ABOUT_STRUCTURED_DATA,
  ABOUT_SUPPLIER_TYPES,
  ABOUT_TRANSPARENCY_NOTE,
  ABOUT_WHY_CHOOSE,
  type AboutAudienceGroup,
  type AboutSupplierType,
  type AboutWhyChooseItem
} from "./aboutData";

function renderAudienceIcon(id: AboutAudienceGroup["id"]) {
  switch (id) {
    case "homeowners":
      return <Home size={18} />;
    case "contractors":
      return <HardHat size={18} />;
    case "professionals":
      return <Building2 size={18} />;
    case "businesses":
      return <Users size={18} />;
    case "suppliers":
      return <Store size={18} />;
  }
}

function renderWhyChooseIcon(id: AboutWhyChooseItem["id"]) {
  switch (id) {
    case "convenience":
      return <Sparkles size={18} />;
    case "choices":
      return <Layers size={18} />;
    case "local":
      return <MapPin size={18} />;
    case "journey":
      return <Building2 size={18} />;
    case "growth":
      return <TrendingUp size={18} />;
  }
}

function renderWorkStepIcon(step: string) {
  switch (step) {
    case "01":
      return <Search size={16} />;
    case "02":
      return <ClipboardList size={16} />;
    case "03":
      return <Handshake size={16} />;
    case "04":
      return <Package size={16} />;
    default:
      return <Truck size={16} />;
  }
}

function renderSupplierIcon(id: AboutSupplierType["id"]) {
  switch (id) {
    case "dealers":
      return <Store size={18} />;
    case "distributors":
      return <Layers size={18} />;
    case "manufacturers":
      return <Factory size={18} />;
    case "local":
      return <MapPin size={18} />;
  }
}

export function AboutUsPage() {
  const navigate = useNavigate();

  usePageSeo({
    title: ABOUT_SEO.title,
    description: ABOUT_SEO.description,
    canonicalPath: ABOUT_SEO.canonicalPath,
    keywords: ABOUT_SEO.keywords,
    structuredData: ABOUT_STRUCTURED_DATA
  });

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate("/");
    }
  };

  const openSupportChat = () => {
    window.dispatchEvent(new Event(OPEN_SUPPORT_CHAT_EVENT));
  };

  const featuredShowcaseCategories = ABOUT_PRODUCT_CATEGORIES.slice(0, 6);
  const firstSixCategories = ABOUT_PRODUCT_CATEGORIES.slice(0, 6);
  const seventhCategory = ABOUT_PRODUCT_CATEGORIES[6];

  return (
    <div className="min-h-screen bg-white text-etukas-black">
      {/* ================= MINIMIZED STICKY HEADER ================= */}
      <header className="sticky top-0 z-30 border-b border-gray-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 lg:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={handleBack}
              aria-label="Go back"
              className="focus-ring flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-gray-800 transition-colors hover:bg-gray-100"
            >
              <ArrowLeft size={20} />
            </button>

            <Link
              to="/"
              aria-label="Etukas Home"
              className="focus-ring flex shrink-0 items-center gap-2 rounded-lg py-1"
            >
              <Logo compact className="h-7 w-7" />
              <span className="hidden text-sm font-black tracking-tight text-etukas-black sm:inline">
                Etukas
              </span>
            </Link>

            <span aria-hidden="true" className="h-4 w-px bg-gray-200" />

            <span className="truncate text-sm font-extrabold text-etukas-black sm:text-base">
              About Etukas
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-4">
            <nav aria-label="Quick navigation" className="hidden items-center gap-5 md:flex">
              <Link
                to="/"
                className="focus-ring rounded px-1 py-1 text-xs font-bold text-gray-600 transition-colors hover:text-etukas-red"
              >
                Home
              </Link>
              <Link
                to="/categories"
                className="focus-ring rounded px-1 py-1 text-xs font-bold text-gray-600 transition-colors hover:text-etukas-red"
              >
                Materials
              </Link>
              <Link
                to="/stores"
                className="focus-ring rounded px-1 py-1 text-xs font-bold text-gray-600 transition-colors hover:text-etukas-red"
              >
                Local Stores
              </Link>
              <Link
                to="/partner-hub"
                className="focus-ring inline-flex items-center gap-1 rounded-full border border-orange-200 bg-orange-50 px-3 py-1.5 text-xs font-extrabold text-orange-700 transition-colors hover:border-orange-300 hover:bg-orange-100"
              >
                <Handshake size={13} />
                <span>Become a Partner</span>
              </Link>
            </nav>

            <CustomerSupportPillButton
              onClick={openSupportChat}
              size={27}
              animateOnLoad={false}
            />
          </div>
        </div>
      </header>

      <main>
        {/* ================= 1. HERO SECTION ================= */}
        <section
          aria-labelledby="about-hero-heading"
          className="border-b border-gray-100 bg-white py-10 sm:py-14 lg:py-16"
        >
          <div className="mx-auto grid max-w-7xl gap-8 px-4 lg:grid-cols-12 lg:items-center lg:gap-12 lg:px-6">
            <div className="space-y-5 lg:col-span-7">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-etukas-red/20 bg-etukas-pink px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-etukas-red">
                  <Building2 size={13} aria-hidden="true" />
                  <span>About Etukas</span>
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-gray-200 bg-gray-50 px-2.5 py-0.5 text-[11px] font-semibold text-gray-600">
                  <MapPin size={11} className="text-etukas-red" aria-hidden="true" />
                  <span>Andhra Pradesh Supplier Network</span>
                </span>
              </div>

              <h1
                id="about-hero-heading"
                className="text-3xl font-black tracking-tight text-etukas-black sm:text-4xl lg:text-5xl lg:leading-[1.12]"
              >
                Building Better.{" "}
                <span className="text-etukas-red">Buying Smarter.</span>{" "}
                Growing Together.
              </h1>

              <div className="space-y-3 text-sm leading-relaxed text-gray-600 sm:text-base">
                <p>
                  Etukas is a digital marketplace designed to simplify the way people discover, source, and purchase building and construction materials.
                </p>
                <p>
                  Whether you are building your dream home, managing a construction project, working as a contractor, or running a building materials business, Etukas brings customers and material suppliers together on one convenient platform.
                </p>
                <p>
                  From essential materials like cement, sand, bricks, blocks, stones, and steel to tiles, paints, and other construction essentials, our goal is to make material sourcing simpler, more accessible, and more convenient.
                </p>
              </div>

              <div className="border-l-4 border-etukas-red bg-gray-50 px-4 py-3 text-sm font-extrabold text-etukas-black sm:text-base">
                One Platform. Multiple Suppliers. Smarter Construction Sourcing.
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to="/categories"
                  className="focus-ring inline-flex items-center gap-2 rounded-xl bg-etukas-red px-5 py-3 text-xs font-extrabold text-white shadow-sm transition hover:bg-red-700 active:scale-[0.99] sm:text-sm"
                >
                  <span>Explore Materials</span>
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>

                <Link
                  to="/partner-hub"
                  className="focus-ring inline-flex items-center gap-2 rounded-xl border border-gray-300 bg-white px-5 py-3 text-xs font-extrabold text-etukas-black transition hover:border-etukas-red hover:text-etukas-red active:scale-[0.99] sm:text-sm"
                >
                  <Handshake size={16} className="text-etukas-red" aria-hidden="true" />
                  <span>Become a Partner</span>
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-3xl border border-gray-200/90 bg-gray-50/80 p-4 shadow-soft sm:p-5">
                <div className="mb-3 flex items-center justify-between px-1">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-gray-500">
                    Construction Essentials
                  </span>
                  <Link
                    to="/products"
                    className="focus-ring text-xs font-bold text-etukas-red hover:underline"
                  >
                    Browse Products &rarr;
                  </Link>
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-2">
                  {featuredShowcaseCategories.map((cat) => (
                    <Link
                      key={cat.id}
                      to={cat.href}
                      className="focus-ring group flex items-center gap-2.5 rounded-2xl border border-gray-200/80 bg-white p-2.5 transition-all hover:-translate-y-0.5 hover:border-etukas-red/40 hover:shadow-sm"
                    >
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gray-50 p-1">
                        <img
                          src={cat.image}
                          alt={cat.title}
                          loading="lazy"
                          onError={createSafeImageHandler(FALLBACK_PRODUCT_IMAGE)}
                          className="h-full w-full object-contain transition-transform duration-200 group-hover:scale-105"
                        />
                      </div>
                      <span className="line-clamp-2 text-xs font-extrabold leading-snug text-etukas-black group-hover:text-etukas-red">
                        {cat.title}
                      </span>
                    </Link>
                  ))}
                </div>

                <p className="mt-3.5 border-t border-gray-200/80 pt-3 text-[11px] leading-relaxed text-gray-500">
                  Independent local suppliers across Andhra Pradesh — building toward smarter construction material access across India.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ================= 2. OUR STORY ================= */}
        <section
          id="our-story"
          aria-labelledby="about-story-heading"
          className="border-b border-gray-100 bg-gray-50/70 py-12 sm:py-16"
        >
          <div className="mx-auto grid max-w-7xl gap-8 px-4 lg:grid-cols-12 lg:items-start lg:gap-12 lg:px-6">
            <div className="space-y-4 lg:col-span-7">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-etukas-red ring-1 ring-gray-200">
                Our Story
              </span>
              <h2
                id="about-story-heading"
                className="text-2xl font-black tracking-tight text-etukas-black sm:text-3xl"
              >
                Why we started Etukas
              </h2>

              <div className="space-y-3.5 text-sm leading-relaxed text-gray-600 sm:text-base">
                <p>
                  Every construction project begins with a plan, but sourcing the right materials often becomes a challenge.
                </p>
                <p>
                  Customers frequently spend time contacting multiple suppliers, checking availability, comparing prices, and coordinating deliveries. At the same time, many local material suppliers have limited opportunities to reach new customers and grow their businesses.
                </p>
                <p className="font-semibold text-etukas-black">
                  We saw an opportunity to make this process easier.
                </p>
                <p>
                  That&apos;s why we started Etukas — to connect people who need construction materials with suppliers who provide them.
                </p>
                <p>
                  We believe that technology can make the construction materials marketplace more accessible, organized, and convenient for everyone.
                </p>
                <p>
                  Operating with a growing supplier network in Andhra Pradesh, what started with a simple idea is growing into a platform with a bigger vision: making construction material sourcing easier for people and businesses across India.
                </p>
              </div>
            </div>

            <div className="space-y-3.5 lg:col-span-5">
              {ABOUT_STORY_PILLARS.map((pillar) => (
                <article
                  key={pillar.id}
                  className="rounded-2xl border border-gray-200/90 bg-white p-5 shadow-xs transition hover:border-etukas-red/30 hover:shadow-sm"
                >
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-etukas-red">
                    {pillar.eyebrow}
                  </span>
                  <h3 className="mt-1 text-base font-extrabold text-etukas-black">
                    {pillar.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-gray-600 sm:text-sm">
                    {pillar.description}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ================= 3. WHAT WE DO ================= */}
        <section
          id="what-we-do"
          aria-labelledby="about-what-we-do-heading"
          className="border-b border-gray-100 bg-white py-12 sm:py-16"
        >
          <div className="mx-auto max-w-7xl px-4 lg:px-6">
            <div className="max-w-3xl space-y-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-etukas-pink px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-etukas-red">
                What We Do
              </span>
              <h2
                id="about-what-we-do-heading"
                className="text-2xl font-black tracking-tight text-etukas-black sm:text-3xl"
              >
                Connecting customers and building material suppliers
              </h2>
              <p className="text-sm leading-relaxed text-gray-600 sm:text-base">
                Etukas connects customers with independent building material suppliers through a single digital marketplace. Our platform helps customers discover construction materials, explore available suppliers, and place their material requirements conveniently.
              </p>
            </div>

            <div className="mt-7">
              <p className="text-xs font-extrabold uppercase tracking-wider text-gray-500">
                We aim to simplify the sourcing process for:
              </p>
              <div className="mt-3 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
                {ABOUT_AUDIENCE_GROUPS.map((group) => (
                  <article
                    key={group.id}
                    className="flex flex-col rounded-2xl border border-gray-200/90 bg-gray-50/70 p-4 transition hover:border-etukas-red/35 hover:bg-white hover:shadow-sm"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-etukas-pink text-etukas-red">
                      {renderAudienceIcon(group.id)}
                    </div>
                    <h3 className="mt-3 text-sm font-extrabold text-etukas-black">
                      {group.label}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-gray-600">
                      {group.detail}
                    </p>
                  </article>
                ))}
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-gray-200 bg-gray-50/80 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <p className="text-xs font-medium text-gray-700 sm:text-sm">
                Our focus is to bring more convenience to construction material discovery and supplier connections.
              </p>
              <Link
                to="/stores"
                className="focus-ring inline-flex shrink-0 items-center gap-1.5 text-xs font-extrabold text-etukas-red hover:underline sm:text-sm"
              >
                <span>Explore Local Stores</span>
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>

        {/* ================= 4. PRODUCT CATEGORIES ================= */}
        <section
          id="product-categories"
          aria-labelledby="about-categories-heading"
          className="border-b border-gray-100 bg-gray-50/70 py-12 sm:py-16"
        >
          <div className="mx-auto max-w-7xl px-4 lg:px-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div className="max-w-2xl space-y-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-etukas-red ring-1 ring-gray-200">
                  What You Can Find on Etukas
                </span>
                <h2
                  id="about-categories-heading"
                  className="text-2xl font-black tracking-tight text-etukas-black sm:text-3xl"
                >
                  Essential construction material categories
                </h2>
                <p className="text-sm leading-relaxed text-gray-600 sm:text-base">
                  We are building a construction materials marketplace covering essential structural, masonry, and finishing supplies.
                </p>
              </div>

              <Link
                to="/categories"
                className="focus-ring inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-xs font-extrabold text-etukas-black transition hover:border-etukas-red hover:text-etukas-red sm:text-sm"
              >
                <span>Browse All Categories</span>
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>

            <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {firstSixCategories.map((category) => (
                <article
                  key={category.id}
                  className="group flex flex-col justify-between rounded-2xl border border-gray-200/90 bg-white p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:border-etukas-red/40 hover:shadow-md"
                >
                  <div>
                    <div className="flex items-center gap-3.5">
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-gray-200/80 bg-gray-50 p-1.5">
                        <img
                          src={category.image}
                          alt={category.title}
                          loading="lazy"
                          onError={createSafeImageHandler(FALLBACK_PRODUCT_IMAGE)}
                          className="h-full w-full object-contain transition-transform duration-200 group-hover:scale-105"
                        />
                      </div>
                      <h3 className="text-base font-extrabold text-etukas-black group-hover:text-etukas-red">
                        {category.title}
                      </h3>
                    </div>

                    <ul className="mt-4 space-y-1.5 border-t border-gray-100 pt-3.5">
                      {category.items.map((item) => (
                        <li
                          key={item}
                          className="flex items-start gap-2 text-xs font-medium text-gray-700 sm:text-sm"
                        >
                          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-etukas-red" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-4 pt-2">
                    <Link
                      to={category.href}
                      className="focus-ring inline-flex items-center gap-1 text-xs font-extrabold text-etukas-red hover:underline"
                    >
                      <span>Explore {category.title}</span>
                      <ArrowRight size={13} aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              ))}

              {seventhCategory ? (
                <article className="group flex flex-col justify-between gap-4 rounded-2xl border border-gray-200/90 bg-white p-5 shadow-xs transition-all hover:border-etukas-red/40 hover:shadow-md sm:col-span-2 sm:flex-row sm:items-center lg:col-span-3">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-gray-200/80 bg-gray-50 p-2">
                      <img
                        src={seventhCategory.image}
                        alt={seventhCategory.title}
                        loading="lazy"
                        onError={createSafeImageHandler(FALLBACK_PRODUCT_IMAGE)}
                        className="h-full w-full object-contain transition-transform duration-200 group-hover:scale-105"
                      />
                    </div>
                    <div>
                      <h3 className="text-base font-extrabold text-etukas-black group-hover:text-etukas-red">
                        {seventhCategory.title}
                      </h3>
                      <ul className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1">
                        {seventhCategory.items.map((item) => (
                          <li
                            key={item}
                            className="flex items-center gap-2 text-xs font-medium text-gray-700 sm:text-sm"
                          >
                            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-etukas-red" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <Link
                    to={seventhCategory.href}
                    className="focus-ring inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-gray-200 bg-gray-50 px-4 py-2 text-xs font-extrabold text-etukas-black transition hover:border-etukas-red hover:bg-etukas-pink hover:text-etukas-red"
                  >
                    <span>View Products</span>
                    <ArrowRight size={13} aria-hidden="true" />
                  </Link>
                </article>
              ) : null}
            </div>

            <div className="mt-6 flex items-start gap-2.5 rounded-2xl border border-gray-200 bg-white px-4 py-3.5 text-xs text-gray-600 sm:items-center sm:text-sm">
              <Info size={16} className="mt-0.5 shrink-0 text-etukas-red sm:mt-0" aria-hidden="true" />
              <p>{ABOUT_TRANSPARENCY_NOTE}</p>
            </div>
          </div>
        </section>

        {/* ================= 5. WHY CHOOSE ETUKAS ================= */}
        <section
          id="why-choose-etukas"
          aria-labelledby="about-why-heading"
          className="border-b border-gray-100 bg-white py-12 sm:py-16"
        >
          <div className="mx-auto max-w-7xl px-4 lg:px-6">
            <div className="max-w-2xl space-y-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-etukas-pink px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-etukas-red">
                Customer &amp; Supplier Value
              </span>
              <h2
                id="about-why-heading"
                className="text-2xl font-black tracking-tight text-etukas-black sm:text-3xl"
              >
                Why Choose Etukas?
              </h2>
            </div>

            <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
              {ABOUT_WHY_CHOOSE.map((benefit, idx) => (
                <article
                  key={benefit.id}
                  className={`flex flex-col rounded-2xl border border-gray-200/90 bg-white p-5 shadow-xs transition hover:border-etukas-red/35 hover:shadow-sm ${
                    idx < 3 ? "lg:col-span-2" : "lg:col-span-3"
                  }`}
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-etukas-pink text-etukas-red">
                    {renderWhyChooseIcon(benefit.id)}
                  </div>
                  <h3 className="mt-3.5 text-base font-extrabold text-etukas-black">
                    {benefit.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-gray-600 sm:text-sm">
                    {benefit.description}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ================= 6. HOW ETUKAS WORKS ================= */}
        <section
          id="how-it-works"
          aria-labelledby="about-how-heading"
          className="border-b border-gray-100 bg-gray-50/70 py-12 sm:py-16"
        >
          <div className="mx-auto max-w-7xl px-4 lg:px-6">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <div className="space-y-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-etukas-red ring-1 ring-gray-200">
                  Simple 5-Step Journey
                </span>
                <h2
                  id="about-how-heading"
                  className="text-2xl font-black tracking-tight text-etukas-black sm:text-3xl"
                >
                  How Etukas Works
                </h2>
              </div>

              <Link
                to="/location"
                className="focus-ring inline-flex items-center gap-1.5 text-xs font-extrabold text-etukas-red hover:underline sm:text-sm"
              >
                <MapPin size={15} aria-hidden="true" />
                <span>Set Your Delivery Location</span>
              </Link>
            </div>

            <ol className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {ABOUT_HOW_IT_WORKS.map((item) => (
                <li
                  key={item.step}
                  className="flex flex-col rounded-2xl border border-gray-200/90 bg-white p-5 shadow-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex h-7 items-center rounded-lg bg-etukas-red px-2.5 text-xs font-black text-white">
                      STEP {item.step}
                    </span>
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-etukas-pink text-etukas-red">
                      {renderWorkStepIcon(item.step)}
                    </span>
                  </div>
                  <h3 className="mt-4 text-sm font-extrabold text-etukas-black sm:text-base">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-gray-600 sm:text-sm">
                    {item.description}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ================= 7 & 8. OUR MISSION & OUR VISION ================= */}
        <div className="border-b border-gray-100 bg-white py-12 sm:py-16">
          <div className="mx-auto max-w-7xl space-y-6 px-4 lg:px-6">
            <div className="grid gap-5 lg:grid-cols-2">
              <section
                id="our-mission"
                aria-labelledby="about-mission-heading"
                className="rounded-3xl border border-gray-200/90 bg-gray-50/70 p-6 sm:p-8"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-etukas-pink text-etukas-red">
                  <Target size={22} aria-hidden="true" />
                </div>
                <span className="mt-4 inline-block text-xs font-extrabold uppercase tracking-wider text-etukas-red">
                  Purpose
                </span>
                <h2
                  id="about-mission-heading"
                  className="mt-1 text-2xl font-black tracking-tight text-etukas-black"
                >
                  Our Mission
                </h2>
                <div className="mt-3 space-y-3 text-sm leading-relaxed text-gray-600 sm:text-base">
                  <p>
                    To simplify construction material sourcing by connecting customers and suppliers through an accessible, convenient, and technology-driven marketplace.
                  </p>
                  <p>
                    We want to reduce the effort involved in finding materials, discovering suppliers, and coordinating construction purchases.
                  </p>
                </div>
              </section>

              <section
                id="our-vision"
                aria-labelledby="about-vision-heading"
                className="rounded-3xl border border-gray-200/90 bg-gray-50/70 p-6 sm:p-8"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-etukas-pink text-etukas-red">
                  <Compass size={22} aria-hidden="true" />
                </div>
                <span className="mt-4 inline-block text-xs font-extrabold uppercase tracking-wider text-etukas-red">
                  Long-Term Direction
                </span>
                <h2
                  id="about-vision-heading"
                  className="mt-1 text-2xl font-black tracking-tight text-etukas-black"
                >
                  Our Vision
                </h2>
                <div className="mt-3 space-y-3 text-sm leading-relaxed text-gray-600 sm:text-base">
                  <p>
                    To build a trusted and accessible construction materials marketplace that connects buyers and suppliers across India.
                  </p>
                  <p>
                    We envision a future where anyone, anywhere in India, can discover the materials they need and connect with the right suppliers through Etukas.
                  </p>
                </div>
              </section>
            </div>

            <div className="flex flex-col gap-3 rounded-2xl border border-etukas-red/20 bg-etukas-pink/45 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3 sm:items-center">
                <MapPin size={18} className="mt-0.5 shrink-0 text-etukas-red sm:mt-0" aria-hidden="true" />
                <p className="text-xs leading-relaxed text-gray-700 sm:text-sm">
                  <strong className="font-extrabold text-etukas-black">
                    Current Footprint:
                  </strong>{" "}
                  Etukas currently operates with a supplier network in Kakinada, East Godavari in Andhra Pradesh and Hyderabad, Telangana while steadily working toward expanding access across India.
                </p>
              </div>
              <Link
                to="/stores"
                className="focus-ring inline-flex shrink-0 items-center gap-1 text-xs font-extrabold text-etukas-red hover:underline"
              >
                <span>View Stores</span>
                <ArrowRight size={13} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>

        {/* ================= 9. SUPPLIER PARTNERSHIPS ================= */}
        <section
          id="supplier-partnerships"
          aria-labelledby="about-partners-heading"
          className="border-b border-gray-100 bg-gray-50/70 py-12 sm:py-16"
        >
          <div className="mx-auto max-w-7xl px-4 lg:px-6">
            <div className="overflow-hidden rounded-3xl bg-slate-950 p-6 text-white shadow-lg sm:p-8 lg:p-10">
              <div className="flex flex-col justify-between gap-6 border-b border-slate-800 pb-6 lg:flex-row lg:items-end">
                <div className="max-w-2xl space-y-3">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-500/20 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-orange-300 ring-1 ring-orange-500/30">
                    <Handshake size={13} aria-hidden="true" />
                    <span>Supplier Partnerships</span>
                  </span>
                  <h2
                    id="about-partners-heading"
                    className="text-2xl font-black tracking-tight text-white sm:text-3xl"
                  >
                    Growing Together with Our Supplier Partners
                  </h2>
                  <p className="text-sm leading-relaxed text-slate-300">
                    Local suppliers are an important part of India&apos;s construction ecosystem. At Etukas, we believe their businesses deserve better digital visibility and more opportunities to grow.
                  </p>
                  <p className="text-sm leading-relaxed text-slate-300">
                    We welcome building material dealers, distributors, manufacturers, and suppliers to become part of our growing marketplace. By bringing suppliers and customers closer, we aim to create opportunities for everyone in the construction ecosystem.
                  </p>
                  <p className="text-sm font-extrabold text-orange-300">
                    Become an Etukas Partner. Grow Your Business with Us.
                  </p>
                </div>

                <Link
                  to="/partner-hub"
                  className="focus-ring inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-orange-500 px-5 py-3 text-xs font-black text-white shadow-md transition hover:bg-orange-600 sm:text-sm"
                >
                  <span>Become a Partner</span>
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </div>

              <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {ABOUT_SUPPLIER_TYPES.map((supplier) => (
                  <article
                    key={supplier.id}
                    className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4"
                  >
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-500/15 text-orange-400">
                      {renderSupplierIcon(supplier.id)}
                    </div>
                    <h3 className="mt-3 text-sm font-extrabold text-white">
                      {supplier.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                      {supplier.description}
                    </p>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ================= 10. OUR COMMITMENT ================= */}
        <section
          id="our-commitment"
          aria-labelledby="about-commitment-heading"
          className="border-b border-gray-100 bg-white py-12 sm:py-16"
        >
          <div className="mx-auto grid max-w-7xl gap-8 px-4 lg:grid-cols-12 lg:items-start lg:gap-12 lg:px-6">
            <div className="space-y-4 lg:col-span-5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-etukas-green ring-1 ring-emerald-200">
                <ShieldCheck size={13} aria-hidden="true" />
                <span>Our Commitment</span>
              </span>
              <h2
                id="about-commitment-heading"
                className="text-2xl font-black tracking-tight text-etukas-black sm:text-3xl"
              >
                Focused on convenience, transparency &amp; customer experience
              </h2>
              <p className="text-sm leading-relaxed text-gray-600 sm:text-base">
                We are committed to continuously improving the Etukas experience across every step of your material search and supplier coordination.
              </p>
              <p className="text-sm font-bold leading-relaxed text-etukas-black sm:text-base">
                We believe trust is built through transparency, clear communication, and consistent service.
              </p>
            </div>

            <div className="space-y-4 lg:col-span-7">
              <div className="rounded-3xl border border-gray-200/90 bg-gray-50/70 p-5 sm:p-6">
                <h3 className="text-sm font-extrabold uppercase tracking-wider text-gray-500">
                  How We Uphold Our Commitment
                </h3>
                <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                  {ABOUT_COMMITMENT_ITEMS.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2.5 rounded-2xl border border-gray-200/80 bg-white p-3.5 text-xs font-bold text-etukas-black sm:text-sm"
                    >
                      <CheckCircle2
                        size={17}
                        className="mt-0.5 shrink-0 text-etukas-green"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <p className="rounded-2xl border border-gray-200 bg-white px-4 py-3 text-xs leading-relaxed text-gray-600">
                {ABOUT_TRANSPARENCY_NOTE}
              </p>
            </div>
          </div>
        </section>

        {/* ================= 11. FINAL CTA ================= */}
        <section
          id="lets-build-together"
          aria-labelledby="about-cta-heading"
          className="bg-white py-12 sm:py-16"
        >
          <div className="mx-auto max-w-7xl px-4 lg:px-6">
            <div className="rounded-3xl border border-etukas-red/20 bg-etukas-pink/50 p-6 text-center shadow-xs sm:p-10 lg:p-12">
              <div className="mx-auto max-w-2xl space-y-4">
                <h2
                  id="about-cta-heading"
                  className="text-2xl font-black tracking-tight text-etukas-black sm:text-3xl"
                >
                  Let&apos;s Build Together
                </h2>
                <div className="space-y-2.5 text-sm leading-relaxed text-gray-700 sm:text-base">
                  <p>
                    Every home, building, and infrastructure project starts with the right materials. Let Etukas help make finding those materials easier.
                  </p>
                  <p>
                    Whether you are looking to buy construction materials or grow your supplier business, there is a place for you at Etukas.
                  </p>
                </div>
                <p className="pt-1 text-sm font-black text-etukas-red sm:text-base">
                  Etukas &ndash; Making Construction Material Sourcing Simpler.
                </p>

                <div className="flex flex-wrap items-center justify-center gap-3 pt-3">
                  <Link
                    to="/categories"
                    className="focus-ring inline-flex items-center gap-2 rounded-xl bg-etukas-red px-5 py-3 text-xs font-black text-white shadow-sm transition hover:bg-red-700 sm:text-sm"
                  >
                    <span>Explore Materials</span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </Link>

                  <Link
                    to="/partner-hub"
                    className="focus-ring inline-flex items-center gap-2 rounded-xl bg-etukas-black px-5 py-3 text-xs font-black text-white shadow-sm transition hover:bg-gray-800 sm:text-sm"
                  >
                    <Handshake size={15} aria-hidden="true" />
                    <span>Become a Partner</span>
                  </Link>

                  <button
                    type="button"
                    onClick={openSupportChat}
                    className="focus-ring inline-flex items-center gap-2 rounded-xl border border-gray-300 bg-white px-5 py-3 text-xs font-extrabold text-etukas-black transition hover:border-etukas-red hover:text-etukas-red sm:text-sm"
                  >
                    <MessageSquare size={15} aria-hidden="true" />
                    <span>Contact Us</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 pt-4 text-xs font-bold text-gray-600">
                  <a
                    href="mailto:support@etukas.com"
                    className="focus-ring inline-flex items-center gap-1.5 rounded hover:text-etukas-red"
                  >
                    <Mail size={14} className="text-etukas-red" aria-hidden="true" />
                    <span>support@etukas.com</span>
                  </a>
                  <a
                    href="mailto:partners@etukas.com"
                    className="focus-ring inline-flex items-center gap-1.5 rounded hover:text-etukas-red"
                  >
                    <Handshake size={14} className="text-orange-600" aria-hidden="true" />
                    <span>partners@etukas.com</span>
                  </a>
                  <Link
                    to="/"
                    className="focus-ring inline-flex items-center gap-1 rounded text-gray-600 hover:text-etukas-red"
                  >
                    <span>Return to Home</span>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
