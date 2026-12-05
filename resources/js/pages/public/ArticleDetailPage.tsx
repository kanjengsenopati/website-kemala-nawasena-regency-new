import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
    ArrowLeft,
    ArrowRight,
    Calendar,
    Check,
    Clock,
    Copy,
    Mail,
    Share2,
    User as UserIcon,
} from 'lucide-react';
import { formatDate, publicApi, resolveAssetUrl } from '../../lib/api';
import type { Article, CompanyProfile } from '../../types/domain';
import { isRichHtml, sanitizeArticleHtml } from '../../components/admin/RichTextEditor';
import { SocialLinksBar } from '../../components/public/SocialLinksBar';

export function ArticleDetailPage() {
    const { slug } = useParams<{ slug: string }>();
    const navigate = useNavigate();

    const [article, setArticle] = useState<Article | null>(null);
    const [related, setRelated] = useState<Article[]>([]);
    const [profile, setProfile] = useState<CompanyProfile | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);
    const [readProgress, setReadProgress] = useState(0);

    useEffect(() => {
        window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
        if (!slug) return;

        setLoading(true);
        setError(null);

        Promise.all([
            publicApi.getArticle(slug),
            publicApi.getArticles().catch(() => [] as Article[]),
            publicApi.getProfile().catch(() => null),
        ])
            .then(([art, allArticles, prof]) => {
                setArticle(art);
                setRelated(allArticles.filter((a) => a.slug !== art.slug).slice(0, 3));
                setProfile(prof);
            })
            .catch((err) => {
                setError(err instanceof Error ? err.message : 'Artikel tidak ditemukan.');
            })
            .finally(() => setLoading(false));
    }, [slug]);

    useEffect(() => {
        const onScroll = () => {
            const doc = document.documentElement;
            const total = doc.scrollHeight - doc.clientHeight;
            if (total <= 0) {
                setReadProgress(0);
                return;
            }
            setReadProgress(Math.min(100, Math.max(0, (window.scrollY / total) * 100)));
        };
        window.addEventListener('scroll', onScroll, { passive: true });
        onScroll();
        return () => window.removeEventListener('scroll', onScroll);
    }, [article]);

    const shareUrl = useMemo(() => {
        if (typeof window === 'undefined') return '';
        return window.location.href;
    }, [slug]);

    const shareTitle = article?.title ?? 'Artikel Kemala Nawasena Residence';

    const shareLinks = useMemo(() => {
        const encodedUrl = encodeURIComponent(shareUrl);
        const encodedText = encodeURIComponent(`${shareTitle} — Kemala Nawasena Residence`);
        return [
            {
                key: 'whatsapp',
                label: 'WhatsApp',
                href: `https://wa.me/?text=${encodedText}%20${encodedUrl}`,
            },
            {
                key: 'facebook',
                label: 'Facebook',
                href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
            },
            {
                key: 'x',
                label: 'X / Twitter',
                href: `https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}`,
            },
            {
                key: 'linkedin',
                label: 'LinkedIn',
                href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
            },
        ];
    }, [shareUrl, shareTitle]);

    const handleCopyLink = async () => {
        try {
            await navigator.clipboard.writeText(shareUrl);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 2200);
        } catch {
            // fallback for non-HTTPS local preview
            const el = document.createElement('textarea');
            el.value = shareUrl;
            document.body.appendChild(el);
            el.select();
            document.execCommand('copy');
            document.body.removeChild(el);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 2200);
        }
    };

    const goSchedule = () => {
        navigate('/');
        window.setTimeout(() => {
            document.getElementById('kontak')?.scrollIntoView({ behavior: 'smooth' });
        }, 120);
    };

    if (loading) {
        return (
            <div className="mx-auto max-w-[1280px] px-5 md:px-8 py-24 text-center space-y-3">
                <div className="font-mono-tech text-xs uppercase text-[#9A6B3F]">Jurnal Proyek</div>
                <p className="text-[15px] text-[#666159]">Memuat artikel...</p>
            </div>
        );
    }

    if (error || !article) {
        return (
            <div className="mx-auto max-w-2xl px-5 py-24 text-center space-y-5">
                <div className="font-mono-tech text-xs uppercase text-[#9A6B3F]">404 · Artikel Tidak Ditemukan</div>
                <h1 className="font-display text-[28px] sm:text-[36px] font-extrabold leading-[1.2] tracking-[-0.025em] text-[#1C1B18]">
                    {error ?? 'Artikel yang Anda cari tidak tersedia.'}
                </h1>
                <Link
                    to="/#berita"
                    className="inline-flex items-center gap-2 rounded-xl bg-[#9A6B3F] px-5 py-2.5 text-sm font-semibold text-[#FAF8F4] hover:bg-[#7D5530] transition"
                >
                    <ArrowLeft className="h-4 w-4" /> Kembali ke Jurnal Proyek
                </Link>
            </div>
        );
    }

    return (
        <div className="bg-[#FAF8F4] text-[#1C1B18]">
            {/* Sticky Editorial Reading Progress Bar */}
            <div className="sticky top-[76px] z-30 h-[3px] w-full bg-[#E3DDD3]/70">
                <div
                    className="h-full bg-[#9A6B3F] transition-[width] duration-100"
                    style={{ width: `${readProgress}%` }}
                />
            </div>

            <article className="mx-auto max-w-[1280px] px-5 md:px-8 py-8 md:py-12 space-y-8">
                {/* Breadcrumb & Editorial Header (Full-Width Stretch, 70% Title Scale) */}
                <header className="w-full space-y-4">
                    <div className="flex flex-wrap items-center gap-2.5 text-[12px]">
                        <Link
                            to="/"
                            onClick={(e) => {
                                e.preventDefault();
                                navigate('/');
                                window.setTimeout(() => {
                                    document.getElementById('berita')?.scrollIntoView({ behavior: 'smooth' });
                                }, 120);
                            }}
                            className="inline-flex items-center gap-1.5 font-semibold text-[#666159] hover:text-[#1C1B18] transition"
                        >
                            <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke Berita Properti
                        </Link>
                        <span className="text-[#C7BCAA]">/</span>
                        <span className="font-mono-tech rounded-full bg-[#9A6B3F]/12 px-3 py-0.5 text-[11px] font-semibold uppercase text-[#9A6B3F]">
                            {article.category}
                        </span>
                    </div>

                    <h1 className="w-full font-display text-[22px] sm:text-[32px] lg:text-[36px] font-semibold leading-[1.16] tracking-tight text-[#1C1B18]">
                        {article.title}
                    </h1>

                    <p className="w-full text-[14px] sm:text-[15px] leading-relaxed text-[#524E46]">
                        {article.excerpt}
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-4 border-y border-[#E3DDD3] py-4">
                        <div className="flex flex-wrap items-center gap-4 text-[13px] text-[#524E46]">
                            <span className="inline-flex items-center gap-1.5 font-semibold text-[#1C1B18]">
                                <UserIcon className="h-4 w-4 text-[#9A6B3F]" />
                                {article.author_name}
                            </span>
                            {article.published_at && (
                                <span className="inline-flex items-center gap-1.5 font-mono-tech text-[12px]">
                                    <Calendar className="h-3.5 w-3.5 text-[#9A6B3F]" />
                                    {formatDate(article.published_at)}
                                </span>
                            )}
                            <span className="inline-flex items-center gap-1.5 font-mono-tech text-[12px]">
                                <Clock className="h-3.5 w-3.5 text-[#9A6B3F]" />
                                {article.read_time_minutes} menit baca
                            </span>
                        </div>

                        <button
                            type="button"
                            onClick={handleCopyLink}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E3DDD3] bg-white px-3.5 py-2 text-[12px] font-semibold text-[#1C1B18] hover:border-[#9A6B3F] transition cursor-pointer"
                        >
                            {copied ? (
                                <>
                                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                                    Tautan Disalin
                                </>
                            ) : (
                                <>
                                    <Copy className="h-3.5 w-3.5 text-[#9A6B3F]" />
                                    Salin Tautan
                                </>
                            )}
                        </button>
                    </div>
                </header>

                {/* 8 : 4 Editorial Split (Cover + Body on Left, Sticky Sidebar on Right) */}
                <div className="grid grid-cols-1 gap-8 lg:gap-10 lg:grid-cols-12 items-start">
                    {/* LEFT 8/12: COVER IMAGE + RICH ARTICLE BODY + BOTTOM SHARE BOX */}
                    <div className="lg:col-span-8 space-y-6 lg:space-y-8 min-w-0">
                        {article.cover_image && (
                            <div className="overflow-hidden rounded-[24px] border border-[#E3DDD3] bg-white p-2 sm:p-3 shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
                                <img
                                    src={resolveAssetUrl(article.cover_image, '/assets/production/hero-entrance.jpeg')}
                                    alt={article.title}
                                    className="w-full h-auto max-h-[540px] rounded-[18px] object-contain mx-auto"
                                />
                            </div>
                        )}
                        <div className="rounded-[24px] border border-[#E3DDD3] bg-white p-6 sm:p-10 shadow-[0_8px_30px_rgb(0,0,0,0.03)]">
                            {isRichHtml(article.body) ? (
                                <div
                                    className="space-y-4 text-[16px] leading-[1.85] text-[#1C1B18] [&_h2]:mt-7 [&_h2]:mb-3 [&_h2]:font-display [&_h2]:text-3xl [&_h2]:font-semibold [&_h2]:leading-tight [&_h3]:mt-5 [&_h3]:mb-2 [&_h3]:font-display [&_h3]:text-2xl [&_h3]:font-semibold [&_p]:mb-4 [&_ul]:mb-4 [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:space-y-1.5 [&_ol]:mb-4 [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:space-y-1.5 [&_blockquote]:my-5 [&_blockquote]:rounded-r-xl [&_blockquote]:border-l-4 [&_blockquote]:border-[#9A6B3F] [&_blockquote]:bg-[#FAF8F4] [&_blockquote]:px-5 [&_blockquote]:py-3.5 [&_blockquote]:italic [&_blockquote]:text-[#524E46] [&_a]:font-semibold [&_a]:text-[#9A6B3F] [&_a]:underline [&_img]:my-6 [&_img]:w-full [&_img]:rounded-2xl [&_img]:border [&_img]:border-[#E3DDD3]"
                                    dangerouslySetInnerHTML={{ __html: sanitizeArticleHtml(article.body) }}
                                />
                            ) : (
                                <div className="space-y-4 text-[16px] leading-[1.85] text-[#1C1B18] whitespace-pre-line">
                                    {article.body}
                                </div>
                            )}

                            {/* Bottom Social Share Strip */}
                            <div className="mt-10 border-t border-[#E3DDD3] pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                <div className="flex items-center gap-2 text-[13px] font-semibold text-[#1C1B18]">
                                    <Share2 className="h-4 w-4 text-[#9A6B3F]" />
                                    <span>Bagikan artikel ini:</span>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                    {shareLinks.map((s) => (
                                        <a
                                            key={s.key}
                                            href={s.href}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="rounded-xl border border-[#E3DDD3] bg-[#FAF8F4] px-3.5 py-2 text-[12px] font-semibold text-[#1C1B18] transition hover:border-[#9A6B3F] hover:bg-[#9A6B3F] hover:text-[#FAF8F4]"
                                        >
                                            {s.label}
                                        </a>
                                    ))}
                                    <button
                                        type="button"
                                        onClick={handleCopyLink}
                                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#1C1B18] px-3.5 py-2 text-[12px] font-semibold text-[#FAF8F4] hover:bg-[#9A6B3F] transition cursor-pointer"
                                    >
                                        {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                                        {copied ? 'Disalin!' : 'Salin Link'}
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* CTA Banner */}
                        <div className="rounded-3xl bg-[#1C1B18] p-7 sm:p-9 text-[#FAF8F4] flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                            <div className="space-y-2 max-w-xl">
                                <div className="font-mono-tech text-[11px] uppercase text-[#E8C9A4]">
                                    Kunjungan Privat &amp; Konsultasi KPR
                                </div>
                                <h2 className="font-display text-2xl sm:text-3xl font-semibold leading-tight">
                                    Tertarik Melihat Langsung Kemala Nawasena Residence?
                                </h2>
                                <p className="text-[13px] text-[#D7CFC3] leading-relaxed">
                                    Jadwalkan kunjungan bersama tim marketing resmi kami di Salatiga dan dapatkan simulasi KPR terbaik.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={goSchedule}
                                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#9A6B3F] px-6 py-3.5 text-sm font-semibold text-[#FAF8F4] hover:bg-[#7D5530] transition cursor-pointer"
                            >
                                Jadwalkan Kunjungan
                                <ArrowRight className="h-4 w-4" />
                            </button>
                        </div>
                    </div>

                    {/* RIGHT 4/12: STICKY SIDEBAR (SHARE + OFFICIAL SOCIALS & EMAIL + RELATED) */}
                    <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-6 min-w-0">
                        {/* Card 1: Bagikan Artikel */}
                        <div className="rounded-2xl border border-[#E3DDD3] bg-white p-5 space-y-3.5 shadow-[0_8px_30px_rgb(0,0,0,0.03)]">
                            <div className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-[-0.015em] text-[#9A6B3F]">
                                <Share2 className="h-4 w-4" />
                                <span>Bagikan Artikel</span>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                {shareLinks.map((s) => (
                                    <a
                                        key={s.key}
                                        href={s.href}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="flex items-center justify-center rounded-xl border border-[#E3DDD3] bg-[#FAF8F4] px-3 py-2 text-[12px] font-semibold text-[#1C1B18] transition hover:border-[#9A6B3F] hover:bg-[#9A6B3F] hover:text-[#FAF8F4]"
                                    >
                                        {s.label}
                                    </a>
                                ))}
                            </div>
                            <button
                                type="button"
                                onClick={handleCopyLink}
                                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#1C1B18] px-3.5 py-2.5 text-[12px] font-semibold text-[#FAF8F4] hover:bg-[#9A6B3F] transition cursor-pointer"
                            >
                                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                                {copied ? 'Tautan Artikel Disalin!' : 'Salin Tautan Artikel'}
                            </button>
                        </div>

                        {/* Card 2: Kanal Sosial Media & Email Resmi */}
                        <div className="rounded-2xl border border-[#E3DDD3] bg-white p-5 space-y-3.5 shadow-[0_8px_30px_rgb(0,0,0,0.03)]">
                            <div className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-[-0.015em] text-[#9A6B3F]">
                                <Mail className="h-4 w-4" />
                                <span>Kanal Resmi &amp; Email</span>
                            </div>
                            <p className="text-[12px] leading-relaxed text-[#524E46]">
                                Terhubung langsung dengan tim resmi {profile?.brand_name ?? 'Kemala Nawasena Residence'} untuk info promo &amp; progres pembangunan terbaru.
                            </p>
                            <SocialLinksBar profile={profile} showEmail />
                        </div>

                        {/* Card 3: Artikel Lainnya */}
                        {related.length > 0 && (
                            <div className="rounded-2xl border border-[#E3DDD3] bg-white p-5 space-y-4 shadow-[0_8px_30px_rgb(0,0,0,0.03)]">
                                <div className="text-[12px] font-bold uppercase tracking-[-0.015em] text-[#9A6B3F]">
                                    Artikel Lainnya
                                </div>
                                <div className="space-y-3.5 divide-y divide-[#E3DDD3]">
                                    {related.map((rel) => (
                                        <Link
                                            key={rel.id}
                                            to={`/berita/${rel.slug}`}
                                            className="group block pt-3.5 first:pt-0 space-y-1.5"
                                        >
                                            <div className="flex items-center justify-between gap-2 font-mono-tech text-[10px] text-[#9A6B3F]">
                                                <span className="truncate">{rel.category}</span>
                                                <span className="shrink-0 text-[#524E46]">{rel.read_time_minutes} mnt</span>
                                            </div>
                                            <h3 className="font-display text-lg font-semibold leading-snug text-[#1C1B18] group-hover:text-[#9A6B3F] transition">
                                                {rel.title}
                                            </h3>
                                        </Link>
                                    ))}
                                </div>
                            </div>
                        )}
                    </aside>
                </div>
            </article>
        </div>
    );
}
