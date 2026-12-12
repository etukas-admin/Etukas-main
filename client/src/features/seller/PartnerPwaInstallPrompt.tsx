import { useEffect, useState } from "react";
import { CheckCircle2, Download, Share, Smartphone, X } from "lucide-react";
import {
  OPEN_PARTNER_PWA_INSTALL_EVENT,
  clearPartnerJustRegistered,
  dismissPartnerPwaPopup,
  hasPartnerJustRegistered,
  isPartnerPwaPopupDismissed,
  usePartnerPwa
} from "../../lib/partnerPwa";

interface PartnerPwaInstallPromptProps {
  partnerAccountReady: boolean;
}

export function PartnerPwaInstallPrompt({
  partnerAccountReady
}: PartnerPwaInstallPromptProps) {
  const { canNativeInstall, isStandalone, isInstalled, isIos, installApp } =
    usePartnerPwa();
  const [isOpen, setIsOpen] = useState(false);
  const [guideMode, setGuideMode] = useState<"none" | "ios" | "manual">("none");
  const [isInstalling, setIsInstalling] = useState(false);

  // Auto-show ONLY inside Partner Dashboard once the partner account exists,
  // and ONLY if not already installed/standalone and not recently dismissed
  // (or immediately after registering a new partner account).
  useEffect(() => {
    if (!partnerAccountReady || isStandalone || isInstalled) {
      setIsOpen(false);
      return;
    }

    const shouldShow =
      hasPartnerJustRegistered() || !isPartnerPwaPopupDismissed(7);
    if (!shouldShow) return;

    const timer = window.setTimeout(() => {
      setIsOpen(true);
    }, 650);

    return () => window.clearTimeout(timer);
  }, [partnerAccountReady, isStandalone, isInstalled]);

  // Allow explicit trigger from header / mobile drawer "Install App" button
  useEffect(() => {
    const handleOpen = () => {
      if (isStandalone) return;
      setGuideMode(canNativeInstall ? "none" : isIos ? "ios" : "manual");
      setIsOpen(true);
    };
    window.addEventListener(OPEN_PARTNER_PWA_INSTALL_EVENT, handleOpen);
    return () =>
      window.removeEventListener(OPEN_PARTNER_PWA_INSTALL_EVENT, handleOpen);
  }, [canNativeInstall, isIos, isStandalone]);

  if (!isOpen || isStandalone) return null;

  const handleClose = () => {
    dismissPartnerPwaPopup();
    setIsOpen(false);
  };

  const handleInstall = async () => {
    setIsInstalling(true);
    try {
      const outcome = await installApp();
      if (outcome === "accepted") {
        clearPartnerJustRegistered();
        setIsOpen(false);
      } else if (outcome === "dismissed") {
        dismissPartnerPwaPopup();
        setIsOpen(false);
      } else {
        setGuideMode(outcome === "ios" ? "ios" : "manual");
      }
    } finally {
      setIsInstalling(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center p-3 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="partner-pwa-install-title"
    >
      <div
        className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs"
        onClick={handleClose}
      />

      <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-slate-700/80 bg-slate-900 text-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 bg-slate-950 p-5">
          <div className="flex items-center gap-3">
            <img
              src="/partner-icon-192.png"
              alt="Etukas Partner App"
              className="h-12 w-12 shrink-0 rounded-2xl border border-slate-700 bg-slate-900 object-cover shadow-md"
            />
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-orange-500/20 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-orange-300">
                <Smartphone size={11} /> Partner App
              </span>
              <h3
                id="partner-pwa-install-title"
                className="mt-1 text-base font-extrabold text-white"
              >
                Install Etukas Partner App
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close install app prompt"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <p className="text-xs leading-relaxed text-slate-300 sm:text-sm">
            Install the dedicated <strong className="text-white">Etukas Partner</strong> app on your device for instant one-tap access directly to your Partner Dashboard, orders, and inventory.
          </p>

          <div className="space-y-2 rounded-2xl border border-slate-800 bg-slate-950/70 p-3.5 text-xs text-slate-200">
            <div className="flex items-center gap-2">
              <CheckCircle2 size={14} className="shrink-0 text-emerald-400" />
              <span>Opens directly into Partner Dashboard (no buyer storefront)</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 size={14} className="shrink-0 text-emerald-400" />
              <span>Fast full-screen app experience for order &amp; stock updates</span>
            </div>
          </div>

          {guideMode === "ios" ? (
            <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs leading-relaxed text-amber-100">
              <p className="font-extrabold text-amber-300">
                Install on iPhone / iPad Safari:
              </p>
              <ol className="mt-1.5 list-decimal space-y-1 pl-4">
                <li>
                  Tap the <Share size={12} className="mx-0.5 inline" /> <strong>Share</strong> button in Safari&apos;s toolbar.
                </li>
                <li>
                  Scroll down and tap <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.
                </li>
              </ol>
            </div>
          ) : guideMode === "manual" ? (
            <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs leading-relaxed text-amber-100">
              <p className="font-extrabold text-amber-300">
                Install from your browser menu:
              </p>
              <p className="mt-1">
                Open your browser menu (⋮ / ⋯) and select <strong>Install app</strong> or <strong>Add to Home screen</strong>.
              </p>
            </div>
          ) : null}

          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={() => void handleInstall()}
              disabled={isInstalling}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 px-4 py-3 text-xs font-extrabold text-white shadow-lg shadow-orange-500/25 transition hover:from-orange-600 hover:to-amber-600 disabled:opacity-60 sm:text-sm"
            >
              <Download size={16} />
              <span>{isInstalling ? "Installing..." : "Install App"}</span>
            </button>

            <button
              type="button"
              onClick={handleClose}
              className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-xs font-bold text-slate-300 transition hover:bg-slate-700 sm:text-sm"
            >
              Not Now
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
