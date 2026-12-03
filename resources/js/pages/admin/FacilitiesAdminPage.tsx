import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Trash2, Upload } from 'lucide-react';
import { adminApi, ApiError, resolveAssetUrl } from '../../lib/api';
import { useFeedback } from '../../context/FeedbackContext';
import type { Facility } from '../../types/domain';
import { Text } from '../../components/ui/Typography';

export function FacilitiesAdminPage() {
    const { confirm, notify } = useFeedback();
    const [items, setItems] = useState<Facility[]>([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [form, setForm] = useState({
        name: '',
        category: 'clubhouse',
        summary: '',
        description: '',
        image_path: '/assets/production/ruang-publik.jpeg',
        highlight_metric: '',
        is_featured: true,
        is_published: true,
    });

    const load = () => {
        setLoading(true);
        adminApi.getFacilities().then(setItems).finally(() => setLoading(false));
    };

    useEffect(load, []);

    const openCreate = () => {
        setEditingId(null);
        setError(null);
        setForm({
            name: '',
            category: 'clubhouse',
            summary: '',
            description: '',
            image_path: '/assets/production/ruang-publik.jpeg',
            highlight_metric: '',
            is_featured: true,
            is_published: true,
        });
        setShowForm(true);
    };

    const openEdit = (f: Facility) => {
        setEditingId(f.id);
        setError(null);
        setForm({
            name: f.name,
            category: f.category,
            summary: f.summary,
            description: f.description ?? '',
            image_path: f.image_path ?? '/assets/production/ruang-publik.jpeg',
            highlight_metric: f.highlight_metric ?? '',
            is_featured: f.is_featured,
            is_published: f.is_published,
        });
        setShowForm(true);
    };

    const handleUploadImage = async (file: File | undefined) => {
        if (!file) return;
        try {
            const res = await adminApi.uploadMedia(file);
            setForm((p) => ({ ...p, image_path: res.url }));
            void notify({
                variant: 'success',
                title: 'Foto Fasilitas Diunggah',
                description: 'Klik Simpan Fasilitas untuk menerapkan foto baru.',
            });
        } catch (err) {
            void notify({
                variant: 'error',
                title: 'Gagal Mengunggah Foto Fasilitas',
                description: err instanceof ApiError ? err.message : 'Format gambar tidak valid.',
            });
        }
    };

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        setSaving(true);
        setError(null);
        try {
            if (editingId) await adminApi.updateFacility(editingId, form);
            else await adminApi.createFacility(form);
            setShowForm(false);
            load();
            void notify({
                variant: 'success',
                title: editingId ? 'Fasilitas Diperbarui' : 'Fasilitas Ditambahkan',
                description: `Data fasilitas “${form.name}” telah tersimpan.`,
            });
        } catch (err) {
            const msg = err instanceof ApiError ? err.message : 'Gagal menyimpan fasilitas.';
            setError(msg);
            void notify({ variant: 'error', title: 'Gagal Menyimpan Fasilitas', description: msg });
        } finally {
            setSaving(false);
        }
    };

    const inputCls =
        'w-full rounded-xl border border-[#E3DDD3] bg-white px-3.5 py-2.5 text-[14px] text-[#1C1B18] focus:border-[#9A6B3F] focus:outline-none';
    const labelCls = 'mb-1.5 block text-[12px] font-medium text-[#524E46]';

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[13px] text-[#666159]">
                    Kelola fasilitas bersama kawasan (Keamanan 24 Jam, One Gate System, Taman, Clubhouse).
                </p>
                <button
                    type="button"
                    onClick={openCreate}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#9A6B3F] px-4 py-2.5 text-[13px] font-semibold text-white hover:bg-[#7D5530] transition cursor-pointer"
                >
                    <Plus className="h-4 w-4" /> Tambah Fasilitas
                </button>
            </div>

            {showForm && (
                <form
                    onSubmit={handleSubmit}
                    className="rounded-2xl border border-[#9A6B3F] bg-white p-6 space-y-6"
                >
                    <div className="flex items-center justify-between gap-3 min-w-0">
                        <h2 className="font-display text-2xl font-semibold text-[#1C1B18] truncate">
                            {editingId ? `Edit Fasilitas: ${form.name || 'Fasilitas'}` : 'Tambah Fasilitas'}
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

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                        <div>
                            <label className={labelCls}>Nama Fasilitas *</label>
                            <input
                                className={inputCls}
                                required
                                value={form.name}
                                onChange={(e) => setForm({ ...form, name: e.target.value })}
                            />
                        </div>
                        <div>
                            <label className={labelCls}>Kategori *</label>
                            <input
                                className={inputCls}
                                required
                                value={form.category}
                                onChange={(e) => setForm({ ...form, category: e.target.value })}
                            />
                        </div>
                        <div>
                            <label className={labelCls}>Metrik Sorotan</label>
                            <input
                                className={inputCls}
                                placeholder="mis. 1.200 m²"
                                value={form.highlight_metric}
                                onChange={(e) => setForm({ ...form, highlight_metric: e.target.value })}
                            />
                        </div>
                        <div className="md:col-span-3">
                            <label className={labelCls}>Ringkasan *</label>
                            <textarea
                                className={inputCls}
                                rows={2}
                                required
                                value={form.summary}
                                onChange={(e) => setForm({ ...form, summary: e.target.value })}
                            />
                        </div>
                        <div className="md:col-span-3">
                            <label className={labelCls}>Foto Fasilitas</label>
                            <div className="rounded-xl border border-[#E3DDD3] bg-[#FAF8F4] p-4 flex flex-wrap items-center gap-4">
                                {form.image_path && (
                                    <img
                                        src={resolveAssetUrl(form.image_path, '/assets/production/ruang-publik.jpeg')}
                                        alt={form.name || 'Preview Fasilitas'}
                                        className="h-20 w-32 rounded-xl object-cover border border-[#E3DDD3] bg-white shrink-0"
                                    />
                                )}
                                <div className="flex-1 min-w-[200px] space-y-2">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#9A6B3F] hover:bg-[#7D5530] px-3.5 py-1.5 text-xs font-semibold text-white transition">
                                            <Upload className="h-3.5 w-3.5" /> Ganti Foto Fasilitas
                                            <input
                                                type="file"
                                                accept="image/*"
                                                className="hidden"
                                                onChange={(e) => {
                                                    const f = e.target.files?.[0];
                                                    e.currentTarget.value = '';
                                                    void handleUploadImage(f);
                                                }}
                                            />
                                        </label>
                                        <span className="text-xs text-[#524E46]">atau tempel URL foto</span>
                                    </div>
                                    <input
                                        className={`${inputCls} font-mono-tech text-xs`}
                                        value={form.image_path}
                                        onChange={(e) => setForm({ ...form, image_path: e.target.value })}
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center justify-end gap-2.5 border-t border-[#E3DDD3] pt-4">
                        <button
                            type="button"
                            onClick={() => setShowForm(false)}
                            className="px-4 py-2 text-xs font-semibold bg-[#F2EFE9] hover:bg-[#EAE4D8] text-[#1C1B18] rounded-lg transition cursor-pointer"
                        >
                            Batal
                        </button>
                        <button
                            type="submit"
                            disabled={saving}
                            className="px-5 py-2 text-xs font-semibold bg-[#9A6B3F] hover:bg-[#7D5530] text-white rounded-lg disabled:opacity-50 transition cursor-pointer"
                        >
                            {saving ? 'Menyimpan...' : 'Simpan Fasilitas'}
                        </button>
                    </div>
                </form>
            )}

            {loading ? (
                <Text.Body>Memuat fasilitas...</Text.Body>
            ) : (
                <div className="overflow-x-auto rounded-2xl border border-[#E3DDD3] bg-white">
                    <table className="w-full text-left text-[13px]">
                        <thead className="border-b border-[#E3DDD3] bg-[#F2EFE9] font-mono-tech text-[10px] uppercase text-[#666159]">
                            <tr>
                                <th className="px-5 py-3">Fasilitas</th>
                                <th className="px-4 py-3">Kategori</th>
                                <th className="px-4 py-3">Metrik</th>
                                <th className="px-4 py-3">Ringkasan</th>
                                <th className="px-5 py-3 text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E3DDD3]">
                    {items.map((f) => (
                        <tr key={f.id} className="hover:bg-[#FAF8F4]/75">
                            <td className="px-5 py-3">
                                <span className="font-semibold text-[#1C1B18] block truncate max-w-[220px]" title={f.name}>{f.name}</span>
                            </td>
                            <td className="px-4 py-3 text-[#666159] capitalize whitespace-nowrap">{f.category}</td>
                            <td className="px-4 py-3 font-mono-tech text-xs text-[#524E46] whitespace-nowrap">{f.highlight_metric || '-'}</td>
                            <td className="px-4 py-3 text-[#666159]">
                                <span className="block truncate max-w-[320px]" title={f.summary}>{f.summary}</span>
                            </td>
                            <td className="px-5 py-3 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() => openEdit(f)}
                                        className="px-3 py-1.5 text-xs font-medium bg-[#F2EFE9] hover:bg-[#EAE4D8] text-[#1C1B18] rounded-lg transition cursor-pointer"
                                    >
                                        Edit
                                    </button>
                                    <button
                                        type="button"
                                        onClick={async () => {
                                            const ok = await confirm({
                                                title: 'Hapus Fasilitas Kawasan?',
                                                description: `Fasilitas “${f.name}” akan dihapus permanen dari daftar.`,
                                                confirmLabel: 'Ya, Hapus Fasilitas',
                                                variant: 'danger',
                                            });
                                            if (!ok) return;
                                            await adminApi.deleteFacility(f.id);
                                            load();
                                            void notify({
                                                variant: 'success',
                                                title: 'Fasilitas Dihapus',
                                                description: `Fasilitas “${f.name}” berhasil dihapus.`,
                                            });
                                        }}
                                        aria-label={`Hapus ${f.name}`}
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
