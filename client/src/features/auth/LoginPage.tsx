import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import {
  ArrowLeft,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogIn,
  MailCheck,
  PackageCheck,
  ShieldCheck,
  ShoppingBag,
  Truck
} from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { loginSchema, type LoginInput } from "@etukas/shared";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { Toast } from "../../components/ui/Toast";
import { useCountdown } from "../../hooks/useCountdown";
import { marketplaceApi } from "../../services/api";
import { isAdminUser, isPartnerUser } from "../../lib/authRoles";
import { sanitizeReturnTo } from "../checkout/checkoutUtils";

type ResetStep = "email" | "otp" | "password";

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const [isResetMode, setIsResetMode] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [returnTo, setReturnTo] = useState<string | null>(() =>
    sanitizeReturnTo((location.state as { returnTo?: string } | null)?.returnTo)
  );

  // 3-Step Email OTP Password Reset state
  const [resetStep, setResetStep] = useState<ResetStep>("email");
  const [resetEmail, setResetEmail] = useState("");
  const [resetOtp, setResetOtp] = useState("");
  const [resetVerificationToken, setResetVerificationToken] = useState<string | null>(null);
  const [resetNewPassword, setResetNewPassword] = useState("");
  const [resetConfirmPassword, setResetConfirmPassword] = useState("");
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [resetErrorMessage, setResetErrorMessage] = useState<string | null>(null);
  const [otpInfoMessage, setOtpInfoMessage] = useState<string | null>(null);

  const { secondsLeft, start: startCountdown, reset: resetCountdown } = useCountdown(0);

  useEffect(() => {
    const state = location.state as { toastMessage?: string; returnTo?: string } | null;
    const nextReturnTo = sanitizeReturnTo(state?.returnTo);
    if (nextReturnTo) {
      setReturnTo(nextReturnTo);
    }
    if (state?.toastMessage) {
      setToastMessage(state.toastMessage);
      const preservedReturnTo = nextReturnTo ?? returnTo;
      navigate(location.pathname, {
        replace: true,
        state: preservedReturnTo ? { returnTo: preservedReturnTo } : null
      });
    }
  }, [location.pathname, location.state, navigate, returnTo]);

  const form = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      identifier: "",
      password: ""
    }
  });

  const resetForgotPasswordFlow = () => {
    setResetStep("email");
    setResetOtp("");
    setResetVerificationToken(null);
    setResetNewPassword("");
    setResetConfirmPassword("");
    setResetErrorMessage(null);
    setOtpInfoMessage(null);
    resetCountdown();
  };

  const login = useMutation({
    mutationFn: async (values: LoginInput) => {
      const payload = {
        identifier: values.identifier || values.email,
        password: values.password,
        portal: "customer" as const
      };
      return marketplaceApi.login(payload);
    },
    onSuccess: (user) => {
      if (isAdminUser(user)) navigate("/admin-dashboard", { replace: true });
      else if (isPartnerUser(user)) navigate("/partner-dashboard", { replace: true });
      else navigate(returnTo || "/customer", { replace: true });
    }
  });

  const sendResetOtpMutation = useMutation({
    mutationFn: async () => {
      const trimmedEmail = resetEmail.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
        throw new Error("Please enter your registered email address.");
      }
      return marketplaceApi.sendOtp({
        email: trimmedEmail,
        role: "customer",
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

  const verifyResetOtpMutation = useMutation({
    mutationFn: async () => {
      const trimmedEmail = resetEmail.trim().toLowerCase();
      if (!/^\d{6}$/.test(resetOtp.trim())) {
        throw new Error("Please enter the 6-digit verification code.");
      }
      return marketplaceApi.verifyOtp({
        email: trimmedEmail,
        role: "customer",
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

  const resetPasswordMutation = useMutation({
    mutationFn: async () => {
      if (!resetVerificationToken) {
        throw new Error("Please verify your email OTP first.");
      }
      if (resetNewPassword.length < 8) {
        throw new Error("New password must be at least 8 characters.");
      }
      if (resetNewPassword !== resetConfirmPassword) {
        throw new Error("Passwords do not match.");
      }
      return marketplaceApi.resetPassword({
        email: resetEmail.trim().toLowerCase(),
        role: "customer",
        newPassword: resetNewPassword,
        verificationToken: resetVerificationToken
      });
    },
    onSuccess: (data) => {
      const normalizedEmail = resetEmail.trim().toLowerCase();
      form.setValue("identifier", normalizedEmail);
      resetForgotPasswordFlow();
      setIsResetMode(false);
      setToastMessage(data.message || "Password reset successful! You can now log in.");
    },
    onError: (err: Error) => {
      setResetErrorMessage(err.message);
    }
  });

  const handleQuickFill = (identifier: string, pass: string) => {
    form.setValue("identifier", identifier);
    form.setValue("password", pass);
  };

  return (
    <>
      <Toast message={toastMessage} variant="success" onDismiss={() => setToastMessage(null)} />

      <main className="mx-auto grid min-h-[75vh] max-w-6xl items-center gap-12 px-4 py-12 md:grid-cols-2 lg:px-8">
        {/* Left Promo / Branding Column for Customer Buyers */}
        <section className="space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-red-200 bg-red-50 px-3.5 py-1 text-xs font-bold text-etukas-red">
            <ShoppingBag size={16} /> Etukas Customer Account
          </div>

          <h1 className="text-3xl font-black tracking-tight text-gray-900 sm:text-4xl">
            Sign in to your <span className="text-etukas-red">Customer Account</span>
          </h1>

          <p className="text-base text-gray-600">
            Order cement, steel, bricks, electricals, and tiles directly from verified local suppliers with on-site delivery tracking.
          </p>

          {/* Customer Buyer Features */}
          <div className="space-y-3 pt-2">
            <div className="flex items-start gap-3 rounded-xl border border-gray-100 bg-white p-3.5 shadow-sm">
              <div className="rounded-lg bg-red-100 p-2 text-etukas-red">
                <Truck size={20} />
              </div>
              <div>
                <h4 className="text-sm font-bold text-gray-900">Direct Site Delivery</h4>
                <p className="text-xs text-gray-500">
                  Heavy materials delivered safely to your construction site or renovation project.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-xl border border-gray-100 bg-white p-3.5 shadow-sm">
              <div className="rounded-lg bg-emerald-100 p-2 text-emerald-600">
                <PackageCheck size={20} />
              </div>
              <div>
                <h4 className="text-sm font-bold text-gray-900">Real-Time Order Tracking</h4>
                <p className="text-xs text-gray-500">
                  Track order confirmation, dispatch, vehicle location, and view GST invoices instantly.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-xl border border-gray-100 bg-white p-3.5 shadow-sm">
              <div className="rounded-lg bg-blue-100 p-2 text-blue-600">
                <ShieldCheck size={20} />
              </div>
              <div>
                <h4 className="text-sm font-bold text-gray-900">Verified Building Materials</h4>
                <p className="text-xs text-gray-500">
                  100% genuine products directly from certified dealers and top brand distributors.
                </p>
              </div>
            </div>
          </div>

          {/* Demo Customer Credential */}
          <div className="rounded-xl border border-gray-200 bg-gray-50/80 p-4 text-xs text-gray-600">
            <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-gray-500">
              Quick Fill Demo Account:
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleQuickFill("customer.demo@etukas.local", "Etukas@123")}
                className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 font-semibold text-gray-700 shadow-2xs transition-colors hover:border-red-400 hover:text-etukas-red"
              >
                Demo Customer Account
              </button>
            </div>
          </div>
        </section>

        {/* Right Column: Customer Sign In Form */}
        <div className="rounded-3xl border border-gray-200/80 bg-white p-8 shadow-xl shadow-gray-100">
          {!isResetMode ? (
            /* CUSTOMER LOGIN FORM */
            <form onSubmit={form.handleSubmit((values) => login.mutate(values))} className="space-y-5">
              {returnTo === "/checkout" && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
                  <ShoppingBag size={15} className="shrink-0 text-emerald-600" />
                  <span>Sign in to continue to checkout — your selected items are saved.</span>
                </div>
              )}

              <div>
                <h2 className="text-2xl font-black text-gray-900">Customer Sign In</h2>
                <p className="mt-1 text-xs text-gray-500">
                  Enter your registered email address or 10-digit mobile number
                </p>
              </div>

              {/* Email / Mobile input */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700">
                  Email or Mobile Number
                </label>
                <Input
                  className="mt-1.5 h-11"
                  placeholder="e.g. name@example.com or 9876543210"
                  {...form.register("identifier")}
                />
                <p className="mt-1 text-xs text-red-500">{form.formState.errors.identifier?.message}</p>
              </div>

              {/* Password input with eye view toggle */}
              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-700">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const currentId = form.getValues("identifier")?.trim() || "";
                      if (currentId.includes("@")) setResetEmail(currentId);
                      resetForgotPasswordFlow();
                      setIsResetMode(true);
                    }}
                    className="text-xs font-semibold text-etukas-red hover:underline"
                  >
                    Forgot Password?
                  </button>
                </div>

                <div className="relative mt-1.5">
                  <Input
                    className="h-11 pr-11"
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter your password"
                    {...form.register("password")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-700 focus:outline-none"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                <p className="mt-1 text-xs text-red-500">{form.formState.errors.password?.message}</p>
              </div>

              {login.error ? (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-600">
                  {login.error.message.replace(
                    /Invalid Partner ID,\s*email,\s*or password/i,
                    "Invalid email, mobile number, or password"
                  )}
                </div>
              ) : null}

              <Button
                className="mt-2 h-11 w-full bg-etukas-red text-sm font-bold text-white shadow-md shadow-red-500/20 hover:bg-red-700"
                disabled={login.isPending}
              >
                <LogIn size={18} /> {login.isPending ? "Signing in..." : "Sign in to Customer Account"}
              </Button>

              <div className="border-t border-gray-100 pt-4 text-center text-xs text-gray-500">
                New to Etukas?{" "}
                <Link
                  to="/register"
                  state={returnTo ? { returnTo } : undefined}
                  className="font-bold text-etukas-red hover:underline"
                >
                  Create Customer Account
                </Link>
              </div>
            </form>
          ) : (
            /* 3-STEP EMAIL OTP PASSWORD RESET FLOW */
            <div className="space-y-5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsResetMode(false);
                    resetForgotPasswordFlow();
                  }}
                  className="rounded-lg p-1 text-gray-500 hover:bg-gray-100 hover:text-gray-700"
                  aria-label="Back to sign in"
                >
                  <ArrowLeft size={20} />
                </button>
                <div>
                  <h2 className="text-xl font-black text-gray-900">Reset Password</h2>
                  <p className="text-xs text-gray-500">
                    {resetStep === "email"
                      ? "Step 1 of 3: Enter your registered email"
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
                  className="space-y-4"
                >
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-700">
                      Registered Email Address
                    </label>
                    <Input
                      required
                      type="email"
                      className="mt-1.5 h-11"
                      placeholder="e.g. name@example.com"
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                    />
                  </div>

                  {resetErrorMessage && (
                    <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-600">
                      {resetErrorMessage}
                    </div>
                  )}

                  <Button
                    type="submit"
                    className="mt-2 h-11 w-full bg-etukas-red text-sm font-bold text-white hover:bg-red-700"
                    disabled={sendResetOtpMutation.isPending}
                  >
                    {sendResetOtpMutation.isPending ? (
                      <>
                        <Loader2 size={17} className="animate-spin" /> Sending Reset OTP...
                      </>
                    ) : (
                      <>
                        <KeyRound size={17} /> Send Reset OTP
                      </>
                    )}
                  </Button>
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
                  {otpInfoMessage && (
                    <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs font-medium text-blue-700">
                      {otpInfoMessage}
                    </div>
                  )}

                  <div>
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-bold uppercase tracking-wider text-gray-700">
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
                        className="text-xs font-semibold text-etukas-red hover:underline"
                      >
                        Change Email
                      </button>
                    </div>
                    <Input
                      required
                      inputMode="numeric"
                      maxLength={6}
                      className="mt-1.5 h-11 text-center font-mono text-lg tracking-[0.4em]"
                      placeholder="000000"
                      value={resetOtp}
                      onChange={(e) => setResetOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    />
                  </div>

                  {resetErrorMessage && (
                    <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-600">
                      {resetErrorMessage}
                    </div>
                  )}

                  <Button
                    type="submit"
                    className="h-11 w-full bg-etukas-red text-sm font-bold text-white hover:bg-red-700"
                    disabled={verifyResetOtpMutation.isPending || resetOtp.trim().length !== 6}
                  >
                    {verifyResetOtpMutation.isPending ? (
                      <>
                        <Loader2 size={17} className="animate-spin" /> Verifying OTP...
                      </>
                    ) : (
                      <>
                        <KeyRound size={17} /> Verify OTP
                      </>
                    )}
                  </Button>

                  <div className="flex items-center justify-between pt-1 text-xs">
                    <button
                      type="button"
                      disabled={secondsLeft > 0 || sendResetOtpMutation.isPending}
                      onClick={() => {
                        setResetErrorMessage(null);
                        sendResetOtpMutation.mutate();
                      }}
                      className="font-bold text-etukas-red hover:underline disabled:cursor-not-allowed disabled:text-gray-400 disabled:no-underline"
                    >
                      {secondsLeft > 0 ? `Resend OTP in ${secondsLeft}s` : "Resend OTP"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsResetMode(false);
                        resetForgotPasswordFlow();
                      }}
                      className="font-bold text-gray-500 hover:text-gray-700"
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
                  className="space-y-4"
                >
                  <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-bold text-emerald-700">
                    <MailCheck size={16} className="shrink-0" />
                    <span>Email verified for {resetEmail.trim().toLowerCase()}</span>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-700">
                      New Password
                    </label>
                    <div className="relative mt-1.5">
                      <Input
                        required
                        type={showResetPassword ? "text" : "password"}
                        className="h-11 pr-11"
                        placeholder="At least 8 characters"
                        value={resetNewPassword}
                        onChange={(e) => setResetNewPassword(e.target.value)}
                      />
                      <button
                        type="button"
                        onClick={() => setShowResetPassword(!showResetPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-700"
                        aria-label={showResetPassword ? "Hide password" : "Show password"}
                      >
                        {showResetPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-700">
                      Confirm New Password
                    </label>
                    <Input
                      required
                      type={showResetPassword ? "text" : "password"}
                      className="mt-1.5 h-11"
                      placeholder="Re-type new password"
                      value={resetConfirmPassword}
                      onChange={(e) => setResetConfirmPassword(e.target.value)}
                    />
                  </div>

                  {resetErrorMessage && (
                    <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-600">
                      {resetErrorMessage}
                    </div>
                  )}

                  <Button
                    type="submit"
                    className="mt-2 h-11 w-full bg-etukas-red text-sm font-bold text-white hover:bg-red-700"
                    disabled={resetPasswordMutation.isPending}
                  >
                    {resetPasswordMutation.isPending ? (
                      <>
                        <Loader2 size={17} className="animate-spin" /> Resetting Password...
                      </>
                    ) : (
                      <>
                        <KeyRound size={17} /> Reset Password
                      </>
                    )}
                  </Button>
                </form>
              )}

              {resetStep === "email" && (
                <div className="pt-1 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setIsResetMode(false);
                      resetForgotPasswordFlow();
                    }}
                    className="text-xs font-bold text-gray-500 hover:text-gray-700"
                  >
                    Back to Sign In
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </main>
    </>
  );
}
