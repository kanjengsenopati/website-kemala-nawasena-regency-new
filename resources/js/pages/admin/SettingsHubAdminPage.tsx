import { useState } from 'react';
import { Award, MapPin, Settings, Sparkles, Users } from 'lucide-react';
import { ProfileAdminPage } from './ProfileAdminPage';
import { MarketingContactsAdminPage } from './MarketingContactsAdminPage';
import { MapPointsAdminPage } from './MapPointsAdminPage';
import { FacilitiesAdminPage } from './FacilitiesAdminPage';
import { TrackRecordAdminPage } from './TrackRecordAdminPage';

type SettingsTab = 'profile' | 'marketing' | 'map' | 'facilities' | 'track';

export function SettingsHubAdminPage({ initialTab = 'profile' }: { initialTab?: SettingsTab }) {
    const [tab, setTab] = useState<SettingsTab>(initialTab);

    return (
        <div className="space-y-6">
            <div className="border-b border-[#E3DDD3] pb-5 space-y-4">
                <div>
                    <div className="font-mono-tech text-[11px] uppercase text-[#9A6B3F]">
                        Sistem & Akses · Pengaturan Terpadu
                    </div>
                    <h1 className="mt-1 font-display text-3xl md:text-4xl font-semibold tracking-tight text-[#1C1B18]">
                        Peta & Pengaturan Situs
                    </h1>
                </div>

                {/* Vercel-Style Horizontal Pill Tab Bar */}
                <div className="flex flex-wrap gap-2">
                    {[
                        { key: 'profile', label: 'Profil, Tampilan & KPR', icon: Settings },
                        { key: 'marketing', label: 'Multi Marketing', icon: Users },
                        { key: 'map', label: 'Titik Peta & Masterplan', icon: MapPin },
                        { key: 'facilities', label: 'Fasilitas Kawasan', icon: Sparkles },
                        { key: 'track', label: 'Rekam Jejak & Award', icon: Award },
                    ].map((t) => {
                        const Icon = t.icon;
                        const active = tab === t.key;
                        return (
                            <button
                                key={t.key}
                                type="button"
                                onClick={() => setTab(t.key as SettingsTab)}
                                className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-[12px] font-semibold transition cursor-pointer ${
                                    active
                                        ? 'border-[#1C1B18] bg-[#1C1B18] text-[#FAF8F4]'
                                        : 'border-[#E3DDD3] bg-white text-[#524E46] hover:border-[#9A6B3F] hover:text-[#1C1B18]'
                                }`}
                            >
                                <Icon className="h-3.5 w-3.5" />
                                {t.label}
                            </button>
                        );
                    })}
                </div>
            </div>

            {tab === 'profile' && <ProfileAdminPage />}
            {tab === 'marketing' && <MarketingContactsAdminPage />}
            {tab === 'map' && <MapPointsAdminPage />}
            {tab === 'facilities' && <FacilitiesAdminPage />}
            {tab === 'track' && <TrackRecordAdminPage />}
        </div>
    );
}
