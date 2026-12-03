import { useEffect, useState, type FormEvent } from 'react';
import { Calculator, Info, MapPin, Sparkles, Upload } from 'lucide-react';
import { adminApi, ApiError, resolveAssetUrl } from '../../lib/api';
import { useFeedback } from '../../context/FeedbackContext';
import type { CompanyProfile } from '../../types/domain';
import { Text } from '../../components/ui/Typography';

type ProfileTab = 'hero' | 'about' | 'contact' | 'kpr';

export function ProfileAdminPage() {
    const { notify } = useFeedback();
    const [form, setForm] = useState<CompanyProfile | null>(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [tab, setTab] = useState<ProfileTab>('hero');

    useEffect(() => {
        adminApi
            .getProfile()
            .then(setForm)
            .finally(() => setLoading(false));
    }, []);

    if (loading || !form) {
        return <Text.Body>Memuat profil perusahaan...</Text.Body>;
    }

    const updateField = <K extends keyof CompanyProfile>(key: K, value: CompanyProfile[K]) => {
        setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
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
                description: 'Klik Simpan Pengaturan untuk menerapkan gambar baru ke halaman publik.',
            });
        } catch (err) {
            void notify({
                variant: 'error',
                title: 'Gagal Mengunggah Gambar',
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
            const res = await adminApi.updateProfile(form);
            setForm(res.data);
            void notify({
                variant: 'success',
                title: 'Profil & Pengaturan Tersimpan',
                description: res.message || 'Perubahan profil, hero, tampilan, dan KPR langsung aktif di website publik.',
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

    const tabs: { key: ProfileTab; label: string; icon: typeof Info }[] = [
        { key: 'hero', label: 'Identitas & Hero', icon: Sparkles },
        { key: 'about', label: 'Tentang, Visi & Misi', icon: Info },
        { key: 'contact', label: 'Kontak & Alamat', icon: MapPin },
        { key: 'kpr', label: 'Tampilan & KPR', icon: Calculator },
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
    const fmt = (v: number) => 'Rp ' + new Intl.NumberFormat('id-ID').format(Math.round(v));

    return (
        <form onSubmit={handleSubmit} className="rounded-2xl border border-[#9A6B3F] bg-white p-6 space-y-5">
            <div className="min-w-0">
                <h2 className="font-display text-2xl font-semibold text-[#1C1B18]">Profil, Tampilan & KPR</h2>
                <p className="mt-0.5 text-xs text-[#666159]">
                    Pilih tab untuk mengatur identitas brand, konten tentang, kontak, serta tampilan & simulator KPR.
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

            {/* TAB: HERO */}
            {tab === 'hero' && (
                <div className="space-y-4">
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div>
                            <label className={labelCls}>Nama Brand *</label>
                            <input className={inputCls} required value={form.brand_name} onChange={(e) => updateField('brand_name', e.target.value)} />
                        </div>
                        <div>
                            <label className={labelCls}>Nama Perusahaan *</label>
                            <input className={inputCls} required value={form.company_name} onChange={(e) => updateField('company_name', e.target.value)} />
                        </div>
                        <div>
                            <label className={labelCls}>Hero Eyebrow</label>
                            <input className={inputCls} value={form.hero_eyebrow ?? ''} onChange={(e) => updateField('hero_eyebrow', e.target.value)} />
                        </div>
                        <div>
                            <label className={labelCls}>Label CTA Utama</label>
                            <input className={inputCls} value={form.hero_cta_label} onChange={(e) => updateField('hero_cta_label', e.target.value)} />
                        </div>
                        <div className="md:col-span-2">
                            <label className={labelCls}>Hero Title (Judul Utama Beranda) *</label>
                            <input className={inputCls} required value={form.hero_title} onChange={(e) => updateField('hero_title', e.target.value)} />
                        </div>
                        <div className="md:col-span-2">
                            <label className={labelCls}>Hero Subtitle *</label>
                            <textarea className={inputCls} rows={2} required value={form.hero_subtitle} onChange={(e) => updateField('hero_subtitle', e.target.value)} />
                        </div>
                    </div>
                    <div>
                        <label className={labelCls}>Gambar Hero</label>
                        <div className="rounded-xl border border-[#E3DDD3] bg-[#FAF8F4] p-4 flex flex-col md:flex-row md:items-center gap-4">
                            <img
                                src={resolveAssetUrl(form.hero_image, '/assets/production/hero-entrance.jpeg')}
                                alt="Hero"
                                className="w-full md:w-44 aspect-[16/10] rounded-lg object-cover border border-[#E3DDD3] bg-[#EFECE6] shrink-0"
                            />
                            <div className="flex-1 space-y-2 min-w-0">
                                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#9A6B3F] hover:bg-[#7D5530] px-3 py-1.5 text-xs font-semibold text-white transition">
                                    <Upload className="h-3.5 w-3.5" /> {uploading ? 'Mengunggah...' : 'Ganti Gambar'}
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

            {/* TAB: ABOUT */}
            {tab === 'about' && (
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
            )}

            {/* TAB: CONTACT */}
            {tab === 'contact' && (
                <div className="space-y-6">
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

                    <div className="rounded-2xl border border-[#E3DDD3] bg-[#FAF8F4]/70 p-4 space-y-4">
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

            {/* TAB: TAMPILAN & KPR */}
            {tab === 'kpr' && (
                <div className="space-y-4">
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
                                Pratinjau KPR Live (TYPE TANAKA — {fmt(samplePrice)})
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
                <p className="font-mono-tech text-[11px] text-[#666159]">
                    Perubahan di semua tab disimpan sekaligus.
                </p>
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
