import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Bath, BedDouble, Car, ChevronLeft, ChevronRight, Layers, MapPin, Ruler, X } from 'lucide-react';
import { formatRupiah, formatThousands, publicApi, resolveAssetUrl } from '../../lib/api';
import type { Cluster, UnitType } from '../../types/domain';
import { InquiryForm } from '../../components/public/InquiryForm';
import { VirtualTour360 } from '../../components/public/VirtualTour360';

export function ClusterDetailPage() {
    const { slug } = useParams<{ slug: string }>();
    const [cluster, setCluster] = useState<Cluster | null>(null);
    const [selectedUnit, setSelectedUnit] = useState<UnitType | null>(null);
    const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!slug) return;
        setLoading(true);
        publicApi
            .getCluster(slug)
            .then((data) => {
                setCluster(data);
                if (data.unit_types && data.unit_types.length > 0) {
                    setSelectedUnit(data.unit_types[0]);
                }
            })
            .catch((err) => setError(err.message || 'Klaster tidak ditemukan.'))
            .finally(() => setLoading(false));
    }, [slug]);

    if (loading) {
        return <div className="mx-auto max-w-7xl px-5 py-20 text-[14px] text-[#554F47]">Memuat detail klaster...</div>;
    }

    if (error || !cluster) {
        return (
            <div className="mx-auto max-w-3xl px-5 py-20 space-y-4">
                <p className="text-[15px] text-red-700">{error ?? 'Klaster tidak ditemukan.'}</p>
                <Link to="/hunian" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#1C1B19] underline">
                    <ArrowLeft className="h-4 w-4" /> Kembali ke Koleksi Hunian
                </Link>
            </div>
        );
    }

    const units = cluster.unit_types ?? [];
    const unitGallery = (selectedUnit?.gallery_images ?? []).filter(Boolean);

    return (
        <div className="mx-auto max-w-7xl px-5 py-12 lg:px-10 lg:py-16 space-y-16">
            <div>
                <Link
                    to="/hunian"
                    className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#554F47] hover:text-[#1C1B19]"
                >
                    <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke Koleksi Hunian
                </Link>

                <div className="mt-6 grid grid-cols-1 gap-10 border-b border-[#DDD5C7] pb-12 lg:grid-cols-12 items-end">
                    <div className="lg:col-span-6 space-y-4">
                        <div className="flex items-center gap-2.5 text-[12px] font-semibold uppercase tracking-[-0.015em]">
                            <span className="inline-flex items-center rounded-full bg-[#9A6B3F]/12 px-3 py-1 text-[#9A6B3F]">
                                {cluster.architectural_style ?? 'Arsitektur Modern'}
                            </span>
                            <span className="rounded-full border border-[#E3DDD3] px-2.5 py-1 text-[#524E46]">{cluster.status}</span>
                        </div>
                        <h1 className="font-display text-[32px] sm:text-[42px] font-extrabold leading-[1.15] tracking-[-0.025em] text-[#1C1B18]">
                            {cluster.name}
                        </h1>
                        {cluster.tagline && (
                            <p className="font-display text-[18px] font-semibold text-[#524E46]">{cluster.tagline}</p>
                        )}
                        <p className="text-[15px] leading-[1.65] text-[#524E46]">{cluster.description}</p>

                        <div className="grid grid-cols-3 gap-4 border-t border-[#DDD5C7] pt-5">
                            <div>
                                <div className="text-[11px] text-[#554F47]">Mulai Dari</div>
                                <div className="mt-0.5 text-[16px] font-bold tabular-nums text-[#1C1B19]">
                                    {formatRupiah(cluster.min_price ?? cluster.starting_price)}
                                </div>
                            </div>
                            <div>
                                <div className="text-[11px] text-[#554F47]">Ketersediaan</div>
                                <div className="mt-0.5 text-[15px] font-semibold text-[#1C1B19]">
                                    {cluster.available_units} / {cluster.total_units} Unit
                                </div>
                            </div>
                            <div>
                                <div className="text-[11px] text-[#554F47]">Zona</div>
                                <div className="mt-0.5 inline-flex items-center gap-1 text-[14px] font-medium text-[#1C1B19]">
                                    <MapPin className="h-3.5 w-3.5 text-[#9A7B4F]" />
                                    {cluster.location_zone ?? '-'}
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="lg:col-span-6">
                        <div className="border border-[#DDD5C7] bg-[#EFEAE0] p-3">
                            <img
                                src={resolveAssetUrl(cluster.cover_image, '/assets/production/kawasan.jpg')}
                                alt={cluster.name}
                                className="aspect-[16/10] w-full object-cover bg-[#F6F3EC]"
                            />
                        </div>
                    </div>
                </div>
            </div>

            {/* Unit Types Section */}
            <section className="space-y-8">
                <div>
                    <div className="text-[11px] font-bold uppercase tracking-[-0.015em] text-[#9A7B4F]">
                        Spesifikasi Tipe Unit
                    </div>
                    <h2 className="mt-1 font-editorial text-3xl font-normal text-[#1C1B19]">
                        Pilihan Denah & Dimensi ({units.length} Tipe)
                    </h2>
                </div>

                {units.length === 0 ? (
                    <p className="text-[14px] text-[#554F47]">Belum ada tipe unit yang dipublikasikan pada klaster ini.</p>
                ) : (
                    <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
                        {units.map((unit) => {
                            const isSelected = selectedUnit?.id === unit.id;
                            return (
                                <div
                                    key={unit.id}
                                    className={`border p-6 transition ${
                                        isSelected
                                            ? 'border-[#9A7B4F] bg-[#EFEAE0]/70'
                                            : 'border-[#DDD5C7] bg-[#F6F3EC]'
                                    }`}
                                >
                                    <div className="flex items-start justify-between gap-3 min-w-0">
                                        <div className="min-w-0">
                                            <h3
                                                title={unit.name}
                                                className="font-editorial text-2xl font-medium text-[#1C1B19] whitespace-nowrap truncate"
                                            >
                                                {unit.name}
                                            </h3>
                                            <div className="mt-1 text-[18px] font-bold tabular-nums text-[#9A7B4F]">
                                                {formatRupiah(unit.price)}
                                            </div>
                                        </div>
                                        <span className="shrink-0 border border-[#DDD5C7] px-2.5 py-0.5 text-[11px] font-medium text-[#554F47]">
                                            {unit.status}
                                        </span>
                                    </div>

                                    {(unit.cover_image || unit.floorplan_image) && (
                                        <div className="mt-4 grid grid-cols-2 gap-3">
                                            {unit.cover_image && (
                                                <img
                                                    src={resolveAssetUrl(unit.cover_image)}
                                                    alt={`Fasad ${unit.name}`}
                                                    className="aspect-[16/10] w-full border border-[#DDD5C7] bg-[#EFEAE0] object-cover"
                                                />
                                            )}
                                            {unit.floorplan_image && (
                                                <img
                                                    src={resolveAssetUrl(unit.floorplan_image)}
                                                    alt={`Denah ${unit.name}`}
                                                    className="aspect-[16/10] w-full border border-[#DDD5C7] bg-[#EFEAE0] object-cover"
                                                />
                                            )}
                                        </div>
                                    )}

                                    <div className="mt-5 grid grid-cols-3 gap-3 border-y border-[#DDD5C7] py-4 text-[12px] text-[#3E3A34]">
                                        <div className="flex items-center gap-1.5">
                                            <Ruler className="h-4 w-4 text-[#9A7B4F]" />
                                            <span>LT {unit.land_area_sqm} / LB {unit.building_area_sqm} m²</span>
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                            <Layers className="h-4 w-4 text-[#9A7B4F]" />
                                            <span>{unit.floors} Lantai</span>
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                            <BedDouble className="h-4 w-4 text-[#9A7B4F]" />
                                            <span>{unit.bedrooms} KT</span>
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                            <Bath className="h-4 w-4 text-[#9A7B4F]" />
                                            <span>{unit.bathrooms} KM</span>
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                            <Car className="h-4 w-4 text-[#9A7B4F]" />
                                            <span>{unit.carports} Carport</span>
                                        </div>
                                        {unit.electricity_va && (
                                            <div>Listrik {formatThousands(unit.electricity_va)} VA</div>
                                        )}
                                    </div>

                                    {unit.specifications_summary && (
                                        <p className="mt-4 text-[13px] leading-relaxed text-[#554F47]">
                                            {unit.specifications_summary}
                                        </p>
                                    )}

                                    <div className="mt-5 flex items-center justify-between">
                                        <span className="text-[12px] text-[#554F47]">
                                            {unit.orientation ? `Hadap ${unit.orientation}` : ''}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setSelectedUnit(unit);
                                                document.getElementById('cluster-inquiry')?.scrollIntoView({ behavior: 'smooth' });
                                            }}
                                            className="bg-[#1C1B19] px-4 py-2 text-[12px] font-medium text-[#F6F3EC] hover:bg-[#9A7B4F] transition"
                                        >
                                            Tanyakan Tipe Ini
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </section>

            {/* Interactive 360° Unit Walkthrough Section */}
            {selectedUnit?.tour_rooms && selectedUnit.tour_rooms.length > 0 && (
                <section id="cluster-tour-360" className="space-y-6">
                    <div className="flex flex-wrap items-end justify-between gap-4">
                        <div>
                            <div className="text-[11px] font-bold uppercase tracking-[-0.015em] text-[#9A7B4F]">
                                Tur Virtual 360° Interaktif
                            </div>
                            <h2 className="mt-1 font-editorial text-3xl font-normal text-[#1C1B19]">
                                Jelajahi {selectedUnit.name} dari Teras hingga Lantai Atas
                            </h2>
                        </div>
                        {units.length > 1 && (
                            <div className="inline-flex flex-wrap gap-1 rounded-xl border border-[#DDD5C7] bg-[#EFEAE0] p-1">
                                {units.map((u) => (
                                    <button
                                        key={u.id}
                                        type="button"
                                        onClick={() => setSelectedUnit(u)}
                                        className={`rounded-lg px-3 py-1.5 text-[12px] font-semibold transition cursor-pointer ${
                                            selectedUnit.id === u.id
                                                ? 'bg-[#1C1B19] text-[#F6F3EC]'
                                                : 'text-[#554F47] hover:text-[#1C1B19]'
                                        }`}
                                    >
                                        {u.name}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                    <VirtualTour360
                        rooms={selectedUnit.tour_rooms}
                        unitLabel={selectedUnit.name}
                        floorplanImage={selectedUnit.floorplan_image}
                        shareSlug={selectedUnit.slug}
                        onScheduleClick={() =>
                            document.getElementById('cluster-inquiry')?.scrollIntoView({ behavior: 'smooth' })
                        }
                    />
                </section>
            )}

            {/* Unit Photo Gallery Section */}
            {selectedUnit && unitGallery.length > 0 && (
                <section id="cluster-unit-gallery" className="space-y-6">
                    <div className="flex flex-wrap items-end justify-between gap-4">
                        <div>
                            <div className="text-[11px] font-bold uppercase tracking-[-0.015em] text-[#9A7B4F]">
                                Galeri Dokumentasi Unit
                            </div>
                            <h2 className="mt-1 font-editorial text-3xl font-normal text-[#1C1B19]">
                                Galeri Foto {selectedUnit.name} ({unitGallery.length} Foto)
                            </h2>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                        {unitGallery.map((imgPath, idx) => (
                            <button
                                key={`${selectedUnit.id}-${idx}-${imgPath}`}
                                type="button"
                                onClick={() => setLightboxIdx(idx)}
                                className="group overflow-hidden rounded-xl border border-[#DDD5C7] bg-[#EFEAE0] text-left transition hover:border-[#9A7B4F] cursor-pointer"
                            >
                                <img
                                    src={resolveAssetUrl(imgPath)}
                                    alt={`${selectedUnit.name} — Foto ${idx + 1}`}
                                    loading="lazy"
                                    className="aspect-[16/10] w-full object-cover transition duration-500 group-hover:scale-[1.04]"
                                />
                            </button>
                        ))}
                    </div>
                </section>
            )}

            {/* Unit Gallery Lightbox */}
            {lightboxIdx !== null && unitGallery[lightboxIdx] && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1B19]/85 p-5 backdrop-blur-sm"
                    onClick={() => setLightboxIdx(null)}
                >
                    <div
                        className="relative max-w-4xl w-full rounded-2xl border border-[#DDD5C7] bg-[#F6F3EC] p-4 sm:p-6 space-y-3"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between gap-4">
                            <div className="min-w-0">
                                <div className="text-[11px] font-bold uppercase tracking-[-0.015em] text-[#9A7B4F]">
                                    Galeri {selectedUnit?.name} · {lightboxIdx + 1} / {unitGallery.length}
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setLightboxIdx(null)}
                                className="rounded-lg border border-[#DDD5C7] p-1.5 text-[#1C1B19] hover:border-[#9A7B4F] cursor-pointer"
                                aria-label="Tutup lightbox"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>
                        <div className="relative overflow-hidden rounded-xl bg-[#EFEAE0]">
                            <img
                                src={resolveAssetUrl(unitGallery[lightboxIdx])}
                                alt={`${selectedUnit?.name} — Foto ${lightboxIdx + 1}`}
                                className="max-h-[70vh] w-full object-contain"
                            />
                            {unitGallery.length > 1 && (
                                <>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setLightboxIdx((lightboxIdx - 1 + unitGallery.length) % unitGallery.length)
                                        }
                                        aria-label="Foto sebelumnya"
                                        className="absolute left-3 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-[#1C1B19]/75 text-[#FAF8F4] hover:bg-[#9A7B4F] transition cursor-pointer"
                                    >
                                        <ChevronLeft className="h-5 w-5" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setLightboxIdx((lightboxIdx + 1) % unitGallery.length)}
                                        aria-label="Foto berikutnya"
                                        className="absolute right-3 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-[#1C1B19]/75 text-[#FAF8F4] hover:bg-[#9A7B4F] transition cursor-pointer"
                                    >
                                        <ChevronRight className="h-5 w-5" />
                                    </button>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Inquiry Form Pre-linked to Cluster & Selected Unit */}
            <section id="cluster-inquiry" className="border border-[#DDD5C7] bg-[#EFEAE0]/70 p-6 sm:p-10">
                <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
                    <div className="lg:col-span-5 space-y-3">
                        <div className="text-[11px] font-bold uppercase tracking-[-0.015em] text-[#9A7B4F]">
                            Konsultasi Unit
                        </div>
                        <h2 className="font-editorial text-3xl font-normal text-[#1C1B19]">
                            Minat pada {cluster.name}
                            {selectedUnit ? ` — ${selectedUnit.name}` : ''}?
                        </h2>
                        <p className="text-[14px] text-[#554F47]">
                            Dapatkan pricelist resmi, simulasi pembayaran, dan jadwal kunjungan privat langsung bersama tim kami.
                        </p>
                    </div>
                    <div className="lg:col-span-7 bg-[#F6F3EC] border border-[#DDD5C7] p-6">
                        <InquiryForm
                            key={selectedUnit?.id ?? cluster.id}
                            clusterId={cluster.id}
                            unitTypeId={selectedUnit?.id ?? null}
                            defaultSubject={`Informasi ${cluster.name}${selectedUnit ? ` - ${selectedUnit.name}` : ''}`}
                            compact
                        />
                    </div>
                </div>
            </section>
        </div>
    );
}
