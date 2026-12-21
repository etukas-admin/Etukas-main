import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Home,
  Info,
  Mail,
  Menu,
  MessageCircle,
  X
} from "lucide-react";
import { getStoredUser } from "../../../services/api";
import {
  ALL_POLICIES,
  CATEGORY_POLICIES,
  CORE_POLICIES,
  DEFAULT_POLICY_SLUG,
  ETUKAS_LEGAL_CONFIG,
  getPolicyBySlug,
  getPolicyRoutePath,
  type PolicyBlock,
  type PolicyDocument
} from "../data";

type PoliciesCenterPageProps = {
  defaultSlug?: string;
};

const INLINE_LINK_PATTERN =
  /(www\.etukas\.com|https?:\/\/www\.etukas\.com\/?|[a-zA-Z0-9._%+-]+@etukas\.com)/g;

function renderTextWithLinks(text: string): ReactNode[] {
  const parts = text.split(INLINE_LINK_PATTERN);
  return parts.map((part, idx) => {
    if (!part) return null;
    if (part.includes("@etukas.com")) {
      return (
        <a
          key={`${part}-${idx}`}
          href={`mailto:${part}`}
          className="font-medium text-etukas-red underline-offset-2 hover:underline"
        >
          {part}
        </a>
      );
    }
    if (part === "www.etukas.com" || part.startsWith("http")) {
      const href = part.startsWith("http") ? part : `https://${part}`;
      return (
        <a
          key={`${part}-${idx}`}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-etukas-red underline-offset-2 hover:underline"
        >
          {part}
        </a>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function PolicyBlockView({ block }: { block: PolicyBlock }) {
  switch (block.type) {
    case "p":
      return (
        <p className="mb-3.5 text-[15px] leading-[1.75] text-gray-700">
          {renderTextWithLinks(block.text)}
        </p>
      );
    case "bold":
      return (
        <p className="mb-3.5 text-[15px] font-semibold leading-[1.7] text-gray-900">
          {renderTextWithLinks(block.text)}
        </p>
      );
    case "bullets":
      return (
        <ul className="mb-4 list-disc space-y-2 pl-5 text-[15px] leading-[1.7] text-gray-700">
          {block.items.map((item, idx) => (
            <li key={idx}>{renderTextWithLinks(item)}</li>
          ))}
        </ul>
      );
    case "callout": {
      const isWarning = block.tone === "warning";
      return (
        <div
          className={`my-4 flex items-start gap-3 rounded-xl border p-4 ${
            isWarning
              ? "border-amber-200 bg-amber-50/80 text-amber-950"
              : "border-etukas-red/15 bg-etukas-pink/40 text-gray-900"
          }`}
        >
          {isWarning ? (
            <AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-600" />
          ) : (
            <Info size={18} className="mt-0.5 shrink-0 text-etukas-red" />
          )}
          <div className="min-w-0 text-[14px] leading-relaxed">
            <p className="font-bold">{block.title}</p>
            <p className="mt-1 text-gray-700">{renderTextWithLinks(block.text)}</p>
          </div>
        </div>
      );
    }
    default:
      return null;
  }
}

function EtukasWordmark({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2 select-none">
      <img
        src="/etukas-logo.png"
        alt=""
        aria-hidden="true"
        className={compact ? "h-6 w-6 object-contain" : "h-7 w-7 object-contain"}
        onError={(e) => {
          (e.currentTarget as HTMLImageElement).style.display = "none";
        }}
      />
      <span
        className={`font-black tracking-tight text-etukas-black ${
          compact ? "text-[22px]" : "text-[26px]"
        } leading-none`}
      >
        etukas<span className="text-etukas-red">.</span>
      </span>
    </span>
  );
}

type NavListProps = {
  activeSlug: string;
  categoriesOpen: boolean;
  onToggleCategories: () => void;
  onSelectPolicy: () => void;
  backMenuPath: string;
  showDrawerHeader?: boolean;
  onCloseDrawer?: () => void;
};

function PoliciesNavList({
  activeSlug,
  categoriesOpen,
  onToggleCategories,
  onSelectPolicy,
  backMenuPath,
  showDrawerHeader = false,
  onCloseDrawer
}: NavListProps) {
  return (
    <div className="flex h-full flex-col bg-white">
      {showDrawerHeader ? (
        <div className="flex items-center justify-between px-5 py-4">
          <Link to="/" onClick={onSelectPolicy} aria-label="Etukas Home">
            <EtukasWordmark />
          </Link>
          <button
            type="button"
            onClick={onCloseDrawer}
            aria-label="Close policy menu"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-gray-500 transition hover:bg-gray-100 hover:text-gray-900"
          >
            <X size={24} strokeWidth={1.75} />
          </button>
        </div>
      ) : null}

      <Link
        to={backMenuPath}
        onClick={onSelectPolicy}
        className="flex items-center gap-2 border-y border-gray-100 bg-gray-50 px-5 py-3.5 text-[14px] font-semibold text-gray-900 transition hover:bg-gray-100"
      >
        <ArrowLeft size={15} strokeWidth={2.2} />
        <span>Back to main menu</span>
      </Link>

      <nav
        aria-label="Etukas legal and policy navigation"
        className="flex-1 overflow-y-auto px-3 py-4"
      >
        <ul className="space-y-1">
          {CORE_POLICIES.map((doc) => {
            const isActive = doc.slug === activeSlug;
            return (
              <li key={doc.slug}>
                <Link
                  to={getPolicyRoutePath(doc.slug)}
                  onClick={onSelectPolicy}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex min-h-[44px] items-center rounded-lg px-3.5 py-2.5 text-[15px] transition ${
                    isActive
                      ? "bg-gray-100/95 font-medium text-etukas-red"
                      : "text-gray-700 hover:bg-gray-50 hover:text-gray-950"
                  }`}
                >
                  {doc.navLabel}
                </Link>
              </li>
            );
          })}
        </ul>

        <div className="mt-2">
          <button
            type="button"
            onClick={onToggleCategories}
            aria-expanded={categoriesOpen}
            className="flex min-h-[44px] w-full items-center justify-between rounded-lg px-3.5 py-2.5 text-left text-[15px] font-medium text-gray-800 transition hover:bg-gray-50"
          >
            <span>Categories &amp; Services</span>
            {categoriesOpen ? (
              <ChevronDown size={19} className="shrink-0 text-gray-500" />
            ) : (
              <ChevronUp size={19} className="shrink-0 text-gray-500" />
            )}
          </button>

          {categoriesOpen ? (
            <ul className="mt-1 space-y-0.5 pl-4">
              {CATEGORY_POLICIES.map((doc) => {
                const isActive = doc.slug === activeSlug;
                return (
                  <li key={doc.slug}>
                    <Link
                      to={getPolicyRoutePath(doc.slug)}
                      onClick={onSelectPolicy}
                      aria-current={isActive ? "page" : undefined}
                      className={`flex min-h-[44px] items-center justify-between gap-2 rounded-lg px-3.5 py-2 text-[14.5px] transition ${
                        isActive
                          ? "bg-etukas-pink/60 font-medium text-etukas-red"
                          : "text-gray-700 hover:bg-gray-50 hover:text-gray-950"
                      }`}
                    >
                      <span className="truncate">{doc.navLabel}</span>
                      <ChevronRight
                        size={17}
                        className={isActive ? "shrink-0 text-etukas-red" : "shrink-0 text-gray-400"}
                      />
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </div>
      </nav>

      <div className="border-t border-gray-100 px-5 py-3 text-xs text-gray-500">
        Last updated: {ETUKAS_LEGAL_CONFIG.lastUpdated}
      </div>
    </div>
  );
}

export function PoliciesCenterPage({ defaultSlug = DEFAULT_POLICY_SLUG }: PoliciesCenterPageProps) {
  const { slug } = useParams<{ slug?: string }>();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [categoriesOpen, setCategoriesOpen] = useState(true);
  const [tocOpen, setTocOpen] = useState(false);

  const activePolicy: PolicyDocument = useMemo(() => {
    return (
      getPolicyBySlug(slug || defaultSlug) ??
      getPolicyBySlug(DEFAULT_POLICY_SLUG) ??
      ALL_POLICIES[0]
    );
  }, [slug, defaultSlug]);

  const currentIndex = useMemo(
    () => ALL_POLICIES.findIndex((p) => p.slug === activePolicy.slug),
    [activePolicy.slug]
  );
  const prevPolicy = currentIndex > 0 ? ALL_POLICIES[currentIndex - 1] : null;
  const nextPolicy =
    currentIndex >= 0 && currentIndex < ALL_POLICIES.length - 1
      ? ALL_POLICIES[currentIndex + 1]
      : null;

  const isSignedIn = Boolean(getStoredUser());
  const backMenuPath = isSignedIn ? "/account" : "/";

  useEffect(() => {
    window.scrollTo(0, 0);
    setDrawerOpen(false);
    setTocOpen(false);
    if (activePolicy.group === "categories") {
      setCategoriesOpen(true);
    }
    document.title = `${activePolicy.title} | Etukas Policies`;
  }, [activePolicy.slug, activePolicy.group, activePolicy.title]);

  useEffect(() => {
    if (!drawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setDrawerOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [drawerOpen]);

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate(backMenuPath);
    }
  };

  const handleJumpToSection = (sectionId: string) => {
    setTocOpen(false);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const lastUpdatedText = activePolicy.lastUpdated ?? ETUKAS_LEGAL_CONFIG.lastUpdated;

  return (
    <div className="min-h-screen bg-white text-etukas-black">
      {/* Top App Bar (matches Zomato pattern: ← Policy Title) */}
      <header className="sticky top-0 z-30 border-b border-gray-200 bg-white">
        <div className="mx-auto flex h-14 max-w-[1400px] items-center gap-2 px-2 sm:px-4">
          <button
            type="button"
            onClick={handleBack}
            aria-label="Go back"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-gray-800 transition hover:bg-gray-100"
          >
            <ArrowLeft size={21} strokeWidth={2} />
          </button>
          <span className="truncate text-[17px] font-semibold tracking-tight text-gray-900">
            {activePolicy.title}
          </span>
        </div>
      </header>

      {/* Brand Bar (☰ Etukas) */}
      <div className="sticky top-14 z-20 border-b border-gray-100 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-[1400px] items-center gap-2 px-3 sm:px-5">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open policy menu"
            aria-expanded={drawerOpen}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-gray-900 transition hover:bg-gray-100 lg:hidden"
          >
            <Menu size={24} strokeWidth={2.2} />
          </button>
          <Link to="/policies/guidelines" aria-label="Etukas Policies Center">
            <EtukasWordmark compact />
          </Link>
        </div>
      </div>

      {/* Mobile Slide-Over Drawer */}
      {drawerOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Policies navigation menu">
          <div className="relative z-10 h-full w-[82vw] max-w-[340px] bg-white shadow-2xl">
            <PoliciesNavList
              activeSlug={activePolicy.slug}
              categoriesOpen={categoriesOpen}
              onToggleCategories={() => setCategoriesOpen((prev) => !prev)}
              onSelectPolicy={() => setDrawerOpen(false)}
              backMenuPath={backMenuPath}
              showDrawerHeader
              onCloseDrawer={() => setDrawerOpen(false)}
            />
          </div>
          <button
            type="button"
            aria-label="Close policy menu overlay"
            onClick={() => setDrawerOpen(false)}
            className="flex-1 bg-black/45 backdrop-blur-[1px]"
          />
        </div>
      ) : null}

      {/* Main Layout: Desktop Persistent Sidebar + Reading Surface */}
      <div className="mx-auto flex max-w-[1400px] lg:min-h-[calc(100vh-7rem)]">
        <aside className="hidden w-72 shrink-0 border-r border-gray-100 lg:sticky lg:top-28 lg:block lg:h-[calc(100vh-7rem)]">
          <PoliciesNavList
            activeSlug={activePolicy.slug}
            categoriesOpen={categoriesOpen}
            onToggleCategories={() => setCategoriesOpen((prev) => !prev)}
            onSelectPolicy={() => undefined}
            backMenuPath={backMenuPath}
          />
        </aside>

        <main className="min-w-0 flex-1 px-5 pb-16 pt-5 sm:px-8 lg:px-14 lg:pt-8">
          <div className="mx-auto max-w-3xl">
            {/* Breadcrumb Row */}
            <nav aria-label="Breadcrumb" className="mb-5 flex flex-wrap items-center gap-2 text-xs text-gray-500">
              <Link
                to="/policies/guidelines"
                aria-label="Policies home"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-gray-800 transition hover:bg-gray-100"
              >
                <Home size={16} strokeWidth={2.2} fill="currentColor" />
              </Link>
              <ChevronRight size={14} className="text-gray-400" />
              {activePolicy.group === "categories" ? (
                <>
                  <span className="font-medium text-gray-500">Categories &amp; Services</span>
                  <ChevronRight size={14} className="text-gray-400" />
                </>
              ) : null}
              <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-etukas-red">
                {activePolicy.navLabel}
              </span>
            </nav>

            {/* Collapsible "On this page" TOC Dropdown */}
            <div className="mb-7">
              <button
                type="button"
                onClick={() => setTocOpen((prev) => !prev)}
                aria-expanded={tocOpen}
                className="flex min-h-[46px] w-full items-center justify-between rounded-lg bg-gray-100/90 px-4 py-3 text-left text-[14.5px] font-medium text-gray-700 transition hover:bg-gray-200/70"
              >
                <span>On this page</span>
                {tocOpen ? (
                  <ChevronUp size={19} className="shrink-0 text-gray-600" />
                ) : (
                  <ChevronDown size={19} className="shrink-0 text-gray-600" />
                )}
              </button>

              {tocOpen ? (
                <div className="mt-1.5 rounded-lg border border-gray-200 bg-white p-2 shadow-sm">
                  <ul className="divide-y divide-gray-100">
                    {activePolicy.sections.map((section) => (
                      <li key={section.id}>
                        <button
                          type="button"
                          onClick={() => handleJumpToSection(section.id)}
                          className="flex min-h-[42px] w-full items-center px-3 py-2 text-left text-[14px] text-gray-700 transition hover:bg-etukas-pink/40 hover:text-etukas-red"
                        >
                          <span className="mr-2 font-semibold text-gray-500">{section.roman}.</span>
                          <span>{section.heading}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>

            {/* Policy Header */}
            <article>
              <header>
                <h1 className="text-[30px] font-extrabold leading-[1.18] tracking-tight text-gray-950 sm:text-4xl">
                  {activePolicy.title}
                </h1>
                <p className="mt-3 text-[14.5px] italic text-gray-600">
                  Last updated on {lastUpdatedText}
                </p>
              </header>

              {/* Roman-Numeral Sections */}
              {activePolicy.sections.map((section) => (
                <section key={section.id} id={section.id} className="mt-9 scroll-mt-32">
                  <h2 className="mb-3.5 text-[21px] font-bold leading-snug tracking-tight text-gray-950 sm:text-2xl">
                    {section.roman}. {section.heading}
                  </h2>
                  <div>
                    {section.blocks.map((block, idx) => (
                      <PolicyBlockView key={`${section.id}-${idx}`} block={block} />
                    ))}
                  </div>
                </section>
              ))}
            </article>

            {/* Support & Escalation Card */}
            <div className="mt-12 rounded-2xl border border-gray-200 bg-gray-50/80 p-5 sm:p-6">
              <h3 className="text-base font-bold text-gray-950">
                Questions about this policy or an order?
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-gray-600">
                Our support desk can help clarify material guidelines, cancellations, deliveries, or partner compliance.
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new Event("etukas_open_support_chat"))}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-etukas-red px-4 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-red-700"
                >
                  <MessageCircle size={17} />
                  <span>Chat with Etukas Support</span>
                </button>
                <a
                  href={`mailto:${ETUKAS_LEGAL_CONFIG.supportEmail}`}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-800 transition hover:bg-gray-100"
                >
                  <Mail size={17} />
                  <span>Email Support</span>
                </a>
              </div>
            </div>

            {/* Previous / Next Policy Navigation */}
            <nav
              aria-label="Adjacent policies"
              className="mt-8 grid grid-cols-1 gap-3 border-t border-gray-100 pt-6 sm:grid-cols-2"
            >
              {prevPolicy ? (
                <Link
                  to={getPolicyRoutePath(prevPolicy.slug)}
                  className="flex items-center gap-3 rounded-xl border border-gray-200 p-4 transition hover:border-etukas-red/40 hover:bg-etukas-pink/25"
                >
                  <ArrowLeft size={18} className="shrink-0 text-gray-500" />
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">
                      Previous
                    </p>
                    <p className="truncate text-sm font-bold text-gray-900">{prevPolicy.navLabel}</p>
                  </div>
                </Link>
              ) : (
                <div className="hidden sm:block" />
              )}

              {nextPolicy ? (
                <Link
                  to={getPolicyRoutePath(nextPolicy.slug)}
                  className="flex items-center justify-end gap-3 rounded-xl border border-gray-200 p-4 text-right transition hover:border-etukas-red/40 hover:bg-etukas-pink/25"
                >
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">
                      Next
                    </p>
                    <p className="truncate text-sm font-bold text-gray-900">{nextPolicy.navLabel}</p>
                  </div>
                  <ArrowRight size={18} className="shrink-0 text-gray-500" />
                </Link>
              ) : null}
            </nav>
          </div>
        </main>
      </div>
    </div>
  );
}
