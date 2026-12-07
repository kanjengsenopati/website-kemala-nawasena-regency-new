import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Trash2, Upload } from 'lucide-react';
import { adminApi, ApiError, resolveAssetUrl } from '../../lib/api';
import { useFeedback } from '../../context/FeedbackContext';
import type { VirtualTourScene } from '../../types/domain';
import { Text } from '../../components/ui/Typography';

const EMPTY_SCENE = {
    room_code: '05',
    title: '',
    description: '',
    panorama_image: '/assets/panoramas/pano-living.svg',
    hotspot_label: '',
    hotspot_target_code: '01',
    hotspot_yaw: 35,
    hotspot_pitch: -5,
    floorplan_x: 50,
    floorplan_y: 50,
    sort_order: 5,
    is_published: true,
};

export function VirtualToursAdminPage() {
    const { confirm, notify } = useFeedback();
    const [items, setItems] = useState<VirtualTourScene[]>([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [saving, setSaving] = useState(false);
    const [form, setForm] = useState({ ...EMPTY_SCENE });
    const [error, setError] = useState<string | null>(null);

    const load = () => {
        setLoading(true);
        adminApi.getVirtualTours().then(setItems).finally(() => setLoading(false));
    };

    useEffect(load, []);

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        setSaving(true);
        setError(null);
        try {
            if (editingId) await adminApi.updateVirtualTour(editingId, form);
            else await adminApi.createVirtualTour(form);
            setShowForm(false);
            load();
            void notify({
                variant: 'success',
                title: editingId ? 'Ruangan 360° Diperbarui' : 'Ruangan 360° Ditambahkan',
                description: `Scene “${form.room_code}. ${form.title}” siap dilihat di Tur Virtual 360° publik.`,
            });
        } catch (err) {
            const msg = err instanceof ApiError ? err.message : 'Gagal menyimpan scene 360°.';
            setError(msg);
            void notify({ variant: 'error', title: 'Gagal Menyimpan Scene', description: msg });
        } finally {
            setSaving(false);
        }
    };

    const handleUpload = async (file: File | undefined) => {
        if (!file) return;
        try {
            const res = await adminApi.uploadMedia(file);
            setForm((p) => ({ ...p, panorama_image: res.url }));
            void notify({
                variant: 'success',
                title: 'Foto Ruangan Diunggah',
                description: 'Klik Simpan Ruangan untuk menerapkan foto ruangan baru.',
            });
        } catch (err) {
            void notify({
                variant: 'error',
                title: 'Gagal Mengunggah Panorama',
                description: err instanceof ApiError ? err.message : 'Format gambar tidak valid.',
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
                    Kelola daftar ruangan tur virtual (mendukung foto 360° rasio 2:1, foto wide melengkung, maupun foto datar), titik navigasi hotspot, dan posisi pada denah.
                </p>
                <button
                    type="button"
                    onClick={() => {
                        setEditingId(null);
                        setError(null);
                        setForm({
                            ...EMPTY_SCENE,
                            room_code: String(items.length + 1).padStart(2, '0'),
                            sort_order: items.length + 1,
                        });
                        setShowForm(true);
                    }}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#9A6B3F] px-4 py-2.5 text-[13px] font-semibold text-white hover:bg-[#7D5530] transition cursor-pointer"
                >
                    <Plus className="h-4 w-4" /> Tambah Ruangan 360°
                </button>
            </div>

            {showForm && (
                <form
                    onSubmit={handleSubmit}
                    className="rounded-2xl border border-[#9A6B3F] bg-white p-6 space-y-6"
                >
                    <div className="flex items-center justify-between gap-3 min-w-0">
                        <h2 className="font-display text-2xl font-semibold text-[#1C1B18] truncate">
                            {editingId ? `Edit Ruangan 360°: ${form.title || form.room_code}` : 'Tambah Ruangan 360°'}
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
                            <label className={labelCls}>Kode Ruang (01–09) *</label>
                            <input
                                className={`${inputCls} font-mono-tech`}
                                required
                                value={form.room_code}
                                onChange={(e) => setForm({ ...form, room_code: e.target.value })}
                            />
                            <p className="mt-1 text-[11px] text-[#666159]">
                                Kode urutan tampilan ruangan di navigasi tur (mis. 01, 02, 03).
                            </p>
                        </div>
                        <div className="md:col-span-2">
                            <label className={labelCls}>Nama Ruangan *</label>
                            <input
                                className={inputCls}
                                required
                                value={form.title}
                                onChange={(e) => setForm({ ...form, title: e.target.value })}
                            />
                            <p className="mt-1 text-[11px] text-[#666159]">
                                Nama ruangan yang tampil pada judul viewer publik (mis. Teras Depan atau Ruang Tamu).
                            </p>
                        </div>

                        <div className="md:col-span-3">
                            <label className={labelCls}>Foto Ruangan / Panorama (360° 2:1 atau Wide/Datar) *</label>
                            <p className="mb-2 text-[11px] leading-relaxed text-[#524E46]">
                                Mendukung foto kamera 360° (rasio 2:1) maupun foto wide/datar (mis. 1520×336 atau 16:9). Sistem publik otomatis mendeteksi rasio gambar agar tidak timbul garis potongan vertikal (seam).
                            </p>
                            <div className="rounded-xl border border-[#E3DDD3] bg-[#FAF8F4] p-4 flex flex-wrap items-center gap-4">
                                {form.panorama_image && (
                                    <img
                                        src={resolveAssetUrl(form.panorama_image)}
                                        alt={form.title || 'Preview Ruangan'}
                                        className="h-20 w-40 rounded-xl object-cover border border-[#E3DDD3] bg-[#1C1B18] shrink-0"
                                    />
                                )}
                                <div className="flex-1 min-w-[200px] space-y-2">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#9A6B3F] hover:bg-[#7D5530] px-3.5 py-1.5 text-xs font-semibold text-white transition">
                                            <Upload className="h-3.5 w-3.5" /> Unggah / Ganti Foto Ruangan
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
                                        <span className="text-xs text-[#666159]">
                                            atau tempel URL foto panorama / wide
                                        </span>
                                    </div>
                                    <input
                                        className={`${inputCls} font-mono-tech text-xs`}
                                        required
                                        value={form.panorama_image}
                                        onChange={(e) => setForm({ ...form, panorama_image: e.target.value })}
                                    />
                                </div>
                            </div>
                        </div>

                        <div>
                            <label className={labelCls}>Label Hotspot Navigasi</label>
                            <input
                                className={inputCls}
                                placeholder="mis. Menuju Dapur"
                                value={form.hotspot_label}
                                onChange={(e) => setForm({ ...form, hotspot_label: e.target.value })}
                            />
                            <p className="mt-1 text-[11px] text-[#666159]">
                                Teks tombol panah yang diklik pengunjung untuk berpindah ke ruangan tujuan.
                            </p>
                        </div>
                        <div>
                            <label className={labelCls}>Target Kode Ruang</label>
                            <input
                                className={`${inputCls} font-mono-tech`}
                                placeholder="02"
                                value={form.hotspot_target_code}
                                onChange={(e) => setForm({ ...form, hotspot_target_code: e.target.value })}
                            />
                            <p className="mt-1 text-[11px] text-[#666159]">
                                Kode ruang tujuan saat tombol hotspot diklik (mis. 02 untuk menuju Ruang 02).
                            </p>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            <div>
                                <label className={labelCls}>Denah X (%)</label>
                                <input
                                    className={`${inputCls} font-mono-tech`}
                                    type="number"
                                    min={5}
                                    max={95}
                                    value={form.floorplan_x}
                                    onChange={(e) => setForm({ ...form, floorplan_x: Number(e.target.value) })}
                                />
                            </div>
                            <div>
                                <label className={labelCls}>Denah Y (%)</label>
                                <input
                                    className={`${inputCls} font-mono-tech`}
                                    type="number"
                                    min={5}
                                    max={95}
                                    value={form.floorplan_y}
                                    onChange={(e) => setForm({ ...form, floorplan_y: Number(e.target.value) })}
                                />
                            </div>
                            <p className="col-span-2 text-[11px] text-[#666159]">
                                Posisi titik pin ruangan pada peta denah mini (5%–95% dari sisi kiri &amp; atas).
                            </p>
                        </div>

                        <div>
                            <label className={labelCls}>Arah Horizontal Hotspot / Yaw (°)</label>
                            <input
                                className={`${inputCls} font-mono-tech`}
                                type="number"
                                min={-180}
                                max={180}
                                step={0.1}
                                value={form.hotspot_yaw}
                                onChange={(e) => {
                                    const val = Number(e.target.value);
                                    setForm({ ...form, hotspot_yaw: Number.isFinite(val) ? val : 0 });
                                }}
                            />
                            <p className="mt-1 text-[11px] text-[#666159]">
                                Posisi kiri–kanan tombol panah: <code>0°</code> = tengah foto, negatif = kiri, positif = kanan (-180° s/d +180°).
                            </p>
                        </div>
                        <div>
                            <label className={labelCls}>Sudut Vertikal Hotspot / Pitch (°)</label>
                            <input
                                className={`${inputCls} font-mono-tech`}
                                type="number"
                                min={-90}
                                max={90}
                                step={0.1}
                                value={form.hotspot_pitch}
                                onChange={(e) => {
                                    const val = Number(e.target.value);
                                    setForm({ ...form, hotspot_pitch: Number.isFinite(val) ? val : 0 });
                                }}
                            />
                            <p className="mt-1 text-[11px] text-[#666159]">
                                Ketinggian atas–bawah tombol panah: <code>0°</code> = tengah, negatif = turun ke lantai, positif = naik ke atas (-90° s/d +90°).
                            </p>
                        </div>

                        <div className="md:col-span-3">
                            <label className={labelCls}>Deskripsi Sudut Pandang</label>
                            <textarea
                                className={inputCls}
                                rows={2}
                                value={form.description}
                                onChange={(e) => setForm({ ...form, description: e.target.value })}
                            />
                            <p className="mt-1 text-[11px] text-[#666159]">
                                Narasi singkat mengenai ruangan atau fitur utama yang sedang dilihat pengunjung pada viewer publik.
                            </p>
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
                            {saving ? 'Menyimpan...' : 'Simpan Ruangan'}
                        </button>
                    </div>
                </form>
            )}

            {loading ? (
                <Text.Body>Memuat ruangan Tur 360°...</Text.Body>
            ) : (
                <div className="overflow-x-auto rounded-2xl border border-[#E3DDD3] bg-white">
                    <table className="w-full text-left text-[13px]">
                        <thead className="border-b border-[#E3DDD3] bg-[#F2EFE9] font-mono-tech text-[10px] uppercase text-[#666159]">
                            <tr>
                                <th className="px-5 py-3">Ruangan</th>
                                <th className="px-4 py-3">Kode</th>
                                <th className="px-4 py-3">Hotspot</th>
                                <th className="px-4 py-3">Denah (X, Y)</th>
                                <th className="px-5 py-3 text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E3DDD3]">
                    {items.map((s) => (
                        <tr key={s.id} className="hover:bg-[#FAF8F4]/75">
                            <td className="px-5 py-3">
                                <div className="flex items-center gap-3 min-w-0">
                                    <img
                                        src={resolveAssetUrl(s.panorama_image)}
                                        alt={s.title}
                                        className="h-9 w-[72px] shrink-0 rounded-lg object-cover bg-[#1C1B18] border border-[#E3DDD3]"
                                    />
                                    <span className="font-semibold text-[#1C1B18] truncate max-w-[240px]" title={s.title}>{s.title}</span>
                                </div>
                            </td>
                            <td className="px-4 py-3 font-mono-tech text-xs text-[#9A6B3F]">{s.room_code}</td>
                            <td className="px-4 py-3 text-[#666159] whitespace-nowrap">
                                {s.hotspot_label || '-'}{s.hotspot_target_code ? ` → ${s.hotspot_target_code}` : ''}
                            </td>
                            <td className="px-4 py-3 font-mono-tech text-xs text-[#524E46] whitespace-nowrap">
                                {s.floorplan_x}%, {s.floorplan_y}%
                            </td>
                            <td className="px-5 py-3 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setEditingId(s.id);
                                            setError(null);
                                            setForm({
                                                room_code: s.room_code,
                                                title: s.title,
                                                description: s.description ?? '',
                                                panorama_image: s.panorama_image,
                                                hotspot_label: s.hotspot_label ?? '',
                                                hotspot_target_code: s.hotspot_target_code ?? '',
                                                hotspot_yaw: s.hotspot_yaw,
                                                hotspot_pitch: s.hotspot_pitch,
                                                floorplan_x: s.floorplan_x,
                                                floorplan_y: s.floorplan_y,
                                                sort_order: s.sort_order,
                                                is_published: s.is_published,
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
                                                title: 'Hapus Ruangan Tur 360°?',
                                                description: `Ruangan “${s.room_code}. ${s.title}” akan dihapus dari Tur Virtual 360°.`,
                                                confirmLabel: 'Ya, Hapus Ruangan',
                                                variant: 'danger',
                                            });
                                            if (!ok) return;
                                            await adminApi.deleteVirtualTour(s.id);
                                            load();
                                            void notify({
                                                variant: 'success',
                                                title: 'Ruangan 360° Dihapus',
                                                description: `Ruangan “${s.title}” berhasil dihapus.`,
                                            });
                                        }}
                                        aria-label={`Hapus ${s.title}`}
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
