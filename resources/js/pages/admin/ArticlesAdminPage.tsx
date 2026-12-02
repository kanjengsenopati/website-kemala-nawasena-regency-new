import { useEffect, useState, type FormEvent } from 'react';
import { FileText, Image as ImageIcon, Plus, Send, Trash2, Upload } from 'lucide-react';
import { adminApi, ApiError, resolveAssetUrl } from '../../lib/api';
import { useFeedback } from '../../context/FeedbackContext';
import type { Article } from '../../types/domain';
import { Text } from '../../components/ui/Typography';

type ArticleTab = 'content' | 'media' | 'publish';

const EMPTY_ARTICLE = {
    title: '',
    category: 'Pembaruan Proyek',
    author_name: 'Tim Redaksi Kemala Nawasena',
    read_time_minutes: 4,
    excerpt: '',
    body: '',
    cover_image: '/assets/production/hero-entrance.jpeg',
    is_featured: false,
    is_published: true,
};

export function ArticlesAdminPage() {
    const { confirm, notify } = useFeedback();
    const [items, setItems] = useState<Article[]>([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [tab, setTab] = useState<ArticleTab>('content');
    const [editingId, setEditingId] = useState<number | null>(null);
    const [saving, setSaving] = useState(false);
    const [form, setForm] = useState({ ...EMPTY_ARTICLE });
    const [error, setError] = useState<string | null>(null);

    const load = () => {
        setLoading(true);
        adminApi.getArticles().then(setItems).finally(() => setLoading(false));
    };

    useEffect(load, []);

    const openCreate = () => {
        setEditingId(null);
        setError(null);
        setTab('content');
        setForm({ ...EMPTY_ARTICLE });
        setShowForm(true);
    };

    const openEdit = (a: Article) => {
        setEditingId(a.id);
        setError(null);
        setTab('content');
        setForm({
            title: a.title,
            category: a.category,
            author_name: a.author_name,
            read_time_minutes: a.read_time_minutes,
            excerpt: a.excerpt,
            body: a.body,
            cover_image: a.cover_image ?? '',
            is_featured: a.is_featured,
            is_published: a.is_published,
        });
        setShowForm(true);
    };

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        if (!form.title.trim() || !form.excerpt.trim() || !form.body.trim()) {
            setTab('content');
            setError('Judul, Ringkasan, dan Isi Artikel wajib diisi.');
            return;
        }
        setSaving(true);
        setError(null);
        try {
            if (editingId) await adminApi.updateArticle(editingId, form);
            else await adminApi.createArticle(form);
            setShowForm(false);
            load();
            void notify({
                variant: 'success',
                title: editingId ? 'Artikel Diperbarui' : 'Artikel Dipublikasikan',
                description: `Artikel “${form.title}” telah tersimpan ke Jurnal Proyek.`,
            });
        } catch (err) {
            const msg = err instanceof ApiError ? err.message : 'Gagal menyimpan artikel.';
            setError(msg);
            void notify({ variant: 'error', title: 'Gagal Menyimpan Artikel', description: msg });
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (a: Article) => {
        const ok = await confirm({
            title: 'Hapus Artikel Jurnal?',
            description: `Artikel “${a.title}” akan dihapus permanen dari Jurnal Proyek.`,
            confirmLabel: 'Ya, Hapus Artikel',
            variant: 'danger',
        });
        if (!ok) return;
        await adminApi.deleteArticle(a.id);
        load();
        void notify({ variant: 'success', title: 'Artikel Dihapus', description: `Artikel “${a.title}” berhasil dihapus.` });
    };

    const handleUpload = async (file: File | undefined) => {
        if (!file) return;
        try {
            const res = await adminApi.uploadMedia(file);
            setForm((p) => ({ ...p, cover_image: res.url }));
            void notify({ variant: 'success', title: 'Cover Artikel Diunggah', description: 'Klik Simpan Artikel untuk menyimpan perubahan.' });
        } catch (err) {
            void notify({
                variant: 'error',
                title: 'Gagal Mengunggah Cover',
                description: err instanceof ApiError ? err.message : 'Format gambar tidak valid.',
            });
        }
    };

    const inputCls =
        'w-full rounded-xl border border-[#E3DDD3] bg-white px-3.5 py-2.5 text-[14px] text-[#1C1B18] focus:border-[#9A6B3F] focus:outline-none';
    const labelCls = 'mb-1.5 block text-[12px] font-medium text-[#524E46]';

    const tabs: { key: ArticleTab; label: string; icon: typeof FileText }[] = [
        { key: 'content', label: 'Konten Utama', icon: FileText },
        { key: 'media', label: 'Sampul & Media', icon: ImageIcon },
        { key: 'publish', label: 'Publikasi', icon: Send },
    ];

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E3DDD3] pb-5">
                <div>
                    <div className="font-mono-tech text-[11px] uppercase text-[#9A6B3F]">Katalog & Konten · Publikasi & Edukasi</div>
                    <h1 className="mt-1 font-display text-3xl md:text-4xl font-semibold tracking-tight text-[#1C1B18]">Blog & Berita</h1>
                </div>
                <button
                    type="button"
                    onClick={openCreate}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#9A6B3F] px-4 py-2.5 text-[13px] font-semibold text-white hover:bg-[#7D5530] transition cursor-pointer"
                >
                    <Plus className="h-4 w-4" /> Tulis Artikel Baru
                </button>
            </div>

            {showForm && (
                <form onSubmit={handleSubmit} className="rounded-2xl border border-[#9A6B3F] bg-white p-6 space-y-5">
                    <div className="flex items-start justify-between gap-3 min-w-0">
                        <h2 className="font-display text-2xl font-semibold text-[#1C1B18] truncate">
                            {editingId ? `Edit Artikel: ${form.title || 'Artikel'}` : 'Tulis Artikel Baru'}
                        </h2>
                        <button type="button" onClick={() => setShowForm(false)} className="shrink-0 text-xs font-medium text-[#666159] hover:text-[#1C1B18] cursor-pointer">
                            Batal
                        </button>
                    </div>

                    {error && <div className="rounded-xl bg-[#B42318]/10 px-4 py-2.5 text-[13px] font-semibold text-[#B42318]">{error}</div>}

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

                    {tab === 'content' && (
                        <div className="space-y-4">
                            <div>
                                <label className={labelCls}>Judul Artikel *</label>
                                <input className={inputCls} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
                            </div>
                            <div>
                                <label className={labelCls}>Ringkasan Singkat *</label>
                                <textarea className={inputCls} rows={2} value={form.excerpt} onChange={(e) => setForm({ ...form, excerpt: e.target.value })} />
                            </div>
                            <div>
                                <label className={labelCls}>Isi Artikel Lengkap *</label>
                                <textarea className={inputCls} rows={7} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
                            </div>
                        </div>
                    )}

                    {tab === 'media' && (
                        <div className="rounded-xl border border-[#E3DDD3] bg-[#FAF8F4] p-4 flex flex-col md:flex-row md:items-center gap-4">
                            <img
                                src={resolveAssetUrl(form.cover_image, '/assets/production/hero-entrance.jpeg')}
                                alt={form.title || 'Cover'}
                                className="w-full md:w-56 aspect-[16/10] rounded-lg object-cover border border-[#E3DDD3] bg-[#EFECE6] shrink-0"
                            />
                            <div className="flex-1 space-y-2 min-w-0">
                                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#9A6B3F] hover:bg-[#7D5530] px-3 py-1.5 text-xs font-semibold text-white transition">
                                    <Upload className="h-3.5 w-3.5" /> Ganti Gambar Sampul
                                    <input type="file" accept="image/*" className="hidden" onChange={(e) => handleUpload(e.target.files?.[0])} />
                                </label>
                                <input
                                    className={`${inputCls} font-mono-tech text-xs`}
                                    value={form.cover_image}
                                    onChange={(e) => setForm({ ...form, cover_image: e.target.value })}
                                    placeholder="atau tempel URL gambar sampul"
                                />
                            </div>
                        </div>
                    )}

                    {tab === 'publish' && (
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            <div>
                                <label className={labelCls}>Kategori</label>
                                <select className={inputCls} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                                    <option value="Pembaruan Proyek">Pembaruan Proyek</option>
                                    <option value="Edukasi Properti">Edukasi Properti</option>
                                    <option value="Tips KPR & Legalitas">Tips KPR & Legalitas</option>
                                </select>
                            </div>
                            <div>
                                <label className={labelCls}>Penulis</label>
                                <input className={inputCls} value={form.author_name} onChange={(e) => setForm({ ...form, author_name: e.target.value })} />
                            </div>
                            <div>
                                <label className={labelCls}>Estimasi Baca (Menit)</label>
                                <input className={`${inputCls} font-mono-tech`} type="number" min={1} value={form.read_time_minutes} onChange={(e) => setForm({ ...form, read_time_minutes: Number(e.target.value) })} />
                            </div>
                            <div>
                                <label className={labelCls}>Status Terbit</label>
                                <select
                                    className={inputCls}
                                    value={form.is_published ? 'published' : 'draft'}
                                    onChange={(e) => setForm({ ...form, is_published: e.target.value === 'published' })}
                                >
                                    <option value="published">Terbit (Tampil di Publik)</option>
                                    <option value="draft">Draf (Disimpan Internal)</option>
                                </select>
                            </div>
                            <label className="md:col-span-2 inline-flex w-fit items-center gap-2 rounded-xl border border-[#E3DDD3] bg-[#FAF8F4] px-3.5 py-2.5 text-xs font-medium text-[#1C1B18] cursor-pointer">
                                <input type="checkbox" className="accent-[#9A6B3F]" checked={form.is_featured} onChange={(e) => setForm({ ...form, is_featured: e.target.checked })} />
                                Jadikan artikel unggulan di beranda
                            </label>
                        </div>
                    )}

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-[#E3DDD3]">
                        <p className="font-mono-tech text-[11px] text-[#666159]">
                            {form.body.trim().split(/\s+/).filter(Boolean).length} kata · {form.category} · {form.is_published ? 'Terbit' : 'Draf'}
                        </p>
                        <div className="flex justify-end gap-3">
                            <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 text-xs font-semibold bg-[#F2EFE9] hover:bg-[#EAE4D8] text-[#1C1B18] rounded-lg transition cursor-pointer">
                                Batal
                            </button>
                            <button type="submit" disabled={saving} className="px-5 py-2 text-xs font-semibold bg-[#9A6B3F] hover:bg-[#7D5530] text-white rounded-lg disabled:opacity-50 transition cursor-pointer">
                                {saving ? 'Menyimpan...' : 'Simpan Artikel'}
                            </button>
                        </div>
                    </div>
                </form>
            )}

            {loading ? (
                <Text.Body>Memuat artikel...</Text.Body>
            ) : (
                <div className="overflow-x-auto rounded-2xl border border-[#E3DDD3] bg-white">
                    <table className="w-full text-left text-[13px]">
                        <thead className="border-b border-[#E3DDD3] bg-[#F2EFE9] font-mono-tech text-[10px] uppercase text-[#666159]">
                            <tr>
                                <th className="px-5 py-3">Artikel</th>
                                <th className="px-4 py-3">Kategori</th>
                                <th className="px-4 py-3">Penulis</th>
                                <th className="px-4 py-3">Baca</th>
                                <th className="px-4 py-3">Status</th>
                                <th className="px-5 py-3 text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E3DDD3]">
                            {items.map((a) => (
                                <tr key={a.id} className="hover:bg-[#FAF8F4]/75">
                                    <td className="px-5 py-3.5">
                                        <div className="flex items-center gap-3 min-w-0">
                                            <img
                                                src={resolveAssetUrl(a.cover_image, '/assets/production/hero-entrance.jpeg')}
                                                alt={a.title}
                                                className="h-9 w-12 shrink-0 rounded-lg object-cover bg-[#F2EFE9] border border-[#E3DDD3]"
                                            />
                                            <span className="font-semibold text-[#1C1B18] truncate max-w-[320px]" title={a.title}>{a.title}</span>
                                        </div>
                                    </td>
                                    <td className="px-4 py-3.5 text-[#666159] whitespace-nowrap">{a.category}</td>
                                    <td className="px-4 py-3.5 text-[#666159] whitespace-nowrap">{a.author_name}</td>
                                    <td className="px-4 py-3.5 font-mono-tech text-xs text-[#524E46] whitespace-nowrap">{a.read_time_minutes} mnt</td>
                                    <td className="px-4 py-3.5">
                                        <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${a.is_published ? 'bg-[#2E6F40]/12 text-[#2E6F40]' : 'bg-[#F2EFE9] text-[#666159]'}`}>
                                            {a.is_published ? 'Terbit' : 'Draf'}
                                        </span>
                                    </td>
                                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                                        <div className="inline-flex items-center gap-1.5">
                                            <button type="button" onClick={() => openEdit(a)} className="px-3 py-1.5 text-xs font-medium bg-[#F2EFE9] hover:bg-[#EAE4D8] text-[#1C1B18] rounded-lg transition cursor-pointer">
                                                Edit
                                            </button>
                                            <button type="button" onClick={() => handleDelete(a)} aria-label={`Hapus ${a.title}`} className="p-1.5 text-[#B42318] hover:bg-[#FCECEB] rounded-lg transition cursor-pointer inline-flex">
                                                <Trash2 className="h-4 w-4" />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}
