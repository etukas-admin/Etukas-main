import { useMutation } from "@tanstack/react-query";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  MailCheck,
  MapPin,
  Navigation,
  ShieldCheck,
  ShoppingBag,
  Truck,
  UserPlus
} from "lucide-react";
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { useCountdown } from "../../hooks/useCountdown";
import { detectCurrentGpsLocation } from "../location/gpsLocation";
import { DEFAULT_CONSTRUCTION_SITE, getSelectedAddress } from "../location/locationStore";
import { marketplaceApi } from "../../services/api";
import { sanitizeReturnTo } from "../checkout/checkoutUtils";

export function RegisterPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const returnTo = sanitizeReturnTo(
    (location.state as { returnTo?: string } | null)?.returnTo
  );

  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [locationInput, setLocationInput] = useState(() => {
    try {
      const selected = getSelectedAddress();
      if (selected && selected.id !== DEFAULT_CONSTRUCTION_SITE.id) {
        return [selected.city, selected.state].filter(Boolean).join(", ");
      }
    } catch {
      // Ignore storage errors
    }
    return "";
  });
  const [detectedLocation, setDetectedLocation] = useState<{
    label?: string;
    city?: string;
    district?: string;
    state?: string;
    postalCode?: string;
    latitude?: number;
    longitude?: number;
  } | null>(() => {
    try {
      const selected = getSelectedAddress();
      if (selected && selected.id !== DEFAULT_CONSTRUCTION_SITE.id) {
        return {
          label: selected.line1 || selected.city,
          city: selected.city,
          district: selected.district,
          state: selected.state,
          postalCode: selected.postalCode,
          latitude: selected.latitude,
          longitude: selected.longitude
        };
      }
    } catch {
      // Ignore storage errors
    }
    return null;
  });
  const [isDetectingLocation, setIsDetectingLocation] = useState(false);
  const [locationStatusMsg, setLocationStatusMsg] = useState<string | null>(null);
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [isOtpSent, setIsOtpSent] = useState(false);
  const [isEmailVerified, setIsEmailVerified] = useState(false);
  const [verificationToken, setVerificationToken] = useState<string | null>(null);
  const [otpInfoMessage, setOtpInfoMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const { secondsLeft, start: startCountdown, reset: resetCountdown } = useCountdown(0);

  const sendOtpMutation = useMutation({
    mutationFn: async () => {
      const trimmedName = name.trim();
      const trimmedMobile = mobile.trim();
      const trimmedEmail = email.trim().toLowerCase();

      if (trimmedName.length < 2) {
        throw new Error("Full name must be at least 2 characters.");
      }
      if (!/^\+?\d{8,15}$/.test(trimmedMobile)) {
        throw new Error("Please enter a valid 10-digit mobile number.");
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
        throw new Error("Please enter a valid email address.");
      }

      return marketplaceApi.sendOtp({
        email: trimmedEmail,
        role: "customer",
        purpose: "registration"
      });
    },
    onSuccess: (data) => {
      setIsOtpSent(true);
      setFormError(null);
      setOtpInfoMessage(data.message || "A 6-digit OTP has been sent to your email.");
      startCountdown(data.resendAfterSeconds ?? 60);
    },
    onError: (err: Error) => {
      setFormError(err.message);
    }
  });

  const verifyOtpMutation = useMutation({
    mutationFn: async () => {
      const trimmedEmail = email.trim().toLowerCase();
      if (!/^\d{6}$/.test(otp.trim())) {
        throw new Error("Please enter the 6-digit OTP sent to your email.");
      }
      return marketplaceApi.verifyOtp({
        email: trimmedEmail,
        role: "customer",
        purpose: "registration",
        otp: otp.trim()
      });
    },
    onSuccess: (data) => {
      setIsEmailVerified(true);
      setVerificationToken(data.verificationToken);
      setFormError(null);
      setOtpInfoMessage(null);
      resetCountdown();
    },
    onError: (err: Error) => {
      setFormError(err.message);
    }
  });

  const registerMutation = useMutation({
    mutationFn: async () => {
      if (!isEmailVerified || !verificationToken) {
        throw new Error("Please verify your email with OTP first.");
      }
      if (password.length < 8) {
        throw new Error("Password must be at least 8 characters.");
      }
      if (password !== confirmPassword) {
        throw new Error("Passwords do not match.");
      }

      const trimmedCity = locationInput.trim();
      const deliveryLocation =
        detectedLocation || trimmedCity
          ? {
              ...(detectedLocation ?? {}),
              label: detectedLocation?.label || trimmedCity || undefined,
              city: detectedLocation?.city || (trimmedCity ? trimmedCity.split(",")[0].trim() : undefined)
            }
          : undefined;

      return marketplaceApi.register({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        mobile: mobile.trim(),
        password,
        verificationToken,
        ...(deliveryLocation ? { deliveryLocation } : {})
      });
    },
    onSuccess: () => {
      navigate("/login", {
        replace: true,
        state: {
          toastMessage: "Account created successfully! Please sign in.",
          ...(returnTo ? { returnTo } : {})
        }
      });
    },
    onError: (err: Error) => {
      setFormError(err.message);
    }
  });

  const handleDetectGps = async () => {
    setIsDetectingLocation(true);
    setLocationStatusMsg(null);
    const result = await detectCurrentGpsLocation({ timeoutMs: 8000 });
    setIsDetectingLocation(false);
    if (result.ok) {
      const addr = result.address;
      const formatted = [addr.city, addr.state].filter(Boolean).join(", ");
      setLocationInput(formatted || addr.line1 || "");
      setDetectedLocation({
        label: addr.line1 || addr.city,
        city: addr.city,
        district: addr.district,
        state: addr.state,
        postalCode: addr.postalCode,
        latitude: addr.latitude,
        longitude: addr.longitude
      });
      setLocationStatusMsg(`Location detected: ${formatted || addr.city}`);
    } else {
      setLocationStatusMsg("Could not access GPS. You can type your city manually or skip.");
    }
  };

  const handleChangeEmail = () => {
    setIsOtpSent(false);
    setIsEmailVerified(false);
    setVerificationToken(null);
    setOtp("");
    setPassword("");
    setConfirmPassword("");
    setOtpInfoMessage(null);
    setFormError(null);
    resetCountdown();
  };

  return (
    <main className="mx-auto grid min-h-[75vh] max-w-6xl items-center gap-12 px-4 py-12 md:grid-cols-2 lg:px-8">
      {/* Left Promo / Branding Column */}
      <section className="space-y-6">
        <div className="inline-flex items-center gap-2 rounded-full border border-red-200 bg-red-50 px-3.5 py-1 text-xs font-bold text-etukas-red">
          <UserPlus size={16} /> Etukas Customer Registration
        </div>

        <h1 className="text-3xl font-black tracking-tight text-gray-900 sm:text-4xl">
          Create your <span className="text-etukas-red">Customer Account</span>
        </h1>

        <p className="text-base text-gray-600">
          Join thousands of homeowners, contractors, and builders buying high-grade cement, TMT steel, sand, and bricks at wholesale prices.
        </p>

        {/* Benefits list */}
        <div className="space-y-3 pt-2">
          <div className="flex items-start gap-3 rounded-xl border border-gray-100 bg-white p-3.5 shadow-sm">
            <div className="rounded-lg bg-red-100 p-2 text-etukas-red">
              <ShoppingBag size={20} />
            </div>
            <div>
              <h4 className="font-bold text-gray-900 text-sm">Best Local Marketplace Prices</h4>
              <p className="text-xs text-gray-500">
                Compare prices across verified dealers in your city and order online.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-xl border border-gray-100 bg-white p-3.5 shadow-sm">
            <div className="rounded-lg bg-emerald-100 p-2 text-emerald-600">
              <Truck size={20} />
            </div>
            <div>
              <h4 className="font-bold text-gray-900 text-sm">Doorstep & Site Delivery</h4>
              <p className="text-xs text-gray-500">
                Direct vehicle delivery to your construction site with real-time tracking.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-xl border border-gray-100 bg-white p-3.5 shadow-sm">
            <div className="rounded-lg bg-blue-100 p-2 text-blue-600">
              <ShieldCheck size={20} />
            </div>
            <div>
              <h4 className="font-bold text-gray-900 text-sm">100% Quality Guaranteed</h4>
              <p className="text-xs text-gray-500">
                Authorized brand distributors with genuine test certificates & GST invoices.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Right Column: Registration Form */}
      <div className="rounded-3xl border border-gray-200/80 bg-white p-8 shadow-xl shadow-gray-100">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!isOtpSent) {
              sendOtpMutation.mutate();
            } else if (!isEmailVerified) {
              verifyOtpMutation.mutate();
            } else {
              registerMutation.mutate();
            }
          }}
          className="space-y-4"
        >
          {returnTo === "/checkout" && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
              <ShoppingBag size={15} className="shrink-0 text-emerald-600" />
              <span>Create your account to continue to checkout — your selected items are saved.</span>
            </div>
          )}

          <div>
            <h2 className="text-2xl font-black text-gray-900">Create Account</h2>
            <p className="mt-1 text-xs text-gray-500">
              Verify your email with a 6-digit OTP to create your Etukas account
            </p>
          </div>

          {/* Full Name */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-700">
              Full Name
            </label>
            <Input
              className="mt-1.5 h-11"
              placeholder="e.g. Ramesh Varma"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          {/* Mobile */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-700">
              10-Digit Mobile Number
            </label>
            <Input
              className="mt-1.5 h-11"
              inputMode="numeric"
              placeholder="e.g. 9876543210"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              required
            />
          </div>

          {/* City / Location (Optional) */}
          <div>
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-700">
                City / Location <span className="font-normal text-gray-400">(Optional)</span>
              </label>
              <button
                type="button"
                onClick={() => void handleDetectGps()}
                disabled={isDetectingLocation}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-etukas-red hover:underline disabled:opacity-60"
              >
                {isDetectingLocation ? (
                  <>
                    <Loader2 size={12} className="animate-spin" /> Detecting...
                  </>
                ) : (
                  <>
                    <Navigation size={12} /> Detect GPS
                  </>
                )}
              </button>
            </div>
            <div className="relative mt-1.5">
              <MapPin
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <Input
                className="h-11 pl-9"
                placeholder="e.g. Vijayawada, Andhra Pradesh"
                value={locationInput}
                onChange={(e) => {
                  setLocationInput(e.target.value);
                  setDetectedLocation(null);
                  setLocationStatusMsg(null);
                }}
              />
            </div>
            {locationStatusMsg ? (
              <p className="mt-1 text-[11px] font-medium text-gray-500">{locationStatusMsg}</p>
            ) : null}
          </div>

          {/* Email */}
          <div>
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-700">
                Email Address
              </label>
              {(isOtpSent || isEmailVerified) && (
                <button
                  type="button"
                  onClick={handleChangeEmail}
                  className="text-xs font-semibold text-etukas-red hover:underline"
                >
                  Change Email
                </button>
              )}
            </div>
            <div className="mt-1.5 flex gap-2">
              <Input
                className="h-11 flex-1"
                type="email"
                placeholder="e.g. ramesh@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isOtpSent || isEmailVerified}
                required
              />
              {!isOtpSent && !isEmailVerified && (
                <Button
                  type="button"
                  onClick={() => {
                    setFormError(null);
                    sendOtpMutation.mutate();
                  }}
                  disabled={sendOtpMutation.isPending}
                  className="h-11 shrink-0 bg-etukas-red px-4 text-xs font-bold text-white hover:bg-red-700"
                >
                  {sendOtpMutation.isPending ? (
                    <>
                      <Loader2 size={15} className="animate-spin" /> Sending...
                    </>
                  ) : (
                    "Send OTP"
                  )}
                </Button>
              )}
            </div>
          </div>

          {/* Email Verified Badge */}
          {isEmailVerified && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-bold text-emerald-700">
              <MailCheck size={16} className="shrink-0" />
              <span>Email verified! Now create your password below.</span>
            </div>
          )}

          {/* OTP Verification Section */}
          {isOtpSent && !isEmailVerified && (
            <div className="space-y-3 rounded-2xl border border-orange-200 bg-orange-50/50 p-4">
              {otpInfoMessage && (
                <p className="text-xs font-medium text-gray-700">{otpInfoMessage}</p>
              )}

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700">
                  Enter 6-Digit OTP
                </label>
                <Input
                  inputMode="numeric"
                  maxLength={6}
                  className="mt-1.5 h-11 bg-white text-center font-mono text-lg tracking-[0.4em]"
                  placeholder="000000"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  required
                />
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <Button
                  type="button"
                  onClick={() => {
                    setFormError(null);
                    verifyOtpMutation.mutate();
                  }}
                  disabled={verifyOtpMutation.isPending || otp.trim().length !== 6}
                  className="h-10 flex-1 bg-etukas-red text-xs font-bold text-white hover:bg-red-700"
                >
                  {verifyOtpMutation.isPending ? (
                    <>
                      <Loader2 size={15} className="animate-spin" /> Verifying...
                    </>
                  ) : (
                    <>
                      <KeyRound size={15} /> Verify OTP
                    </>
                  )}
                </Button>

                <button
                  type="button"
                  disabled={secondsLeft > 0 || sendOtpMutation.isPending}
                  onClick={() => {
                    setFormError(null);
                    sendOtpMutation.mutate();
                  }}
                  className="h-10 rounded-lg border border-gray-200 bg-white px-3 text-xs font-bold text-gray-700 transition-colors hover:border-etukas-red hover:text-etukas-red disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {secondsLeft > 0
                    ? `Resend OTP in ${secondsLeft}s`
                    : sendOtpMutation.isPending
                      ? "Sending..."
                      : "Resend OTP"}
                </button>
              </div>
            </div>
          )}

          {/* Password Fields (Unlocked only after OTP verification) */}
          {isEmailVerified && (
            <div className="space-y-4 pt-1">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700">
                  Create Password
                </label>
                <div className="relative mt-1.5">
                  <Input
                    type={showPassword ? "text" : "password"}
                    className="h-11 pr-11"
                    placeholder="At least 8 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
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
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700">
                  Confirm Password
                </label>
                <Input
                  type={showPassword ? "text" : "password"}
                  className="mt-1.5 h-11"
                  placeholder="Re-enter your password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </div>
            </div>
          )}

          {formError && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-600">
              {formError}
            </div>
          )}

          {registerMutation.isSuccess && (
            <div className="flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 p-3.5 text-xs font-bold text-green-700">
              <CheckCircle2 size={18} className="shrink-0" />
              <span>Account created successfully! Redirecting to sign in...</span>
            </div>
          )}

          {isEmailVerified && (
            <Button
              type="submit"
              className="mt-2 h-11 w-full bg-etukas-red text-sm font-bold text-white shadow-md shadow-red-500/20 hover:bg-red-700"
              disabled={registerMutation.isPending}
            >
              {registerMutation.isPending ? (
                <>
                  <Loader2 size={18} className="animate-spin" /> Creating Account...
                </>
              ) : (
                <>
                  <UserPlus size={18} /> Create Account
                </>
              )}
            </Button>
          )}

          <div className="border-t border-gray-100 pt-4 text-center text-xs text-gray-500">
            Already have an account?{" "}
            <Link
              to="/login"
              state={returnTo ? { returnTo } : undefined}
              className="font-bold text-etukas-red hover:underline"
            >
              Sign in to Customer Account
            </Link>
          </div>
        </form>
      </div>
    </main>
  );
}
