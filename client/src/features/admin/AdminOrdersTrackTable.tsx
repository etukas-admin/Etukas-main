import { useMemo } from "react";
import {
  AlertCircle,
  ExternalLink,
  MapPin,
  Phone,
  RefreshCw,
  Search,
  ShoppingBag,
  Truck,
  X
} from "lucide-react";
import { downloadSpreadsheetCsv } from "../../lib/exportSpreadsheet";
import type { OrderRecord } from "../../services/api";
import {
  formatDeliveryStatusLabel,
  getDeliveryStatusBadgeClass
} from "../checkout/DeliveryStepsTracker";
import {
  AdminExpandableTable,
  AdminExportButton,
  type AdminTableColumn
} from "./AdminExpandableTable";
import {
  buildOrdersExportData,
  filterAdminOrders,
  normalizeAdminOrderStatus,
  ORDERS_PAGE_SIZE
} from "./adminUtils";

const ORDER_STATUS_FILTER_OPTIONS = [
  "ALL",
  "PLACED",
  "CONFIRMED",
  "LOADING_VEHICLE",
  "ASSIGNED_DRIVER",
  "DELIVERED",
  "REJECTED",
  "CANCELLED"
] as const;

type AdminOrdersTrackTableProps = {
  orders: OrderRecord[];
  isLoading: boolean;
  isFetching: boolean;
  errorMessage: string | null;
  search: string;
  onSearchChange: (value: string) => void;
  statusFilter: string;
  onStatusFilterChange: (value: string) => void;
  onRefresh: () => void;
  onOpenTracking: (order: OrderRecord) => void;
  onExportSuccess?: (count: number) => void;
};

function mapUrl(latitude: string, longitude: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${latitude},${longitude}`)}`;
}

export function AdminOrdersTrackTable({
  orders,
  isLoading,
  isFetching,
  errorMessage,
  search,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  onRefresh,
  onOpenTracking,
  onExportSuccess
}: AdminOrdersTrackTableProps) {
  const orderStatusCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: orders.length };
    for (const order of orders) {
      const normalized = normalizeAdminOrderStatus(order.status);
      counts[normalized] = (counts[normalized] ?? 0) + 1;
    }
    return counts;
  }, [orders]);

  const filteredOrders = useMemo(
    () => filterAdminOrders(orders, search, statusFilter),
    [orders, search, statusFilter]
  );

  const handleExportOrders = () => {
    if (filteredOrders.length === 0) return;
    const { headers, rows } = buildOrdersExportData(filteredOrders);
    const dateStamp = new Date().toISOString().slice(0, 10);
    downloadSpreadsheetCsv(`etukas-orders-${dateStamp}.csv`, headers, rows);
    onExportSuccess?.(filteredOrders.length);
  };

  const orderColumns = useMemo<AdminTableColumn<OrderRecord>[]>(
    () => [
      {
        key: "orderId",
        header: "Order ID / Date",
        cellClassName: "whitespace-nowrap",
        renderCell: (ord) => (
          <>
            <span className="inline-flex rounded-lg border border-orange-200 bg-orange-100 px-2 py-0.5 font-mono text-xs font-black text-orange-900">
              #{ord.orderNumber || ord.id}
            </span>
            <div className="mt-1 text-[10px] text-gray-400">
              {new Date(ord.createdAt).toLocaleDateString("en-IN", {
                day: "numeric",
                month: "short",
                hour: "2-digit",
                minute: "2-digit"
              })}
            </div>
          </>
        )
      },
      {
        key: "customer",
        header: "Customer & Site",
        cellClassName: "max-w-[200px]",
        renderCell: (ord) => (
          <>
            <div className="truncate font-bold text-gray-900">{ord.customerName || "Customer"}</div>
            <p className="truncate text-[11px] text-gray-600">
              {(ord.deliveryAddress?.line1 || "") +
                (ord.deliveryAddress?.city ? ", " + ord.deliveryAddress.city : "")}
            </p>
            {ord.customerPhone ? (
              <a
                href={"tel:" + ord.customerPhone}
                onClick={(event) => event.stopPropagation()}
                className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-etukas-red hover:underline"
              >
                <Phone size={11} /> {ord.customerPhone}
              </a>
            ) : null}
          </>
        )
      },
      {
        key: "store",
        header: "Partner Store / ID",
        renderCell: (ord) => (
          <>
            <div className="font-bold text-gray-900">{ord.storeName || "Etukas Store"}</div>
            <span className="rounded bg-gray-100 px-1 py-0.5 font-mono text-[10px] font-bold text-gray-700">
              {ord.sellerId || "Unassigned"}
            </span>
          </>
        )
      },
      {
        key: "items",
        header: "Items",
        cellClassName: "max-w-[175px]",
        renderCell: (ord) => {
          const items = ord.items || [];
          return (
            <>
              {items.slice(0, 2).map((it, idx) => (
                <div key={it.id || idx} className="truncate text-[11px]">
                  <strong>{it.quantity}</strong> {it.unit}s · {it.productName}
                </div>
              ))}
              {items.length > 2 ? (
                <div className="text-[10px] font-bold text-gray-400">
                  +{items.length - 2} more item{items.length - 2 > 1 ? "s" : ""}
                </div>
              ) : null}
            </>
          );
        }
      },
      {
        key: "total",
        header: "Total",
        cellClassName: "whitespace-nowrap font-black",
        renderCell: (ord) => (
          <>
            <div>₹{((ord.totalMinor || 0) / 100).toLocaleString("en-IN")}</div>
            <div className="mt-0.5 text-[10px] font-semibold text-gray-500">
              {ord.paymentMethod} · {ord.paymentStatus}
            </div>
          </>
        )
      },
      {
        key: "status",
        header: "Status",
        cellClassName: "whitespace-nowrap",
        renderCell: (ord) => (
          <>
            <span
              className={
                "inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold " +
                getDeliveryStatusBadgeClass(ord.status)
              }
            >
              {formatDeliveryStatusLabel(ord.status)}
            </span>
            {ord.review ? (
              <div className="mt-1 flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                ★ {ord.review.rating}/5 Review
              </div>
            ) : null}
          </>
        )
      },
      {
        key: "vehicleDriver",
        header: "Vehicle / Driver",
        cellClassName: "whitespace-nowrap text-xs text-gray-600",
        renderCell: (ord) => (
          <>
            {ord.vehicleNumber ? (
              <div className="font-mono font-bold text-gray-900">{ord.vehicleNumber}</div>
            ) : null}
            {ord.driverName ? (
              <div>
                Driver: <strong>{ord.driverName}</strong>
              </div>
            ) : null}
            {ord.driverPhone ? (
              <a
                href={"tel:" + ord.driverPhone}
                onClick={(event) => event.stopPropagation()}
                className="inline-flex items-center gap-1 font-mono text-blue-600 hover:underline"
              >
                <Phone size={10} /> {ord.driverPhone}
              </a>
            ) : null}
            {!ord.vehicleNumber && !ord.driverName ? (
              <span className="italic text-gray-400">Unassigned</span>
            ) : null}
          </>
        )
      },
      {
        key: "actions",
        header: "Actions",
        headerClassName: "text-right",
        cellClassName: "text-right",
        renderCell: (ord) => (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onOpenTracking(ord);
            }}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-gray-900 px-2.5 py-1.5 text-xs font-bold text-white transition hover:bg-etukas-red"
          >
            <Truck size={12} />
            <span>Live Tracking</span>
          </button>
        )
      }
    ],
    [onOpenTracking]
  );

  return (
    <section
      id="orders"
      className="scroll-mt-32 rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-gray-100 pb-5">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-etukas-red">
            Order Management
          </p>
          <h2 className="mt-1 text-xl font-extrabold sm:text-2xl">
            Customer Orders &amp; Live Delivery Tracking
          </h2>
          <p className="mt-1 text-sm text-gray-600">
            Click any order row to inspect items, address, and totals, or export the filtered sheet.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onRefresh}
            disabled={isFetching}
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-bold text-gray-700 shadow-sm transition hover:border-etukas-red hover:text-etukas-red active:scale-95"
            title="Refresh orders list"
          >
            <RefreshCw size={13} className={isFetching ? "animate-spin text-etukas-red" : ""} />
            <span>{isFetching ? "Refreshing..." : "Refresh Orders"}</span>
          </button>
          <div className="relative sm:w-72">
            <Search
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            />
            <input
              type="text"
              placeholder="Search Order ID, customer, partner..."
              value={search}
              onChange={(event) => onSearchChange(event.target.value)}
              className="w-full rounded-lg border border-gray-300 py-2 pl-9 pr-8 text-xs outline-none focus:border-etukas-red"
            />
            {search ? (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                aria-label="Clear order search"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
              >
                <X size={13} />
              </button>
            ) : null}
          </div>
          <AdminExportButton
            count={filteredOrders.length}
            onClick={handleExportOrders}
            title="Download currently filtered orders as an Excel-compatible spreadsheet"
          />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-1.5 border-b border-gray-100 pb-3 text-xs font-semibold">
        {ORDER_STATUS_FILTER_OPTIONS.map((statusKey) => (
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
            <span>{statusKey === "ALL" ? "All Orders" : formatDeliveryStatusLabel(statusKey)}</span>
            <span
              className={`rounded-full px-1.5 text-[10px] font-bold ${
                statusFilter === statusKey ? "bg-white/20 text-white" : "bg-white text-gray-700"
              }`}
            >
              {orderStatusCounts[statusKey] ?? 0}
            </span>
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="py-12 text-center text-sm text-gray-500">Loading orders...</div>
      ) : errorMessage ? (
        <div className="my-4 rounded-xl border border-red-200 bg-red-50/70 p-8 text-center">
          <AlertCircle className="mx-auto text-etukas-red" size={32} />
          <h3 className="mt-2 text-sm font-bold text-red-900">Could not load orders</h3>
          <p className="mt-1 text-xs text-red-700">{errorMessage}</p>
          <button
            type="button"
            onClick={onRefresh}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-etukas-red px-4 py-2 text-xs font-bold text-white hover:bg-red-700"
          >
            <RefreshCw size={12} /> Retry
          </button>
        </div>
      ) : (
        <AdminExpandableTable<OrderRecord>
          rows={filteredOrders}
          getRowKey={(ord) => ord.id}
          columns={orderColumns}
          pageSize={ORDERS_PAGE_SIZE}
          resetPageKey={`${search}::${statusFilter}`}
          minWidthClass="min-w-[960px]"
          itemLabelPlural="orders"
          getRowAriaLabel={(ord, expanded) =>
            expanded
              ? `Collapse details for order #${ord.orderNumber || ord.id}`
              : `Expand details for order #${ord.orderNumber || ord.id}`
          }
          emptyState={
            <div className="py-12 text-center">
              <ShoppingBag className="mx-auto text-gray-300" size={40} />
              <h3 className="mt-3 text-sm font-bold text-gray-700">No Orders Found</h3>
            </div>
          }
          renderExpanded={(ord) => {
            const addr = ord.deliveryAddress;
            const items = ord.items || [];
            const fullAddress = addr
              ? [
                  addr.line1,
                  addr.line2,
                  addr.landmark ? `Near ${addr.landmark}` : "",
                  addr.city,
                  addr.state,
                  addr.postalCode
                ]
                  .filter(Boolean)
                  .join(", ")
              : "No delivery address";
            const hasCoords = addr?.latitude != null && addr?.longitude != null;

            return (
              <div className="space-y-4 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
                <div className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-gray-400">
                      Customer &amp; Site Address
                    </span>
                    <p className="mt-1 font-bold text-gray-900">{ord.customerName || "Customer"}</p>
                    <p className="font-mono text-gray-700">
                      {ord.customerPhone || addr?.mobile || "—"}
                    </p>
                    <p className="mt-1 text-gray-600">{fullAddress}</p>
                    {hasCoords ? (
                      <a
                        href={mapUrl(String(addr.latitude), String(addr.longitude))}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 inline-flex items-center gap-1 font-semibold text-etukas-red hover:underline"
                      >
                        <MapPin size={12} /> Open delivery map <ExternalLink size={11} />
                      </a>
                    ) : null}
                  </div>

                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-gray-400">
                      Partner &amp; Logistics
                    </span>
                    <p className="mt-1 font-bold text-gray-900">
                      {ord.storeName || "Etukas Store"}
                    </p>
                    <p className="font-mono text-gray-600">
                      ID: {ord.sellerId || "Unassigned"}
                      {ord.sellerPhone ? ` · ${ord.sellerPhone}` : ""}
                    </p>
                    <p className="mt-1 text-gray-700">
                      Vehicle: <strong>{ord.vehicleNumber || "Not assigned"}</strong>
                    </p>
                    <p className="text-gray-600">
                      Driver:{" "}
                      {ord.driverName
                        ? `${ord.driverName}${ord.driverPhone ? ` (${ord.driverPhone})` : ""}`
                        : "Not assigned"}
                    </p>
                  </div>

                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-gray-400">
                      Payment &amp; Totals Breakdown
                    </span>
                    <p className="mt-1 font-semibold text-gray-900">
                      {ord.paymentMethod} · <span className="font-mono">{ord.paymentStatus}</span>
                    </p>
                    <div className="mt-1 space-y-0.5 text-gray-600">
                      <div>
                        Subtotal: ₹{((ord.subtotalMinor || 0) / 100).toLocaleString("en-IN")} · Tax:
                        ₹{((ord.taxMinor || 0) / 100).toLocaleString("en-IN")}
                      </div>
                      <div>
                        Delivery: ₹{((ord.deliveryChargeMinor || 0) / 100).toLocaleString("en-IN")}
                        {(ord.unloadingChargeMinor || 0) > 0
                          ? ` · Unloading: ₹${((ord.unloadingChargeMinor || 0) / 100).toLocaleString("en-IN")}`
                          : ""}
                      </div>
                      {(ord.discountMinor || 0) > 0 ? (
                        <div className="text-emerald-700">
                          Discount: -₹{((ord.discountMinor || 0) / 100).toLocaleString("en-IN")}
                        </div>
                      ) : null}
                      <div className="font-bold text-gray-900">
                        Grand Total: ₹{((ord.totalMinor || 0) / 100).toLocaleString("en-IN")}
                      </div>
                    </div>
                  </div>

                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-gray-400">
                      Status &amp; Timestamps
                    </span>
                    <p className="mt-1 font-bold text-gray-900">
                      {formatDeliveryStatusLabel(ord.status)}
                    </p>
                    <p className="text-gray-600">
                      Placed: {new Date(ord.createdAt).toLocaleString("en-IN")}
                    </p>
                    {ord.estimatedDeliveryDate ? (
                      <p className="text-gray-600">
                        ETA: {new Date(ord.estimatedDeliveryDate).toLocaleDateString("en-IN")}
                      </p>
                    ) : null}
                    {ord.review ? (
                      <p className="mt-1 text-amber-800">
                        Review: ★ {ord.review.rating}/5
                        {ord.review.comment ? ` — "${ord.review.comment}"` : ""}
                      </p>
                    ) : null}
                  </div>
                </div>

                {ord.rejectionReason || ord.cancellationReason ? (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                    <strong>
                      {ord.rejectionReason ? "Rejection reason:" : "Cancellation reason:"}
                    </strong>{" "}
                    {ord.rejectionReason || ord.cancellationReason}
                  </div>
                ) : null}

                {ord.notes ? (
                  <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-xs text-gray-700">
                    <strong>Order notes:</strong> {ord.notes}
                  </div>
                ) : null}

                <div>
                  <h4 className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                    Ordered Items ({items.length})
                  </h4>
                  <div className="mt-2 divide-y divide-gray-100 rounded-lg border border-gray-200/80 bg-gray-50">
                    {items.map((item, idx) => (
                      <div
                        key={item.id || idx}
                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-bold text-gray-900">{item.productName}</span>
                          {item.sku ? (
                            <span className="ml-2 rounded bg-gray-200/70 px-1.5 py-0.5 font-mono text-[10px] text-gray-700">
                              {item.sku}
                            </span>
                          ) : null}
                        </div>
                        <div className="font-mono text-gray-700">
                          {item.quantity} {item.unit} × ₹
                          {((item.priceMinor || 0) / 100).toLocaleString("en-IN")} ={" "}
                          <strong className="text-gray-900">
                            ₹{((item.totalMinor || 0) / 100).toLocaleString("en-IN")}
                          </strong>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-gray-100 pt-3">
                  <button
                    type="button"
                    onClick={() => onOpenTracking(ord)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-gray-900 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-etukas-red"
                  >
                    <Truck size={13} />
                    <span>Update Live Tracking</span>
                  </button>
                </div>
              </div>
            );
          }}
        />
      )}
    </section>
  );
}
