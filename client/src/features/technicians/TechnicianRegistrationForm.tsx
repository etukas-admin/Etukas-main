import { useCallback, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import {
  ArrowRight,
  BadgeCheck,
  Calendar,
  Camera,
  CheckCircle2,
  DollarSign,
  LocateFixed,
  MapPin,
  Plus,
  ShieldCheck,
  Sparkles,
  Upload,
  Users,
  Wrench,
  X
} from "lucide-react";
import {
  TECHNICIAN_KYC_BADGE_OPTIONS,
  TECHNICIAN_PRICING_MODE_META,
  TECHNICIAN_PRICING_MODES,
  type TechnicianPricingMode
} from "@etukas/shared";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import {
  marketplaceApi,
  type SellerRegistrationResult,
  type TechnicianRegistrationInput
} from "../../services/api";
import { compressImageFileToDataUrl } from "./imageCompress";
import {
  AVAILABLE_SKILLS,
  DAYS_OF_WEEK,
  DISTANCE_OPTIONS,
  TECHNICIAN_AVATARS,
  WORKING_HOUR_OPTIONS
} from "./technicianAvatars";

type Props = {
  initialContact: {
    contactPerson: string;
    mobile: string;
    email: string;
    tempPassword?: string;
  };
  registrationToken?: string | null;
  onSuccess: (result: SellerRegistrationResult) => void;
  onBack: () => void;
};

export function TechnicianRegistrationForm({ initialContact, registrationToken, onSuccess, onBack }: Props) {
  const [businessName, setBusinessName] = useState(
    initialContact.contactPerson ? `${initialContact.contactPerson} Technical Services` : ""
  );
  const [selectedSkills, setSelectedSkills] = useState<string[]>(["Plumber"]);
  const [customSkillInput, setCustomSkillInput] = useState("");

  // No hardcoded Kakinada defaults — capture real partner location!
  const [addressLine1, setAddressLine1] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [latitude, setLatitude] = useState<number | undefined>(undefined);
  const [longitude, setLongitude] = useState<number | undefined>(undefined);
  const [isLocating, setIsLocating] = useState(false);
  const [locationMsg, setLocationMsg] = useState<string | null>(null);

  const [serviceRadiusKm, setServiceRadiusKm] = useState<number>(25);
  const [selectedDays, setSelectedDays] = useState<string[]>(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]);
  const [workingHours, setWorkingHours] = useState<string>(WORKING_HOUR_OPTIONS[0]);

  const [pricingMode, setPricingMode] = useState<TechnicianPricingMode>("VISIT_INSPECTION");
  const [visitCharge, setVisitCharge] = useState<number>(199);
  const [chargePerHour, setChargePerHour] = useState<number>(350);
  const [chargePerDay, setChargePerDay] = useState<number>(1800);
  const [crewSize, setCrewSize] = useState<number>(1);
  const [kycBadges, setKycBadges] = useState<string[]>(["ID Verified"]);

  const [selectedAvatar, setSelectedAvatar] = useState<string>(TECHNICIAN_AVATARS[0].url);
  const [isCompressingPhoto, setIsCompressingPhoto] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const [experienceYears, setExperienceYears] = useState<number>(3);
  const [bio, setBio] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const toggleSkill = (skill: string) => {
    if (selectedSkills.includes(skill)) {
      if (selectedSkills.length === 1) {
        setFormError("Please select at least one skill or category.");
        return;
      }
      setFormError(null);
      setSelectedSkills(selectedSkills.filter((s) => s !== skill));
    } else {
      setFormError(null);
      setSelectedSkills([...selectedSkills, skill]);
    }
  };

  const addCustomSkill = () => {
    const trimmed = customSkillInput.trim();
    if (!trimmed) return;
    if (!selectedSkills.includes(trimmed)) setSelectedSkills([...selectedSkills, trimmed]);
    setCustomSkillInput("");
  };

  const toggleDay = (day: string) => {
    if (selectedDays.includes(day)) {
      if (selectedDays.length === 1) return;
      setSelectedDays(selectedDays.filter((d) => d !== day));
    } else {
      setSelectedDays([...selectedDays, day]);
    }
  };

  const toggleBadge = (badge: string) => {
    setKycBadges((prev) => (prev.includes(badge) ? prev.filter((b) => b !== badge) : [...prev, badge]));
  };

  const detectLiveLocation = useCallback(() => {
    setLocationMsg(null);
    if (!navigator.geolocation) {
      setLocationMsg("Geolocation not supported. Enter address manually.");
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setLatitude(lat);
        setLongitude(lng);
        setLocationMsg(`GPS captured: ${lat}, ${lng}`);
        setIsLocating(false);
      },
      () => {
        setLocationMsg("Location permission denied. You can still submit with your City & PIN.");
        setIsLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, []);

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError(null);
    setIsCompressingPhoto(true);
    try {
      const compressed = await compressImageFileToDataUrl(file, { maxDimension: 512, maxBytes: 500_000 });
      setSelectedAvatar(compressed);
    } catch (err: any) {
      setFormError(err?.message || "Could not process photo.");
    } finally {
      setIsCompressingPhoto(false);
    }
  };

  const registerMutation = useMutation({
    mutationFn: (payload: TechnicianRegistrationInput) => marketplaceApi.registerTechnician(payload),
    onSuccess: (data) => {
      onSuccess({
        sellerId: data.partnerId,
        partnerId: data.partnerId,
        businessName: data.businessName,
        storeName: data.businessName,
        storeCity: data.technician.city,
        email: data.technician.email,
        username: data.technician.email,
        registrationStep: 2,
        welcomeEmailSent: data.welcomeEmailSent,
        tempPassword: initialContact.tempPassword,
        message: data.message
      });
    },
    onError: (err: any) => setFormError(err.message || "Failed to submit technician registration")
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!businessName.trim() || !addressLine1.trim() || !city.trim() || !state.trim() || !postalCode.trim()) {
      setFormError("Please fill business name and full base address (City, State, PIN).");
      return;
    }
    if (selectedSkills.length === 0) {
      setFormError("Please select at least one skill.");
      return;
    }

    setFormError(null);
    registerMutation.mutate({
      registrationToken: registrationToken || undefined,
      tempPassword: initialContact.tempPassword,
      contactPerson: initialContact.contactPerson,
      mobile: initialContact.mobile,
      email: initialContact.email,
      businessName: businessName.trim(),
      categories: selectedSkills,
      pricingMode,
      visitCharge: Number(visitCharge) || 0,
      chargePerHour: Number(chargePerHour) || 0,
      chargePerDay: Number(chargePerDay) || 0,
      crewSize: Math.max(1, Number(crewSize) || 1),
      addressLine1: addressLine1.trim(),
      city: city.trim(),
      state: state.trim(),
      postalCode: postalCode.trim(),
      latitude,
      longitude,
      serviceRadiusKm,
      availableDays: selectedDays,
      workingHours,
      avatar: selectedAvatar,
      portfolioImages: [],
      kycBadges,
      experienceYears: Math.max(0, Number(experienceYears) || 1),
      bio: bio.trim() || undefined
    });
  };

  return (
    <form onSubmit={handleSubmit} className="rounded-2xl border border-gray-100 bg-white p-5 shadow-xl sm:p-8">
      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-etukas-red text-white">
          <Wrench size={22} />
        </div>
        <div>
          <h2 className="text-xl font-extrabold text-gray-900">Technician &amp; Professional Setup</h2>
          <p className="text-sm text-gray-500">Set your skills, pricing model, crew size, coverage radius &amp; live location</p>
        </div>
      </div>

      {formError && <div className="mb-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{formError}</div>}

      {/* Business Name */}
      <div className="mb-5">
        <label className="block text-sm font-semibold text-gray-700">
          Service / Business Name *
          <Input value={businessName} onChange={(e) => setBusinessName(e.target.value)} required className="mt-1.5" />
        </label>
      </div>

      {/* Skills */}
      <div className="mb-5 rounded-2xl border border-orange-100 bg-orange-50/30 p-4">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-gray-900">
            <Sparkles size={15} className="text-orange-500" /> Service Categories &amp; Skills *
          </h3>
          <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-orange-600">{selectedSkills.length} Selected</span>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {selectedSkills.map((skill) => (
            <span key={skill} className="inline-flex items-center gap-1 rounded-full bg-orange-500 px-3 py-1 text-xs font-bold text-white">
              {skill}
              <button type="button" onClick={() => toggleSkill(skill)}><X size={12} /></button>
            </span>
          ))}
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {AVAILABLE_SKILLS.map((skill) => {
            const active = selectedSkills.includes(skill);
            return (
              <button
                key={skill}
                type="button"
                onClick={() => toggleSkill(skill)}
                className={`inline-flex min-h-[36px] items-center gap-1 rounded-full px-3 text-xs font-semibold transition ${
                  active ? "bg-orange-500 text-white" : "border border-gray-300 bg-white text-gray-700"
                }`}
              >
                {active ? <CheckCircle2 size={13} /> : <Plus size={13} />}
                {skill}
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex gap-2">
          <Input
            value={customSkillInput}
            onChange={(e) => setCustomSkillInput(e.target.value)}
            placeholder="Add custom skill..."
            className="h-10 text-xs"
          />
          <Button type="button" variant="secondary" onClick={addCustomSkill} className="h-10 shrink-0 text-xs">
            <Plus size={14} /> Add
          </Button>
        </div>
      </div>

      {/* Pricing Model & Crew Size */}
      <div className="mb-5 rounded-2xl border border-gray-100 bg-gray-50/70 p-4">
        <h3 className="flex items-center gap-1.5 text-sm font-bold text-gray-900">
          <DollarSign size={16} className="text-emerald-600" /> How Do You Charge? *
        </h3>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {TECHNICIAN_PRICING_MODES.map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setPricingMode(mode)}
              className={`rounded-xl border p-3 text-left text-xs transition ${
                pricingMode === mode ? "border-etukas-red bg-rose-50 text-gray-900" : "border-gray-200 bg-white text-gray-700"
              }`}
            >
              <p className="font-extrabold">{TECHNICIAN_PRICING_MODE_META[mode].label}</p>
              <p className="mt-0.5 text-[11px] text-gray-500">{TECHNICIAN_PRICING_MODE_META[mode].hint}</p>
            </button>
          ))}
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-4">
          <label className="text-xs font-semibold text-gray-700">
            Visit / Inspection (₹)
            <Input type="number" min={0} value={visitCharge} onChange={(e) => setVisitCharge(Number(e.target.value))} className="mt-1 tabular-nums" />
          </label>
          <label className="text-xs font-semibold text-gray-700">
            Hourly Rate (₹)
            <Input type="number" min={0} value={chargePerHour} onChange={(e) => setChargePerHour(Number(e.target.value))} className="mt-1 tabular-nums" />
          </label>
          <label className="text-xs font-semibold text-gray-700">
            Full Day Rate (₹)
            <Input type="number" min={0} value={chargePerDay} onChange={(e) => setChargePerDay(Number(e.target.value))} className="mt-1 tabular-nums" />
          </label>
          <label className="text-xs font-semibold text-gray-700">
            <span className="inline-flex items-center gap-1"><Users size={12} /> Crew Size</span>
            <Input type="number" min={1} max={50} value={crewSize} onChange={(e) => setCrewSize(Number(e.target.value))} className="mt-1 tabular-nums" />
          </label>
        </div>
      </div>

      {/* Coverage & Schedule */}
      <div className="mb-5 grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-gray-100 bg-gray-50/70 p-4">
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-gray-900">
            <MapPin size={15} className="text-blue-500" /> Travel Radius
          </h3>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {DISTANCE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setServiceRadiusKm(opt.value)}
                className={`rounded-xl border p-2.5 text-xs font-bold ${
                  serviceRadiusKm === opt.value ? "border-blue-500 bg-blue-50 text-blue-900" : "border-gray-200 bg-white text-gray-700"
                }`}
              >
                {opt.value} km
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-gray-100 bg-gray-50/70 p-4">
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-gray-900">
            <Calendar size={15} className="text-indigo-500" /> Available Days &amp; Hours
          </h3>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {DAYS_OF_WEEK.map((day) => (
              <button
                key={day}
                type="button"
                onClick={() => toggleDay(day)}
                className={`h-9 w-11 rounded-lg text-xs font-bold ${
                  selectedDays.includes(day) ? "bg-indigo-600 text-white" : "border border-gray-200 bg-white text-gray-600"
                }`}
              >
                {day}
              </button>
            ))}
          </div>
          <select
            value={workingHours}
            onChange={(e) => setWorkingHours(e.target.value)}
            className="mt-3 h-10 w-full rounded-md border border-gray-300 bg-white px-3 text-xs"
          >
            {WORKING_HOUR_OPTIONS.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
          </select>
        </div>
      </div>

      {/* Location (NO hardcoded Kakinada defaults) */}
      <div className="mb-5 rounded-2xl border border-gray-100 bg-gray-50/70 p-4">
        <h3 className="flex items-center gap-1.5 text-sm font-bold text-gray-900">
          <MapPin size={16} className="text-red-500" /> Base Location *
        </h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-semibold text-gray-700 sm:col-span-2">
            Address / Workshop *
            <Input value={addressLine1} onChange={(e) => setAddressLine1(e.target.value)} required placeholder="Door no, street, area" className="mt-1 text-xs" />
          </label>
          <label className="text-xs font-semibold text-gray-700">
            City / Town *
            <Input value={city} onChange={(e) => setCity(e.target.value)} required placeholder="e.g. Vijayawada, Guntur, Hyderabad" className="mt-1 text-xs" />
          </label>
          <label className="text-xs font-semibold text-gray-700">
            State *
            <Input value={state} onChange={(e) => setState(e.target.value)} required placeholder="e.g. Andhra Pradesh, Telangana" className="mt-1 text-xs" />
          </label>
          <label className="text-xs font-semibold text-gray-700">
            Postal Code *
            <Input value={postalCode} onChange={(e) => setPostalCode(e.target.value)} required placeholder="6-digit PIN" className="mt-1 text-xs" />
          </label>
          <div className="flex items-end">
            <Button type="button" variant="secondary" onClick={detectLiveLocation} disabled={isLocating} className="h-10 w-full text-xs font-bold">
              <LocateFixed size={15} /> {isLocating ? "Capturing GPS..." : "Capture Live GPS"}
            </Button>
          </div>
        </div>
        {locationMsg && <p className="mt-2 text-xs font-medium text-emerald-700">{locationMsg}</p>}
      </div>

      {/* Avatar & Badges */}
      <div className="mb-5 rounded-2xl border border-gray-100 bg-gray-50/70 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-gray-900">
            <Camera size={16} className="text-purple-600" /> Profile Avatar *
          </h3>
          <button
            type="button"
            disabled={isCompressingPhoto}
            onClick={() => fileRef.current?.click()}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-purple-200 bg-purple-50 px-3 text-xs font-bold text-purple-700"
          >
            <Upload size={13} /> {isCompressingPhoto ? "Compressing..." : "Upload Photo (Auto-compressed)"}
          </button>
        </div>
        <input ref={fileRef} type="file" accept="image/*" onChange={handlePhotoSelect} className="hidden" />

        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {TECHNICIAN_AVATARS.map((av) => (
            <button
              key={av.id}
              type="button"
              onClick={() => setSelectedAvatar(av.url)}
              className={`flex flex-col items-center rounded-xl border-2 p-2 text-center ${
                selectedAvatar === av.url ? "border-etukas-red bg-white shadow-sm" : "border-gray-200 bg-white/70"
              }`}
            >
              <img src={av.url} alt={av.label} className="h-12 w-12 object-contain" />
              <span className="mt-1 text-[10px] font-bold text-gray-800">{av.label}</span>
            </button>
          ))}
        </div>

        <div className="mt-4">
          <p className="flex items-center gap-1 text-xs font-bold text-gray-700">
            <ShieldCheck size={14} className="text-blue-600" /> Credentials / Badges
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {TECHNICIAN_KYC_BADGE_OPTIONS.map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => toggleBadge(b)}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                  kycBadges.includes(b) ? "border-blue-600 bg-blue-50 text-blue-800" : "border-gray-200 bg-white text-gray-600"
                }`}
              >
                {kycBadges.includes(b) && <BadgeCheck size={11} className="mr-1 inline" />}
                {b}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Experience & Bio */}
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <label className="text-xs font-semibold text-gray-700">
          Years of Experience *
          <Input type="number" min={0} max={60} value={experienceYears} onChange={(e) => setExperienceYears(Number(e.target.value))} className="mt-1" />
        </label>
        <label className="text-xs font-semibold text-gray-700 sm:col-span-2">
          Short Bio / Specializations
          <textarea
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            rows={2}
            placeholder="Describe your projects, tools, and certifications..."
            className="mt-1 w-full rounded-md border border-gray-300 p-2 text-xs"
          />
        </label>
      </div>

      <div className="flex gap-3">
        <Button type="button" variant="secondary" onClick={onBack} className="min-h-[44px]">Back</Button>
        <Button type="submit" disabled={registerMutation.isPending || isCompressingPhoto} className="min-h-[44px] flex-1 font-bold">
          {registerMutation.isPending ? "Submitting..." : <>Register as Technician Partner <ArrowRight size={17} /></>}
        </Button>
      </div>
    </form>
  );
}
