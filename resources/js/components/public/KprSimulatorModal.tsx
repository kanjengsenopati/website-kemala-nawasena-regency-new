import { useEffect, useState } from 'react';
import { Bath, BedDouble, Car, ChevronLeft, ChevronRight, Compass, MessageCircle, Ruler, X } from 'lucide-react';
import { formatRupiah, resolveAssetUrl } from '../../lib/api';
import { DEFAULT_LANDING_CONTENT, interpolateTemplate, resolveLandingContent } from '../../lib/landingContent';
import type { CompanyProfile, LandingContent, MarketingContact, UnitType } from '../../types/domain';

interface KprSimulatorModalProps {
    unit: UnitType | null;
    clusterName?: string;
    profile?: CompanyProfile | null;
    marketingContacts?: MarketingContact[];
    content?: LandingContent['kpr_modal'];
    waMessageTemplate?: string;
    onClose: () => void;
    onOpenTour?: () => void;
    onScheduleVisit?: () => void;
}

export function KprSimulatorModal({
    unit,
    clusterName,
    profile,
    marketingContacts = [],
    content,
    waMessageTemplate,
    onClose,
    onOpenTour,
    onScheduleVisit,
}: KprSimulatorModalProps) {
    const resolvedLanding = resolveLandingContent(profile);
    const copy = content ?? resolvedLanding.kpr_modal;
    const waTpl = waMessageTemplate ?? resolvedLanding.unit_card.wa_message_template;
    const minDp = profile?.kpr_min_dp ?? 10;
    const maxDp = profile?.kpr_max_dp ?? 50;
    const [dpPercent, setDpPercent] = useState(profile?.kpr_default_dp ?? 20);
    const [annualRate, setAnnualRate] = useState(profile?.kpr_interest_rate ?? 5.0);
    const [tenorYears, setTenorYears] = useState(profile?.kpr_default_tenor ?? 15);
    const [activeImg, setActiveImg] = useState<string>('');

    useEffect(() => {
        if (unit) {
            setActiveImg(resolveAssetUrl(unit.cover_image, '/assets/production/type-tanaka.jpg'));
            setDpPercent(profile?.kpr_default_dp ?? 20);
            setAnnualRate(profile?.kpr_interest_rate ?? 5.0);
            setTenorYears(profile?.kpr_default_tenor ?? 15);
        }
    }, [unit, profile]);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onClose]);

    if (!unit) return null;

    const rawGallery =
        unit.gallery_images && unit.gallery_images.length > 0
            ? [unit.cover_image, ...unit.gallery_images]
            : [
                  unit.cover_image,
                  unit.floorplan_image,
                  '/assets/production/kawasan.jpg',
                  '/assets/production/ruang-publik.jpeg',
              ];

    const thumbs = Array.from(
        new Set(
            rawGallery
                .filter(Boolean)
                .map((p) => resolveAssetUrl(p as string, '/assets/production/type-tanaka.jpg')),
        ),
    ).slice(0, 13);

    const activeIdx = Math.max(0, thumbs.indexOf(activeImg || thumbs[0]));
    const goPrevImg = () => {
        if (thumbs.length <= 1) return;
        setActiveImg(thumbs[(activeIdx - 1 + thumbs.length) % thumbs.length]);
    };
    const goNextImg = () => {
        if (thumbs.length <= 1) return;
        setActiveImg(thumbs[(activeIdx + 1) % thumbs.length]);
    };

    const showAvailability = profile?.show_unit_availability ?? true;

    const dpAmount = unit.price * (dpPercent / 100);
    const loanPrincipal = unit.price - dpAmount;
    const monthlyRate = annualRate / 100 / 12;
    const months = tenorYears * 12;
    const monthlyPayment =
        monthlyRate === 0
            ? loanPrincipal / months
            : (loanPrincipal * monthlyRate * Math.pow(1 + monthlyRate, months)) /
              (Math.pow(1 + monthlyRate, months) - 1);

    const highlights =
        unit.finishing_materials && unit.finishing_materials.length > 0
            ? unit.finishing_materials
            : copy.default_highlights.length > 0
              ? copy.default_highlights
              : DEFAULT_LANDING_CONTENT.kpr_modal.default_highlights;

    return (
        <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1C1B18]/75 p-0 sm:p-4 backdrop-blur-sm"
            onClick={onClose}
        >
            <div
                className="flex max-h-[92vh] w-full max-w-4xl flex-col rounded-t-[24px] sm:rounded-2xl border border-[#E3DDD3] bg-[#FAF8F4] text-[#1C1B18] shadow-2xl overflow-hidden"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Mobile Bottom-Sheet Drag Handle */}
                <div className="flex justify-center pt-2.5 pb-1 sm:hidden shrink-0 bg-[#FAF8F4]">
                    <span className="h-1 w-10 rounded-full bg-[#D8D0C3]" />
                </div>

                {/* Sticky Modal Header */}
                <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#E3DDD3] bg-[#FAF8F4] px-5 sm:px-6 py-3.5 sm:py-4">
                    <div className="min-w-0">
                        <div className="font-mono-tech text-[11px] uppercase text-[#9A6B3F]">
                            {clusterName ?? unit.cluster?.name ?? 'Koleksi Hunian'}
                            {unit.type_label ? ` · ${unit.type_label}` : ''}
                            {showAvailability && (
                                <>
                                    {' · '}
                                    <span className="text-[#B4690E]">{unit.status}</span>
                                </>
                            )}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-baseline gap-3">
                            <h3 className="font-display text-[22px] sm:text-[26px] font-extrabold tracking-[-0.025em] text-[#1C1B18]">
                                {unit.name}
                            </h3>
                            <span className="font-display text-[18px] font-bold text-[#9A6B3F]">
                                {formatRupiah(unit.price)}
                            </span>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Tutup modal"
                        className="rounded-lg border border-[#E3DDD3] bg-white p-1.5 text-[#1C1B18] hover:border-[#9A6B3F]"
                    >
                        <X className="h-5 w-5" />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto overscroll-contain p-5 sm:p-6 space-y-6">
                    {/* 16:9 Main Photo + Arrow Nav + Clickable Thumbnails */}
                    <div className="space-y-3">
                        <div className="relative overflow-hidden rounded-2xl border border-[#E3DDD3] bg-[#EFECE6]">
                            <img
                                src={activeImg || thumbs[0]}
                                alt={unit.name}
                                className="aspect-[16/9] w-full object-cover"
                            />
                            {thumbs.length > 1 && (
                                <>
                                    <button
                                        type="button"
                                        onClick={goPrevImg}
                                        aria-label="Foto sebelumnya"
                                        className="absolute left-3 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full bg-[#1C1B18]/75 text-[#FAF8F4] hover:bg-[#9A6B3F] transition cursor-pointer backdrop-blur-sm"
                                    >
                                        <ChevronLeft className="h-5 w-5" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={goNextImg}
                                        aria-label="Foto berikutnya"
                                        className="absolute right-3 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full bg-[#1C1B18]/75 text-[#FAF8F4] hover:bg-[#9A6B3F] transition cursor-pointer backdrop-blur-sm"
                                    >
                                        <ChevronRight className="h-5 w-5" />
                                    </button>
                                    <span className="pointer-events-none absolute right-3 bottom-3 rounded-full bg-[#1C1B18]/75 px-2.5 py-0.5 font-mono-tech text-[11px] font-semibold text-[#FAF8F4] backdrop-blur-sm">
                                        {activeIdx + 1} / {thumbs.length}
                                    </span>
                                </>
                            )}
                        </div>
                        <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                            {thumbs.map((src, i) => (
                                <button
                                    key={src}
                                    type="button"
                                    onClick={() => setActiveImg(src)}
                                    className={`overflow-hidden rounded-lg border transition cursor-pointer ${
                                        (activeImg || thumbs[0]) === src
                                            ? 'border-[#9A6B3F] ring-2 ring-[#9A6B3F]/30'
                                            : 'border-[#E3DDD3] opacity-80 hover:opacity-100'
                                    }`}
                                >
                                    <img src={src} alt={`Preview ${i + 1}`} className="aspect-[16/10] w-full object-cover" />
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* 4-Stat Spec Strip */}
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        <div className="rounded-xl border border-[#E3DDD3] bg-white p-3.5">
                            <div className="flex items-center gap-1.5 text-[11px] text-[#666159]">
                                <Ruler className="h-3.5 w-3.5 text-[#9A6B3F]" /> LT / LB
                            </div>
                            <div className="mt-1 font-mono-tech text-sm font-semibold">
                                {unit.land_area_sqm} / {unit.building_area_sqm} m²
                            </div>
                        </div>
                        <div className="rounded-xl border border-[#E3DDD3] bg-white p-3.5">
                            <div className="flex items-center gap-1.5 text-[11px] text-[#666159]">
                                <BedDouble className="h-3.5 w-3.5 text-[#9A6B3F]" /> Kamar Tidur
                            </div>
                            <div className="mt-1 font-mono-tech text-sm font-semibold">{unit.bedrooms} KT</div>
                        </div>
                        <div className="rounded-xl border border-[#E3DDD3] bg-white p-3.5">
                            <div className="flex items-center gap-1.5 text-[11px] text-[#666159]">
                                <Bath className="h-3.5 w-3.5 text-[#9A6B3F]" /> Kamar Mandi
                            </div>
                            <div className="mt-1 font-mono-tech text-sm font-semibold">{unit.bathrooms} KM</div>
                        </div>
                        <div className="rounded-xl border border-[#E3DDD3] bg-white p-3.5">
                            <div className="flex items-center gap-1.5 text-[11px] text-[#666159]">
                                <Car className="h-3.5 w-3.5 text-[#9A6B3F]" /> Carport
                            </div>
                            <div className="mt-1 font-mono-tech text-sm font-semibold">
                                {unit.carports} Mobil · {unit.floors} Lt
                            </div>
                        </div>
                    </div>

                    {/* Numbered Technical Highlights */}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {highlights.map((h, i) => (
                            <div key={`${i}-${h}`} className="flex items-start gap-3 rounded-xl border border-[#E3DDD3] bg-white p-3.5">
                                <span className="font-mono-tech text-xs font-semibold text-[#9A6B3F]">
                                    0{i + 1}.
                                </span>
                                <span className="text-[13px] leading-snug text-[#4C4841]">{h}</span>
                            </div>
                        ))}
                    </div>

                    {/* Enhanced KPR Simulator (DP Slider + Interest Rate Slider + 5/10/15/20 Tenor) */}
                    <div className="rounded-2xl border border-[#E3DDD3] bg-[#F2EFE9] p-5 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <div className="font-mono-tech text-[11px] uppercase text-[#9A6B3F]">
                                    {copy.simulator_eyebrow}
                                </div>
                                <div className="text-[12px] text-[#666159]">
                                    {copy.simulator_subtitle}
                                </div>
                            </div>
                            <div className="text-right">
                                <div className="text-[11px] text-[#666159]">Estimasi Angsuran / Bulan</div>
                                <div className="font-mono-tech text-2xl font-semibold text-[#9A6B3F]">
                                    {formatRupiah(Math.round(monthlyPayment))}
                                </div>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <div className="flex justify-between text-[12px]">
                                    <span className="font-medium text-[#1C1B18]">Uang Muka (DP {dpPercent}%)</span>
                                    <span className="font-mono-tech font-semibold">{formatRupiah(Math.round(dpAmount))}</span>
                                </div>
                                <input
                                    type="range"
                                    min={minDp}
                                    max={maxDp}
                                    step={5}
                                    value={dpPercent}
                                    onChange={(e) => setDpPercent(Number(e.target.value))}
                                    className="w-full accent-[#9A6B3F] cursor-pointer"
                                />
                                <div className="flex justify-between text-[11px] text-[#666159]">
                                    <span>Pokok Pinjaman</span>
                                    <span className="font-mono-tech text-[#1C1B18]">{formatRupiah(Math.round(loanPrincipal))}</span>
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <div className="flex justify-between text-[12px]">
                                    <span className="font-medium text-[#1C1B18]">Suku Bunga Efektif</span>
                                    <span className="font-mono-tech font-semibold text-[#9A6B3F]">{annualRate.toFixed(2)}% p.a.</span>
                                </div>
                                <input
                                    type="range"
                                    min={2}
                                    max={15}
                                    step={0.1}
                                    value={annualRate}
                                    onChange={(e) => setAnnualRate(Number(e.target.value))}
                                    className="w-full accent-[#9A6B3F] cursor-pointer"
                                />
                                <div className="flex justify-between text-[11px] text-[#666159]">
                                    <span>2,0%</span>
                                    <span>15,0% p.a.</span>
                                </div>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E3DDD3] pt-3">
                            <span className="text-[12px] font-medium text-[#1C1B18]">Tenor Cicilan:</span>
                            <div className="grid grid-cols-4 gap-2">
                                {[5, 10, 15, 20].map((yr) => (
                                    <button
                                        key={yr}
                                        type="button"
                                        onClick={() => setTenorYears(yr)}
                                        className={`rounded-lg border px-3 py-1.5 text-[12px] font-semibold transition cursor-pointer ${
                                            tenorYears === yr
                                                ? 'border-[#1C1B18] bg-[#1C1B18] text-[#FAF8F4]'
                                                : 'border-[#E3DDD3] bg-white text-[#1C1B18] hover:border-[#9A6B3F]'
                                        }`}
                                    >
                                        {yr} Thn
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Marketing Agent Rows inside Modal */}
                    {marketingContacts.length > 0 && (
                        <div className="space-y-2.5">
                            <div className="text-[12px] font-semibold uppercase tracking-[-0.015em] text-[#9A6B3F]">
                                {copy.marketing_heading}
                            </div>
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                                {marketingContacts.map((agent) => {
                                    const waMsg = encodeURIComponent(
                                        interpolateTemplate(waTpl, {
                                            agent: agent.name,
                                            unit: unit.name,
                                            price: formatRupiah(unit.price),
                                            brand: profile?.brand_name ?? 'Kemala Nawasena Residence',
                                        }),
                                    );
                                    return (
                                        <div
                                            key={agent.id}
                                            className="flex items-center justify-between gap-2 rounded-xl border border-[#E3DDD3] bg-white px-3 py-2.5"
                                        >
                                            <div className="min-w-0">
                                                <div className="text-[12px] font-semibold text-[#1C1B18] truncate">{agent.name}</div>
                                                <div className="font-mono-tech text-[10px] text-[#666159]">{agent.phone_display}</div>
                                            </div>
                                            <a
                                                href={`https://wa.me/${agent.whatsapp_number.replace(/[^\d]/g, '')}?text=${waMsg}`}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#1C1B18] px-2.5 py-1 text-[11px] font-semibold text-[#FAF8F4] hover:bg-[#9A6B3F]"
                                            >
                                                <MessageCircle className="h-3 w-3" />
                                                WA
                                            </a>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                </div>

                {/* Sticky Modal Footer CTAs */}
                {(onOpenTour || onScheduleVisit) && (
                    <div className="shrink-0 grid grid-cols-2 sm:flex sm:flex-wrap items-center justify-between gap-2.5 sm:gap-3 border-t border-[#E3DDD3] bg-[#FAF8F4] px-5 sm:px-6 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
                        {onOpenTour && (
                            <button
                                type="button"
                                onClick={() => {
                                    onClose();
                                    onOpenTour();
                                }}
                                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#9A6B3F] px-4 sm:px-5 py-2.5 text-[13px] font-semibold text-[#FAF8F4] hover:bg-[#7D5530] cursor-pointer"
                            >
                                <Compass className="h-4 w-4 shrink-0" />
                                <span className="truncate">{copy.tour_button_label}</span>
                            </button>
                        )}
                        {onScheduleVisit && (
                            <button
                                type="button"
                                onClick={() => {
                                    onClose();
                                    onScheduleVisit();
                                }}
                                className="inline-flex items-center justify-center rounded-xl bg-[#1C1B18] px-4 sm:px-5 py-2.5 text-[13px] font-semibold text-[#FAF8F4] hover:bg-[#9A6B3F] cursor-pointer"
                            >
                                <span className="truncate">{copy.schedule_button_label}</span>
                            </button>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
