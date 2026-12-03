import { useState } from 'react';
import { Clock, Search, X } from 'lucide-react';
import { resolveAssetUrl } from '../../lib/api';
import type { Article } from '../../types/domain';
import { isRichHtml, sanitizeArticleHtml } from '../admin/RichTextEditor';

export function JournalSection({ articles }: { articles: Article[] }) {
    const [category, setCategory] = useState('Semua');
    const [search, setSearch] = useState('');
    const [activeArticle, setActiveArticle] = useState<Article | null>(null);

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
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap gap-2">
                    {categories.map((cat) => (
                        <button
                            key={cat}
                            type="button"
                            onClick={() => setCategory(cat)}
                            className={`rounded-full border px-3.5 py-1.5 text-[12px] font-semibold transition ${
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
                        placeholder="Cari artikel atau topik..."
                        className="w-full rounded-lg border border-[#E3DDD3] bg-white py-2 pl-9 pr-3 text-[13px] text-[#1C1B18] placeholder:text-[#666159] focus:border-[#9A6B3F] focus:outline-none"
                    />
                </div>
            </div>

            {filtered.length === 0 ? (
                <div className="rounded-xl border border-[#E3DDD3] bg-[#F2EFE9] p-8 text-center text-[14px] text-[#666159]">
                    Tidak ada artikel yang cocok dengan pencarian Anda.
                </div>
            ) : (
                <div className="space-y-6">
                    {/* Featured Article */}
                    {featured && (
                        <article
                            onClick={() => setActiveArticle(featured)}
                            className="group cursor-pointer grid grid-cols-1 gap-6 rounded-2xl border border-[#E3DDD3] bg-white p-5 transition hover:border-[#C7BCAA] lg:grid-cols-12 items-center"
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
                                <h3 className="font-display text-2xl md:text-4xl font-semibold leading-tight tracking-tight text-[#1C1B18] group-hover:text-[#9A6B3F] transition">
                                    {featured.title}
                                </h3>
                                <p className="text-[14px] leading-relaxed text-[#666159]">{featured.excerpt}</p>
                                <div className="pt-1 text-[12px] font-semibold text-[#1C1B18]">
                                    {featured.author_name} {featured.published_at ? `· ${featured.published_at}` : ''}
                                </div>
                            </div>
                        </article>
                    )}

                    {/* Secondary Articles */}
                    {rest.length > 0 && (
                        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                            {rest.map((art) => (
                                <article
                                    key={art.id}
                                    onClick={() => setActiveArticle(art)}
                                    className="group cursor-pointer flex flex-col rounded-2xl border border-[#E3DDD3] bg-white p-5 transition hover:border-[#C7BCAA]"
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
                                    <div className="mt-auto pt-4 text-[12px] font-semibold text-[#9A6B3F]">
                                        Baca Selengkapnya →
                                    </div>
                                </article>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* Article Reader Modal */}
            {activeArticle && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1B18]/75 p-4 backdrop-blur-sm overflow-y-auto"
                    onClick={() => setActiveArticle(null)}
                >
                    <div
                        className="my-8 w-full max-w-2xl rounded-2xl border border-[#E3DDD3] bg-[#FAF8F4] text-[#1C1B18] shadow-2xl overflow-hidden"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-start justify-between gap-4 border-b border-[#E3DDD3] bg-[#F2EFE9] px-6 py-4">
                            <div className="min-w-0">
                                <div className="font-mono-tech text-[11px] text-[#9A6B3F]">
                                    {activeArticle.category} · {activeArticle.read_time_minutes} menit baca
                                </div>
                                <h3 className="mt-1 font-display text-2xl sm:text-3xl font-semibold leading-tight text-[#1C1B18]">
                                    {activeArticle.title}
                                </h3>
                                <div className="mt-1 text-[12px] text-[#666159]">
                                    Oleh {activeArticle.author_name} {activeArticle.published_at ? `· ${activeArticle.published_at}` : ''}
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setActiveArticle(null)}
                                aria-label="Tutup artikel"
                                className="rounded-lg border border-[#E3DDD3] bg-white p-1.5 text-[#1C1B18]"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>
                        <div className="p-6 space-y-4 max-h-[72vh] overflow-y-auto">
                            {activeArticle.cover_image && (
                                <img
                                    src={resolveAssetUrl(activeArticle.cover_image)}
                                    alt={activeArticle.title}
                                    className="aspect-[16/9] w-full rounded-xl border border-[#E3DDD3] object-cover bg-[#F2EFE9]"
                                />
                            )}
                            {isRichHtml(activeArticle.body) ? (
                                <div
                                    className="space-y-3 text-[15px] leading-relaxed text-[#1C1B18] [&_h2]:mt-4 [&_h2]:mb-2 [&_h2]:font-display [&_h2]:text-2xl [&_h2]:font-semibold [&_h3]:mt-3 [&_h3]:mb-1.5 [&_h3]:font-display [&_h3]:text-xl [&_h3]:font-semibold [&_p]:mb-3 [&_ul]:mb-3 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:mb-3 [&_ol]:list-decimal [&_ol]:pl-5 [&_blockquote]:my-3 [&_blockquote]:border-l-4 [&_blockquote]:border-[#9A6B3F] [&_blockquote]:bg-[#F2EFE9] [&_blockquote]:px-4 [&_blockquote]:py-2.5 [&_blockquote]:italic [&_a]:text-[#9A6B3F] [&_a]:underline [&_img]:my-3 [&_img]:w-full [&_img]:rounded-xl [&_img]:border [&_img]:border-[#E3DDD3]"
                                    dangerouslySetInnerHTML={{ __html: sanitizeArticleHtml(activeArticle.body) }}
                                />
                            ) : (
                                <div className="space-y-3 text-[15px] leading-relaxed text-[#1C1B18] whitespace-pre-line">
                                    {activeArticle.body}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
