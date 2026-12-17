import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  Bell,
  CheckCheck,
  Handshake,
  MessageCircle,
  MessageSquareText,
  RefreshCw,
  ShieldAlert,
  UserPlus,
  X
} from "lucide-react";
import { marketplaceApi, type AdminNotification } from "../../services/api";

interface Props {
  onNavigate: (section: string, detailId?: string, subTab?: "chat" | "leads") => void;
}

export function AdminNotificationsDropdown({ onNavigate }: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();

  // Poll notifications every 15s (disabled in background)
  const {
    data: notifications = [],
    isError,
    refetch,
    isFetching
  } = useQuery<AdminNotification[]>({
    queryKey: ["admin", "notifications"],
    queryFn: ({ signal }) => marketplaceApi.adminNotifications(undefined, { signal }),
    refetchInterval: 15000,
    refetchIntervalInBackground: false
  });

  const unreadCount = notifications.filter((n) => !n.readAt).length;

  const markRead = useMutation({
    mutationFn: (ids?: string[]) => marketplaceApi.adminMarkNotificationsRead(ids),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin", "notifications"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "notifications", "count"] });
    }
  });

  // Close dropdown on outside click or Escape
  useEffect(() => {
    if (!isOpen) return;

    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const handleNotificationClick = (n: AdminNotification) => {
    if (!n.readAt) {
      markRead.mutate([n.id]);
    }
    setIsOpen(false);

    if (n.type === "CHAT_MESSAGE") {
      const sessionId = (n.metadata as { sessionId?: string })?.sessionId;
      onNavigate("enquiries", sessionId, "chat");
    } else if (n.type === "NEW_PARTNER") {
      onNavigate("partners");
    } else if (n.type === "NEW_CUSTOMER") {
      onNavigate("customers");
    } else if (n.type === "PARTNER_ENQUIRY") {
      const enquiryId = (n.metadata as { enquiryId?: string })?.enquiryId;
      onNavigate("enquiries", enquiryId, "leads");
    }
  };

  const getIcon = (type: AdminNotification["type"]) => {
    switch (type) {
      case "CHAT_MESSAGE":
        return <MessageCircle size={17} className="text-rose-600" />;
      case "NEW_PARTNER":
        return <Handshake size={17} className="text-emerald-600" />;
      case "NEW_CUSTOMER":
        return <UserPlus size={17} className="text-blue-600" />;
      case "PARTNER_ENQUIRY":
        return <MessageSquareText size={17} className="text-blue-600" />;
      default:
        return <ShieldAlert size={17} className="text-amber-600" />;
    }
  };

  const formatTime = (iso: string) => {
    const diff = (Date.now() - new Date(iso).getTime()) / 1000;
    if (diff < 60) return "Just now";
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    return new Date(iso).toLocaleDateString([], { month: "short", day: "numeric" });
  };

  return (
    <div className="relative" ref={containerRef}>
      {/* Bell Icon Button */}
      <button
        id="admin-notifications-btn"
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="Admin notifications"
        aria-expanded={isOpen}
        aria-haspopup="menu"
        className="focus-ring relative flex h-10 w-10 items-center justify-center rounded-xl border border-gray-200 bg-white text-gray-700 shadow-sm transition hover:border-etukas-red hover:bg-rose-50/50 hover:text-etukas-red"
        title="Admin Notifications"
      >
        <Bell size={19} aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-600 px-1 text-[11px] font-bold text-white shadow ring-2 ring-white">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown Popover */}
      {isOpen && (
        <div
          id="admin-notifications-dropdown"
          role="menu"
          aria-label="Notifications list"
          className="absolute right-0 z-50 mt-2 w-80 overflow-hidden rounded-2xl border border-gray-200 bg-white text-gray-900 shadow-2xl sm:w-96"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-gray-100 bg-gray-50/80 px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-gray-900">Notifications</span>
              {unreadCount > 0 && (
                <span className="rounded-full bg-rose-100 px-2 py-0.5 text-xs font-semibold text-rose-700">
                  {unreadCount} unread
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => markRead.mutate(undefined)}
                  disabled={markRead.isPending}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700 hover:underline disabled:opacity-60"
                >
                  <CheckCheck size={14} /> Mark all read
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close notifications"
                className="rounded-lg p-1 text-gray-400 hover:bg-gray-200 hover:text-gray-700"
              >
                <X size={15} />
              </button>
            </div>
          </div>

          {/* Notifications List */}
          <div className="max-h-[380px] divide-y divide-gray-100 overflow-y-auto">
            {isError ? (
              <div className="p-6 text-center text-gray-600">
                <AlertCircle size={24} className="mx-auto mb-2 text-rose-600" />
                <p className="text-xs font-semibold text-gray-800">
                  Could not load notifications
                </p>
                <button
                  type="button"
                  onClick={() => void refetch()}
                  disabled={isFetching}
                  className="mt-3 inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-bold text-gray-700 hover:border-etukas-red hover:text-etukas-red"
                >
                  <RefreshCw size={12} className={isFetching ? "animate-spin" : ""} />
                  <span>Retry</span>
                </button>
              </div>
            ) : notifications.length === 0 ? (
              <div className="p-8 text-center text-gray-500">
                <Bell size={32} className="mx-auto mb-2 text-gray-300" />
                <p className="text-sm font-semibold text-gray-700">No notifications yet</p>
                <p className="mt-1 text-xs text-gray-400">
                  Customer chats, partner enquiries, and new registrations will appear here.
                </p>
              </div>
            ) : (
              notifications.map((n) => {
                const isUnread = !n.readAt;
                return (
                  <button
                    key={n.id}
                    type="button"
                    role="menuitem"
                    onClick={() => handleNotificationClick(n)}
                    className={`flex w-full items-start gap-3 p-3.5 text-left transition hover:bg-gray-50 ${
                      isUnread ? "bg-rose-50/40" : "bg-white"
                    }`}
                  >
                    <div
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl shadow-xs ${
                        isUnread ? "bg-rose-100/70" : "bg-gray-100"
                      }`}
                    >
                      {getIcon(n.type)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`text-xs font-bold ${
                            isUnread ? "text-gray-900" : "text-gray-700"
                          }`}
                        >
                          {n.title}
                        </span>
                        <span className="whitespace-nowrap text-[10px] text-gray-400">
                          {formatTime(n.createdAt)}
                        </span>
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-gray-600">
                        {n.body}
                      </p>
                    </div>
                    {isUnread && (
                      <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-rose-600" />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
