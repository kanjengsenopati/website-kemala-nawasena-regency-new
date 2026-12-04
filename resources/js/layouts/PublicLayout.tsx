import { useEffect, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Mail, Menu, Phone, X } from 'lucide-react';
import { publicApi, resolveAssetUrl } from '../lib/api';
import { resolveLandingContent } from '../lib/landingContent';
import type { CompanyProfile } from '../types/domain';
import { FloatingWhatsApp } from '../components/public/FloatingWhatsApp';
import { SocialLinksBar } from '../components/public/SocialLinksBar';

export function PublicLayout({ children }: { children: ReactNode }) {
    const [profile, setProfile] = useState<CompanyProfile | null>(null);
    const [mobileOpen, setMobileOpen] = useState(false);
    const location = useLocation();
    const navigate = useNavigate();

    useEffect(() => {
        publicApi.getProfile().then(setProfile).catch(() => {});
    }, []);

    useEffect(() => {
        if (!profile) return;
        if (profile.seo_title) {
            document.title = profile.seo_title;
        }
        if (profile.seo_description) {
            let meta = document.querySelector('meta[name="description"]');
            if (!meta) {
                meta = document.createElement('meta');
                meta.setAttribute('name', 'description');
                document.head.appendChild(meta);
            }
            meta.setAttribute('content', profile.seo_description);
        }
        if (profile.favicon_url) {
            let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
            if (!link) {
                link = document.createElement('link');
                link.rel = 'icon';
                document.head.appendChild(link);
            }
            link.href = resolveAssetUrl(profile.favicon_url);
        }
    }, [profile]);

    const landing = resolveLandingContent(profile);
    const sectionNav = [
        { label: landing.header.nav_hunian, sectionId: 'hunian', fallbackPath: '/hunian' },
        { label: landing.header.nav_tour, sectionId: 'tur-360', fallbackPath: '/' },
        { label: landing.header.nav_lokasi, sectionId: 'lokasi', fallbackPath: '/' },
        { label: landing.header.nav_berita, sectionId: 'berita', fallbackPath: '/' },
    ];

    useEffect(() => {
        setMobileOpen(false);
    }, [location.pathname]);

    const goToSection = (sectionId: string) => {
        setMobileOpen(false);
        if (location.pathname !== '/') {
            navigate('/');
            setTimeout(() => {
                document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
            }, 180);
            return;
        }
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
    };

    return (
        <div className="min-h-screen bg-[#FAF8F4] text-[#1C1B18] flex flex-col">
            {/* Sticky Editorial Header — Vercel Reference Composition */}
            <header className="sticky top-0 z-40 h-16 border-b border-[#E3DDD3] bg-[#FAF8F4]/95 backdrop-blur-sm">
                <div className="mx-auto flex h-full max-w-[1280px] items-center justify-between px-5 md:px-8">
                    <button
                        type="button"
                        onClick={() => {
                            if (location.pathname !== '/') navigate('/');
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="flex items-center gap-3 text-left min-w-0 cursor-pointer"
                    >
                        <img
                            src={resolveAssetUrl(profile?.logo_url, '/assets/production/logo-kemala.png')}
                            alt={`Logo ${profile?.brand_name ?? 'Kemala Nawasena Residence'}`}
                            className="h-8 max-w-[140px] shrink-0 object-contain"
                        />
                        <span className="font-display text-[18px] sm:text-[20px] font-bold leading-none tracking-[-0.02em] text-[#1C1B18] truncate">
                            {profile?.brand_name ?? 'Kemala Nawasena Residence'}
                        </span>
                    </button>

                    {/* 4-Link Centered Navigation */}
                    <nav className="hidden items-center gap-7 lg:flex" aria-label="Navigasi Utama">
                        {sectionNav.map((item) => (
                            <button
                                key={item.sectionId}
                                type="button"
                                onClick={() => goToSection(item.sectionId)}
                                className="text-[14.5px] font-semibold text-[#524E46] transition-colors hover:text-[#1C1B18] hover:underline hover:decoration-[#9A6B3F] hover:underline-offset-8 cursor-pointer"
                            >
                                {item.label}
                            </button>
                        ))}
                    </nav>

                    <div className="hidden items-center gap-2.5 lg:flex">
                        <button
                            type="button"
                            onClick={() => goToSection('kontak')}
                            className="rounded-lg bg-[#9A6B3F] px-4 py-2 text-[13px] font-semibold text-[#FAF8F4] transition hover:bg-[#7D5530] cursor-pointer"
                        >
                            {landing.header.cta_label}
                        </button>
                    </div>

                    <button
                        type="button"
                        onClick={() => setMobileOpen((v) => !v)}
                        className="inline-flex items-center justify-center rounded-lg border border-[#E3DDD3] p-2 text-[#1C1B18] lg:hidden"
                        aria-label="Buka menu navigasi"
                    >
                        {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                    </button>
                </div>

                {/* Mobile Drawer */}
                {mobileOpen && (
                    <div className="border-t border-[#E3DDD3] bg-[#FAF8F4] px-5 py-4 lg:hidden shadow-lg">
                        <div className="flex flex-col gap-2.5">
                            {sectionNav.map((item) => (
                                <button
                                    key={item.sectionId}
                                    type="button"
                                    onClick={() => goToSection(item.sectionId)}
                                    className="py-1.5 text-left text-[15px] font-medium text-[#1C1B18]"
                                >
                                    {item.label}
                                </button>
                            ))}
                            <button
                                type="button"
                                onClick={() => goToSection('kontak')}
                                className="mt-2 rounded-lg bg-[#9A6B3F] px-4 py-2.5 text-[13px] font-semibold text-[#FAF8F4]"
                            >
                                {landing.header.cta_label}
                            </button>
                        </div>
                    </div>
                )}
            </header>

            <main className="flex-1">{children}</main>

            {/* Premium 3-Column Editorial Footer with Email & Social Media */}
            <footer className="border-t border-[#E3DDD3] bg-[#FAF8F4] py-12 text-[#1C1B18]">
                <div className="mx-auto max-w-[1280px] px-5 md:px-8 space-y-8">
                    <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
                        {/* Col 1: Brand, Address, Public Email & Phone */}
                        <div className="md:col-span-5 space-y-2.5">
                            <div className="font-display text-[20px] font-bold tracking-[-0.02em]">
                                {profile?.brand_name ?? 'Kemala Nawasena Residence'}
                            </div>
                            <p className="text-[14px] leading-relaxed text-[#524E46]">
                                {profile?.marketing_gallery_address ?? 'Jl. Merak 74C, Mangunsari, Sidomukti, Kota Salatiga'}
                            </p>
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1 text-[13px]">
                                {profile?.email && (
                                    <a
                                        href={`mailto:${profile.email}`}
                                        className="inline-flex items-center gap-1.5 font-medium text-[#9A6B3F] hover:text-[#1C1B18] transition"
                                    >
                                        <Mail className="h-3.5 w-3.5 shrink-0" />
                                        <span>{profile.email}</span>
                                    </a>
                                )}
                                {profile?.phone && (
                                    <a
                                        href={`tel:${profile.phone}`}
                                        className="inline-flex items-center gap-1.5 font-mono-tech text-[12px] text-[#524E46] hover:text-[#1C1B18] transition"
                                    >
                                        <Phone className="h-3.5 w-3.5 shrink-0 text-[#9A6B3F]" />
                                        <span>{profile.phone}</span>
                                    </a>
                                )}
                            </div>
                        </div>

                        {/* Col 2: Quick Navigation */}
                        <div className="md:col-span-4 space-y-3">
                            <div className="font-mono-tech text-[11px] font-semibold uppercase text-[#9A6B3F]">
                                {landing.footer.nav_heading}
                            </div>
                            <div className="flex flex-wrap gap-x-5 gap-y-2 text-[13px] font-medium text-[#524E46]">
                                <button type="button" onClick={() => goToSection('hunian')} className="hover:text-[#1C1B18] cursor-pointer">{landing.footer.nav_hunian}</button>
                                <button type="button" onClick={() => goToSection('tur-360')} className="hover:text-[#1C1B18] cursor-pointer">{landing.footer.nav_tour}</button>
                                <button type="button" onClick={() => goToSection('lokasi')} className="hover:text-[#1C1B18] cursor-pointer">{landing.footer.nav_lokasi}</button>
                                <button type="button" onClick={() => goToSection('berita')} className="hover:text-[#1C1B18] cursor-pointer">{landing.footer.nav_berita}</button>
                                <button type="button" onClick={() => goToSection('faq')} className="hover:text-[#1C1B18] cursor-pointer">{landing.footer.nav_faq}</button>
                            </div>
                        </div>

                        {/* Col 3: Official Social Media Links */}
                        <div className="md:col-span-3 space-y-3">
                            <div className="font-mono-tech text-[11px] font-semibold uppercase text-[#9A6B3F]">
                                {landing.footer.social_heading}
                            </div>
                            <SocialLinksBar profile={profile} compact />
                            {!profile?.instagram_url &&
                                !profile?.facebook_url &&
                                !profile?.tiktok_url &&
                                !profile?.youtube_url &&
                                !profile?.linkedin_url && (
                                    <p className="text-[12px] text-[#524E46]">
                                        Kanal sosial media dapat diatur di Admin CMS → Pengaturan Profil.
                                    </p>
                                )}
                        </div>
                    </div>

                    <div className="flex flex-col items-center justify-center gap-1.5 border-t border-[#E3DDD3] pt-6 text-center text-[12px] text-[#524E46]">
                        <div className="font-mono-tech text-[11px]">
                            © {new Date().getFullYear()} {profile?.brand_name ?? 'Kemala Nawasena Residence'}
                        </div>
                        {landing.footer.credit_label && (
                            landing.footer.credit_url ? (
                                <a
                                    href={landing.footer.credit_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="font-semibold text-[#9A6B3F] hover:text-[#1C1B18] hover:underline transition"
                                >
                                    {landing.footer.credit_label}
                                </a>
                            ) : (
                                <span className="font-semibold text-[#9A6B3F]">{landing.footer.credit_label}</span>
                            )
                        )}
                    </div>
                </div>
            </footer>

            <FloatingWhatsApp
                phone={profile?.whatsapp ?? profile?.phone}
                brandName={profile?.brand_name}
                label={landing.floating_wa.label}
                messageTemplate={landing.floating_wa.message_template}
            />
        </div>
    );
}
