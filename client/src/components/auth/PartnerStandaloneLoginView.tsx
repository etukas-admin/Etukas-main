import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  LogIn,
  MailCheck,
  UserRound
} from "lucide-react";
import { Toast } from "../ui/Toast";
import { useCountdown } from "../../hooks/useCountdown";
import { isAdminUser, isPartnerUser } from "../../lib/authRoles";
import { marketplaceApi, type User } from "../../services/api";

type ResetStep = "email" | "otp" | "password";

/**
 * Dedicated full-screen Partner Sign-In view used when the installed Partner PWA
 * is opened while signed out. Strictly scoped to Partner accounts — zero Customer Marketplace links.
 */
export function PartnerStandaloneLoginView() {
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [isResetMode, setIsResetMode] = useState(false);
  const [resetStep, setResetStep] = useState<ResetStep>("email");
  const [resetEmail, setResetEmail] = useState("");
  const [resetOtp, setResetOtp] = useState("");
  const [resetVerificationToken, setResetVerificationToken] = useState<string | null>(null);
  const [otpInfoMessage, setOtpInfoMessage] = useState<string | null>(null);
  const [resetNewPassword, setResetNewPassword] = useState("");
  const [resetConfirmPassword, setResetConfirmPassword] = useState("");
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [resetErrorMessage, setResetErrorMessage] = useState<string | null>(null);

  const { secondsLeft, start: startCountdown, reset: resetCountdown } = useCountdown(0);

  const resetForgotPasswordFlow = () => {
    setResetStep("email");
    setResetOtp("");
    setResetVerificationToken(null);
    setOtpInfoMessage(null);
    setResetNewPassword("");
    setResetConfirmPassword("");
    setResetErrorMessage(null);
    resetCountdown();
  };

  const loginMutation = useMutation({
    mutationFn: async () => {
      if (!identifier.trim()) throw new Error("Please enter your Partner ID, Email, or Mobile");
      if (!password) throw new Error("Please enter your password");
      return marketplaceApi.login({
        identifier: identifier.trim(),
        password,
        portal: "partner"
      });
    },
    onSuccess: async (user: User) => {
      if (isPartnerUser(user)) {
        navigate("/partner-dashboard", { replace: true });
      } else if (isAdminUser(user)) {
        navigate("/admin-dashboard", { replace: true });
      } else {
        await marketplaceApi.logout();
        setErrorMessage(
          "This account is not registered as an Etukas Partner. Please sign in with Partner credentials."
        );
      }
    },
    onError: (err: Error) => {
      setErrorMessage(err.message || "Failed to sign in. Please verify your credentials.");
    }
  });

  const sendResetOtpMutation = useMutation({
    mutationFn: async () => {
      const trimmedEmail = resetEmail.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
        throw new Error("Please enter your registered Partner email address");
      }
      return marketplaceApi.sendOtp({
        email: trimmedEmail,
        role: "partner",
        purpose: "forgot_password"
      });
    },
    onSuccess: (data) => {
      setResetStep("otp");
      setResetErrorMessage(null);
      setOtpInfoMessage(data.message || "A 6-digit verification code has been sent to your email.");
      startCountdown(data.resendAfterSeconds ?? 60);
    },
    onError: (err: Error) => setResetErrorMessage(err.message)
  });

  const verifyResetOtpMutation = useMutation({
    mutationFn: async () => {
      const trimmedEmail = resetEmail.trim().toLowerCase();
      if (!/^\d{6}$/.test(resetOtp.trim())) {
        throw new Error("Please enter the 6-digit verification code");
      }
      return marketplaceApi.verifyOtp({
        email: trimmedEmail,
        role: "partner",
        purpose: "forgot_password",
        otp: resetOtp.trim()
      });
    },
    onSuccess: (data) => {
      setResetVerificationToken(data.verificationToken);
      setResetStep("password");
      setResetErrorMessage(null);
      setOtpInfoMessage(null);
      resetCountdown();
    },
    onError: (err: Error) => setResetErrorMessage(err.message)
  });

  const resetPasswordMutation = useMutation({
    mutationFn: async () => {
      if (!resetVerificationToken) throw new Error("Please verify your email OTP first");
      if (resetNewPassword.length < 8) {
        throw new Error("New password must be at least 8 characters");
      }
      if (resetNewPassword !== resetConfirmPassword) {
        throw new Error("Passwords do not match");
      }
      return marketplaceApi.resetPassword({
        email: resetEmail.trim().toLowerCase(),
        role: "partner",
        newPassword: resetNewPassword,
        verificationToken: resetVerificationToken
      });
    },
    onSuccess: (data) => {
      setIdentifier(resetEmail.trim().toLowerCase());
      resetForgotPasswordFlow();
      setIsResetMode(false);
      setToastMessage(data.message || "Password reset successful! You can now sign in.");
    },
    onError: (err: Error) => setResetErrorMessage(err.message)
  });

  return (
    <main className="flex min-h-[calc(100vh-80px)] items-center justify-center bg-slate-950 px-4 py-10 text-white">
      <Toast message={toastMessage} variant="success" onDismiss={() => setToastMessage(null)} />

      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-800 bg-slate-900 shadow-2xl">
        <div className="border-b border-slate-800 bg-slate-950 px-6 py-5 text-center">
          <img
            src="/etukas-partner-logo.png"
            alt="Etukas Partner"
            className="mx-auto h-10 w-auto object-contain brightness-110"
          />
          <div className="mt-2 inline-flex items-center rounded-full border border-orange-500/30 bg-orange-500/15 px-3 py-0.5 text-[11px] font-bold text-orange-300">
            Etukas Partner App
          </div>
          <h1 className="mt-3 text-xl font-black text-white">
            {isResetMode ? "Reset Partner Password" : "Partner Dashboard Sign In"}
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            {isResetMode
              ? "Verify your registered Partner email to set a new password"
              : "Access your store inventory, orders & live deliveries"}
          </p>
        </div>

        <div className="p-6">
          {!isResetMode ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setErrorMessage(null);
                loginMutation.mutate();
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-300">
                  Partner ID / Email / Mobile
                </label>
                <div className="relative mt-1.5">
                  <UserRound
                    size={15}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="text"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="e.g. SEA00001 or partner@email.com"
                    required
                    className="h-11 w-full rounded-xl border border-slate-700 bg-slate-950 pl-9 pr-3 text-sm text-white outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-slate-300">Password</label>
                  <button
                    type="button"
                    onClick={() => {
                      setIsResetMode(true);
                      resetForgotPasswordFlow();
                    }}
                    className="text-xs font-semibold text-orange-400 hover:text-orange-300"
                  >
                    Forgot Password?
                  </button>
                </div>
                <div className="relative mt-1.5">
                  <Lock
                    size={15}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    required
                    className="h-11 w-full rounded-xl border border-slate-700 bg-slate-950 pl-9 pr-10 text-sm text-white outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {errorMessage ? (
                <p role="alert" className="rounded-xl border border-red-500/40 bg-red-950/60 p-3 text-xs text-red-200">
                  {errorMessage}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={loginMutation.isPending}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 text-sm font-extrabold text-white shadow-lg shadow-orange-500/25 transition hover:from-orange-600 hover:to-amber-600 disabled:opacity-60"
              >
                {loginMutation.isPending ? (
                  <>
                    <Loader2 size={16} className="animate-spin" /> Signing In...
                  </>
                ) : (
                  <>
                    <LogIn size={16} /> Sign In to Partner Dashboard
                  </>
                )}
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => {
                  setIsResetMode(false);
                  resetForgotPasswordFlow();
                }}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-300 hover:text-white"
              >
                <ArrowLeft size={14} /> Back to Partner Sign In
              </button>

              {resetStep === "email" && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setResetErrorMessage(null);
                    sendResetOtpMutation.mutate();
                  }}
                  className="space-y-4"
                >
                  <div>
                    <label className="block text-xs font-semibold text-slate-300">
                      Registered Partner Email
                    </label>
                    <input
                      type="email"
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      placeholder="partner@email.com"
                      required
                      className="mt-1.5 h-11 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-sm text-white outline-none focus:border-orange-500"
                    />
                  </div>
                  {resetErrorMessage ? (
                    <p className="rounded-xl bg-red-950/60 p-3 text-xs text-red-200">{resetErrorMessage}</p>
                  ) : null}
                  <button
                    type="submit"
                    disabled={sendResetOtpMutation.isPending}
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-orange-500 text-sm font-bold text-white hover:bg-orange-600 disabled:opacity-60"
                  >
                    {sendResetOtpMutation.isPending ? (
                      <>
                        <Loader2 size={15} className="animate-spin" /> Sending OTP...
                      </>
                    ) : (
                      <>
                        <MailCheck size={15} /> Send Verification Code
                      </>
                    )}
                  </button>
                </form>
              )}

              {resetStep === "otp" && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setResetErrorMessage(null);
                    verifyResetOtpMutation.mutate();
                  }}
                  className="space-y-4"
                >
                  {otpInfoMessage ? (
                    <p className="rounded-xl bg-emerald-950/60 p-3 text-xs text-emerald-200">{otpInfoMessage}</p>
                  ) : null}
                  <div>
                    <label className="block text-xs font-semibold text-slate-300">6-Digit OTP</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={resetOtp}
                      onChange={(e) => setResetOtp(e.target.value.replace(/\D/g, ""))}
                      placeholder="123456"
                      required
                      className="mt-1.5 h-11 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-center font-mono text-base tracking-widest text-white outline-none focus:border-orange-500"
                    />
                  </div>
                  {resetErrorMessage ? (
                    <p className="rounded-xl bg-red-950/60 p-3 text-xs text-red-200">{resetErrorMessage}</p>
                  ) : null}
                  <button
                    type="submit"
                    disabled={verifyResetOtpMutation.isPending}
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-orange-500 text-sm font-bold text-white hover:bg-orange-600 disabled:opacity-60"
                  >
                    {verifyResetOtpMutation.isPending ? "Verifying..." : "Verify Code"}
                  </button>
                  <button
                    type="button"
                    disabled={secondsLeft > 0 || sendResetOtpMutation.isPending}
                    onClick={() => sendResetOtpMutation.mutate()}
                    className="w-full text-center text-xs font-semibold text-orange-400 disabled:text-slate-500"
                  >
                    {secondsLeft > 0 ? `Resend OTP in ${secondsLeft}s` : "Resend OTP"}
                  </button>
                </form>
              )}

              {resetStep === "password" && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setResetErrorMessage(null);
                    resetPasswordMutation.mutate();
                  }}
                  className="space-y-4"
                >
                  <div>
                    <label className="block text-xs font-semibold text-slate-300">New Password</label>
                    <div className="relative mt-1.5">
                      <KeyRound size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type={showResetPassword ? "text" : "password"}
                        value={resetNewPassword}
                        onChange={(e) => setResetNewPassword(e.target.value)}
                        minLength={8}
                        required
                        className="h-11 w-full rounded-xl border border-slate-700 bg-slate-950 pl-9 pr-10 text-sm text-white outline-none focus:border-orange-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowResetPassword((p) => !p)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                      >
                        {showResetPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300">Confirm Password</label>
                    <input
                      type={showResetPassword ? "text" : "password"}
                      value={resetConfirmPassword}
                      onChange={(e) => setResetConfirmPassword(e.target.value)}
                      minLength={8}
                      required
                      className="mt-1.5 h-11 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-sm text-white outline-none focus:border-orange-500"
                    />
                  </div>
                  {resetErrorMessage ? (
                    <p className="rounded-xl bg-red-950/60 p-3 text-xs text-red-200">{resetErrorMessage}</p>
                  ) : null}
                  <button
                    type="submit"
                    disabled={resetPasswordMutation.isPending}
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-orange-500 text-sm font-bold text-white hover:bg-orange-600 disabled:opacity-60"
                  >
                    {resetPasswordMutation.isPending ? "Saving..." : "Set New Password"}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
