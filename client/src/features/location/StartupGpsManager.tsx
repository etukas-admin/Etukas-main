import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { BRAND_LOADER_DONE_EVENT } from "../../components/common/BrandLoader";
import { isAdminUser, isPartnerUser } from "../../lib/authRoles";
import { getStoredUser } from "../../services/api";
import { GpsLocationPromptModal } from "./GpsLocationPromptModal";
import {
  detectCurrentGpsLocation,
  hasSeenGpsPrompt,
  markGpsPromptSeen,
  shouldRunStartupGpsOnPath,
  type GpsFailureReason,
  type GpsLocationResult
} from "./gpsLocation";

// Shared across React StrictMode remounts so startup GPS runs once per app session open.
let startupGpsPromise: Promise<GpsLocationResult> | null = null;
let hasHandledStartupResult = false;

export function StartupGpsManager() {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [isPromptOpen, setIsPromptOpen] = useState(false);
  const [failureReason, setFailureReason] = useState<GpsFailureReason>("gps_off");
  const [isRetrying, setIsRetrying] = useState(false);
  const [retryError, setRetryError] = useState<string | null>(null);
  const [detectedCity, setDetectedCity] = useState<string | null>(null);

  const closeTimerRef = useRef<number | null>(null);

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearCloseTimer();
  }, [clearCloseTimer]);

  const invalidateLocationQueries = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ["products"] });
    queryClient.invalidateQueries({ queryKey: ["stores"] });
    queryClient.invalidateQueries({ queryKey: ["technicians"] });
  }, [queryClient]);

  useEffect(() => {
    if (hasHandledStartupResult) {
      return;
    }

    const user = getStoredUser();
    if (isPartnerUser(user) || isAdminUser(user)) {
      return;
    }

    if (!shouldRunStartupGpsOnPath(location.pathname)) {
      return;
    }

    let isMounted = true;
    let loaderFallbackTimer: number | null = null;
    let loaderDoneListener: (() => void) | null = null;

    if (!startupGpsPromise) {
      startupGpsPromise = detectCurrentGpsLocation({ timeoutMs: 7000 });
    }

    const showPromptAfterBrandLoader = (reason: GpsFailureReason) => {
      if (!isMounted || hasSeenGpsPrompt()) {
        return;
      }

      const openModal = () => {
        if (!isMounted || hasSeenGpsPrompt()) {
          return;
        }
        setFailureReason(reason);
        setRetryError(null);
        setDetectedCity(null);
        setIsPromptOpen(true);
      };

      const activeLoader = document.querySelector(".brand-loader");
      if (!activeLoader) {
        openModal();
        return;
      }

      loaderDoneListener = () => {
        if (loaderFallbackTimer !== null) {
          window.clearTimeout(loaderFallbackTimer);
          loaderFallbackTimer = null;
        }
        openModal();
      };

      window.addEventListener(BRAND_LOADER_DONE_EVENT, loaderDoneListener, { once: true });
      loaderFallbackTimer = window.setTimeout(() => {
        if (loaderDoneListener) {
          window.removeEventListener(BRAND_LOADER_DONE_EVENT, loaderDoneListener);
          loaderDoneListener = null;
        }
        openModal();
      }, 1900);
    };

    startupGpsPromise.then((result) => {
      if (!isMounted || hasHandledStartupResult) {
        return;
      }
      hasHandledStartupResult = true;

      if (result.ok) {
        invalidateLocationQueries();
      } else {
        showPromptAfterBrandLoader(result.reason);
      }
    });

    return () => {
      isMounted = false;
      if (loaderDoneListener) {
        window.removeEventListener(BRAND_LOADER_DONE_EVENT, loaderDoneListener);
      }
      if (loaderFallbackTimer !== null) {
        window.clearTimeout(loaderFallbackTimer);
      }
    };
  }, [invalidateLocationQueries, location.pathname]);

  const handleDismiss = useCallback(() => {
    clearCloseTimer();
    markGpsPromptSeen();
    setIsPromptOpen(false);
  }, [clearCloseTimer]);

  const handleChooseManual = useCallback(() => {
    clearCloseTimer();
    markGpsPromptSeen();
    setIsPromptOpen(false);
    navigate("/location");
  }, [clearCloseTimer, navigate]);

  const handleRetryGps = useCallback(async () => {
    setIsRetrying(true);
    setRetryError(null);

    const result = await detectCurrentGpsLocation({ timeoutMs: 8000 });
    setIsRetrying(false);

    if (result.ok) {
      invalidateLocationQueries();
      markGpsPromptSeen();
      setDetectedCity(result.address.city);
      clearCloseTimer();
      closeTimerRef.current = window.setTimeout(() => {
        setIsPromptOpen(false);
        setDetectedCity(null);
      }, 1100);
      return;
    }

    setFailureReason(result.reason);
    setRetryError(
      result.reason === "permission_denied"
        ? "Location access is still blocked in your browser/app settings. Enable permission or set your site manually."
        : "Still unable to detect GPS. Make sure device Location / GPS is switched on, or set your location manually."
    );
  }, [clearCloseTimer, invalidateLocationQueries]);

  return (
    <GpsLocationPromptModal
      isOpen={isPromptOpen}
      failureReason={failureReason}
      isRetrying={isRetrying}
      retryError={retryError}
      detectedCity={detectedCity}
      onRetryGps={handleRetryGps}
      onChooseManual={handleChooseManual}
      onDismiss={handleDismiss}
    />
  );
}
