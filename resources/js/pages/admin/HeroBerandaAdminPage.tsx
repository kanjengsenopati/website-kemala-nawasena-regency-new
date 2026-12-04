import { useEffect, useState, type FormEvent } from 'react';
import { BarChart3, Sparkles, Upload } from 'lucide-react';
import { adminApi, ApiError, resolveAssetUrl } from '../../lib/api';
import { resolveLandingContent } from '../../lib/landingContent';
import { useFeedback } from '../../context/FeedbackContext';
import type { CompanyProfile, LandingContent } from '../../types/domain';
import { Text } from '../../components/ui/Typography';

type HeroTab = 'hero' | 'kpi';

export function HeroBerandaAdminPage() {
    const { notify } = useFeedback();
    const [form, setForm] = useState<CompanyProfile | null>(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [activeTab, setActiveTab] = useState<HeroTab>('hero');

    useEffect(() => {
        adminApi
            .getProfile()
            .then((profile) => {
                setForm({
                    ...profile,
                    landing_content: resolveLandingContent(profile),
                });
            })
            .finally(() => setLoading(false));
    }, []);

    if (loading || !form) {
        return <Text.Body>Memuat pengaturan Hero &amp; Beranda...</Text.Body>;
    }

    const landing = resolveLandingContent(form);

    const updateField = <K extends keyof CompanyProfile>(key: K, value: CompanyProfile[K]) => {
        setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
    };

    const updateHeroKpi = <K extends keyof LandingContent['hero_kpis']>(
        key: K,
        value: LandingContent['hero_kpis'][K],
    ) => {
        setForm((prev) => {
            if (!prev) return prev;
            const current = resolveLandingContent(prev);
            return {
                ...prev,
                landing_content: {
                    ...current,
                    hero_kpis: {
                        ...current.hero_kpis,
                        [key]: value,
                    },
                },
            };
        });
    };

    const handleUploadHero = async (file: File | undefined) => {
        if (!file) return;
        setUploading(true);
        try {
            const res = await adminApi.uploadMedia(file);
            updateField('hero_image', res.url);
            void notify({
                variant: 'success',
                title: 'Gambar Hero Berhasil Diunggah',
                description: 'Klik Simpan Perubahan Hero untuk menerapkan gambar baru ke halaman beranda.',
            });
        } catch (err) {
            void notify({
                variant: 'error',
                title: 'Gagal Mengunggah Gambar Hero',
                description: err instanceof ApiError ? err.message : 'Pastikan format gambar valid (JPG/PNG/WEBP/SVG).',
            });
        } finally {
            setUploading(false);
        }
    };

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            const currentLanding = resolveLandingContent(form);
            const res = await adminApi.updateProfile({
                hero_eyebrow: form.hero_eyebrow,
                hero_title: form.hero_title,
                hero_subtitle: form.hero_subtitle,
                hero_cta_label: form.hero_cta_label,
                hero_secondary_cta_label: form.hero_secondary_cta_label,
                hero_image: form.hero_image,
                total_units_count: form.total_units_count,
                total_land_area_sqm: form.total_land_area_sqm,
                green_ratio_percent: form.green_ratio_percent,
                landing_content: currentLanding,
            });
            setForm({
                ...res.data,
                landing_content: resolveLandingContent(res.data),
            });
            void notify({
                variant: 'success',
                title: 'Hero & KPI Beranda Tersimpan',
                description: res.message || 'Perubahan konten utama Hero, gambar, dan 3 kartu KPI langsung aktif di beranda.',
            });
        } catch (err) {
            void notify({
                variant: 'error',
                title: 'Gagal Menyimpan Hero & Beranda',
                description: err instanceof ApiError ? err.message : 'Periksa kembali data yang dimasukkan.',
            });
        } finally {
            setSaving(false);
        }
    };

    const inputCls =
        'w-full rounded-xl border border-[#E3DDD3] bg-white px-3.5 py-2.5 text-[14px] text-[#1C1B18] focus:border-[#9A6B3F] focus:outline-none';
    const labelCls = 'mb-1.5 block text-[12px] font-medium text-[#524E46]';

    const tabs: { key: HeroTab; label: string; icon: typeof Sparkles }[] = [
        { key: 'hero', label: 'Konten Utama Hero', icon: Sparkles },
        { key: 'kpi', label: '3 Kartu KPI Hero', icon: BarChart3 },
    ];

    return (
        <div className="space-y-6">
            {/* Unified Header & Horizontal Segmented Tabs */}
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E3DDD3] pb-5">
                <div>
                    <div className="font-mono-tech text-[11px] uppercase text-[#9A6B3F]">
                        Katalog &amp; Konten · Tampilan Utama Beranda
                    </div>
                    <h1 className="mt-1 font-display text-3xl md:text-4xl font-semibold tracking-tight text-[#1C1B18]">
                        Hero &amp; Beranda
                    </h1>
                </div>

                <div className="inline-flex flex-wrap gap-1 rounded-xl border border-[#E3DDD3] bg-[#F2EFE9] p-1">
                    {tabs.map((t) => {
                        const Icon = t.icon;
                        const active = activeTab === t.key;
                        return (
                            <button
                                key={t.key}
                                type="button"
                                onClick={() => setActiveTab(t.key)}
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

            <form onSubmit={handleSubmit} className="rounded-2xl border border-[#9A6B3F] bg-white p-6 space-y-5">
                {/* TAB 1: Konten Utama Hero Beranda */}
                {activeTab === 'hero' && (
                    <div className="space-y-4">
                        <div>
                            <h2 className="font-display text-2xl font-semibold text-[#1C1B18]">Konten Utama Hero Beranda</h2>
                            <p className="mt-0.5 text-xs text-[#666159]">
                                Tampil pertama kali saat pengunjung membuka halaman utama website.
                            </p>
                        </div>
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            <div className="md:col-span-2">
                                <label className={labelCls}>Hero Eyebrow (Badge Atas)</label>
                                <input
                                    className={inputCls}
                                    value={form.hero_eyebrow ?? ''}
                                    onChange={(e) => updateField('hero_eyebrow', e.target.value)}
                                />
                            </div>
                            <div className="md:col-span-2">
                                <label className={labelCls}>Hero Title (Judul Utama Beranda) *</label>
                                <input
                                    className={inputCls}
                                    required
                                    value={form.hero_title}
                                    onChange={(e) => updateField('hero_title', e.target.value)}
                                />
                            </div>
                            <div className="md:col-span-2">
                                <label className={labelCls}>Hero Subtitle *</label>
                                <textarea
                                    className={inputCls}
                                    rows={3}
                                    required
                                    value={form.hero_subtitle}
                                    onChange={(e) => updateField('hero_subtitle', e.target.value)}
                                />
                            </div>
                            <div>
                                <label className={labelCls}>Label Tombol CTA Utama *</label>
                                <input
                                    className={inputCls}
                                    required
                                    value={form.hero_cta_label}
                                    onChange={(e) => updateField('hero_cta_label', e.target.value)}
                                />
                            </div>
                            <div>
                                <label className={labelCls}>Label Tombol CTA Sekunder (Tur 360°)</label>
                                <input
                                    className={inputCls}
                                    value={form.hero_secondary_cta_label ?? ''}
                                    onChange={(e) => updateField('hero_secondary_cta_label', e.target.value)}
                                />
                            </div>
                        </div>

                        <div>
                            <label className={labelCls}>Gambar Hero</label>
                            <div className="rounded-xl border border-[#E3DDD3] bg-[#FAF8F4] p-4 flex flex-col md:flex-row md:items-center gap-4">
                                <img
                                    src={resolveAssetUrl(form.hero_image, '/assets/production/hero-entrance.jpeg')}
                                    alt="Hero"
                                    className="w-full md:w-48 aspect-[16/10] rounded-lg object-cover border border-[#E3DDD3] bg-[#EFECE6] shrink-0"
                                />
                                <div className="flex-1 space-y-2 min-w-0">
                                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#9A6B3F] hover:bg-[#7D5530] px-3 py-1.5 text-xs font-semibold text-white transition">
                                        <Upload className="h-3.5 w-3.5" /> {uploading ? 'Mengunggah...' : 'Ganti Gambar Hero'}
                                        <input
                                            type="file"
                                            accept="image/*"
                                            className="hidden"
                                            onChange={(e) => {
                                                const f = e.target.files?.[0];
                                                e.currentTarget.value = '';
                                                void handleUploadHero(f);
                                            }}
                                        />
                                    </label>
                                    <input
                                        className={`${inputCls} font-mono-tech text-xs`}
                                        value={form.hero_image ?? ''}
                                        onChange={(e) => updateField('hero_image', e.target.value)}
                                    />
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* TAB 2: 3 Kartu KPI di Bawah Hero */}
                {activeTab === 'kpi' && (
                    <div className="space-y-4">
                        <div>
                            <h2 className="font-display text-2xl font-semibold text-[#1C1B18]">3 Kartu KPI di Bawah Hero</h2>
                            <p className="mt-0.5 text-xs text-[#666159]">
                                Atur angka utama, judul, satuan, dan deskripsi untuk 3 metrik unggulan di bawah Hero.
                            </p>
                        </div>
                        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                            <div className="rounded-xl border border-[#E3DDD3] bg-[#FAF8F4]/70 p-4 space-y-2.5">
                                <div className="font-mono-tech text-[10px] uppercase text-[#9A6B3F]">KPI 1 — Jumlah Unit</div>
                                <div>
                                    <label className={labelCls}>Judul KPI</label>
                                    <input
                                        className={inputCls}
                                        value={landing.hero_kpis.units_title}
                                        onChange={(e) => updateHeroKpi('units_title', e.target.value)}
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                    <div>
                                        <label className={labelCls}>Total Unit</label>
                                        <input
                                            className={`${inputCls} font-mono-tech`}
                                            type="number"
                                            min={1}
                                            value={form.total_units_count}
                                            onChange={(e) => updateField('total_units_count', Number(e.target.value))}
                                        />
                                    </div>
                                    <div>
                                        <label className={labelCls}>Satuan</label>
                                        <input
                                            className={inputCls}
                                            value={landing.hero_kpis.units_suffix}
                                            onChange={(e) => updateHeroKpi('units_suffix', e.target.value)}
                                        />
                                    </div>
                                </div>
                                <div>
                                    <label className={labelCls}>Deskripsi</label>
                                    <textarea
                                        className={inputCls}
                                        rows={3}
                                        value={landing.hero_kpis.units_description}
                                        onChange={(e) => updateHeroKpi('units_description', e.target.value)}
                                    />
                                </div>
                            </div>

                            <div className="rounded-xl border border-[#E3DDD3] bg-[#FAF8F4]/70 p-4 space-y-2.5">
                                <div className="font-mono-tech text-[10px] uppercase text-[#9A6B3F]">KPI 2 — Luas Lahan</div>
                                <div>
                                    <label className={labelCls}>Judul KPI</label>
                                    <input
                                        className={inputCls}
                                        value={landing.hero_kpis.land_title}
                                        onChange={(e) => updateHeroKpi('land_title', e.target.value)}
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                    <div>
                                        <label className={labelCls}>Luas (m²)</label>
                                        <input
                                            className={`${inputCls} font-mono-tech`}
                                            type="number"
                                            min={100}
                                            value={form.total_land_area_sqm}
                                            onChange={(e) => updateField('total_land_area_sqm', Number(e.target.value))}
                                        />
                                    </div>
                                    <div>
                                        <label className={labelCls}>Satuan</label>
                                        <input
                                            className={inputCls}
                                            value={landing.hero_kpis.land_suffix}
                                            onChange={(e) => updateHeroKpi('land_suffix', e.target.value)}
                                        />
                                    </div>
                                </div>
                                <div>
                                    <label className={labelCls}>Deskripsi</label>
                                    <textarea
                                        className={inputCls}
                                        rows={3}
                                        value={landing.hero_kpis.land_description}
                                        onChange={(e) => updateHeroKpi('land_description', e.target.value)}
                                    />
                                </div>
                            </div>

                            <div className="rounded-xl border border-[#E3DDD3] bg-[#FAF8F4]/70 p-4 space-y-2.5">
                                <div className="font-mono-tech text-[10px] uppercase text-[#9A6B3F]">KPI 3 — Area Hijau</div>
                                <div>
                                    <label className={labelCls}>Judul KPI</label>
                                    <input
                                        className={inputCls}
                                        value={landing.hero_kpis.green_title}
                                        onChange={(e) => updateHeroKpi('green_title', e.target.value)}
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                    <div>
                                        <label className={labelCls}>Rasio (%)</label>
                                        <input
                                            className={`${inputCls} font-mono-tech`}
                                            type="number"
                                            min={0}
                                            max={100}
                                            value={form.green_ratio_percent}
                                            onChange={(e) => updateField('green_ratio_percent', Number(e.target.value))}
                                        />
                                    </div>
                                    <div>
                                        <label className={labelCls}>Satuan</label>
                                        <input
                                            className={inputCls}
                                            value={landing.hero_kpis.green_suffix}
                                            onChange={(e) => updateHeroKpi('green_suffix', e.target.value)}
                                        />
                                    </div>
                                </div>
                                <div>
                                    <label className={labelCls}>Deskripsi</label>
                                    <textarea
                                        className={inputCls}
                                        rows={3}
                                        value={landing.hero_kpis.green_description}
                                        onChange={(e) => updateHeroKpi('green_description', e.target.value)}
                                    />
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* Footer Save Bar */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-[#E3DDD3]">
                    <p className="font-mono-tech text-[11px] text-[#666159]">
                        Perubahan di kedua tab (Konten Hero &amp; 3 Kartu KPI) disimpan sekaligus.
                    </p>
                    <button
                        type="submit"
                        disabled={saving}
                        className="px-5 py-2 text-xs font-semibold bg-[#9A6B3F] hover:bg-[#7D5530] text-white rounded-lg disabled:opacity-50 whitespace-nowrap transition cursor-pointer"
                    >
                        {saving ? 'Menyimpan...' : 'Simpan Perubahan Hero'}
                    </button>
                </div>
            </form>
        </div>
    );
}
