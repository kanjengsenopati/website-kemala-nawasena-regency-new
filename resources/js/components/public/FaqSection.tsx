import { useState } from 'react';
import { ChevronDown, MessageCircle, Search } from 'lucide-react';
import { DEFAULT_LANDING_CONTENT } from '../../lib/landingContent';
import type { Faq, LandingContent } from '../../types/domain';

export function FaqSection({
    faqs,
    whatsapp,
    onScheduleClick,
    content,
}: {
    faqs: Faq[];
    whatsapp?: string | null;
    onScheduleClick?: () => void;
    content?: LandingContent['faq'];
}) {
    const copy = content ?? DEFAULT_LANDING_CONTENT.faq;
    const [category, setCategory] = useState('Semua');
    const [search, setSearch] = useState('');
    const [openId, setOpenId] = useState<number | null>(faqs[0]?.id ?? null);

    const categories = ['Semua', ...Array.from(new Set(faqs.map((f) => f.category)))];

    const filtered = faqs.filter((f) => {
        const matchCat = category === 'Semua' || f.category === category;
        const q = search.trim().toLowerCase();
        const matchQ = q === '' || f.question.toLowerCase().includes(q) || f.answer.toLowerCase().includes(q);
        return matchCat && matchQ;
    });

    const waClean = (whatsapp || '628112577800').replace(/[^\d]/g, '');

    return (
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 items-start">
            {/* Sticky Left Column */}
            <div className="lg:col-span-4 lg:sticky lg:top-24 space-y-6">
                <div className="space-y-3">
                    <span className="inline-flex items-center rounded-full bg-[#9A6B3F]/12 px-3 py-1 text-[12px] font-semibold uppercase tracking-[-0.015em] text-[#9A6B3F]">
                        {copy.eyebrow}
                    </span>
                    <h2 className="font-display text-[28px] md:text-[34px] font-extrabold leading-[1.2] tracking-[-0.025em] text-[#1C1B18]">
                        {copy.title}
                    </h2>
                    <p className="text-[15px] leading-[1.65] text-[#524E46]">
                        {copy.subtitle}
                    </p>
                </div>

                <div className="space-y-2 border-t border-[#E3DDD3] pt-4">
                    {categories.filter((c) => c !== 'Semua').map((cat) => (
                        <button
                            key={cat}
                            type="button"
                            onClick={() => setCategory(cat)}
                            className="w-full flex items-center justify-between text-[13px] py-1 text-[#666159] hover:text-[#1C1B18] cursor-pointer"
                        >
                            <span>{cat}</span>
                            <span className="font-mono-tech text-[12px] text-[#9A6B3F]">
                                {faqs.filter((f) => f.category === cat).length} topik
                            </span>
                        </button>
                    ))}
                </div>

                <div className="rounded-2xl border border-[#E3DDD3] bg-[#F2EFE9] p-5 space-y-3">
                    <div className="font-display text-xl font-semibold text-[#1C1B18]">
                        {copy.cta_title}
                    </div>
                    <p className="text-[13px] text-[#666159]">
                        {copy.cta_description}
                    </p>
                    <div className="flex flex-wrap gap-2 pt-1">
                        {onScheduleClick && (
                            <button
                                type="button"
                                onClick={onScheduleClick}
                                className="rounded-lg bg-[#9A6B3F] px-3.5 py-2 text-[12px] font-semibold text-[#FAF8F4] hover:bg-[#7D5530] cursor-pointer"
                            >
                                {copy.cta_schedule_label}
                            </button>
                        )}
                        <a
                            href={`https://wa.me/${waClean}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E3DDD3] bg-white px-3.5 py-2 text-[12px] font-semibold text-[#1C1B18] hover:border-[#9A6B3F]"
                        >
                            <MessageCircle className="h-3.5 w-3.5 text-[#9A6B3F]" />
                            {copy.cta_whatsapp_label}
                        </a>
                    </div>
                </div>
            </div>

            {/* Right Search + Accordion */}
            <div className="lg:col-span-8 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="inline-flex flex-wrap gap-1 rounded-xl border border-[#E3DDD3] bg-[#F2EFE9] p-1">
                        {categories.map((cat) => (
                            <button
                                key={cat}
                                type="button"
                                onClick={() => setCategory(cat)}
                                className={`rounded-lg px-3 py-1.5 text-[12px] font-semibold transition cursor-pointer ${
                                    category === cat
                                        ? 'bg-[#1C1B18] text-[#FAF8F4]'
                                        : 'text-[#666159] hover:text-[#1C1B18]'
                                }`}
                            >
                                {cat}
                            </button>
                        ))}
                    </div>
                    <div className="relative w-full sm:w-56">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8B857B]" />
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder={copy.search_placeholder}
                            className="w-full rounded-xl border border-[#E3DDD3] bg-white py-2 pl-9 pr-3 text-[13px] text-[#1C1B18] placeholder:text-[#8B857B] focus:border-[#9A6B3F] focus:outline-none"
                        />
                    </div>
                </div>

                <div className="divide-y divide-[#E3DDD3] border-y border-[#E3DDD3]">
                    {filtered.map((faq, idx) => {
                        const isOpen = openId === faq.id;
                        return (
                            <div key={faq.id} className="py-5">
                                <button
                                    type="button"
                                    onClick={() => setOpenId(isOpen ? null : faq.id)}
                                    className="flex w-full items-start justify-between gap-4 text-left cursor-pointer"
                                >
                                    <div className="flex items-start gap-3.5">
                                        <span className="font-mono-tech mt-1 text-[12px] text-[#9A6B3F]">
                                            {String(idx + 1).padStart(2, '0')}
                                        </span>
                                        <span className="font-display text-xl md:text-2xl font-semibold leading-snug text-[#1C1B18]">
                                            {faq.question}
                                        </span>
                                    </div>
                                    <ChevronDown
                                        className={`mt-1 h-5 w-5 shrink-0 text-[#666159] transition-transform ${
                                            isOpen ? 'rotate-180 text-[#9A6B3F]' : ''
                                        }`}
                                    />
                                </button>
                                {isOpen && (
                                    <div className="mt-3 pl-8 text-[14px] leading-relaxed text-[#4C4841]">
                                        {faq.answer}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}
