import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, Search } from 'lucide-react';
import { formatDate, resolveAssetUrl } from '../../lib/api';
import { DEFAULT_LANDING_CONTENT } from '../../lib/landingContent';
import type { Article, LandingContent } from '../../types/domain';

export function JournalSection({
    articles,
    content,
}: {
    articles: Article[];
    content?: LandingContent['journal'];
}) {
    const copy = content ?? DEFAULT_LANDING_CONTENT.journal;
    const [category, setCategory] = useState('Semua');
    const [search, setSearch] = useState('');

    const categories = ['Semua', ...Array.from(new Set(articles.map((a) => a.category)))];

    const filtered = articles.filter((a) => {
        const matchCat = category === 'Semua' || a.category === category;
        const q = search.trim().toLowerCase();
        const matchQ =
            q === '' ||
            a.title.toLowerCase().includes(q) ||
            a.excerpt.toLowerCase().includes(q) ||
            a.category.toLowerCase().includes(q);
        return matchCat && matchQ;
    });

    const featured = filtered[0];
    const rest = filtered.slice(1);

    return (
        <div className="space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex w-full sm:w-auto flex-nowrap sm:flex-wrap gap-2 overflow-x-auto no-scrollbar pb-1 sm:pb-0">
                    {categories.map((cat) => (
                        <button
                            key={cat}
                            type="button"
                            onClick={() => setCategory(cat)}
                            className={`shrink-0 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-[12px] font-semibold transition cursor-pointer ${
                                category === cat
                                    ? 'border-[#1C1B18] bg-[#1C1B18] text-[#FAF8F4]'
                                    : 'border-[#E3DDD3] bg-white text-[#666159] hover:border-[#9A6B3F]'
                            }`}
                        >
                            {cat}
                        </button>
                    ))}
                </div>
                <div className="relative w-full sm:w-64">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#666159]" />
                    <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder={copy.search_placeholder}
                        className="w-full rounded-lg border border-[#E3DDD3] bg-white py-2 pl-9 pr-3 text-[13px] text-[#1C1B18] placeholder:text-[#666159] focus:border-[#9A6B3F] focus:outline-none"
                    />
                </div>
            </div>

            {filtered.length === 0 ? (
                <div className="rounded-xl border border-[#E3DDD3] bg-[#F2EFE9] p-8 text-center text-[14px] text-[#666159]">
                    {copy.empty_message}
                </div>
            ) : (
                <div className="space-y-6">
                    {/* Featured Article -> Dedicated /berita/:slug */}
                    {featured && (
                        <Link
                            to={`/berita/${featured.slug}`}
                            className="group grid grid-cols-1 gap-6 rounded-2xl border border-[#E3DDD3] bg-white p-5 transition hover:border-[#9A6B3F]/60 hover:shadow-[0_12px_32px_rgb(0,0,0,0.05)] lg:grid-cols-12 items-center"
                        >
                            <div className="lg:col-span-6 overflow-hidden rounded-xl bg-[#F2EFE9]">
                                <img
                                    src={resolveAssetUrl(featured.cover_image, '/assets/arch/facility-clubhouse.svg')}
                                    alt={featured.title}
                                    className="aspect-[16/10] w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                                />
                            </div>
                            <div className="lg:col-span-6 space-y-3">
                                <div className="flex items-center gap-3 font-mono-tech text-[11px] text-[#9A6B3F]">
                                    <span>{featured.category}</span>
                                    <span>·</span>
                                    <span className="inline-flex items-center gap-1 text-[#666159]">
                                        <Clock className="h-3 w-3" /> {featured.read_time_minutes} mnt baca
                                    </span>
                                </div>
                                <h3 className="font-display text-[22px] md:text-[26px] font-bold leading-[1.25] tracking-[-0.02em] text-[#1C1B18] group-hover:text-[#9A6B3F] transition">
                                    {featured.title}
                                </h3>
                                <p className="text-[15px] leading-[1.65] text-[#524E46]">{featured.excerpt}</p>
                                <div className="flex items-center justify-between gap-3 pt-1">
                                    <span className="text-[12px] font-semibold text-[#1C1B18]">
                                        {featured.author_name} {featured.published_at ? `· ${formatDate(featured.published_at)}` : ''}
                                    </span>
                                    <span className="text-[12px] font-semibold text-[#9A6B3F] group-hover:translate-x-0.5 transition">
                                        {copy.read_more_label}
                                    </span>
                                </div>
                            </div>
                        </Link>
                    )}

                    {/* Secondary Articles -> Dedicated /berita/:slug */}
                    {rest.length > 0 && (
                        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                            {rest.map((art) => (
                                <Link
                                    key={art.id}
                                    to={`/berita/${art.slug}`}
                                    className="group flex flex-col rounded-2xl border border-[#E3DDD3] bg-white p-5 transition hover:border-[#9A6B3F]/60 hover:shadow-[0_10px_28px_rgb(0,0,0,0.04)]"
                                >
                                    <div className="flex items-center justify-between gap-2 font-mono-tech text-[11px] text-[#9A6B3F]">
                                        <span className="truncate">{art.category}</span>
                                        <span className="shrink-0 text-[#666159]">{art.read_time_minutes} mnt</span>
                                    </div>
                                    <h3 className="mt-2 font-display text-2xl font-semibold leading-snug text-[#1C1B18] group-hover:text-[#9A6B3F] transition">
                                        {art.title}
                                    </h3>
                                    <p className="mt-2 text-[13px] leading-relaxed text-[#666159] line-clamp-3">
                                        {art.excerpt}
                                    </p>
                                    <div className="mt-auto pt-4 text-[12px] font-semibold text-[#9A6B3F] group-hover:translate-x-0.5 transition">
                                        {copy.read_more_label}
                                    </div>
                                </Link>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
