import { useState } from 'react';
import { Building2, Compass, Home } from 'lucide-react';
import { ClustersAdminPage } from './ClustersAdminPage';
import { UnitTypesAdminPage } from './UnitTypesAdminPage';
import { VirtualToursAdminPage } from './VirtualToursAdminPage';

export function UnitsAndTourAdminPage({ initialTab = 'units' }: { initialTab?: 'units' | 'clusters' | 'tour360' }) {
    const [tab, setTab] = useState<'units' | 'clusters' | 'tour360'>(initialTab);

    return (
        <div className="space-y-6">
            {/* Unified Header & Segmented Tabs */}
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E3DDD3] pb-5">
                <div>
                    <div className="font-mono-tech text-[11px] uppercase text-[#9A6B3F]">
                        Katalog & Konten · Hunian Interaktif
                    </div>
                    <h1 className="mt-1 font-display text-3xl md:text-4xl font-semibold tracking-tight text-[#1C1B18]">
                        Unit & Tur Virtual 360°
                    </h1>
                </div>

                <div className="inline-flex flex-wrap gap-1 rounded-xl border border-[#E3DDD3] bg-[#F2EFE9] p-1">
                    {[
                        { key: 'units', label: 'Tipe Unit', icon: Home },
                        { key: 'clusters', label: 'Klaster Hunian', icon: Building2 },
                        { key: 'tour360', label: 'Ruangan Tur 360°', icon: Compass },
                    ].map((t) => {
                        const Icon = t.icon;
                        const active = tab === t.key;
                        return (
                            <button
                                key={t.key}
                                type="button"
                                onClick={() => setTab(t.key as 'units' | 'clusters' | 'tour360')}
                                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-[12px] font-semibold transition cursor-pointer ${
                                    active
                                        ? 'bg-[#1C1B18] text-[#FAF8F4]'
                                        : 'text-[#524E46] hover:text-[#1C1B18]'
                                }`}
                            >
                                <Icon className="h-3.5 w-3.5" />
                                {t.label}
                            </button>
                        );
                    })}
                </div>
            </div>

            {tab === 'units' && <UnitTypesAdminPage />}
            {tab === 'clusters' && <ClustersAdminPage />}
            {tab === 'tour360' && (
                <div className="space-y-4">
                    <div className="rounded-xl border border-[#9A6B3F]/35 bg-[#FAF8F4] px-4 py-3 text-[12px] text-[#524E46]">
                        <strong className="text-[#1C1B18]">Info Konsolidasi Tur 360° Multi-Lantai:</strong> Pengaturan walkthrough per unit (Teras → Pintu → Ruang Tamu → Tangga Lt. 2 → Halaman Belakang) beserta <strong>Visual Hotspot &amp; Denah Picker</strong> kini dikelola terpusat di tab{' '}
                        <button
                            type="button"
                            onClick={() => setTab('units')}
                            className="font-semibold text-[#9A6B3F] underline cursor-pointer"
                        >
                            Tipe Unit → Edit Unit → Tab Tur 360°
                        </button>
                        . Tabel di bawah ini berfungsi sebagai daftar ruangan fallback global.
                    </div>
                    <VirtualToursAdminPage />
                </div>
            )}
        </div>
    );
}
