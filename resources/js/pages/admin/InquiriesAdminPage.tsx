import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { adminApi, formatDate } from '../../lib/api';
import { useFeedback } from '../../context/FeedbackContext';
import type { Inquiry } from '../../types/domain';

export function InquiriesAdminPage() {
    const { confirm, notify } = useFeedback();
    const [allItems, setAllItems] = useState<Inquiry[]>([]);
    const [statusFilter, setStatusFilter] = useState('all');
    const [loading, setLoading] = useState(true);

    const load = () => {
        setLoading(true);
        adminApi.getInquiries('all').then(setAllItems).finally(() => setLoading(false));
    };

    useEffect(load, []);

    const updateStatus = async (id: number, status: string) => {
        await adminApi.updateInquiry(id, { status });
        load();
        void notify({
            variant: 'success',
            title: 'Status Prospek Diperbarui',
            description: `Status permintaan kunjungan berhasil diubah menjadi “${status}”.`,
        });
    };

    const filtered = statusFilter === 'all' ? allItems : allItems.filter((i) => i.status === statusFilter);

    return (
        <div className="space-y-6">
            <div>
                <div className="font-mono-tech text-[11px] uppercase text-[#9A6B3F]">Utama · Prospek & Survei</div>
                <h1 className="mt-1 font-display text-3xl md:text-4xl font-semibold tracking-tight text-[#1C1B18]">
                    Prospek Masuk
                </h1>
            </div>

            {/* 4 Warm Editorial KPI Cards */}
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {[
                    { label: 'Total Pesan Masuk', val: allItems.length },
                    { label: 'Menunggu Tindak Lanjut', val: allItems.filter((i) => i.status === 'new').length },
                    { label: 'Jadwal Survei', val: allItems.filter((i) => i.status === 'scheduled').length },
                    { label: 'Selesai Ditangani', val: allItems.filter((i) => i.status === 'closed').length },
                ].map((c) => (
                    <div key={c.label} className="rounded-2xl border border-[#E3DDD3] bg-white p-5">
                        <div className="text-[12px] text-[#666159]">{c.label}</div>
                        <div className="mt-1.5 font-mono-tech text-2xl font-semibold text-[#1C1B18]">{c.val}</div>
                    </div>
                ))}
            </div>

            {/* 5 Status Filter Pills */}
            <div className="inline-flex flex-wrap gap-1 rounded-xl border border-[#E3DDD3] bg-[#F2EFE9] p-1">
                {[
                    { v: 'all', l: 'Semua' },
                    { v: 'new', l: 'Baru' },
                    { v: 'contacted', l: 'Dihubungi' },
                    { v: 'scheduled', l: 'Jadwal Survei' },
                    { v: 'closed', l: 'Selesai' },
                ].map((s) => (
                    <button
                        key={s.v}
                        type="button"
                        onClick={() => setStatusFilter(s.v)}
                        className={`rounded-lg px-3.5 py-1.5 text-[12px] font-semibold transition cursor-pointer ${
                            statusFilter === s.v ? 'bg-[#1C1B18] text-[#FAF8F4]' : 'text-[#666159] hover:text-[#1C1B18]'
                        }`}
                    >
                        {s.l}
                    </button>
                ))}
            </div>

            {/* 6-Column Editorial Table */}
            <div className="overflow-x-auto rounded-2xl border border-[#E3DDD3] bg-white">
                <table className="w-full text-left text-[13px]">
                    <thead className="border-b border-[#E3DDD3] bg-[#F2EFE9] font-mono-tech text-[10px] uppercase text-[#666159]">
                        <tr>
                            <th className="px-5 py-3">Calon Pembeli</th>
                            <th className="px-4 py-3">Kontak</th>
                            <th className="px-4 py-3">Minat Unit</th>
                            <th className="px-4 py-3">Kunjungan</th>
                            <th className="px-4 py-3">Status</th>
                            <th className="px-5 py-3 text-right">Aksi</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E3DDD3]">
                        {loading ? (
                            <tr>
                                <td colSpan={6} className="px-5 py-6 text-[#666159]">Memuat prospek...</td>
                            </tr>
                        ) : filtered.length === 0 ? (
                            <tr>
                                <td colSpan={6} className="px-5 py-8 text-center text-[#666159]">Belum ada pesan prospek pada filter ini.</td>
                            </tr>
                        ) : (
                            filtered.map((inq) => (
                                <tr key={inq.id} className="hover:bg-[#FAF8F4]/70 align-top">
                                    <td className="px-5 py-3.5 max-w-xs">
                                        <div className="font-semibold text-[#1C1B18]">{inq.full_name}</div>
                                        <div className="text-[12px] text-[#666159] line-clamp-2 mt-0.5">{inq.message}</div>
                                    </td>
                                    <td className="px-4 py-3.5">
                                        <div className="font-mono-tech text-[12px] text-[#1C1B18]">{inq.phone}</div>
                                        <div className="text-[11px] text-[#666159]">{inq.email}</div>
                                    </td>
                                    <td className="px-4 py-3.5">
                                        <div className="font-medium text-[#1C1B18]">{inq.cluster?.name ?? inq.subject}</div>
                                        {inq.unit_type && <div className="text-[11px] text-[#9A6B3F]">{inq.unit_type.name}</div>}
                                    </td>
                                    <td className="px-4 py-3.5 font-mono-tech text-[12px] text-[#524E46] whitespace-nowrap">
                                        {formatDate(inq.preferred_visit_date)}
                                    </td>
                                    <td className="px-4 py-3.5">
                                        <select
                                            value={inq.status}
                                            onChange={(e) => updateStatus(inq.id, e.target.value)}
                                            className="rounded-lg border border-[#E3DDD3] bg-[#FAF8F4] px-2.5 py-1 text-[12px] font-semibold text-[#1C1B18] focus:border-[#9A6B3F] focus:outline-none"
                                        >
                                            <option value="new">Baru</option>
                                            <option value="contacted">Dihubungi</option>
                                            <option value="scheduled">Jadwal Survei</option>
                                            <option value="closed">Selesai</option>
                                        </select>
                                    </td>
                                    <td className="px-5 py-3.5 text-right">
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                const ok = await confirm({
                                                    title: 'Hapus Pesan Prospek?',
                                                    description: `Permintaan kunjungan dari “${inq.full_name}” akan dihapus permanen.`,
                                                    confirmLabel: 'Ya, Hapus Pesan',
                                                    variant: 'danger',
                                                });
                                                if (!ok) return;
                                                await adminApi.deleteInquiry(inq.id);
                                                load();
                                                void notify({
                                                    variant: 'success',
                                                    title: 'Pesan Prospek Dihapus',
                                                    description: `Data prospek “${inq.full_name}” telah dihapus.`,
                                                });
                                            }}
                                            className="rounded-lg p-1.5 text-[#B42318] hover:bg-[#FCECEB] cursor-pointer"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </button>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
