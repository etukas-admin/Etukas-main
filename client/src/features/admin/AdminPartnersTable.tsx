import { Fragment, useEffect, useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileSpreadsheet,
  Handshake,
  Mail,
  MapPin,
  Phone,
  Search,
  Store,
  Tractor,
  Wrench,
  X
} from "lucide-react";
import { downloadSpreadsheetCsv } from "../../lib/exportSpreadsheet";
import type { AdminSeller } from "../../services/api";
import {
  buildPartnersExportData,
  classifyAdminPartnerCategory,
  filterAdminSellers,
  getPartnerCategoryLabel,
  paginateItems,
  PARTNERS_PAGE_SIZE,
  type AdminPartnerCategoryFilter,
  type AdminSellerStatusFilter
} from "./adminUtils";

type AdminPartnersTableProps = {
  sellers: AdminSeller[];
  isLoading: boolean;
  errorMessage: string | null;
  search: string;
  onSearchChange: (value: string) => void;
  statusFilter: AdminSellerStatusFilter;
  onStatusFilterChange: (value: AdminSellerStatusFilter) => void;
  updatingSellerId: string | null;
  isMutationPending: boolean;
  onApprove: (seller: AdminSeller) => void;
  onRequestReject: (seller: AdminSeller) => void;
  onSetPending: (seller: AdminSeller) => void;
  onExportSuccess?: (count: number) => void;
};

function coordinate(value: AdminSeller["stores"][number]["latitude"]) {
  return value === null || value === undefined ? null : String(value);
}

function mapUrl(latitude: string, longitude: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${latitude},${longitude}`)}`;
}

function statusBadgeClass(status: AdminSeller["verificationStatus"]) {
  if (status === "APPROVED") {
    return "border border-green-300 bg-green-100 text-green-800";
  }
  if (status === "REJECTED") {
    return "border border-red-300 bg-red-100 text-red-800";
  }
  return "border border-amber-300 bg-amber-100 text-amber-800";
}

function categoryBadgeClass(category: Exclude<AdminPartnerCategoryFilter, "ALL">) {
  if (category === "TECHNICIANS") {
    return "border border-blue-200 bg-blue-50 text-blue-800";
  }
  if (category === "MACHINERY") {
    return "border border-amber-200 bg-amber-50 text-amber-900";
  }
  return "border border-rose-200 bg-rose-50 text-etukas-red";
}

export function AdminPartnersTable({
  sellers,
  isLoading,
  errorMessage,
  search,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  updatingSellerId,
  isMutationPending,
  onApprove,
  onRequestReject,
  onSetPending,
  onExportSuccess
}: AdminPartnersTableProps) {
  const [categoryFilter, setCategoryFilter] = useState<AdminPartnerCategoryFilter>("ALL");
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [currentPage, setCurrentPage] = useState(1);

  const categoryCounts = useMemo(() => {
    const counts: Record<AdminPartnerCategoryFilter, number> = {
      ALL: sellers.length,
      SELLERS: 0,
      TECHNICIANS: 0,
      MACHINERY: 0
    };
    for (const seller of sellers) {
      counts[classifyAdminPartnerCategory(seller)] += 1;
    }
    return counts;
  }, [sellers]);

  const statusCounts = useMemo(() => {
    const counts: Record<AdminSellerStatusFilter, number> = {
      ALL: 0,
      PENDING: 0,
      APPROVED: 0,
      REJECTED: 0
    };
    for (const seller of sellers) {
      if (categoryFilter !== "ALL" && classifyAdminPartnerCategory(seller) !== categoryFilter) {
        continue;
      }
      counts.ALL += 1;
      counts[seller.verificationStatus] += 1;
    }
    return counts;
  }, [categoryFilter, sellers]);

  const filteredSellers = useMemo(
    () => filterAdminSellers(sellers, search, statusFilter, categoryFilter),
    [categoryFilter, search, sellers, statusFilter]
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [categoryFilter, search, statusFilter]);

  const pagination = useMemo(
    () => paginateItems(filteredSellers, currentPage, PARTNERS_PAGE_SIZE),
    [currentPage, filteredSellers]
  );

  useEffect(() => {
    if (pagination.currentPage !== currentPage) {
      setCurrentPage(pagination.currentPage);
    }
  }, [currentPage, pagination.currentPage]);

  const toggleExpanded = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleExport = () => {
    if (filteredSellers.length === 0) return;
    const { headers, rows } = buildPartnersExportData(filteredSellers);
    const dateStamp = new Date().toISOString().slice(0, 10);
    downloadSpreadsheetCsv(`etukas-partners-${dateStamp}.csv`, headers, rows);
    onExportSuccess?.(filteredSellers.length);
  };

  return (
    <section
      id="partners"
      className="scroll-mt-32 rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6"
    >
      {/* Header + Search + Export Sheet */}
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-gray-100 pb-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-etukas-red">
            Partner network
          </p>
          <h2 className="mt-1 text-xl font-extrabold sm:text-2xl">
            Manage Partners
          </h2>
          <p className="mt-1 text-sm text-gray-600">
            Click any partner row to expand full store, contact, GSTIN, and approval details.
          </p>
        </div>

        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <label className="w-full text-sm font-semibold sm:w-72">
            <span className="sr-only">Filter partners</span>
            <span className="relative block">
              <Search
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                aria-label="Filter by partner, ID, GSTIN, mobile, or location"
                placeholder="Search name, ID, GSTIN, city..."
                value={search}
                onChange={(event) => onSearchChange(event.target.value)}
                className="w-full rounded-lg border border-gray-300 py-2 pl-9 pr-8 text-xs font-normal outline-none transition focus:border-etukas-red focus:ring-2 focus:ring-etukas-pink"
              />
              {search ? (
                <button
                  type="button"
                  onClick={() => onSearchChange("")}
                  aria-label="Clear partner search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
                >
                  <X size={13} />
                </button>
              ) : null}
            </span>
          </label>

          <button
            type="button"
            onClick={handleExport}
            disabled={filteredSellers.length === 0}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-extrabold text-emerald-800 shadow-sm transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50"
            title="Download currently filtered partners as an Excel-compatible spreadsheet"
          >
            <FileSpreadsheet size={15} />
            <span>Export Sheet ({filteredSellers.length})</span>
          </button>
        </div>
      </div>

      {/* Category Filters: All / Sellers / Technicians / Machinery */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {(
          [
            { key: "ALL", label: "All Partners", icon: Handshake },
            { key: "SELLERS", label: "Sellers", icon: Store },
            { key: "TECHNICIANS", label: "Technicians / Professionals", icon: Wrench },
            { key: "MACHINERY", label: "Machinery / Vehicle", icon: Tractor }
          ] as const
        ).map(({ key, label, icon: Icon }) => {
          const isActive = categoryFilter === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setCategoryFilter(key)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                isActive
                  ? "border-etukas-black bg-etukas-black text-white shadow-sm"
                  : "border-gray-200 bg-gray-50 text-gray-700 hover:border-gray-300 hover:bg-gray-100"
              }`}
            >
              <Icon size={14} aria-hidden="true" />
              <span>{label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                  isActive ? "bg-white/20 text-white" : "bg-white text-gray-700"
                }`}
              >
                {categoryCounts[key]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Verification Status Filters */}
      <div className="mt-3 flex flex-wrap items-center gap-1.5 border-b border-gray-100 pb-3 text-xs font-semibold">
        {(
          [
            ["ALL", "All Status"],
            ["PENDING", "Pending"],
            ["APPROVED", "Approved"],
            ["REJECTED", "Rejected"]
          ] as const
        ).map(([statusKey, label]) => (
          <button
            key={statusKey}
            type="button"
            onClick={() => onStatusFilterChange(statusKey)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
              statusFilter === statusKey
                ? "bg-etukas-red text-white"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}
          >
            <span>{label}</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                statusFilter === statusKey
                  ? "bg-white/20 text-white"
                  : "bg-white text-gray-700"
              }`}
            >
              {statusCounts[statusKey]}
            </span>
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="py-12 text-center text-sm text-gray-500">
          Loading partner applications...
        </div>
      ) : null}

      {errorMessage ? (
        <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {errorMessage}
        </p>
      ) : null}

      {!isLoading && !errorMessage && filteredSellers.length === 0 ? (
        <div className="py-12 text-center">
          <Handshake className="mx-auto text-gray-300" size={40} />
          <h3 className="mt-3 text-sm font-bold text-gray-700">No Partners Match This Filter</h3>
          <p className="mt-1 text-xs text-gray-500">
            Try clearing the search query or switching category and status tabs.
          </p>
        </div>
      ) : null}

      {/* Horizontally Scrollable Partners Table */}
      {!isLoading && pagination.pageItems.length > 0 ? (
        <div className="mt-4 overflow-x-auto rounded-xl border border-gray-100">
          <table className="min-w-[860px] w-full text-left text-xs">
            <thead className="bg-gray-50 text-[11px] font-bold uppercase tracking-wider text-gray-600">
              <tr>
                <th className="w-10 px-3 py-3 text-center">
                  <span className="sr-only">Expand row</span>
                </th>
                <th className="px-4 py-3">Partner / Business</th>
                <th className="px-4 py-3">Category &amp; Type</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">City &amp; Stores</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 whitespace-nowrap">Registered</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 font-medium">
              {pagination.pageItems.map((seller) => {
                const isExpanded = Boolean(expandedIds[seller.id]);
                const category = classifyAdminPartnerCategory(seller);
                const stores = seller.stores || [];
                const primaryStore = stores[0];
                const isUpdating = updatingSellerId === seller.id && isMutationPending;

                return (
                  <Fragment key={seller.id}>
                    <tr
                      tabIndex={0}
                      aria-expanded={isExpanded}
                      onClick={() => toggleExpanded(seller.id)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          toggleExpanded(seller.id);
                        }
                      }}
                      className={`cursor-pointer transition-colors ${
                        isExpanded
                          ? "bg-rose-50/40"
                          : "hover:bg-gray-50/70"
                      }`}
                    >
                      <td className="px-3 py-3.5 text-center">
                        <button
                          type="button"
                          aria-label={
                            isExpanded
                              ? `Collapse details for ${seller.businessName || seller.contactPerson}`
                              : `Expand details for ${seller.businessName || seller.contactPerson}`
                          }
                          aria-expanded={isExpanded}
                          onClick={(event) => {
                            event.stopPropagation();
                            toggleExpanded(seller.id);
                          }}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-600 transition hover:border-etukas-red hover:text-etukas-red"
                        >
                          <ChevronDown
                            size={15}
                            className={`transition-transform duration-200 ${
                              isExpanded ? "rotate-180 text-etukas-red" : ""
                            }`}
                          />
                        </button>
                      </td>

                      <td className="max-w-[230px] px-4 py-3.5">
                        <div className="truncate font-bold text-gray-900">
                          {seller.businessName || seller.contactPerson}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-gray-500">
                          <span className="truncate">{seller.contactPerson}</span>
                          {seller.sellerId ? (
                            <span className="rounded bg-gray-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-gray-700">
                              {seller.sellerId}
                            </span>
                          ) : null}
                        </div>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5">
                        <span
                          className={`inline-flex rounded-md px-2 py-0.5 text-[10px] font-bold ${categoryBadgeClass(
                            category
                          )}`}
                        >
                          {getPartnerCategoryLabel(category)}
                        </span>
                        <div className="mt-1 text-[11px] text-gray-500">
                          {seller.businessType}
                        </div>
                      </td>

                      <td className="max-w-[210px] px-4 py-3.5">
                        {seller.user?.mobile ? (
                          <a
                            href={`tel:${seller.user.mobile}`}
                            onClick={(event) => event.stopPropagation()}
                            className="inline-flex items-center gap-1 font-mono font-bold text-etukas-red hover:underline"
                          >
                            <Phone size={11} />
                            <span>{seller.user.mobile}</span>
                          </a>
                        ) : null}
                        {seller.user?.email ? (
                          <a
                            href={`mailto:${seller.user.email}`}
                            onClick={(event) => event.stopPropagation()}
                            className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-gray-600 hover:text-etukas-red hover:underline"
                          >
                            <Mail size={11} className="shrink-0 text-gray-400" />
                            <span className="truncate">{seller.user.email}</span>
                          </a>
                        ) : null}
                      </td>

                      <td className="max-w-[180px] px-4 py-3.5">
                        <div className="truncate font-semibold text-gray-800">
                          {primaryStore?.city
                            ? `${primaryStore.city}${primaryStore.state ? `, ${primaryStore.state}` : ""}`
                            : "No location"}
                        </div>
                        <div className="mt-0.5 text-[11px] text-gray-500">
                          {stores.length} {stores.length === 1 ? "store" : "stores"}
                        </div>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold ${statusBadgeClass(
                            seller.verificationStatus
                          )}`}
                        >
                          {seller.verificationStatus}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 text-[11px] text-gray-500">
                        {seller.createdAt
                          ? new Date(seller.createdAt).toLocaleDateString("en-IN", {
                              day: "numeric",
                              month: "short",
                              year: "numeric"
                            })
                          : "—"}
                      </td>
                    </tr>

                    {isExpanded ? (
                      <tr className="bg-gray-50/80">
                        <td colSpan={7} className="px-4 py-4 sm:px-6">
                          <div className="space-y-4 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
                            {/* Partner Metadata Summary */}
                            <div className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
                              <div>
                                <span className="block text-[10px] font-bold uppercase tracking-wider text-gray-400">
                                  Business &amp; Contact
                                </span>
                                <p className="mt-1 font-bold text-gray-900">
                                  {seller.businessName || seller.contactPerson}
                                </p>
                                <p className="text-gray-600">{seller.contactPerson}</p>
                              </div>

                              <div>
                                <span className="block text-[10px] font-bold uppercase tracking-wider text-gray-400">
                                  Partner ID &amp; GSTIN
                                </span>
                                <p className="mt-1 font-mono font-bold text-gray-900">
                                  {seller.sellerId || seller.id}
                                </p>
                                <p className="font-mono text-gray-600">
                                  {seller.gstin ? `GSTIN: ${seller.gstin}` : "No GSTIN provided"}
                                </p>
                              </div>

                              <div>
                                <span className="block text-[10px] font-bold uppercase tracking-wider text-gray-400">
                                  Direct Contact
                                </span>
                                <p className="mt-1 text-gray-800">{seller.user?.email || "—"}</p>
                                <p className="font-mono font-semibold text-gray-800">
                                  {seller.user?.mobile || "—"}
                                </p>
                              </div>

                              <div>
                                <span className="block text-[10px] font-bold uppercase tracking-wider text-gray-400">
                                  Category &amp; Registered On
                                </span>
                                <p className="mt-1 font-semibold text-gray-900">
                                  {getPartnerCategoryLabel(category)} ({seller.businessType})
                                </p>
                                <p className="text-gray-600">
                                  {seller.createdAt
                                    ? new Date(seller.createdAt).toLocaleString("en-IN")
                                    : "—"}
                                </p>
                              </div>
                            </div>

                            {seller.rejectionReason ? (
                              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                                <strong>Rejection reason:</strong> {seller.rejectionReason}
                              </div>
                            ) : null}

                            {/* Submitted Store Locations */}
                            <div>
                              <h4 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-gray-500">
                                <MapPin size={12} className="text-etukas-red" />
                                <span>Submitted Stores &amp; Coordinates ({stores.length})</span>
                              </h4>
                              {stores.length === 0 ? (
                                <p className="mt-2 text-xs text-gray-500">
                                  No store location has been submitted.
                                </p>
                              ) : (
                                <div className="mt-2 grid gap-2.5 sm:grid-cols-2">
                                  {stores.map((store) => {
                                    const latitude = coordinate(store.latitude);
                                    const longitude = coordinate(store.longitude);
                                    return (
                                      <div
                                        key={store.id}
                                        className="rounded-lg border border-gray-200/80 bg-gray-50 p-3 text-xs"
                                      >
                                        <div className="flex items-center justify-between gap-2">
                                          <p className="font-bold text-gray-900">{store.name}</p>
                                          <span
                                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                              store.isActive
                                                ? "bg-emerald-100 text-emerald-800"
                                                : "bg-gray-200 text-gray-600"
                                            }`}
                                          >
                                            {store.isActive ? "Active" : "Inactive"}
                                          </span>
                                        </div>
                                        <p className="mt-1 text-gray-600">
                                          {store.addressLine1}, {store.city}, {store.state}{" "}
                                          {store.postalCode}
                                        </p>
                                        <div className="mt-1.5 flex flex-wrap items-center gap-3">
                                          <span className="font-mono text-gray-700">
                                            {store.phone}
                                          </span>
                                          {latitude && longitude ? (
                                            <a
                                              className="inline-flex items-center gap-1 font-semibold text-etukas-red hover:underline"
                                              href={mapUrl(latitude, longitude)}
                                              target="_blank"
                                              rel="noreferrer"
                                            >
                                              Open map <ExternalLink size={12} />
                                            </a>
                                          ) : (
                                            <span className="text-gray-400">No coordinates</span>
                                          )}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>

                            {/* Approval / Rejection Controls */}
                            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-gray-100 pt-3">
                              {seller.verificationStatus !== "APPROVED" ? (
                                <button
                                  type="button"
                                  disabled={isUpdating}
                                  onClick={() => onApprove(seller)}
                                  className="rounded-lg bg-green-700 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-green-800 disabled:opacity-50"
                                >
                                  {isUpdating ? "Updating..." : "Approve partner"}
                                </button>
                              ) : null}
                              {seller.verificationStatus !== "REJECTED" ? (
                                <button
                                  type="button"
                                  disabled={isUpdating}
                                  onClick={() => onRequestReject(seller)}
                                  className="rounded-lg bg-red-700 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-red-800 disabled:opacity-50"
                                >
                                  Reject
                                </button>
                              ) : null}
                              {seller.verificationStatus !== "PENDING" ? (
                                <button
                                  type="button"
                                  disabled={isUpdating}
                                  onClick={() => onSetPending(seller)}
                                  className="rounded-lg border border-gray-300 px-3.5 py-2 text-xs font-bold text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
                                >
                                  Set pending
                                </button>
                              ) : null}
                            </div>
                          </div>
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}

      {/* Pagination Bar (< and > controls, 20 items per page) */}
      {!isLoading && filteredSellers.length > 0 ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-4 text-xs">
          <p className="font-medium text-gray-600">
            Showing{" "}
            <strong className="text-gray-900">
              {pagination.startIndex}&ndash;{pagination.endIndex}
            </strong>{" "}
            of <strong className="text-gray-900">{pagination.totalItems}</strong> partners
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
              disabled={pagination.currentPage <= 1}
              aria-label="Previous 20 partners"
              title="Previous page"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 bg-white font-bold text-gray-700 shadow-sm transition hover:border-etukas-red hover:text-etukas-red disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft size={17} />
            </button>

            <span className="min-w-[92px] text-center font-bold text-gray-700">
              Page {pagination.currentPage} of {pagination.totalPages}
            </span>

            <button
              type="button"
              onClick={() =>
                setCurrentPage((prev) => Math.min(pagination.totalPages, prev + 1))
              }
              disabled={pagination.currentPage >= pagination.totalPages}
              aria-label="Next 20 partners"
              title="Next page"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 bg-white font-bold text-gray-700 shadow-sm transition hover:border-etukas-red hover:text-etukas-red disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronRight size={17} />
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
