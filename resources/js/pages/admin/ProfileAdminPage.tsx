import { useEffect, useState, type FormEvent } from 'react';
import { Calculator, Info, MapPin, RotateCcw, Sparkles, Upload } from 'lucide-react';
import { adminApi, ApiError, formatRupiah, resolveAssetUrl } from '../../lib/api';
import {
    DEFAULT_GOOGLE_MAPS_LAT,
    DEFAULT_GOOGLE_MAPS_LNG,
    DEFAULT_GOOGLE_MAPS_ZOOM,
    DEFAULT_LANDING_CONTENT,
    resolveLandingContent,
} from '../../lib/landingContent';
import { useFeedback } from '../../context/FeedbackContext';
import type { CompanyProfile, LandingContent } from '../../types/domain';
import { Text } from '../../components/ui/Typography';

type ProfileTab = 'hero' | 'about' | 'contact' | 'kpr';

export function ProfileAdminPage() {
    const { notify, confirm } = useFeedback();
    const [form, setForm] = useState<CompanyProfile | null>(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [uploadingKey, setUploadingKey] = useState<string | null>(null);
    const [tab, setTab] = useState<ProfileTab>('hero');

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
        return <Text.Body>Memuat profil perusahaan...</Text.Body>;
    }

    const landing = resolveLandingContent(form);

    const updateField = <K extends keyof CompanyProfile>(key: K, value: CompanyProfile[K]) => {
        setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
    };

    const updateLanding = <S extends keyof LandingContent, K extends keyof LandingContent[S]>(
        section: S,
        key: K,
        value: LandingContent[S][K],
    ) => {
        setForm((prev) => {
            if (!prev) return prev;
            const current = resolveLandingContent(prev);
            return {
                ...prev,
                landing_content: {
                    ...current,
                    [section]: {
                        ...current[section],
                        [key]: value,
                    },
                },
            };
        });
    };

    const handleUploadAsset = async (
        field: 'hero_image' | 'logo_url' | 'favicon_url',
        file: File | undefined,
        label: string,
    ) => {
        if (!file) return;
        setUploadingKey(field);
        try {
            const res = await adminApi.uploadMedia(file);
            updateField(field, res.url);
            void notify({
                variant: 'success',
                title: `${label} Berhasil Diunggah`,
                description: 'Klik Simpan Pengaturan untuk menerapkan gambar baru ke halaman publik.',
            });
        } catch (err) {
            void notify({
                variant: 'error',
                title: `Gagal Mengunggah ${label}`,
                description: err instanceof ApiError ? err.message : 'Pastikan format gambar valid (JPG/PNG/WEBP/SVG/ICO).',
            });
        } finally {
            setUploadingKey(null);
        }
    };

    const handleResetLandingDefaults = async () => {
        const ok = await confirm({
            title: 'Reset Semua Teks Landing Page ke Default?',
            description:
                'Seluruh judul section, KPI, label tombol, navigasi, footer, dan template pesan akan dikembalikan ke teks bawaan. Klik Simpan Pengaturan setelahnya untuk menyimpan ke server.',
            confirmLabel: 'Ya, Reset ke Default',
            cancelLabel: 'Batal',
            variant: 'warning',
        });
        if (!ok) return;
        setForm((prev) =>
            prev
                ? {
                      ...prev,
                      landing_content: structuredClone(DEFAULT_LANDING_CONTENT),
                  }
                : prev,
        );
        void notify({
            variant: 'success',
            title: 'Teks Dikembalikan ke Default',
            description: 'Klik Simpan Pengaturan untuk menerapkan hasil reset ke website publik.',
        });
    };

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            const payload: Partial<CompanyProfile> = {
                ...form,
                landing_content: resolveLandingContent(form),
            };
            const res = await adminApi.updateProfile(payload);
            setForm({
                ...res.data,
                landing_content: resolveLandingContent(res.data),
            });
            void notify({
                variant: 'success',
                title: 'Profil & Pengaturan Tersimpan',
                description: res.message || 'Perubahan profil, konten landing page, peta, dan KPR langsung aktif di website publik.',
            });
        } catch (err) {
            void notify({
                variant: 'error',
                title: 'Gagal Menyimpan Profil',
                description: err instanceof ApiError ? err.message : 'Periksa kembali data yang dimasukkan.',
            });
        } finally {
            setSaving(false);
        }
    };

    const inputCls =
        'w-full rounded-xl border border-[#E3DDD3] bg-white px-3.5 py-2.5 text-[14px] text-[#1C1B18] focus:border-[#9A6B3F] focus:outline-none';
    const labelCls = 'mb-1.5 block text-[12px] font-medium text-[#524E46]';
    const cardCls = 'rounded-2xl border border-[#E3DDD3] bg-[#FAF8F4]/70 p-4 space-y-4';

    const tabs: { key: ProfileTab; label: string; icon: typeof Info }[] = [
        { key: 'hero', label: 'Identitas & Hero', icon: Sparkles },
        { key: 'about', label: 'Tentang & Teks Section', icon: Info },
        { key: 'contact', label: 'Kontak, Peta & WA', icon: MapPin },
        { key: 'kpr', label: 'Tampilan, Footer & KPR', icon: Calculator },
    ];

    // KPR live preview
    const samplePrice = 1279000000;
    const dpPct = form.kpr_default_dp ?? 20;
    const rate = form.kpr_interest_rate ?? 5.0;
    const tenor = form.kpr_default_tenor ?? 15;
    const principal = samplePrice * (1 - dpPct / 100);
    const r = rate / 100 / 12;
    const n = tenor * 12;
    const monthly = r === 0 ? principal / n : (principal * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
    const fmt = (v: number) => formatRupiah(Math.round(v));

    const highlightsText = (landing.kpr_modal.default_highlights ?? []).join('\n');

    return (
        <form onSubmit={handleSubmit} className="rounded-2xl border border-[#9A6B3F] bg-white p-6 space-y-5">
            <div className="min-w-0">
                <h2 className="font-display text-2xl font-semibold text-[#1C1B18]">Profil, Tampilan & KPR</h2>
                <p className="mt-0.5 text-xs text-[#666159]">
                    Kelola identitas brand, SEO, logo/favicon, hero &amp; KPI, teks seluruh section landing page, peta Google Maps, template WhatsApp, footer, dan simulator KPR.
                </p>
            </div>

            {/* Segmented Tabs */}
            <div className="flex overflow-x-auto gap-1 rounded-xl border border-[#E3DDD3] bg-[#F2EFE9] p-1">
                {tabs.map((t) => {
                    const Icon = t.icon;
                    const active = tab === t.key;
                    return (
                        <button
                            key={t.key}
                            type="button"
                            onClick={() => setTab(t.key)}
                            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                                active ? 'bg-[#1C1B18] text-[#FAF8F4]' : 'text-[#524E46] hover:text-[#1C1B18]'
                            }`}
                        >
                            <Icon className="h-3.5 w-3.5" />
                            {t.label}
                        </button>
                    );
                })}
            </div>

            {/* TAB 1: IDENTITAS, SEO, LOGO/FAVICON, HERO & KPI */}
            {tab === 'hero' && (
                <div className="space-y-5">
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div>
                            <label className={labelCls}>Nama Brand *</label>
                            <input className={inputCls} required value={form.brand_name} onChange={(e) => updateField('brand_name', e.target.value)} />
                        </div>
                        <div>
                            <label className={labelCls}>Nama Perusahaan *</label>
                            <input className={inputCls} required value={form.company_name} onChange={(e) => updateField('company_name', e.target.value)} />
                        </div>
                    </div>

                    {/* Logo & Favicon Upload */}
                    <div className={cardCls}>
                        <div>
                            <h3 className="text-xs font-semibold text-[#1C1B18]">Logo Header &amp; Favicon Browser</h3>
                            <p className="mt-0.5 text-[11px] text-[#524E46]">
                                Unggah logo resmi untuk header landing page dan favicon untuk tab browser (PNG/SVG/WEBP/ICO).
                            </p>
                        </div>
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            <div className="rounded-xl border border-[#E3DDD3] bg-white p-3.5 flex items-center gap-3.5">
                                <img
                                    src={resolveAssetUrl(form.logo_url, '/assets/production/logo-kemala.png')}
                                    alt="Logo Header"
                                    className="h-12 w-24 rounded-lg border border-[#E3DDD3] bg-[#FAF8F4] object-contain p-1.5 shrink-0"
                                />
                                <div className="flex-1 space-y-2 min-w-0">
                                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#9A6B3F] hover:bg-[#7D5530] px-3 py-1.5 text-xs font-semibold text-white transition">
                                        <Upload className="h-3.5 w-3.5" />
                                        {uploadingKey === 'logo_url' ? 'Mengunggah...' : 'Ganti Logo'}
                                        <input
                                            type="file"
                                            accept="image/*,.svg"
                                            className="hidden"
                                            onChange={(e) => {
                                                const f = e.target.files?.[0];
                                                e.currentTarget.value = '';
                                                void handleUploadAsset('logo_url', f, 'Logo');
                                            }}
                                        />
                                    </label>
                                    <input
                                        className={`${inputCls} font-mono-tech text-xs`}
                                        placeholder="/assets/production/logo-kemala.png"
                                        value={form.logo_url ?? ''}
                                        onChange={(e) => updateField('logo_url', e.target.value)}
                                    />
                                </div>
                            </div>

                            <div className="rounded-xl border border-[#E3DDD3] bg-white p-3.5 flex items-center gap-3.5">
                                <img
                                    src={resolveAssetUrl(form.favicon_url, '/assets/production/logo-kemala.png')}
                                    alt="Favicon"
                                    className="h-12 w-12 rounded-lg border border-[#E3DDD3] bg-[#FAF8F4] object-contain p-1.5 shrink-0"
                                />
                                <div className="flex-1 space-y-2 min-w-0">
                                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#1C1B18] hover:bg-[#9A6B3F] px-3 py-1.5 text-xs font-semibold text-white transition">
                                        <Upload className="h-3.5 w-3.5" />
                                        {uploadingKey === 'favicon_url' ? 'Mengunggah...' : 'Ganti Favicon'}
                                        <input
                                            type="file"
                                            accept="image/*,.ico,.svg"
                                            className="hidden"
                                            onChange={(e) => {
                                                const f = e.target.files?.[0];
                                                e.currentTarget.value = '';
                                                void handleUploadAsset('favicon_url', f, 'Favicon');
                                            }}
                                        />
                                    </label>
                                    <input
                                        className={`${inputCls} font-mono-tech text-xs`}
                                        placeholder="/assets/production/logo-kemala.png"
                                        value={form.favicon_url ?? ''}
                                        onChange={(e) => updateField('favicon_url', e.target.value)}
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* SEO Meta */}
                    <div className={cardCls}>
                        <div>
                            <h3 className="text-xs font-semibold text-[#1C1B18]">SEO Meta (Judul Tab Browser &amp; Deskripsi Google)</h3>
                        </div>
                        <div className="grid grid-cols-1 gap-3.5">
                            <div>
                                <label className={labelCls}>SEO Title (&lt;title&gt;)</label>
                                <input
                                    className={inputCls}
                                    placeholder="Kemala Nawasena Residence — Hunian Tropis Modern di Salatiga, Jawa Tengah"
                                    value={form.seo_title ?? ''}
                                    onChange={(e) => updateField('seo_title', e.target.value)}
                                />
                            </div>
                            <div>
                                <label className={labelCls}>SEO Meta Description</label>
                                <textarea
                                    className={inputCls}
                                    rows={2}
                                    placeholder="Deskripsi singkat situs untuk hasil pencarian Google & preview tautan..."
                                    value={form.seo_description ?? ''}
                                    onChange={(e) => updateField('seo_description', e.target.value)}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Hero Content */}
                    <div className={cardCls}>
                        <div>
                            <h3 className="text-xs font-semibold text-[#1C1B18]">Konten Utama Hero Beranda</h3>
                        </div>
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            <div className="md:col-span-2">
                                <label className={labelCls}>Hero Eyebrow (Badge Atas)</label>
                                <input className={inputCls} value={form.hero_eyebrow ?? ''} onChange={(e) => updateField('hero_eyebrow', e.target.value)} />
                            </div>
                            <div className="md:col-span-2">
                                <label className={labelCls}>Hero Title (Judul Utama Beranda) *</label>
                                <input className={inputCls} required value={form.hero_title} onChange={(e) => updateField('hero_title', e.target.value)} />
                            </div>
                            <div className="md:col-span-2">
                                <label className={labelCls}>Hero Subtitle *</label>
                                <textarea className={inputCls} rows={2} required value={form.hero_subtitle} onChange={(e) => updateField('hero_subtitle', e.target.value)} />
                            </div>
                            <div>
                                <label className={labelCls}>Label Tombol CTA Utama *</label>
                                <input className={inputCls} required value={form.hero_cta_label} onChange={(e) => updateField('hero_cta_label', e.target.value)} />
                            </div>
                            <div>
                                <label className={labelCls}>Label Tombol CTA Sekunder (Tur 360°)</label>
                                <input className={inputCls} value={form.hero_secondary_cta_label ?? ''} onChange={(e) => updateField('hero_secondary_cta_label', e.target.value)} />
                            </div>
                        </div>

                        <div>
                            <label className={labelCls}>Gambar Hero</label>
                            <div className="rounded-xl border border-[#E3DDD3] bg-white p-4 flex flex-col md:flex-row md:items-center gap-4">
                                <img
                                    src={resolveAssetUrl(form.hero_image, '/assets/production/hero-entrance.jpeg')}
                                    alt="Hero"
                                    className="w-full md:w-44 aspect-[16/10] rounded-lg object-cover border border-[#E3DDD3] bg-[#EFECE6] shrink-0"
                                />
                                <div className="flex-1 space-y-2 min-w-0">
                                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#9A6B3F] hover:bg-[#7D5530] px-3 py-1.5 text-xs font-semibold text-white transition">
                                        <Upload className="h-3.5 w-3.5" /> {uploadingKey === 'hero_image' ? 'Mengunggah...' : 'Ganti Gambar'}
                                        <input
                                            type="file"
                                            accept="image/*"
                                            className="hidden"
                                            onChange={(e) => {
                                                const f = e.target.files?.[0];
                                                e.currentTarget.value = '';
                                                void handleUploadAsset('hero_image', f, 'Gambar Hero');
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

                    {/* 3-Column Hero KPI Strip */}
                    <div className={cardCls}>
                        <div>
                            <h3 className="text-xs font-semibold text-[#1C1B18]">3 Kartu KPI di Bawah Hero</h3>
                            <p className="mt-0.5 text-[11px] text-[#524E46]">
                                Atur angka utama, judul, satuan, dan deskripsi untuk 3 metrik unggulan di bawah Hero.
                            </p>
                        </div>
                        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                            {/* KPI 1 */}
                            <div className="rounded-xl border border-[#E3DDD3] bg-white p-3.5 space-y-2.5">
                                <div className="font-mono-tech text-[10px] uppercase text-[#9A6B3F]">KPI 1 — Jumlah Unit</div>
                                <div>
                                    <label className={labelCls}>Judul KPI</label>
                                    <input className={inputCls} value={landing.hero_kpis.units_title} onChange={(e) => updateLanding('hero_kpis', 'units_title', e.target.value)} />
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                    <div>
                                        <label className={labelCls}>Total Unit</label>
                                        <input className={`${inputCls} font-mono-tech`} type="number" min={1} value={form.total_units_count} onChange={(e) => updateField('total_units_count', Number(e.target.value))} />
                                    </div>
                                    <div>
                                        <label className={labelCls}>Satuan</label>
                                        <input className={inputCls} value={landing.hero_kpis.units_suffix} onChange={(e) => updateLanding('hero_kpis', 'units_suffix', e.target.value)} />
                                    </div>
                                </div>
                                <div>
                                    <label className={labelCls}>Deskripsi</label>
                                    <textarea className={inputCls} rows={2} value={landing.hero_kpis.units_description} onChange={(e) => updateLanding('hero_kpis', 'units_description', e.target.value)} />
                                </div>
                            </div>

                            {/* KPI 2 */}
                            <div className="rounded-xl border border-[#E3DDD3] bg-white p-3.5 space-y-2.5">
                                <div className="font-mono-tech text-[10px] uppercase text-[#9A6B3F]">KPI 2 — Luas Lahan</div>
                                <div>
                                    <label className={labelCls}>Judul KPI</label>
                                    <input className={inputCls} value={landing.hero_kpis.land_title} onChange={(e) => updateLanding('hero_kpis', 'land_title', e.target.value)} />
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                    <div>
                                        <label className={labelCls}>Luas (m²)</label>
                                        <input className={`${inputCls} font-mono-tech`} type="number" min={100} value={form.total_land_area_sqm} onChange={(e) => updateField('total_land_area_sqm', Number(e.target.value))} />
                                    </div>
                                    <div>
                                        <label className={labelCls}>Satuan</label>
                                        <input className={inputCls} value={landing.hero_kpis.land_suffix} onChange={(e) => updateLanding('hero_kpis', 'land_suffix', e.target.value)} />
                                    </div>
                                </div>
                                <div>
                                    <label className={labelCls}>Deskripsi</label>
                                    <textarea className={inputCls} rows={2} value={landing.hero_kpis.land_description} onChange={(e) => updateLanding('hero_kpis', 'land_description', e.target.value)} />
                                </div>
                            </div>

                            {/* KPI 3 */}
                            <div className="rounded-xl border border-[#E3DDD3] bg-white p-3.5 space-y-2.5">
                                <div className="font-mono-tech text-[10px] uppercase text-[#9A6B3F]">KPI 3 — Area Hijau</div>
                                <div>
                                    <label className={labelCls}>Judul KPI</label>
                                    <input className={inputCls} value={landing.hero_kpis.green_title} onChange={(e) => updateLanding('hero_kpis', 'green_title', e.target.value)} />
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                    <div>
                                        <label className={labelCls}>Rasio (%)</label>
                                        <input className={`${inputCls} font-mono-tech`} type="number" min={0} max={100} value={form.green_ratio_percent} onChange={(e) => updateField('green_ratio_percent', Number(e.target.value))} />
                                    </div>
                                    <div>
                                        <label className={labelCls}>Satuan</label>
                                        <input className={inputCls} value={landing.hero_kpis.green_suffix} onChange={(e) => updateLanding('hero_kpis', 'green_suffix', e.target.value)} />
                                    </div>
                                </div>
                                <div>
                                    <label className={labelCls}>Deskripsi</label>
                                    <textarea className={inputCls} rows={2} value={landing.hero_kpis.green_description} onChange={(e) => updateLanding('hero_kpis', 'green_description', e.target.value)} />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* TAB 2: TENTANG, VISI/MISI & TEKS SECTION LANDING PAGE */}
            {tab === 'about' && (
                <div className="space-y-5">
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div>
                            <label className={labelCls}>Tagline *</label>
                            <input className={inputCls} required value={form.tagline} onChange={(e) => updateField('tagline', e.target.value)} />
                        </div>
                        <div>
                            <label className={labelCls}>Judul Bagian Tentang *</label>
                            <input className={inputCls} required value={form.about_title} onChange={(e) => updateField('about_title', e.target.value)} />
                        </div>
                        <div className="md:col-span-2">
                            <label className={labelCls}>Ringkasan Tentang Perusahaan *</label>
                            <textarea className={inputCls} rows={3} required value={form.about_summary} onChange={(e) => updateField('about_summary', e.target.value)} />
                        </div>
                        <div>
                            <label className={labelCls}>Visi *</label>
                            <textarea className={inputCls} rows={3} required value={form.vision} onChange={(e) => updateField('vision', e.target.value)} />
                        </div>
                        <div>
                            <label className={labelCls}>Misi *</label>
                            <textarea className={inputCls} rows={3} required value={form.mission} onChange={(e) => updateField('mission', e.target.value)} />
                        </div>
                    </div>

                    {/* Section 01-06 Headings */}
                    <div className={cardCls}>
                        <div>
                            <h3 className="text-xs font-semibold text-[#1C1B18]">Judul &amp; Label Badge Setiap Section Landing Page</h3>
                            <p className="mt-0.5 text-[11px] text-[#524E46]">
                                Semua badge eyebrow dan judul utama di setiap section landing page dapat diubah langsung di sini.
                            </p>
                        </div>
                        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                            <div>
                                <label className={labelCls}>Section 01 — Badge Hunian</label>
                                <input className={inputCls} value={landing.sections.hunian_eyebrow} onChange={(e) => updateLanding('sections', 'hunian_eyebrow', e.target.value)} />
                            </div>
                            <div>
                                <label className={labelCls}>Section 01 — Judul Hunian</label>
                                <input className={inputCls} value={landing.sections.hunian_title} onChange={(e) => updateLanding('sections', 'hunian_title', e.target.value)} />
                            </div>

                            <div>
                                <label className={labelCls}>Galeri — Badge</label>
                                <input className={inputCls} value={landing.sections.galeri_eyebrow} onChange={(e) => updateLanding('sections', 'galeri_eyebrow', e.target.value)} />
                            </div>
                            <div>
                                <label className={labelCls}>Galeri — Judul</label>
                                <input className={inputCls} value={landing.sections.galeri_title} onChange={(e) => updateLanding('sections', 'galeri_title', e.target.value)} />
                            </div>

                            <div>
                                <label className={labelCls}>Section 02 — Badge Tur 360°</label>
                                <input className={inputCls} value={landing.sections.tour_eyebrow} onChange={(e) => updateLanding('sections', 'tour_eyebrow', e.target.value)} />
                            </div>
                            <div>
                                <label className={labelCls}>Section 02 — Judul Tur 360°</label>
                                <input className={inputCls} value={landing.sections.tour_title} onChange={(e) => updateLanding('sections', 'tour_title', e.target.value)} />
                            </div>

                            <div>
                                <label className={labelCls}>Section 03 — Badge Lokasi</label>
                                <input className={inputCls} value={landing.sections.lokasi_eyebrow} onChange={(e) => updateLanding('sections', 'lokasi_eyebrow', e.target.value)} />
                            </div>
                            <div>
                                <label className={labelCls}>Section 03 — Judul Lokasi</label>
                                <input className={inputCls} value={landing.sections.lokasi_title} onChange={(e) => updateLanding('sections', 'lokasi_title', e.target.value)} />
                            </div>

                            <div>
                                <label className={labelCls}>Section 04 — Badge Berita / Jurnal</label>
                                <input className={inputCls} value={landing.sections.berita_eyebrow} onChange={(e) => updateLanding('sections', 'berita_eyebrow', e.target.value)} />
                            </div>
                            <div>
                                <label className={labelCls}>Section 04 — Judul Berita / Jurnal</label>
                                <input className={inputCls} value={landing.sections.berita_title} onChange={(e) => updateLanding('sections', 'berita_title', e.target.value)} />
                            </div>

                            <div>
                                <label className={labelCls}>Section 06 — Badge Kontak</label>
                                <input className={inputCls} value={landing.sections.kontak_eyebrow} onChange={(e) => updateLanding('sections', 'kontak_eyebrow', e.target.value)} />
                            </div>
                            <div>
                                <label className={labelCls}>Section 06 — Judul Kontak</label>
                                <input className={inputCls} value={landing.sections.kontak_title} onChange={(e) => updateLanding('sections', 'kontak_title', e.target.value)} />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3 border-t border-[#E3DDD3] pt-3.5">
                            <div>
                                <label className={labelCls}>Jurnal — Placeholder Cari</label>
                                <input className={inputCls} value={landing.journal.search_placeholder} onChange={(e) => updateLanding('journal', 'search_placeholder', e.target.value)} />
                            </div>
                            <div>
                                <label className={labelCls}>Jurnal — Label Tombol Baca</label>
                                <input className={inputCls} value={landing.journal.read_more_label} onChange={(e) => updateLanding('journal', 'read_more_label', e.target.value)} />
                            </div>
                            <div>
                                <label className={labelCls}>Kontak — Subjudul Tim Marketing</label>
                                <input className={inputCls} value={landing.sections.kontak_marketing_heading} onChange={(e) => updateLanding('sections', 'kontak_marketing_heading', e.target.value)} />
                            </div>
                        </div>
                    </div>

                    {/* Section 05 FAQ & Left CTA Card */}
                    <div className={cardCls}>
                        <div>
                            <h3 className="text-xs font-semibold text-[#1C1B18]">Section 05 — FAQ &amp; Kartu CTA Kiri</h3>
                        </div>
                        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                            <div>
                                <label className={labelCls}>Badge FAQ</label>
                                <input className={inputCls} value={landing.faq.eyebrow} onChange={(e) => updateLanding('faq', 'eyebrow', e.target.value)} />
                            </div>
                            <div>
                                <label className={labelCls}>Judul FAQ</label>
                                <input className={inputCls} value={landing.faq.title} onChange={(e) => updateLanding('faq', 'title', e.target.value)} />
                            </div>
                            <div className="md:col-span-2">
                                <label className={labelCls}>Subjudul FAQ</label>
                                <textarea className={inputCls} rows={2} value={landing.faq.subtitle} onChange={(e) => updateLanding('faq', 'subtitle', e.target.value)} />
                            </div>
                            <div>
                                <label className={labelCls}>Placeholder Cari FAQ</label>
                                <input className={inputCls} value={landing.faq.search_placeholder} onChange={(e) => updateLanding('faq', 'search_placeholder', e.target.value)} />
                            </div>
                            <div>
                                <label className={labelCls}>Judul Kartu CTA FAQ</label>
                                <input className={inputCls} value={landing.faq.cta_title} onChange={(e) => updateLanding('faq', 'cta_title', e.target.value)} />
                            </div>
                            <div className="md:col-span-2">
                                <label className={labelCls}>Deskripsi Kartu CTA FAQ</label>
                                <textarea className={inputCls} rows={2} value={landing.faq.cta_description} onChange={(e) => updateLanding('faq', 'cta_description', e.target.value)} />
                            </div>
                            <div>
                                <label className={labelCls}>Tombol CTA Survei</label>
                                <input className={inputCls} value={landing.faq.cta_schedule_label} onChange={(e) => updateLanding('faq', 'cta_schedule_label', e.target.value)} />
                            </div>
                            <div>
                                <label className={labelCls}>Tombol CTA WhatsApp</label>
                                <input className={inputCls} value={landing.faq.cta_whatsapp_label} onChange={(e) => updateLanding('faq', 'cta_whatsapp_label', e.target.value)} />
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* TAB 3: KONTAK, ALAMAT, GOOGLE MAPS, WHATSAPP, FORM & SOSMED */}
            {tab === 'contact' && (
                <div className="space-y-5">
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                        <div>
                            <label className={labelCls}>Telepon *</label>
                            <input className={`${inputCls} font-mono-tech`} required value={form.phone} onChange={(e) => updateField('phone', e.target.value)} />
                        </div>
                        <div>
                            <label className={labelCls}>WhatsApp</label>
                            <input className={`${inputCls} font-mono-tech`} value={form.whatsapp ?? ''} onChange={(e) => updateField('whatsapp', e.target.value)} />
                        </div>
                        <div>
                            <label className={labelCls}>Email Publik * (Tampil di Footer &amp; Detail Artikel)</label>
                            <input className={inputCls} type="email" required value={form.email} onChange={(e) => updateField('email', e.target.value)} />
                        </div>
                        <div className="md:col-span-3">
                            <label className={labelCls}>Alamat Kantor *</label>
                            <input className={inputCls} required value={form.office_address} onChange={(e) => updateField('office_address', e.target.value)} />
                        </div>
                        <div className="md:col-span-2">
                            <label className={labelCls}>Alamat Marketing Gallery</label>
                            <input className={inputCls} value={form.marketing_gallery_address ?? ''} onChange={(e) => updateField('marketing_gallery_address', e.target.value)} />
                        </div>
                        <div>
                            <label className={labelCls}>Jam Operasional Marketing</label>
                            <input className={inputCls} value={form.marketing_hours ?? ''} onChange={(e) => updateField('marketing_hours', e.target.value)} />
                        </div>
                    </div>

                    {/* Google Maps Coordinates & Labels */}
                    <div className={cardCls}>
                        <div>
                            <h3 className="text-xs font-semibold text-[#1C1B18]">Koordinat Google Maps &amp; Label Peta Lokasi</h3>
                            <p className="mt-0.5 text-[11px] text-[#524E46]">
                                Koordinat ini digunakan langsung untuk embed iframe Google Maps dan tautan rute di Section Lokasi.
                            </p>
                        </div>
                        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-4">
                            <div>
                                <label className={labelCls}>Latitude</label>
                                <input
                                    className={`${inputCls} font-mono-tech text-xs`}
                                    placeholder={DEFAULT_GOOGLE_MAPS_LAT}
                                    value={form.google_maps_lat ?? ''}
                                    onChange={(e) => updateField('google_maps_lat', e.target.value)}
                                />
                            </div>
                            <div>
                                <label className={labelCls}>Longitude</label>
                                <input
                                    className={`${inputCls} font-mono-tech text-xs`}
                                    placeholder={DEFAULT_GOOGLE_MAPS_LNG}
                                    value={form.google_maps_lng ?? ''}
                                    onChange={(e) => updateField('google_maps_lng', e.target.value)}
                                />
                            </div>
                            <div>
                                <label className={labelCls}>Zoom Level (1–21)</label>
                                <input
                                    className={`${inputCls} font-mono-tech`}
                                    type="number"
                                    min={1}
                                    max={21}
                                    value={form.google_maps_zoom ?? DEFAULT_GOOGLE_MAPS_ZOOM}
                                    onChange={(e) => updateField('google_maps_zoom', Number(e.target.value))}
                                />
                            </div>
                            <div>
                                <label className={labelCls}>Teks Tombol Rute</label>
                                <input
                                    className={inputCls}
                                    value={landing.location.route_button_label}
                                    onChange={(e) => updateLanding('location', 'route_button_label', e.target.value)}
                                />
                            </div>
                            <div className="md:col-span-4">
                                <label className={labelCls}>URL Google Maps Kustom (Opsional — jika kosong otomatis dari Lat/Lng)</label>
                                <input
                                    className={`${inputCls} font-mono-tech text-xs`}
                                    type="url"
                                    placeholder="https://maps.google.com/?q=-7.333897,110.480444"
                                    value={form.google_maps_url ?? ''}
                                    onChange={(e) => updateField('google_maps_url', e.target.value)}
                                />
                            </div>
                            <div>
                                <label className={labelCls}>Label Tab Google Maps</label>
                                <input className={inputCls} value={landing.location.tab_gmaps} onChange={(e) => updateLanding('location', 'tab_gmaps', e.target.value)} />
                            </div>
                            <div>
                                <label className={labelCls}>Label Tab Peta Akses</label>
                                <input className={inputCls} value={landing.location.tab_access} onChange={(e) => updateLanding('location', 'tab_access', e.target.value)} />
                            </div>
                            <div>
                                <label className={labelCls}>Label Tab Masterplan</label>
                                <input className={inputCls} value={landing.location.tab_masterplan} onChange={(e) => updateLanding('location', 'tab_masterplan', e.target.value)} />
                            </div>
                            <div>
                                <label className={labelCls}>Teks Tautan Rute Bawah</label>
                                <input className={inputCls} value={landing.location.route_inline_label} onChange={(e) => updateLanding('location', 'route_inline_label', e.target.value)} />
                            </div>
                        </div>
                    </div>

                    {/* Floating WA & Inquiry Form Copy */}
                    <div className={cardCls}>
                        <div>
                            <h3 className="text-xs font-semibold text-[#1C1B18]">Floating WhatsApp &amp; Form Kunjungan</h3>
                            <p className="mt-0.5 text-[11px] text-[#524E46]">
                                Variabel yang didukung pada template pesan WA: <code>{'{brand}'}</code>, <code>{'{agent}'}</code>, <code>{'{unit}'}</code>, <code>{'{price}'}</code>.
                            </p>
                        </div>
                        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                            <div>
                                <label className={labelCls}>Label Tombol Floating WA</label>
                                <input className={inputCls} value={landing.floating_wa.label} onChange={(e) => updateLanding('floating_wa', 'label', e.target.value)} />
                            </div>
                            <div>
                                <label className={labelCls}>Template Pesan Floating WA</label>
                                <input className={inputCls} value={landing.floating_wa.message_template} onChange={(e) => updateLanding('floating_wa', 'message_template', e.target.value)} />
                            </div>
                            <div className="md:col-span-2">
                                <label className={labelCls}>Template Pesan WA Marketing Unit</label>
                                <input className={inputCls} value={landing.unit_card.wa_message_template} onChange={(e) => updateLanding('unit_card', 'wa_message_template', e.target.value)} />
                            </div>
                            <div>
                                <label className={labelCls}>Form Kunjungan — Subjek Default</label>
                                <input className={inputCls} value={landing.inquiry_form.default_subject} onChange={(e) => updateLanding('inquiry_form', 'default_subject', e.target.value)} />
                            </div>
                            <div>
                                <label className={labelCls}>Form Kunjungan — Label Tombol Kirim</label>
                                <input className={inputCls} value={landing.inquiry_form.submit_label} onChange={(e) => updateLanding('inquiry_form', 'submit_label', e.target.value)} />
                            </div>
                            <div className="md:col-span-2">
                                <label className={labelCls}>Form Kunjungan — Placeholder Pesan</label>
                                <input className={inputCls} value={landing.inquiry_form.message_placeholder} onChange={(e) => updateLanding('inquiry_form', 'message_placeholder', e.target.value)} />
                            </div>
                        </div>
                    </div>

                    {/* Social Media Links */}
                    <div className={cardCls}>
                        <div>
                            <h3 className="text-xs font-semibold text-[#1C1B18]">
                                Link Sosial Media Resmi (Opsional — Tampil di Footer &amp; Detail Artikel)
                            </h3>
                            <p className="mt-0.5 text-[11px] text-[#524E46]">
                                Masukkan URL lengkap (diawali https://). Hanya kanal yang diisi yang akan muncul di website publik.
                            </p>
                        </div>
                        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
                            <div>
                                <label className={labelCls}>Instagram URL</label>
                                <input
                                    className={`${inputCls} font-mono-tech text-xs`}
                                    type="url"
                                    placeholder="https://instagram.com/kemalanawasena"
                                    value={form.instagram_url ?? ''}
                                    onChange={(e) => updateField('instagram_url', e.target.value)}
                                />
                            </div>
                            <div>
                                <label className={labelCls}>Facebook URL</label>
                                <input
                                    className={`${inputCls} font-mono-tech text-xs`}
                                    type="url"
                                    placeholder="https://facebook.com/kemalanawasena"
                                    value={form.facebook_url ?? ''}
                                    onChange={(e) => updateField('facebook_url', e.target.value)}
                                />
                            </div>
                            <div>
                                <label className={labelCls}>TikTok URL</label>
                                <input
                                    className={`${inputCls} font-mono-tech text-xs`}
                                    type="url"
                                    placeholder="https://tiktok.com/@kemalanawasena"
                                    value={form.tiktok_url ?? ''}
                                    onChange={(e) => updateField('tiktok_url', e.target.value)}
                                />
                            </div>
                            <div>
                                <label className={labelCls}>YouTube URL</label>
                                <input
                                    className={`${inputCls} font-mono-tech text-xs`}
                                    type="url"
                                    placeholder="https://youtube.com/@kemalanawasena"
                                    value={form.youtube_url ?? ''}
                                    onChange={(e) => updateField('youtube_url', e.target.value)}
                                />
                            </div>
                            <div>
                                <label className={labelCls}>LinkedIn URL</label>
                                <input
                                    className={`${inputCls} font-mono-tech text-xs`}
                                    type="url"
                                    placeholder="https://linkedin.com/company/kemalanawasena"
                                    value={form.linkedin_url ?? ''}
                                    onChange={(e) => updateField('linkedin_url', e.target.value)}
                                />
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* TAB 4: TAMPILAN, HEADER/FOOTER, UNIT CARD & KPR */}
            {tab === 'kpr' && (
                <div className="space-y-5">
                    {/* Header & Footer Navigation + Credit */}
                    <div className={cardCls}>
                        <div>
                            <h3 className="text-xs font-semibold text-[#1C1B18]">Navigasi Header &amp; Footer</h3>
                            <p className="mt-0.5 text-[11px] text-[#524E46]">
                                Ubah label menu header, tombol CTA kanan atas, label link footer, serta teks &amp; tautan credit di bagian bawah footer.
                            </p>
                        </div>
                        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
                            <div>
                                <label className={labelCls}>Menu 1 (Hunian)</label>
                                <input className={inputCls} value={landing.header.nav_hunian} onChange={(e) => updateLanding('header', 'nav_hunian', e.target.value)} />
                            </div>
                            <div>
                                <label className={labelCls}>Menu 2 (Tur 360°)</label>
                                <input className={inputCls} value={landing.header.nav_tour} onChange={(e) => updateLanding('header', 'nav_tour', e.target.value)} />
                            </div>
                            <div>
                                <label className={labelCls}>Menu 3 (Lokasi)</label>
                                <input className={inputCls} value={landing.header.nav_lokasi} onChange={(e) => updateLanding('header', 'nav_lokasi', e.target.value)} />
                            </div>
                            <div>
                                <label className={labelCls}>Menu 4 (Berita)</label>
                                <input className={inputCls} value={landing.header.nav_berita} onChange={(e) => updateLanding('header', 'nav_berita', e.target.value)} />
                            </div>
                            <div>
                                <label className={labelCls}>Tombol CTA Header</label>
                                <input className={inputCls} value={landing.header.cta_label} onChange={(e) => updateLanding('header', 'cta_label', e.target.value)} />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5 border-t border-[#E3DDD3] pt-3.5">
                            <div>
                                <label className={labelCls}>Footer Link 1 (Hunian)</label>
                                <input className={inputCls} value={landing.footer.nav_hunian} onChange={(e) => updateLanding('footer', 'nav_hunian', e.target.value)} />
                            </div>
                            <div>
                                <label className={labelCls}>Footer Link 2 (Tur 360°)</label>
                                <input className={inputCls} value={landing.footer.nav_tour} onChange={(e) => updateLanding('footer', 'nav_tour', e.target.value)} />
                            </div>
                            <div>
                                <label className={labelCls}>Footer Link 3 (Lokasi)</label>
                                <input className={inputCls} value={landing.footer.nav_lokasi} onChange={(e) => updateLanding('footer', 'nav_lokasi', e.target.value)} />
                            </div>
                            <div>
                                <label className={labelCls}>Footer Link 4 (Berita)</label>
                                <input className={inputCls} value={landing.footer.nav_berita} onChange={(e) => updateLanding('footer', 'nav_berita', e.target.value)} />
                            </div>
                            <div>
                                <label className={labelCls}>Footer Link 5 (FAQ)</label>
                                <input className={inputCls} value={landing.footer.nav_faq} onChange={(e) => updateLanding('footer', 'nav_faq', e.target.value)} />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4 border-t border-[#E3DDD3] pt-3.5">
                            <div>
                                <label className={labelCls}>Judul Kolom Navigasi Footer</label>
                                <input className={inputCls} value={landing.footer.nav_heading} onChange={(e) => updateLanding('footer', 'nav_heading', e.target.value)} />
                            </div>
                            <div>
                                <label className={labelCls}>Judul Kolom Sosmed Footer</label>
                                <input className={inputCls} value={landing.footer.social_heading} onChange={(e) => updateLanding('footer', 'social_heading', e.target.value)} />
                            </div>
                            <div>
                                <label className={labelCls}>Teks Credit Footer</label>
                                <input className={inputCls} value={landing.footer.credit_label} onChange={(e) => updateLanding('footer', 'credit_label', e.target.value)} />
                            </div>
                            <div>
                                <label className={labelCls}>URL Credit Footer</label>
                                <input className={`${inputCls} font-mono-tech text-xs`} type="url" value={landing.footer.credit_url} onChange={(e) => updateLanding('footer', 'credit_url', e.target.value)} />
                            </div>
                        </div>
                    </div>

                    {/* Unit Card & Modal Labels */}
                    <div className={cardCls}>
                        <div>
                            <h3 className="text-xs font-semibold text-[#1C1B18]">Label Kartu Unit &amp; Modal KPR</h3>
                        </div>
                        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                            <div>
                                <label className={labelCls}>Subjudul Marketing Kartu</label>
                                <input className={inputCls} value={landing.unit_card.marketing_heading} onChange={(e) => updateLanding('unit_card', 'marketing_heading', e.target.value)} />
                            </div>
                            <div>
                                <label className={labelCls}>Label Tombol WA</label>
                                <input className={inputCls} value={landing.unit_card.wa_button_label} onChange={(e) => updateLanding('unit_card', 'wa_button_label', e.target.value)} />
                            </div>
                            <div>
                                <label className={labelCls}>Tombol Tur 360° Kartu</label>
                                <input className={inputCls} value={landing.unit_card.tour_button_label} onChange={(e) => updateLanding('unit_card', 'tour_button_label', e.target.value)} />
                            </div>
                            <div>
                                <label className={labelCls}>Tombol Detail &amp; KPR</label>
                                <input className={inputCls} value={landing.unit_card.kpr_button_label} onChange={(e) => updateLanding('unit_card', 'kpr_button_label', e.target.value)} />
                            </div>
                            <div>
                                <label className={labelCls}>Badge Simulator KPR</label>
                                <input className={inputCls} value={landing.kpr_modal.simulator_eyebrow} onChange={(e) => updateLanding('kpr_modal', 'simulator_eyebrow', e.target.value)} />
                            </div>
                            <div className="lg:col-span-3">
                                <label className={labelCls}>Subjudul Simulator KPR</label>
                                <input className={inputCls} value={landing.kpr_modal.simulator_subtitle} onChange={(e) => updateLanding('kpr_modal', 'simulator_subtitle', e.target.value)} />
                            </div>
                            <div className="sm:col-span-2 lg:col-span-4">
                                <label className={labelCls}>Highlight Default Unit (1 baris = 1 poin, dipakai jika unit belum memiliki spesifikasi finishing)</label>
                                <textarea
                                    className={inputCls}
                                    rows={4}
                                    value={highlightsText}
                                    onChange={(e) => {
                                        const lines = e.target.value
                                            .split('\n')
                                            .map((l) => l.trim())
                                            .filter((l) => l.length > 0);
                                        updateLanding('kpr_modal', 'default_highlights', lines);
                                    }}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Existing Display & KPR Numeric Settings */}
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div>
                            <label className={labelCls}>Preset Tema Tampilan</label>
                            <select className={inputCls} value={form.active_theme_preset} onChange={(e) => updateField('active_theme_preset', e.target.value)}>
                                <option value="limestone">Limestone (Warm Editorial)</option>
                                <option value="noir">Noir</option>
                                <option value="pavilion">Pavilion</option>
                            </select>
                        </div>
                        <div className="flex items-end">
                            <label className="inline-flex items-center gap-2 rounded-xl border border-[#E3DDD3] bg-[#FAF8F4] px-3.5 py-2.5 text-xs font-medium text-[#1C1B18] cursor-pointer">
                                <input
                                    type="checkbox"
                                    className="accent-[#9A6B3F]"
                                    checked={form.show_unit_availability ?? true}
                                    onChange={(e) => updateField('show_unit_availability', e.target.checked)}
                                />
                                Tampilkan status ketersediaan unit di halaman publik
                            </label>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
                        <div>
                            <label className={labelCls}>Bunga (% p.a.)</label>
                            <input className={`${inputCls} font-mono-tech`} type="number" step="0.1" min={1} max={25} value={form.kpr_interest_rate ?? 5.0} onChange={(e) => updateField('kpr_interest_rate', Number(e.target.value))} />
                        </div>
                        <div>
                            <label className={labelCls}>DP Min (%)</label>
                            <input className={`${inputCls} font-mono-tech`} type="number" min={5} max={50} value={form.kpr_min_dp ?? 10} onChange={(e) => updateField('kpr_min_dp', Number(e.target.value))} />
                        </div>
                        <div>
                            <label className={labelCls}>DP Max (%)</label>
                            <input className={`${inputCls} font-mono-tech`} type="number" min={15} max={90} value={form.kpr_max_dp ?? 50} onChange={(e) => updateField('kpr_max_dp', Number(e.target.value))} />
                        </div>
                        <div>
                            <label className={labelCls}>DP Default (%)</label>
                            <input className={`${inputCls} font-mono-tech`} type="number" min={5} max={80} value={form.kpr_default_dp ?? 20} onChange={(e) => updateField('kpr_default_dp', Number(e.target.value))} />
                        </div>
                        <div>
                            <label className={labelCls}>Tenor Default</label>
                            <select className={inputCls} value={form.kpr_default_tenor ?? 15} onChange={(e) => updateField('kpr_default_tenor', Number(e.target.value))}>
                                <option value={5}>5 Tahun</option>
                                <option value={10}>10 Tahun</option>
                                <option value={15}>15 Tahun</option>
                                <option value={20}>20 Tahun</option>
                            </select>
                        </div>
                    </div>

                    <div className="rounded-xl border border-[#E3DDD3] bg-[#F2EFE9] p-4 flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0">
                            <div className="font-mono-tech text-[10px] uppercase text-[#9A6B3F]">
                                Pratinjau KPR Live (Contoh Harga — {fmt(samplePrice)})
                            </div>
                            <div className="mt-1 text-[12px] text-[#524E46]">
                                DP <strong className="font-mono-tech">{dpPct}%</strong> · Pokok{' '}
                                <strong className="font-mono-tech">{fmt(principal)}</strong> ·{' '}
                                <strong className="font-mono-tech">{rate.toFixed(2)}% p.a.</strong> ·{' '}
                                <strong className="font-mono-tech">{tenor} thn</strong>
                            </div>
                        </div>
                        <div className="font-mono-tech text-lg font-bold text-[#2E6F40] whitespace-nowrap">{fmt(monthly)} / bln</div>
                    </div>
                </div>
            )}

            {/* Persistent Footer */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-[#E3DDD3]">
                <div className="flex flex-wrap items-center gap-3">
                    <button
                        type="button"
                        onClick={() => void handleResetLandingDefaults()}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E3DDD3] bg-[#FAF8F4] px-3 py-1.5 text-xs font-semibold text-[#524E46] hover:border-[#9A6B3F] hover:text-[#1C1B18] transition cursor-pointer"
                    >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Reset Teks ke Default
                    </button>
                    <p className="font-mono-tech text-[11px] text-[#666159]">
                        Perubahan di semua tab disimpan sekaligus.
                    </p>
                </div>
                <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 text-xs font-semibold bg-[#9A6B3F] hover:bg-[#7D5530] text-white rounded-lg disabled:opacity-50 whitespace-nowrap transition cursor-pointer"
                >
                    {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
                </button>
            </div>
        </form>
    );
}
