import { useEffect, useState } from 'react';
import { Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
    BookOpen,
    Building2,
    ChevronDown,
    ChevronRight,
    ExternalLink,
    HelpCircle,
    Image as ImageIcon,
    Inbox,
    LayoutDashboard,
    LogOut,
    Menu,
    PanelLeftClose,
    PanelLeftOpen,
    Settings,
    Sparkles,
    Users,
    X,
    type LucideIcon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useFeedback } from '../context/FeedbackContext';
import { adminApi } from '../lib/api';
import type { DashboardPayload } from '../types/domain';

interface NavItem {
    key: string;
    to: string;
    label: string;
    icon: LucideIcon;
    end?: boolean;
    badgeKey?: keyof DashboardPayload['stats'];
}

interface NavGroup {
    id: string;
    label: string;
    items: NavItem[];
}

const SIDEBAR_STORAGE_KEY = 'nawasena_admin_sidebar_collapsed';

// Exact 1-to-1 Vercel Admin Panel Grouping (3 Collapsible Groups · 8 Items)
const NAV_GROUPS: NavGroup[] = [
    {
        id: 'utama',
        label: 'Utama',
        items: [
            { key: 'dashboard', to: '/admin', label: 'Ringkasan', icon: LayoutDashboard, end: true },
            { key: 'inquiries', to: '/admin/inquiries', label: 'Prospek Masuk', icon: Inbox, badgeKey: 'inquiries_total' },
        ],
    },
    {
        id: 'katalog',
        label: 'Katalog & Konten',
        items: [
            { key: 'hero', to: '/admin/hero', label: 'Hero & Beranda', icon: Sparkles },
            { key: 'units', to: '/admin/units', label: 'Unit & Tur 360°', icon: Building2, badgeKey: 'unit_types' },
            { key: 'gallery', to: '/admin/gallery', label: 'Galeri Kawasan', icon: ImageIcon, badgeKey: 'gallery_items' },
            { key: 'articles', to: '/admin/articles', label: 'Blog & Berita', icon: BookOpen, badgeKey: 'articles' },
            { key: 'faqs', to: '/admin/faqs', label: 'FAQ Pembeli', icon: HelpCircle, badgeKey: 'faqs' },
        ],
    },
    {
        id: 'sistem',
        label: 'Sistem & Akses',
        items: [
            { key: 'users', to: '/admin/users', label: 'Pengguna', icon: Users, badgeKey: 'users' },
            { key: 'settings', to: '/admin/settings', label: 'Peta & Pengaturan', icon: Settings },
        ],
    },
];

const ALL_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

export function AdminLayout() {
    const { user, loading, logout } = useAuth();
    const { confirm } = useFeedback();
    const navigate = useNavigate();
    const location = useLocation();

    const [collapsed, setCollapsed] = useState<boolean>(() => {
        try {
            return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
        } catch {
            return false;
        }
    });
    const [mobileOpen, setMobileOpen] = useState(false);
    const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
        utama: true,
        katalog: true,
        sistem: true,
    });
    const [stats, setStats] = useState<DashboardPayload['stats'] | null>(null);

    useEffect(() => {
        try {
            window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(collapsed));
        } catch {
            // ignore
        }
    }, [collapsed]);

    useEffect(() => {
        setMobileOpen(false);
        if (user) {
            adminApi
                .getDashboard()
                .then((res) => setStats(res.stats))
                .catch(() => {});
        }
    }, [location.pathname, user]);

    if (loading) {
        return (
            <div className="admin-ui flex min-h-screen items-center justify-center bg-[#FAF8F4] px-5 text-[14px] text-[#666159]">
                Memeriksa sesi pengelola...
            </div>
        );
    }

    if (!user) {
        return <Navigate to="/admin/login" replace />;
    }

    const activeItem =
        ALL_ITEMS.find((it) =>
            it.end ? location.pathname === it.to : location.pathname === it.to || location.pathname.startsWith(`${it.to}/`),
        ) ?? ALL_ITEMS[0];

    const toggleGroup = (id: string) => {
        setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
    };

    const handleLogout = async () => {
        const ok = await confirm({
            title: 'Keluar Sesi Admin?',
            description: 'Sesi login Anda akan diakhiri dan Anda perlu masuk kembali untuk mengelola konten website.',
            confirmLabel: 'Ya, Keluar Sesi',
            cancelLabel: 'Tetap di Sini',
            variant: 'warning',
        });
        if (!ok) return;
        await logout();
        navigate('/admin/login', { replace: true });
    };

    const renderNavContent = (isCollapsed: boolean) => (
        <>
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Navigasi Admin CMS">
                {NAV_GROUPS.map((group, groupIdx) => {
                    const isOpen = openGroups[group.id] ?? true;
                    return (
                        <div key={group.id} className="space-y-1">
                            {isCollapsed ? (
                                groupIdx > 0 && <div className="my-2 border-t border-[#E3DDD3]" />
                            ) : (
                                <button
                                    type="button"
                                    aria-expanded={isOpen}
                                    onClick={() => toggleGroup(group.id)}
                                    className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-[#EAE4D8]/60 transition cursor-pointer"
                                >
                                    <span className="font-mono-tech text-[10px] font-medium uppercase text-[#666159]">
                                        {group.label}
                                    </span>
                                    {isOpen ? (
                                        <ChevronDown className="h-3.5 w-3.5 text-[#666159]" />
                                    ) : (
                                        <ChevronRight className="h-3.5 w-3.5 text-[#666159]" />
                                    )}
                                </button>
                            )}

                            {(isCollapsed || isOpen) && (
                                <div className="space-y-1">
                                    {group.items.map((item) => {
                                        const Icon = item.icon;
                                        const badgeVal = item.badgeKey && stats ? stats[item.badgeKey] : undefined;
                                        return (
                                            <NavLink
                                                key={item.key}
                                                to={item.to}
                                                end={item.end}
                                                title={item.label}
                                                className={({ isActive }) =>
                                                    `flex items-center rounded-xl py-2.5 text-[13px] font-semibold tracking-[-0.015em] whitespace-nowrap transition ${
                                                        isCollapsed ? 'justify-center px-0' : 'justify-between gap-2 px-3'
                                                    } ${
                                                        isActive
                                                            ? 'bg-[#1C1B18] text-[#FAF8F4] shadow-sm'
                                                            : 'text-[#524E46] hover:bg-[#EAE4D8] hover:text-[#1C1B18]'
                                                    }`
                                                }
                                            >
                                                {({ isActive }) => (
                                                    <>
                                                        <span className="flex items-center gap-2.5 min-w-0">
                                                            <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={2} />
                                                            {!isCollapsed && <span className="truncate">{item.label}</span>}
                                                        </span>
                                                        {!isCollapsed && typeof badgeVal === 'number' && (
                                                            <span
                                                                className={`font-mono-tech shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                                                                    isActive
                                                                        ? 'bg-white/15 text-[#D6C2A8]'
                                                                        : 'bg-[#FAF8F4] text-[#666159] border border-[#E3DDD3]'
                                                                }`}
                                                            >
                                                                {badgeVal}
                                                            </span>
                                                        )}
                                                    </>
                                                )}
                                            </NavLink>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    );
                })}
            </nav>

            {/* Sidebar Footer Identity + Actions */}
            <div className="border-t border-[#E3DDD3] p-3 space-y-2 shrink-0">
                {!isCollapsed && (
                    <div className="px-2 pb-1">
                        <div className="text-[12px] font-semibold text-[#1C1B18] truncate">{user.name}</div>
                        <div className="font-mono-tech text-[10px] uppercase text-[#9A6B3F]">
                            {user.role === 'admin' ? 'Administrator' : user.role}
                        </div>
                        <div className="font-mono-tech text-[10px] text-[#666159] truncate">{user.email}</div>
                    </div>
                )}
                <a
                    href="/"
                    target="_blank"
                    rel="noreferrer"
                    title="Lihat Situs"
                    className={`flex items-center justify-center rounded-xl border border-[#E3DDD3] bg-[#FAF8F4] py-2 text-[12px] font-semibold text-[#1C1B18] hover:border-[#9A6B3F] transition ${
                        isCollapsed ? 'px-0' : 'gap-2 px-3'
                    }`}
                >
                    <ExternalLink className="h-4 w-4 shrink-0 text-[#9A6B3F]" strokeWidth={2} />
                    {!isCollapsed && <span className="truncate">Lihat Situs</span>}
                </a>
                <button
                    type="button"
                    onClick={handleLogout}
                    title="Keluar Sesi Admin"
                    className={`w-full flex items-center justify-center rounded-xl bg-[#FCECEB] py-2 text-[12px] font-semibold text-[#B42318] hover:bg-[#B42318] hover:text-white transition cursor-pointer ${
                        isCollapsed ? 'px-0' : 'gap-2 px-3'
                    }`}
                >
                    <LogOut className="h-4 w-4 shrink-0" strokeWidth={2} />
                    {!isCollapsed && <span className="truncate">Keluar Sesi Admin</span>}
                </button>
            </div>
        </>
    );

    return (
        <div className="admin-ui min-h-screen bg-[#FAF8F4] text-[#1C1B18] flex">
            {/* Desktop Warm Stone Collapsible Sidebar (#F2EFE9) */}
            <aside
                className={`hidden lg:flex lg:flex-col sticky top-0 h-screen shrink-0 border-r border-[#E3DDD3] bg-[#F2EFE9] transition-all duration-200 z-30 ${
                    collapsed ? 'w-[76px]' : 'w-64'
                }`}
            >
                <div
                    className={`h-16 border-b border-[#E3DDD3] flex items-center shrink-0 ${
                        collapsed ? 'justify-center px-2' : 'justify-between gap-2 px-4'
                    }`}
                >
                    {!collapsed && (
                        <div className="flex items-center gap-2.5 min-w-0">
                            <img
                                src="/assets/production/logo-kemala.png"
                                alt="Logo"
                                className="h-8 w-8 shrink-0 object-contain"
                            />
                            <div className="min-w-0">
                                <div className="font-display text-[17px] font-semibold leading-none text-[#1C1B18] truncate">
                                    Kemala Nawasena
                                </div>
                                <div className="font-mono-tech mt-0.5 text-[10px] uppercase text-[#9A6B3F] truncate">
                                    Portal Admin
                                </div>
                            </div>
                        </div>
                    )}
                    <button
                        type="button"
                        onClick={() => setCollapsed((v) => !v)}
                        title={collapsed ? 'Perluas Sidebar' : 'Ciutkan Sidebar'}
                        aria-label={collapsed ? 'Perluas Sidebar' : 'Ciutkan Sidebar'}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E3DDD3] bg-[#FAF8F4] text-[#524E46] hover:border-[#9A6B3F] hover:text-[#1C1B18] transition cursor-pointer"
                    >
                        {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
                    </button>
                </div>

                {renderNavContent(collapsed)}
            </aside>

            {/* Mobile & Tablet Slide-Over Drawer */}
            {mobileOpen && (
                <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-label="Menu Admin">
                    <div className="fixed inset-0 bg-[#1C1B18]/45 backdrop-blur-xs" onClick={() => setMobileOpen(false)} />
                    <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-[#E3DDD3] bg-[#F2EFE9] shadow-2xl">
                        <div className="flex h-16 items-center justify-between gap-2 border-b border-[#E3DDD3] px-4 shrink-0">
                            <div className="flex items-center gap-2.5 min-w-0">
                                <img src="/assets/production/logo-kemala.png" alt="Logo" className="h-8 w-8 shrink-0 object-contain" />
                                <div className="min-w-0">
                                    <div className="font-display text-[17px] font-semibold leading-none text-[#1C1B18] truncate">
                                        Kemala Nawasena
                                    </div>
                                    <div className="font-mono-tech mt-0.5 text-[10px] uppercase text-[#9A6B3F]">Portal Admin</div>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setMobileOpen(false)}
                                aria-label="Tutup menu sidebar"
                                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E3DDD3] bg-[#FAF8F4] text-[#524E46]"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                        {renderNavContent(false)}
                    </aside>
                </div>
            )}

            {/* Main Warm Alabaster Workspace */}
            <div className="flex-1 min-w-0 flex flex-col">
                <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-[#E3DDD3] bg-[#FAF8F4]/95 backdrop-blur-sm px-5 lg:px-8">
                    <div className="flex items-center gap-3 min-w-0">
                        <button
                            type="button"
                            onClick={() => setMobileOpen(true)}
                            aria-label="Buka menu navigasi admin"
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E3DDD3] bg-white text-[#1C1B18] hover:border-[#9A6B3F] lg:hidden"
                        >
                            <Menu className="h-4 w-4" />
                        </button>
                        <div className="flex items-center gap-2 font-mono-tech text-[11px] uppercase min-w-0">
                            <span className="text-[#9A6B3F] shrink-0">Portal Admin</span>
                            <span className="text-[#C7BCAA]">/</span>
                            <span className="text-[#1C1B18] font-medium truncate">{activeItem.label}</span>
                        </div>
                    </div>

                    <a
                        href="/"
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#E3DDD3] bg-white px-3.5 py-2 text-[12px] font-semibold text-[#1C1B18] hover:border-[#9A6B3F] transition"
                    >
                        <ExternalLink className="h-3.5 w-3.5 text-[#9A6B3F]" />
                        <span>Lihat Situs</span>
                    </a>
                </header>

                <main className="flex-1 px-5 py-6 lg:px-8 lg:py-8 max-w-7xl w-full mx-auto">
                    <Outlet />
                </main>
            </div>
        </div>
    );
}
