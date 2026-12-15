import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ChevronRight,
  EyeOff,
  ImagePlus,
  RefreshCw,
  Tag,
  Trash2
} from "lucide-react";
import {
  AD_BANNER_ALLOWED_MIME_TYPES,
  AD_BANNER_MAX_BYTES,
  AD_BANNER_MAX_KB,
  AD_BANNER_MAX_LINK_LENGTH,
  AD_BANNER_MAX_NICKNAME_LENGTH,
  AD_BANNER_MAX_TITLE_LENGTH,
  AD_BANNER_RECOMMENDED_HEIGHT,
  AD_BANNER_RECOMMENDED_WIDTH,
  AD_BANNER_SLOTS,
  CUSTOMER_AD_BANNER_PAGES,
  DEFAULT_AD_BANNER_PAGE_KEY,
  PARTNER_AD_BANNER_PAGES,
  formatAdminBannerSlotLabel,
  getAdBannerPageConfig,
  getAdBannerSectionsForPage,
  sanitizeAdBannerLink,
  type AdBannerPageKey,
  type AdBannerSectionId
} from "@etukas/shared";
import { marketplaceApi, type AdminAdBannerImage } from "../../services/api";
import { queryKeys } from "../../lib/queryKeys";
import {
  MAX_SOURCE_BANNER_BYTES,
  convertBannerFileToWebP,
  fileToBase64,
  filterAdminAdBanners,
  formatFileSizeKb,
  groupAdminAdBannersByPageAndSection
} from "./adminUtils";
import { cn } from "../../lib/utils";

type AdminAdBannersManagerProps = {
  isAdmin: boolean;
  showToast: (type: "success" | "error", message: string) => void;
};

export function AdminAdBannersManager({
  isAdmin,
  showToast
}: AdminAdBannersManagerProps) {
  const queryClient = useQueryClient();
  const formRef = useRef<HTMLFormElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const conversionRunIdRef = useRef(0);

  const [selectedPageKey, setSelectedPageKey] =
    useState<AdBannerPageKey>(DEFAULT_AD_BANNER_PAGE_KEY);
  const [selectedSection, setSelectedSection] = useState<AdBannerSectionId>(1);
  const [selectedSlot, setSelectedSlot] = useState<number>(AD_BANNER_SLOTS[0]);
  const [nickname, setNickname] = useState("");
  const [bannerTitle, setBannerTitle] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [isOptimizingImage, setIsOptimizingImage] = useState(false);
  const [optimizationSummary, setOptimizationSummary] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const [listScope, setListScope] = useState<"SELECTED_PAGE" | "ALL_PAGES">(
    "SELECTED_PAGE"
  );
  const [sectionFilter, setSectionFilter] = useState<"ALL" | AdBannerSectionId>("ALL");
  const [currentOnly, setCurrentOnly] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmClearSectionKey, setConfirmClearSectionKey] = useState<string | null>(null);

  const adBannersQuery = useQuery({
    queryKey: queryKeys.banners.adminAds(),
    queryFn: ({ signal }) => marketplaceApi.adminAdBanners({ signal }),
    enabled: isAdmin
  });

  useEffect(() => {
    if (!bannerFile) {
      setPreviewUrl(null);
      return;
    }
    const objectUrl = URL.createObjectURL(bannerFile);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [bannerFile]);

  const pageConfig = getAdBannerPageConfig(selectedPageKey);
  const pageSections = getAdBannerSectionsForPage(selectedPageKey);

  // Keep selected section valid when switching between Home (3 sections) and category pages (Top Side only).
  useEffect(() => {
    if (!pageSections.some((section) => section.id === selectedSection)) {
      setSelectedSection(pageSections[0].id);
    }
    if (sectionFilter !== "ALL" && !pageSections.some((section) => section.id === sectionFilter)) {
      setSectionFilter("ALL");
    }
  }, [pageSections, sectionFilter, selectedSection]);

  const allBanners = adBannersQuery.data ?? [];

  const liveCountsByPage = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const banner of allBanners) {
      if (!banner.isCurrent) continue;
      const key = banner.pageKey ?? DEFAULT_AD_BANNER_PAGE_KEY;
      counts[key] = (counts[key] ?? 0) + 1;
    }
    return counts;
  }, [allBanners]);

  const liveSlotLookup = useMemo(() => {
    const map = new Map<number, AdminAdBannerImage>();
    for (const banner of allBanners) {
      if (
        banner.isCurrent &&
        (banner.pageKey ?? DEFAULT_AD_BANNER_PAGE_KEY) === selectedPageKey &&
        banner.section === selectedSection
      ) {
        map.set(banner.bannerNumber, banner);
      }
    }
    return map;
  }, [allBanners, selectedPageKey, selectedSection]);

  const saveAdBanner = useMutation({
    mutationFn: async () => {
      if (!bannerFile) throw new Error("Choose an image to upload.");
      if (bannerFile.size > AD_BANNER_MAX_BYTES) {
        throw new Error(`Choose an image that is ${AD_BANNER_MAX_KB} KB or smaller.`);
      }
      const trimmedLink = linkUrl.trim();
      const sanitizedLink = trimmedLink ? sanitizeAdBannerLink(trimmedLink) : null;
      if (trimmedLink && !sanitizedLink) {
        throw new Error(
          "Click-through link must start with / (internal route) or https://."
        );
      }
      return marketplaceApi.adminCreateAdBanner({
        pageKey: selectedPageKey,
        section: selectedSection,
        bannerNumber: selectedSlot,
        contentType: bannerFile.type,
        imageData: await fileToBase64(bannerFile),
        nickname: nickname.trim() || null,
        title: bannerTitle.trim() || null,
        linkUrl: sanitizedLink
      });
    },
    onSuccess: (created) => {
      setBannerFile(null);
      setOptimizationSummary(null);
      setNickname("");
      setBannerTitle("");
      setLinkUrl("");
      setFileError(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      void queryClient.invalidateQueries({ queryKey: queryKeys.banners.adminAds() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.banners.publicAds() });
      const targetPage = getAdBannerPageConfig(created.pageKey);
      showToast(
        "success",
        `Uploaded ${targetPage.shortLabel} · ${formatAdminBannerSlotLabel(
          created.bannerNumber,
          created.nickname
        )}.`
      );
    }
  });

  const deleteAdBanner = useMutation({
    mutationFn: marketplaceApi.adminDeleteAdBanner,
    onSuccess: () => {
      setConfirmDeleteId(null);
      void queryClient.invalidateQueries({ queryKey: queryKeys.banners.adminAds() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.banners.publicAds() });
      showToast("success", "Ad banner deleted.");
    }
  });

  const deleteSectionBanners = useMutation({
    mutationFn: async (ids: string[]) => {
      const results = await Promise.allSettled(
        ids.map((id) => marketplaceApi.adminDeleteAdBanner(id))
      );
      const deletedCount = results.filter((result) => result.status === "fulfilled").length;
      const failedCount = results.length - deletedCount;
      return { deletedCount, failedCount };
    },
    onSuccess: ({ deletedCount, failedCount }) => {
      if (failedCount > 0) {
        showToast(
          "error",
          deletedCount > 0
            ? `Deleted ${deletedCount} banner${deletedCount === 1 ? "" : "s"}, but ${failedCount} failed to delete. Please retry.`
            : "Could not delete banners. Please retry."
        );
        return;
      }
      showToast(
        "success",
        `Deleted ${deletedCount} banner${deletedCount === 1 ? "" : "s"}. Section is now hidden until a new banner is uploaded.`
      );
    },
    onSettled: () => {
      setConfirmClearSectionKey(null);
      void queryClient.invalidateQueries({ queryKey: queryKeys.banners.adminAds() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.banners.publicAds() });
    }
  });

  const filteredBanners = useMemo(
    () =>
      filterAdminAdBanners(
        allBanners,
        listScope === "SELECTED_PAGE" ? sectionFilter : "ALL",
        currentOnly,
        listScope === "SELECTED_PAGE" ? selectedPageKey : "ALL"
      ),
    [allBanners, currentOnly, listScope, sectionFilter, selectedPageKey]
  );

  const groupedBanners = useMemo(
    () => groupAdminAdBannersByPageAndSection(filteredBanners),
    [filteredBanners]
  );

  const handleReplaceSlot = (banner: AdminAdBannerImage) => {
    saveAdBanner.reset();
    conversionRunIdRef.current += 1;
    setIsOptimizingImage(false);
    setBannerFile(null);
    setOptimizationSummary(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    const targetPageKey = getAdBannerPageConfig(banner.pageKey).key;
    setSelectedPageKey(targetPageKey);
    setSelectedSection(banner.section as AdBannerSectionId);
    setSelectedSlot(banner.bannerNumber);
    setNickname(banner.nickname ?? "");
    setBannerTitle(banner.title ?? "");
    setLinkUrl(banner.linkUrl ?? "");
    setFileError(null);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  return (
    <div className="mt-4 space-y-5 rounded-xl border border-gray-200 bg-white p-4 sm:p-5">
      {/* Header & Refresh Sync Status */}
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <div>
          <h3 className="text-lg font-extrabold text-gray-900">
            Page-Specific Side-Scroll Banners
          </h3>
          <p className="mt-0.5 text-sm text-gray-600">
            Organize banners by page (e.g.{" "}
            <span className="font-semibold text-gray-800">
              Bricks Page Banners → Top Side Banners → Banner 1 (Nickname)
            </span>
            ). Deleting all live banners for a page hides its banner section until you upload a new
            banner.
          </p>
        </div>
        <span className="inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-800">
          <RefreshCw size={12} /> Reflects on page refresh
        </span>
      </div>

      {/* Page Selector Pills */}
      <div className="space-y-3">
        <div>
          <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-gray-500">
            Customer App Pages
          </p>
          <div className="no-scrollbar flex flex-wrap gap-1.5">
            {CUSTOMER_AD_BANNER_PAGES.map((page) => {
              const isSelected = page.key === selectedPageKey;
              const liveCount = liveCountsByPage[page.key] ?? 0;
              return (
                <button
                  key={page.key}
                  type="button"
                  onClick={() => {
                    saveAdBanner.reset();
                    setSelectedPageKey(page.key);
                    setListScope("SELECTED_PAGE");
                  }}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition",
                    isSelected
                      ? "border-etukas-red bg-etukas-red text-white shadow-xs"
                      : "border-gray-200 bg-gray-50 text-gray-700 hover:border-etukas-red/40 hover:bg-white"
                  )}
                >
                  <span>{page.shortLabel}</span>
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.5 text-[10px] font-extrabold leading-none",
                      isSelected
                        ? "bg-white/20 text-white"
                        : liveCount > 0
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-gray-200 text-gray-600"
                    )}
                  >
                    {liveCount}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-orange-700">
            Partner Pages (Hub &amp; Dashboard)
          </p>
          <div className="no-scrollbar flex flex-wrap gap-1.5">
            {PARTNER_AD_BANNER_PAGES.map((page) => {
              const isSelected = page.key === selectedPageKey;
              const liveCount = liveCountsByPage[page.key] ?? 0;
              return (
                <button
                  key={page.key}
                  type="button"
                  onClick={() => {
                    saveAdBanner.reset();
                    setSelectedPageKey(page.key);
                    setListScope("SELECTED_PAGE");
                  }}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition",
                    isSelected
                      ? "border-orange-600 bg-orange-600 text-white shadow-xs"
                      : "border-orange-200 bg-orange-50/70 text-orange-900 hover:border-orange-400 hover:bg-orange-50"
                  )}
                >
                  <span>{page.shortLabel}</span>
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.5 text-[10px] font-extrabold leading-none",
                      isSelected
                        ? "bg-white/20 text-white"
                        : liveCount > 0
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-orange-200/70 text-orange-900"
                    )}
                  >
                    {liveCount}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Image Requirements Notice */}
      <div className="rounded-lg border border-blue-100 bg-blue-50 p-3 text-xs text-blue-950 sm:text-sm">
        <strong>Image optimization:</strong> Upload JPEG, PNG, or WebP (up to 10 MB) — images are
        automatically scaled (max {AD_BANNER_RECOMMENDED_WIDTH} px wide) and converted to{" "}
        <strong>WebP (&le; {AD_BANNER_MAX_KB} KB)</strong> before storing in the database. Recommended
        ratio: <strong>2.05:1</strong> ({AD_BANNER_RECOMMENDED_WIDTH} ×{" "}
        {AD_BANNER_RECOMMENDED_HEIGHT} px or 3198 × 1560 px). Replacing a slot keeps its previous
        image in history.
      </div>

      {/* Structured Upload Form */}
      <form
        ref={formRef}
        className="grid gap-3 rounded-xl border border-gray-200 bg-gray-50/70 p-4 sm:grid-cols-2 lg:grid-cols-4"
        onSubmit={(event) => {
          event.preventDefault();
          saveAdBanner.mutate();
        }}
      >
        <label className="text-sm font-semibold">
          Target Page
          <select
            value={selectedPageKey}
            onChange={(event) => {
              saveAdBanner.reset();
              setSelectedPageKey(event.target.value as AdBannerPageKey);
            }}
            className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 font-normal"
          >
            <optgroup label="Customer App Pages">
              {CUSTOMER_AD_BANNER_PAGES.map((page) => (
                <option key={page.key} value={page.key}>
                  {page.label}
                </option>
              ))}
            </optgroup>
            <optgroup label="Partner Pages">
              {PARTNER_AD_BANNER_PAGES.map((page) => (
                <option key={page.key} value={page.key}>
                  {page.label}
                </option>
              ))}
            </optgroup>
          </select>
        </label>

        <label className="text-sm font-semibold">
          Banner Section
          <select
            value={selectedSection}
            onChange={(event) => {
              saveAdBanner.reset();
              setSelectedSection(Number(event.target.value) as AdBannerSectionId);
            }}
            className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 font-normal"
          >
            {pageSections.map((section) => (
              <option key={section.id} value={section.id}>
                {section.label}
              </option>
            ))}
          </select>
        </label>

        <label className="text-sm font-semibold">
          Banner Slot
          <select
            value={selectedSlot}
            onChange={(event) => {
              saveAdBanner.reset();
              setSelectedSlot(Number(event.target.value));
            }}
            className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 font-normal"
          >
            {AD_BANNER_SLOTS.map((slot) => {
              const existing = liveSlotLookup.get(slot);
              return (
                <option key={slot} value={slot}>
                  {formatAdminBannerSlotLabel(slot, existing?.nickname)}
                  {existing ? " · Live" : ""}
                </option>
              );
            })}
          </select>
        </label>

        <label className="text-sm font-semibold">
          <span className="inline-flex items-center gap-1.5">
            <span>Admin Nickname (optional)</span>
            <span
              title="Only visible in Admin Dashboard. Customers never see this label."
              className="inline-flex items-center gap-0.5 rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700"
            >
              <EyeOff size={10} /> Admin only
            </span>
          </span>
          <input
            type="text"
            value={nickname}
            maxLength={AD_BANNER_MAX_NICKNAME_LENGTH}
            onChange={(event) => setNickname(event.target.value)}
            placeholder="e.g., Red Clay Promo"
            className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 font-normal"
          />
        </label>

        <label className="text-sm font-semibold sm:col-span-2">
          Banner Image
          <input
            ref={fileInputRef}
            type="file"
            accept={AD_BANNER_ALLOWED_MIME_TYPES.join(",")}
            onChange={async (event) => {
              saveAdBanner.reset();
              const input = event.currentTarget;
              const file = input.files?.[0] ?? null;
              const runId = ++conversionRunIdRef.current;

              if (!file) {
                setBannerFile(null);
                setOptimizationSummary(null);
                setFileError(null);
                setIsOptimizingImage(false);
                return;
              }
              if (
                !AD_BANNER_ALLOWED_MIME_TYPES.includes(
                  file.type as (typeof AD_BANNER_ALLOWED_MIME_TYPES)[number]
                )
              ) {
                setBannerFile(null);
                setOptimizationSummary(null);
                setFileError("Choose a JPEG, PNG, or WebP image.");
                setIsOptimizingImage(false);
                input.value = "";
                return;
              }
              if (file.size > MAX_SOURCE_BANNER_BYTES) {
                setBannerFile(null);
                setOptimizationSummary(null);
                setFileError("Source image must be 10 MB or smaller.");
                setIsOptimizingImage(false);
                input.value = "";
                return;
              }

              setIsOptimizingImage(true);
              setFileError(null);
              setOptimizationSummary(null);

              try {
                const result = await convertBannerFileToWebP(file);
                if (runId !== conversionRunIdRef.current) return;
                setBannerFile(result.file);
                setOptimizationSummary(
                  result.converted
                    ? `Auto-converted to WebP · ${result.width} × ${result.height} px · ${formatFileSizeKb(result.originalBytes)} → ${formatFileSizeKb(result.convertedBytes)}`
                    : `WebP ready · ${result.width} × ${result.height} px · ${formatFileSizeKb(result.convertedBytes)}`
                );
              } catch (error) {
                if (runId !== conversionRunIdRef.current) return;
                setBannerFile(null);
                setOptimizationSummary(null);
                setFileError(
                  error instanceof Error ? error.message : "Could not process the selected image."
                );
                if (fileInputRef.current) fileInputRef.current.value = "";
              } finally {
                if (runId === conversionRunIdRef.current) {
                  setIsOptimizingImage(false);
                }
              }
            }}
            className="mt-1 block w-full rounded-lg border border-gray-300 bg-white px-3 py-1.5 font-normal"
          />
        </label>

        <label className="text-sm font-semibold">
          Customer Alt / Title (optional)
          <input
            type="text"
            value={bannerTitle}
            maxLength={AD_BANNER_MAX_TITLE_LENGTH}
            onChange={(event) => setBannerTitle(event.target.value)}
            placeholder={`e.g., ${pageConfig.shortLabel} Monsoon Deals`}
            className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 font-normal"
          />
        </label>

        <label className="text-sm font-semibold">
          Click-through Link (optional)
          <input
            type="text"
            value={linkUrl}
            maxLength={AD_BANNER_MAX_LINK_LENGTH}
            onChange={(event) => setLinkUrl(event.target.value)}
            placeholder={`${pageConfig.defaultLink} or https://...`}
            className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 font-normal"
          />
        </label>

        {isOptimizingImage ? (
          <p className="text-xs font-semibold text-gray-600 sm:col-span-2 lg:col-span-4">
            Optimizing &amp; converting image to WebP...
          </p>
        ) : null}

        {previewUrl ? (
          <div className="sm:col-span-2 lg:col-span-4">
            <p className="mb-1.5 text-xs font-bold text-gray-600">
              Customer Preview ({pageConfig.label} →{" "}
              {formatAdminBannerSlotLabel(selectedSlot, nickname)})
            </p>
            <img
              src={previewUrl}
              alt="Selected banner preview"
              className="aspect-[3198/1560] w-full max-w-md rounded-2xl border border-gray-200 bg-white object-cover object-center shadow-sm"
            />
            {optimizationSummary ? (
              <p className="mt-1.5 inline-flex items-center rounded-md bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                {optimizationSummary}
              </p>
            ) : null}
          </div>
        ) : null}

        {fileError || saveAdBanner.error ? (
          <p role="alert" className="text-sm font-medium text-red-700 sm:col-span-2 lg:col-span-4">
            {fileError ?? saveAdBanner.error?.message}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-3 sm:col-span-2 lg:col-span-4">
          <button
            type="submit"
            disabled={!bannerFile || isOptimizingImage || saveAdBanner.isPending}
            className="inline-flex items-center gap-2 rounded-lg bg-etukas-red px-4 py-2 text-sm font-bold text-white shadow-xs transition hover:bg-red-700 disabled:opacity-50"
          >
            <ImagePlus size={16} />
            {isOptimizingImage
              ? "Converting to WebP..."
              : saveAdBanner.isPending
              ? "Uploading..."
              : `Upload ${pageConfig.shortLabel} · Banner ${selectedSlot}`}
          </button>
          <span className="text-xs text-gray-500">
            Uploading to{" "}
            <strong className="text-gray-800">
              {pageConfig.label} →{" "}
              {pageSections.find((s) => s.id === selectedSection)?.label} →{" "}
              {formatAdminBannerSlotLabel(selectedSlot, nickname)}
            </strong>
          </span>
        </div>
      </form>

      {/* Filters & Hierarchical Banner Tree */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg bg-gray-100 p-0.5 text-xs font-bold">
            <button
              type="button"
              onClick={() => setListScope("SELECTED_PAGE")}
              className={cn(
                "rounded-md px-3 py-1.5 transition",
                listScope === "SELECTED_PAGE"
                  ? "bg-white text-etukas-red shadow-xs"
                  : "text-gray-600 hover:text-gray-900"
              )}
            >
              {pageConfig.shortLabel} Only
            </button>
            <button
              type="button"
              onClick={() => setListScope("ALL_PAGES")}
              className={cn(
                "rounded-md px-3 py-1.5 transition",
                listScope === "ALL_PAGES"
                  ? "bg-white text-etukas-red shadow-xs"
                  : "text-gray-600 hover:text-gray-900"
              )}
            >
              All Pages
            </button>
          </div>

          {listScope === "SELECTED_PAGE" && pageSections.length > 1 ? (
            <div className="flex flex-wrap items-center gap-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setSectionFilter("ALL")}
                className={cn(
                  "rounded-lg px-2.5 py-1.5 transition",
                  sectionFilter === "ALL"
                    ? "bg-etukas-red text-white"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                )}
              >
                All Sections
              </button>
              {pageSections.map((section) => (
                <button
                  key={section.id}
                  type="button"
                  onClick={() => setSectionFilter(section.id)}
                  className={cn(
                    "rounded-lg px-2.5 py-1.5 transition",
                    sectionFilter === section.id
                      ? "bg-etukas-red text-white"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  )}
                >
                  {section.shortLabel}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-gray-700">
          <input
            type="checkbox"
            checked={currentOnly}
            onChange={(event) => setCurrentOnly(event.target.checked)}
            className="rounded border-gray-300"
          />
          <span>Show current live only</span>
        </label>
      </div>

      {adBannersQuery.error || deleteAdBanner.error || deleteSectionBanners.error ? (
        <p role="alert" className="text-sm text-red-700">
          {adBannersQuery.error?.message ??
            deleteAdBanner.error?.message ??
            deleteSectionBanners.error?.message}
        </p>
      ) : null}

      {adBannersQuery.isLoading ? (
        <p className="text-sm text-gray-500">Loading uploaded page banners...</p>
      ) : null}

      {groupedBanners.length > 0 ? (
        <div className="space-y-6">
          {groupedBanners.map(({ page, sections }) => (
            <div key={page.key} className="space-y-4">
              {sections.map(({ section, banners }) => {
                const sectionGroupKey = `${page.key}-${section.id}`;
                const sectionBannerIds = banners.map((b) => b.id);
                return (
                <div
                  key={sectionGroupKey}
                  className="rounded-xl border border-gray-200/90 bg-gray-50/40 p-3.5 sm:p-4"
                >
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 text-sm font-extrabold text-gray-900">
                      <span>{page.label}</span>
                      <ChevronRight size={15} className="text-gray-400" />
                      <span className="text-etukas-red">{section.label}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-gray-500">
                        {banners.filter((b) => b.isCurrent).length} live · {banners.length} total
                      </span>
                      {confirmClearSectionKey === sectionGroupKey ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={deleteSectionBanners.isPending}
                            onClick={() => deleteSectionBanners.mutate(sectionBannerIds)}
                            className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50"
                          >
                            {deleteSectionBanners.isPending ? "Clearing..." : "Confirm Clear All"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmClearSectionKey(null)}
                            className="rounded-lg border border-gray-300 bg-white px-2 py-1 text-xs font-semibold text-gray-600 hover:bg-gray-50"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={deleteSectionBanners.isPending}
                          onClick={() => setConfirmClearSectionKey(sectionGroupKey)}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                        >
                          <Trash2 size={12} /> Clear Section
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {banners.map((image) => (
                      <article
                        key={image.id}
                        className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-2xs"
                      >
                        <img
                          src={image.imageUrl}
                          alt={`${page.shortLabel} banner ${image.bannerNumber}`}
                          className="aspect-[3198/1560] w-full bg-gray-50 object-cover object-center"
                        />
                        <div className="space-y-2 p-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-sm font-extrabold text-gray-900">
                                Banner {image.bannerNumber}
                              </span>
                              {image.nickname ? (
                                <span
                                  title="Admin-only nickname (hidden from customers)"
                                  className="inline-flex items-center gap-1 rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-bold text-indigo-700"
                                >
                                  <Tag size={10} />
                                  {image.nickname}
                                </span>
                              ) : null}
                            </div>

                            <span
                              className={cn(
                                "rounded px-1.5 py-0.5 text-[10px] font-bold uppercase",
                                image.isCurrent
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-gray-100 text-gray-600"
                              )}
                            >
                              {image.isCurrent ? "Live" : "History"}
                            </span>
                          </div>

                          {image.title ? (
                            <p className="truncate text-xs font-semibold text-gray-700">
                              Alt/Title: {image.title}
                            </p>
                          ) : null}

                          <p className="truncate text-xs text-gray-500">
                            {(image.sizeBytes / 1024).toFixed(0)} KB ·{" "}
                            {new Date(image.createdAt).toLocaleDateString()}
                            {image.linkUrl ? ` · → ${image.linkUrl}` : ""}
                          </p>

                          <div className="flex items-center justify-between gap-2 border-t border-gray-100 pt-2">
                            <button
                              type="button"
                              onClick={() => handleReplaceSlot(image)}
                              className="rounded-lg border border-gray-200 px-2.5 py-1 text-xs font-bold text-gray-700 transition hover:border-etukas-red/40 hover:text-etukas-red"
                            >
                              Replace Slot
                            </button>

                            {confirmDeleteId === image.id ? (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={deleteAdBanner.isPending}
                                  onClick={() => deleteAdBanner.mutate(image.id)}
                                  className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50"
                                >
                                  {deleteAdBanner.isPending ? "Deleting..." : "Confirm"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="rounded-lg border border-gray-300 px-2 py-1 text-xs font-semibold text-gray-600 hover:bg-gray-50"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                disabled={deleteAdBanner.isPending}
                                onClick={() => setConfirmDeleteId(image.id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                              >
                                <Trash2 size={12} /> Delete
                              </button>
                            )}
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
                );
              })}
            </div>
          ))}
        </div>
      ) : !adBannersQuery.isLoading ? (
        <p className="rounded-xl border border-dashed border-gray-200 bg-gray-50/70 p-4 text-sm text-gray-500">
          {listScope === "SELECTED_PAGE"
            ? `No banners uploaded yet for ${pageConfig.label}. Use the form above to upload Banner 1.`
            : "No ad banner images match the selected filter."}
        </p>
      ) : null}
    </div>
  );
}
