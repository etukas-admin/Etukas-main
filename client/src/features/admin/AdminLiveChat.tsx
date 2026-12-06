import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowLeft,
  Headphones,
  Loader2,
  Lock,
  Mail,
  MessageCircle,
  Phone,
  Search,
  Send,
  Store,
  Wrench,
  X
} from "lucide-react";
import { marketplaceApi, type ChatMessage, type ChatSession } from "../../services/api";
import { formatChatTimestamp } from "./adminUtils";

interface Props {
  initialSessionId?: string | null;
}

function isPartnerChatSession(session: ChatSession): boolean {
  if (session.partnerInfo) return true;
  return Boolean(
    session.user?.roles?.some((r) => r === "SELLER" || r === "MANUFACTURER" || r === "PARTNER")
  );
}

function getPartnerBusinessLabel(session: ChatSession): string | null {
  return session.partnerInfo?.storeName || session.partnerInfo?.serviceName || null;
}

export function AdminLiveChat({ initialSessionId }: Props) {
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(initialSessionId || null);
  const [filterStatus, setFilterStatus] = useState<"ALL" | "OPEN" | "CLOSED">("ALL");
  const [filterAudience, setFilterAudience] = useState<"ALL" | "PARTNERS" | "BUYERS">("ALL");
  const [search, setSearch] = useState("");
  const [replyText, setReplyText] = useState("");
  const [sendError, setSendError] = useState<string | null>(null);
  const [closeError, setCloseError] = useState<string | null>(null);
  const [confirmingCloseId, setConfirmingCloseId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const prevSessionIdRef = useRef<string | null>(null);
  const prevMessageCountRef = useRef<number>(0);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (initialSessionId) {
      setSelectedSessionId(initialSessionId);
      setConfirmingCloseId(null);
      setCloseError(null);
      setSendError(null);
    }
  }, [initialSessionId]);

  // Fetch all chat sessions (polling every 8s, disabled in background)
  const {
    data: sessions = [],
    isLoading: loadingSessions,
    isError: sessionsError
  } = useQuery<ChatSession[]>({
    queryKey: ["admin", "chat", "sessions"],
    queryFn: ({ signal }) => marketplaceApi.adminChatSessions({ signal }),
    refetchInterval: 8000,
    refetchIntervalInBackground: false
  });

  // Auto-select first session on desktop if none selected
  useEffect(() => {
    if (!selectedSessionId && sessions.length > 0 && typeof window !== "undefined" && window.innerWidth >= 1024) {
      setSelectedSessionId(sessions[0].id);
    }
  }, [sessions, selectedSessionId]);

  // Messages in selected session (polling every 5s, disabled in background)
  const {
    data: messages = [],
    isLoading: loadingMessages,
    isError: messagesError
  } = useQuery<ChatMessage[]>({
    queryKey: ["admin", "chat", "messages", selectedSessionId],
    queryFn: ({ signal }) => marketplaceApi.adminChatMessages(selectedSessionId!, { signal }),
    enabled: Boolean(selectedSessionId),
    refetchInterval: 5000,
    refetchIntervalInBackground: false
  });

  // Mark session read when opened
  useEffect(() => {
    if (selectedSessionId) {
      void marketplaceApi
        .adminMarkSessionRead(selectedSessionId)
        .then(() => {
          void queryClient.invalidateQueries({ queryKey: ["admin", "notifications"] });
          void queryClient.invalidateQueries({ queryKey: ["admin", "chat", "sessions"] });
        })
        .catch(() => {});
    }
  }, [selectedSessionId, queryClient]);

  // Only scroll to bottom when opening a different session or when new messages arrive
  useEffect(() => {
    const sessionChanged = prevSessionIdRef.current !== selectedSessionId;
    const messageGrew = messages.length > prevMessageCountRef.current;

    if (selectedSessionId && (sessionChanged || messageGrew) && messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({
        behavior: sessionChanged ? "auto" : "smooth"
      });
    }

    prevSessionIdRef.current = selectedSessionId;
    prevMessageCountRef.current = messages.length;
  }, [messages.length, selectedSessionId]);

  // Send message mutation
  const sendMutation = useMutation({
    mutationFn: (content: string) =>
      marketplaceApi.adminChatSendMessage(selectedSessionId!, content),
    onSuccess: (newMsg) => {
      setReplyText("");
      setSendError(null);
      queryClient.setQueryData<ChatMessage[]>(
        ["admin", "chat", "messages", selectedSessionId],
        (prev) => [...(prev ?? []), newMsg]
      );
      void queryClient.invalidateQueries({ queryKey: ["admin", "chat", "sessions"] });
    },
    onError: (err: unknown) => {
      setSendError(err instanceof Error ? err.message : "Failed to send reply. Please try again.");
    }
  });

  // Close session mutation
  const closeMutation = useMutation({
    mutationFn: (id: string) => marketplaceApi.adminCloseSession(id),
    onSuccess: () => {
      setConfirmingCloseId(null);
      setCloseError(null);
      void queryClient.invalidateQueries({ queryKey: ["admin", "chat", "sessions"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "notifications"] });
    },
    onError: (err: unknown) => {
      setCloseError(err instanceof Error ? err.message : "Could not close this chat session.");
    }
  });

  const handleSend = () => {
    const trimmed = replyText.trim();
    if (!trimmed || !selectedSessionId || sendMutation.isPending) return;
    setSendError(null);
    sendMutation.mutate(trimmed);
  };

  const selectedSession = sessions.find((s) => s.id === selectedSessionId);
  const selectedIsPartner = selectedSession ? isPartnerChatSession(selectedSession) : false;
  const selectedBusinessName = selectedSession ? getPartnerBusinessLabel(selectedSession) : null;

  const filteredSessions = sessions.filter((s) => {
    if (filterStatus !== "ALL" && s.status !== filterStatus) return false;
    const isPartner = isPartnerChatSession(s);
    if (filterAudience === "PARTNERS" && !isPartner) return false;
    if (filterAudience === "BUYERS" && isPartner) return false;

    if (search.trim()) {
      const q = search.toLowerCase();
      const matchName = (s.user?.name ?? "").toLowerCase().includes(q);
      const matchEmail = (s.user?.email ?? "").toLowerCase().includes(q);
      const matchSubject = (s.subject ?? "").toLowerCase().includes(q);
      const matchPartnerId = (s.partnerInfo?.partnerId ?? "").toLowerCase().includes(q);
      const matchStore = (s.partnerInfo?.storeName ?? "").toLowerCase().includes(q);
      const matchService = (s.partnerInfo?.serviceName ?? "").toLowerCase().includes(q);
      return (
        matchName ||
        matchEmail ||
        matchSubject ||
        matchPartnerId ||
        matchStore ||
        matchService
      );
    }
    return true;
  });

  return (
    <div className="flex h-[calc(100dvh-230px)] min-h-[480px] max-h-[760px] flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm lg:flex-row">
      {/* Sessions Sidebar */}
      <div
        className={`flex w-full flex-col border-r border-gray-200 bg-gray-50/50 lg:w-96 ${
          selectedSessionId ? "hidden lg:flex" : "flex flex-1 lg:flex-none"
        }`}
      >
        {/* Sidebar Header & Search */}
        <div className="space-y-2.5 border-b border-gray-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Headphones size={20} className="text-etukas-red" />
              <h3 className="text-base font-extrabold text-gray-900">Support &amp; Partner Live Chat</h3>
            </div>
            <span className="rounded-full bg-rose-100 px-2 py-0.5 text-xs font-semibold text-etukas-red">
              {sessions.filter((s) => s.status === "OPEN").length} Active
            </span>
          </div>

          {/* Search Input (supports name, email, Partner ID, store/service name, subject) */}
          <div className="relative">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, Partner ID, store/service..."
              className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2 pl-9 pr-8 text-xs transition focus:border-etukas-red focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/20"
            />
            {search ? (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear chat search"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-gray-400 hover:bg-gray-200 hover:text-gray-700"
              >
                <X size={13} />
              </button>
            ) : null}
          </div>

          {/* Audience Filter (All / Partners / Buyers) */}
          <div className="flex gap-1.5">
            {(
              [
                ["ALL", "All"],
                ["PARTNERS", "Partners"],
                ["BUYERS", "Customers"]
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilterAudience(key)}
                className={`flex-1 rounded-lg border py-1 text-[11px] font-bold transition ${
                  filterAudience === key
                    ? "border-amber-300 bg-amber-50 text-amber-900"
                    : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Status Filter Pills */}
          <div className="flex gap-1.5">
            {(["ALL", "OPEN", "CLOSED"] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setFilterStatus(status)}
                className={`flex-1 rounded-lg py-1.5 text-xs font-semibold transition ${
                  filterStatus === status
                    ? "bg-etukas-red text-white shadow-xs"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                {status === "ALL" ? "All Status" : status === "OPEN" ? "Open" : "Closed"}
              </button>
            ))}
          </div>
        </div>

        {/* Sessions List */}
        <div className="flex-1 divide-y divide-gray-100 overflow-y-auto">
          {loadingSessions ? (
            <div className="p-8 text-center text-gray-400">
              <Loader2 size={24} className="mx-auto mb-2 animate-spin text-etukas-red" />
              <p className="text-xs">Loading chat sessions...</p>
            </div>
          ) : sessionsError ? (
            <div className="p-6 text-center text-rose-700">
              <AlertCircle size={24} className="mx-auto mb-2" />
              <p className="text-xs font-semibold">Failed to load chat sessions</p>
            </div>
          ) : filteredSessions.length === 0 ? (
            <div className="p-8 text-center text-gray-400">
              <MessageCircle size={32} className="mx-auto mb-2 text-gray-300" />
              <p className="text-xs font-medium">No chat sessions found</p>
            </div>
          ) : (
            filteredSessions.map((session) => {
              const isSelected = session.id === selectedSessionId;
              const lastMsg = session.messages?.[0];
              const isPartner = isPartnerChatSession(session);
              const businessLabel = getPartnerBusinessLabel(session);
              const partnerId = session.partnerInfo?.partnerId;
              const isTech = session.partnerInfo?.partnerType === "TECHNICIAN";
              const avatarInitial = (businessLabel || session.user?.name || "U").trim().charAt(0).toUpperCase() || "U";
              const unreadCount = session.unreadCount ?? 0;

              return (
                <button
                  key={session.id}
                  type="button"
                  onClick={() => {
                    setSelectedSessionId(session.id);
                    setSendError(null);
                    setCloseError(null);
                    setConfirmingCloseId(null);
                  }}
                  className={`flex w-full items-start gap-3 p-4 text-left transition ${
                    isSelected ? "border-l-4 border-etukas-red bg-rose-50/70" : "hover:bg-gray-100/70"
                  }`}
                >
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                      isPartner
                        ? "bg-amber-100 text-amber-800"
                        : "bg-rose-100 text-rose-800"
                    }`}
                  >
                    {avatarInitial}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate text-xs font-bold text-gray-900">
                        {businessLabel || session.user?.name || "Customer"}
                      </span>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {unreadCount > 0 && (
                          <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-etukas-red px-1 text-[10px] font-extrabold text-white">
                            {unreadCount > 9 ? "9+" : unreadCount}
                          </span>
                        )}
                        <span className="text-[10px] text-gray-400">
                          {formatChatTimestamp(session.updatedAt)}
                        </span>
                      </div>
                    </div>

                    {businessLabel && session.user?.name && (
                      <p className="truncate text-[11px] text-gray-500">
                        {session.user.name}
                      </p>
                    )}

                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${
                          isPartner
                            ? "border border-amber-200 bg-amber-50 text-amber-800"
                            : "border border-blue-200 bg-blue-50 text-blue-700"
                        }`}
                      >
                        {isPartner ? (isTech ? "Technician" : "Partner") : "Buyer"}
                      </span>
                      {partnerId && (
                        <span className="rounded border border-orange-200 bg-orange-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-orange-800">
                          {partnerId}
                        </span>
                      )}
                      {session.status === "CLOSED" && (
                        <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[9px] font-bold text-gray-500">
                          Closed
                        </span>
                      )}
                    </div>

                    <p className="mt-1.5 truncate text-xs text-gray-600">
                      {lastMsg ? lastMsg.content : session.subject}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Chat Conversation View */}
      <div className={`flex flex-1 flex-col bg-white ${!selectedSessionId ? "hidden lg:flex" : "flex min-h-0"}`}>
        {selectedSession ? (
          <>
            {/* Chat Header */}
            <div className="flex items-center justify-between gap-3 border-b border-gray-200 bg-white p-4">
              <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSessionId(null);
                    setConfirmingCloseId(null);
                  }}
                  className="shrink-0 rounded-lg border border-gray-200 p-1.5 text-gray-600 hover:bg-gray-100 lg:hidden"
                  aria-label="Back to chat list"
                >
                  <ArrowLeft size={16} />
                </button>
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                    selectedIsPartner
                      ? "bg-amber-100 text-amber-800"
                      : "bg-rose-100 text-etukas-red"
                  }`}
                >
                  {(selectedBusinessName || selectedSession.user?.name || "U").trim().charAt(0).toUpperCase() || "U"}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="truncate text-sm font-extrabold text-gray-900">
                      {selectedBusinessName || selectedSession.user?.name || "Customer"}
                    </h4>
                    {selectedSession.partnerInfo?.partnerId && (
                      <span className="inline-flex items-center rounded-md border border-orange-200 bg-orange-100 px-2 py-0.5 font-mono text-[11px] font-extrabold text-orange-800">
                        Partner ID: {selectedSession.partnerInfo.partnerId}
                      </span>
                    )}
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        selectedSession.status === "OPEN"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-gray-100 text-gray-600"
                      }`}
                    >
                      {selectedSession.status === "OPEN" ? "Live Chat" : "Closed"}
                    </span>
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-gray-500">
                    {selectedBusinessName && (
                      <span className="inline-flex items-center gap-1 font-semibold text-gray-700">
                        {selectedSession.partnerInfo?.partnerType === "TECHNICIAN" ? (
                          <Wrench size={12} className="text-orange-600" />
                        ) : (
                          <Store size={12} className="text-orange-600" />
                        )}
                        {selectedSession.user?.name}
                      </span>
                    )}
                    {selectedSession.partnerInfo?.city && (
                      <span>· {selectedSession.partnerInfo.city}</span>
                    )}
                    {selectedSession.user?.email && (
                      <a
                        href={`mailto:${selectedSession.user.email}`}
                        className="inline-flex items-center gap-1 hover:text-etukas-red hover:underline"
                      >
                        <Mail size={11} />
                        {selectedSession.user.email}
                      </a>
                    )}
                    {selectedSession.user?.mobile && (
                      <a
                        href={`tel:${selectedSession.user.mobile}`}
                        className="inline-flex items-center gap-1 font-mono font-semibold text-gray-700 hover:text-etukas-red hover:underline"
                      >
                        <Phone size={11} />
                        {selectedSession.user.mobile}
                      </a>
                    )}
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="shrink-0">
                {selectedSession.status === "OPEN" ? (
                  confirmingCloseId === selectedSession.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => closeMutation.mutate(selectedSession.id)}
                        disabled={closeMutation.isPending}
                        className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-bold text-white transition hover:bg-red-700 disabled:opacity-50"
                      >
                        {closeMutation.isPending ? "Closing..." : "Confirm Close"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmingCloseId(null)}
                        disabled={closeMutation.isPending}
                        className="rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs font-semibold text-gray-600 hover:bg-gray-50"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setCloseError(null);
                        setConfirmingCloseId(selectedSession.id);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-700 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                    >
                      <Lock size={13} /> Close Chat
                    </button>
                  )
                ) : (
                  <span className="text-xs font-medium text-gray-400">Session Closed</span>
                )}
              </div>
            </div>

            {closeError ? (
              <div role="alert" className="flex items-center gap-2 border-b border-red-200 bg-red-50 px-4 py-2 text-xs font-medium text-red-700">
                <AlertCircle size={14} className="shrink-0" />
                <span>{closeError}</span>
              </div>
            ) : null}

            {/* Messages Body */}
            <div className="flex-1 space-y-4 overflow-y-auto bg-[#f9fafb] p-4 sm:p-6">
              {loadingMessages ? (
                <div className="p-8 text-center text-gray-400">
                  <Loader2 size={24} className="mx-auto mb-2 animate-spin text-etukas-red" />
                  <p className="text-xs">Loading messages...</p>
                </div>
              ) : messagesError ? (
                <div className="p-8 text-center text-rose-700">
                  <AlertCircle size={24} className="mx-auto mb-2" />
                  <p className="text-xs font-semibold">Could not load conversation messages</p>
                </div>
              ) : messages.length === 0 ? (
                <div className="p-8 text-center text-gray-400">
                  <MessageCircle size={32} className="mx-auto mb-2 text-gray-300" />
                  <p className="text-xs font-medium">No messages yet in this session</p>
                </div>
              ) : (
                messages.map((msg) => {
                  const isAdmin = msg.senderRole === "ADMIN";
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isAdmin ? "items-end" : "items-start"}`}
                    >
                      <div className="mb-1 flex items-center gap-1.5 text-[11px] text-gray-400">
                        <span className="font-semibold text-gray-600">
                          {isAdmin
                            ? "Support Team (You)"
                            : selectedBusinessName
                            ? `${msg.sender?.name || selectedSession.user?.name} (${selectedBusinessName})`
                            : msg.sender?.name || selectedSession.user?.name || "User"}
                        </span>
                        <span>·</span>
                        <span>{formatChatTimestamp(msg.createdAt)}</span>
                      </div>
                      <div
                        className={`max-w-[85%] break-words rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-xs sm:max-w-[75%] ${
                          isAdmin
                            ? "rounded-br-xs bg-gradient-to-r from-red-600 to-rose-600 text-white"
                            : "rounded-bl-xs border border-gray-200 bg-white text-gray-900"
                        }`}
                      >
                        {msg.content}
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Reply Input Box */}
            <div className="space-y-2 border-t border-gray-200 bg-white p-3 sm:p-4">
              {sendError && (
                <div role="alert" className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  <AlertCircle size={14} className="shrink-0" />
                  <span>{sendError}</span>
                </div>
              )}
              {selectedSession.status === "CLOSED" ? (
                <div className="rounded-xl bg-gray-50 p-3 text-center text-xs text-gray-500">
                  This chat session is closed. You can review earlier messages above.
                </div>
              ) : (
                <div className="flex items-end gap-2">
                  <textarea
                    id="admin-chat-reply-input"
                    rows={2}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        handleSend();
                      }
                    }}
                    placeholder={`Reply to ${selectedBusinessName || selectedSession.user?.name || "user"}... (Press Enter to send)`}
                    className="flex-1 resize-none rounded-xl border border-gray-200 p-3 text-sm focus:border-etukas-red focus:outline-none focus:ring-2 focus:ring-rose-500/20"
                  />
                  <button
                    id="admin-chat-send-btn"
                    type="button"
                    onClick={handleSend}
                    disabled={!replyText.trim() || sendMutation.isPending}
                    className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-etukas-red px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-50"
                  >
                    {sendMutation.isPending ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <>
                        <Send size={15} />
                        <span className="hidden sm:inline">Send</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center text-gray-400">
            <Headphones size={48} className="mb-3 text-gray-300" />
            <h4 className="text-base font-bold text-gray-700">Select a chat conversation</h4>
            <p className="mt-1 max-w-sm text-xs text-gray-400">
              Choose a live inquiry or doubt from customers or partners in the list to start responding.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
