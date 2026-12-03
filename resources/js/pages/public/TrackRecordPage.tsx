import { useEffect, useState } from 'react';
import { Award as AwardIcon, Quote } from 'lucide-react';
import { publicApi } from '../../lib/api';
import type { TrackRecordPayload } from '../../types/domain';

export function TrackRecordPage() {
    const [data, setData] = useState<TrackRecordPayload | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        publicApi
            .getTrackRecord()
            .then(setData)
            .finally(() => setLoading(false));
    }, []);

    if (loading || !data) {
        return <div className="mx-auto max-w-7xl px-5 py-20 text-[14px] text-[#554F47]">Memuat rekam jejak...</div>;
    }

    return (
        <div className="mx-auto max-w-7xl px-5 py-14 lg:px-10 lg:py-20 space-y-16">
            <header className="max-w-3xl space-y-3 border-b border-[#DDD5C7] pb-10">
                <span className="inline-flex items-center rounded-full bg-[#9A6B3F]/12 px-3 py-1 text-[12px] font-semibold uppercase tracking-[-0.015em] text-[#9A6B3F]">
                    Rekam Jejak, Penghargaan &amp; Testimoni
                </span>
                <h1 className="font-display text-[32px] sm:text-[40px] font-extrabold leading-[1.15] tracking-[-0.025em] text-[#1C1B18]">
                    Perjalanan Integritas &amp; Karya Arsitektur
                </h1>
            </header>

            {/* Milestones */}
            <section className="space-y-6">
                <h2 className="font-display text-[26px] md:text-[30px] font-bold tracking-[-0.02em] text-[#1C1B18]">Linimasa Pengembangan</h2>
                <div className="divide-y divide-[#DDD5C7] border-y border-[#DDD5C7]">
                    {data.milestones.map((m) => (
                        <div key={m.id} className="grid grid-cols-1 gap-4 py-6 md:grid-cols-12">
                            <div className="md:col-span-2 font-editorial text-2xl font-semibold text-[#9A7B4F]">
                                {m.year}
                            </div>
                            <div className="md:col-span-4">
                                <div className="text-[16px] font-semibold text-[#1C1B19]">{m.title}</div>
                                <div className="mt-1 text-[12px] text-[#554F47]">
                                    {[m.location, m.project_scale].filter(Boolean).join(' · ')}
                                </div>
                            </div>
                            <p className="md:col-span-6 text-[14px] leading-relaxed text-[#3E3A34]">{m.description}</p>
                        </div>
                    ))}
                </div>
            </section>

            {/* Awards */}
            <section className="space-y-6">
                <h2 className="font-editorial text-3xl font-normal text-[#1C1B19]">Penghargaan & Pengakuan</h2>
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                    {data.awards.map((a) => (
                        <div key={a.id} className="border border-[#DDD5C7] bg-[#EFEAE0]/60 p-6 space-y-3">
                            <div className="flex items-center justify-between gap-2 text-[11px] font-bold uppercase text-[#9A7B4F]">
                                <span className="inline-flex items-center gap-1.5 truncate">
                                    <AwardIcon className="h-4 w-4 shrink-0" />
                                    {a.issuer}
                                </span>
                                <span className="shrink-0 text-[#1C1B19]">{a.year}</span>
                            </div>
                            <h3 title={a.title} className="font-editorial text-xl font-medium text-[#1C1B19] whitespace-nowrap truncate">
                                {a.title}
                            </h3>
                            {a.description && <p className="text-[13px] leading-relaxed text-[#554F47]">{a.description}</p>}
                        </div>
                    ))}
                </div>
            </section>

            {/* Testimonials */}
            <section className="space-y-6">
                <h2 className="font-editorial text-3xl font-normal text-[#1C1B19]">Kata Penghuni & Mitra</h2>
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                    {data.testimonials.map((t) => (
                        <div key={t.id} className="border border-[#DDD5C7] bg-[#F6F3EC] p-7 space-y-4">
                            <Quote className="h-5 w-5 text-[#9A7B4F]" />
                            <p className="font-editorial text-xl leading-relaxed text-[#1C1B19]">“{t.quote}”</p>
                            <div className="border-t border-[#DDD5C7] pt-3 text-[13px]">
                                <div className="font-semibold text-[#1C1B19]">{t.author_name}</div>
                                <div className="text-[12px] text-[#554F47]">
                                    {[t.author_role, t.cluster_name].filter(Boolean).join(' · ')}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </section>
        </div>
    );
}
