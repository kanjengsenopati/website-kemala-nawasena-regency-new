import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { publicApi, resolveAssetUrl } from '../../lib/api';
import type { GalleryItem } from '../../types/domain';

export function GalleryPage() {
    const [items, setItems] = useState<GalleryItem[]>([]);
    const [category, setCategory] = useState('all');
    const [activeItem, setActiveItem] = useState<GalleryItem | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        setLoading(true);
        publicApi
            .getGallery(category)
            .then(setItems)
            .finally(() => setLoading(false));
    }, [category]);

    const categories = [
        { value: 'all', label: 'Semua' },
        { value: 'exterior', label: 'Eksterior' },
        { value: 'interior', label: 'Interior' },
        { value: 'landscape', label: 'Lanskap' },
        { value: 'journal', label: 'Jurnal' },
        { value: 'facilities', label: 'Fasilitas' },
        { value: 'progress', label: 'Progres' },
    ];

    return (
        <div className="mx-auto max-w-7xl px-5 py-14 lg:px-10 lg:py-20 space-y-10">
            <header className="flex flex-wrap items-end justify-between gap-6 border-b border-[#DDD5C7] pb-10">
                <div className="max-w-2xl space-y-3">
                    <span className="inline-flex items-center rounded-full bg-[#9A6B3F]/12 px-3 py-1 text-[12px] font-semibold uppercase tracking-[-0.015em] text-[#9A6B3F]">
                        Galeri Visual &amp; Jurnal Kawasan
                    </span>
                    <h1 className="font-display text-[32px] sm:text-[40px] font-extrabold leading-[1.15] tracking-[-0.025em] text-[#1C1B18]">
                        Arsip Arsitektur &amp; Lanskap
                    </h1>
                </div>

                <div className="flex w-full sm:w-auto flex-nowrap sm:flex-wrap gap-2 overflow-x-auto no-scrollbar pb-1 sm:pb-0">
                    {categories.map((cat) => (
                        <button
                            key={cat.value}
                            type="button"
                            onClick={() => setCategory(cat.value)}
                            className={`shrink-0 whitespace-nowrap px-3.5 py-1.5 text-[12px] font-medium border transition cursor-pointer ${
                                category === cat.value
                                    ? 'border-[#1C1B19] bg-[#1C1B19] text-[#F6F3EC]'
                                    : 'border-[#DDD5C7] bg-[#F6F3EC] text-[#554F47] hover:border-[#9A7B4F]'
                            }`}
                        >
                            {cat.label}
                        </button>
                    ))}
                </div>
            </header>

            {loading ? (
                <div className="text-[14px] text-[#554F47]">Memuat galeri...</div>
            ) : items.length === 0 ? (
                <div className="border border-[#DDD5C7] bg-[#EFEAE0]/60 p-10 text-center text-[14px] text-[#554F47]">
                    Belum ada dokumentasi pada kategori ini.
                </div>
            ) : (
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    {items.map((item) => (
                        <button
                            key={item.id}
                            type="button"
                            onClick={() => setActiveItem(item)}
                            className="group text-left border border-[#DDD5C7] bg-[#F6F3EC] p-3 transition hover:border-[#9A7B4F]"
                        >
                            <div className="overflow-hidden bg-[#EFEAE0]">
                                <img
                                    src={resolveAssetUrl(item.image_path, '/assets/arch/gallery-courtyard.svg')}
                                    alt={item.title}
                                    className="aspect-[16/10] w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                                />
                            </div>
                            <div className="mt-3 space-y-1">
                                <div className="flex items-center justify-between gap-2 min-w-0">
                                    <span className="text-[11px] font-bold uppercase tracking-[-0.015em] text-[#9A7B4F] truncate">
                                        {item.category}
                                    </span>
                                    {item.cluster && (
                                        <span className="shrink-0 text-[11px] text-[#554F47]">{item.cluster.name}</span>
                                    )}
                                </div>
                                <div title={item.title} className="font-editorial text-xl font-medium text-[#1C1B19] whitespace-nowrap truncate">
                                    {item.title}
                                </div>
                                {item.caption && (
                                    <p className="text-[12px] text-[#554F47] line-clamp-2">{item.caption}</p>
                                )}
                            </div>
                        </button>
                    ))}
                </div>
            )}

            {/* Editorial Lightbox */}
            {activeItem && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1B19]/80 p-5 backdrop-blur-sm"
                    onClick={() => setActiveItem(null)}
                >
                    <div
                        className="max-w-3xl w-full border border-[#DDD5C7] bg-[#F6F3EC] p-6 space-y-4"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between gap-4 border-b border-[#DDD5C7] pb-3">
                            <div className="min-w-0">
                                <div className="text-[11px] font-bold uppercase text-[#9A7B4F]">{activeItem.category}</div>
                                <h3 className="font-editorial text-2xl font-medium text-[#1C1B19] truncate">
                                    {activeItem.title}
                                </h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setActiveItem(null)}
                                className="border border-[#DDD5C7] p-1.5 text-[#1C1B19] hover:border-[#9A7B4F]"
                                aria-label="Tutup lightbox"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>
                        <img
                            src={resolveAssetUrl(activeItem.image_path)}
                            alt={activeItem.title}
                            className="max-h-[60vh] w-full object-contain bg-[#EFEAE0]"
                        />
                        {activeItem.caption && (
                            <p className="text-[14px] text-[#3E3A34]">{activeItem.caption}</p>
                        )}
                        {activeItem.story_body && (
                            <p className="text-[13px] leading-relaxed text-[#554F47]">{activeItem.story_body}</p>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
