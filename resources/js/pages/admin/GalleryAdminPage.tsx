import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Trash2, Upload } from 'lucide-react';
import { adminApi, ApiError, resolveAssetUrl } from '../../lib/api';
import { useFeedback } from '../../context/FeedbackContext';
import type { GalleryItem } from '../../types/domain';
import { Text } from '../../components/ui/Typography';

export function GalleryAdminPage() {
    const { confirm, notify } = useFeedback();
    const [items, setItems] = useState<GalleryItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [form, setForm] = useState({
        title: '',
        category: 'exterior',
        caption: '',
        image_path: '/assets/production/hero-entrance.jpeg',
        is_featured: true,
        is_published: true,
    });

    const load = () => {
        setLoading(true);
        adminApi.getGallery().then(setItems).finally(() => setLoading(false));
    };

    useEffect(load, []);

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        setSaving(true);
        setError(null);
        try {
            if (editingId) await adminApi.updateGallery(editingId, form);
            else await adminApi.createGallery(form);
            setShowForm(false);
            load();
            void notify({
                variant: 'success',
                title: editingId ? 'Item Galeri Diperbarui' : 'Item Galeri Ditambahkan',
                description: `Media “${form.title}” telah tersimpan dan langsung tampil di Galeri Bento publik.`,
            });
        } catch (err) {
            const msg = err instanceof ApiError ? err.message : 'Gagal menyimpan galeri.';
            setError(msg);
            void notify({ variant: 'error', title: 'Gagal Menyimpan Galeri', description: msg });
        } finally {
            setSaving(false);
        }
    };

    const handleUpload = async (file: File | undefined) => {
        if (!file) return;
        try {
            const res = await adminApi.uploadMedia(file);
            setForm((p) => ({ ...p, image_path: res.url }));
            void notify({
                variant: 'success',
                title: 'Foto Berhasil Diunggah',
                description: 'Klik Simpan Galeri untuk menyimpan item galeri ini.',
            });
        } catch (err) {
            void notify({
                variant: 'error',
                title: 'Gagal Mengunggah Foto',
                description: err instanceof ApiError ? err.message : 'Format gambar tidak valid.',
            });
        }
    };

    const inputCls =
        'w-full rounded-xl border border-[#E3DDD3] bg-white px-3.5 py-2.5 text-[14px] text-[#1C1B18] focus:border-[#9A6B3F] focus:outline-none';
    const labelCls = 'mb-1.5 block text-[12px] font-medium text-[#524E46]';

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E3DDD3] pb-5">
                <div>
                    <div className="font-mono-tech text-[11px] uppercase text-[#9A6B3F]">
                        Katalog & Konten · Media Visual
                    </div>
                    <h1 className="mt-1 font-display text-3xl md:text-4xl font-semibold tracking-tight text-[#1C1B18]">
                        Galeri Kawasan
                    </h1>
                </div>
                <button
                    type="button"
                    onClick={() => {
                        setEditingId(null);
                        setError(null);
                        setForm({
                            title: '',
                            category: 'exterior',
                            caption: '',
                            image_path: '/assets/production/hero-entrance.jpeg',
                            is_featured: true,
                            is_published: true,
                        });
                        setShowForm(true);
                    }}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#9A6B3F] px-4 py-2.5 text-[13px] font-semibold text-white hover:bg-[#7D5530] transition cursor-pointer"
                >
                    <Plus className="h-4 w-4" /> Tambah Foto Galeri
                </button>
            </div>

            {showForm && (
                <form
                    onSubmit={handleSubmit}
                    className="rounded-2xl border border-[#9A6B3F] bg-white p-6 space-y-6"
                >
                    <div className="flex items-center justify-between gap-3 min-w-0">
                        <h2 className="font-display text-2xl font-semibold text-[#1C1B18] truncate">
                            {editingId ? `Edit Foto: ${form.title || 'Galeri'}` : 'Tambah Foto Galeri'}
                        </h2>
                        <button
                            type="button"
                            onClick={() => setShowForm(false)}
                            className="shrink-0 text-xs font-medium text-[#666159] hover:text-[#1C1B18] cursor-pointer"
                        >
                            Batal
                        </button>
                    </div>

                    {error && (
                        <div className="rounded-xl bg-[#B42318]/10 px-4 py-2.5 text-[13px] font-semibold text-[#B42318]">
                            {error}
                        </div>
                    )}

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div>
                            <label className={labelCls}>Judul Foto *</label>
                            <input
                                className={inputCls}
                                required
                                value={form.title}
                                onChange={(e) => setForm({ ...form, title: e.target.value })}
                            />
                        </div>
                        <div>
                            <label className={labelCls}>Kategori *</label>
                            <select
                                className={inputCls}
                                value={form.category}
                                onChange={(e) => setForm({ ...form, category: e.target.value })}
                            >
                                <option value="exterior">Eksterior</option>
                                <option value="interior">Interior</option>
                                <option value="landscape">Lanskap & Kawasan</option>
                                <option value="facilities">Fasilitas</option>
                                <option value="progress">Progres Pembangunan</option>
                            </select>
                        </div>

                        <div className="md:col-span-2">
                            <label className={labelCls}>Foto Galeri Kawasan *</label>
                            <div className="rounded-xl border border-[#E3DDD3] bg-[#FAF8F4] p-4 flex flex-wrap items-center gap-4">
                                {form.image_path && (
                                    <img
                                        src={resolveAssetUrl(form.image_path)}
                                        alt={form.title || 'Preview Galeri'}
                                        className="h-20 w-32 rounded-xl object-cover border border-[#E3DDD3] bg-white shrink-0"
                                    />
                                )}
                                <div className="flex-1 min-w-[200px] space-y-2">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#9A6B3F] hover:bg-[#7D5530] px-3.5 py-1.5 text-xs font-semibold text-white transition">
                                            <Upload className="h-3.5 w-3.5" /> Ganti Gambar
                                            <input
                                                type="file"
                                                accept="image/*"
                                                className="hidden"
                                                onChange={(e) => {
                                                    const f = e.target.files?.[0];
                                                    e.currentTarget.value = '';
                                                    void handleUpload(f);
                                                }}
                                            />
                                        </label>
                                        <span className="text-xs text-[#666159]">atau tempel URL foto di bawah</span>
                                    </div>
                                    <input
                                        className={`${inputCls} font-mono-tech text-xs`}
                                        required
                                        value={form.image_path}
                                        onChange={(e) => setForm({ ...form, image_path: e.target.value })}
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="md:col-span-2">
                            <label className={labelCls}>Keterangan Foto</label>
                            <textarea
                                className={inputCls}
                                rows={2}
                                value={form.caption}
                                onChange={(e) => setForm({ ...form, caption: e.target.value })}
                            />
                        </div>
                    </div>

                    <div className="flex items-center justify-end gap-2.5 border-t border-[#E3DDD3] pt-4">
                        <button
                            type="button"
                            onClick={() => setShowForm(false)}
                            className="px-4 py-2 text-xs font-semibold bg-[#F2EFE9] hover:bg-[#EAE4D8] text-[#1C1B18] rounded-lg whitespace-nowrap shrink-0 transition cursor-pointer"
                        >
                            Batal
                        </button>
                        <button
                            type="submit"
                            disabled={saving}
                            className="px-5 py-2 text-xs font-semibold bg-[#9A6B3F] hover:bg-[#7D5530] text-white rounded-lg disabled:opacity-50 whitespace-nowrap shrink-0 transition cursor-pointer"
                        >
                            {saving ? 'Menyimpan...' : 'Simpan Galeri'}
                        </button>
                    </div>
                </form>
            )}

            {loading ? (
                <Text.Body>Memuat galeri...</Text.Body>
            ) : (
                <div className="overflow-x-auto rounded-2xl border border-[#E3DDD3] bg-white">
                    <table className="w-full text-left text-[13px]">
                        <thead className="border-b border-[#E3DDD3] bg-[#F2EFE9] font-mono-tech text-[10px] uppercase text-[#666159]">
                            <tr>
                                <th className="px-5 py-3">Foto</th>
                                <th className="px-4 py-3">Kategori</th>
                                <th className="px-4 py-3">Keterangan</th>
                                <th className="px-4 py-3">Status</th>
                                <th className="px-5 py-3 text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E3DDD3]">
                    {items.map((g) => (
                        <tr key={g.id} className="hover:bg-[#FAF8F4]/75">
                            <td className="px-5 py-3">
                                <div className="flex items-center gap-3 min-w-0">
                                    <img
                                        src={resolveAssetUrl(g.image_path)}
                                        alt={g.title}
                                        className="h-10 w-16 shrink-0 rounded-lg object-cover bg-[#F2EFE9] border border-[#E3DDD3]"
                                    />
                                    <span className="font-semibold text-[#1C1B18] truncate max-w-[260px]" title={g.title}>{g.title}</span>
                                </div>
                            </td>
                            <td className="px-4 py-3 text-[#666159] capitalize whitespace-nowrap">{g.category}</td>
                            <td className="px-4 py-3 text-[#666159]">
                                <span className="block truncate max-w-[280px]" title={g.caption ?? ''}>{g.caption || '-'}</span>
                            </td>
                            <td className="px-4 py-3">
                                <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${g.is_published ? 'bg-[#2E6F40]/12 text-[#2E6F40]' : 'bg-[#F2EFE9] text-[#666159]'}`}>
                                    {g.is_published ? 'Terbit' : 'Draf'}
                                </span>
                            </td>
                            <td className="px-5 py-3 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setEditingId(g.id);
                                            setError(null);
                                            setForm({
                                                title: g.title,
                                                category: g.category,
                                                caption: g.caption ?? '',
                                                image_path: g.image_path,
                                                is_featured: g.is_featured,
                                                is_published: g.is_published,
                                            });
                                            setShowForm(true);
                                        }}
                                        className="px-3 py-1.5 text-xs font-medium bg-[#F2EFE9] hover:bg-[#EAE4D8] text-[#1C1B18] rounded-lg transition cursor-pointer"
                                    >
                                        Edit
                                    </button>
                                    <button
                                        type="button"
                                        onClick={async () => {
                                            const ok = await confirm({
                                                title: 'Hapus Item Galeri?',
                                                description: `Foto “${g.title}” akan dihapus permanen dari galeri kawasan.`,
                                                confirmLabel: 'Ya, Hapus Item',
                                                variant: 'danger',
                                            });
                                            if (!ok) return;
                                            await adminApi.deleteGallery(g.id);
                                            load();
                                            void notify({
                                                variant: 'success',
                                                title: 'Item Galeri Dihapus',
                                                description: `Foto “${g.title}” berhasil dihapus.`,
                                            });
                                        }}
                                        aria-label={`Hapus ${g.title}`}
                                        className="p-1.5 text-[#B42318] hover:bg-[#FCECEB] rounded-lg transition cursor-pointer inline-flex align-middle"
                                    >
                                        <Trash2 className="h-4 w-4" strokeWidth={2} />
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
