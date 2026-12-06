import { useState } from "react";
import { Link } from "react-router-dom";
import { ExternalLink, LogOut, Menu, X, type LucideIcon } from "lucide-react";

const ADMIN_SIDEBAR_COLLAPSED_KEY = "etukas_admin_sidebar_collapsed";

export interface AdminNavItem {
  id: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
}

type AdminDashboardSideNavProps = {
  navigation: readonly AdminNavItem[];
  activeSection: string;
  user: {
    name?: string | null;
    email?: string | null;
  };
  isMobileDrawerOpen: boolean;
  onCloseMobileDrawer: () => void;
  onSignOut: () => void;
};

export function AdminDashboardSideNav({
  navigation,
  activeSection,
  user,
  isMobileDrawerOpen,
  onCloseMobileDrawer,
  onSignOut
}: AdminDashboardSideNavProps) {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(ADMIN_SIDEBAR_COLLAPSED_KEY) === "1";
    } catch {
      return false;
    }
  });

  const toggleSidebarCollapsed = () => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(ADMIN_SIDEBAR_COLLAPSED_KEY, next ? "1" : "0");
      } catch {
        // Ignore storage errors in restricted browsing modes.
      }
      return next;
    });
  };

  const displayName = user.name || "Admin";
  const displayEmail = user.email || "";
  const userInitial = displayName.trim().charAt(0).toUpperCase() || "A";

  return (
    <>
      {/* Desktop & Tablet Collapsible Sidebar (md+) */}
      <aside
        className={`sticky top-0 z-30 hidden h-screen shrink-0 border-r border-gray-200 bg-white transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none md:flex md:flex-col ${
          isSidebarCollapsed ? "w-[76px]" : "w-64"
        }`}
      >
        <Link
          to="/admin-dashboard/dashboard"
          className={`flex h-20 shrink-0 items-center border-b border-gray-100 transition-[padding] duration-300 ${
            isSidebarCollapsed ? "justify-center px-3" : "gap-3 px-6"
          }`}
          title={isSidebarCollapsed ? "Etukas Admin" : undefined}
        >
          <img
            src={isSidebarCollapsed ? "/favicon.png" : "/etukas-logo.png"}
            alt="Etukas"
            className="h-9 w-9 shrink-0 object-contain transition-transform duration-200"
          />
          <span
            className={`overflow-hidden whitespace-nowrap text-xl font-extrabold tracking-tight transition-[max-width,opacity] duration-200 ${
              isSidebarCollapsed ? "max-w-0 opacity-0" : "max-w-[180px] opacity-100"
            }`}
          >
            Etukas <span className="text-etukas-red">Admin</span>
          </span>
        </Link>

        {/* 3-line Menu Toggle Button (above Dashboard nav item) */}
        <div
          className={`flex shrink-0 items-center pt-3 ${
            isSidebarCollapsed ? "justify-center px-3" : "px-4"
          }`}
        >
          <button
            type="button"
            onClick={toggleSidebarCollapsed}
            aria-expanded={!isSidebarCollapsed}
            aria-label={
              isSidebarCollapsed ? "Expand sidebar navigation" : "Minimize sidebar navigation"
            }
            title={isSidebarCollapsed ? "Expand sidebar" : "Minimize sidebar"}
            className="focus-ring inline-flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200/80 bg-gray-50/70 text-gray-700 transition-colors hover:border-etukas-red/30 hover:bg-etukas-pink hover:text-etukas-red active:scale-95"
          >
            <Menu size={18} aria-hidden="true" />
          </button>
        </div>

        <nav
          aria-label="Admin navigation"
          className={`flex-1 space-y-1.5 px-3 py-3 ${
            isSidebarCollapsed ? "overflow-visible" : "overflow-y-auto"
          }`}
        >
          {navigation.map(({ id, label, icon: Icon, badge }) => (
            <Link
              key={id}
              to={`/admin-dashboard/${id}`}
              title={isSidebarCollapsed ? label : undefined}
              aria-label={isSidebarCollapsed ? label : undefined}
              className={`group relative flex items-center rounded-lg py-3 text-sm font-semibold transition-colors ${
                isSidebarCollapsed ? "justify-center px-2" : "justify-between px-3"
              } ${
                activeSection === id
                  ? "bg-etukas-red text-white shadow-sm"
                  : "text-gray-600 hover:bg-etukas-pink hover:text-etukas-red"
              }`}
            >
              <span
                className={`flex min-w-0 items-center ${
                  isSidebarCollapsed ? "justify-center" : "gap-3"
                }`}
              >
                <Icon size={18} className="shrink-0" />
                {!isSidebarCollapsed ? <span className="truncate">{label}</span> : null}
              </span>

              {badge !== undefined && badge > 0 ? (
                isSidebarCollapsed ? (
                  <span
                    className={`absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-extrabold leading-none ${
                      activeSection === id
                        ? "bg-white text-etukas-red"
                        : "bg-rose-600 text-white"
                    }`}
                  >
                    {badge > 99 ? "99+" : badge}
                  </span>
                ) : (
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${
                      activeSection === id
                        ? "bg-white text-etukas-red"
                        : "bg-rose-100 text-rose-700"
                    }`}
                  >
                    {badge}
                  </span>
                )
              ) : null}

              {isSidebarCollapsed ? (
                <span
                  role="tooltip"
                  className="pointer-events-none invisible absolute left-full z-40 ml-2.5 whitespace-nowrap rounded-lg bg-gray-900 px-2.5 py-1.5 text-xs font-bold text-white opacity-0 shadow-lg transition-all duration-150 group-hover:visible group-hover:opacity-100"
                >
                  {label}
                </span>
              ) : null}
            </Link>
          ))}
        </nav>

        <div className="mt-auto shrink-0 border-t border-gray-100 p-3">
          <div
            className={`flex items-center ${
              isSidebarCollapsed ? "justify-center" : "gap-2.5 px-1"
            }`}
          >
            <div
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-etukas-pink text-xs font-black text-etukas-red"
              title={displayEmail ? `${displayName} (${displayEmail})` : displayName}
            >
              {userInitial}
            </div>
            {!isSidebarCollapsed ? (
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{displayName}</p>
                {displayEmail ? (
                  <p className="truncate text-xs text-gray-500">{displayEmail}</p>
                ) : null}
              </div>
            ) : null}
          </div>
          <button
            type="button"
            title={isSidebarCollapsed ? "Sign out" : undefined}
            aria-label="Sign out"
            onClick={onSignOut}
            className={`mt-3 inline-flex w-full items-center rounded-lg py-2 text-sm font-semibold text-gray-600 transition-colors hover:bg-etukas-pink hover:text-etukas-red ${
              isSidebarCollapsed ? "justify-center px-0" : "gap-2 px-3"
            }`}
          >
            <LogOut size={16} className="shrink-0" />
            {!isSidebarCollapsed ? <span>Sign out</span> : null}
          </button>
        </div>
      </aside>

      {/* Mobile Slide-In Admin Drawer (< md) */}
      <div
        className={`fixed inset-0 z-50 md:hidden ${
          isMobileDrawerOpen ? "pointer-events-auto" : "pointer-events-none"
        }`}
        aria-hidden={!isMobileDrawerOpen}
      >
        <div
          className={`fixed inset-0 bg-black/50 backdrop-blur-sm transition-opacity duration-300 ${
            isMobileDrawerOpen ? "opacity-100" : "opacity-0"
          }`}
          onClick={onCloseMobileDrawer}
        />
        <nav
          role="dialog"
          aria-modal={isMobileDrawerOpen}
          aria-label="Mobile admin navigation drawer"
          className={`fixed left-0 top-0 z-10 flex h-full w-[min(288px,84vw)] flex-col bg-white shadow-2xl transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
            isMobileDrawerOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <div className="flex h-16 items-center justify-between border-b border-gray-100 px-4">
            <Link
              to="/admin-dashboard/dashboard"
              onClick={onCloseMobileDrawer}
              className="flex items-center gap-2.5"
            >
              <img src="/etukas-logo.png" alt="Etukas" className="h-8 w-8 object-contain" />
              <span className="text-lg font-extrabold tracking-tight">
                Etukas <span className="text-etukas-red">Admin</span>
              </span>
            </Link>
            <button
              type="button"
              onClick={onCloseMobileDrawer}
              aria-label="Close admin menu"
              className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100 hover:text-gray-800"
            >
              <X size={20} />
            </button>
          </div>

          <div className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
            {navigation.map(({ id, label, icon: Icon, badge }) => (
              <Link
                key={id}
                to={`/admin-dashboard/${id}`}
                onClick={onCloseMobileDrawer}
                className={`flex items-center justify-between rounded-lg px-3 py-3 text-sm font-semibold transition-colors ${
                  activeSection === id
                    ? "bg-etukas-red text-white shadow-sm"
                    : "text-gray-700 hover:bg-etukas-pink hover:text-etukas-red"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon size={18} />
                  <span>{label}</span>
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

            <div className="mt-4 border-t border-gray-100 pt-4">
              <Link
                to="/"
                onClick={onCloseMobileDrawer}
                className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-100 hover:text-etukas-red"
              >
                <ExternalLink size={16} />
                <span>View Storefront</span>
              </Link>
            </div>
          </div>

          <div className="border-t border-gray-100 p-4">
            <p className="truncate text-sm font-semibold">{displayName}</p>
            {displayEmail ? (
              <p className="truncate text-xs text-gray-500">{displayEmail}</p>
            ) : null}
            <button
              type="button"
              onClick={() => {
                onCloseMobileDrawer();
                onSignOut();
              }}
              className="mt-3 inline-flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-gray-600 hover:bg-etukas-pink hover:text-etukas-red"
            >
              <LogOut size={16} /> Sign out
            </button>
          </div>
        </nav>
      </div>
    </>
  );
}
