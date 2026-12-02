import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { adminApi } from '../../lib/api';
import { useFeedback } from '../../context/FeedbackContext';
import type { Award, Milestone, Testimonial } from '../../types/domain';
import { Text } from '../../components/ui/Typography';

export function TrackRecordAdminPage() {
    const { confirm, notify } = useFeedback();
    const [tab, setTab] = useState<'milestones' | 'awards' | 'testimonials'>('milestones');
    const [milestones, setMilestones] = useState<Milestone[]>([]);
    const [awards, setAwards] = useState<Award[]>([]);
    const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
    const [loading, setLoading] = useState(true);

    const [mForm, setMForm] = useState({ year: '2026', title: '', description: '', location: '' });
    const [aForm, setAForm] = useState({ year: '2026', title: '', issuer: '', description: '' });
    const [tForm, setTForm] = useState({ author_name: '', author_role: '', cluster_name: '', quote: '', rating: 5 });

    const load = () => {
        setLoading(true);
        Promise.all([adminApi.getMilestones(), adminApi.getAwards(), adminApi.getTestimonials()])
            .then(([m, a, t]) => {
                setMilestones(m);
                setAwards(a);
                setTestimonials(t);
            })
            .finally(() => setLoading(false));
    };

    useEffect(load, []);

    const inputCls =
        'w-full rounded-xl border border-[#E3DDD3] bg-white px-3.5 py-2 text-[14px] text-[#1C1B18] focus:border-[#9A6B3F] focus:outline-none';

    const addMilestone = async (e: FormEvent) => {
        e.preventDefault();
        await adminApi.createMilestone({ ...mForm, is_published: true });
        const title = mForm.title;
        setMForm({ year: '2026', title: '', description: '', location: '' });
        load();
        void notify({ variant: 'success', title: 'Milestone Ditambahkan', description: `Linimasa “${title}” berhasil disimpan.` });
    };

    const addAward = async (e: FormEvent) => {
        e.preventDefault();
        await adminApi.createAward({ ...aForm, is_published: true });
        const title = aForm.title;
        setAForm({ year: '2026', title: '', issuer: '', description: '' });
        load();
        void notify({ variant: 'success', title: 'Penghargaan Ditambahkan', description: `Penghargaan “${title}” berhasil disimpan.` });
    };

    const addTestimonial = async (e: FormEvent) => {
        e.preventDefault();
        await adminApi.createTestimonial({ ...tForm, is_featured: true, is_published: true });
        const name = tForm.author_name;
        setTForm({ author_name: '', author_role: '', cluster_name: '', quote: '', rating: 5 });
        load();
        void notify({ variant: 'success', title: 'Testimoni Ditambahkan', description: `Testimoni dari “${name}” berhasil disimpan.` });
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[13px] text-[#666159]">
                    Kelola linimasa pengembangan, penghargaan resmi, serta testimoni penghuni Kemala Nawasena.
                </p>
                <div className="inline-flex rounded-xl border border-[#E3DDD3] bg-[#F2EFE9] p-1">
                    {(['milestones', 'awards', 'testimonials'] as const).map((k) => (
                        <button
                            key={k}
                            type="button"
                            onClick={() => setTab(k)}
                            className={`rounded-lg px-3.5 py-1.5 text-[12px] font-semibold transition cursor-pointer ${
                                tab === k ? 'bg-[#1C1B18] text-[#FAF8F4]' : 'text-[#524E46] hover:text-[#1C1B18]'
                            }`}
                        >
                            {k === 'milestones'
                                ? `Milestones (${milestones.length})`
                                : k === 'awards'
                                  ? `Penghargaan (${awards.length})`
                                  : `Testimoni (${testimonials.length})`}
                        </button>
                    ))}
                </div>
            </div>

            {loading ? (
                <Text.Body>Memuat data...</Text.Body>
            ) : tab === 'milestones' ? (
                <div className="space-y-4">
                    <form
                        onSubmit={addMilestone}
                        className="rounded-2xl border border-[#9A6B3F]/40 bg-white p-5 grid grid-cols-1 gap-3 md:grid-cols-4"
                    >
                        <input className={`${inputCls} font-mono-tech`} required placeholder="Tahun (2026)" value={mForm.year} onChange={(e) => setMForm({ ...mForm, year: e.target.value })} />
                        <input className={inputCls} required placeholder="Judul Milestone" value={mForm.title} onChange={(e) => setMForm({ ...mForm, title: e.target.value })} />
                        <input className={inputCls} required placeholder="Deskripsi singkat" value={mForm.description} onChange={(e) => setMForm({ ...mForm, description: e.target.value })} />
                        <button type="submit" className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#9A6B3F] hover:bg-[#7D5530] px-4 py-2 text-[13px] font-semibold text-white transition cursor-pointer">
                            <Plus className="h-4 w-4" /> Tambah
                        </button>
                    </form>
                    <div className="overflow-x-auto rounded-2xl border border-[#E3DDD3] bg-white">
                        <table className="w-full text-left text-[13px]">
                            <thead className="border-b border-[#E3DDD3] bg-[#F2EFE9] font-mono-tech text-[10px] uppercase text-[#666159]">
                                <tr>
                                    <th className="px-5 py-3">Tahun</th>
                                    <th className="px-4 py-3">Judul Milestone</th>
                                    <th className="px-4 py-3">Deskripsi</th>
                                    <th className="px-5 py-3 text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#E3DDD3]">
                                {milestones.map((m) => (
                                    <tr key={m.id} className="hover:bg-[#FAF8F4]/75">
                                        <td className="px-5 py-3 font-mono-tech font-semibold text-[#9A6B3F] whitespace-nowrap">{m.year}</td>
                                        <td className="px-4 py-3 font-semibold text-[#1C1B18] whitespace-nowrap">{m.title}</td>
                                        <td className="px-4 py-3 text-[#666159]">
                                            <span className="block truncate max-w-[380px]" title={m.description}>{m.description}</span>
                                        </td>
                                        <td className="px-5 py-3 text-right whitespace-nowrap">
                                            <button
                                                type="button"
                                                onClick={async () => {
                                                    const ok = await confirm({
                                                        title: 'Hapus Milestone?',
                                                        description: `Milestone “${m.year} — ${m.title}” akan dihapus permanen.`,
                                                        confirmLabel: 'Ya, Hapus',
                                                        variant: 'danger',
                                                    });
                                                    if (!ok) return;
                                                    await adminApi.deleteMilestone(m.id);
                                                    load();
                                                    void notify({ variant: 'success', title: 'Milestone Dihapus', description: `Milestone “${m.title}” berhasil dihapus.` });
                                                }}
                                                aria-label={`Hapus ${m.title}`}
                                                className="p-1.5 text-[#B42318] hover:bg-[#FCECEB] rounded-lg transition cursor-pointer inline-flex"
                                            >
                                                <Trash2 className="h-4 w-4" strokeWidth={2} />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            ) : tab === 'awards' ? (
                <div className="space-y-4">
                    <form
                        onSubmit={addAward}
                        className="rounded-2xl border border-[#9A6B3F]/40 bg-white p-5 grid grid-cols-1 gap-3 md:grid-cols-4"
                    >
                        <input className={`${inputCls} font-mono-tech`} required placeholder="Tahun" value={aForm.year} onChange={(e) => setAForm({ ...aForm, year: e.target.value })} />
                        <input className={inputCls} required placeholder="Nama Penghargaan" value={aForm.title} onChange={(e) => setAForm({ ...aForm, title: e.target.value })} />
                        <input className={inputCls} required placeholder="Pemberi Penghargaan" value={aForm.issuer} onChange={(e) => setAForm({ ...aForm, issuer: e.target.value })} />
                        <button type="submit" className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#9A6B3F] hover:bg-[#7D5530] px-4 py-2 text-[13px] font-semibold text-white transition cursor-pointer">
                            <Plus className="h-4 w-4" /> Tambah
                        </button>
                    </form>
                    <div className="overflow-x-auto rounded-2xl border border-[#E3DDD3] bg-white">
                        <table className="w-full text-left text-[13px]">
                            <thead className="border-b border-[#E3DDD3] bg-[#F2EFE9] font-mono-tech text-[10px] uppercase text-[#666159]">
                                <tr>
                                    <th className="px-5 py-3">Tahun</th>
                                    <th className="px-4 py-3">Nama Penghargaan</th>
                                    <th className="px-4 py-3">Pemberi</th>
                                    <th className="px-5 py-3 text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#E3DDD3]">
                                {awards.map((a) => (
                                    <tr key={a.id} className="hover:bg-[#FAF8F4]/75">
                                        <td className="px-5 py-3 font-mono-tech font-semibold text-[#9A6B3F] whitespace-nowrap">{a.year}</td>
                                        <td className="px-4 py-3 font-semibold text-[#1C1B18]">{a.title}</td>
                                        <td className="px-4 py-3 text-[#666159]">{a.issuer}</td>
                                        <td className="px-5 py-3 text-right whitespace-nowrap">
                                            <button
                                                type="button"
                                                onClick={async () => {
                                                    const ok = await confirm({
                                                        title: 'Hapus Penghargaan?',
                                                        description: `Penghargaan “${a.title}” akan dihapus permanen.`,
                                                        confirmLabel: 'Ya, Hapus',
                                                        variant: 'danger',
                                                    });
                                                    if (!ok) return;
                                                    await adminApi.deleteAward(a.id);
                                                    load();
                                                    void notify({ variant: 'success', title: 'Penghargaan Dihapus', description: `Penghargaan “${a.title}” berhasil dihapus.` });
                                                }}
                                                aria-label={`Hapus ${a.title}`}
                                                className="p-1.5 text-[#B42318] hover:bg-[#FCECEB] rounded-lg transition cursor-pointer inline-flex"
                                            >
                                                <Trash2 className="h-4 w-4" strokeWidth={2} />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            ) : (
                <div className="space-y-4">
                    <form
                        onSubmit={addTestimonial}
                        className="rounded-2xl border border-[#9A6B3F]/40 bg-white p-5 grid grid-cols-1 gap-3 md:grid-cols-4"
                    >
                        <input className={inputCls} required placeholder="Nama Penghuni" value={tForm.author_name} onChange={(e) => setTForm({ ...tForm, author_name: e.target.value })} />
                        <input className={inputCls} placeholder="Profesi / Peran" value={tForm.author_role} onChange={(e) => setTForm({ ...tForm, author_role: e.target.value })} />
                        <input className={inputCls} required placeholder="Kutipan Testimoni" value={tForm.quote} onChange={(e) => setTForm({ ...tForm, quote: e.target.value })} />
                        <button type="submit" className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#9A6B3F] hover:bg-[#7D5530] px-4 py-2 text-[13px] font-semibold text-white transition cursor-pointer">
                            <Plus className="h-4 w-4" /> Tambah
                        </button>
                    </form>
                    <div className="overflow-x-auto rounded-2xl border border-[#E3DDD3] bg-white">
                        <table className="w-full text-left text-[13px]">
                            <thead className="border-b border-[#E3DDD3] bg-[#F2EFE9] font-mono-tech text-[10px] uppercase text-[#666159]">
                                <tr>
                                    <th className="px-5 py-3">Penghuni</th>
                                    <th className="px-4 py-3">Peran & Klaster</th>
                                    <th className="px-4 py-3">Kutipan</th>
                                    <th className="px-5 py-3 text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#E3DDD3]">
                                {testimonials.map((t) => (
                                    <tr key={t.id} className="hover:bg-[#FAF8F4]/75">
                                        <td className="px-5 py-3 font-semibold text-[#1C1B18] whitespace-nowrap">{t.author_name}</td>
                                        <td className="px-4 py-3 text-[#666159] whitespace-nowrap">
                                            {t.author_role}{t.cluster_name ? ` · ${t.cluster_name}` : ''}
                                        </td>
                                        <td className="px-4 py-3 text-[#524E46]">
                                            <span className="block truncate max-w-[380px]" title={t.quote}>“{t.quote}”</span>
                                        </td>
                                        <td className="px-5 py-3 text-right whitespace-nowrap">
                                            <button
                                                type="button"
                                                onClick={async () => {
                                                    const ok = await confirm({
                                                        title: 'Hapus Testimoni?',
                                                        description: `Testimoni dari “${t.author_name}” akan dihapus permanen.`,
                                                        confirmLabel: 'Ya, Hapus',
                                                        variant: 'danger',
                                                    });
                                                    if (!ok) return;
                                                    await adminApi.deleteTestimonial(t.id);
                                                    load();
                                                    void notify({ variant: 'success', title: 'Testimoni Dihapus', description: `Testimoni “${t.author_name}” berhasil dihapus.` });
                                                }}
                                                aria-label={`Hapus ${t.author_name}`}
                                                className="p-1.5 text-[#B42318] hover:bg-[#FCECEB] rounded-lg transition cursor-pointer inline-flex"
                                            >
                                                <Trash2 className="h-4 w-4" strokeWidth={2} />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
}
