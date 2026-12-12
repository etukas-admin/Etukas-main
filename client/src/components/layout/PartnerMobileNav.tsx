import { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useLocation } from "react-router-dom";
import {
  BadgeCheck,
  Building2,
  Download,
  ExternalLink,
  Handshake,
  HelpCircle,
  Home,
  KeyRound,
  LogOut,
  Mail,
  MapPin,
  PlayCircle,
  Sparkles,
  Store as StoreIcon,
  TrendingUp,
  UserRound,
  X
} from "lucide-react";
import {
  getProductImageUrl,
  marketplaceApi,
  type User
} from "../../services/api";
import { isPartnerUser } from "../../lib/authRoles";
import {
  OPEN_PARTNER_PWA_INSTALL_EVENT,
  usePartnerPwa
} from "../../lib/partnerPwa";

interface PartnerMobileNavProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: User | null;
  onLogout: () => void;
  onSwitchToCustomer?: () => void;
  onOpenLoginModal?: () => void;
  onOpenAccount?: () => void;
  onOpenLearnings?: () => void;
}

export function PartnerMobileNav({
  isOpen,
  onClose,
  currentUser,
  onLogout,
  onSwitchToCustomer,
  onOpenLoginModal,
  onOpenAccount,
  onOpenLearnings
}: PartnerMobileNavProps) {
  const location = useLocation();
  const drawerRef = useRef<HTMLDivElement>(null);
  const signedInPartner = isPartnerUser(currentUser);
  const { isStandalone, isInstalled, isPartnerPwa, installApp } = usePartnerPwa();

  const { data: profileData } = useQuery({
    queryKey: ["seller-profile"],
    queryFn: ({ signal }) => marketplaceApi.sellerProfile({ signal }).catch(() => null),
    enabled: signedInPartner && isOpen,
    staleTime: 60 * 1000
  });

  const primaryStore = profileData?.stores?.[0];
  const resolvedStoreImage = primaryStore?.storeImageUrl
    ? getProductImageUrl({ url: primaryStore.storeImageUrl }, undefined, "")
    : "";
  const formattedStoreAddress = primaryStore
    ? [
        primaryStore.addressLine1,
        primaryStore.city,
        primaryStore.state,
        primaryStore.postalCode
      ]
        .filter(Boolean)
        .join(", ")
    : "";

  // Close on route change
  useEffect(() => {
    onClose();
  }, [location.pathname, onClose]);

  // Lock body scroll when drawer is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  // Close on escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen) window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const scrollToSection = (id: string) => {
    onClose();
    setTimeout(() => {
      const element = document.getElementById(id);
      if (element) {
        element.scrollIntoView({ behavior: "smooth" });
      }
    }, 150);
  };

  const handleInstallAppClick = async () => {
    const outcome = await installApp();
    onClose();
    if (outcome === "ios" || outcome === "manual") {
      setTimeout(() => {
        window.dispatchEvent(new Event(OPEN_PARTNER_PWA_INSTALL_EVENT));
      }, 150);
    }
  };

  return (
    <div
      className={`fixed inset-0 z-50 transition-visibility duration-300 ${
        isOpen ? "pointer-events-auto visible" : "pointer-events-none invisible"
      }`}
      aria-hidden={!isOpen}
    >
      {/* Backdrop */}
      <div
        className={`fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-300 ease-in-out ${
          isOpen ? "opacity-100" : "opacity-0"
        }`}
        onClick={onClose}
      />

      {/* Slide-out Drawer */}
      <div
        ref={drawerRef}
        className={`fixed inset-y-0 left-0 flex w-full max-w-xs sm:max-w-sm flex-col bg-slate-900 text-white shadow-2xl transition-transform duration-300 ease-in-out ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950 px-4 py-4">
          <Link
            to={signedInPartner || isPartnerPwa ? "/partner-dashboard" : "/partner-hub"}
            onClick={onClose}
            className="flex items-center gap-2"
          >
            <img
              src="/etukas-partner-logo.png"
              alt="Etukas Partner"
              className="h-9 w-auto object-contain brightness-110"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = "none";
              }}
            />
            <div className="flex flex-col">
              <span className="text-xs font-black tracking-widest text-orange-400 uppercase">
                Partner Network
              </span>
              <span className="text-[10px] text-slate-400">Build • Connect • Grow</span>
            </div>
          </Link>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
            aria-label="Close menu"
          >
            <X size={20} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
          {/* User Status Card */}
          {currentUser ? (
            <div className="rounded-xl border border-orange-500/30 bg-orange-500/10 p-3.5">
              <div className="flex items-center justify-between">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-orange-500 text-white font-bold text-sm">
                    {currentUser.name?.[0] || "P"}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold text-white">
                      {currentUser.name}
                    </div>
                    <div className="text-xs text-orange-300 font-mono">
                      Partner ID: {currentUser.sellerId || "Active"}
                    </div>
                  </div>
                </div>
                <BadgeCheck size={20} className="shrink-0 text-orange-400" />
              </div>
              <div className="mt-3 flex gap-2">
                <Link
                  to="/partner-dashboard"
                  onClick={onClose}
                  className="flex-1 rounded-lg bg-orange-600 px-3 py-2 text-center text-xs font-bold text-white hover:bg-orange-500 transition-colors"
                >
                  Dashboard
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onLogout();
                  }}
                  className="flex items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-red-900/40 hover:text-red-300 transition-colors"
                >
                  <LogOut size={13} />
                  <span>Logout</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-3.5">
              <p className="text-xs font-semibold text-slate-300">
                Sign in to manage your Etukas Partner store, inventory &amp; orders.
              </p>
              <div className={`mt-3 grid gap-2 ${isPartnerPwa ? "grid-cols-1" : "grid-cols-2"}`}>
                {!isPartnerPwa ? (
                  <button
                    type="button"
                    onClick={() => scrollToSection("partner-registration")}
                    className="rounded-lg bg-gradient-to-r from-red-600 to-orange-500 px-3 py-2 text-center text-xs font-bold text-white hover:opacity-95 shadow-md shadow-orange-500/20"
                  >
                    Register Now
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenLoginModal?.();
                  }}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-center text-xs font-semibold text-slate-200 hover:bg-slate-700 transition-colors"
                >
                  Partner Sign In
                </button>
              </div>
            </div>
          )}

          {/* Signed-in Partner Actions: Profile & Account, Learnings, Install App */}
          {signedInPartner ? (
            <div>
              <h4 className="mb-2 px-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Partner Account &amp; Tools
              </h4>
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAccount?.();
                  }}
                  className="flex w-full items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-left transition-colors hover:border-orange-500/40 hover:bg-slate-800"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-orange-500/20 text-orange-400">
                    <UserRound size={17} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-white">
                      <span>Profile &amp; Account</span>
                      <KeyRound size={11} className="text-orange-400" />
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Account details &amp; change password
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenLearnings?.();
                  }}
                  className="flex w-full items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-left transition-colors hover:border-red-500/40 hover:bg-slate-800"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-500/20 text-red-400">
                    <PlayCircle size={17} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-white">Learnings</span>
                      <span className="rounded-full bg-red-500/20 px-2 py-0.5 text-[10px] font-bold text-red-300">
                        YouTube
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Partner training &amp; video guides
                    </div>
                  </div>
                </button>

                {!isStandalone && !isInstalled ? (
                  <button
                    type="button"
                    onClick={() => void handleInstallAppClick()}
                    className="flex w-full items-center gap-3 rounded-xl border border-orange-500/30 bg-gradient-to-r from-orange-500/15 to-amber-500/10 p-3 text-left transition-colors hover:border-orange-400 hover:bg-orange-500/20"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-orange-500 text-white">
                      <Download size={17} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-extrabold text-orange-200">
                        Install Partner App
                      </div>
                      <div className="text-[11px] text-slate-300">
                        Launch Partner Dashboard as an app
                      </div>
                    </div>
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}

          {/* Store Details Card (for Signed-in Partners; replaces "Who Can Partner?") */}
          {signedInPartner ? (
            <div>
              <h4 className="mb-2 px-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Store Details
              </h4>
              <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950/80 p-3 space-y-3">
                <div className="flex items-center gap-3">
                  {resolvedStoreImage ? (
                    <img
                      src={resolvedStoreImage}
                      alt={primaryStore?.name || profileData?.businessName || "Storefront"}
                      className="h-14 w-14 shrink-0 rounded-xl border border-slate-700 object-cover bg-slate-800"
                    />
                  ) : (
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-orange-400">
                      <StoreIcon size={24} />
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Store Name
                    </div>
                    <div className="truncate text-sm font-extrabold text-white">
                      {primaryStore?.name || profileData?.businessName || currentUser?.name}
                    </div>
                    {profileData?.businessName ? (
                      <div className="mt-0.5 truncate text-[11px] text-orange-300">
                        Business: {profileData.businessName}
                      </div>
                    ) : null}
                  </div>
                </div>

                {formattedStoreAddress ? (
                  <div className="flex items-start gap-2 border-t border-slate-800 pt-2.5 text-[11px] leading-relaxed text-slate-300">
                    <MapPin size={13} className="mt-0.5 shrink-0 text-orange-400" />
                    <span className="break-words">{formattedStoreAddress}</span>
                  </div>
                ) : null}

                <Link
                  to="/partner-dashboard?tab=store"
                  onClick={onClose}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/90 px-3 py-2 text-[11px] font-bold text-slate-200 transition-colors hover:border-orange-500/50 hover:text-orange-300"
                >
                  <StoreIcon size={13} />
                  <span>View Store &amp; Location</span>
                </Link>
              </div>
            </div>
          ) : null}

          {/* Partner Hub Landing Nav (only for guests / Partner Hub landing page) */}
          {!signedInPartner && !isPartnerPwa ? (
            <div>
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1 mb-2">
                Partner Hub Navigation
              </h4>
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => scrollToSection("overview")}
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800 hover:text-white transition-colors text-left"
                >
                  <Sparkles size={16} className="text-orange-400" />
                  <span>Overview</span>
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection("categories")}
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800 hover:text-white transition-colors text-left"
                >
                  <Building2 size={16} className="text-orange-400" />
                  <span>Partner Categories</span>
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection("benefits")}
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800 hover:text-white transition-colors text-left"
                >
                  <TrendingUp size={16} className="text-orange-400" />
                  <span>Benefits & Growth</span>
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection("how-it-works")}
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800 hover:text-white transition-colors text-left"
                >
                  <BadgeCheck size={16} className="text-orange-400" />
                  <span>How It Works</span>
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection("stories")}
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800 hover:text-white transition-colors text-left"
                >
                  <Handshake size={16} className="text-orange-400" />
                  <span>Success Stories</span>
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection("faqs")}
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800 hover:text-white transition-colors text-left"
                >
                  <HelpCircle size={16} className="text-orange-400" />
                  <span>Partner FAQs</span>
                </button>
              </div>
            </div>
          ) : null}

          {/* Support Desk */}
          <div className="rounded-xl border border-slate-800 bg-slate-950 p-3.5">
            <div className="text-xs font-semibold text-slate-300">Partner Support Desk</div>
            <a
              href="mailto:partners@etukas.com"
              className="mt-1.5 flex items-center gap-2 text-sm font-bold text-orange-400 hover:text-orange-300"
            >
              <Mail size={14} /> partners@etukas.com
            </a>
            <p className="mt-1 text-[11px] text-slate-400">Mon - Sat, 9:00 AM to 9:00 PM</p>
          </div>
        </div>

        {/* Drawer Footer */}
        <div className="border-t border-slate-800 bg-slate-950 p-4">
          {signedInPartner ? (
            isPartnerPwa ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onLogout();
                }}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/90 px-3.5 py-2.5 text-xs font-bold text-slate-200 hover:bg-red-950/60 hover:text-red-300 transition-colors"
              >
                <LogOut size={16} className="text-orange-400" />
                <span>Sign Out</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  if (onSwitchToCustomer) onSwitchToCustomer();
                  else onLogout();
                }}
                className="flex w-full items-center justify-between rounded-xl border border-slate-700 bg-slate-800/90 px-3.5 py-2.5 text-xs font-bold text-slate-200 hover:bg-slate-700 hover:text-white transition-colors"
              >
                <span className="flex items-center gap-2">
                  <LogOut size={16} className="text-orange-400" />
                  <span>Sign Out for Customer Login</span>
                </span>
                <ExternalLink size={14} className="text-slate-400" />
              </button>
            )
          ) : !isPartnerPwa ? (
            <Link
              to="/"
              onClick={onClose}
              className="flex items-center justify-between rounded-xl border border-slate-700 bg-slate-800/90 px-3.5 py-2.5 text-xs font-bold text-slate-200 hover:bg-slate-700 hover:text-white transition-colors"
            >
              <span className="flex items-center gap-2">
                <Home size={16} className="text-orange-400" />
                <span>Back to Customer Marketplace</span>
              </span>
              <ExternalLink size={14} className="text-slate-400" />
            </Link>
          ) : null}
          <div className="mt-2 text-center text-[10px] text-slate-400">
            Etukas Partner Network &copy; {new Date().getFullYear()}
          </div>
        </div>
      </div>
    </div>
  );
}
