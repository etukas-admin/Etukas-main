import { CheckCircle2, AlertCircle, X } from "lucide-react";
import { useEffect } from "react";

export interface ToastProps {
  message: string | null;
  variant?: "success" | "error";
  durationMs?: number;
  onDismiss: () => void;
}

export function Toast({
  message,
  variant = "success",
  durationMs = 4500,
  onDismiss
}: ToastProps) {
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(onDismiss, durationMs);
    return () => window.clearTimeout(timer);
  }, [message, durationMs, onDismiss]);

  if (!message) return null;

  const isSuccess = variant === "success";

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed left-1/2 top-4 z-[100] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 sm:left-auto sm:right-6 sm:translate-x-0"
    >
      <div
        className={`flex items-start gap-3 rounded-2xl border px-4 py-3.5 shadow-xl backdrop-blur-md transition-all ${
          isSuccess
            ? "border-emerald-200 bg-emerald-50/95 text-emerald-900"
            : "border-red-200 bg-red-50/95 text-red-900"
        }`}
      >
        {isSuccess ? (
          <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-600" />
        ) : (
          <AlertCircle size={18} className="mt-0.5 shrink-0 text-red-600" />
        )}
        <p className="flex-1 text-xs font-semibold leading-relaxed sm:text-sm">{message}</p>
        <button
          type="button"
          onClick={onDismiss}
          className="rounded-lg p-1 text-gray-400 transition-colors hover:bg-black/5 hover:text-gray-700"
          aria-label="Dismiss notification"
        >
          <X size={15} />
        </button>
      </div>
    </div>
  );
}
