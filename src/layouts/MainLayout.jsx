import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  BrainCircuit,
  ClipboardList,
  Package,
  HeartHandshake,
  Users,
  Truck,
  MapPin,
  BarChart3,
  FileSpreadsheet,
  Settings,
  Search,
  Bell,
  ChevronLeft,
  ChevronRight,
  Menu,
  Snowflake,
  ShieldCheck,
  Clock,
} from 'lucide-react';
import { useApp } from '../hooks/useAppContext';
import { ToastContainer } from '../components/ToastContainer';

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/ai-intelligence', label: 'AI Intelligence', icon: BrainCircuit },
  { to: '/requests', label: 'Relief Requests', icon: ClipboardList },
  { to: '/inventory', label: 'Inventory', icon: Package },
  { to: '/donations', label: 'Donations', icon: HeartHandshake },
  { to: '/volunteers', label: 'Volunteers', icon: Users },
  { to: '/deliveries', label: 'Delivery Tracking', icon: Truck },
  { to: '/map', label: 'Relief Map', icon: MapPin },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/reports', label: 'Reports', icon: FileSpreadsheet },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function MainLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [now, setNow] = useState(new Date());
  const { role, setRole, profile, globalSearch, setGlobalSearch } = useApp();
  const location = useLocation();

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const formattedDate = now.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const formattedTime = now.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div className="min-h-screen flex bg-surface text-ink">
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-navy/50 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Left Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen bg-navy text-white flex flex-col transition-all duration-200 shrink-0 ${
          collapsed ? 'w-20' : 'w-64'
        } ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Brand Header */}
        <div className="h-16 px-4 flex items-center justify-between border-b border-white/10">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="w-9 h-9 rounded-lg bg-accent flex items-center justify-center shrink-0 shadow-sm">
              <Snowflake className="w-5 h-5 text-white" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <p className="text-sm font-bold tracking-wide text-white truncate">
                  WINTERAID AI
                </p>
                <p className="text-[10px] text-ice/80 truncate">
                  Intelligence That Delivers Warmth
                </p>
              </div>
            )}
          </div>
          <button
            onClick={() => setCollapsed((c) => !c)}
            className="hidden lg:flex p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-accent text-white shadow-sm'
                    : 'text-slate-300 hover:text-white hover:bg-white/10'
                }`
              }
              title={collapsed ? label : undefined}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {!collapsed && <span className="truncate">{label}</span>}
            </NavLink>
          ))}
        </nav>

        {/* Simulated Mode Footer */}
        {!collapsed && (
          <div className="p-3 m-3 rounded-xl bg-white/5 border border-white/10 text-xs text-slate-300">
            <div className="flex items-center gap-1.5 font-semibold text-ice mb-1">
              <ShieldCheck className="w-3.5 h-3.5 text-accent" />
              <span>Demo RBAC Active</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Simulated humanitarian dataset active. Switch roles in the top bar.
            </p>
          </div>
        )}
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Navbar */}
        <header className="sticky top-0 z-20 h-16 bg-white border-b border-slate-200/80 px-4 lg:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="relative max-w-md w-full hidden sm:block">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search locations, requests, inventory, volunteers..."
                className="w-full pl-9 pr-3 py-1.5 text-sm bg-surface border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
              />
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Date & Time */}
            <div className="hidden xl:flex items-center gap-1.5 text-xs text-slate-500 bg-surface px-3 py-1.5 rounded-lg border border-slate-200/70">
              <Clock className="w-3.5 h-3.5 text-accent" />
              <span className="font-medium text-ink">{formattedDate}</span>
              <span>•</span>
              <span>{formattedTime}</span>
            </div>

            {/* Role Indicator & Switcher */}
            <div className="flex items-center gap-2 bg-ice/60 border border-accent/20 px-2.5 py-1 rounded-lg">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-navy hidden md:inline">
                Role:
              </span>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                aria-label="Active User Role"
                className="text-xs font-semibold text-navy bg-transparent focus:outline-none cursor-pointer"
              >
                <option value="Administrator">Administrator</option>
                <option value="NGO Manager">NGO Manager</option>
                <option value="Volunteer">Volunteer</option>
              </select>
            </div>

            {/* Notifications */}
            <div className="relative">
              <button
                onClick={() => setNotifOpen((o) => !o)}
                className="relative p-2 rounded-lg text-slate-600 hover:bg-slate-100 transition-colors"
                aria-label="Notifications"
              >
                <Bell className="w-5 h-5" />
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-danger" />
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl shadow-xl border border-slate-200 p-3 z-50">
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
                    <span className="text-xs font-semibold text-ink">Operational Alerts</span>
                    <button
                      onClick={() => setNotifOpen(false)}
                      className="text-[11px] text-accent hover:underline"
                    >
                      Close
                    </button>
                  </div>
                  <ul className="space-y-2 text-xs">
                    <li className="p-2 rounded-lg bg-danger/5 border border-danger/15">
                      <p className="font-semibold text-danger">Critical Shortage: Blankets</p>
                      <p className="text-slate-600 mt-0.5">
                        Skardu Valley & Neelum Valley verified requests exceed depot stock.
                      </p>
                    </li>
                    <li className="p-2 rounded-lg bg-warning/10 border border-warning/20">
                      <p className="font-semibold text-amber-800">Low-Stock Threshold</p>
                      <p className="text-slate-600 mt-0.5">
                        Emergency Fleece Blankets & Family Extreme-Cold Kits below safety minimum.
                      </p>
                    </li>
                  </ul>
                </div>
              )}
            </div>

            {/* User Profile */}
            <div className="flex items-center gap-2.5 pl-2 border-l border-slate-200">
              <div className="w-8 h-8 rounded-full bg-navy text-white text-xs font-bold flex items-center justify-center">
                {profile.initials}
              </div>
              <div className="hidden md:block leading-tight">
                <p className="text-xs font-semibold text-ink">{profile.name}</p>
                <p className="text-[11px] text-slate-500">{profile.title}</p>
              </div>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto">
          <Outlet />
        </main>
      </div>

      <ToastContainer />
    </div>
  );
}
