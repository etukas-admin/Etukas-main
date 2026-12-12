import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Bell, X } from "lucide-react";
import { marketplaceApi } from "../../services/api";
import { queryKeys } from "../../lib/queryKeys";

interface PartnerNotificationsBellProps {
  enabled: boolean;
}

export function PartnerNotificationsBell({ enabled }: PartnerNotificationsBellProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("mousedown", handleOutsideClick);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const notificationsQuery = useQuery({
    queryKey: ["seller-notifications"],
    queryFn: ({ signal }) =>
      marketplaceApi.sellerNotifications({ signal }).catch(() => []),
    enabled,
    staleTime: 30_000,
    refetchInterval: false,
    refetchOnWindowFocus: true
  });

  const markReadMutation = useMutation({
    mutationFn: (ids?: string[]) =>
      marketplaceApi.sellerMarkNotificationsRead(ids),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["seller-notifications"] });
    }
  });

  if (!enabled) return null;

  const notifications = notificationsQuery.data || [];
  const unreadNotifications = notifications.filter((n) => !n.readAt);

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => {
          setIsOpen((prev) => !prev);
          void notificationsQuery.refetch();
        }}
        className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700 bg-slate-800/90 text-slate-200 transition hover:border-orange-400 hover:bg-slate-800 hover:text-orange-400 active:scale-95"
        title="Partner Notifications"
        aria-label="Partner Notifications"
        aria-expanded={isOpen}
      >
        <Bell size={18} />
        {unreadNotifications.length > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-etukas-red px-1 text-[10px] font-black text-white shadow">
            {unreadNotifications.length > 9 ? "9+" : unreadNotifications.length}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="fixed inset-x-3 top-[calc(var(--header-height,60px)+0.4rem)] z-50 overflow-hidden rounded-2xl border border-gray-200 bg-white text-gray-900 shadow-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96">
          <div className="flex items-center justify-between border-b border-gray-100 bg-gray-50 px-4 py-3">
            <div>
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-gray-900">
                Partner Notifications
              </h4>
              <p className="text-[11px] text-gray-500">
                {unreadNotifications.length} unread
              </p>
            </div>
            <div className="flex items-center gap-2">
              {unreadNotifications.length > 0 && (
                <button
                  type="button"
                  onClick={() => markReadMutation.mutate(undefined)}
                  className="text-[11px] font-bold text-orange-600 hover:underline"
                >
                  Mark all read
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-lg p-1 text-gray-400 hover:bg-gray-200 hover:text-gray-700"
                aria-label="Close notifications"
              >
                <X size={14} />
              </button>
            </div>
          </div>

          <div className="max-h-80 divide-y divide-gray-100 overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="p-6 text-center text-xs text-gray-500">
                No notifications yet. Customer order cancellations and updates will appear here.
              </div>
            ) : (
              notifications.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    if (!n.readAt) markReadMutation.mutate([n.id]);
                    setIsOpen(false);
                    void queryClient.invalidateQueries({
                      queryKey: queryKeys.orders.seller()
                    });
                    navigate("/partner-dashboard?tab=orders");
                  }}
                  className={`w-full px-4 py-3 text-left transition hover:bg-orange-50/60 ${
                    !n.readAt ? "bg-red-50/50" : "bg-white"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-extrabold text-gray-900">
                      {n.title}
                    </span>
                    {!n.readAt && (
                      <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-etukas-red" />
                    )}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-gray-600">
                    {n.body}
                  </p>
                  <p className="mt-1 text-[10px] text-gray-400">
                    {new Date(n.createdAt).toLocaleString("en-IN", {
                      day: "numeric",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit"
                    })}
                  </p>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
