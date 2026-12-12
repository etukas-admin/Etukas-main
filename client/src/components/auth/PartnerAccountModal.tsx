import { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import {
  ArrowLeft,
  BadgeCheck,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  MailCheck,
  Phone,
  UserRound,
  X
} from "lucide-react";
import { useCountdown } from "../../hooks/useCountdown";
import { marketplaceApi, type User } from "../../services/api";

interface PartnerAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: User | null;
}

type ResetStep = "send" | "otp" | "password";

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

  // Email OTP Forgot Password state
  const [isForgotMode, setIsForgotMode] = useState(false);
  const [resetStep, setResetStep] = useState<ResetStep>("send");
  const [resetEmailInput, setResetEmailInput] = useState(
    () => (currentUser?.email || "").trim().toLowerCase()
  );
  const [otp, setOtp] = useState("");
  const [verificationToken, setVerificationToken] = useState<string | null>(null);
  const [otpInfoMessage, setOtpInfoMessage] = useState<string | null>(null);
  const [resetNewPassword, setResetNewPassword] = useState("");
  const [resetConfirmPassword, setResetConfirmPassword] = useState("");
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);

  const { secondsLeft, start: startCountdown, reset: resetCountdown } = useCountdown(0);

  const partnerEmail = (currentUser?.email || resetEmailInput || "").trim().toLowerCase();

  const resetForgotFlow = () => {
    setResetStep("send");
    setResetEmailInput((currentUser?.email || "").trim().toLowerCase());
    setOtp("");
    setVerificationToken(null);
    setOtpInfoMessage(null);
    setResetNewPassword("");
    setResetConfirmPassword("");
    setShowResetPassword(false);
    setResetError(null);
    resetCountdown();
  };

  useEffect(() => {
    if (!isOpen) {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setShowCurrent(false);
      setShowNew(false);
      setErrorMessage(null);
      setSuccessMessage(null);
      setIsForgotMode(false);
      resetForgotFlow();
      return;
    }

    setResetEmailInput((currentUser?.email || "").trim().toLowerCase());

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, onClose, currentUser?.email]);

  const sendOtpMutation = useMutation({
    mutationFn: async () => {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(partnerEmail)) {
        throw new Error("A valid registered Partner email address is required.");
      }
      return marketplaceApi.sendOtp({
        email: partnerEmail,
        role: "partner",
        purpose: "forgot_password"
      });
    },
    onSuccess: (data) => {
      setResetStep("otp");
      setResetError(null);
      setOtpInfoMessage(
        data.message || `A 6-digit OTP has been sent to ${partnerEmail}.`
      );
      startCountdown(data.resendAfterSeconds ?? 60);
    },
    onError: (err: Error) => {
      setResetError(err.message || "Unable to send OTP to your email.");
    }
  });

  const verifyOtpMutation = useMutation({
    mutationFn: async () => {
      if (!/^\d{6}$/.test(otp.trim())) {
        throw new Error("Please enter the 6-digit verification OTP.");
      }
      return marketplaceApi.verifyOtp({
        email: partnerEmail,
        role: "partner",
        purpose: "forgot_password",
        otp: otp.trim()
      });
    },
    onSuccess: (data) => {
      setVerificationToken(data.verificationToken);
      setResetStep("password");
      setResetError(null);
      setOtpInfoMessage(null);
      resetCountdown();
    },
    onError: (err: Error) => {
      setResetError(err.message || "Invalid or expired OTP.");
    }
  });

  const resetPasswordMutation = useMutation({
    mutationFn: async () => {
      if (!verificationToken) {
        throw new Error("Please verify your email OTP first.");
      }
      if (resetNewPassword.length < 8) {
        throw new Error("New password must be at least 8 characters.");
      }
      if (resetNewPassword !== resetConfirmPassword) {
        throw new Error("New password and confirmation do not match.");
      }
      return marketplaceApi.resetPassword({
        email: partnerEmail,
        role: "partner",
        newPassword: resetNewPassword,
        verificationToken
      });
    },
    onSuccess: () => {
      resetForgotFlow();
      setIsForgotMode(false);
      setErrorMessage(null);
      setSuccessMessage(
        "Password updated successfully! Use your new password next time you sign in."
      );
    },
    onError: (err: Error) => {
      setResetError(err.message || "Unable to reset password.");
    }
  });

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

          {/* Change Password / Email OTP Forgot Password Section */}
          {!isForgotMode ? (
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
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="partner-current-password"
                    className="block text-xs font-semibold text-slate-300"
                  >
                    Current Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMessage(null);
                      setSuccessMessage(null);
                      resetForgotFlow();
                      setIsForgotMode(true);
                    }}
                    className="text-[11px] font-bold text-orange-400 transition-colors hover:text-orange-300"
                  >
                    Forgot current password?
                  </button>
                </div>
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
          ) : (
            <div className="space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-orange-400">
                  <MailCheck size={14} />
                  <span>Reset via Partner Email OTP</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsForgotMode(false);
                    resetForgotFlow();
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-300 transition-colors hover:text-white"
                >
                  <ArrowLeft size={13} />
                  <span>Back to Change Password</span>
                </button>
              </div>

              {resetStep === "send" && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setResetError(null);
                    sendOtpMutation.mutate();
                  }}
                  className="space-y-3"
                >
                  <p className="text-xs leading-relaxed text-slate-300">
                    We will send a 6-digit verification OTP to your registered Partner email address so you can set a new password.
                  </p>

                  {currentUser.email ? (
                    <div className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-xs">
                      <Mail size={14} className="shrink-0 text-orange-400" />
                      <span className="truncate font-semibold text-white">
                        {currentUser.email}
                      </span>
                    </div>
                  ) : (
                    <div>
                      <label
                        htmlFor="partner-reset-email"
                        className="block text-xs font-semibold text-slate-300"
                      >
                        Registered Partner Email
                      </label>
                      <input
                        id="partner-reset-email"
                        type="email"
                        value={resetEmailInput}
                        onChange={(e) => setResetEmailInput(e.target.value)}
                        placeholder="partner@email.com"
                        required
                        className="mt-1 h-10 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs font-medium text-white outline-none focus:border-orange-500"
                      />
                    </div>
                  )}

                  {resetError ? (
                    <div
                      role="alert"
                      className="rounded-xl border border-red-500/40 bg-red-950/60 px-3 py-2 text-xs font-medium text-red-200"
                    >
                      {resetError}
                    </div>
                  ) : null}

                  <button
                    type="submit"
                    disabled={sendOtpMutation.isPending}
                    className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 text-xs font-extrabold text-white shadow-md shadow-orange-500/20 transition hover:from-orange-600 hover:to-amber-600 disabled:opacity-60"
                  >
                    {sendOtpMutation.isPending ? (
                      <>
                        <Loader2 size={15} className="animate-spin" />
                        <span>Sending OTP...</span>
                      </>
                    ) : (
                      <>
                        <MailCheck size={15} />
                        <span>Send OTP to Partner Email</span>
                      </>
                    )}
                  </button>
                </form>
              )}

              {resetStep === "otp" && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setResetError(null);
                    verifyOtpMutation.mutate();
                  }}
                  className="space-y-3"
                >
                  {otpInfoMessage ? (
                    <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/50 px-3 py-2 text-xs text-emerald-200">
                      {otpInfoMessage}
                    </div>
                  ) : null}

                  <div>
                    <label
                      htmlFor="partner-reset-otp"
                      className="block text-xs font-semibold text-slate-300"
                    >
                      Enter 6-Digit OTP
                    </label>
                    <input
                      id="partner-reset-otp"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                      placeholder="123456"
                      required
                      className="mt-1 h-11 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-center font-mono text-base font-bold tracking-[0.35em] text-white outline-none focus:border-orange-500"
                    />
                  </div>

                  {resetError ? (
                    <div
                      role="alert"
                      className="rounded-xl border border-red-500/40 bg-red-950/60 px-3 py-2 text-xs font-medium text-red-200"
                    >
                      {resetError}
                    </div>
                  ) : null}

                  <button
                    type="submit"
                    disabled={verifyOtpMutation.isPending}
                    className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 text-xs font-extrabold text-white shadow-md shadow-orange-500/20 transition hover:from-orange-600 hover:to-amber-600 disabled:opacity-60"
                  >
                    {verifyOtpMutation.isPending ? (
                      <>
                        <Loader2 size={15} className="animate-spin" />
                        <span>Verifying OTP...</span>
                      </>
                    ) : (
                      <span>Verify OTP</span>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={secondsLeft > 0 || sendOtpMutation.isPending}
                    onClick={() => {
                      setResetError(null);
                      sendOtpMutation.mutate();
                    }}
                    className="w-full text-center text-xs font-bold text-orange-400 transition hover:text-orange-300 disabled:text-slate-500"
                  >
                    {secondsLeft > 0 ? `Resend OTP in ${secondsLeft}s` : "Resend OTP"}
                  </button>
                </form>
              )}

              {resetStep === "password" && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setResetError(null);
                    resetPasswordMutation.mutate();
                  }}
                  className="space-y-3"
                >
                  <div>
                    <label
                      htmlFor="partner-otp-new-password"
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
                        id="partner-otp-new-password"
                        type={showResetPassword ? "text" : "password"}
                        value={resetNewPassword}
                        onChange={(e) => setResetNewPassword(e.target.value)}
                        placeholder="At least 8 characters"
                        minLength={8}
                        required
                        className="h-10 w-full rounded-xl border border-slate-700 bg-slate-950 pl-9 pr-10 text-xs font-medium text-white outline-none focus:border-orange-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowResetPassword((prev) => !prev)}
                        aria-label={showResetPassword ? "Hide password" : "Show password"}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white"
                      >
                        {showResetPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="partner-otp-confirm-password"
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
                        id="partner-otp-confirm-password"
                        type={showResetPassword ? "text" : "password"}
                        value={resetConfirmPassword}
                        onChange={(e) => setResetConfirmPassword(e.target.value)}
                        placeholder="Re-enter new password"
                        minLength={8}
                        required
                        className="h-10 w-full rounded-xl border border-slate-700 bg-slate-950 pl-9 pr-3 text-xs font-medium text-white outline-none focus:border-orange-500"
                      />
                    </div>
                  </div>

                  {resetError ? (
                    <div
                      role="alert"
                      className="rounded-xl border border-red-500/40 bg-red-950/60 px-3 py-2 text-xs font-medium text-red-200"
                    >
                      {resetError}
                    </div>
                  ) : null}

                  <button
                    type="submit"
                    disabled={resetPasswordMutation.isPending}
                    className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 text-xs font-extrabold text-white shadow-md shadow-orange-500/20 transition hover:from-orange-600 hover:to-amber-600 disabled:opacity-60"
                  >
                    {resetPasswordMutation.isPending ? (
                      <>
                        <Loader2 size={15} className="animate-spin" />
                        <span>Resetting Password...</span>
                      </>
                    ) : (
                      <span>Reset Password</span>
                    )}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
