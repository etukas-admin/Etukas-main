import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  ImagePlus,
  MapPin,
  Megaphone,
  Pencil,
  Radio,
  Sparkles,
  Trash2,
  X
} from "lucide-react";
import { PROMOTION_RADIUS_OPTIONS_KM } from "@etukas/shared";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { queryKeys } from "../../lib/queryKeys";
import {
  API_BASE,
  marketplaceApi,
  type PartnerPromotion,
  type SellerProductListing
} from "../../services/api";
import { SpotlightPromotionCard } from "../../components/promotions/SpotlightPromotionCard";

interface PartnerPromotionsSectionProps {
  storeName: string;
  storeCity?: string;
  storeLogoUrl?: string | null;
  defaultRadiusKm?: number;
  verificationStatus?: string;
  listings?: SellerProductListing[];
}

const QUICK_OFFER_SUGGESTIONS = [
  "Items at ₹199",
  "Cement at ₹365/bag",
  "Flat ₹1,200 OFF/Ton",
  "Free Site Unloading",
  "Up to 20% OFF Today"
] as const;

function getListingThumb(listing?: SellerProductListing): string | null {
  if (!listing?.product?.images?.length) return null;
  const img = listing.product.images[0];
  if (img.url && img.url.trim() !== "") return img.url;
  return `${API_BASE}/seller/products/${encodeURIComponent(listing.id)}/images/${encodeURIComponent(img.id)}/data`;
}

export function PartnerPromotionsSection({
  storeName,
  storeCity,
  storeLogoUrl,
  defaultRadiusKm = 25,
  verificationStatus = "APPROVED",
  listings = []
}: PartnerPromotionsSectionProps) {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState(storeName || "");
  const [description, setDescription] = useState("");
  const [offerText, setOfferText] = useState("");
  const [radiusKm, setRadiusKm] = useState<number>(defaultRadiusKm || 25);
  const [selectedStoreProductId, setSelectedStoreProductId] = useState<string>("");
  const [customImageBase64, setCustomImageBase64] = useState<string | undefined>(undefined);
  const [customImagePreview, setCustomImagePreview] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  const promotionsQuery = useQuery({
    queryKey: queryKeys.seller.promotions(),
    queryFn: ({ signal }) => marketplaceApi.sellerPromotions({ signal })
  });

  const promotions = promotionsQuery.data ?? [];

  const resetForm = () => {
    setEditingId(null);
    setTitle(storeName || "");
    setDescription("");
    setOfferText("");
    setRadiusKm(defaultRadiusKm || 25);
    setSelectedStoreProductId("");
    setCustomImageBase64(undefined);
    setCustomImagePreview(null);
    setFormError(null);
  };

  const invalidatePromoQueries = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.seller.promotions() });
    void queryClient.invalidateQueries({ queryKey: queryKeys.promotions.all });
  };

  const createMutation = useMutation({
    mutationFn: () =>
      marketplaceApi.sellerCreatePromotion({
        title: title.trim(),
        description: description.trim(),
        offerText: offerText.trim(),
        radiusKm: Math.min(500, Math.max(1, Math.round(Number(radiusKm) || 25))),
        storeProductId: selectedStoreProductId || undefined,
        imageBase64: customImageBase64,
        isActive: true
      }),
    onSuccess: () => {
      resetForm();
      setSuccessBanner("Your store offer is now promoted! Customers within your selected radius will see it in IN THE SPOTLIGHT.");
      invalidatePromoQueries();
      setTimeout(() => setSuccessBanner(null), 5000);
    },
    onError: (err: Error) => {
      setFormError(err.message || "Failed to publish promotion.");
    }
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Parameters<typeof marketplaceApi.sellerUpdatePromotion>[1] }) =>
      marketplaceApi.sellerUpdatePromotion(id, payload),
    onSuccess: () => {
      if (editingId) {
        resetForm();
        setSuccessBanner("Promotion updated successfully!");
        setTimeout(() => setSuccessBanner(null), 4000);
      }
      invalidatePromoQueries();
    },
    onError: (err: Error) => {
      setFormError(err.message || "Failed to update promotion.");
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => marketplaceApi.sellerDeletePromotion(id),
    onSuccess: (_res, deletedId) => {
      if (editingId === deletedId) {
        resetForm();
      }
      invalidatePromoQueries();
    }
  });

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setFormError("Please select a JPG, PNG, or WebP image.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFormError("Image size must be 5 MB or less.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const b64 = String(reader.result);
      setCustomImageBase64(b64);
      setCustomImagePreview(b64);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleStartEdit = (promo: PartnerPromotion) => {
    setEditingId(promo.id);
    setTitle(promo.title);
    setDescription(promo.description);
    setOfferText(promo.offerText);
    setRadiusKm(promo.radiusKm);
    setSelectedStoreProductId(promo.storeProductId || "");
    setCustomImageBase64(undefined);
    setCustomImagePreview(promo.imageUrl || null);
    setFormError(null);
    setSuccessBanner(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSuccessBanner(null);

    if (title.trim().length < 2) {
      setFormError("Please enter a promotion title (at least 2 characters).");
      return;
    }
    if (description.trim().length < 4) {
      setFormError("Please enter a short offer description.");
      return;
    }
    if (offerText.trim().length < 2) {
      setFormError("Please enter the offer highlight (e.g. Items at ₹199 or Bags at ₹365).");
      return;
    }

    if (editingId) {
      updateMutation.mutate({
        id: editingId,
        payload: {
          title: title.trim(),
          description: description.trim(),
          offerText: offerText.trim(),
          radiusKm: Math.min(500, Math.max(1, Math.round(Number(radiusKm) || 25))),
          storeProductId: selectedStoreProductId,
          ...(customImageBase64 ? { imageBase64: customImageBase64 } : {})
        }
      });
    } else {
      createMutation.mutate();
    }
  };

  const selectedProductObj = listings.find((l) => l.id === selectedStoreProductId);
  const previewImage =
    customImagePreview ||
    getListingThumb(selectedProductObj) ||
    getListingThumb(listings[0]) ||
    "/images/pngimages/cement.webp";

  const isSaving = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="space-y-6">
      {/* Top Section Banner */}
      <div className="rounded-2xl border border-orange-200/80 bg-gradient-to-r from-gray-900 via-slate-900 to-orange-950 p-5 text-white shadow-sm sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-500 to-red-500 text-white shadow-lg shadow-orange-500/25">
              <Megaphone size={24} />
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full border border-orange-400/30 bg-orange-500/20 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-orange-300">
                <Sparkles size={12} /> Promotions
              </div>
              <h2 className="mt-1 text-xl font-black tracking-tight sm:text-2xl">
                Promote Your Store Offers
              </h2>
              <p className="mt-0.5 text-xs text-gray-300 sm:text-sm">
                Showcase your store deals in the customer marketplace <strong>IN THE SPOTLIGHT</strong> carousel within your selected delivery radius.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-semibold text-orange-200 sm:self-center">
            <Radio size={15} className="text-emerald-400" />
            <span>
              {promotions.filter((p) => p.isActive).length} Active Spotlight{" "}
              {promotions.filter((p) => p.isActive).length === 1 ? "Offer" : "Offers"}
            </span>
          </div>
        </div>
      </div>

      {verificationStatus !== "APPROVED" && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs font-medium text-amber-900 sm:text-sm">
          <strong>Note:</strong> You can create and preview store promotions right now. They will automatically go live to nearby customers as soon as your partner account is verified by Admin.
        </div>
      )}

      {successBanner && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-bold text-emerald-800 sm:text-sm">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={18} className="shrink-0 text-emerald-600" />
            <span>{successBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessBanner(null)}
            className="rounded-lg p-1 text-emerald-700 hover:bg-emerald-100"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* Main Grid: Promotion Creator Form + Live Customer Card Preview */}
      <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        {/* Left: Promote Your Store Offers Form */}
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6 space-y-5"
        >
          <div className="flex items-center justify-between border-b border-gray-100 pb-3.5">
            <div>
              <h3 className="text-base font-extrabold text-gray-900 sm:text-lg">
                {editingId ? "Edit Store Promotion" : "Create Spotlight Offer"}
              </h3>
              <p className="text-xs text-gray-500">
                Fill in your title, description, offer callout, and target radius
              </p>
            </div>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1 text-xs font-bold text-gray-600 hover:bg-gray-50"
              >
                <X size={13} /> Cancel Edit
              </button>
            )}
          </div>

          {formError && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-600">
              {formError}
            </div>
          )}

          {/* 1. Title */}
          <div>
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-700">
                Title *
              </label>
              {storeName && title !== storeName && (
                <button
                  type="button"
                  onClick={() => setTitle(storeName)}
                  className="text-[11px] font-bold text-orange-600 hover:underline"
                >
                  Use Store Name ({storeName})
                </button>
              )}
            </div>
            <Input
              required
              maxLength={80}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Sri Lakshmi Building Materials"
              className="mt-1.5"
            />
          </div>

          {/* 2. Description */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-700">
              Description *
            </label>
            <Input
              required
              maxLength={140}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Quality cement, steel & bricks that build strong homes"
              className="mt-1.5"
            />
            <p className="mt-1 text-[11px] text-gray-400">
              {description.length}/140 characters • Appears right under your title
            </p>
          </div>

          {/* 3. Offer */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-700">
              Offer *
            </label>
            <Input
              required
              maxLength={60}
              value={offerText}
              onChange={(e) => setOfferText(e.target.value)}
              placeholder="e.g. Items at ₹199 or Cement at ₹365/bag"
              className="mt-1.5"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {QUICK_OFFER_SUGGESTIONS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setOfferText(chip)}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                    offerText === chip
                      ? "border-etukas-red bg-red-50 text-etukas-red"
                      : "border-gray-200 bg-gray-50 text-gray-600 hover:border-orange-300 hover:bg-orange-50/50"
                  }`}
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>

          {/* 4. Select Promotion Radius */}
          <div className="rounded-2xl border border-orange-100 bg-orange-50/40 p-4">
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-gray-800">
                <MapPin size={14} className="text-etukas-red" />
                <span>Select Promotion Radius *</span>
              </label>
              <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-extrabold text-orange-700 shadow-2xs border border-orange-200">
                {radiusKm} km radius
              </span>
            </div>
            <p className="mt-1 text-xs text-gray-600">
              Only customers located within <strong>{radiusKm} km</strong> of{" "}
              <strong>{storeCity || "your store"}</strong> will see this promotion card.
            </p>

            <div className="mt-3 flex flex-wrap gap-2">
              {PROMOTION_RADIUS_OPTIONS_KM.map((km) => (
                <button
                  key={km}
                  type="button"
                  onClick={() => setRadiusKm(km)}
                  className={`rounded-xl border px-3.5 py-2 text-xs font-extrabold transition ${
                    radiusKm === km
                      ? "border-orange-500 bg-orange-500 text-white shadow-xs"
                      : "border-gray-200 bg-white text-gray-700 hover:border-orange-300"
                  }`}
                >
                  {km} km
                </button>
              ))}
              <div className="flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-2.5 py-1">
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={radiusKm}
                  onChange={(e) => setRadiusKm(Math.min(500, Math.max(1, Number(e.target.value) || 1)))}
                  aria-label="Custom promotion radius in kilometers"
                  className="w-14 text-center text-xs font-bold text-gray-900 outline-none"
                />
                <span className="text-[11px] font-semibold text-gray-400">km</span>
              </div>
            </div>
          </div>

          {/* 5. Optional Featured Product / Custom Showcase Photo */}
          <div className="grid gap-3 sm:grid-cols-2">
            {listings.length > 0 && (
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700">
                  Link Featured Product <span className="font-normal text-gray-400">(optional)</span>
                </label>
                <select
                  value={selectedStoreProductId}
                  onChange={(e) => setSelectedStoreProductId(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-md border border-gray-300 bg-white px-3 text-xs font-medium text-gray-800 outline-none focus:border-orange-500"
                >
                  <option value="">All Store Products (Storefront)</option>
                  {listings.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.product.name} — ₹{(item.priceMinor / 100).toLocaleString("en-IN")}/{item.product.unit}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-700">
                Offer Image <span className="font-normal text-gray-400">(optional)</span>
              </label>
              <div className="mt-1.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-md border border-dashed border-gray-300 bg-gray-50 px-3 text-xs font-bold text-gray-700 hover:border-orange-400 hover:bg-orange-50/40"
                >
                  <ImagePlus size={15} className="text-orange-500" />
                  <span>{customImagePreview ? "Change Image" : "Upload Offer Photo"}</span>
                </button>
                {customImagePreview && (
                  <button
                    type="button"
                    onClick={() => {
                      setCustomImageBase64(undefined);
                      setCustomImagePreview(null);
                    }}
                    className="rounded-md border border-gray-200 p-2 text-gray-500 hover:bg-red-50 hover:text-red-600"
                    title="Reset image"
                  >
                    <X size={15} />
                  </button>
                )}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleImageUpload}
                className="hidden"
              />
            </div>
          </div>

          {/* 6. Promote CTA */}
          <Button
            type="submit"
            disabled={isSaving}
            className="h-11 w-full bg-gradient-to-r from-[#e23744] to-orange-500 text-sm font-black text-white shadow-md shadow-red-500/20 hover:opacity-95"
          >
            <Megaphone size={17} />
            <span>
              {isSaving
                ? editingId
                  ? "Saving Promotion..."
                  : "Promoting Offer..."
                : editingId
                ? "Update Promotion"
                : "Promote"}
            </span>
          </Button>
        </form>

        {/* Right: Live Marketplace Card Preview */}
        <div className="space-y-4">
          <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-500">
                Live Customer Preview
              </span>
              <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                Within {radiusKm} km
              </span>
            </div>

            <div className="rounded-2xl bg-gray-50/70 p-3 sm:p-4 border border-dashed border-gray-200">
              <p className="mb-2.5 text-[11px] font-bold tracking-[0.22em] text-[#686b78] uppercase">
                IN THE SPOTLIGHT
              </p>
              <SpotlightPromotionCard
                previewMode
                promotion={{
                  title: title || storeName || "Your Store Name",
                  description:
                    description || "Trusted building materials delivered straight to your site",
                  offerText: offerText || "Items at ₹199",
                  storeName: storeName || "Partner Store",
                  storeLogoUrl: storeLogoUrl ?? null,
                  imageUrl: previewImage,
                  targetUrl: "/products"
                }}
              />
              <div className="mt-3 flex justify-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#e23744]" />
                <span className="h-2 w-2 rounded-full bg-slate-300" />
              </div>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-gray-500">
              When customers browse the marketplace within <strong>{radiusKm} km</strong> of your store, tapping this card takes them straight to your{" "}
              {selectedStoreProductId ? "featured product" : "store catalog"}.
            </p>
          </div>
        </div>
      </div>

      {/* Existing Store Promotions List */}
      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-base font-extrabold text-gray-900 sm:text-lg">
              Your Promoted Offers ({promotions.length})
            </h3>
            <p className="text-xs text-gray-500">
              Manage, pause, or update radius for your store spotlight cards
            </p>
          </div>
        </div>

        {promotionsQuery.isLoading ? (
          <p className="py-6 text-center text-xs text-gray-500">Loading your promotions...</p>
        ) : promotions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-gray-200 bg-gray-50/60 py-10 text-center">
            <Megaphone size={28} className="mx-auto text-orange-400" />
            <p className="mt-2 text-sm font-bold text-gray-800">No promotions created yet</p>
            <p className="mt-1 text-xs text-gray-500">
              Use the form above to promote your first store offer to nearby buyers!
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {promotions.map((promo) => (
              <div
                key={promo.id}
                className={`rounded-2xl border p-3.5 transition ${
                  promo.isActive
                    ? "border-gray-200 bg-white"
                    : "border-gray-200 bg-gray-50 opacity-75"
                }`}
              >
                <SpotlightPromotionCard previewMode promotion={promo} />

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        promo.isActive
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-gray-200 text-gray-600"
                      }`}
                    >
                      {promo.isActive ? "Active" : "Paused"}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 border border-orange-200 px-2.5 py-0.5 text-[11px] font-bold text-orange-800">
                      <MapPin size={11} /> {promo.radiusKm} km radius
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        updateMutation.mutate({
                          id: promo.id,
                          payload: { isActive: !promo.isActive }
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-bold text-gray-700 hover:bg-gray-50"
                      title={promo.isActive ? "Pause promotion" : "Activate promotion"}
                    >
                      {promo.isActive ? <EyeOff size={13} /> : <Eye size={13} />}
                      <span>{promo.isActive ? "Pause" : "Activate"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleStartEdit(promo)}
                      className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-50"
                    >
                      <Pencil size={13} />
                      <span>Edit</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => deleteMutation.mutate(promo.id)}
                      disabled={deleteMutation.isPending}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-bold text-red-600 hover:bg-red-100"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
