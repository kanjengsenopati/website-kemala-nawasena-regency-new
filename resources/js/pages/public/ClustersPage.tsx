import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, MapPin } from 'lucide-react';
import { formatRupiah, publicApi, resolveAssetUrl } from '../../lib/api';
import type { Cluster } from '../../types/domain';

export function ClustersPage() {
    const [clusters, setClusters] = useState<Cluster[]>([]);
    const [statusFilter, setStatusFilter] = useState('all');
    const [bedroomsFilter, setBedroomsFilter] = useState('');
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        setLoading(true);
        publicApi
            .getClusters({ status: statusFilter, bedrooms: bedroomsFilter })
            .then(setClusters)
            .finally(() => setLoading(false));
    }, [statusFilter, bedroomsFilter]);

    return (
        <div className="mx-auto max-w-7xl px-5 py-14 lg:px-10 lg:py-20 space-y-10">
            <header className="flex flex-wrap items-end justify-between gap-6 border-b border-[#DDD5C7] pb-10">
                <div className="max-w-2xl space-y-3">
                    <span className="inline-flex items-center rounded-full bg-[#9A6B3F]/12 px-3 py-1 text-[12px] font-semibold uppercase tracking-[-0.015em] text-[#9A6B3F]">
                        Koleksi Hunian · Kemala Nawasena Residence
                    </span>
                    <h1 className="font-display text-[32px] sm:text-[40px] font-extrabold leading-[1.15] tracking-[-0.025em] text-[#1C1B18]">
                        Klaster &amp; Tipe Hunian Privat
                    </h1>
                    <p className="text-[15px] leading-[1.65] text-[#524E46]">
                        Setiap klaster dirancang dengan orientasi angin, cahaya alami, serta privasi lapis ganda untuk kenyamanan tinggal jangka panjang.
                    </p>
                </div>

                <div className="grid w-full sm:w-auto grid-cols-2 sm:flex sm:flex-wrap items-center gap-3">
                    <select
                        aria-label="Filter status klaster"
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="border border-[#DDD5C7] bg-[#F6F3EC] px-3.5 py-2 text-[13px] text-[#1C1B19] focus:border-[#9A7B4F] focus:outline-none"
                    >
                        <option value="all">Semua Status</option>
                        <option value="available">Tersedia</option>
                        <option value="limited">Terbatas</option>
                        <option value="upcoming">Segera Hadir</option>
                        <option value="sold_out">Terjual Habis</option>
                    </select>
                    <select
                        aria-label="Filter minimal kamar tidur"
                        value={bedroomsFilter}
                        onChange={(e) => setBedroomsFilter(e.target.value)}
                        className="border border-[#DDD5C7] bg-[#F6F3EC] px-3.5 py-2 text-[13px] text-[#1C1B19] focus:border-[#9A7B4F] focus:outline-none"
                    >
                        <option value="">Semua Kamar Tidur</option>
                        <option value="3">Min. 3 Kamar Tidur</option>
                        <option value="4">Min. 4 Kamar Tidur</option>
                        <option value="5">Min. 5 Kamar Tidur</option>
                    </select>
                </div>
            </header>

            {loading ? (
                <div className="py-12 text-[14px] text-[#554F47]">Memuat koleksi klaster...</div>
            ) : clusters.length === 0 ? (
                <div className="border border-[#DDD5C7] bg-[#EFEAE0]/60 p-10 text-center text-[14px] text-[#554F47]">
                    Tidak ada klaster yang sesuai dengan filter pilihan Anda.
                </div>
            ) : (
                <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
                    {clusters.map((cluster, idx) => (
                        <article
                            key={cluster.id}
                            className="group flex flex-col border border-[#DDD5C7] bg-[#F6F3EC] hover:border-[#9A7B4F] transition"
                        >
                            <Link to={`/hunian/${cluster.slug}`} className="block overflow-hidden bg-[#EFEAE0]">
                                <img
                                    src={resolveAssetUrl(cluster.cover_image, '/assets/arch/cluster-courtyard.svg')}
                                    alt={cluster.name}
                                    className="aspect-[16/10] w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                                />
                            </Link>
                            <div className="flex flex-1 flex-col p-6">
                                <div className="flex items-center justify-between gap-2 min-w-0 text-[11px] font-bold uppercase tracking-[-0.015em]">
                                    <span className="text-[#9A7B4F] truncate">
                                        0{idx + 1} · {cluster.architectural_style ?? 'Arsitektur Modern'}
                                    </span>
                                    <span className="shrink-0 border border-[#DDD5C7] px-2 py-0.5 text-[10px] text-[#554F47]">
                                        {cluster.status}
                                    </span>
                                </div>
                                <Link to={`/hunian/${cluster.slug}`} className="mt-2 block min-w-0">
                                    <h2
                                        title={cluster.name}
                                        className="font-editorial text-2xl font-medium text-[#1C1B19] whitespace-nowrap truncate group-hover:text-[#9A7B4F]"
                                    >
                                        {cluster.name}
                                    </h2>
                                </Link>
                                <p className="mt-2 text-[13px] leading-relaxed text-[#554F47] line-clamp-3">
                                    {cluster.description}
                                </p>
                                <div className="mt-auto pt-5">
                                    <div className="flex items-center justify-between border-t border-[#DDD5C7] pt-4">
                                        <div>
                                            <div className="text-[11px] text-[#554F47]">Harga Mulai</div>
                                            <div className="text-[16px] font-bold tabular-nums text-[#1C1B19]">
                                                {formatRupiah(cluster.min_price ?? cluster.starting_price)}
                                            </div>
                                        </div>
                                        <Link
                                            to={`/hunian/${cluster.slug}`}
                                            className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#9A7B4F] hover:text-[#1C1B19]"
                                        >
                                            Lihat Tipe Unit ({cluster.unit_types_count ?? 0})
                                            <ArrowUpRight className="h-4 w-4" />
                                        </Link>
                                    </div>
                                    <div className="mt-2 flex items-center justify-between text-[12px] text-[#554F47]">
                                        <span className="inline-flex items-center gap-1">
                                            <MapPin className="h-3.5 w-3.5 text-[#9A7B4F]" />
                                            {cluster.location_zone ?? 'Kawasan Inti'}
                                        </span>
                                        <span>
                                            {cluster.available_units}/{cluster.total_units} tersedia
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </article>
                    ))}
                </div>
            )}
        </div>
    );
}
