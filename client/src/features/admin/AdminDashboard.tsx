import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Handshake,
  Headphones,
  ImagePlus,
  LayoutDashboard,
  LogOut,
  Mail,
  MessageSquareText,
  PanelsTopLeft,
  Phone,
  RefreshCw,
  Search,
  ShoppingBag,
  Trash2,
  Truck,
  X
} from "lucide-react";
import {
  marketplaceApi,
  clearSession,
  getStoredUser,
  type AdminSeller,
  type HomepageBanner,
  type HomepageBannerInput,
  type OrderRecord,
  type SellerEnquiry,
  type User
} from "../../services/api";
import { queryKeys } from "../../lib/queryKeys";
import {
  DeliveryStepsTracker,
  formatDeliveryStatusLabel,
  getDeliveryStatusBadgeClass,
  isOrderTrackingTerminal
} from "../checkout/DeliveryStepsTracker";
import { AdminNotificationsDropdown } from "./AdminNotificationsDropdown";
import { AdminLiveChat } from "./AdminLiveChat";
import {
  computeAdminOverviewMetrics,
  filterAdminAdBanners,
  filterAdminEnquiries,
  filterAdminOrders,
  filterAdminSellers,
  normalizeAdminOrderStatus,
  validateOrderTrackingForm,
  type AdminSellerStatusFilter
} from "./adminUtils";

const emptyBanner: HomepageBannerInput = {
  eyebrow: "",
  title: "",
  description: "",
  imageUrl: "",
  mobileImageUrl: null,
  linkUrl: null,
  sortOrder: 0,
  isActive: true
};

const validSections = ["dashboard", "partners", "orders", "banners", "enquiries"] as const;
type AdminSection = (typeof validSections)[number];

const SECTION_TITLES: Record<AdminSection, string> = {
  dashboard: "Dashboard Overview",
  partners: "Partner Network",
  orders: "Orders & Live Tracking",
  banners: "Homepage Banners",
  enquiries: "Enquiries & Live Chat"
};

function coordinate(value: AdminSeller["stores"][number]["latitude"]) {
  return value === null || value === undefined ? null : String(value);
}

function mapUrl(latitude: string, longitude: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${latitude},${longitude}`)}`;
}

function getErrorMessage(error: unknown): string | null {
  if (!error) return null;
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && "message" in error && typeof error.message === "string") {
    return error.message;
  }
  return String(error);
}

function imageToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result);
      const delimiter = result.indexOf(",");
      if (delimiter < 0) reject(new Error("Could not read the selected image."));
      else resolve(result.slice(delimiter + 1));
    };
    reader.onerror = () => reject(new Error("Could not read the selected image."));
    reader.readAsDataURL(file);
  });
}

function LoginForm({ onLogin }: { onLogin: (user: User) => void }) {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const login = useMutation({
    mutationFn: async () => {
      const user = await marketplaceApi.login({ identifier: identifier.trim(), password });
      if (!user.roles.includes("ADMIN")) {
        await marketplaceApi.logout();
        throw new Error("This account does not have administrator access.");
      }
      return user;
    },
    onSuccess: onLogin
  });

  return (
    <main className="mx-auto flex min-h-screen max-w-md items-center px-4 py-12">
      <form
        className="w-full rounded-2xl border border-gray-200 bg-white p-6 shadow-sm sm:p-7"
        onSubmit={(event) => {
          event.preventDefault();
          login.mutate();
        }}
      >
        <div className="flex items-center gap-3">
          <img src="/etukas-logo.png" alt="Etukas" className="h-9 w-9 object-contain" />
          <div>
            <h1 className="text-2xl font-extrabold text-etukas-black">
              Etukas <span className="text-etukas-red">Admin</span>
            </h1>
            <p className="text-xs text-gray-500">Marketplace Operations Console</p>
          </div>
        </div>

        <p className="mt-4 text-sm text-gray-600">
          Sign in with an administrator account to manage partners, orders, banners, and support chats.
        </p>

        <label className="mt-5 block text-sm font-semibold">
          Email
          <input
            required
            autoComplete="username"
            type="email"
            value={identifier}
            onChange={(event) => setIdentifier(event.target.value)}
            className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 font-normal outline-none focus:border-etukas-red focus:ring-2 focus:ring-etukas-pink"
          />
        </label>

        <label className="mt-4 block text-sm font-semibold">
          Password
          <div className="relative mt-1">
            <input
              required
              autoComplete="current-password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="w-full rounded-lg border border-gray-300 py-2 pl-3 pr-10 font-normal outline-none focus:border-etukas-red focus:ring-2 focus:ring-etukas-pink"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-gray-400 hover:text-gray-700"
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </label>

        {login.error ? (
          <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
            {login.error.message}
          </p>
        ) : null}

        <button
          disabled={login.isPending}
          className="mt-5 w-full rounded-lg bg-etukas-red px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-red-700 disabled:opacity-60"
        >
          {login.isPending ? "Signing in..." : "Sign in"}
        </button>

        <div className="mt-4 text-center">
          <Link to="/" className="text-xs font-semibold text-gray-500 hover:text-etukas-red hover:underline">
            &larr; Return to Etukas Storefront
          </Link>
        </div>
      </form>
    </main>
  );
}

function SellerCard({
  seller,
  onApprove,
  onRequestReject,
  onSetPending,
  isUpdating
}: {
  seller: AdminSeller;
  onApprove: (seller: AdminSeller) => void;
  onRequestReject: (seller: AdminSeller) => void;
  onSetPending: (seller: AdminSeller) => void;
  isUpdating: boolean;
}) {
  return (
    <article className="flex flex-col justify-between rounded-xl border border-gray-200 bg-white p-4 shadow-sm transition hover:border-gray-300">
      <div>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate font-bold text-gray-900">
              {seller.businessName || seller.contactPerson}
            </h3>
            <p className="mt-0.5 text-xs font-medium text-gray-600">
              {seller.contactPerson} · {seller.businessType}
            </p>
          </div>
          <span
            className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-bold ${
              seller.verificationStatus === "APPROVED"
                ? "border border-green-300 bg-green-100 text-green-800"
                : seller.verificationStatus === "REJECTED"
                ? "border border-red-300 bg-red-100 text-red-800"
                : "border border-amber-300 bg-amber-100 text-amber-800"
            }`}
          >
            {seller.verificationStatus === "APPROVED"
              ? "APPROVED"
              : seller.verificationStatus === "REJECTED"
              ? "REJECTED"
              : "PENDING"}
          </span>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-700">
          {seller.user?.email ? (
            <a href={`mailto:${seller.user.email}`} className="inline-flex items-center gap-1 hover:text-etukas-red hover:underline">
              <Mail size={12} className="text-gray-400" />
              <span>{seller.user.email}</span>
            </a>
          ) : null}
          {seller.user?.mobile ? (
            <a href={`tel:${seller.user.mobile}`} className="inline-flex items-center gap-1 font-mono font-semibold hover:text-etukas-red hover:underline">
              <Phone size={12} className="text-gray-400" />
              <span>{seller.user.mobile}</span>
            </a>
          ) : null}
        </div>

        <div className="mt-2 flex flex-wrap gap-2">
          {seller.sellerId ? (
            <span className="rounded bg-gray-100 px-2 py-0.5 font-mono text-[11px] font-bold text-gray-700">
              Partner ID: {seller.sellerId}
            </span>
          ) : null}
          {seller.gstin ? (
            <span className="rounded bg-blue-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-blue-800">
              GSTIN: {seller.gstin}
            </span>
          ) : null}
        </div>

        {seller.rejectionReason ? (
          <p className="mt-2.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
            <strong>Rejection reason:</strong> {seller.rejectionReason}
          </p>
        ) : null}

        <div className="mt-3.5 space-y-2.5">
          {(seller.stores || []).map((store) => {
            const latitude = coordinate(store.latitude);
            const longitude = coordinate(store.longitude);
            return (
              <div key={store.id} className="rounded-lg bg-gray-50 p-3 text-xs">
                <p className="font-semibold text-gray-900">
                  {store.name}{" "}
                  <span className="font-normal text-gray-500">
                    ({store.isActive ? "active" : "inactive"})
                  </span>
                </p>
                <p className="mt-1 text-gray-600">
                  {store.addressLine1}, {store.city}, {store.state} {store.postalCode}
                </p>
                <div className="mt-1.5 flex flex-wrap items-center gap-3">
                  <span className="font-mono text-gray-600">{store.phone}</span>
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
          {(seller.stores || []).length === 0 ? (
            <p className="text-xs text-gray-500">No store location has been submitted.</p>
          ) : null}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2 border-t border-gray-100 pt-3">
        {seller.verificationStatus !== "APPROVED" ? (
          <button
            type="button"
            disabled={isUpdating}
            onClick={() => onApprove(seller)}
            className="rounded-lg bg-green-700 px-3 py-2 text-xs font-bold text-white transition hover:bg-green-800 disabled:opacity-50"
          >
            {isUpdating ? "Updating..." : "Approve partner"}
          </button>
        ) : null}
        {seller.verificationStatus !== "REJECTED" ? (
          <button
            type="button"
            disabled={isUpdating}
            onClick={() => onRequestReject(seller)}
            className="rounded-lg bg-red-700 px-3 py-2 text-xs font-bold text-white transition hover:bg-red-800 disabled:opacity-50"
          >
            Reject
          </button>
        ) : null}
        {seller.verificationStatus !== "PENDING" ? (
          <button
            type="button"
            disabled={isUpdating}
            onClick={() => onSetPending(seller)}
            className="rounded-lg border border-gray-300 px-3 py-2 text-xs font-bold text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
          >
            Set pending
          </button>
        ) : null}
      </div>
    </article>
  );
}

export function AdminDashboard() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { section: routeSection } = useParams<{ section?: string }>();
  const activeSection: AdminSection = validSections.includes((routeSection ?? "") as AdminSection)
    ? (routeSection as AdminSection)
    : "dashboard";

  const [sessionUser, setSessionUser] = useState<User | null>(() => getStoredUser());
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // Partner state
  const [partnerFilter, setPartnerFilter] = useState("");
  const [partnerStatusFilter, setPartnerStatusFilter] = useState<AdminSellerStatusFilter>("ALL");
  const [updatingSellerId, setUpdatingSellerId] = useState<string | null>(null);
  const [rejectTargetSeller, setRejectTargetSeller] = useState<AdminSeller | null>(null);
  const [rejectReasonInput, setRejectReasonInput] = useState("");

  // Banner & AdBanner state
  const [draft, setDraft] = useState<HomepageBannerInput>(emptyBanner);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [promoBannerFileError, setPromoBannerFileError] = useState<string | null>(null);
  const [promoBannerPreview, setPromoBannerPreview] = useState<string | null>(null);
  const promoBannerInputRef = useRef<HTMLInputElement>(null);

  const [adBannerSection, setAdBannerSection] = useState(1);
  const [adBannerNumber, setAdBannerNumber] = useState(1);
  const [adBannerFile, setAdBannerFile] = useState<File | null>(null);
  const [adBannerFileError, setAdBannerFileError] = useState<string | null>(null);
  const [adBannerPreview, setAdBannerPreview] = useState<string | null>(null);
  const adBannerInputRef = useRef<HTMLInputElement>(null);
  const [adSectionFilter, setAdSectionFilter] = useState<"ALL" | 1 | 2 | 3>("ALL");
  const [adCurrentOnly, setAdCurrentOnly] = useState(false);
  const [confirmDeleteAdId, setConfirmDeleteAdId] = useState<string | null>(null);
  const [confirmDeleteBannerId, setConfirmDeleteBannerId] = useState<string | null>(null);

  // Enquiries & chat state
  const [selectedEnquiryId, setSelectedEnquiryId] = useState<string | null>(null);
  const [enquiryTab, setEnquiryTab] = useState<"chat" | "leads">("chat");
  const [enquirySearch, setEnquirySearch] = useState("");
  const [chatInitialSessionId, setChatInitialSessionId] = useState<string | null>(null);

  // Orders & live tracking
  const [orderFilter, setOrderFilter] = useState("");
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>("ALL");
  const [selectedAdminOrder, setSelectedAdminOrder] = useState<OrderRecord | null>(null);
  const [adminNewStatus, setAdminNewStatus] = useState<string>("CONFIRMED");
  const [adminVehicleNo, setAdminVehicleNo] = useState("");
  const [adminDriverName, setAdminDriverName] = useState("");
  const [adminDriverPhone, setAdminDriverPhone] = useState("");
  const [adminRejectionReason, setAdminRejectionReason] = useState("");
  const [adminNote, setAdminNote] = useState("");
  const [trackingFormError, setTrackingFormError] = useState<string | null>(null);
  const [isRefreshingTracking, setIsRefreshingTracking] = useState(false);

  const showToast = (type: "success" | "error", message: string) => {
    setToast({ type, message });
  };

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const me = useQuery({
    queryKey: ["admin", "me"],
    queryFn: ({ signal }) => marketplaceApi.me({ signal }),
    enabled: Boolean(sessionUser),
    retry: false
  });

  const isAdmin = Boolean(me.data?.roles.includes("ADMIN"));

  const adminOrders = useQuery({
    queryKey: queryKeys.orders.admin(),
    queryFn: ({ signal }) => marketplaceApi.getAdminOrders({ signal }),
    enabled: isAdmin,
    staleTime: 30_000,
    refetchInterval: false,
    refetchOnWindowFocus: true
  });

  const selectedAdminOrderId = selectedAdminOrder
    ? selectedAdminOrder.orderNumber || selectedAdminOrder.id
    : "";

  const adminOrderDetailQuery = useQuery({
    queryKey: queryKeys.orders.detail(selectedAdminOrderId),
    queryFn: ({ signal }) => marketplaceApi.getOrder(selectedAdminOrderId, { signal }),
    enabled: Boolean(isAdmin && selectedAdminOrderId),
    placeholderData: selectedAdminOrder ?? undefined,
    staleTime: 15_000,
    refetchOnWindowFocus: true,
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      if (!status || isOrderTrackingTerminal(status)) {
        return false;
      }
      return 30_000;
    },
    refetchIntervalInBackground: false
  });

  const liveAdminOrder = adminOrderDetailQuery.data ?? selectedAdminOrder;

  const sellers = useQuery({
    queryKey: ["admin", "sellers"],
    queryFn: ({ signal }) => marketplaceApi.adminSellers({ signal }),
    enabled: isAdmin
  });
  const banners = useQuery({
    queryKey: ["admin", "banners"],
    queryFn: ({ signal }) => marketplaceApi.adminBanners({ signal }),
    enabled: isAdmin
  });
  const adBanners = useQuery({
    queryKey: ["admin", "ad-banners"],
    queryFn: ({ signal }) => marketplaceApi.adminAdBanners({ signal }),
    enabled: isAdmin
  });
  const enquiries = useQuery({
    queryKey: ["admin", "seller-enquiries"],
    queryFn: ({ signal }) => marketplaceApi.adminSellerEnquiries({ signal }),
    enabled: isAdmin
  });
  const chatSessions = useQuery({
    queryKey: ["admin", "chat", "sessions"],
    queryFn: ({ signal }) => marketplaceApi.adminChatSessions({ signal }),
    enabled: isAdmin,
    staleTime: 30000
  });
  const selectedEnquiry = useQuery({
    queryKey: ["admin", "seller-enquiries", selectedEnquiryId],
    queryFn: ({ signal }) => marketplaceApi.adminSellerEnquiry(selectedEnquiryId!, { signal }),
    enabled: Boolean(isAdmin && selectedEnquiryId)
  });

  useEffect(() => {
    if (!adBannerFile) {
      setAdBannerPreview(null);
      return;
    }
    const previewUrl = URL.createObjectURL(adBannerFile);
    setAdBannerPreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [adBannerFile]);

  useEffect(() => {
    if (!imageFile) {
      setPromoBannerPreview(null);
      return;
    }
    const previewUrl = URL.createObjectURL(imageFile);
    setPromoBannerPreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [imageFile]);

  // Modal Escape handling & body scroll lock
  useEffect(() => {
    const hasModal = Boolean(selectedAdminOrder || rejectTargetSeller);
    if (!hasModal) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (rejectTargetSeller) {
          setRejectTargetSeller(null);
          setRejectReasonInput("");
        } else if (selectedAdminOrder) {
          setSelectedAdminOrder(null);
          setTrackingFormError(null);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [rejectTargetSeller, selectedAdminOrder]);

  useEffect(() => {
    if (me.isError) {
      clearSession();
      setSessionUser(null);
    }
  }, [me.isError]);

  useEffect(() => {
    if (!validSections.includes((routeSection ?? "") as AdminSection)) {
      navigate("/admin-dashboard/dashboard", { replace: true });
    }
    window.scrollTo({ top: 0 });
  }, [navigate, routeSection]);

  useEffect(() => {
    if (me.data && !me.data.roles.includes("ADMIN")) {
      clearSession();
      setSessionUser(null);
    }
  }, [me.data]);

  const openOrderTrackingModal = (ord: OrderRecord) => {
    setSelectedAdminOrder(ord);
    const normalized = normalizeAdminOrderStatus(ord.status);
    setAdminNewStatus(normalized === "PLACED" ? "CONFIRMED" : normalized);
    setAdminVehicleNo(ord.vehicleNumber || "");
    setAdminDriverName(ord.driverName || "");
    setAdminDriverPhone(ord.driverPhone || "");
    setAdminRejectionReason(ord.rejectionReason || "");
    setAdminNote("");
    setTrackingFormError(null);
  };

  const handleRefreshAdminOrder = async () => {
    if (!selectedAdminOrder) return;
    setIsRefreshingTracking(true);
    setTrackingFormError(null);
    try {
      const refreshed = await adminOrderDetailQuery.refetch();
      const updated = refreshed.data;
      if (updated) {
        setSelectedAdminOrder(updated);
        const normalized = normalizeAdminOrderStatus(updated.status);
        setAdminNewStatus(normalized === "PLACED" ? "CONFIRMED" : normalized);
        setAdminVehicleNo(updated.vehicleNumber || "");
        setAdminDriverName(updated.driverName || "");
        setAdminDriverPhone(updated.driverPhone || "");
        setAdminRejectionReason(updated.rejectionReason || "");
        setAdminNote("");
      }
      await adminOrders.refetch();
    } catch {
      setTrackingFormError("Could not refresh order details. Please try again.");
    } finally {
      setIsRefreshingTracking(false);
    }
  };

  const handleNotificationNavigate = (
    section: string,
    detailId?: string,
    subTab?: "chat" | "leads"
  ) => {
    navigate(`/admin-dashboard/${section}`);
    if (section === "enquiries") {
      if (subTab === "leads") {
        setEnquiryTab("leads");
        if (detailId) setSelectedEnquiryId(detailId);
        void enquiries.refetch();
      } else if (subTab === "chat") {
        setEnquiryTab("chat");
        if (detailId) setChatInitialSessionId(detailId);
      } else if (detailId) {
        const isEnquiry = enquiries.data?.some((e) => e.id === detailId);
        if (isEnquiry) {
          setEnquiryTab("leads");
          setSelectedEnquiryId(detailId);
        } else {
          setEnquiryTab("chat");
          setChatInitialSessionId(detailId);
        }
      } else {
        setEnquiryTab("chat");
      }
    }
  };

  const updateAdminOrderTracking = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Record<string, unknown> }) =>
      marketplaceApi.updateAdminOrderTracking(id, data as Parameters<typeof marketplaceApi.updateAdminOrderTracking>[1]),
    onSuccess: (updatedOrder, variables) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.orders.admin() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.orders.seller() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.orders.customer() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.orders.detail(variables.id) });
      if (updatedOrder?.orderNumber) {
        void queryClient.invalidateQueries({
          queryKey: queryKeys.orders.detail(updatedOrder.orderNumber)
        });
      }
      setAdminNote("");
      setTrackingFormError(null);
      setSelectedAdminOrder(null);
      showToast("success", "Order delivery tracking updated.");
    },
    onError: (err: unknown) => {
      setTrackingFormError(
        err instanceof Error
          ? err.message
          : "Could not update live tracking. Please check details and try again."
      );
    }
  });

  const sellerStatus = useMutation({
    mutationFn: async ({
      seller,
      status,
      rejectionReason
    }: {
      seller: AdminSeller;
      status: "PENDING" | "APPROVED" | "REJECTED";
      rejectionReason?: string;
    }) => {
      setUpdatingSellerId(seller.id);
      return marketplaceApi.adminUpdateSellerStatus(seller.id, status, rejectionReason);
    },
    onSuccess: (_, variables) => {
      setRejectTargetSeller(null);
      setRejectReasonInput("");
      void queryClient.invalidateQueries({ queryKey: ["admin", "sellers"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "notifications"] });
      void queryClient.invalidateQueries({ queryKey: ["stores"] });
      void queryClient.invalidateQueries({ queryKey: ["technicians"] });
      showToast(
        "success",
        `${variables.seller.businessName || variables.seller.contactPerson} marked as ${variables.status}.`
      );
    },
    onError: (err: unknown) => {
      showToast(
        "error",
        err instanceof Error ? err.message : "Could not update partner status."
      );
    },
    onSettled: () => {
      setUpdatingSellerId(null);
    }
  });

  const saveBanner = useMutation({
    mutationFn: async () => {
      if (imageFile && imageFile.size > 5 * 1024 * 1024) {
        throw new Error("Choose an image smaller than 5 MB.");
      }
      let imageUrl = draft.imageUrl;
      if (imageFile) {
        const imageData = await imageToBase64(imageFile);
        imageUrl = (
          await marketplaceApi.adminUploadBannerImage({ contentType: imageFile.type, imageData })
        ).url;
      }
      if (!imageUrl) throw new Error("Select a banner image before saving.");
      const input = {
        ...draft,
        title: draft.title.trim(),
        imageUrl,
        mobileImageUrl: draft.mobileImageUrl || null,
        linkUrl: draft.linkUrl || null,
        sortOrder: Number(draft.sortOrder)
      };
      return editingId
        ? marketplaceApi.adminUpdateBanner(editingId, input)
        : marketplaceApi.adminCreateBanner(input);
    },
    onSuccess: () => {
      const wasEdit = Boolean(editingId);
      setDraft(emptyBanner);
      setEditingId(null);
      setImageFile(null);
      setPromoBannerFileError(null);
      if (promoBannerInputRef.current) promoBannerInputRef.current.value = "";
      void queryClient.invalidateQueries({ queryKey: ["admin", "banners"] });
      void queryClient.invalidateQueries({ queryKey: ["home", "banners"] });
      showToast("success", wasEdit ? "Homepage banner updated." : "Homepage banner added.");
    }
  });

  const deleteBanner = useMutation({
    mutationFn: marketplaceApi.adminDeleteBanner,
    onSuccess: () => {
      setConfirmDeleteBannerId(null);
      void queryClient.invalidateQueries({ queryKey: ["admin", "banners"] });
      void queryClient.invalidateQueries({ queryKey: ["home", "banners"] });
      showToast("success", "Homepage banner deleted.");
    }
  });

  const saveAdBanner = useMutation({
    mutationFn: async () => {
      if (!adBannerFile) throw new Error("Choose an image to upload.");
      if (adBannerFile.size > 500 * 1024) {
        throw new Error("Choose an image that is 500 KB or smaller.");
      }
      return marketplaceApi.adminCreateAdBanner({
        section: adBannerSection,
        bannerNumber: adBannerNumber,
        contentType: adBannerFile.type,
        imageData: await imageToBase64(adBannerFile)
      });
    },
    onSuccess: (created) => {
      setAdBannerFile(null);
      setAdBannerFileError(null);
      if (adBannerInputRef.current) adBannerInputRef.current.value = "";
      void queryClient.invalidateQueries({ queryKey: ["admin", "ad-banners"] });
      void queryClient.invalidateQueries({ queryKey: ["home", "ad-banners"] });
      showToast(
        "success",
        `Uploaded Section ${created.section} · Banner ${created.bannerNumber}.`
      );
    }
  });

  const deleteAdBanner = useMutation({
    mutationFn: marketplaceApi.adminDeleteAdBanner,
    onSuccess: () => {
      setConfirmDeleteAdId(null);
      void queryClient.invalidateQueries({ queryKey: ["admin", "ad-banners"] });
      void queryClient.invalidateQueries({ queryKey: ["home", "ad-banners"] });
      showToast("success", "Ad banner deleted.");
    }
  });

  const resetSellerStatus = sellerStatus.reset;
  const resetSaveBanner = saveBanner.reset;
  const resetDeleteBanner = deleteBanner.reset;
  const resetSaveAdBanner = saveAdBanner.reset;
  const resetDeleteAdBanner = deleteAdBanner.reset;

  useEffect(() => {
    resetSellerStatus();
    resetSaveBanner();
    resetDeleteBanner();
    resetSaveAdBanner();
    resetDeleteAdBanner();
    setPromoBannerFileError(null);
    setAdBannerFileError(null);
  }, [
    activeSection,
    resetDeleteAdBanner,
    resetDeleteBanner,
    resetSaveAdBanner,
    resetSaveBanner,
    resetSellerStatus
  ]);

  const sellerList = sellers.data ?? [];
  const orderList = adminOrders.data ?? [];
  const chatList = chatSessions.data ?? [];
  const enquiryList = enquiries.data ?? [];
  const adBannerList = adBanners.data ?? [];

  const openChatCount = useMemo(
    () => chatList.filter((s) => s.status === "OPEN").length,
    [chatList]
  );

  const metrics = useMemo(
    () => computeAdminOverviewMetrics(sellerList, orderList, openChatCount, enquiryList.length),
    [sellerList, orderList, openChatCount, enquiryList.length]
  );

  const filteredSellers = useMemo(
    () => filterAdminSellers(sellerList, partnerFilter, partnerStatusFilter),
    [sellerList, partnerFilter, partnerStatusFilter]
  );

  const filteredOrders = useMemo(
    () => filterAdminOrders(orderList, orderFilter, orderStatusFilter),
    [orderList, orderFilter, orderStatusFilter]
  );

  const filteredAdBanners = useMemo(
    () => filterAdminAdBanners(adBannerList, adSectionFilter, adCurrentOnly),
    [adBannerList, adSectionFilter, adCurrentOnly]
  );

  const filteredEnquiries = useMemo(
    () => filterAdminEnquiries(enquiryList, enquirySearch),
    [enquiryList, enquirySearch]
  );

  const orderStatusCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: orderList.length };
    for (const order of orderList) {
      const normalized = normalizeAdminOrderStatus(order.status);
      counts[normalized] = (counts[normalized] ?? 0) + 1;
    }
    return counts;
  }, [orderList]);

  if (!sessionUser) return <LoginForm onLogin={setSessionUser} />;
  if (me.isLoading || !me.data) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-12 text-sm text-gray-600">
        Verifying administrator access...
      </main>
    );
  }
  if (!me.data.roles.includes("ADMIN")) {
    return <LoginForm onLogin={setSessionUser} />;
  }

  const updateDraft = (updates: Partial<HomepageBannerInput>) =>
    setDraft((current) => ({ ...current, ...updates }));

  const startEditing = (banner: HomepageBanner) => {
    setDraft({
      eyebrow: banner.eyebrow,
      title: banner.title,
      description: banner.description,
      imageUrl: banner.imageUrl,
      mobileImageUrl: banner.mobileImageUrl,
      linkUrl: banner.linkUrl,
      sortOrder: banner.sortOrder,
      isActive: banner.isActive
    });
    setImageFile(null);
    setPromoBannerFileError(null);
    if (promoBannerInputRef.current) promoBannerInputRef.current.value = "";
    setEditingId(banner.id);
  };

  const refreshAllOverview = () => {
    void sellers.refetch();
    void adminOrders.refetch();
    void enquiries.refetch();
    void chatSessions.refetch();
  };

  const navigation: Array<{
    id: AdminSection;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
  }> = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "partners", label: "Partners", icon: Handshake, badge: metrics.pendingPartners },
    {
      id: "orders",
      label: "Orders & Live Tracking",
      icon: ShoppingBag,
      badge: metrics.activeDeliveries
    },
    { id: "banners", label: "Homepage banners", icon: PanelsTopLeft },
    { id: "enquiries", label: "Enquiries & Live Chat", icon: MessageSquareText, badge: openChatCount }
  ];

  const pendingSellerPreview = sellerList
    .filter((s) => s.verificationStatus === "PENDING")
    .slice(0, 4);
  const recentOrderPreview = orderList.slice(0, 5);

  return (
    <main className="min-h-screen bg-[#f7f7f8] text-etukas-black md:flex">
      <aside className="hidden w-64 shrink-0 border-r border-gray-200 bg-white md:flex md:flex-col">
        <Link
          to="/admin-dashboard/dashboard"
          className="flex h-20 items-center gap-3 border-b border-gray-100 px-6"
        >
          <img src="/etukas-logo.png" alt="Etukas" className="h-9 w-9 object-contain" />
          <span className="text-xl font-extrabold tracking-tight">
            Etukas <span className="text-etukas-red">Admin</span>
          </span>
        </Link>
        <nav aria-label="Admin navigation" className="space-y-1 px-3 py-5">
          {navigation.map(({ id, label, icon: Icon, badge }) => (
            <Link
              key={id}
              to={`/admin-dashboard/${id}`}
              className={`flex items-center justify-between rounded-lg px-3 py-3 text-sm font-semibold transition-colors ${
                activeSection === id
                  ? "bg-etukas-red text-white shadow-sm"
                  : "text-gray-600 hover:bg-etukas-pink hover:text-etukas-red"
              }`}
            >
              <span className="flex items-center gap-3">
                <Icon size={18} /> {label}
              </span>
              {badge !== undefined && badge > 0 ? (
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                    activeSection === id
                      ? "bg-white text-etukas-red"
                      : "bg-rose-100 text-rose-700"
                  }`}
                >
                  {badge}
                </span>
              ) : null}
            </Link>
          ))}
        </nav>
        <div className="mt-auto border-t border-gray-100 p-4">
          <p className="truncate text-sm font-semibold">{me.data.name}</p>
          <p className="truncate text-xs text-gray-500">{me.data.email}</p>
          <button
            type="button"
            onClick={() => {
              void marketplaceApi.logout();
              setSessionUser(null);
            }}
            className="mt-4 inline-flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-gray-600 hover:bg-etukas-pink hover:text-etukas-red"
          >
            <LogOut size={16} /> Sign out
          </button>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 border-b border-gray-200 bg-white/95 px-4 py-3 backdrop-blur md:px-8">
          <div className="flex items-center justify-between gap-3">
            <Link
              to="/admin-dashboard/dashboard"
              className="flex min-w-0 items-center gap-2 md:hidden"
            >
              <img src="/etukas-logo.png" alt="Etukas" className="h-8 w-8 object-contain" />
              <span className="truncate font-extrabold">
                Etukas <span className="text-etukas-red">Admin</span>
              </span>
            </Link>
            <h1 className="hidden text-xl font-extrabold md:block">
              {SECTION_TITLES[activeSection]}
            </h1>

            <div className="flex items-center gap-2.5">
              <p className="hidden truncate text-sm text-gray-500 lg:block">
                {me.data.name}
              </p>

              <Link
                to="/"
                className="hidden items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-2 text-xs font-semibold text-gray-600 transition hover:border-etukas-red hover:text-etukas-red sm:inline-flex"
              >
                <ExternalLink size={13} /> Storefront
              </Link>

              <AdminNotificationsDropdown onNavigate={handleNotificationNavigate} />

              <button
                type="button"
                onClick={() => {
                  void marketplaceApi.logout();
                  setSessionUser(null);
                }}
                className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm font-semibold text-gray-700 hover:border-etukas-red hover:text-etukas-red"
              >
                <LogOut size={16} />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            </div>
          </div>

          <nav
            aria-label="Admin mobile navigation"
            className="no-scrollbar -mx-1 mt-3 flex gap-2 overflow-x-auto pb-1 md:hidden"
          >
            {navigation.map(({ id, label, icon: Icon, badge }) => (
              <Link
                key={id}
                to={`/admin-dashboard/${id}`}
                className={`inline-flex shrink-0 items-center gap-2 rounded-full px-3 py-2 text-xs font-semibold ${
                  activeSection === id
                    ? "bg-etukas-red text-white"
                    : "bg-gray-100 text-gray-600"
                }`}
              >
                <Icon size={15} />
                {label}
                {badge !== undefined && badge > 0 ? (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      activeSection === id
                        ? "bg-white text-etukas-red"
                        : "bg-rose-600 text-white"
                    }`}
                  >
                    {badge}
                  </span>
                ) : null}
              </Link>
            ))}
          </nav>
        </header>

        <div className="mx-auto max-w-[1500px] px-4 py-5 sm:px-6 md:px-8 md:py-8">
          {/* Dismissible Toast Banner */}
          {toast ? (
            <div
              role={toast.type === "error" ? "alert" : "status"}
              className={`mb-5 flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium shadow-sm ${
                toast.type === "success"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                  : "border-red-200 bg-red-50 text-red-800"
              }`}
            >
              <span className="flex items-center gap-2">
                {toast.type === "success" ? (
                  <CheckCircle2 size={16} className="shrink-0 text-emerald-700" />
                ) : (
                  <AlertCircle size={16} className="shrink-0 text-red-700" />
                )}
                <span>{toast.message}</span>
              </span>
              <button
                type="button"
                onClick={() => setToast(null)}
                aria-label="Dismiss notification"
                className="rounded p-1 hover:bg-black/5"
              >
                <X size={14} />
              </button>
            </div>
          ) : null}

          {getErrorMessage(sellerStatus.error ?? saveBanner.error ?? deleteBanner.error) ? (
            <div
              role="alert"
              className="mb-5 flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
            >
              <span>
                {getErrorMessage(sellerStatus.error ?? saveBanner.error ?? deleteBanner.error)}
              </span>
              <button
                type="button"
                aria-label="Dismiss error"
                onClick={() => {
                  sellerStatus.reset();
                  saveBanner.reset();
                  deleteBanner.reset();
                }}
                className="rounded p-1 hover:bg-red-100"
              >
                <X size={14} />
              </button>
            </div>
          ) : null}

          {/* ================= 1. DASHBOARD OVERVIEW ================= */}
          {activeSection === "dashboard" ? (
            <section id="dashboard" className="scroll-mt-32 space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-sm font-bold uppercase tracking-[0.16em] text-etukas-red">
                    Overview
                  </p>
                  <h2 className="mt-1 text-2xl font-extrabold sm:text-3xl">
                    Welcome back, {(me.data.name || "Admin").split(" ")[0]}
                  </h2>
                  <p className="mt-1 text-sm text-gray-600">
                    Manage your Etukas partner network, orders, homepage content, and support.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={refreshAllOverview}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-xs font-bold text-gray-700 shadow-sm transition hover:border-etukas-red hover:text-etukas-red"
                  >
                    <RefreshCw
                      size={14}
                      className={
                        sellers.isFetching || adminOrders.isFetching
                          ? "animate-spin text-etukas-red"
                          : ""
                      }
                    />
                    <span>Refresh Data</span>
                  </button>
                  <Link
                    to="/admin-dashboard/partners"
                    className="inline-flex items-center gap-2 rounded-lg bg-etukas-red px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-red-800"
                  >
                    <Handshake size={17} /> Manage partners
                  </Link>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 xl:grid-cols-6">
                {[
                  {
                    label: "Total partners",
                    value: metrics.totalPartners,
                    detail: `${metrics.approvedPartners} approved · ${metrics.rejectedPartners} rejected`,
                    icon: Handshake,
                    onClick: () => {
                      setPartnerStatusFilter("ALL");
                      navigate("/admin-dashboard/partners");
                    }
                  },
                  {
                    label: "Awaiting review",
                    value: metrics.pendingPartners,
                    detail: "Partner applications",
                    icon: Search,
                    onClick: () => {
                      setPartnerStatusFilter("PENDING");
                      navigate("/admin-dashboard/partners");
                    }
                  },
                  {
                    label: "Total Orders",
                    value: metrics.totalOrders,
                    detail: `${metrics.deliveredOrders} delivered`,
                    icon: ShoppingBag,
                    onClick: () => {
                      setOrderStatusFilter("ALL");
                      navigate("/admin-dashboard/orders");
                    }
                  },
                  {
                    label: "Active Deliveries",
                    value: metrics.activeDeliveries,
                    detail: "Placed to Assigned",
                    icon: Truck,
                    onClick: () => {
                      setOrderStatusFilter("ALL");
                      navigate("/admin-dashboard/orders");
                    }
                  },
                  {
                    label: "Live support chats",
                    value: metrics.openChatCount,
                    detail: "Customer & partner chats",
                    icon: Headphones,
                    onClick: () => {
                      setEnquiryTab("chat");
                      navigate("/admin-dashboard/enquiries");
                    }
                  },
                  {
                    label: "Seller enquiries",
                    value: metrics.enquiriesCount,
                    detail: "Pre-registration leads",
                    icon: MessageSquareText,
                    onClick: () => {
                      setEnquiryTab("leads");
                      navigate("/admin-dashboard/enquiries");
                    }
                  }
                ].map(({ label, value, detail, icon: Icon, onClick }) => (
                  <button
                    key={label}
                    type="button"
                    onClick={onClick}
                    className="rounded-xl border border-gray-200 bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-etukas-red/40 hover:shadow-md sm:p-5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-gray-500 sm:text-sm">{label}</p>
                      <span className="rounded-lg bg-etukas-pink p-2 text-etukas-red">
                        <Icon size={17} />
                      </span>
                    </div>
                    <p className="mt-3 text-2xl font-extrabold sm:text-3xl">{value}</p>
                    <p className="mt-1 truncate text-xs text-gray-500">{detail}</p>
                  </button>
                ))}
              </div>

              {/* Operational Shortcuts */}
              <div className="grid gap-5 lg:grid-cols-2">
                <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                    <div>
                      <h3 className="text-base font-extrabold text-gray-900">
                        Pending Partner Applications
                      </h3>
                      <p className="text-xs text-gray-500">
                        Partners waiting for store/profile review
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setPartnerStatusFilter("PENDING");
                        navigate("/admin-dashboard/partners");
                      }}
                      className="text-xs font-bold text-etukas-red hover:underline"
                    >
                      View all ({metrics.pendingPartners}) &rarr;
                    </button>
                  </div>

                  {pendingSellerPreview.length === 0 ? (
                    <p className="py-8 text-center text-xs text-gray-500">
                      No pending partner applications right now.
                    </p>
                  ) : (
                    <div className="mt-3 divide-y divide-gray-100">
                      {pendingSellerPreview.map((seller) => (
                        <div
                          key={seller.id}
                          className="flex items-center justify-between gap-3 py-2.5"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-gray-900">
                              {seller.businessName || seller.contactPerson}
                            </p>
                            <p className="truncate text-xs text-gray-500">
                              {seller.businessType} · {seller.stores?.[0]?.city || seller.user?.email || ""}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setPartnerStatusFilter("PENDING");
                              setPartnerFilter(seller.sellerId || seller.businessName || seller.user?.email || "");
                              navigate("/admin-dashboard/partners");
                            }}
                            className="shrink-0 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100"
                          >
                            Review
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                    <div>
                      <h3 className="text-base font-extrabold text-gray-900">Recent Orders</h3>
                      <p className="text-xs text-gray-500">
                        Quick live tracking &amp; status overview
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate("/admin-dashboard/orders")}
                      className="text-xs font-bold text-etukas-red hover:underline"
                    >
                      All orders ({metrics.totalOrders}) &rarr;
                    </button>
                  </div>

                  {recentOrderPreview.length === 0 ? (
                    <p className="py-8 text-center text-xs text-gray-500">
                      No customer orders found yet.
                    </p>
                  ) : (
                    <div className="mt-3 divide-y divide-gray-100">
                      {recentOrderPreview.map((ord) => (
                        <div
                          key={ord.id}
                          className="flex items-center justify-between gap-3 py-2.5"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs font-black text-orange-900">
                                #{ord.orderNumber || ord.id}
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${getDeliveryStatusBadgeClass(
                                  ord.status
                                )}`}
                              >
                                {formatDeliveryStatusLabel(ord.status)}
                              </span>
                            </div>
                            <p className="mt-0.5 truncate text-xs text-gray-500">
                              {ord.customerName} · ₹{((ord.totalMinor || 0) / 100).toLocaleString("en-IN")}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => openOrderTrackingModal(ord)}
                            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-gray-900 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-etukas-red"
                          >
                            <Truck size={12} /> Track
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </section>
          ) : null}

          {/* ================= 2. PARTNERS ================= */}
          {activeSection === "partners" ? (
            <section
              id="partners"
              className="scroll-mt-32 rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6"
            >
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-etukas-red">
                    Partner network
                  </p>
                  <h2 className="mt-1 text-xl font-extrabold sm:text-2xl">
                    Partners and locations
                  </h2>
                  <p className="mt-1 text-sm text-gray-600">
                    Review applications, manage partner status, and inspect store coordinates.
                  </p>
                </div>
                <label className="w-full text-sm font-semibold sm:max-w-xs">
                  <span className="sr-only">Filter partners</span>
                  <span className="relative block">
                    <Search
                      size={16}
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                    />
                    <input
                      aria-label="Filter by partner, ID, GSTIN, mobile, or location"
                      placeholder="Search name, Partner ID, GSTIN, city..."
                      value={partnerFilter}
                      onChange={(event) => setPartnerFilter(event.target.value)}
                      className="w-full rounded-lg border border-gray-300 py-2.5 pl-9 pr-8 font-normal outline-none transition focus:border-etukas-red focus:ring-2 focus:ring-etukas-pink"
                    />
                    {partnerFilter ? (
                      <button
                        type="button"
                        onClick={() => setPartnerFilter("")}
                        aria-label="Clear partner search"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
                      >
                        <X size={14} />
                      </button>
                    ) : null}
                  </span>
                </label>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-1.5 border-b border-gray-100 pb-3 text-xs font-semibold">
                {(
                  [
                    ["ALL", "All Partners", metrics.totalPartners],
                    ["PENDING", "Pending", metrics.pendingPartners],
                    ["APPROVED", "Approved", metrics.approvedPartners],
                    ["REJECTED", "Rejected", metrics.rejectedPartners]
                  ] as const
                ).map(([statusKey, label, count]) => (
                  <button
                    key={statusKey}
                    type="button"
                    onClick={() => setPartnerStatusFilter(statusKey)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
                      partnerStatusFilter === statusKey
                        ? "bg-etukas-red text-white"
                        : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                    }`}
                  >
                    <span>{label}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                        partnerStatusFilter === statusKey
                          ? "bg-white/20 text-white"
                          : "bg-white text-gray-700"
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                ))}
              </div>

              {sellers.isLoading ? (
                <p className="mt-4 text-sm text-gray-500">Loading partner applications...</p>
              ) : null}
              {sellers.error ? (
                <p role="alert" className="mt-4 text-sm text-red-700">
                  {sellers.error.message}
                </p>
              ) : null}
              <div className="mt-4 grid gap-4 lg:grid-cols-2">
                {filteredSellers.map((seller) => (
                  <SellerCard
                    key={seller.id}
                    seller={seller}
                    onApprove={(selected) =>
                      sellerStatus.mutate({ seller: selected, status: "APPROVED" })
                    }
                    onRequestReject={(selected) => {
                      setRejectTargetSeller(selected);
                      setRejectReasonInput(selected.rejectionReason || "");
                    }}
                    onSetPending={(selected) =>
                      sellerStatus.mutate({ seller: selected, status: "PENDING" })
                    }
                    isUpdating={updatingSellerId === seller.id && sellerStatus.isPending}
                  />
                ))}
              </div>
              {!sellers.isLoading && filteredSellers.length === 0 ? (
                <p className="mt-4 text-sm text-gray-500">No partners match this filter.</p>
              ) : null}
            </section>
          ) : null}

          {/* ================= 3. ORDERS & LIVE TRACKING ================= */}
          {activeSection === "orders" ? (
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
                    Monitor all received customer orders across partner stores and update delivery stages.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void adminOrders.refetch()}
                    disabled={adminOrders.isFetching}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-bold text-gray-700 shadow-sm transition hover:border-etukas-red hover:text-etukas-red active:scale-95"
                    title="Refresh orders list"
                  >
                    <RefreshCw
                      size={13}
                      className={adminOrders.isFetching ? "animate-spin text-etukas-red" : ""}
                    />
                    <span>{adminOrders.isFetching ? "Refreshing..." : "Refresh Orders"}</span>
                  </button>
                  <div className="relative sm:w-72">
                    <Search
                      size={16}
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                    />
                    <input
                      type="text"
                      placeholder="Search Order ID, customer, partner..."
                      value={orderFilter}
                      onChange={(e) => setOrderFilter(e.target.value)}
                      className="w-full rounded-lg border border-gray-300 py-2 pl-9 pr-8 text-xs outline-none focus:border-etukas-red"
                    />
                    {orderFilter ? (
                      <button
                        type="button"
                        onClick={() => setOrderFilter("")}
                        aria-label="Clear order search"
                        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
                      >
                        <X size={13} />
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-1.5 border-b border-gray-100 pb-3 text-xs font-semibold">
                {[
                  "ALL",
                  "PLACED",
                  "CONFIRMED",
                  "LOADING_VEHICLE",
                  "ASSIGNED_DRIVER",
                  "DELIVERED",
                  "REJECTED",
                  "CANCELLED"
                ].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setOrderStatusFilter(s)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
                      orderStatusFilter === s
                        ? "bg-etukas-red text-white"
                        : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                    }`}
                  >
                    <span>{s === "ALL" ? "All Orders" : formatDeliveryStatusLabel(s)}</span>
                    <span
                      className={`rounded-full px-1.5 text-[10px] font-bold ${
                        orderStatusFilter === s
                          ? "bg-white/20 text-white"
                          : "bg-white text-gray-700"
                      }`}
                    >
                      {orderStatusCounts[s] ?? 0}
                    </span>
                  </button>
                ))}
              </div>

              {adminOrders.isLoading ? (
                <div className="py-12 text-center text-sm text-gray-500">Loading orders...</div>
              ) : adminOrders.isError ? (
                <div className="my-4 rounded-xl border border-red-200 bg-red-50/70 p-8 text-center">
                  <AlertCircle className="mx-auto text-etukas-red" size={32} />
                  <h3 className="mt-2 text-sm font-bold text-red-900">Could not load orders</h3>
                  <p className="mt-1 text-xs text-red-700">
                    {(adminOrders.error as Error)?.message || "Please try refreshing."}
                  </p>
                  <button
                    type="button"
                    onClick={() => void adminOrders.refetch()}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-etukas-red px-4 py-2 text-xs font-bold text-white hover:bg-red-700"
                  >
                    <RefreshCw size={12} /> Retry
                  </button>
                </div>
              ) : filteredOrders.length === 0 ? (
                <div className="py-12 text-center">
                  <ShoppingBag className="mx-auto text-gray-300" size={40} />
                  <h3 className="mt-3 text-sm font-bold text-gray-700">No Orders Found</h3>
                </div>
              ) : (
                <div className="mt-4 overflow-x-auto rounded-xl border border-gray-100">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-gray-50 text-[11px] font-bold uppercase tracking-wider text-gray-600">
                      <tr>
                        <th className="px-4 py-3">Order ID / Date</th>
                        <th className="px-4 py-3">Customer &amp; Site</th>
                        <th className="px-4 py-3">Partner Store / ID</th>
                        <th className="px-4 py-3">Items</th>
                        <th className="px-4 py-3">Total</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Vehicle / Driver</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 font-medium">
                      {filteredOrders.map((ord) => {
                        const displayId = ord.orderNumber || ord.id;
                        const items = ord.items || [];
                        return (
                          <tr key={ord.id} className="transition-colors hover:bg-gray-50/70">
                            <td className="whitespace-nowrap px-4 py-3.5">
                              <span className="inline-flex rounded-lg border border-orange-200 bg-orange-100 px-2 py-0.5 font-mono text-xs font-black text-orange-900">
                                #{displayId}
                              </span>
                              <div className="mt-1 text-[10px] text-gray-400">
                                {new Date(ord.createdAt).toLocaleDateString("en-IN", {
                                  day: "numeric",
                                  month: "short",
                                  hour: "2-digit",
                                  minute: "2-digit"
                                })}
                              </div>
                            </td>
                            <td className="max-w-[200px] px-4 py-3.5">
                              <div className="font-bold text-gray-900">
                                {ord.customerName || "Customer"}
                              </div>
                              <p className="truncate text-[11px] text-gray-600">
                                {(ord.deliveryAddress?.line1 || "") +
                                  (ord.deliveryAddress?.city ? ", " + ord.deliveryAddress.city : "")}
                              </p>
                              {ord.customerPhone && (
                                <a
                                  href={"tel:" + ord.customerPhone}
                                  className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-etukas-red hover:underline"
                                >
                                  <Phone size={11} /> {ord.customerPhone}
                                </a>
                              )}
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="font-bold text-gray-900">
                                {ord.storeName || "Etukas Store"}
                              </div>
                              <span className="rounded bg-gray-100 px-1 py-0.5 font-mono text-[10px] font-bold text-gray-700">
                                {ord.sellerId || "Unassigned"}
                              </span>
                            </td>
                            <td className="max-w-[175px] px-4 py-3.5">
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
                            </td>
                            <td className="whitespace-nowrap px-4 py-3.5 font-black">
                              ₹{((ord.totalMinor || 0) / 100).toLocaleString("en-IN")}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3.5">
                              <span
                                className={
                                  "inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold " +
                                  getDeliveryStatusBadgeClass(ord.status)
                                }
                              >
                                {formatDeliveryStatusLabel(ord.status)}
                              </span>
                              {ord.review && (
                                <div className="mt-1 flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                                  ★ {ord.review.rating}/5 Review
                                </div>
                              )}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3.5 text-xs text-gray-600">
                              {ord.vehicleNumber && (
                                <div className="font-mono font-bold text-gray-900">
                                  {ord.vehicleNumber}
                                </div>
                              )}
                              {ord.driverName && (
                                <div>
                                  Driver: <strong>{ord.driverName}</strong>
                                </div>
                              )}
                              {ord.driverPhone && (
                                <a
                                  href={"tel:" + ord.driverPhone}
                                  className="inline-flex items-center gap-1 font-mono text-blue-600 hover:underline"
                                >
                                  <Phone size={10} /> {ord.driverPhone}
                                </a>
                              )}
                              {!ord.vehicleNumber && !ord.driverName && (
                                <span className="italic text-gray-400">Unassigned</span>
                              )}
                            </td>
                            <td className="px-4 py-3.5 text-right">
                              <button
                                type="button"
                                onClick={() => openOrderTrackingModal(ord)}
                                className="inline-flex items-center gap-1 rounded-lg bg-gray-900 px-2.5 py-1.5 text-xs font-bold text-white transition hover:bg-etukas-red"
                              >
                                <Truck size={12} />
                                <span>Live Tracking</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          ) : null}

          {/* ================= 4. HOMEPAGE BANNERS & ADBANNERS ================= */}
          {activeSection === "banners" ? (
            <section
              id="banners"
              className="scroll-mt-32 rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6"
            >
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-etukas-red">
                Content
              </p>
              <h2 className="mt-1 text-xl font-extrabold sm:text-2xl">
                Homepage banners and AdBanners
              </h2>

              <div className="mt-4 rounded-lg border border-gray-200 p-4 sm:p-5">
                <div>
                  <h3 className="text-lg font-bold">AdBanners</h3>
                  <p className="mt-1 text-sm text-gray-600">
                    Choose one of the three homepage sections and one of its three banner slots.
                    Replacing a slot keeps its previous image in history.
                  </p>
                </div>
                <div className="mt-3 rounded-md border border-blue-100 bg-blue-50 p-3 text-sm text-blue-950">
                  <strong>Image requirements:</strong> JPEG, PNG, or WebP; maximum 500 KB;
                  recommended dimensions 1600 × 900 px.
                </div>

                <form
                  className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
                  onSubmit={(event) => {
                    event.preventDefault();
                    saveAdBanner.mutate();
                  }}
                >
                  <label className="text-sm font-semibold">
                    Homepage section
                    <select
                      value={adBannerSection}
                      onChange={(event) => setAdBannerSection(Number(event.target.value))}
                      className="mt-1 w-full rounded border border-gray-300 px-3 py-2 font-normal"
                    >
                      <option value={1}>Section 1 · First banner</option>
                      <option value={2}>Section 2 · Second banner</option>
                      <option value={3}>Section 3 · Third banner</option>
                    </select>
                  </label>
                  <label className="text-sm font-semibold">
                    Banner slot
                    <select
                      value={adBannerNumber}
                      onChange={(event) => setAdBannerNumber(Number(event.target.value))}
                      className="mt-1 w-full rounded border border-gray-300 px-3 py-2 font-normal"
                    >
                      <option value={1}>Banner 1</option>
                      <option value={2}>Banner 2</option>
                      <option value={3}>Banner 3</option>
                    </select>
                  </label>
                  <label className="text-sm font-semibold sm:col-span-2">
                    Banner image
                    <input
                      ref={adBannerInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(event) => {
                        const file = event.currentTarget.files?.[0] ?? null;
                        if (file && file.size > 500 * 1024) {
                          setAdBannerFile(null);
                          setAdBannerFileError(
                            "This image is larger than 500 KB. Choose a smaller image."
                          );
                          event.currentTarget.value = "";
                          return;
                        }
                        if (file && !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
                          setAdBannerFile(null);
                          setAdBannerFileError("Choose a JPEG, PNG, or WebP image.");
                          event.currentTarget.value = "";
                          return;
                        }
                        setAdBannerFile(file);
                        setAdBannerFileError(null);
                      }}
                      className="mt-1 block w-full rounded border border-gray-300 px-3 py-2 font-normal"
                    />
                  </label>
                  {adBannerPreview ? (
                    <img
                      src={adBannerPreview}
                      alt="Selected ad banner preview"
                      className="aspect-[16/9] w-full max-w-md rounded border border-gray-200 bg-gray-50 object-cover object-center sm:col-span-2 lg:col-span-4"
                    />
                  ) : null}
                  {adBannerFileError || saveAdBanner.error ? (
                    <p role="alert" className="text-sm text-red-700 sm:col-span-2 lg:col-span-4">
                      {adBannerFileError ?? saveAdBanner.error?.message}
                    </p>
                  ) : null}
                  <button
                    type="submit"
                    disabled={!adBannerFile || saveAdBanner.isPending}
                    className="inline-flex w-fit items-center gap-2 rounded-md bg-etukas-red px-4 py-2 text-sm font-bold text-white disabled:opacity-50 sm:col-span-2 lg:col-span-4"
                  >
                    <ImagePlus size={16} />{" "}
                    {saveAdBanner.isPending ? "Uploading..." : "Upload AdBanner"}
                  </button>
                </form>

                {/* AdBanner Filters */}
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-4">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
                    {(
                      [
                        ["ALL", "All Sections"],
                        [1, "Section 1"],
                        [2, "Section 2"],
                        [3, "Section 3"]
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={String(key)}
                        type="button"
                        onClick={() => setAdSectionFilter(key)}
                        className={`rounded-lg px-3 py-1.5 transition ${
                          adSectionFilter === key
                            ? "bg-etukas-red text-white"
                            : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-gray-700">
                    <input
                      type="checkbox"
                      checked={adCurrentOnly}
                      onChange={(e) => setAdCurrentOnly(e.target.checked)}
                      className="rounded border-gray-300"
                    />
                    <span>Show current live only</span>
                  </label>
                </div>

                {adBanners.error || deleteAdBanner.error ? (
                  <p role="alert" className="mt-3 text-sm text-red-700">
                    {adBanners.error?.message ?? deleteAdBanner.error?.message}
                  </p>
                ) : null}
                {adBanners.isLoading ? (
                  <p className="mt-4 text-sm text-gray-500">Loading uploaded ad banners...</p>
                ) : null}

                <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredAdBanners.map((image) => (
                    <article key={image.id} className="overflow-hidden rounded-lg border border-gray-200">
                      <img
                        src={image.imageUrl}
                        alt={`Section ${image.section}, banner ${image.bannerNumber}`}
                        className="aspect-[16/9] w-full bg-gray-50 object-cover object-center"
                      />
                      <div className="flex items-center justify-between gap-2 p-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-bold">
                              Section {image.section} · Banner {image.bannerNumber}
                            </p>
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                                image.isCurrent
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-gray-100 text-gray-600"
                              }`}
                            >
                              {image.isCurrent ? "Live" : "History"}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-gray-500">
                            {(image.sizeBytes / 1024).toFixed(0)} KB ·{" "}
                            {new Date(image.createdAt).toLocaleDateString()}
                          </p>
                        </div>

                        {confirmDeleteAdId === image.id ? (
                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              disabled={deleteAdBanner.isPending}
                              onClick={() => deleteAdBanner.mutate(image.id)}
                              className="rounded bg-red-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50"
                            >
                              {deleteAdBanner.isPending ? "Deleting..." : "Confirm"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteAdId(null)}
                              className="rounded border border-gray-300 px-2 py-1.5 text-xs font-semibold text-gray-600 hover:bg-gray-50"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={deleteAdBanner.isPending}
                            onClick={() => setConfirmDeleteAdId(image.id)}
                            className="inline-flex shrink-0 items-center gap-1 rounded border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                          >
                            <Trash2 size={13} /> Delete
                          </button>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
                {!adBanners.isLoading && filteredAdBanners.length === 0 ? (
                  <p className="mt-4 text-sm text-gray-500">
                    No ad banner images match the selected filter.
                  </p>
                ) : null}
              </div>

              <h3 className="mt-6 text-lg font-bold">Homepage promotions</h3>
              <p className="mt-1 text-sm text-gray-600">
                Upload JPEG, PNG, or WebP images up to 5 MB. Active banners appear on the homepage.
              </p>
              <form
                className="mt-4 grid gap-3 rounded-lg border border-gray-200 bg-gray-50 p-4 md:grid-cols-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  saveBanner.mutate();
                }}
              >
                <label className="text-sm font-semibold">
                  Eyebrow
                  <input
                    value={draft.eyebrow}
                    onChange={(event) => updateDraft({ eyebrow: event.target.value })}
                    maxLength={100}
                    className="mt-1 w-full rounded border border-gray-300 px-3 py-2 font-normal"
                  />
                </label>
                <label className="text-sm font-semibold">
                  Headline
                  <input
                    required
                    value={draft.title}
                    onChange={(event) => updateDraft({ title: event.target.value })}
                    maxLength={160}
                    className="mt-1 w-full rounded border border-gray-300 px-3 py-2 font-normal"
                  />
                </label>
                <label className="text-sm font-semibold md:col-span-2">
                  Description
                  <textarea
                    value={draft.description}
                    onChange={(event) => updateDraft({ description: event.target.value })}
                    maxLength={300}
                    rows={2}
                    className="mt-1 w-full rounded border border-gray-300 px-3 py-2 font-normal"
                  />
                </label>
                <label className="text-sm font-semibold md:col-span-2">
                  Banner image
                  <input
                    ref={promoBannerInputRef}
                    required={!draft.imageUrl && !imageFile}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(event) => {
                      const file = event.currentTarget.files?.[0] ?? null;
                      if (file && file.size > 5 * 1024 * 1024) {
                        setImageFile(null);
                        setPromoBannerFileError("Choose an image smaller than 5 MB.");
                        event.currentTarget.value = "";
                        return;
                      }
                      if (file && !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
                        setImageFile(null);
                        setPromoBannerFileError("Choose a JPEG, PNG, or WebP image.");
                        event.currentTarget.value = "";
                        return;
                      }
                      setImageFile(file);
                      setPromoBannerFileError(null);
                    }}
                    className="mt-1 block w-full rounded border border-gray-300 px-3 py-2 font-normal"
                  />
                  {promoBannerFileError ? (
                    <span role="alert" className="mt-1 block text-xs font-medium text-red-700">
                      {promoBannerFileError}
                    </span>
                  ) : null}
                  {draft.imageUrl && !imageFile ? (
                    <span className="mt-1 block text-xs text-gray-500">
                      Current image retained unless you choose a new file.
                    </span>
                  ) : null}
                </label>
                {(promoBannerPreview || draft.imageUrl) ? (
                  <img
                    src={promoBannerPreview || draft.imageUrl}
                    alt="Homepage promotion preview"
                    className="h-36 w-full max-w-md rounded border border-gray-200 bg-white object-cover md:col-span-2"
                  />
                ) : null}
                <label className="text-sm font-semibold">
                  Link path (optional)
                  <input
                    value={draft.linkUrl ?? ""}
                    onChange={(event) => updateDraft({ linkUrl: event.target.value || null })}
                    placeholder="/products"
                    className="mt-1 w-full rounded border border-gray-300 px-3 py-2 font-normal"
                  />
                </label>
                <label className="text-sm font-semibold">
                  Display order
                  <input
                    type="number"
                    min="0"
                    max="10000"
                    value={draft.sortOrder}
                    onChange={(event) => updateDraft({ sortOrder: Number(event.target.value) || 0 })}
                    className="mt-1 w-full rounded border border-gray-300 px-3 py-2 font-normal"
                  />
                </label>
                <label className="flex items-center gap-2 text-sm font-semibold">
                  <input
                    type="checkbox"
                    checked={draft.isActive}
                    onChange={(event) => updateDraft({ isActive: event.target.checked })}
                  />
                  Active
                </label>
                <div className="flex flex-wrap gap-2 md:col-span-2">
                  <button
                    disabled={saveBanner.isPending}
                    className="inline-flex items-center gap-2 rounded-md bg-etukas-red px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
                  >
                    <ImagePlus size={16} />{" "}
                    {saveBanner.isPending ? "Saving..." : editingId ? "Save banner" : "Add banner"}
                  </button>
                  {editingId ? (
                    <button
                      type="button"
                      onClick={() => {
                        setDraft(emptyBanner);
                        setEditingId(null);
                        setImageFile(null);
                        setPromoBannerFileError(null);
                        if (promoBannerInputRef.current) promoBannerInputRef.current.value = "";
                      }}
                      className="rounded-md border border-gray-300 px-4 py-2 text-sm font-semibold"
                    >
                      Cancel edit
                    </button>
                  ) : null}
                </div>
              </form>
              {banners.error ? (
                <p role="alert" className="mt-3 text-sm text-red-700">
                  {banners.error.message}
                </p>
              ) : null}
              <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {banners.data?.map((banner) => (
                  <article key={banner.id} className="overflow-hidden rounded-lg border border-gray-200">
                    <img
                      src={banner.imageUrl}
                      alt={banner.title}
                      className="h-36 w-full object-cover"
                    />
                    <div className="p-4">
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="font-bold">{banner.title}</h3>
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                            banner.isActive
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-gray-100 text-gray-600"
                          }`}
                        >
                          {banner.isActive ? "Active" : "Hidden"}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-gray-600">{banner.eyebrow}</p>
                      <p className="mt-1 text-xs text-gray-500">Order {banner.sortOrder}</p>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => startEditing(banner)}
                          className="rounded border border-gray-300 px-3 py-1.5 text-xs font-semibold hover:bg-gray-50"
                        >
                          Edit
                        </button>
                        {confirmDeleteBannerId === banner.id ? (
                          <>
                            <button
                              type="button"
                              disabled={deleteBanner.isPending}
                              onClick={() => deleteBanner.mutate(banner.id)}
                              className="rounded bg-red-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50"
                            >
                              {deleteBanner.isPending ? "Deleting..." : "Confirm delete"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteBannerId(null)}
                              className="rounded border border-gray-300 px-2.5 py-1.5 text-xs font-semibold text-gray-600 hover:bg-gray-50"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            disabled={deleteBanner.isPending}
                            onClick={() => setConfirmDeleteBannerId(banner.id)}
                            className="inline-flex items-center gap-1 rounded border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                          >
                            <Trash2 size={13} /> Delete banner
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ) : null}

          {/* ================= 5. ENQUIRIES & LIVE CHAT ================= */}
          {activeSection === "enquiries" ? (
            <section
              id="enquiries"
              className="scroll-mt-32 rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-100 pb-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-etukas-red">
                    Inquiries &amp; Communication
                  </p>
                  <h2 className="mt-1 text-xl font-extrabold sm:text-2xl">
                    Enquiries &amp; Live Support
                  </h2>
                  <p className="mt-1 text-sm text-gray-600">
                    Resolve customer &amp; partner doubts in real-time or review submitted seller leads.
                  </p>
                </div>

                {/* Sub-tabs: Live Support Chats vs Seller Enquiries */}
                <div className="flex gap-2 rounded-xl bg-gray-100 p-1">
                  <button
                    type="button"
                    id="admin-enquiries-chat-tab"
                    onClick={() => setEnquiryTab("chat")}
                    className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition ${
                      enquiryTab === "chat"
                        ? "bg-white text-etukas-red shadow-sm"
                        : "text-gray-600 hover:text-gray-900"
                    }`}
                  >
                    <Headphones size={15} />
                    <span>Live Support Chats</span>
                    {openChatCount > 0 && (
                      <span className="rounded-full bg-rose-100 px-1.5 py-0.5 text-[10px] font-extrabold text-rose-700">
                        {openChatCount}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    id="admin-enquiries-leads-tab"
                    onClick={() => setEnquiryTab("leads")}
                    className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition ${
                      enquiryTab === "leads"
                        ? "bg-white text-etukas-red shadow-sm"
                        : "text-gray-600 hover:text-gray-900"
                    }`}
                  >
                    <MessageSquareText size={15} />
                    <span>Seller Enquiries</span>
                    {enquiryList.length > 0 && (
                      <span className="rounded-full bg-gray-200 px-1.5 py-0.5 text-[10px] font-extrabold text-gray-700">
                        {enquiryList.length}
                      </span>
                    )}
                  </button>
                </div>
              </div>

              {enquiryTab === "chat" ? (
                <div className="mt-4">
                  <AdminLiveChat initialSessionId={chatInitialSessionId} />
                </div>
              ) : (
                <div className="mt-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="relative w-full sm:max-w-sm">
                      <Search
                        size={15}
                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                      />
                      <input
                        type="text"
                        value={enquirySearch}
                        onChange={(e) => setEnquirySearch(e.target.value)}
                        placeholder="Search business, contact, mobile, city..."
                        className="w-full rounded-lg border border-gray-300 py-2 pl-9 pr-8 text-xs outline-none focus:border-etukas-red"
                      />
                      {enquirySearch ? (
                        <button
                          type="button"
                          onClick={() => setEnquirySearch("")}
                          aria-label="Clear enquiry search"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
                        >
                          <X size={13} />
                        </button>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      onClick={() => void enquiries.refetch()}
                      disabled={enquiries.isFetching}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-bold text-gray-700 hover:border-etukas-red hover:text-etukas-red"
                    >
                      <RefreshCw
                        size={13}
                        className={enquiries.isFetching ? "animate-spin text-etukas-red" : ""}
                      />
                      <span>Refresh Leads</span>
                    </button>
                  </div>

                  <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
                    <div className="space-y-2">
                      {enquiries.isLoading ? (
                        <p className="text-sm text-gray-500">Loading enquiries...</p>
                      ) : null}
                      {enquiries.error ? (
                        <p role="alert" className="text-sm text-red-700">
                          {enquiries.error.message}
                        </p>
                      ) : null}
                      {filteredEnquiries.map((enquiry) => (
                        <button
                          key={enquiry.id}
                          type="button"
                          onClick={() => setSelectedEnquiryId(enquiry.id)}
                          className={`block w-full rounded-xl border p-3.5 text-left transition ${
                            selectedEnquiryId === enquiry.id
                              ? "border-etukas-red bg-etukas-pink/50"
                              : "border-gray-200 bg-white hover:border-gray-300"
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold text-gray-900">{enquiry.businessName}</span>
                            <span className="rounded bg-gray-100 px-2 py-0.5 text-[11px] font-bold text-gray-700">
                              {enquiry.status}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-gray-600">
                            {enquiry.contactPerson} · {enquiry.city}, {enquiry.state}
                          </p>
                        </button>
                      ))}
                      {!enquiries.isLoading && filteredEnquiries.length === 0 ? (
                        <p className="text-sm text-gray-500">No seller enquiries match this filter.</p>
                      ) : null}
                    </div>

                    <aside className="h-fit rounded-xl border border-gray-200 bg-gray-50 p-4">
                      <h3 className="font-bold text-gray-900">Enquiry detail</h3>
                      {selectedEnquiry.isLoading ? (
                        <p className="mt-3 text-xs text-gray-500">Loading enquiry details...</p>
                      ) : selectedEnquiry.isError ? (
                        <p role="alert" className="mt-3 text-xs text-red-700">
                          Could not load enquiry details.
                        </p>
                      ) : selectedEnquiry.data ? (
                        <EnquiryDetails enquiry={selectedEnquiry.data} />
                      ) : (
                        <p className="mt-2 text-xs leading-relaxed text-gray-500">
                          Select an enquiry from the list to inspect submitted contact and store location details.
                        </p>
                      )}
                    </aside>
                  </div>
                </div>
              )}
            </section>
          ) : null}
        </div>
      </div>

      {/* ================= REJECT PARTNER MODAL ================= */}
      {rejectTargetSeller ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reject-partner-title"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setRejectTargetSeller(null);
              setRejectReasonInput("");
            }
          }}
        >
          <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h3 id="reject-partner-title" className="text-base font-extrabold text-gray-900">
                Reject Partner Application
              </h3>
              <button
                type="button"
                onClick={() => {
                  setRejectTargetSeller(null);
                  setRejectReasonInput("");
                }}
                aria-label="Close modal"
                className="rounded-lg p-1 text-gray-400 hover:bg-gray-100"
              >
                <X size={18} />
              </button>
            </div>
            <p className="mt-3 text-xs text-gray-600">
              Partner:{" "}
              <strong className="text-gray-900">
                {rejectTargetSeller.businessName || rejectTargetSeller.contactPerson}
              </strong>
            </p>
            <label className="mt-3 block text-xs font-bold text-gray-700">
              Rejection reason (optional)
              <textarea
                rows={3}
                value={rejectReasonInput}
                onChange={(e) => setRejectReasonInput(e.target.value)}
                placeholder="e.g. Invalid GSTIN or incomplete store address"
                className="mt-1.5 w-full rounded-lg border border-gray-300 px-3 py-2 text-xs font-normal outline-none focus:border-etukas-red"
              />
            </label>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setRejectTargetSeller(null);
                  setRejectReasonInput("");
                }}
                className="rounded-lg border border-gray-200 px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={sellerStatus.isPending}
                onClick={() =>
                  sellerStatus.mutate({
                    seller: rejectTargetSeller,
                    status: "REJECTED",
                    rejectionReason: rejectReasonInput.trim() || undefined
                  })
                }
                className="rounded-lg bg-red-700 px-4 py-2 text-xs font-bold text-white hover:bg-red-800 disabled:opacity-50"
              >
                {sellerStatus.isPending ? "Saving..." : "Confirm Rejection"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* ================= ADMIN LIVE TRACKING MODAL ================= */}
      {selectedAdminOrder && liveAdminOrder ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-tracking-modal-title"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setSelectedAdminOrder(null);
              setTrackingFormError(null);
            }
          }}
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-gray-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div>
                <h3
                  id="admin-tracking-modal-title"
                  className="flex items-center gap-2 text-lg font-bold"
                >
                  <Truck className="text-etukas-red" size={20} /> Admin Live Tracking
                </h3>
                <p className="mt-0.5 font-mono text-xs text-gray-500">
                  Order #{liveAdminOrder.orderNumber || liveAdminOrder.id} · Partner:{" "}
                  {liveAdminOrder.sellerId || "Unassigned"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedAdminOrder(null);
                  setTrackingFormError(null);
                }}
                aria-label="Close live tracking modal"
                className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-4">
              <DeliveryStepsTracker
                order={liveAdminOrder}
                onRefresh={handleRefreshAdminOrder}
                isRefreshing={isRefreshingTracking || adminOrderDetailQuery.isFetching}
              />
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              <div className="rounded-xl border border-gray-200 bg-gray-50 p-3">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-gray-700">
                  Customer Details
                </span>
                <p className="mt-1 font-bold text-gray-900">{liveAdminOrder.customerName}</p>
                <p className="text-gray-600">
                  {liveAdminOrder.deliveryAddress?.line1}
                  {liveAdminOrder.deliveryAddress?.city
                    ? ", " + liveAdminOrder.deliveryAddress.city
                    : ""}
                </p>
                {liveAdminOrder.customerPhone && (
                  <a
                    href={"tel:" + liveAdminOrder.customerPhone}
                    className="mt-1 inline-flex items-center gap-1 font-mono font-bold text-etukas-red hover:underline"
                  >
                    <Phone size={11} /> {liveAdminOrder.customerPhone}
                  </a>
                )}
              </div>
              <div className="rounded-xl border border-gray-200 bg-gray-50 p-3">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-gray-700">
                  Store &amp; Partner
                </span>
                <p className="mt-1 font-bold text-gray-900">
                  {liveAdminOrder.storeName || "Etukas Partner Store"}
                </p>
                <p className="font-mono text-gray-600">
                  Partner ID: <strong>{liveAdminOrder.sellerId || "Unassigned"}</strong>
                </p>
                {liveAdminOrder.sellerPhone && (
                  <a
                    href={"tel:" + liveAdminOrder.sellerPhone}
                    className="mt-1 inline-flex items-center gap-1 font-mono font-bold text-gray-700 hover:underline"
                  >
                    <Phone size={11} /> {liveAdminOrder.sellerPhone}
                  </a>
                )}
              </div>
            </div>

            {/* Full Ordered Items Breakdown */}
            <div className="mt-4 rounded-xl border border-gray-200 bg-white p-3.5 text-xs">
              <div className="flex items-center justify-between border-b border-gray-100 pb-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-gray-600">
                  Ordered Items ({(liveAdminOrder.items || []).length})
                </span>
                <span className="font-black text-gray-900">
                  Total: ₹{((liveAdminOrder.totalMinor || 0) / 100).toLocaleString("en-IN")}
                </span>
              </div>
              <ul className="mt-2 space-y-1.5">
                {(liveAdminOrder.items || []).map((item, idx) => (
                  <li key={item.id || idx} className="flex items-center justify-between gap-2">
                    <span className="truncate text-gray-700">
                      <strong className="text-gray-900">
                        {item.quantity} {item.unit}s
                      </strong>{" "}
                      · {item.productName}
                    </span>
                    <span className="shrink-0 font-mono font-semibold text-gray-700">
                      ₹{((item.totalMinor || 0) / 100).toLocaleString("en-IN")}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-4 rounded-xl border border-orange-200 bg-orange-50/50 p-4">
              <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-orange-900">
                Override Delivery Stage (Admin Intervention):
              </h4>
              <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
                {[
                  { id: "CONFIRMED", label: "Confirmed" },
                  { id: "LOADING_VEHICLE", label: "Loading Vehicle" },
                  { id: "ASSIGNED_DRIVER", label: "Assigned Delivery" },
                  { id: "DELIVERED", label: "Delivered" },
                  { id: "REJECTED", label: "Rejected" },
                  { id: "CANCELLED", label: "Cancelled" }
                ].map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      setAdminNewStatus(st.id);
                      setTrackingFormError(null);
                    }}
                    className={
                      "rounded-lg border p-2 text-center transition " +
                      (adminNewStatus === st.id
                        ? "border-etukas-red bg-etukas-red font-bold text-white"
                        : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50")
                    }
                  >
                    {st.label}
                  </button>
                ))}
              </div>

              <div className="mt-3 space-y-2 text-xs">
                {(adminNewStatus === "LOADING_VEHICLE" || adminNewStatus === "ASSIGNED_DRIVER") && (
                  <div>
                    <label className="mb-0.5 block font-semibold text-gray-700">
                      Vehicle Number: <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. AP 05 TX 4589"
                      value={adminVehicleNo}
                      onChange={(e) => setAdminVehicleNo(e.target.value)}
                      className="w-full rounded-lg border border-gray-300 px-3 py-1.5 font-mono uppercase focus:border-etukas-red focus:outline-none"
                    />
                  </div>
                )}
                {adminNewStatus === "ASSIGNED_DRIVER" && (
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div>
                      <label className="mb-0.5 block font-semibold text-gray-700">
                        Driver Name: <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        placeholder="Driver Name"
                        value={adminDriverName}
                        onChange={(e) => setAdminDriverName(e.target.value)}
                        className="w-full rounded-lg border border-gray-300 px-3 py-1.5 focus:border-etukas-red focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-0.5 block font-semibold text-gray-700">
                        Driver Phone: <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="tel"
                        placeholder="10-digit phone"
                        value={adminDriverPhone}
                        onChange={(e) => setAdminDriverPhone(e.target.value)}
                        className="w-full rounded-lg border border-gray-300 px-3 py-1.5 font-mono focus:border-etukas-red focus:outline-none"
                      />
                    </div>
                  </div>
                )}
                {adminNewStatus === "REJECTED" && (
                  <div>
                    <label className="mb-0.5 block font-semibold text-gray-700">
                      Rejection Reason: <span className="text-red-500">*</span>
                    </label>
                    <textarea
                      rows={2}
                      placeholder="Reason"
                      value={adminRejectionReason}
                      onChange={(e) => setAdminRejectionReason(e.target.value)}
                      className="w-full rounded-lg border border-gray-300 px-3 py-1.5 focus:border-etukas-red focus:outline-none"
                    />
                  </div>
                )}
                <div>
                  <label className="mb-0.5 block font-semibold text-gray-700">
                    Status Note / Customer Update (Visible to customer in live tracking):
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Loading completed, truck departing facility shortly"
                    value={adminNote}
                    onChange={(e) => setAdminNote(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 px-3 py-1.5 focus:border-etukas-red focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {trackingFormError ? (
              <div
                role="alert"
                className="mt-3 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
              >
                <AlertCircle size={14} className="shrink-0" />
                <span>{trackingFormError}</span>
              </div>
            ) : null}

            <div className="mt-4 flex items-center justify-end gap-2 border-t border-gray-100 pt-4">
              <button
                type="button"
                onClick={() => {
                  setSelectedAdminOrder(null);
                  setTrackingFormError(null);
                }}
                className="rounded-lg border border-gray-200 px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100"
              >
                Close
              </button>
              <button
                type="button"
                disabled={updateAdminOrderTracking.isPending}
                onClick={() => {
                  const validationError = validateOrderTrackingForm({
                    status: adminNewStatus,
                    vehicleNumber: adminVehicleNo,
                    driverName: adminDriverName,
                    driverPhone: adminDriverPhone,
                    rejectionReason: adminRejectionReason
                  });
                  if (validationError) {
                    setTrackingFormError(validationError);
                    return;
                  }
                  setTrackingFormError(null);
                  updateAdminOrderTracking.mutate({
                    id: liveAdminOrder.id,
                    data: {
                      status: adminNewStatus,
                      vehicleNumber:
                        adminNewStatus === "LOADING_VEHICLE" || adminNewStatus === "ASSIGNED_DRIVER"
                          ? adminVehicleNo.trim()
                          : adminVehicleNo.trim() || undefined,
                      driverName:
                        adminNewStatus === "ASSIGNED_DRIVER"
                          ? adminDriverName.trim()
                          : adminDriverName.trim() || undefined,
                      driverPhone:
                        adminNewStatus === "ASSIGNED_DRIVER"
                          ? adminDriverPhone.trim()
                          : adminDriverPhone.trim() || undefined,
                      rejectionReason:
                        adminNewStatus === "REJECTED" ? adminRejectionReason.trim() : undefined,
                      note: adminNote.trim() || undefined
                    }
                  });
                }}
                className="rounded-lg bg-etukas-red px-5 py-2 text-xs font-bold text-white shadow-md hover:bg-red-700 disabled:opacity-50"
              >
                {updateAdminOrderTracking.isPending ? "Saving..." : "Save & Update Live Tracking"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}

function EnquiryDetails({ enquiry }: { enquiry: SellerEnquiry }) {
  const latitude =
    enquiry.latitude === null || enquiry.latitude === undefined
      ? null
      : String(enquiry.latitude);
  const longitude =
    enquiry.longitude === null || enquiry.longitude === undefined
      ? null
      : String(enquiry.longitude);
  return (
    <div className="mt-3 space-y-2 text-xs sm:text-sm">
      <p>
        <strong>Business:</strong> {enquiry.businessName}
      </p>
      <p>
        <strong>Contact:</strong> {enquiry.contactPerson}
      </p>
      <p>
        <strong>Email:</strong>{" "}
        <a href={`mailto:${enquiry.email}`} className="text-etukas-red hover:underline">
          {enquiry.email}
        </a>
      </p>
      <p>
        <strong>Mobile:</strong>{" "}
        <a href={`tel:${enquiry.mobile}`} className="font-mono text-etukas-red hover:underline">
          {enquiry.mobile}
        </a>
      </p>
      <p>
        <strong>Address:</strong> {enquiry.addressLine1}, {enquiry.city}, {enquiry.state}{" "}
        {enquiry.postalCode}
      </p>
      <p className="text-xs text-gray-500">
        Submitted: {new Date(enquiry.createdAt).toLocaleString("en-IN")}
      </p>
      {latitude && longitude ? (
        <a
          className="inline-flex items-center gap-1 font-semibold text-etukas-red hover:underline"
          href={mapUrl(latitude, longitude)}
          target="_blank"
          rel="noreferrer"
        >
          View on map <ExternalLink size={14} />
        </a>
      ) : (
        <p className="text-xs text-gray-500">Location coordinates not provided.</p>
      )}
    </div>
  );
}
