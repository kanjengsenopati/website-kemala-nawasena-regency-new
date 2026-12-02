import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { adminApi, ApiError } from '../../lib/api';
import { useFeedback } from '../../context/FeedbackContext';
import type { Faq } from '../../types/domain';
import { Text } from '../../components/ui/Typography';

export function FaqsAdminPage() {
    const { confirm, notify } = useFeedback();
    const [items, setItems] = useState<Faq[]>([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [saving, setSaving] = useState(false);
    const [form, setForm] = useState({
        category: 'Simulasi KPR',
        question: '',
        answer: '',
        sort_order: 1,
        is_published: true,
    });

    const load = () => {
        setLoading(true);
        adminApi.getFaqs().then(setItems).finally(() => setLoading(false));
    };

    useEffect(load, []);

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            if (editingId) await adminApi.updateFaq(editingId, form);
            else await adminApi.createFaq(form);
            setShowForm(false);
            load();
            void notify({
                variant: 'success',
                title: editingId ? 'FAQ Diperbarui' : 'FAQ Ditambahkan',
                description: 'Pertanyaan & jawaban telah tersimpan ke halaman FAQ publik.',
            });
        } catch (err) {
            void notify({
                variant: 'error',
                title: 'Gagal Menyimpan FAQ',
                description: err instanceof ApiError ? err.message : 'Terjadi kesalahan saat menyimpan FAQ.',
            });
        } finally {
            setSaving(false);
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
                        Katalog & Konten · Bantuan Calon Pembeli
                    </div>
                    <h1 className="mt-1 font-display text-3xl md:text-4xl font-semibold tracking-tight text-[#1C1B18]">
                        FAQ Pembeli
                    </h1>
                </div>
                <button
                    type="button"
                    onClick={() => {
                        setEditingId(null);
                        setForm({
                            category: 'Simulasi KPR',
                            question: '',
                            answer: '',
                            sort_order: items.length + 1,
                            is_published: true,
                        });
                        setShowForm(true);
                    }}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#9A6B3F] px-4 py-2.5 text-[13px] font-semibold text-white hover:bg-[#7D5530] transition cursor-pointer"
                >
                    <Plus className="h-4 w-4" /> Tambah Pertanyaan FAQ
                </button>
            </div>

            {showForm && (
                <form
                    onSubmit={handleSubmit}
                    className="rounded-2xl border border-[#9A6B3F] bg-white p-6 space-y-6"
                >
                    <div className="flex items-center justify-between gap-3 min-w-0">
                        <h2 className="font-display text-2xl font-semibold text-[#1C1B18] truncate">
                            {editingId ? 'Edit Pertanyaan FAQ' : 'Tambah Pertanyaan FAQ'}
                        </h2>
                        <button
                            type="button"
                            onClick={() => setShowForm(false)}
                            className="shrink-0 text-xs font-medium text-[#666159] hover:text-[#1C1B18] cursor-pointer"
                        >
                            Batal
                        </button>
                    </div>

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                        <div>
                            <label className={labelCls}>Kategori Topik *</label>
                            <select
                                className={inputCls}
                                value={form.category}
                                onChange={(e) => setForm({ ...form, category: e.target.value })}
                            >
                                <option value="Simulasi KPR">Simulasi KPR</option>
                                <option value="Booking Fee">Booking Fee</option>
                                <option value="Kunjungan Lokasi">Kunjungan Lokasi</option>
                            </select>
                        </div>
                        <div>
                            <label className={labelCls}>Urutan Tampil</label>
                            <input
                                className={`${inputCls} font-mono-tech`}
                                type="number"
                                min={1}
                                value={form.sort_order}
                                onChange={(e) => setForm({ ...form, sort_order: Number(e.target.value) })}
                            />
                        </div>
                        <div>
                            <label className={labelCls}>Status Terbit</label>
                            <select
                                className={inputCls}
                                value={form.is_published ? 'published' : 'draft'}
                                onChange={(e) => setForm({ ...form, is_published: e.target.value === 'published' })}
                            >
                                <option value="published">Terbit</option>
                                <option value="draft">Draf</option>
                            </select>
                        </div>
                        <div className="md:col-span-3">
                            <label className={labelCls}>Pertanyaan *</label>
                            <input
                                className={inputCls}
                                required
                                value={form.question}
                                onChange={(e) => setForm({ ...form, question: e.target.value })}
                            />
                        </div>
                        <div className="md:col-span-3">
                            <label className={labelCls}>Jawaban Lengkap *</label>
                            <textarea
                                className={inputCls}
                                rows={3}
                                required
                                value={form.answer}
                                onChange={(e) => setForm({ ...form, answer: e.target.value })}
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
                            {saving ? 'Menyimpan...' : 'Simpan FAQ'}
                        </button>
                    </div>
                </form>
            )}

            {loading ? (
                <Text.Body>Memuat FAQ...</Text.Body>
            ) : (
                <div className="overflow-x-auto rounded-2xl border border-[#E3DDD3] bg-white">
                    <table className="w-full text-left text-[13px]">
                        <thead className="border-b border-[#E3DDD3] bg-[#F2EFE9] font-mono-tech text-[10px] uppercase text-[#666159]">
                            <tr>
                                <th className="px-5 py-3">#</th>
                                <th className="px-4 py-3">Pertanyaan & Jawaban</th>
                                <th className="px-4 py-3">Kategori</th>
                                <th className="px-4 py-3">Status</th>
                                <th className="px-5 py-3 text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E3DDD3]">
                    {items.map((f) => (
                        <tr key={f.id} className="hover:bg-[#FAF8F4]/75 align-top">
                            <td className="px-5 py-3.5 font-mono-tech text-xs text-[#9A6B3F]">{String(f.sort_order).padStart(2, '0')}</td>
                            <td className="px-4 py-3.5">
                                <div className="font-semibold text-[#1C1B18] truncate max-w-[420px]" title={f.question}>{f.question}</div>
                                <div className="mt-0.5 text-xs text-[#666159] truncate max-w-[420px]" title={f.answer}>{f.answer}</div>
                            </td>
                            <td className="px-4 py-3.5 text-[#666159] whitespace-nowrap">{f.category}</td>
                            <td className="px-4 py-3.5">
                                <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${f.is_published ? 'bg-[#2E6F40]/12 text-[#2E6F40]' : 'bg-[#F2EFE9] text-[#666159]'}`}>
                                    {f.is_published ? 'Terbit' : 'Draf'}
                                </span>
                            </td>
                            <td className="px-5 py-3.5 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setEditingId(f.id);
                                            setForm({
                                                category: f.category,
                                                question: f.question,
                                                answer: f.answer,
                                                sort_order: f.sort_order,
                                                is_published: f.is_published,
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
                                                title: 'Hapus Pertanyaan FAQ?',
                                                description: `FAQ “${f.question}” akan dihapus permanen.`,
                                                confirmLabel: 'Ya, Hapus FAQ',
                                                variant: 'danger',
                                            });
                                            if (!ok) return;
                                            await adminApi.deleteFaq(f.id);
                                            load();
                                            void notify({
                                                variant: 'success',
                                                title: 'FAQ Berhasil Dihapus',
                                                description: 'Item FAQ telah dihapus dari daftar.',
                                            });
                                        }}
                                        aria-label={`Hapus ${f.question}`}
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
