import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Trash2, Upload } from 'lucide-react';
import { adminApi, ApiError, resolveAssetUrl } from '../../lib/api';
import { useFeedback } from '../../context/FeedbackContext';
import type { Cluster } from '../../types/domain';
import { Text } from '../../components/ui/Typography';
import { CurrencyInput } from '../../components/ui/CurrencyInput';

const EMPTY_CLUSTER = {
    name: '',
    tagline: '',
    description: '',
    architectural_style: 'Javanese Modernist',
    location_zone: 'Zona Utara',
    starting_price: 843000000,
    total_units: 12,
    available_units: 6,
    status: 'available',
    cover_image: '/assets/production/hero-entrance.jpeg',
    is_featured: true,
    is_published: true,
    sort_order: 1,
};

export function ClustersAdminPage() {
    const { confirm, notify } = useFeedback();
    const [items, setItems] = useState<Cluster[]>([]);
    const [loading, setLoading] = useState(true);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [showForm, setShowForm] = useState(false);
    const [form, setForm] = useState({ ...EMPTY_CLUSTER });
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const load = () => {
        setLoading(true);
        adminApi
            .getClusters()
            .then(setItems)
            .finally(() => setLoading(false));
    };

    useEffect(load, []);

    const openCreate = () => {
        setEditingId(null);
        setForm({ ...EMPTY_CLUSTER });
        setError(null);
        setShowForm(true);
    };

    const openEdit = (c: Cluster) => {
        setEditingId(c.id);
        setForm({
            name: c.name,
            tagline: c.tagline ?? '',
            description: c.description,
            architectural_style: c.architectural_style ?? '',
            location_zone: c.location_zone ?? '',
            starting_price: c.starting_price,
            total_units: c.total_units,
            available_units: c.available_units,
            status: c.status,
            cover_image: c.cover_image ?? '',
            is_featured: c.is_featured,
            is_published: c.is_published,
            sort_order: c.sort_order,
        });
        setError(null);
        setShowForm(true);
    };

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        setSaving(true);
        setError(null);
        try {
            if (editingId) {
                await adminApi.updateCluster(editingId, form);
            } else {
                await adminApi.createCluster(form);
            }
            setShowForm(false);
            load();
            void notify({
                variant: 'success',
                title: editingId ? 'Klaster Berhasil Diperbarui' : 'Klaster Baru Ditambahkan',
                description: `Data klaster “${form.name}” telah tersimpan dan langsung aktif di website publik.`,
            });
        } catch (err) {
            const msg = err instanceof ApiError ? err.message : 'Gagal menyimpan klaster.';
            setError(msg);
            void notify({ variant: 'error', title: 'Gagal Menyimpan Klaster', description: msg });
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (c: Cluster) => {
        const ok = await confirm({
            title: 'Hapus Klaster Hunian?',
            description: `Klaster “${c.name}” akan dihapus permanen dari database SQLite.`,
            confirmLabel: 'Ya, Hapus Klaster',
            variant: 'danger',
        });
        if (!ok) return;
        try {
            await adminApi.deleteCluster(c.id);
            load();
            void notify({
                variant: 'success',
                title: 'Klaster Berhasil Dihapus',
                description: `Klaster “${c.name}” telah dihapus dari sistem.`,
            });
        } catch (err) {
            void notify({
                variant: 'error',
                title: 'Gagal Menghapus Klaster',
                description: err instanceof ApiError ? err.message : 'Terjadi kesalahan saat menghapus data.',
            });
        }
    };

    const handleUpload = async (file: File | undefined) => {
        if (!file) return;
        try {
            const res = await adminApi.uploadMedia(file);
            setForm((p) => ({ ...p, cover_image: res.url }));
            void notify({
                variant: 'success',
                title: 'Gambar Cover Diunggah',
                description: 'Klik Simpan Klaster untuk menerapkan gambar cover baru.',
            });
        } catch (err) {
            void notify({
                variant: 'error',
                title: 'Gagal Mengunggah Gambar',
                description: err instanceof ApiError ? err.message : 'Format gambar tidak didukung.',
            });
        }
    };

    const inputCls =
        'w-full rounded-xl border border-[#E3DDD3] bg-white px-3.5 py-2.5 text-[14px] text-[#1C1B18] focus:border-[#9A6B3F] focus:outline-none';
    const labelCls = 'mb-1.5 block text-[12px] font-medium text-[#524E46]';

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[13px] text-[#666159]">
                    Kelola profil klaster hunian, zona lokasi, ketersediaan kavling, dan foto sampul utama.
                </p>
                <button
                    type="button"
                    onClick={openCreate}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#9A6B3F] px-4 py-2.5 text-[13px] font-semibold text-white hover:bg-[#7D5530] transition cursor-pointer"
                >
                    <Plus className="h-4 w-4" /> Tambah Klaster
                </button>
            </div>

            {showForm && (
                <form
                    onSubmit={handleSubmit}
                    className="rounded-2xl border border-[#9A6B3F] bg-white p-6 space-y-6"
                >
                    <div className="flex items-center justify-between gap-3 min-w-0">
                        <h2 className="font-display text-2xl font-semibold text-[#1C1B18] truncate">
                            {editingId ? `Edit Klaster: ${form.name || 'Klaster'}` : 'Tambah Klaster Baru'}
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
                            <label className={labelCls}>Nama Klaster *</label>
                            <input
                                className={inputCls}
                                required
                                value={form.name}
                                onChange={(e) => setForm({ ...form, name: e.target.value })}
                            />
                        </div>
                        <div>
                            <label className={labelCls}>Tagline</label>
                            <input
                                className={inputCls}
                                value={form.tagline}
                                onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                            />
                        </div>
                        <div>
                            <label className={labelCls}>Harga Mulai (IDR) *</label>
                            <CurrencyInput
                                required
                                value={form.starting_price}
                                onChange={(v) => setForm({ ...form, starting_price: v })}
                            />
                        </div>
                        <div>
                            <label className={labelCls}>Status Ketersediaan *</label>
                            <select
                                className={inputCls}
                                value={form.status}
                                onChange={(e) => setForm({ ...form, status: e.target.value })}
                            >
                                <option value="available">Tersedia</option>
                                <option value="limited">Terbatas</option>
                                <option value="upcoming">Segera Hadir</option>
                                <option value="sold_out">Terjual</option>
                            </select>
                        </div>
                        <div>
                            <label className={labelCls}>Gaya Arsitektur</label>
                            <input
                                className={inputCls}
                                value={form.architectural_style}
                                onChange={(e) => setForm({ ...form, architectural_style: e.target.value })}
                            />
                        </div>
                        <div>
                            <label className={labelCls}>Zona Lokasi</label>
                            <input
                                className={inputCls}
                                value={form.location_zone}
                                onChange={(e) => setForm({ ...form, location_zone: e.target.value })}
                            />
                        </div>
                        <div>
                            <label className={labelCls}>Total Unit</label>
                            <input
                                className={`${inputCls} font-mono-tech`}
                                type="number"
                                min={1}
                                value={form.total_units}
                                onChange={(e) => setForm({ ...form, total_units: Number(e.target.value) })}
                            />
                        </div>
                        <div>
                            <label className={labelCls}>Unit Tersedia</label>
                            <input
                                className={`${inputCls} font-mono-tech`}
                                type="number"
                                min={0}
                                value={form.available_units}
                                onChange={(e) => setForm({ ...form, available_units: Number(e.target.value) })}
                            />
                        </div>

                        <div className="md:col-span-2">
                            <label className={labelCls}>Foto Sampul Klaster</label>
                            <div className="rounded-xl border border-[#E3DDD3] bg-[#FAF8F4] p-4 flex flex-wrap items-center gap-4">
                                {form.cover_image && (
                                    <img
                                        src={resolveAssetUrl(form.cover_image)}
                                        alt={form.name || 'Preview Cover'}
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
                                        <span className="text-xs text-[#666159]">atau tempel URL gambar</span>
                                    </div>
                                    <input
                                        className={`${inputCls} font-mono-tech text-xs`}
                                        value={form.cover_image}
                                        onChange={(e) => setForm({ ...form, cover_image: e.target.value })}
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="md:col-span-2">
                            <label className={labelCls}>Deskripsi Klaster *</label>
                            <textarea
                                className={inputCls}
                                rows={3}
                                required
                                value={form.description}
                                onChange={(e) => setForm({ ...form, description: e.target.value })}
                            />
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E3DDD3] pt-4">
                        <div className="flex flex-wrap items-center gap-3">
                            <label className="inline-flex items-center gap-2 rounded-xl border border-[#E3DDD3] bg-[#FAF8F4] px-3.5 py-2 text-xs font-medium text-[#1C1B18] cursor-pointer">
                                <input
                                    type="checkbox"
                                    className="accent-[#9A6B3F]"
                                    checked={form.is_featured}
                                    onChange={(e) => setForm({ ...form, is_featured: e.target.checked })}
                                />
                                Tampilkan di Beranda (Featured)
                            </label>
                            <label className="inline-flex items-center gap-2 rounded-xl border border-[#E3DDD3] bg-[#FAF8F4] px-3.5 py-2 text-xs font-medium text-[#1C1B18] cursor-pointer">
                                <input
                                    type="checkbox"
                                    className="accent-[#9A6B3F]"
                                    checked={form.is_published}
                                    onChange={(e) => setForm({ ...form, is_published: e.target.checked })}
                                />
                                Publikasikan
                            </label>
                        </div>

                        <div className="flex items-center gap-2.5">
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
                                {saving ? 'Menyimpan...' : 'Simpan Klaster'}
                            </button>
                        </div>
                    </div>
                </form>
            )}

            {loading ? (
                <Text.Body>Memuat klaster...</Text.Body>
            ) : (
                <div className="overflow-x-auto rounded-2xl border border-[#E3DDD3] bg-white">
                    <table className="w-full text-left text-[13px]">
                        <thead className="border-b border-[#E3DDD3] bg-[#F2EFE9] font-mono-tech text-[10px] uppercase text-[#666159]">
                            <tr>
                                <th className="px-5 py-3">Klaster</th>
                                <th className="px-4 py-3">Gaya & Zona</th>
                                <th className="px-4 py-3">Unit</th>
                                <th className="px-4 py-3">Harga Mulai</th>
                                <th className="px-4 py-3">Status</th>
                                <th className="px-5 py-3 text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E3DDD3]">
                    {items.map((c) => (
                        <tr key={c.id} className="hover:bg-[#FAF8F4]/75">
                            <td className="px-5 py-3.5">
                                <div className="flex items-center gap-3 min-w-0">
                                    <img
                                        src={resolveAssetUrl(c.cover_image, '/assets/production/hero-entrance.jpeg')}
                                        alt={c.name}
                                        className="h-9 w-12 shrink-0 rounded-lg object-cover bg-[#F2EFE9] border border-[#E3DDD3]"
                                    />
                                    <span className="font-semibold text-[#1C1B18] truncate max-w-[220px]" title={c.name}>{c.name}</span>
                                </div>
                            </td>
                            <td className="px-4 py-3.5 text-[#666159] whitespace-nowrap">
                                {c.architectural_style || '-'} · {c.location_zone || '-'}
                            </td>
                            <td className="px-4 py-3.5 font-mono-tech text-xs text-[#524E46] whitespace-nowrap">
                                {c.available_units}/{c.total_units}
                            </td>
                            <td className="px-4 py-3.5 whitespace-nowrap">
                                <Text.Amount value={c.starting_price} />
                            </td>
                            <td className="px-4 py-3.5">
                                <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${c.is_published ? 'bg-[#2E6F40]/12 text-[#2E6F40]' : 'bg-[#F2EFE9] text-[#666159]'}`}>
                                    {c.is_published ? 'Terbit' : 'Draf'}
                                </span>
                            </td>
                            <td className="px-5 py-3.5 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() => openEdit(c)}
                                        className="px-3 py-1.5 text-xs font-medium bg-[#F2EFE9] hover:bg-[#EAE4D8] text-[#1C1B18] rounded-lg transition cursor-pointer"
                                    >
                                        Edit
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleDelete(c)}
                                        aria-label={`Hapus ${c.name}`}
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
