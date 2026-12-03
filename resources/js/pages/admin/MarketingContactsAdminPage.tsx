import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Trash2, Upload } from 'lucide-react';
import { adminApi, ApiError, resolveAssetUrl } from '../../lib/api';
import { useFeedback } from '../../context/FeedbackContext';
import type { MarketingContact } from '../../types/domain';
import { Text } from '../../components/ui/Typography';

const EMPTY_AGENT = {
    name: '',
    role_label: 'Property Consultant',
    phone_display: '0811-2577-800',
    whatsapp_number: '628112577800',
    avatar_url: '',
    sort_order: 1,
    is_active: true,
};

export function MarketingContactsAdminPage() {
    const { confirm, notify } = useFeedback();
    const [items, setItems] = useState<MarketingContact[]>([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [saving, setSaving] = useState(false);
    const [form, setForm] = useState({ ...EMPTY_AGENT });
    const [error, setError] = useState<string | null>(null);

    const load = () => {
        setLoading(true);
        adminApi.getMarketingContacts().then(setItems).finally(() => setLoading(false));
    };

    useEffect(load, []);

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        setSaving(true);
        setError(null);
        try {
            const payload = { ...form, avatar_url: form.avatar_url || null };
            if (editingId) await adminApi.updateMarketingContact(editingId, payload);
            else await adminApi.createMarketingContact(payload);
            setShowForm(false);
            load();
            void notify({
                variant: 'success',
                title: editingId ? 'Agen Marketing Diperbarui' : 'Agen Marketing Ditambahkan',
                description: `Kontak “${form.name}” telah tersimpan dan langsung tampil di kartu hunian & kontak.`,
            });
        } catch (err) {
            const msg = err instanceof ApiError ? err.message : 'Gagal menyimpan agen marketing.';
            setError(msg);
            void notify({ variant: 'error', title: 'Gagal Menyimpan Agen', description: msg });
        } finally {
            setSaving(false);
        }
    };

    const handleUpload = async (file: File | undefined) => {
        if (!file) return;
        try {
            const res = await adminApi.uploadMedia(file);
            setForm((p) => ({ ...p, avatar_url: res.url }));
            void notify({
                variant: 'success',
                title: 'Avatar Agen Diunggah',
                description: 'Klik Simpan Agen untuk menerapkan foto profil baru.',
            });
        } catch (err) {
            void notify({
                variant: 'error',
                title: 'Gagal Mengunggah Avatar',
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
                    Kelola daftar konsultan pemasaran resmi dan nomor WhatsApp aktif untuk halaman publik.
                </p>
                <button
                    type="button"
                    onClick={() => {
                        setEditingId(null);
                        setError(null);
                        setForm({ ...EMPTY_AGENT, sort_order: items.length + 1 });
                        setShowForm(true);
                    }}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#9A6B3F] px-4 py-2.5 text-[13px] font-semibold text-white hover:bg-[#7D5530] transition cursor-pointer"
                >
                    <Plus className="h-4 w-4" /> Tambah Agen
                </button>
            </div>

            {showForm && (
                <form
                    onSubmit={handleSubmit}
                    className="rounded-2xl border border-[#9A6B3F] bg-white p-6 space-y-6"
                >
                    <div className="flex items-center justify-between gap-3 min-w-0">
                        <h2 className="font-display text-2xl font-semibold text-[#1C1B18] truncate">
                            {editingId ? `Edit Agen: ${form.name || 'Marketing'}` : 'Tambah Agen Marketing'}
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
                            <label className={labelCls}>Nama Agen *</label>
                            <input
                                className={inputCls}
                                required
                                value={form.name}
                                onChange={(e) => setForm({ ...form, name: e.target.value })}
                            />
                        </div>
                        <div>
                            <label className={labelCls}>Peran / Jabatan</label>
                            <input
                                className={inputCls}
                                value={form.role_label}
                                onChange={(e) => setForm({ ...form, role_label: e.target.value })}
                            />
                        </div>
                        <div>
                            <label className={labelCls}>Nomor Telepon (Tampilan) *</label>
                            <input
                                className={`${inputCls} font-mono-tech`}
                                required
                                value={form.phone_display}
                                onChange={(e) => setForm({ ...form, phone_display: e.target.value })}
                            />
                        </div>
                        <div>
                            <label className={labelCls}>Nomor WhatsApp (628...) *</label>
                            <input
                                className={`${inputCls} font-mono-tech`}
                                required
                                value={form.whatsapp_number}
                                onChange={(e) => setForm({ ...form, whatsapp_number: e.target.value })}
                            />
                            {form.whatsapp_number.replace(/[^\d]/g, '').length >= 10 && (
                                <div className="mt-1 font-mono-tech text-[11px] font-medium text-[#2E6F40]">
                                    ✓ Siap dipakai: +{form.whatsapp_number.replace(/[^\d]/g, '')}
                                </div>
                            )}
                        </div>

                        <div className="md:col-span-2">
                            <label className={labelCls}>Foto Profil Agen (Opsional)</label>
                            <div className="rounded-xl border border-[#E3DDD3] bg-[#FAF8F4] p-4 flex flex-wrap items-center gap-4">
                                {form.avatar_url && (
                                    <img
                                        src={resolveAssetUrl(form.avatar_url)}
                                        alt={form.name || 'Avatar'}
                                        className="h-16 w-16 rounded-xl object-cover border border-[#E3DDD3] bg-white shrink-0"
                                    />
                                )}
                                <div className="flex-1 min-w-[200px] space-y-2">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#9A6B3F] hover:bg-[#7D5530] px-3.5 py-1.5 text-xs font-semibold text-white transition">
                                            <Upload className="h-3.5 w-3.5" /> Ganti Foto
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
                                        {form.avatar_url && (
                                            <button
                                                type="button"
                                                onClick={() => setForm({ ...form, avatar_url: '' })}
                                                className="text-xs font-medium text-[#B42318] hover:underline cursor-pointer"
                                            >
                                                Hapus Foto
                                            </button>
                                        )}
                                    </div>
                                    <input
                                        className={`${inputCls} font-mono-tech text-xs`}
                                        value={form.avatar_url}
                                        onChange={(e) => setForm({ ...form, avatar_url: e.target.value })}
                                        placeholder="URL foto atau unggah dari perangkat"
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E3DDD3] pt-4">
                        <label className="inline-flex items-center gap-2 rounded-xl border border-[#E3DDD3] bg-[#FAF8F4] px-3.5 py-2 text-xs font-medium text-[#1C1B18] cursor-pointer">
                            <input
                                type="checkbox"
                                className="accent-[#9A6B3F]"
                                checked={form.is_active}
                                onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                            />
                            Aktif (tampil di Kartu Unit, Modal KPR & Kontak)
                        </label>
                        <div className="flex items-center gap-2.5">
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
                                {saving ? 'Menyimpan...' : 'Simpan Agen'}
                            </button>
                        </div>
                    </div>
                </form>
            )}

            {loading ? (
                <Text.Body>Memuat tim marketing...</Text.Body>
            ) : (
                <div className="overflow-x-auto rounded-2xl border border-[#E3DDD3] bg-white">
                    <table className="w-full text-left text-[13px]">
                        <thead className="border-b border-[#E3DDD3] bg-[#F2EFE9] font-mono-tech text-[10px] uppercase text-[#666159]">
                            <tr>
                                <th className="px-5 py-3">Agen</th>
                                <th className="px-4 py-3">Peran</th>
                                <th className="px-4 py-3">Telepon / WhatsApp</th>
                                <th className="px-4 py-3">Status</th>
                                <th className="px-5 py-3 text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E3DDD3]">
                    {items.map((a) => (
                        <tr key={a.id} className="hover:bg-[#FAF8F4]/75">
                            <td className="px-5 py-3.5">
                                <div className="flex items-center gap-3 min-w-0">
                                    {a.avatar_url ? (
                                        <img src={resolveAssetUrl(a.avatar_url)} alt={a.name} className="h-8 w-8 shrink-0 rounded-lg object-cover border border-[#E3DDD3]" />
                                    ) : (
                                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1C1B18] font-mono-tech text-[11px] font-semibold text-[#FAF8F4]">
                                            {a.name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()}
                                        </span>
                                    )}
                                    <span className="font-semibold text-[#1C1B18] truncate max-w-[200px]" title={a.name}>{a.name}</span>
                                </div>
                            </td>
                            <td className="px-4 py-3.5 text-[#666159] whitespace-nowrap">{a.role_label}</td>
                            <td className="px-4 py-3.5 font-mono-tech text-xs text-[#524E46] whitespace-nowrap">
                                {a.phone_display} · +{a.whatsapp_number}
                            </td>
                            <td className="px-4 py-3.5">
                                <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${a.is_active ? 'bg-[#2E6F40]/12 text-[#2E6F40]' : 'bg-[#F2EFE9] text-[#666159]'}`}>
                                    {a.is_active ? 'Aktif' : 'Nonaktif'}
                                </span>
                            </td>
                            <td className="px-5 py-3.5 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setEditingId(a.id);
                                            setError(null);
                                            setForm({
                                                name: a.name,
                                                role_label: a.role_label,
                                                phone_display: a.phone_display,
                                                whatsapp_number: a.whatsapp_number,
                                                avatar_url: a.avatar_url ?? '',
                                                sort_order: a.sort_order,
                                                is_active: a.is_active,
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
                                                title: 'Hapus Agen Marketing?',
                                                description: `Kontak “${a.name}” akan dihapus dari daftar Tim Marketing Resmi.`,
                                                confirmLabel: 'Ya, Hapus Agen',
                                                variant: 'danger',
                                            });
                                            if (!ok) return;
                                            await adminApi.deleteMarketingContact(a.id);
                                            load();
                                            void notify({
                                                variant: 'success',
                                                title: 'Agen Marketing Dihapus',
                                                description: `Kontak “${a.name}” berhasil dihapus.`,
                                            });
                                        }}
                                        aria-label={`Hapus ${a.name}`}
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
