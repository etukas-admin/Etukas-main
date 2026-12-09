import { Check, CheckCircle2, Copy, ExternalLink, Eye, EyeOff, Mail } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import type { SellerRegistrationResult } from "../../services/api";

type Props = {
  result: SellerRegistrationResult;
  variant: "partner" | "seller";
  showTechnicianMarketplaceLink?: boolean;
  onOpenPartnerLogin?: () => void;
};

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to legacy textarea copy fallback
  }

  try {
    if (typeof document !== "undefined") {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.top = "-9999px";
      textarea.style.left = "-9999px";
      document.body.appendChild(textarea);
      textarea.select();
      textarea.setSelectionRange(0, textarea.value.length);
      const copied = document.execCommand("copy");
      document.body.removeChild(textarea);
      return copied;
    }
  } catch {
    return false;
  }

  return false;
}

export function PartnerRegistrationSuccessCard({
  result,
  variant,
  showTechnicianMarketplaceLink = false,
  onOpenPartnerLogin
}: Props) {
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [showTempPassword, setShowTempPassword] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopy = async (value: string, field: string) => {
    const ok = await copyTextToClipboard(value);
    if (!ok) return;
    setCopiedField(field);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => setCopiedField(null), 2000);
  };

  const partnerId = result.sellerId || result.partnerId || "";
  const email = (result.email || result.username || "").trim();
  const businessLabel = result.storeName || result.businessName || "";
  const isSellerVariant = variant === "seller";
  const idLabel = isSellerVariant ? "Seller ID" : "Partner ID";

  return (
    <div className="animate-fadeIn w-full min-w-0 overflow-hidden rounded-2xl border border-green-100 bg-white p-4 shadow-xl shadow-green-100/50 sm:p-6 md:p-8">
      <div className="text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-green-400 to-emerald-500 shadow-lg shadow-green-500/30 sm:h-20 sm:w-20">
          <CheckCircle2 className="h-7 w-7 text-white sm:h-10 sm:w-10" />
        </div>
        <h2 className="mt-4 text-xl font-extrabold leading-snug text-gray-900 sm:mt-5 sm:text-2xl">
          {isSellerVariant
            ? "Congratulations! Registration Complete"
            : "Congratulations! Welcome to the Etukas Partner Network"}
        </h2>
        <p className="mt-2 text-sm text-gray-600 sm:text-base">
          Our onboarding team will connect with you shortly for store/shop verification.
        </p>

        {email && result.welcomeEmailSent !== false ? (
          <div className="mt-3 inline-flex max-w-full items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-left text-xs font-medium text-emerald-800 sm:items-center sm:px-4 sm:text-sm">
            <Mail size={15} className="mt-0.5 shrink-0 text-emerald-600 sm:mt-0" />
            <span className="min-w-0">
              We have emailed your {idLabel} and onboarding details to{" "}
              <span className="break-all font-semibold">{email}</span>.
            </span>
          </div>
        ) : (
          <div className="mt-3 inline-flex max-w-full items-center rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800 sm:px-4 sm:text-sm">
            Please copy and save your {idLabel} below for your records.
          </div>
        )}
      </div>

      <div className="mt-5 rounded-xl border border-gray-100 bg-gradient-to-br from-gray-50 to-blue-50/30 p-3.5 sm:mt-8 sm:p-6">
        <h3 className="text-base font-bold text-gray-900 sm:text-lg">
          {isSellerVariant ? "Your Seller Credentials" : "Your Partner Credentials"}
        </h3>

        <div className="mt-3 space-y-3 sm:mt-4 sm:space-y-4">
          {/* Partner / Seller ID */}
          {partnerId && (
            <div className="flex items-center justify-between gap-2.5 rounded-lg bg-white p-3 shadow-sm sm:gap-3 sm:p-4">
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-medium uppercase tracking-wide text-gray-400 sm:text-xs">
                  {idLabel}
                </p>
                <p className="mt-0.5 break-all font-mono text-lg font-extrabold tracking-wide text-blue-600 sm:mt-1 sm:text-xl">
                  {partnerId}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleCopy(partnerId, "sellerId")}
                className="flex min-h-[36px] shrink-0 items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs font-medium text-gray-600 transition hover:bg-gray-50 sm:px-3 sm:py-2"
              >
                {copiedField === "sellerId" ? (
                  <Check size={14} className="text-emerald-600" />
                ) : (
                  <Copy size={14} />
                )}
                <span>{copiedField === "sellerId" ? "Copied" : "Copy"}</span>
              </button>
            </div>
          )}

          {/* Username / Email */}
          {email && (
            <div className="flex items-center justify-between gap-2.5 rounded-lg bg-white p-3 shadow-sm sm:gap-3 sm:p-4">
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-medium uppercase tracking-wide text-gray-400 sm:text-xs">
                  Username (Email)
                </p>
                <p className="mt-0.5 break-all text-sm font-semibold text-gray-900 sm:mt-1 sm:text-base">
                  {email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleCopy(email, "email")}
                className="flex min-h-[36px] shrink-0 items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs font-medium text-gray-600 transition hover:bg-gray-50 sm:px-3 sm:py-2"
              >
                {copiedField === "email" ? (
                  <Check size={14} className="text-emerald-600" />
                ) : (
                  <Copy size={14} />
                )}
                <span>{copiedField === "email" ? "Copied" : "Copy"}</span>
              </button>
            </div>
          )}

          {/* Business / Store Summary */}
          {(businessLabel || result.storeCity) && (
            <div className="rounded-lg bg-white p-3 shadow-sm sm:p-4">
              <p className="text-[11px] font-medium uppercase tracking-wide text-gray-400 sm:text-xs">
                Registered Store / Business
              </p>
              <p className="mt-0.5 break-words text-sm font-semibold text-gray-900 sm:mt-1">
                {[businessLabel, result.storeCity].filter(Boolean).join(" • ")}
              </p>
            </div>
          )}

          {/* Password Info */}
          {result.tempPassword ? (
            <div className="flex items-center justify-between gap-2.5 rounded-lg bg-amber-50 p-3 shadow-sm sm:gap-3 sm:p-4">
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-medium uppercase tracking-wide text-amber-600 sm:text-xs">
                  Temporary Password
                </p>
                <div className="mt-0.5 flex items-center gap-2 sm:mt-1">
                  <p className="min-w-0 break-all font-mono text-base font-bold text-gray-900 sm:text-lg">
                    {showTempPassword ? result.tempPassword : "••••••••••"}
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowTempPassword((prev) => !prev)}
                    className="shrink-0 p-1 text-amber-800 hover:text-black"
                    aria-label="Toggle password view"
                  >
                    {showTempPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                <p className="mt-1 text-xs text-amber-700">
                  Save this! You&apos;ll need it to log in.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleCopy(result.tempPassword!, "password")}
                className="flex min-h-[36px] shrink-0 items-center gap-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs font-medium text-amber-700 transition hover:bg-amber-50 sm:px-3 sm:py-2"
              >
                {copiedField === "password" ? (
                  <Check size={14} className="text-emerald-600" />
                ) : (
                  <Copy size={14} />
                )}
                <span>{copiedField === "password" ? "Copied" : "Copy"}</span>
              </button>
            </div>
          ) : (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium leading-relaxed text-emerald-800 sm:p-4">
              Your email is verified and your {isSellerVariant ? "Seller" : "Partner"} password is
              set. Sign in anytime using your {idLabel} or Email.
            </div>
          )}
        </div>
      </div>

      {/* Action CTA Buttons */}
      <div className="mt-5 flex flex-col gap-2.5 sm:mt-6 sm:flex-row sm:gap-3">
        {!isSellerVariant && showTechnicianMarketplaceLink && (
          <Link
            to="/technicians"
            className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border-2 border-orange-500 bg-orange-50 px-4 py-3 text-center text-sm font-bold text-orange-700 shadow-sm transition hover:bg-orange-100 sm:px-5 sm:py-3.5"
          >
            <span>View Live on Marketplace</span>
            <ExternalLink size={16} className="shrink-0" />
          </Link>
        )}

        {isSellerVariant ? (
          <Link
            to="/login"
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#e94560] to-[#f97316] px-4 py-3 text-center text-sm font-bold text-white shadow-lg shadow-orange-500/25 transition hover:opacity-90 sm:px-6 sm:py-3.5"
          >
            <span>Sign In to Seller Dashboard</span>
            <ExternalLink size={16} className="shrink-0" />
          </Link>
        ) : (
          <button
            type="button"
            onClick={onOpenPartnerLogin}
            className="flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#e94560] to-[#f97316] px-4 py-3 text-center text-sm font-bold text-white shadow-lg shadow-orange-500/25 transition hover:opacity-90 sm:px-5 sm:py-3.5"
          >
            <span>Sign In to Partner Dashboard</span>
            <ExternalLink size={16} className="shrink-0" />
          </button>
        )}
      </div>

      {/* Next Steps */}
      <div className="mt-4 rounded-lg border border-blue-100 bg-blue-50 p-3.5 sm:p-4">
        <p className="text-sm font-bold text-blue-900">What happens next?</p>
        <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-blue-800 sm:text-sm">
          <li className="flex items-start gap-2">
            <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-blue-600" />
            <span>
              Our onboarding team will connect with you within 24–48 hours for store/shop
              verification.
            </span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-blue-600" />
            <span>You&apos;ll receive a call or WhatsApp message for document verification.</span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-blue-600" />
            <span>
              {isSellerVariant
                ? "Once approved, you can list products and start selling on Etukas."
                : "Once approved, your storefront or services go live on Etukas."}
            </span>
          </li>
        </ul>
      </div>
    </div>
  );
}
