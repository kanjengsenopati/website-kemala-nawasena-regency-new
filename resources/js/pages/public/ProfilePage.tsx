import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, Compass, ShieldCheck } from 'lucide-react';
import { formatThousands, publicApi, resolveAssetUrl } from '../../lib/api';
import type { CompanyProfile } from '../../types/domain';

export function ProfilePage() {
    const [profile, setProfile] = useState<CompanyProfile | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        publicApi
            .getProfile()
            .then(setProfile)
            .finally(() => setLoading(false));
    }, []);

    if (loading || !profile) {
        return <div className="mx-auto max-w-7xl px-5 py-20 text-[14px] text-[#554F47]">Memuat profil perusahaan...</div>;
    }

    return (
        <div className="mx-auto max-w-7xl px-5 py-14 lg:px-10 lg:py-20 space-y-16">
            <header className="grid grid-cols-1 gap-10 border-b border-[#DDD5C7] pb-14 lg:grid-cols-12 items-end">
                <div className="lg:col-span-7 space-y-4">
                    <span className="inline-flex items-center rounded-full bg-[#9A6B3F]/12 px-3 py-1 text-[12px] font-semibold uppercase tracking-[-0.015em] text-[#9A6B3F]">
                        Profil Pengembang · {profile.company_name}
                    </span>
                    <h1 className="font-display text-[32px] sm:text-[42px] font-extrabold leading-[1.15] tracking-[-0.025em] text-[#1C1B18]">
                        {profile.about_title}
                    </h1>
                    <p className="text-[15.5px] leading-[1.65] text-[#524E46]">{profile.about_summary}</p>
                </div>
                <div className="lg:col-span-5">
                    <div className="border border-[#DDD5C7] bg-[#EFEAE0] p-3">
                        <img
                            src={resolveAssetUrl(profile.hero_image, '/assets/production/hero-entrance.jpeg')}
                            alt={profile.company_name}
                            className="aspect-[16/10] w-full object-cover bg-[#F6F3EC]"
                        />
                    </div>
                </div>
            </header>

            <section className="grid grid-cols-1 gap-8 md:grid-cols-2">
                <div className="border border-[#DDD5C7] bg-[#EFEAE0]/50 p-8 space-y-3">
                    <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[-0.015em] text-[#9A7B4F]">
                        <Compass className="h-4 w-4" />
                        Visi Perusahaan
                    </div>
                    <p className="font-editorial text-2xl leading-snug text-[#1C1B19]">{profile.vision}</p>
                </div>
                <div className="border border-[#DDD5C7] bg-[#EFEAE0]/50 p-8 space-y-3">
                    <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[-0.015em] text-[#9A7B4F]">
                        <Building2 className="h-4 w-4" />
                        Misi Perusahaan
                    </div>
                    <p className="text-[14px] leading-relaxed text-[#3E3A34] whitespace-pre-line">{profile.mission}</p>
                </div>
            </section>

            {profile.philosophy_body && (
                <section className="grid grid-cols-1 gap-8 border-t border-[#DDD5C7] pt-14 lg:grid-cols-12">
                    <div className="lg:col-span-5 space-y-2">
                        <div className="text-[11px] font-bold uppercase tracking-[-0.015em] text-[#9A7B4F]">
                            Filosofi Arsitektur
                        </div>
                        <h2 className="font-editorial text-3xl font-normal text-[#1C1B19]">
                            {profile.philosophy_title ?? 'Kejujuran Material & Iklim Tropis'}
                        </h2>
                    </div>
                    <div className="lg:col-span-7 space-y-5">
                        <p className="text-[15px] leading-relaxed text-[#3E3A34] whitespace-pre-line">
                            {profile.philosophy_body}
                        </p>
                        {profile.principal_architect_quote && (
                            <blockquote className="border-l-2 border-[#9A7B4F] pl-5 py-1">
                                <p className="font-editorial text-xl text-[#1C1B19]">
                                    “{profile.principal_architect_quote}”
                                </p>
                                <footer className="mt-1 text-[12px] text-[#554F47]">
                                    — {profile.principal_architect_name} ({profile.principal_architect_role})
                                </footer>
                            </blockquote>
                        )}
                    </div>
                </section>
            )}

            <section className="border border-[#DDD5C7] bg-[#EFEAE0]/60 p-8">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[-0.015em] text-[#9A7B4F]">
                    <ShieldCheck className="h-4 w-4" />
                    Legalitas & Kapasitas Pengembangan
                </div>
                <div className="mt-6 grid grid-cols-2 gap-6 md:grid-cols-4">
                    <div>
                        <div className="text-[12px] text-[#554F47]">Badan Hukum</div>
                        <div className="mt-1 text-[14px] font-semibold text-[#1C1B19]">
                            {profile.legal_entity_name ?? profile.company_name}
                        </div>
                    </div>
                    <div>
                        <div className="text-[12px] text-[#554F47]">Nomor Induk Berusaha</div>
                        <div className="mt-1 text-[14px] font-semibold tabular-nums text-[#1C1B19]">
                            {profile.nib_number ?? '-'}
                        </div>
                    </div>
                    <div>
                        <div className="text-[12px] text-[#554F47]">Luas Lahan Masterplan</div>
                        <div className="mt-1 text-[14px] font-semibold tabular-nums text-[#1C1B19]">
                            {formatThousands(profile.total_land_area_sqm)} m²
                        </div>
                    </div>
                    <div>
                        <div className="text-[12px] text-[#554F47]">Ruang Terbuka Hijau</div>
                        <div className="mt-1 text-[14px] font-semibold tabular-nums text-[#1C1B19]">
                            {profile.green_ratio_percent}% Kawasan
                        </div>
                    </div>
                </div>
                <div className="mt-8">
                    <Link
                        to="/hunian"
                        className="inline-flex bg-[#1C1B19] px-6 py-3 text-[13px] font-medium text-[#F6F3EC] hover:bg-[#9A7B4F] transition"
                    >
                        Lihat Koleksi Hunian →
                    </Link>
                </div>
            </section>
        </div>
    );
}
