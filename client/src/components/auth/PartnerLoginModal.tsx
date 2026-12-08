import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import {
  ArrowLeft,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  LogIn,
  MailCheck,
  UserRound,
  X
} from "lucide-react";
import { Toast } from "../ui/Toast";
import { useCountdown } from "../../hooks/useCountdown";
import { marketplaceApi, type User } from "../../services/api";
import { isAdminUser, isPartnerUser } from "../../lib/authRoles";

interface PartnerLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRegisterClick?: () => void;
}

type ResetStep = "email" | "otp" | "password";

export function PartnerLoginModal({
  isOpen,
  onClose,
  onRegisterClick
}: PartnerLoginModalProps) {
  const navigate = useNavigate();

  // Form states
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // 3-step Email OTP Password reset mode states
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

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen) window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  // Lock body scroll
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
      setErrorMessage(null);
      setIsResetMode(false);
      resetForgotPasswordFlow();
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  // Login Mutation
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
        onClose();
        navigate("/partner-dashboard", { replace: true });
      } else if (isAdminUser(user)) {
        onClose();
        navigate("/admin-dashboard", { replace: true });
      } else {
        // Customer account attempted to log into Partner Portal — keep portals strictly separated
        await marketplaceApi.logout();
        setErrorMessage(
          "This account is registered as a Customer account. Please sign in with Partner credentials or register as a Partner."
        );
      }
    },
    onError: (err: Error) => {
      setErrorMessage(err.message || "Failed to sign in. Please verify your credentials.");
    }
  });

  // Step 1: Send Reset OTP Mutation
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
    onError: (err: Error) => {
      setResetErrorMessage(err.message);
    }
  });

  // Step 2: Verify OTP Mutation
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
    onError: (err: Error) => {
      setResetErrorMessage(err.message);
    }
  });

  // Step 3: Reset Password Mutation
  const resetPasswordMutation = useMutation({
    mutationFn: async () => {
      if (!resetVerificationToken) {
        throw new Error("Please verify your email OTP first");
      }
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
      const normalizedEmail = resetEmail.trim().toLowerCase();
      setIdentifier(normalizedEmail);
      resetForgotPasswordFlow();
      setIsResetMode(false);
      setToastMessage(data.message || "Password reset successful! You can now sign in.");
    },
    onError: (err: Error) => {
      setResetErrorMessage(err.message);
    }
  });

  const handleQuickFill = (id: string, pass: string) => {
    setIdentifier(id);
    setPassword(pass);
    setErrorMessage(null);
  };

  const handleSubmitLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    loginMutation.mutate();
  };

  const handleRegisterRedirect = () => {
    onClose();
    if (onRegisterClick) {
      onRegisterClick();
    } else {
      const regEl = document.getElementById("partner-registration");
      if (regEl) {
        regEl.scrollIntoView({ behavior: "smooth" });
      } else {
        navigate("/partner-hub");
      }
    }
  };

  return (
    <>
      <Toast message={toastMessage} variant="success" onDismiss={() => setToastMessage(null)} />

      {isOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="partner-modal-title"
        >
          {/* Dark backdrop with blur */}
          <div
            className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm transition-opacity"
            onClick={onClose}
          />

          {/* Popup Window Container */}
          <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-slate-700/80 bg-slate-900 text-white shadow-2xl transition-all">
            {/* Top Header Bar */}
            <div className="relative border-b border-slate-800 bg-slate-950 px-6 py-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <img
                    src="/etukas-partner-logo.png"
                    alt="Etukas Partner"
                    className="h-9 w-auto object-contain brightness-110"
                  />
                  <span className="rounded-full border border-orange-500/30 bg-orange-500/20 px-2.5 py-0.5 text-[11px] font-bold text-orange-400">
                    Partner Portal
                  </span>
                </div>

                <button
                  onClick={onClose}
                  className="rounded-xl p-2 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
                  aria-label="Close sign in popup"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="p-6">
              {!isResetMode ? (
                /* --- PARTNER SIGN IN FORM --- */
                <form onSubmit={handleSubmitLogin} className="space-y-4">
                  <div>
                    <h3
                      id="partner-modal-title"
                      className="text-xl font-black tracking-tight text-white sm:text-2xl"
                    >
                      Sign In to Partner Dashboard
                    </h3>
                    <p className="mt-1 text-xs text-slate-400">
                      Enter your Partner ID (e.g. <strong>SEA01234</strong>), registered email, or mobile.
                    </p>
                  </div>

                  {/* Identifier Input */}
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
                      Partner ID / Email / Mobile
                    </label>
                    <div className="relative mt-1.5">
                      <UserRound
                        size={16}
                        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
                      />
                      <input
                        type="text"
                        required
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        placeholder="e.g. SEA01234 or seller.demo@etukas.local"
                        className="h-11 w-full rounded-xl border border-slate-700 bg-slate-800/90 pl-10 pr-4 text-sm text-white placeholder-slate-500 transition-colors focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
                      />
                    </div>
                  </div>

                  {/* Password Input */}
                  <div>
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          resetForgotPasswordFlow();
                          const trimmed = identifier.trim();
                          if (trimmed.includes("@")) setResetEmail(trimmed);
                          setIsResetMode(true);
                          setErrorMessage(null);
                        }}
                        className="text-xs font-semibold text-orange-400 hover:text-orange-300 hover:underline"
                      >
                        Forgot Password?
                      </button>
                    </div>
                    <div className="relative mt-1.5">
                      <Lock
                        size={16}
                        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
                      />
                      <input
                        type={showPassword ? "text" : "password"}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="h-11 w-full rounded-xl border border-slate-700 bg-slate-800/90 pl-10 pr-11 text-sm text-white placeholder-slate-500 transition-colors focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white"
                        aria-label={showPassword ? "Hide password" : "Show password"}
                      >
                        {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                  </div>

                  {/* Error Message */}
                  {errorMessage && (
                    <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs font-semibold text-red-300">
                      {errorMessage}
                    </div>
                  )}

                  {/* Sign In CTA */}
                  <button
                    type="submit"
                    disabled={loginMutation.isPending}
                    className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-red-600 via-orange-600 to-amber-500 text-sm font-bold text-white shadow-lg shadow-orange-500/25 transition-all hover:opacity-95 disabled:opacity-50"
                  >
                    <LogIn size={17} />
                    <span>{loginMutation.isPending ? "Authenticating..." : "Sign in to Dashboard"}</span>
                  </button>

                  {/* Quick Fill Demo for testing */}
                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                    <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Quick Demo Account:
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleQuickFill("seller.demo@etukas.local", "Etukas@123")}
                        className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 transition-colors hover:border-orange-500 hover:text-orange-400"
                      >
                        Demo Partner (Sai Traders)
                      </button>
                      <button
                        type="button"
                        onClick={() => handleQuickFill("admin.demo@etukas.local", "Etukas@123")}
                        className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 transition-colors hover:border-orange-500 hover:text-orange-400"
                      >
                        Demo Admin
                      </button>
                    </div>
                  </div>

                  {/* Footer Switch to Register */}
                  <div className="border-t border-slate-800 pt-4 text-center text-xs text-slate-400">
                    New to Etukas Partner Network?{" "}
                    <button
                      type="button"
                      onClick={handleRegisterRedirect}
                      className="font-bold text-orange-400 hover:text-orange-300 hover:underline"
                    >
                      Become an Etukas Partner
                    </button>
                  </div>
                </form>
              ) : (
                /* --- 3-STEP EMAIL OTP PARTNER PASSWORD RESET FLOW --- */
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsResetMode(false);
                        resetForgotPasswordFlow();
                      }}
                      className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                      aria-label="Back to partner sign in"
                    >
                      <ArrowLeft size={18} />
                    </button>
                    <div>
                      <h3 className="text-lg font-bold text-white">Reset Partner Password</h3>
                      <p className="text-xs text-slate-400">
                        {resetStep === "email"
                          ? "Step 1 of 3: Enter your registered Partner email"
                          : resetStep === "otp"
                            ? "Step 2 of 3: Verify 6-digit email OTP"
                            : "Step 3 of 3: Create your new password"}
                      </p>
                    </div>
                  </div>

                  {resetStep === "email" && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        setResetErrorMessage(null);
                        sendResetOtpMutation.mutate();
                      }}
                      className="space-y-3.5"
                    >
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
                          Registered Partner Email
                        </label>
                        <input
                          type="email"
                          required
                          value={resetEmail}
                          onChange={(e) => setResetEmail(e.target.value)}
                          placeholder="e.g. partner@example.com"
                          className="mt-1.5 h-11 w-full rounded-xl border border-slate-700 bg-slate-800/90 px-3.5 text-sm text-white placeholder-slate-500 focus:border-orange-500 focus:outline-none"
                        />
                      </div>

                      {resetErrorMessage && (
                        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs font-semibold text-red-300">
                          {resetErrorMessage}
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={sendResetOtpMutation.isPending}
                        className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-orange-600 text-sm font-bold text-white transition-colors hover:bg-orange-500 disabled:opacity-50"
                      >
                        {sendResetOtpMutation.isPending ? (
                          <>
                            <Loader2 size={17} className="animate-spin" />
                            <span>Sending Reset OTP...</span>
                          </>
                        ) : (
                          <>
                            <KeyRound size={17} />
                            <span>Send Reset OTP</span>
                          </>
                        )}
                      </button>

                      <div className="pt-2 text-center">
                        <button
                          type="button"
                          onClick={() => {
                            setIsResetMode(false);
                            resetForgotPasswordFlow();
                          }}
                          className="text-xs font-bold text-slate-400 hover:text-white"
                        >
                          Back to Sign In
                        </button>
                      </div>
                    </form>
                  )}

                  {resetStep === "otp" && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        setResetErrorMessage(null);
                        verifyResetOtpMutation.mutate();
                      }}
                      className="space-y-3.5"
                    >
                      {otpInfoMessage && (
                        <div className="rounded-xl border border-blue-500/30 bg-blue-500/10 p-3 text-xs text-blue-200">
                          {otpInfoMessage}
                        </div>
                      )}

                      <div>
                        <div className="flex items-center justify-between">
                          <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
                            6-Digit OTP
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              setResetStep("email");
                              setResetOtp("");
                              setResetErrorMessage(null);
                              resetCountdown();
                            }}
                            className="text-xs font-semibold text-orange-400 hover:text-orange-300 hover:underline"
                          >
                            Change Email
                          </button>
                        </div>
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          required
                          value={resetOtp}
                          onChange={(e) => setResetOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                          placeholder="000000"
                          className="mt-1.5 h-11 w-full rounded-xl border border-slate-700 bg-slate-800/90 px-3.5 text-center font-mono text-lg tracking-[0.4em] text-white placeholder-slate-500 focus:border-orange-500 focus:outline-none"
                        />
                      </div>

                      {resetErrorMessage && (
                        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs font-semibold text-red-300">
                          {resetErrorMessage}
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={verifyResetOtpMutation.isPending || resetOtp.trim().length !== 6}
                        className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-orange-600 text-sm font-bold text-white transition-colors hover:bg-orange-500 disabled:opacity-50"
                      >
                        {verifyResetOtpMutation.isPending ? (
                          <>
                            <Loader2 size={17} className="animate-spin" />
                            <span>Verifying OTP...</span>
                          </>
                        ) : (
                          <>
                            <KeyRound size={17} />
                            <span>Verify OTP</span>
                          </>
                        )}
                      </button>

                      <div className="flex items-center justify-between pt-2 text-xs">
                        <button
                          type="button"
                          disabled={secondsLeft > 0 || sendResetOtpMutation.isPending}
                          onClick={() => {
                            setResetErrorMessage(null);
                            sendResetOtpMutation.mutate();
                          }}
                          className="font-bold text-orange-400 hover:text-orange-300 disabled:cursor-not-allowed disabled:text-slate-500"
                        >
                          {secondsLeft > 0 ? `Resend OTP in ${secondsLeft}s` : "Resend OTP"}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setIsResetMode(false);
                            resetForgotPasswordFlow();
                          }}
                          className="font-bold text-slate-400 hover:text-white"
                        >
                          Back to Sign In
                        </button>
                      </div>
                    </form>
                  )}

                  {resetStep === "password" && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        setResetErrorMessage(null);
                        resetPasswordMutation.mutate();
                      }}
                      className="space-y-3.5"
                    >
                      <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-semibold text-emerald-300">
                        <MailCheck size={16} className="shrink-0" />
                        <span>Email verified for {resetEmail.trim().toLowerCase()}</span>
                      </div>

                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
                          New Password
                        </label>
                        <div className="relative mt-1.5">
                          <input
                            type={showResetPassword ? "text" : "password"}
                            required
                            value={resetNewPassword}
                            onChange={(e) => setResetNewPassword(e.target.value)}
                            placeholder="At least 8 characters"
                            className="h-11 w-full rounded-xl border border-slate-700 bg-slate-800/90 pl-3.5 pr-11 text-sm text-white placeholder-slate-500 focus:border-orange-500 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => setShowResetPassword(!showResetPassword)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white"
                            aria-label={showResetPassword ? "Hide password" : "Show password"}
                          >
                            {showResetPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
                          Confirm New Password
                        </label>
                        <input
                          type={showResetPassword ? "text" : "password"}
                          required
                          value={resetConfirmPassword}
                          onChange={(e) => setResetConfirmPassword(e.target.value)}
                          placeholder="Re-type new password"
                          className="mt-1.5 h-11 w-full rounded-xl border border-slate-700 bg-slate-800/90 px-3.5 text-sm text-white placeholder-slate-500 focus:border-orange-500 focus:outline-none"
                        />
                      </div>

                      {resetErrorMessage && (
                        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs font-semibold text-red-300">
                          {resetErrorMessage}
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={resetPasswordMutation.isPending}
                        className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-orange-600 text-sm font-bold text-white transition-colors hover:bg-orange-500 disabled:opacity-50"
                      >
                        {resetPasswordMutation.isPending ? (
                          <>
                            <Loader2 size={17} className="animate-spin" />
                            <span>Resetting Password...</span>
                          </>
                        ) : (
                          <>
                            <KeyRound size={17} />
                            <span>Reset Password</span>
                          </>
                        )}
                      </button>
                    </form>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
