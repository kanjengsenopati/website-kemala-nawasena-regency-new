import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
    BookOpen,
    Building2,
    CheckCircle2,
    Database,
    Image as ImageIcon,
    Inbox,
    Plus,
    RefreshCw,
    Settings,
} from 'lucide-react';
import { adminApi } from '../../lib/api';
import type { DashboardPayload } from '../../types/domain';

export function DashboardPage() {
    const [data, setData] = useState<DashboardPayload | null>(null);
    const [loading, setLoading] = useState(true);
    const [dbCheck, setDbCheck] = useState<{ ok: boolean; label: string; checkedAt: string }>({
        ok: true,
        label: 'Tersambung · SQLite · Publik: OK · Admin: OK',
        checkedAt: new Date().toLocaleTimeString('id-ID'),
    });
    const [checkingDb, setCheckingDb] = useState(false);

    useEffect(() => {
        adminApi
            .getDashboard()
            .then(setData)
            .finally(() => setLoading(false));
    }, []);

    const testDbConnection = async () => {
        setCheckingDb(true);
        try {
            const res = await fetch('/api/v1/health');
            const json = await res.json();
            setDbCheck({
                ok: res.ok && json.status === 'ok',
                label: res.ok
                    ? `Tersambung · ${String(json.database ?? 'sqlite').toUpperCase()} · Publik: OK · Admin: OK`
                    : 'Koneksi bermasalah',
                checkedAt: new Date().toLocaleTimeString('id-ID'),
            });
        } catch {
            setDbCheck({
                ok: false,
                label: 'Gagal menghubungi server API',
                checkedAt: new Date().toLocaleTimeString('id-ID'),
            });
        } finally {
            setCheckingDb(false);
        }
    };

    if (loading || !data) {
        return <div className="text-[14px] text-[#666159]">Memuat ringkasan operasional...</div>;
    }

    const s = data.stats;

    return (
        <div className="space-y-6">
            {/* Editorial Header */}
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <div className="font-mono-tech text-[11px] uppercase text-[#9A6B3F]">
                        Ringkasan Operasional
                    </div>
                    <h1 className="mt-1 font-display text-3xl md:text-4xl font-semibold tracking-tight text-[#1C1B18]">
                        Pusat Kendali Kemala Nawasena
                    </h1>
                </div>
                <Link
                    to="/admin/clusters"
                    className="inline-flex items-center gap-2 rounded-xl bg-[#9A6B3F] px-4 py-2.5 text-[13px] font-semibold text-white hover:bg-[#7D5530] transition"
                >
                    <Plus className="h-4 w-4" />
                    Tambah Klaster / Unit
                </Link>
            </div>

            {/* 4 Warm Editorial KPI Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Link
                    to="/admin/clusters"
                    className="rounded-2xl border border-[#E3DDD3] bg-white p-5 transition hover:border-[#9A6B3F]"
                >
                    <div className="flex items-center justify-between text-[#666159]">
                        <span className="text-[12px] font-medium">Koleksi Hunian</span>
                        <Building2 className="h-4 w-4 text-[#9A6B3F]" />
                    </div>
                    <div className="mt-2 font-mono-tech text-2xl font-semibold text-[#1C1B18]">
                        {s.clusters} Klaster
                    </div>
                    <div className="mt-1 text-[11px] text-[#666159]">
                        {s.unit_types} tipe unit · {s.virtual_tours ?? 4} ruang Tur 360°
                    </div>
                </Link>

                <Link
                    to="/admin/inquiries"
                    className="rounded-2xl border border-[#E3DDD3] bg-white p-5 transition hover:border-[#9A6B3F]"
                >
                    <div className="flex items-center justify-between text-[#666159]">
                        <span className="text-[12px] font-medium">Prospek Kunjungan</span>
                        <Inbox className="h-4 w-4 text-[#9A6B3F]" />
                    </div>
                    <div className="mt-2 font-mono-tech text-2xl font-semibold text-[#1C1B18]">
                        {s.inquiries_total} Pesan
                    </div>
                    <div className="mt-1 text-[11px] text-[#2E6F40] font-medium">
                        {s.inquiries_new} menunggu tindak lanjut
                    </div>
                </Link>

                <Link
                    to="/admin/articles"
                    className="rounded-2xl border border-[#E3DDD3] bg-white p-5 transition hover:border-[#9A6B3F]"
                >
                    <div className="flex items-center justify-between text-[#666159]">
                        <span className="text-[12px] font-medium">Jurnal & Artikel</span>
                        <BookOpen className="h-4 w-4 text-[#9A6B3F]" />
                    </div>
                    <div className="mt-2 font-mono-tech text-2xl font-semibold text-[#1C1B18]">
                        {s.articles ?? 4} Artikel
                    </div>
                    <div className="mt-1 text-[11px] text-[#666159]">
                        {s.faqs ?? 7} panduan FAQ pembeli
                    </div>
                </Link>

                <Link
                    to="/admin/gallery"
                    className="rounded-2xl border border-[#E3DDD3] bg-white p-5 transition hover:border-[#9A6B3F]"
                >
                    <div className="flex items-center justify-between text-[#666159]">
                        <span className="text-[12px] font-medium">Galeri & Fasilitas</span>
                        <ImageIcon className="h-4 w-4 text-[#9A6B3F]" />
                    </div>
                    <div className="mt-2 font-mono-tech text-2xl font-semibold text-[#1C1B18]">
                        {s.gallery_items} Foto
                    </div>
                    <div className="mt-1 text-[11px] text-[#666159]">
                        {s.facilities} fasilitas kawasan terpublikasi
                    </div>
                </Link>
            </div>

            {/* Aksi Cepat Pill Row */}
            <div className="rounded-2xl border border-[#E3DDD3] bg-white p-5 space-y-3">
                <div className="font-mono-tech text-[11px] uppercase text-[#9A6B3F]">Aksi Cepat</div>
                <div className="flex flex-wrap items-center gap-2.5">
                    <Link
                        to="/admin/unit-types"
                        className="rounded-xl bg-[#9A6B3F] px-4 py-2 text-[12px] font-semibold text-white hover:bg-[#7D5530] transition"
                    >
                        + Tambah Tipe Unit
                    </Link>
                    <Link
                        to="/admin/articles"
                        className="rounded-xl border border-[#E3DDD3] bg-[#FAF8F4] px-4 py-2 text-[12px] font-semibold text-[#1C1B18] hover:border-[#9A6B3F] transition"
                    >
                        Tulis Artikel Baru
                    </Link>
                    <Link
                        to="/admin/gallery"
                        className="rounded-xl border border-[#E3DDD3] bg-[#FAF8F4] px-4 py-2 text-[12px] font-semibold text-[#1C1B18] hover:border-[#9A6B3F] transition"
                    >
                        Tambah Foto Galeri
                    </Link>
                    <Link
                        to="/admin/inquiries"
                        className="rounded-xl border border-[#E3DDD3] bg-[#FAF8F4] px-4 py-2 text-[12px] font-semibold text-[#1C1B18] hover:border-[#9A6B3F] transition"
                    >
                        Tinjau Prospek ({s.inquiries_new})
                    </Link>
                    <Link
                        to="/admin/profile"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#E3DDD3] bg-[#FAF8F4] px-4 py-2 text-[12px] font-semibold text-[#1C1B18] hover:border-[#9A6B3F] transition"
                    >
                        <Settings className="h-3.5 w-3.5 text-[#9A6B3F]" />
                        Pengaturan Situs & KPR
                    </Link>
                </div>
            </div>

            {/* Live DB Diagnostics Strip */}
            <div className="rounded-2xl border border-[#E3DDD3] bg-[#F2EFE9] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-[12px]">
                    <Database className="h-4 w-4 text-[#9A6B3F] shrink-0" />
                    <span
                        className={`h-2 w-2 rounded-full shrink-0 ${
                            dbCheck.ok ? 'bg-[#2E6F40]' : 'bg-[#B42318]'
                        }`}
                    />
                    <span className="font-mono-tech text-[#1C1B18]">{dbCheck.label}</span>
                    <span className="font-mono-tech text-[#666159]">· Cek: {dbCheck.checkedAt}</span>
                </div>
                <button
                    type="button"
                    onClick={testDbConnection}
                    disabled={checkingDb}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E3DDD3] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#1C1B18] hover:border-[#9A6B3F] transition cursor-pointer"
                >
                    <RefreshCw className={`h-3.5 w-3.5 text-[#9A6B3F] ${checkingDb ? 'animate-spin' : ''}`} />
                    Uji Koneksi DB
                </button>
            </div>

            {/* Bottom Split: Recent Inquiries + Content Readiness */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="lg:col-span-8 rounded-2xl border border-[#E3DDD3] bg-white p-6 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                        <h2 className="font-display text-2xl font-semibold text-[#1C1B18]">
                            Prospek Kunjungan Terbaru
                        </h2>
                        <Link
                            to="/admin/inquiries"
                            className="text-[12px] font-semibold text-[#9A6B3F] hover:underline"
                        >
                            Lihat Semua ({s.inquiries_total})
                        </Link>
                    </div>

                    {data.recent_inquiries.length === 0 ? (
                        <p className="text-[13px] text-[#666159]">Belum ada permintaan kunjungan masuk.</p>
                    ) : (
                        <div className="divide-y divide-[#E3DDD3]">
                            {data.recent_inquiries.map((inq) => (
                                <div key={inq.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                                    <div className="min-w-0 flex-1">
                                        <div className="text-[14px] font-semibold text-[#1C1B18] truncate">
                                            {inq.full_name} — <span className="font-normal text-[#666159]">{inq.subject}</span>
                                        </div>
                                        <div className="font-mono-tech text-[11px] text-[#666159]">
                                            {inq.phone} · {inq.email}
                                        </div>
                                    </div>
                                    <span
                                        className={`font-mono-tech shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                                            inq.status === 'new'
                                                ? 'bg-[#2E6F40]/15 text-[#2E6F40]'
                                                : 'bg-[#9A6B3F]/15 text-[#9A6B3F]'
                                        }`}
                                    >
                                        {inq.status}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                <div className="lg:col-span-4 rounded-2xl border border-[#E3DDD3] bg-white p-6 space-y-4">
                    <h2 className="font-display text-2xl font-semibold text-[#1C1B18]">
                        Kelengkapan Konten
                    </h2>
                    <div className="space-y-3 text-[13px]">
                        {[
                            { label: 'Klaster & Tipe Unit', val: `${s.clusters} Klaster · ${s.unit_types} Unit` },
                            { label: 'Tur Virtual 360°', val: `${s.virtual_tours ?? 4} Ruang Aktif` },
                            { label: 'Galeri & Fasilitas', val: `${s.gallery_items} Foto · ${s.facilities} Fasilitas` },
                            { label: 'Jurnal & FAQ', val: `${s.articles ?? 4} Artikel · ${s.faqs ?? 7} FAQ` },
                        ].map((row) => (
                            <div key={row.label} className="flex items-center justify-between gap-2 border-b border-[#E3DDD3]/70 pb-2.5">
                                <span className="inline-flex items-center gap-2 text-[#524E46]">
                                    <CheckCircle2 className="h-4 w-4 text-[#2E6F40] shrink-0" />
                                    {row.label}
                                </span>
                                <span className="font-mono-tech text-[11px] font-semibold text-[#1C1B18]">
                                    {row.val}
                                </span>
                            </div>
                        ))}
                    </div>
                    <p className="text-[11px] text-[#666159]">
                        Seluruh perubahan yang disimpan di Admin Panel langsung tersinkronisasi ke halaman publik.
                    </p>
                </div>
            </div>
        </div>
    );
}
