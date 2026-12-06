import { useEffect } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  LocateFixed,
  MapPin,
  Navigation,
  Store,
  Truck,
  X
} from "lucide-react";
import type { GpsFailureReason } from "./gpsLocation";

type GpsLocationPromptModalProps = {
  isOpen: boolean;
  failureReason: GpsFailureReason;
  isRetrying: boolean;
  retryError: string | null;
  detectedCity: string | null;
  onRetryGps: () => void;
  onChooseManual: () => void;
  onDismiss: () => void;
};

function getReasonGuidance(reason: GpsFailureReason): {
  title: string;
  body: string;
} {
  switch (reason) {
    case "permission_denied":
      return {
        title: "Location permission is currently blocked",
        body: "Allow location access in your browser or phone app permissions, then tap Enable GPS & Retry."
      };
    case "unsupported":
      return {
        title: "GPS detection isn't available here",
        body: "Your current browser does not expose device GPS. You can set your site location manually."
      };
    case "timeout":
      return {
        title: "Device GPS took too long to respond",
        body: "Turn on Location Services / High-Accuracy GPS on your device, then tap Enable GPS & Retry."
      };
    case "gps_off":
    default:
      return {
        title: "Device GPS appears to be turned off",
        body: "Turn on Location / GPS on your phone or laptop so Etukas can detect your site automatically."
      };
  }
}

export function GpsLocationPromptModal({
  isOpen,
  failureReason,
  isRetrying,
  retryError,
  detectedCity,
  onRetryGps,
  onChooseManual,
  onDismiss
}: GpsLocationPromptModalProps) {
  useEffect(() => {
    if (!isOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onDismiss();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onDismiss]);

  if (!isOpen) {
    return null;
  }

  const guidance = getReasonGuidance(failureReason);

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gps-prompt-title"
      aria-describedby="gps-prompt-description"
    >
      {/* Backdrop */}
      <div
        className="gps-modal-backdrop fixed inset-0 bg-black/55 backdrop-blur-xs"
        onClick={onDismiss}
        aria-hidden="true"
      />

      {/* Modal Panel */}
      <div className="gps-modal-panel relative z-10 w-full max-w-md overflow-hidden rounded-t-3xl border border-gray-200/90 bg-white pb-safe shadow-2xl sm:rounded-3xl">
        {/* Top Accent Header */}
        <div className="relative border-b border-etukas-red/15 bg-gradient-to-br from-etukas-pink via-white to-orange-50/70 px-5 pb-5 pt-6 sm:px-6">
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Close GPS prompt"
            className="focus-ring absolute right-3.5 top-3.5 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-gray-500 shadow-xs transition hover:bg-gray-100 hover:text-gray-800"
          >
            <X size={17} />
          </button>

          <div className="flex items-start gap-3.5 pr-7">
            <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-etukas-red text-white shadow-md shadow-etukas-red/25">
              <LocateFixed size={22} aria-hidden="true" />
              <span
                aria-hidden="true"
                className="absolute -right-1 -top-1 flex h-3.5 w-3.5"
              >
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-orange-400 opacity-75 motion-reduce:hidden" />
                <span className="relative inline-flex h-3.5 w-3.5 rounded-full border-2 border-white bg-orange-500" />
              </span>
            </div>

            <div className="min-w-0">
              <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-etukas-red ring-1 ring-etukas-red/20">
                Location Access
              </span>
              <h2
                id="gps-prompt-title"
                className="mt-1.5 text-lg font-black tracking-tight text-etukas-black sm:text-xl"
              >
                Enable GPS for a Better Experience
              </h2>
            </div>
          </div>

          <p
            id="gps-prompt-description"
            className="mt-3 text-xs leading-relaxed text-gray-600 sm:text-sm"
          >
            Turn on your device GPS so Etukas can automatically detect your site, connect you with nearby building material suppliers, and show accurate delivery distances.
          </p>
        </div>

        {/* Body Content */}
        <div className="space-y-4 px-5 py-5 sm:px-6">
          {/* Benefit Pills */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div className="flex items-center gap-2.5 rounded-2xl border border-gray-200/80 bg-gray-50/75 p-2.5 sm:flex-col sm:items-start sm:gap-1.5 sm:p-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-etukas-pink text-etukas-red">
                <Store size={15} aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-extrabold text-etukas-black">Nearby Suppliers</p>
                <p className="text-[10px] leading-snug text-gray-500">
                  Discover local stores in your service area
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 rounded-2xl border border-gray-200/80 bg-gray-50/75 p-2.5 sm:flex-col sm:items-start sm:gap-1.5 sm:p-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-etukas-pink text-etukas-red">
                <Truck size={15} aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-extrabold text-etukas-black">Delivery Distance</p>
                <p className="text-[10px] leading-snug text-gray-500">
                  See realistic availability &amp; distance km
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 rounded-2xl border border-gray-200/80 bg-gray-50/75 p-2.5 sm:flex-col sm:items-start sm:gap-1.5 sm:p-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-etukas-pink text-etukas-red">
                <Navigation size={15} aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-extrabold text-etukas-black">Auto Site Pin</p>
                <p className="text-[10px] leading-snug text-gray-500">
                  Skip manual area entry every visit
                </p>
              </div>
            </div>
          </div>

          {/* Dynamic Status / Guidance Banner */}
          {detectedCity ? (
            <div
              role="status"
              className="flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs font-bold text-etukas-green"
            >
              <CheckCircle2 size={17} className="shrink-0" aria-hidden="true" />
              <span>Location detected: {detectedCity}. Updating your marketplace...</span>
            </div>
          ) : (
            <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200/90 bg-amber-50/70 px-3.5 py-3">
              <AlertCircle
                size={16}
                className="mt-0.5 shrink-0 text-amber-700"
                aria-hidden="true"
              />
              <div className="min-w-0 text-xs">
                <p className="font-extrabold text-amber-950">{guidance.title}</p>
                <p className="mt-0.5 leading-relaxed text-amber-900/90">
                  {retryError || guidance.body}
                </p>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="space-y-2.5 pt-1">
            {failureReason !== "unsupported" ? (
              <button
                type="button"
                onClick={onRetryGps}
                disabled={isRetrying || Boolean(detectedCity)}
                className="focus-ring flex w-full items-center justify-center gap-2 rounded-xl bg-etukas-red px-4 py-3 text-xs font-black text-white shadow-sm transition hover:bg-red-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70 sm:text-sm"
              >
                {isRetrying ? (
                  <>
                    <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                    <span>Detecting Device GPS...</span>
                  </>
                ) : (
                  <>
                    <LocateFixed size={16} aria-hidden="true" />
                    <span>Enable GPS &amp; Retry</span>
                  </>
                )}
              </button>
            ) : null}

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onChooseManual}
                disabled={isRetrying}
                className="focus-ring flex items-center justify-center gap-1.5 rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-xs font-extrabold text-etukas-black transition hover:border-etukas-red hover:text-etukas-red disabled:opacity-60"
              >
                <MapPin size={14} className="text-etukas-red" aria-hidden="true" />
                <span>Set Manually</span>
              </button>

              <button
                type="button"
                onClick={onDismiss}
                disabled={isRetrying}
                className="focus-ring flex items-center justify-center rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-xs font-bold text-gray-600 transition hover:bg-gray-100 hover:text-gray-900 disabled:opacity-60"
              >
                Maybe Later
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
