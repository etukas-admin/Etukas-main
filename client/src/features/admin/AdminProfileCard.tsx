import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ExternalLink,
  Hash,
  LogOut,
  Mail,
  Phone,
  ShieldCheck,
  UserRound,
  X
} from "lucide-react";
import type { User } from "../../services/api";

interface AdminProfileCardProps {
  user: User;
  onSignOut: () => void;
}

export function AdminProfileCard({ user, onSignOut }: AdminProfileCardProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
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

  const displayName = user.name?.trim() || "Administrator";
  const initial = displayName.charAt(0).toUpperCase() || "A";
  const roles = user.roles?.length ? user.roles : ["ADMIN"];

  return (
    <div className="relative" ref={containerRef}>
      <button
        id="admin-profile-btn"
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="Open admin profile"
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        title="Admin profile"
        className="focus-ring relative flex h-10 w-10 items-center justify-center rounded-xl border border-gray-200 bg-white text-gray-700 shadow-sm transition hover:border-etukas-red hover:bg-rose-50/50 hover:text-etukas-red"
      >
        <UserRound size={19} aria-hidden="true" />
        <span
          aria-hidden="true"
          className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-etukas-red text-[9px] font-black text-white ring-2 ring-white"
        >
          {initial}
        </span>
      </button>

      {isOpen ? (
        <div
          id="admin-profile-card"
          role="dialog"
          aria-label="Administrator profile details"
          className="absolute right-0 z-50 mt-2 w-72 overflow-hidden rounded-2xl border border-gray-200 bg-white text-gray-900 shadow-2xl sm:w-80"
        >
          {/* Profile Header */}
          <div className="relative border-b border-gray-100 bg-gray-50/80 px-4 py-4">
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close profile card"
              className="absolute right-3 top-3 rounded-lg p-1 text-gray-400 hover:bg-gray-200/80 hover:text-gray-700"
            >
              <X size={15} />
            </button>

            <div className="flex items-center gap-3 pr-6">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-etukas-red text-sm font-black text-white shadow-sm">
                {initial}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-extrabold text-gray-900">{displayName}</p>
                <div className="mt-1 flex flex-wrap items-center gap-1">
                  {roles.map((role) => (
                    <span
                      key={role}
                      className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-etukas-red"
                    >
                      <ShieldCheck size={11} aria-hidden="true" />
                      <span>{role}</span>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Employee / Account Info */}
          <div className="space-y-2.5 px-4 py-3.5 text-xs">
            <div className="flex items-start gap-2.5">
              <Mail size={14} className="mt-0.5 shrink-0 text-gray-400" aria-hidden="true" />
              <div className="min-w-0">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-gray-400">
                  Email
                </span>
                <span className="block truncate font-semibold text-gray-800">{user.email}</span>
              </div>
            </div>

            {user.mobile ? (
              <div className="flex items-start gap-2.5">
                <Phone size={14} className="mt-0.5 shrink-0 text-gray-400" aria-hidden="true" />
                <div className="min-w-0">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-gray-400">
                    Mobile
                  </span>
                  <span className="block font-mono font-semibold text-gray-800">
                    {user.mobile}
                  </span>
                </div>
              </div>
            ) : null}

            <div className="flex items-start gap-2.5">
              <Hash size={14} className="mt-0.5 shrink-0 text-gray-400" aria-hidden="true" />
              <div className="min-w-0">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-gray-400">
                  Admin / Employee ID
                </span>
                <span className="block truncate font-mono font-semibold text-gray-700">
                  {user.id}
                </span>
              </div>
            </div>
          </div>

          {/* Card Footer Actions */}
          <div className="space-y-2 border-t border-gray-100 bg-gray-50/70 px-4 py-3">
            <Link
              to="/"
              onClick={() => setIsOpen(false)}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-bold text-gray-700 transition hover:border-etukas-red hover:text-etukas-red"
            >
              <ExternalLink size={13} aria-hidden="true" />
              <span>Open Storefront</span>
            </Link>

            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                onSignOut();
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-etukas-red px-3 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-red-700 active:scale-[0.99]"
            >
              <LogOut size={14} aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
