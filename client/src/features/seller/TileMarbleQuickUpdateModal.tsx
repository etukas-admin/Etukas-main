import { useState } from "react";
import { X } from "lucide-react";
import type { SellerProductListing } from "../../services/api";
import {
  calcTilePricePerBox,
  type SellerTileMarbleQuickUpdateInput
} from "../../types/tilesMarbles";

interface TileMarbleQuickUpdateModalProps {
  listing: SellerProductListing;
  isSaving: boolean;
  errorMessage?: string | null;
  onCancel: () => void;
  onSubmit: (payload: SellerTileMarbleQuickUpdateInput) => Promise<void> | void;
}

export function TileMarbleQuickUpdateModal({
  listing,
  isSaving,
  errorMessage,
  onCancel,
  onSubmit
}: TileMarbleQuickUpdateModalProps) {
  const meta = listing.product.tileMarbleMetadata;
  const isTile = meta?.productMode !== "MARBLE";

  const [pricePerSqFt, setPricePerSqFt] = useState<string>(
    String(meta?.pricePerSqFt ?? Math.round(listing.priceMinor / 100))
  );
  const [stockValue, setStockValue] = useState<string>(
    String(
      isTile
        ? meta?.stockBoxes ?? listing.stockQuantity
        : meta?.availableLotSqFt ?? listing.stockQuantity
    )
  );
  const [gstIncluded, setGstIncluded] = useState<boolean>(
    meta?.gstIncluded ?? true
  );
  const [isActive, setIsActive] = useState<boolean>(listing.isActive);

  const sqFtPerBox = meta?.sqFtPerBox ?? 16;
  const previewPricePerBox = calcTilePricePerBox(
    Number(pricePerSqFt) || 0,
    sqFtPerBox
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const rate = Math.max(1, Number(pricePerSqFt) || 1);
    const stock = Math.max(0, Math.round(Number(stockValue) || 0));
    await onSubmit({
      pricePerSqFt: rate,
      ...(isTile ? { stockBoxes: stock } : { availableLotSqFt: stock }),
      gstIncluded,
      isActive
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
          <div>
            <h3 className="text-base font-black text-gray-900">
              Quick Stock &amp; Price Update
            </h3>
            <p className="text-xs text-gray-500">{listing.product.name}</p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
          >
            <X size={18} />
          </button>
        </div>

        {errorMessage ? (
          <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
            {errorMessage}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div>
            <label className="block text-xs font-black uppercase text-gray-700">
              Price per Sq. Ft. (₹)
            </label>
            <input
              type="number"
              min={1}
              required
              value={pricePerSqFt}
              onChange={(e) => setPricePerSqFt(e.target.value)}
              className="mt-1 min-h-[48px] w-full rounded-xl border border-gray-300 px-3.5 text-base font-black outline-none focus:border-etukas-red"
            />
            {isTile ? (
              <p className="mt-1 text-xs font-bold text-emerald-700">
                Auto-calculated: ₹{previewPricePerBox.toLocaleString("en-IN")} / box ({sqFtPerBox} sq. ft.)
              </p>
            ) : null}
          </div>

          <div>
            <label className="block text-xs font-black uppercase text-gray-700">
              {isTile ? "Boxes in Stock" : "Available Lot Sq. Ft."}
            </label>
            <input
              type="number"
              min={0}
              required
              value={stockValue}
              onChange={(e) => setStockValue(e.target.value)}
              className="mt-1 min-h-[48px] w-full rounded-xl border border-gray-300 px-3.5 text-base font-black outline-none focus:border-etukas-red"
            />
          </div>

          <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl border border-gray-200 px-3 text-xs font-bold text-gray-800">
            <span>GST Included</span>
            <input
              type="checkbox"
              checked={gstIncluded}
              onChange={(e) => setGstIncluded(e.target.checked)}
              className="h-4 w-4 accent-etukas-green"
            />
          </label>

          <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl border border-gray-200 px-3 text-xs font-bold text-gray-800">
            <span>Active on Marketplace</span>
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 accent-etukas-green"
            />
          </label>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onCancel}
              className="min-h-[44px] rounded-xl border border-gray-300 bg-white px-4 text-xs font-extrabold text-gray-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="min-h-[44px] rounded-xl bg-etukas-green px-5 text-xs font-black text-white shadow-sm hover:brightness-110 disabled:opacity-60"
            >
              {isSaving ? "Updating..." : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
