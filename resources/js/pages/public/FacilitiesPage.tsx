import { useEffect, useState } from 'react';
import { publicApi, resolveAssetUrl } from '../../lib/api';
import type { Facility } from '../../types/domain';

export function FacilitiesPage() {
    const [facilities, setFacilities] = useState<Facility[]>([]);
    const [category, setCategory] = useState('all');
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        setLoading(true);
        publicApi
            .getFacilities(category)
            .then(setFacilities)
            .finally(() => setLoading(false));
    }, [category]);

    const categories = ['all', ...Array.from(new Set(facilities.map((f) => f.category)))];

    return (
        <div className="mx-auto max-w-7xl px-5 py-14 lg:px-10 lg:py-20 space-y-10">
            <header className="flex flex-wrap items-end justify-between gap-6 border-b border-[#DDD5C7] pb-10">
                <div className="max-w-2xl space-y-3">
                    <span className="inline-flex items-center rounded-full bg-[#9A6B3F]/12 px-3 py-1 text-[12px] font-semibold uppercase tracking-[-0.015em] text-[#9A6B3F]">
                        Ekosistem &amp; Fasilitas Kawasan
                    </span>
                    <h1 className="font-display text-[32px] sm:text-[40px] font-extrabold leading-[1.15] tracking-[-0.025em] text-[#1C1B18]">
                        Dirancang untuk Keseimbangan Hidup
                    </h1>
                    <p className="text-[15px] leading-[1.65] text-[#524E46]">
                        Setiap fasilitas komunal dan infrastruktur lingkungan dihadirkan secara terkurasi untuk mendukung kenyamanan, kesehatan, dan keamanan penghuni.
                    </p>
                </div>

                <div className="flex flex-wrap gap-2">
                    {categories.map((cat) => (
                        <button
                            key={cat}
                            type="button"
                            onClick={() => setCategory(cat)}
                            className={`px-3.5 py-1.5 text-[12px] font-medium border transition ${
                                category === cat
                                    ? 'border-[#1C1B19] bg-[#1C1B19] text-[#F6F3EC]'
                                    : 'border-[#DDD5C7] bg-[#F6F3EC] text-[#554F47] hover:border-[#9A7B4F]'
                            }`}
                        >
                            {cat === 'all' ? 'Semua Kategori' : cat}
                        </button>
                    ))}
                </div>
            </header>

            {loading ? (
                <div className="text-[14px] text-[#554F47]">Memuat fasilitas...</div>
            ) : (
                <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
                    {facilities.map((fac) => (
                        <article key={fac.id} className="border border-[#DDD5C7] bg-[#F6F3EC] flex flex-col">
                            {fac.image_path && (
                                <img
                                    src={resolveAssetUrl(fac.image_path)}
                                    alt={fac.name}
                                    className="aspect-[16/10] w-full object-cover bg-[#EFEAE0] border-b border-[#DDD5C7]"
                                />
                            )}
                            <div className="p-6 space-y-3 flex-1 flex flex-col">
                                <div className="flex items-center justify-between gap-2 min-w-0">
                                    <span className="text-[11px] font-bold uppercase tracking-[-0.015em] text-[#9A7B4F] truncate">
                                        {fac.category}
                                    </span>
                                    {fac.highlight_metric && (
                                        <span className="shrink-0 whitespace-nowrap text-[12px] font-semibold text-[#1C1B19]">
                                            {fac.highlight_metric}
                                        </span>
                                    )}
                                </div>
                                <h2
                                    title={fac.name}
                                    className="font-editorial text-2xl font-medium text-[#1C1B19] whitespace-nowrap truncate"
                                >
                                    {fac.name}
                                </h2>
                                <p className="text-[13px] leading-relaxed text-[#554F47]">{fac.summary}</p>
                                {fac.description && (
                                    <p className="mt-auto pt-3 border-t border-[#DDD5C7]/70 text-[12px] leading-relaxed text-[#554F47]">
                                        {fac.description}
                                    </p>
                                )}
                            </div>
                        </article>
                    ))}
                </div>
            )}
        </div>
    );
}
