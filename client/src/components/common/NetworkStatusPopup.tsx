import { useCallback, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { RefreshCw, WifiOff, X } from "lucide-react";
import { API_BASE } from "../../services/api";
import {
  checkApiConnectivity,
  NETWORK_ERROR_EVENT,
  NETWORK_RECOVERED_EVENT
} from "../../lib/networkStatus";

/**
 * Unified Etukas-themed small network retry popup shared by both
 * Customer Marketplace and Partner Hub / Dashboard.
 */
export function NetworkStatusPopup() {
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState<boolean>(() =>
    typeof navigator !== "undefined" ? navigator.onLine === false : false
  );
  const [isRetrying, setIsRetrying] = useState(false);
  const [retryFeedback, setRetryFeedback] = useState<string | null>(null);

  const handleRecovered = useCallback(() => {
    setIsOpen(false);
    setRetryFeedback(null);
    setIsRetrying(false);
    void queryClient.refetchQueries({ type: "active" });
  }, [queryClient]);

  useEffect(() => {
    const onOffline = () => {
      setRetryFeedback(null);
      setIsOpen(true);
    };
    const onOnline = () => {
      handleRecovered();
    };
    const onNetworkError = () => {
      setRetryFeedback(null);
      setIsOpen(true);
    };
    const onNetworkRecovered = () => {
      setIsOpen((prev) => {
        if (prev) {
          setRetryFeedback(null);
          setIsRetrying(false);
        }
        return false;
      });
    };

    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    window.addEventListener(NETWORK_ERROR_EVENT, onNetworkError);
    window.addEventListener(NETWORK_RECOVERED_EVENT, onNetworkRecovered);
    return () => {
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
      window.removeEventListener(NETWORK_ERROR_EVENT, onNetworkError);
      window.removeEventListener(NETWORK_RECOVERED_EVENT, onNetworkRecovered);
    };
  }, [handleRecovered]);

  const handleRetry = async () => {
    setIsRetrying(true);
    setRetryFeedback(null);
    const connected = await checkApiConnectivity(`${API_BASE}/health`);
    setIsRetrying(false);
    if (connected) {
      handleRecovered();
    } else {
      setRetryFeedback("Still offline. Please check your mobile data or Wi-Fi and try again.");
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/45 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="etukas-network-popup-title"
    >
      <div className="relative w-full max-w-xs rounded-2xl border border-gray-200 bg-white p-5 text-center shadow-2xl sm:max-w-sm">
        <button
          type="button"
          onClick={() => setIsOpen(false)}
          aria-label="Dismiss network message"
          className="absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-full text-gray-400 transition hover:bg-gray-100 hover:text-gray-700"
        >
          <X size={16} />
        </button>

        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-etukas-pink text-etukas-red">
          <WifiOff size={24} strokeWidth={2.2} />
        </div>

        <h2
          id="etukas-network-popup-title"
          className="mt-3.5 text-base font-extrabold text-etukas-black"
        >
          No Internet Connection
        </h2>

        <p className="mt-1.5 text-xs leading-relaxed text-gray-600">
          Network problem detected. Turn on mobile data or Wi-Fi and tap Retry.
        </p>

        {retryFeedback ? (
          <p className="mt-2.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-semibold text-red-700">
            {retryFeedback}
          </p>
        ) : null}

        <div className="mt-4 flex flex-col gap-2">
          <button
            type="button"
            onClick={() => void handleRetry()}
            disabled={isRetrying}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-etukas-red px-4 py-2.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-red-700 active:scale-[0.98] disabled:opacity-60"
          >
            <RefreshCw size={15} className={isRetrying ? "animate-spin" : ""} />
            <span>{isRetrying ? "Checking connection..." : "Retry"}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsOpen(false)}
            className="min-h-[38px] w-full rounded-xl border border-gray-200 bg-white px-4 py-2 text-xs font-bold text-gray-600 transition hover:bg-gray-50"
          >
            Dismiss
          </button>
        </div>
      </div>
    </div>
  );
}
