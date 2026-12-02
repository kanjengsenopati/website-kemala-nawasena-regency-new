import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { adminApi, ApiError } from '../../lib/api';
import { useFeedback } from '../../context/FeedbackContext';
import type { MapPoint } from '../../types/domain';
import { Text } from '../../components/ui/Typography';

const EMPTY_POINT = {
    name: '',
    map_layer: 'access' as 'access' | 'masterplan',
    category: 'Transportasi',
    distance_label: '',
    description: '',
    x_percent: 50,
    y_percent: 50,
    sort_order: 1,
    is_published: true,
};

export function MapPointsAdminPage() {
    const { confirm, notify } = useFeedback();
    const [items, setItems] = useState<MapPoint[]>([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [saving, setSaving] = useState(false);
    const [form, setForm] = useState({ ...EMPTY_POINT });
    const [error, setError] = useState<string | null>(null);

    const load = () => {
        setLoading(true);
        adminApi.getMapPoints().then(setItems).finally(() => setLoading(false));
    };

    useEffect(load, []);

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        setSaving(true);
        setError(null);
        try {
            if (editingId) await adminApi.updateMapPoint(editingId, form);
            else await adminApi.createMapPoint(form);
            setShowForm(false);
            load();
            void notify({
                variant: 'success',
                title: editingId ? 'Titik Peta Diperbarui' : 'Titik Peta Ditambahkan',
                description: `Lokasi “${form.name}” telah tersimpan pada layer ${form.map_layer}.`,
            });
        } catch (err) {
            const msg = err instanceof ApiError ? err.message : 'Gagal menyimpan titik peta.';
            setError(msg);
            void notify({ variant: 'error', title: 'Gagal Menyimpan Titik Peta', description: msg });
        } finally {
            setSaving(false);
        }
    };

    const inputCls =
        'w-full rounded-xl border border-[#E3DDD3] bg-white px-3.5 py-2 text-[13px] text-[#1C1B18] focus:border-[#9A6B3F] focus:outline-none';
    const labelCls = 'mb-1 block text-[11px] font-medium text-[#524E46]';

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[13px] text-[#666159]">
                    Kelola titik akses sekitar kawasan (Tol, RS, Sekolah) dan pin koordinat Masterplan interaktif.
                </p>
                <button
                    type="button"
                    onClick={() => {
                        setEditingId(null);
                        setError(null);
                        setForm({ ...EMPTY_POINT, sort_order: items.length + 1 });
                        setShowForm(true);
                    }}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#9A6B3F] px-4 py-2.5 text-[13px] font-semibold text-white hover:bg-[#7D5530] transition cursor-pointer"
                >
                    <Plus className="h-4 w-4" /> Tambah Titik Peta
                </button>
            </div>

            {showForm && (
                <form
                    onSubmit={handleSubmit}
                    className="rounded-xl border border-[#9A6B3F] bg-[#FAF8F4] p-5 space-y-4"
                >
                    <div className="flex items-center justify-between gap-3 min-w-0">
                        <h2 className="font-display text-xl font-semibold text-[#1C1B18] truncate">
                            {editingId ? `Edit Titik Peta: ${form.name}` : 'Tambah Titik Peta'}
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
                        <div className="rounded-xl bg-[#B42318]/10 px-4 py-2 text-[13px] font-semibold text-[#B42318]">
                            {error}
                        </div>
                    )}

                    <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
                        <div className="md:col-span-2">
                            <label className={labelCls}>Nama Lokasi / Zona *</label>
                            <input
                                className={inputCls}
                                required
                                value={form.name}
                                onChange={(e) => setForm({ ...form, name: e.target.value })}
                            />
                        </div>
                        <div>
                            <label className={labelCls}>Layer Peta *</label>
                            <select
                                className={inputCls}
                                value={form.map_layer}
                                onChange={(e) => setForm({ ...form, map_layer: e.target.value as 'access' | 'masterplan' })}
                            >
                                <option value="access">Peta Akses Kawasan</option>
                                <option value="masterplan">Masterplan Klaster</option>
                            </select>
                        </div>
                        <div>
                            <label className={labelCls}>Kategori *</label>
                            <select
                                className={inputCls}
                                value={form.category}
                                onChange={(e) => setForm({ ...form, category: e.target.value })}
                            >
                                <option value="Klaster">Klaster</option>
                                <option value="Transportasi">Transportasi</option>
                                <option value="Kesehatan">Kesehatan</option>
                                <option value="Pendidikan">Pendidikan</option>
                                <option value="Komersial">Komersial</option>
                            </select>
                        </div>
                        <div>
                            <label className={labelCls}>Jarak & Waktu Tempuh</label>
                            <input
                                className={inputCls}
                                placeholder="mis. 9 menit · 4,8 km"
                                value={form.distance_label}
                                onChange={(e) => setForm({ ...form, distance_label: e.target.value })}
                            />
                        </div>
                        <div>
                            <label className={labelCls}>Koordinat X (%)</label>
                            <input
                                className={`${inputCls} font-mono-tech`}
                                type="number"
                                min={5}
                                max={95}
                                value={form.x_percent}
                                onChange={(e) => setForm({ ...form, x_percent: Number(e.target.value) })}
                            />
                        </div>
                        <div>
                            <label className={labelCls}>Koordinat Y (%)</label>
                            <input
                                className={`${inputCls} font-mono-tech`}
                                type="number"
                                min={5}
                                max={95}
                                value={form.y_percent}
                                onChange={(e) => setForm({ ...form, y_percent: Number(e.target.value) })}
                            />
                        </div>
                        <div>
                            <label className={labelCls}>Deskripsi Singkat</label>
                            <input
                                className={inputCls}
                                value={form.description}
                                onChange={(e) => setForm({ ...form, description: e.target.value })}
                            />
                        </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E3DDD3]">
                        <button
                            type="button"
                            onClick={() => setShowForm(false)}
                            className="px-3.5 py-1.5 text-xs font-semibold bg-[#F2EFE9] hover:bg-[#EAE4D8] text-[#1C1B18] rounded-lg cursor-pointer"
                        >
                            Batal
                        </button>
                        <button
                            type="submit"
                            disabled={saving}
                            className="px-4 py-1.5 text-xs font-semibold bg-[#9A6B3F] hover:bg-[#7D5530] text-white rounded-lg disabled:opacity-50 cursor-pointer"
                        >
                            {saving ? 'Menyimpan...' : 'Simpan Titik'}
                        </button>
                    </div>
                </form>
            )}

            {loading ? (
                <Text.Body>Memuat titik peta...</Text.Body>
            ) : (
                <div className="overflow-x-auto rounded-2xl border border-[#E3DDD3] bg-white">
                    <table className="w-full text-left text-[13px]">
                        <thead className="border-b border-[#E3DDD3] bg-[#F2EFE9] font-mono-tech text-[10px] uppercase text-[#666159]">
                            <tr>
                                <th className="px-5 py-3">Nama Lokasi</th>
                                <th className="px-4 py-3">Kategori</th>
                                <th className="px-4 py-3">Layer</th>
                                <th className="px-4 py-3">Jarak & Waktu</th>
                                <th className="px-4 py-3">Koordinat</th>
                                <th className="px-5 py-3 text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E3DDD3]">
                    {items.map((pt) => (
                        <tr key={pt.id} className="hover:bg-[#FAF8F4]/75">
                            <td className="px-5 py-3">
                                <span className="font-semibold text-[#1C1B18] block truncate max-w-[240px]" title={pt.name}>{pt.name}</span>
                            </td>
                            <td className="px-4 py-3 text-[#666159] whitespace-nowrap">{pt.category}</td>
                            <td className="px-4 py-3 whitespace-nowrap">
                                <span className="inline-flex rounded-md bg-[#F2EFE9] px-2 py-0.5 text-[11px] font-semibold text-[#1C1B18]">
                                    {pt.map_layer === 'access' ? 'Akses' : 'Masterplan'}
                                </span>
                            </td>
                            <td className="px-4 py-3 text-[#666159] whitespace-nowrap">{pt.distance_label || '-'}</td>
                            <td className="px-4 py-3 font-mono-tech text-xs text-[#524E46] whitespace-nowrap">
                                {pt.x_percent}%, {pt.y_percent}%
                            </td>
                            <td className="px-5 py-3 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setEditingId(pt.id);
                                            setError(null);
                                            setForm({
                                                name: pt.name,
                                                map_layer: pt.map_layer,
                                                category: pt.category,
                                                distance_label: pt.distance_label ?? '',
                                                description: pt.description ?? '',
                                                x_percent: pt.x_percent,
                                                y_percent: pt.y_percent,
                                                sort_order: pt.sort_order,
                                                is_published: pt.is_published,
                                            });
                                            setShowForm(true);
                                        }}
                                        className="px-2.5 py-1 text-xs font-medium bg-[#F2EFE9] hover:bg-[#EAE4D8] text-[#1C1B18] rounded-md transition cursor-pointer"
                                    >
                                        Edit
                                    </button>
                                    <button
                                        type="button"
                                        onClick={async () => {
                                            const ok = await confirm({
                                                title: 'Hapus Titik Peta?',
                                                description: `Titik lokasi “${pt.name}” akan dihapus dari peta interaktif.`,
                                                confirmLabel: 'Ya, Hapus Titik',
                                                variant: 'danger',
                                            });
                                            if (!ok) return;
                                            await adminApi.deleteMapPoint(pt.id);
                                            load();
                                            void notify({
                                                variant: 'success',
                                                title: 'Titik Peta Dihapus',
                                                description: `Lokasi “${pt.name}” berhasil dihapus.`,
                                            });
                                        }}
                                        aria-label={`Hapus ${pt.name}`}
                                        className="p-1.5 text-[#B42318] hover:bg-[#FCECEB] rounded-md transition cursor-pointer inline-flex align-middle"
                                    >
                                        <Trash2 className="h-3.5 w-3.5" strokeWidth={2} />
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
