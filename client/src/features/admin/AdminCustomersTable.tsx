import { useMemo, useState } from "react";
import {
  Clock,
  ExternalLink,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  Search,
  ShoppingBag,
  UserCheck,
  UserPlus,
  Users,
  X
} from "lucide-react";
import { downloadSpreadsheetCsv } from "../../lib/exportSpreadsheet";
import type { AdminCustomerRecord, AdminCustomersSummary } from "../../services/api";
import { AdminExpandableTable, AdminExportButton, type AdminTableColumn } from "./AdminExpandableTable";
import {
  buildCustomersExportData,
  CUSTOMERS_PAGE_SIZE,
  filterAdminCustomers,
  formatCustomerLocationLabel,
  formatDurationHuman,
  type AdminCustomerFilter
} from "./adminUtils";

type AdminCustomersTableProps = {
  customers: AdminCustomerRecord[];
  summary?: AdminCustomersSummary;
  isLoading: boolean;
  isFetching: boolean;
  errorMessage: string | null;
  onRefresh: () => void;
  onExportSuccess?: (count: number) => void;
};

function mapUrl(latitude: number, longitude: number) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${latitude},${longitude}`)}`;
}

function locationSourceBadge(source: AdminCustomerRecord["location"]["source"]) {
  switch (source) {
    case "address":
      return { label: "Saved Address", cls: "border-emerald-200 bg-emerald-50 text-emerald-800" };
    case "signup":
      return { label: "Signup GPS/City", cls: "border-blue-200 bg-blue-50 text-blue-800" };
    case "order":
      return { label: "Order Address", cls: "border-amber-200 bg-amber-50 text-amber-900" };
    case "visit":
      return { label: "Live Visit GPS", cls: "border-indigo-200 bg-indigo-50 text-indigo-700" };
    default:
      return { label: "Not Shared", cls: "border-gray-200 bg-gray-100 text-gray-600" };
  }
}

export function AdminCustomersTable({
  customers,
  summary,
  isLoading,
  isFetching,
  errorMessage,
  onRefresh,
  onExportSuccess
}: AdminCustomersTableProps) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<AdminCustomerFilter>("ALL");

  const computedSummary = useMemo<AdminCustomersSummary>(() => {
    if (summary) return summary;
    const now = Date.now();
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
    return {
      totalCustomers: customers.length,
      newLast7Days: customers.filter((c) => now - Date.parse(c.joinedAt) <= sevenDaysMs).length,
      activeLast30Days: customers.filter(
        (c) => c.lastActiveAt && now - Date.parse(c.lastActiveAt) <= thirtyDaysMs
      ).length,
      customersWithLocation: customers.filter(
        (c) => c.location.city || c.location.state || c.location.label || c.location.postalCode
      ).length,
      customersWithOrders: customers.filter((c) => c.ordersCount > 0).length
    };
  }, [customers, summary]);

  const filteredCustomers = useMemo(
    () => filterAdminCustomers(customers, search, filter),
    [customers, filter, search]
  );

  const columns = useMemo<AdminTableColumn<AdminCustomerRecord>[]>(
    () => [
      {
        key: "customer",
        header: "Customer",
        cellClassName: "max-w-[220px]",
        renderCell: (customer) => {
          const initial = customer.name.trim().charAt(0).toUpperCase() || "C";
          return (
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-etukas-pink text-xs font-black text-etukas-red">
                {initial}
              </span>
              <div className="min-w-0">
                <div className="truncate font-bold text-gray-900">{customer.name}</div>
                <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-gray-500">
                  <span
                    className={`inline-block h-1.5 w-1.5 rounded-full ${
                      customer.isActive ? "bg-emerald-500" : "bg-gray-400"
                    }`}
                  />
                  <span>{customer.isActive ? "Verified Account" : "Inactive"}</span>
                </div>
              </div>
            </div>
          );
        }
      },
      {
        key: "contact",
        header: "Mobile & Email",
        cellClassName: "max-w-[220px]",
        renderCell: (customer) => (
          <>
            <a
              href={`tel:${customer.mobile}`}
              onClick={(event) => event.stopPropagation()}
              className="inline-flex items-center gap-1 font-mono font-bold text-etukas-red hover:underline"
            >
              <Phone size={11} />
              <span>{customer.mobile}</span>
            </a>
            <a
              href={`mailto:${customer.email}`}
              onClick={(event) => event.stopPropagation()}
              className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-gray-600 hover:text-etukas-red hover:underline"
            >
              <Mail size={11} className="shrink-0 text-gray-400" />
              <span className="truncate">{customer.email}</span>
            </a>
          </>
        )
      },
      {
        key: "location",
        header: "Location",
        cellClassName: "max-w-[220px]",
        renderCell: (customer) => {
          const badge = locationSourceBadge(customer.location.source);
          const hasCoords =
            customer.location.latitude !== null && customer.location.longitude !== null;
          return (
            <div>
              <div className="flex items-center gap-1 truncate font-semibold text-gray-800">
                <MapPin size={12} className="shrink-0 text-etukas-red" />
                <span className="truncate">{formatCustomerLocationLabel(customer.location)}</span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                <span
                  className={`inline-flex rounded border px-1.5 py-0.5 text-[10px] font-bold ${badge.cls}`}
                >
                  {badge.label}
                </span>
                {hasCoords ? (
                  <a
                    href={mapUrl(customer.location.latitude!, customer.location.longitude!)}
                    target="_blank"
                    rel="noreferrer"
                    onClick={(event) => event.stopPropagation()}
                    className="inline-flex items-center gap-0.5 text-[10px] font-bold text-etukas-red hover:underline"
                  >
                    Map <ExternalLink size={10} />
                  </a>
                ) : null}
              </div>
            </div>
          );
        }
      },
      {
        key: "engagement",
        header: "Visits & Time Spent",
        cellClassName: "whitespace-nowrap",
        renderCell: (customer) => (
          <div>
            <div className="font-bold text-gray-900">
              {customer.visitsCount} {customer.visitsCount === 1 ? "visit" : "visits"}
            </div>
            <div className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-gray-500">
              <Clock size={11} className="text-gray-400" />
              <span>{formatDurationHuman(customer.totalTimeSpentSeconds)}</span>
            </div>
          </div>
        )
      },
      {
        key: "orders",
        header: "Orders & Spend",
        cellClassName: "whitespace-nowrap",
        renderCell: (customer) => (
          <div>
            <div className="font-bold text-gray-900">
              {customer.ordersCount} {customer.ordersCount === 1 ? "order" : "orders"}
            </div>
            <div className="mt-0.5 text-[11px] text-gray-500">
              ₹{Math.round(customer.totalSpendMinor / 100).toLocaleString("en-IN")}
            </div>
          </div>
        )
      },
      {
        key: "joined",
        header: "Signed Up",
        headerClassName: "whitespace-nowrap",
        cellClassName: "whitespace-nowrap text-[11px] text-gray-500",
        renderCell: (customer) =>
          customer.joinedAt
            ? new Date(customer.joinedAt).toLocaleDateString("en-IN", {
                day: "numeric",
                month: "short",
                year: "numeric"
              })
            : "—"
      }
    ],
    []
  );

  const handleExport = () => {
    if (filteredCustomers.length === 0) return;
    const { headers, rows } = buildCustomersExportData(filteredCustomers);
    const dateStamp = new Date().toISOString().slice(0, 10);
    downloadSpreadsheetCsv(`etukas-customers-${dateStamp}.csv`, headers, rows);
    onExportSuccess?.(filteredCustomers.length);
  };

  return (
    <section id="customers" className="scroll-mt-32 space-y-5">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          {
            label: "Total Signed-Up Customers",
            value: computedSummary.totalCustomers,
            detail: "Registered customer accounts",
            icon: Users
          },
          {
            label: "New Signups (7 Days)",
            value: computedSummary.newLast7Days,
            detail: "Recently joined buyers",
            icon: UserPlus
          },
          {
            label: "Active Buyers (30 Days)",
            value: computedSummary.activeLast30Days,
            detail: "Visited or ordered recently",
            icon: UserCheck
          },
          {
            label: "Customers With Location",
            value: computedSummary.customersWithLocation,
            detail: `${computedSummary.customersWithOrders} placed orders`,
            icon: MapPin
          }
        ].map(({ label, value, detail, icon: Icon }) => (
          <div
            key={label}
            className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-gray-500 sm:text-sm">{label}</p>
              <span className="rounded-lg bg-etukas-pink p-2 text-etukas-red">
                <Icon size={17} />
              </span>
            </div>
            <p className="mt-2.5 text-2xl font-extrabold sm:text-3xl">{value}</p>
            <p className="mt-1 truncate text-xs text-gray-500">{detail}</p>
          </div>
        ))}
      </div>

      {/* Main Directory Card */}
      <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-gray-100 pb-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-etukas-red">
              Customer Directory
            </p>
            <h2 className="mt-1 text-xl font-extrabold sm:text-2xl">
              Registered Customers
            </h2>
            <p className="mt-1 text-sm text-gray-600">
              Every customer who completes signup appears here automatically with mobile, email, location, visits, and orders.
            </p>
          </div>

          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <label className="w-full text-sm font-semibold sm:w-72">
              <span className="sr-only">Search customers</span>
              <span className="relative block">
                <Search
                  size={16}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                />
                <input
                  aria-label="Search customer by name, mobile, email, city, or PIN"
                  placeholder="Search name, mobile, email, city..."
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  className="w-full rounded-lg border border-gray-300 py-2 pl-9 pr-8 text-xs font-normal outline-none transition focus:border-etukas-red focus:ring-2 focus:ring-etukas-pink"
                />
                {search ? (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    aria-label="Clear customer search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
                  >
                    <X size={13} />
                  </button>
                ) : null}
              </span>
            </label>

            <button
              type="button"
              onClick={onRefresh}
              className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-bold text-gray-700 shadow-sm transition hover:border-etukas-red hover:text-etukas-red"
            >
              <RefreshCw
                size={14}
                className={isFetching ? "animate-spin text-etukas-red" : ""}
              />
              <span>Refresh</span>
            </button>

            <AdminExportButton
              count={filteredCustomers.length}
              onClick={handleExport}
              title="Download currently filtered customer list as CSV spreadsheet"
            />
          </div>
        </div>

        {/* Filter Chips */}
        <div className="mt-4 flex flex-wrap items-center gap-1.5 border-b border-gray-100 pb-3 text-xs font-semibold">
          {(
            [
              ["ALL", "All Customers", computedSummary.totalCustomers],
              ["NEW_7D", "New (Last 7d)", computedSummary.newLast7Days],
              ["WITH_LOCATION", "With Location", computedSummary.customersWithLocation],
              ["WITH_ORDERS", "With Orders", computedSummary.customersWithOrders]
            ] as const
          ).map(([key, label, count]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
                filter === key
                  ? "bg-etukas-red text-white"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              <span>{label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                  filter === key ? "bg-white/20 text-white" : "bg-white text-gray-700"
                }`}
              >
                {count}
              </span>
            </button>
          ))}
        </div>

        {isLoading ? (
          <div className="py-12 text-center text-sm text-gray-500">
            Loading registered customers...
          </div>
        ) : null}

        {errorMessage ? (
          <p
            role="alert"
            className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
          >
            {errorMessage}
          </p>
        ) : null}

        {!isLoading && !errorMessage ? (
          <AdminExpandableTable<AdminCustomerRecord>
            rows={filteredCustomers}
            getRowKey={(customer) => customer.id}
            columns={columns}
            pageSize={CUSTOMERS_PAGE_SIZE}
            resetPageKey={`${filter}::${search}`}
            minWidthClass="min-w-[880px]"
            itemLabelPlural="customers"
            getRowAriaLabel={(customer, expanded) =>
              expanded
                ? `Collapse customer details for ${customer.name}`
                : `Expand customer details for ${customer.name}`
            }
            emptyState={
              <div className="py-12 text-center">
                <Users className="mx-auto text-gray-300" size={40} />
                <h3 className="mt-3 text-sm font-bold text-gray-700">
                  No Customers Match This Filter
                </h3>
                <p className="mt-1 text-xs text-gray-500">
                  New customer signups will show up here automatically. Try clearing your search or filter.
                </p>
              </div>
            }
            renderExpanded={(customer) => {
              const badge = locationSourceBadge(customer.location.source);
              const hasCoords =
                customer.location.latitude !== null && customer.location.longitude !== null;

              return (
                <div className="grid gap-4 rounded-xl border border-gray-200 bg-white p-4 text-xs shadow-sm sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-gray-400">
                      Customer Profile
                    </span>
                    <p className="mt-1 font-bold text-gray-900">{customer.name}</p>
                    <p className="mt-0.5 font-mono text-[11px] text-gray-500">ID: {customer.id}</p>
                    <p className="mt-1 text-gray-600">
                      Joined:{" "}
                      {new Date(customer.joinedAt).toLocaleString("en-IN", {
                        dateStyle: "medium",
                        timeStyle: "short"
                      })}
                    </p>
                  </div>

                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-gray-400">
                      Direct Contact
                    </span>
                    <p className="mt-1 font-mono font-bold text-gray-900">{customer.mobile}</p>
                    <p className="mt-0.5 text-gray-700">{customer.email}</p>
                    <p className="mt-1 text-gray-500">
                      Last active:{" "}
                      {customer.lastActiveAt
                        ? new Date(customer.lastActiveAt).toLocaleString("en-IN", {
                            dateStyle: "medium",
                            timeStyle: "short"
                          })
                        : "Just signed up"}
                    </p>
                  </div>

                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-gray-400">
                      Location &amp; Addresses
                    </span>
                    <p className="mt-1 font-semibold text-gray-900">
                      {formatCustomerLocationLabel(customer.location)}
                    </p>
                    {customer.location.label ? (
                      <p className="mt-0.5 text-gray-600">{customer.location.label}</p>
                    ) : null}
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex rounded border px-1.5 py-0.5 text-[10px] font-bold ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                      <span className="text-gray-500">
                        {customer.savedAddressesCount} saved{" "}
                        {customer.savedAddressesCount === 1 ? "address" : "addresses"}
                      </span>
                      {hasCoords ? (
                        <a
                          href={mapUrl(customer.location.latitude!, customer.location.longitude!)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-bold text-etukas-red hover:underline"
                        >
                          Open Map <ExternalLink size={11} />
                        </a>
                      ) : null}
                    </div>
                  </div>

                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-gray-400">
                      Engagement &amp; Orders
                    </span>
                    <p className="mt-1 font-bold text-gray-900">
                      {customer.visitsCount} site visits ·{" "}
                      {formatDurationHuman(customer.totalTimeSpentSeconds)}
                    </p>
                    <p className="mt-0.5 text-gray-600">
                      Interest: {customer.lastBrowsedCategory || "Not tracked yet"}
                    </p>
                    <p className="mt-1 inline-flex items-center gap-1 font-semibold text-gray-800">
                      <ShoppingBag size={12} className="text-etukas-red" />
                      <span>
                        {customer.ordersCount} orders (₹
                        {Math.round(customer.totalSpendMinor / 100).toLocaleString("en-IN")})
                      </span>
                    </p>
                  </div>
                </div>
              );
            }}
          />
        ) : null}
      </div>
    </section>
  );
}
