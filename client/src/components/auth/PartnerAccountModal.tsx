import { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import {
  BadgeCheck,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  Phone,
  UserRound,
  X
} from "lucide-react";
import { marketplaceApi, type User } from "../../services/api";

interface PartnerAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: User | null;
}

export function PartnerAccountModal({
  isOpen,
  onClose,
  currentUser
}: PartnerAccountModalProps) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setShowCurrent(false);
      setShowNew(false);
      setErrorMessage(null);
      setSuccessMessage(null);
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, onClose]);

  const changePasswordMutation = useMutation({
    mutationFn: async () => {
      if (!currentPassword) {
        throw new Error("Please enter your current password.");
      }
      if (newPassword.length < 8) {
        throw new Error("New password must be at least 8 characters.");
      }
      if (newPassword === currentPassword) {
        throw new Error("New password must be different from your current password.");
      }
      if (newPassword !== confirmPassword) {
        throw new Error("New password and confirmation do not match.");
      }
      return marketplaceApi.changePassword({
        currentPassword,
        newPassword
      });
    },
    onSuccess: (data) => {
      setErrorMessage(null);
      setSuccessMessage(data.message || "Password updated successfully.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    },
    onError: (err: Error) => {
      setSuccessMessage(null);
      setErrorMessage(err.message || "Unable to update password.");
    }
  });

  if (!isOpen || !currentUser) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="partner-account-title"
    >
      <div
        className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm"
        onClick={onClose}
      />

      <div className="relative max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl border border-slate-700/80 bg-slate-900 text-white shadow-2xl">
        {/* Top Bar */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-500/20 text-orange-400">
              <UserRound size={18} />
            </div>
            <div>
              <h2
                id="partner-account-title"
                className="text-base font-extrabold text-white"
              >
                Profile &amp; Account
              </h2>
              <p className="text-[11px] text-slate-400">
                Manage partner credentials &amp; security
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close account modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-5 p-5">
          {/* Partner Account Identity Summary */}
          <div className="space-y-2.5 rounded-2xl border border-slate-800 bg-slate-950/70 p-4 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Partner Name
                </div>
                <div className="truncate text-sm font-extrabold text-white">
                  {currentUser.name}
                </div>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-orange-500/30 bg-orange-500/15 px-2.5 py-1 font-mono text-[11px] font-bold text-orange-300">
                <BadgeCheck size={13} />
                {currentUser.sellerId || "Partner"}
              </span>
            </div>

            <div className="grid gap-2 border-t border-slate-800/80 pt-2.5 sm:grid-cols-2">
              <div className="flex items-center gap-2 text-slate-300">
                <Mail size={13} className="shrink-0 text-orange-400" />
                <span className="truncate">{currentUser.email}</span>
              </div>
              {currentUser.mobile ? (
                <div className="flex items-center gap-2 text-slate-300">
                  <Phone size={13} className="shrink-0 text-orange-400" />
                  <span className="truncate">{currentUser.mobile}</span>
                </div>
              ) : null}
            </div>
          </div>

          {/* Change Password Section */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setErrorMessage(null);
              setSuccessMessage(null);
              changePasswordMutation.mutate();
            }}
            className="space-y-3.5"
          >
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-orange-400">
              <KeyRound size={14} />
              <span>Change Partner Password</span>
            </div>

            <div>
              <label
                htmlFor="partner-current-password"
                className="block text-xs font-semibold text-slate-300"
              >
                Current Password
              </label>
              <div className="relative mt-1">
                <Lock
                  size={14}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  id="partner-current-password"
                  type={showCurrent ? "text" : "password"}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter current password"
                  required
                  className="h-10 w-full rounded-xl border border-slate-700 bg-slate-950 pl-9 pr-10 text-xs font-medium text-white outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent((prev) => !prev)}
                  aria-label={showCurrent ? "Hide current password" : "Show current password"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white"
                >
                  {showCurrent ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="partner-new-password"
                className="block text-xs font-semibold text-slate-300"
              >
                New Password
              </label>
              <div className="relative mt-1">
                <Lock
                  size={14}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  id="partner-new-password"
                  type={showNew ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  minLength={8}
                  required
                  className="h-10 w-full rounded-xl border border-slate-700 bg-slate-950 pl-9 pr-10 text-xs font-medium text-white outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
                />
                <button
                  type="button"
                  onClick={() => setShowNew((prev) => !prev)}
                  aria-label={showNew ? "Hide new password" : "Show new password"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white"
                >
                  {showNew ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="partner-confirm-password"
                className="block text-xs font-semibold text-slate-300"
              >
                Confirm New Password
              </label>
              <div className="relative mt-1">
                <Lock
                  size={14}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  id="partner-confirm-password"
                  type={showNew ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  minLength={8}
                  required
                  className="h-10 w-full rounded-xl border border-slate-700 bg-slate-950 pl-9 pr-3 text-xs font-medium text-white outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
                />
              </div>
            </div>

            {errorMessage ? (
              <div
                role="alert"
                className="rounded-xl border border-red-500/40 bg-red-950/60 px-3 py-2 text-xs font-medium text-red-200"
              >
                {errorMessage}
              </div>
            ) : null}

            {successMessage ? (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/60 px-3 py-2 text-xs font-semibold text-emerald-200">
                <CheckCircle2 size={15} className="shrink-0 text-emerald-400" />
                <span>{successMessage}</span>
              </div>
            ) : null}

            <button
              type="submit"
              disabled={changePasswordMutation.isPending}
              className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 text-xs font-extrabold text-white shadow-md shadow-orange-500/20 transition hover:from-orange-600 hover:to-amber-600 disabled:opacity-60"
            >
              {changePasswordMutation.isPending ? (
                <>
                  <Loader2 size={15} className="animate-spin" />
                  <span>Updating Password...</span>
                </>
              ) : (
                <span>Update Password</span>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
