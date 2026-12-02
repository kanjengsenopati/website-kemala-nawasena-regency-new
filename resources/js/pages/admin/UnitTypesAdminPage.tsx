import { useEffect, useState, type FormEvent } from 'react';
import {
    ArrowDown,
    ArrowUp,
    ChevronDown,
    ChevronUp,
    Compass,
    Image as ImageIcon,
    ListChecks,
    Plus,
    RotateCcw,
    SlidersHorizontal,
    Trash2,
    Upload,
} from 'lucide-react';
import { adminApi, ApiError, formatRupiah, resolveAssetUrl } from '../../lib/api';
import { useFeedback } from '../../context/FeedbackContext';
import type { Cluster, CompanyProfile, UnitTourHotspot, UnitTourRoom, UnitType } from '../../types/domain';
import { Text } from '../../components/ui/Typography';
import { CurrencyInput } from '../../components/ui/CurrencyInput';

type EditorTab = 'info' | 'gallery' | 'specs' | 'tour';

const STATUS_LABEL: Record<string, string> = {
    available: 'Tersedia',
    limited: 'Terbatas',
    sold_out: 'Terjual',
};

const STATUS_STYLE: Record<string, string> = {
    available: 'bg-[#2E6F40]/12 text-[#2E6F40]',
    limited: 'bg-[#B4690E]/12 text-[#B4690E]',
    sold_out: 'bg-[#B42318]/12 text-[#B42318]',
};

const BUILTIN_PHOTO_PRESETS = [
    { label: 'Kawasan Utama — Kemala Nawasena Residence', url: '/assets/production/hero-entrance.jpeg' },
    { label: 'Fasad Unit — Type Tanaka', url: '/assets/production/type-tanaka.jpg' },
    { label: 'Fasad Unit — Type Ghania', url: '/assets/production/type-ghania.jpg' },
    { label: 'Fasad Unit — Type Rafandra', url: '/assets/production/type-rafandra.webp' },
    { label: 'Detail Unit — Tanaka Shophouse', url: '/assets/production/tanaka-shophouse.jpg' },
    { label: 'Detail Unit — Ghania Unit', url: '/assets/production/ghania-unit.jpg' },
    { label: 'Detail Unit — Rafandra Unit', url: '/assets/production/rafandra-unit.jpg' },
    { label: 'Lingkungan — Koridor Kawasan', url: '/assets/production/kawasan.jpg' },
    { label: 'Fasilitas — Ruang Publik & Taman', url: '/assets/production/ruang-publik.jpeg' },
    { label: 'Komersial — Ruko Kemala 2 Lantai', url: '/assets/production/ruko.jpeg' },
];

const BUILTIN_PANO_PRESETS = [
    { label: 'Panorama 360° — Ruang Tamu Tropis', url: '/assets/panoramas/pano-living.svg' },
    { label: 'Panorama 360° — Dapur & Ruang Makan', url: '/assets/panoramas/pano-dining.svg' },
    { label: 'Panorama 360° — Kamar Tidur Utama', url: '/assets/panoramas/pano-master.svg' },
    { label: 'Panorama 360° — Teras Taman & Kolam', url: '/assets/panoramas/pano-garden.svg' },
    { label: 'Kawasan Utama — Kemala Nawasena Residence', url: '/assets/production/hero-entrance.jpeg' },
    { label: 'Fasad Unit — Type Tanaka', url: '/assets/production/type-tanaka.jpg' },
    { label: 'Fasad Unit — Type Ghania', url: '/assets/production/type-ghania.jpg' },
    { label: 'Fasad Unit — Type Rafandra', url: '/assets/production/type-rafandra.webp' },
];

function makeId(prefix: string): string {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function createDefaultRooms(): UnitTourRoom[] {
    return [
        {
            id: 'room-1',
            name: 'Living Room',
            description: 'Ruang keluarga',
            initial_yaw: 10,
            panorama_image: '/assets/panoramas/pano-living.svg',
            hotspots: [
                {
                    id: 'hs-1',
                    label: 'Menuju Dapur & Ruang Makan',
                    target_room_id: 'room-2',
                    yaw: 45,
                    pitch: -4,
                },
            ],
        },
        {
            id: 'room-2',
            name: 'Dapur & Ruang Makan',
            description: 'Area makan keluarga',
            initial_yaw: 0,
            panorama_image: '/assets/panoramas/pano-dining.svg',
            hotspots: [
                {
                    id: 'hs-2',
                    label: 'Kembali ke Living Room',
                    target_room_id: 'room-1',
                    yaw: -115,
                    pitch: -3,
                },
            ],
        },
    ];
}

export function UnitTypesAdminPage() {
    const { confirm, notify } = useFeedback();
    const [items, setItems] = useState<UnitType[]>([]);
    const [clusters, setClusters] = useState<Cluster[]>([]);
    const [profile, setProfile] = useState<CompanyProfile | null>(null);
    const [togglingAvailability, setTogglingAvailability] = useState(false);
    const [loading, setLoading] = useState(true);

    const [showForm, setShowForm] = useState(false);
    const [editorTab, setEditorTab] = useState<EditorTab>('info');
    const [openRoomId, setOpenRoomId] = useState<string | null>(null);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const [form, setForm] = useState({
        cluster_id: 0,
        name: '',
        type_label: 'Tipe 70/95',
        price: 1076000000,
        land_area_sqm: 70,
        building_area_sqm: 95,
        floors: 2,
        bedrooms: 3,
        bathrooms: 3,
        carports: 1,
        electricity_va: 2200,
        orientation: 'Utara – Selatan',
        specifications_summary: '',
        cover_image: '/assets/production/type-tanaka.jpg',
        gallery_images: ['/assets/production/type-tanaka.jpg', '/assets/production/kawasan.jpg'] as string[],
        finishing_materials: [
            'Dilengkapi dengan fitur pintu Smart Door Lock',
            'Sistem pendorong air dengan 2 bak Tandon Lt.1 dan Lt.2',
            'Dilengkapi dengan Balcony di Area Lt.2',
            'Skema KPR DP ringan mulai 10%',
        ] as string[],
        tour_rooms: createDefaultRooms() as UnitTourRoom[],
        status: 'available',
        is_featured: true,
        is_published: true,
    });

    const load = () => {
        setLoading(true);
        Promise.all([adminApi.getUnitTypes(), adminApi.getClusters(), adminApi.getProfile()])
            .then(([u, c, p]) => {
                setItems(u);
                setClusters(c);
                setProfile(p);
                if (c.length > 0 && form.cluster_id === 0) {
                    setForm((prev) => ({ ...prev, cluster_id: c[0].id }));
                }
            })
            .finally(() => setLoading(false));
    };

    useEffect(load, []);

    const showAvailability = profile?.show_unit_availability ?? true;

    const handleTogglePublicAvailability = async () => {
        if (!profile) return;
        setTogglingAvailability(true);
        const nextVal = !showAvailability;
        try {
            const updated = await adminApi.updateProfile({ show_unit_availability: nextVal });
            setProfile(updated.data);
            void notify({
                variant: 'success',
                title: nextVal ? 'Status Ketersediaan Ditampilkan' : 'Status Ketersediaan Disembunyikan',
                description: nextVal
                    ? "Label 'Tersedia', 'Terbatas', dan 'Terjual' kini tampil di katalog & modal publik."
                    : 'Label status ketersediaan unit kini disembunyikan dari pengunjung publik.',
            });
        } catch (err) {
            void notify({
                variant: 'error',
                title: 'Gagal Mengubah Pengaturan',
                description: err instanceof ApiError ? err.message : 'Terjadi kesalahan saat menyimpan.',
            });
        } finally {
            setTogglingAvailability(false);
        }
    };

    const openCreate = () => {
        const rooms = createDefaultRooms();
        setEditingId(null);
        setError(null);
        setEditorTab('info');
        setOpenRoomId(rooms[0]?.id ?? null);
        setForm({
            cluster_id: clusters[0]?.id ?? 0,
            name: '',
            type_label: 'Tipe 70/95',
            price: 1076000000,
            land_area_sqm: 70,
            building_area_sqm: 95,
            floors: 2,
            bedrooms: 3,
            bathrooms: 3,
            carports: 1,
            electricity_va: 2200,
            orientation: 'Utara – Selatan',
            specifications_summary: '',
            cover_image: '/assets/production/type-tanaka.jpg',
            gallery_images: [
                '/assets/production/type-tanaka.jpg',
                '/assets/production/kawasan.jpg',
            ],
            finishing_materials: [
                'Dilengkapi dengan fitur pintu Smart Door Lock',
                'Skema KPR DP ringan mulai 10%',
            ],
            tour_rooms: rooms,
            status: 'available',
            is_featured: true,
            is_published: true,
        });
        setShowForm(true);
    };

    const openEdit = (u: UnitType) => {
        const cover = u.cover_image || '/assets/production/type-tanaka.jpg';
        const gallery =
            u.gallery_images && u.gallery_images.length > 0
                ? [...u.gallery_images]
                : [cover, u.floorplan_image || '/assets/production/kawasan.jpg'];
        const specs =
            u.finishing_materials && u.finishing_materials.length > 0
                ? [...u.finishing_materials]
                : ['Dilengkapi dengan fitur pintu Smart Door Lock'];
        const rooms =
            u.tour_rooms && u.tour_rooms.length > 0
                ? JSON.parse(JSON.stringify(u.tour_rooms))
                : createDefaultRooms();

        setEditingId(u.id);
        setError(null);
        setEditorTab('info');
        setOpenRoomId(rooms[0]?.id ?? null);
        setForm({
            cluster_id: u.cluster_id,
            name: u.name,
            type_label: u.type_label ?? `Tipe ${u.land_area_sqm}/${u.building_area_sqm}`,
            price: u.price,
            land_area_sqm: u.land_area_sqm,
            building_area_sqm: u.building_area_sqm,
            floors: u.floors,
            bedrooms: u.bedrooms,
            bathrooms: u.bathrooms,
            carports: u.carports,
            electricity_va: u.electricity_va ?? 2200,
            orientation: u.orientation ?? 'Utara – Selatan',
            specifications_summary: u.specifications_summary ?? '',
            cover_image: cover,
            gallery_images: gallery,
            finishing_materials: specs,
            tour_rooms: rooms,
            status: u.status,
            is_featured: u.is_featured ?? true,
            is_published: u.is_published,
        });
        setShowForm(true);
    };

    const uploadToField = async (file: File | undefined, onUrl: (url: string) => void, label: string) => {
        if (!file) return;
        try {
            const res = await adminApi.uploadMedia(file);
            onUrl(res.url);
            void notify({
                variant: 'success',
                title: `${label} Diunggah`,
                description: 'Klik Simpan Unit di bagian bawah untuk menyimpan seluruh perubahan.',
            });
        } catch (err) {
            void notify({
                variant: 'error',
                title: 'Gagal Mengunggah Gambar',
                description: err instanceof ApiError ? err.message : 'Format gambar tidak didukung.',
            });
        }
    };

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        if (!form.name.trim()) {
            setEditorTab('info');
            setError('Nama Unit wajib diisi.');
            return;
        }
        setSaving(true);
        setError(null);
        try {
            const cleanedGallery = form.gallery_images.map((g) => g.trim()).filter(Boolean);
            const cleanedSpecs = form.finishing_materials.map((s) => s.trim()).filter(Boolean);
            const payload = {
                ...form,
                gallery_images: cleanedGallery.length > 0 ? cleanedGallery : [form.cover_image],
                floorplan_image: cleanedGallery[1] ?? cleanedGallery[0] ?? form.cover_image,
                finishing_materials: cleanedSpecs,
            };

            if (editingId) {
                await adminApi.updateUnitType(editingId, payload);
            } else {
                await adminApi.createUnitType(payload);
            }
            setShowForm(false);
            load();
            void notify({
                variant: 'success',
                title: editingId ? 'Data Unit Berhasil Diperbarui' : 'Unit Baru Ditambahkan',
                description: `Unit “${form.name}” beserta ${cleanedGallery.length} foto galeri, ${cleanedSpecs.length} keunggulan, dan ${form.tour_rooms.length} ruangan 360° telah disimpan.`,
            });
        } catch (err) {
            const msg = err instanceof ApiError ? err.message : 'Gagal menyimpan tipe unit.';
            setError(msg);
            void notify({ variant: 'error', title: 'Gagal Menyimpan Unit', description: msg });
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (u: UnitType) => {
        const ok = await confirm({
            title: 'Hapus Tipe Unit?',
            description: `Tipe unit “${u.name}” akan dihapus permanen dari katalog hunian.`,
            confirmLabel: 'Ya, Hapus Unit',
            variant: 'danger',
        });
        if (!ok) return;
        await adminApi.deleteUnitType(u.id);
        load();
        void notify({
            variant: 'success',
            title: 'Tipe Unit Dihapus',
            description: `Tipe unit “${u.name}” berhasil dihapus.`,
        });
    };

    // --- Gallery Helpers ---
    const addGallerySlot = () => {
        setForm((p) => ({
            ...p,
            gallery_images: [...p.gallery_images, '/assets/production/kawasan.jpg'],
        }));
    };
    const updateGallerySlot = (idx: number, url: string) => {
        setForm((p) => {
            const next = [...p.gallery_images];
            next[idx] = url;
            return { ...p, gallery_images: next };
        });
    };
    const removeGallerySlot = (idx: number) => {
        setForm((p) => ({
            ...p,
            gallery_images: p.gallery_images.filter((_, i) => i !== idx),
        }));
    };

    // --- Keunggulan / Specs Helpers ---
    const addSpecRow = () => {
        setForm((p) => ({
            ...p,
            finishing_materials: [...p.finishing_materials, ''],
        }));
    };
    const updateSpecRow = (idx: number, val: string) => {
        setForm((p) => {
            const next = [...p.finishing_materials];
            next[idx] = val;
            return { ...p, finishing_materials: next };
        });
    };
    const moveSpecRow = (idx: number, dir: -1 | 1) => {
        setForm((p) => {
            const target = idx + dir;
            if (target < 0 || target >= p.finishing_materials.length) return p;
            const next = [...p.finishing_materials];
            const tmp = next[idx];
            next[idx] = next[target];
            next[target] = tmp;
            return { ...p, finishing_materials: next };
        });
    };
    const removeSpecRow = (idx: number) => {
        setForm((p) => ({
            ...p,
            finishing_materials: p.finishing_materials.filter((_, i) => i !== idx),
        }));
    };

    // --- 360° Rooms & Hotspots Helpers ---
    const addTourRoom = () => {
        const newRoom: UnitTourRoom = {
            id: makeId('room'),
            name: `Ruangan Baru #${form.tour_rooms.length + 1}`,
            description: 'Sudut pandang interior',
            initial_yaw: 0,
            panorama_image: '/assets/panoramas/pano-living.svg',
            hotspots: [],
        };
        setForm((p) => ({ ...p, tour_rooms: [...p.tour_rooms, newRoom] }));
        setOpenRoomId(newRoom.id);
    };

    const updateTourRoom = (roomId: string, patch: Partial<UnitTourRoom>) => {
        setForm((p) => ({
            ...p,
            tour_rooms: p.tour_rooms.map((r) => (r.id === roomId ? { ...r, ...patch } : r)),
        }));
    };

    const removeTourRoom = (roomId: string) => {
        setForm((p) => {
            const remaining = p.tour_rooms.filter((r) => r.id !== roomId);
            if (openRoomId === roomId) {
                setOpenRoomId(remaining[0]?.id ?? null);
            }
            return { ...p, tour_rooms: remaining };
        });
    };

    const addHotspot = (roomId: string) => {
        setForm((p) => {
            const sibling = p.tour_rooms.find((r) => r.id !== roomId) ?? p.tour_rooms[0];
            const newHs: UnitTourHotspot = {
                id: makeId('hs'),
                label: sibling ? `Menuju ${sibling.name}` : 'Menuju Ruangan Berikutnya',
                target_room_id: sibling?.id ?? roomId,
                yaw: 35,
                pitch: -4,
            };
            return {
                ...p,
                tour_rooms: p.tour_rooms.map((r) =>
                    r.id === roomId ? { ...r, hotspots: [...(r.hotspots ?? []), newHs] } : r,
                ),
            };
        });
    };

    const updateHotspot = (roomId: string, hsId: string, patch: Partial<UnitTourHotspot>) => {
        setForm((p) => ({
            ...p,
            tour_rooms: p.tour_rooms.map((r) =>
                r.id === roomId
                    ? {
                          ...r,
                          hotspots: (r.hotspots ?? []).map((h) => (h.id === hsId ? { ...h, ...patch } : h)),
                      }
                    : r,
            ),
        }));
    };

    const removeHotspot = (roomId: string, hsId: string) => {
        setForm((p) => ({
            ...p,
            tour_rooms: p.tour_rooms.map((r) =>
                r.id === roomId
                    ? { ...r, hotspots: (r.hotspots ?? []).filter((h) => h.id !== hsId) }
                    : r,
            ),
        }));
    };

    const estimatedPayloadKb = Math.max(
        2,
        Math.round(JSON.stringify(form).length / 1024 * 10) / 10,
    );

    const inputCls =
        'w-full rounded-xl border border-[#E3DDD3] bg-white px-3.5 py-2 text-[13px] text-[#1C1B18] focus:border-[#9A6B3F] focus:outline-none';
    const labelCls = 'mb-1.5 block text-[12px] font-medium text-[#524E46]';

    return (
        <div className="space-y-5">
            {/* Top Subtitle + Add Unit CTA */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[13px] text-[#666159]">
                    Kelola tipe unit, harga, ketersediaan, serta daftar ruangan panorama 360° per unit.
                </p>
                <button
                    type="button"
                    onClick={openCreate}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#9A6B3F] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#7D5530] transition cursor-pointer"
                >
                    <Plus className="h-4 w-4" /> Tambah Unit Baru
                </button>
            </div>

            {/* Public Availability Status Banner (Vercel Parity) */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E3DDD3] bg-white px-5 py-3.5">
                <div className="flex items-start sm:items-center gap-3 min-w-0">
                    <span
                        className={`mt-1 sm:mt-0 h-2.5 w-2.5 shrink-0 rounded-full ${
                            showAvailability ? 'bg-[#2E6F40]' : 'bg-[#8B857B]'
                        }`}
                    />
                    <div className="space-y-0.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-semibold text-[#1C1B18]">
                                Status Ketersediaan Unit di Halaman Publik
                            </span>
                            <span
                                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                    showAvailability
                                        ? 'bg-[#2E6F40]/12 text-[#2E6F40]'
                                        : 'bg-[#F2EFE9] text-[#666159]'
                                }`}
                            >
                                {showAvailability ? 'Tampil (On)' : 'Tersembunyi (Off)'}
                            </span>
                        </div>
                        <p className="text-[11px] text-[#666159]">
                            Status ‘Tersedia’, ‘Terbatas’, dan ‘Terjual’ {showAvailability ? 'aktif' : 'disembunyikan'} di kartu, modal, dan filter katalog publik.
                        </p>
                    </div>
                </div>
                <button
                    type="button"
                    disabled={togglingAvailability}
                    onClick={handleTogglePublicAvailability}
                    className="shrink-0 rounded-xl border border-[#E3DDD3] bg-[#FAF8F4] hover:bg-[#F2EFE9] px-3.5 py-2 text-xs font-semibold text-[#1C1B18] disabled:opacity-50 transition cursor-pointer"
                >
                    {showAvailability ? 'Ubah ke Tersembunyi (Off)' : 'Ubah ke Tampil (On)'}
                </button>
            </div>

            {/* COMPACT 4-TAB INLINE BRONZE EDIT UNIT FORM */}
            {showForm && (
                <form
                    onSubmit={handleSubmit}
                    className="rounded-2xl border border-[#9A6B3F] bg-white p-6 space-y-5"
                >
                    {/* Form Header */}
                    <div className="flex items-start justify-between gap-3 min-w-0">
                        <div className="min-w-0">
                            <h2 className="font-display text-2xl font-semibold text-[#1C1B18] truncate">
                                {editingId ? `Edit Unit: ${form.name || 'Unit'}` : 'Tambah Unit Baru'}
                            </h2>
                            <p className="mt-0.5 text-xs text-[#666159]">
                                Pilih tab di bawah untuk mengatur info dasar, galeri foto detail, keunggulan teknis, dan ruangan tur 360° tanpa scroll panjang.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setShowForm(false)}
                            className="shrink-0 text-xs font-medium text-[#666159] hover:text-[#1C1B18] cursor-pointer"
                        >
                            Batal
                        </button>
                    </div>

                    {error && (
                        <div className="rounded-xl bg-[#B42318]/10 px-4 py-2.5 text-xs font-semibold text-[#B42318]">
                            {error}
                        </div>
                    )}

                    {/* 4 Segmented Horizontal Tabs */}
                    <div className="flex overflow-x-auto gap-1 rounded-xl border border-[#E3DDD3] bg-[#F2EFE9] p-1">
                        {[
                            {
                                key: 'info' as EditorTab,
                                label: 'Info & Foto Utama',
                                badge: null,
                                icon: SlidersHorizontal,
                            },
                            {
                                key: 'gallery' as EditorTab,
                                label: 'Galeri Foto Unit',
                                badge: String(form.gallery_images.length),
                                icon: ImageIcon,
                            },
                            {
                                key: 'specs' as EditorTab,
                                label: 'Keunggulan & Teknis',
                                badge: String(form.finishing_materials.length),
                                icon: ListChecks,
                            },
                            {
                                key: 'tour' as EditorTab,
                                label: 'Tur Virtual 360°',
                                badge: `${form.tour_rooms.length} Ruang`,
                                icon: Compass,
                            },
                        ].map((t) => {
                            const Icon = t.icon;
                            const active = editorTab === t.key;
                            return (
                                <button
                                    key={t.key}
                                    type="button"
                                    onClick={() => setEditorTab(t.key)}
                                    className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                                        active
                                            ? 'bg-[#1C1B18] text-[#FAF8F4]'
                                            : 'text-[#524E46] hover:text-[#1C1B18]'
                                    }`}
                                >
                                    <Icon className="h-3.5 w-3.5" />
                                    <span>{t.label}</span>
                                    {t.badge && (
                                        <span
                                            className={`rounded-md px-1.5 py-0.5 font-mono-tech text-[10px] ${
                                                active
                                                    ? 'bg-white/15 text-[#FAF8F4]'
                                                    : 'bg-white text-[#666159]'
                                            }`}
                                        >
                                            {t.badge}
                                        </span>
                                    )}
                                </button>
                            );
                        })}
                    </div>

                    {/* ==================== TAB 1: INFO DASAR & FOTO UTAMA ==================== */}
                    {editorTab === 'info' && (
                        <div className="space-y-5">
                            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                                <div>
                                    <label className={labelCls}>Nama Unit *</label>
                                    <input
                                        className={inputCls}
                                        required
                                        placeholder="mis. Ghania"
                                        value={form.name}
                                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label className={labelCls}>Klaster *</label>
                                    <select
                                        className={inputCls}
                                        value={form.cluster_id}
                                        onChange={(e) => setForm({ ...form, cluster_id: Number(e.target.value) })}
                                    >
                                        {clusters.map((c) => (
                                            <option key={c.id} value={c.id}>
                                                {c.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className={labelCls}>Label Tipe *</label>
                                    <input
                                        className={inputCls}
                                        placeholder="mis. Tipe 70/95"
                                        value={form.type_label}
                                        onChange={(e) => setForm({ ...form, type_label: e.target.value })}
                                    />
                                </div>

                                <div>
                                    <label className={labelCls}>Harga (IDR) *</label>
                                    <CurrencyInput
                                        required
                                        value={form.price}
                                        onChange={(v) => setForm({ ...form, price: v })}
                                    />
                                </div>
                                <div>
                                    <label className={labelCls}>Luas Tanah (m²)</label>
                                    <input
                                        className={`${inputCls} font-mono-tech`}
                                        type="number"
                                        min={1}
                                        value={form.land_area_sqm}
                                        onChange={(e) => setForm({ ...form, land_area_sqm: Number(e.target.value) })}
                                    />
                                </div>
                                <div>
                                    <label className={labelCls}>Luas Bangunan (m²)</label>
                                    <input
                                        className={`${inputCls} font-mono-tech`}
                                        type="number"
                                        min={1}
                                        value={form.building_area_sqm}
                                        onChange={(e) => setForm({ ...form, building_area_sqm: Number(e.target.value) })}
                                    />
                                </div>

                                <div>
                                    <label className={labelCls}>Kamar Tidur</label>
                                    <input
                                        className={`${inputCls} font-mono-tech`}
                                        type="number"
                                        min={0}
                                        value={form.bedrooms}
                                        onChange={(e) => setForm({ ...form, bedrooms: Number(e.target.value) })}
                                    />
                                </div>
                                <div>
                                    <label className={labelCls}>Kamar Mandi</label>
                                    <input
                                        className={`${inputCls} font-mono-tech`}
                                        type="number"
                                        min={0}
                                        value={form.bathrooms}
                                        onChange={(e) => setForm({ ...form, bathrooms: Number(e.target.value) })}
                                    />
                                </div>
                                <div>
                                    <label className={labelCls}>Kapasitas Carport (Mobil)</label>
                                    <input
                                        className={`${inputCls} font-mono-tech`}
                                        type="number"
                                        min={0}
                                        value={form.carports}
                                        onChange={(e) => setForm({ ...form, carports: Number(e.target.value) })}
                                    />
                                </div>
                            </div>

                            {/* Status & Featured Toggles */}
                            <div className="grid grid-cols-1 gap-4 md:grid-cols-3 items-end">
                                <div>
                                    <label className={labelCls}>Status Ketersediaan</label>
                                    <select
                                        className={inputCls}
                                        value={form.status}
                                        onChange={(e) => setForm({ ...form, status: e.target.value })}
                                    >
                                        <option value="available">Tersedia</option>
                                        <option value="limited">Terbatas</option>
                                        <option value="sold_out">Terjual</option>
                                    </select>
                                </div>
                                <div className="md:col-span-2 flex flex-wrap items-center gap-3">
                                    <label className="inline-flex items-center gap-2 rounded-xl border border-[#E3DDD3] bg-[#FAF8F4] px-3.5 py-2.5 text-xs font-medium text-[#1C1B18] cursor-pointer">
                                        <input
                                            type="checkbox"
                                            className="accent-[#9A6B3F]"
                                            checked={form.is_featured}
                                            onChange={(e) => setForm({ ...form, is_featured: e.target.checked })}
                                        />
                                        Tampilkan sebagai Unit Unggulan di halaman utama
                                    </label>
                                    <label className="inline-flex items-center gap-2 rounded-xl border border-[#E3DDD3] bg-[#FAF8F4] px-3.5 py-2.5 text-xs font-medium text-[#1C1B18] cursor-pointer">
                                        <input
                                            type="checkbox"
                                            className="accent-[#9A6B3F]"
                                            checked={form.is_published}
                                            onChange={(e) => setForm({ ...form, is_published: e.target.checked })}
                                        />
                                        Publikasikan
                                    </label>
                                </div>
                            </div>

                            {/* Foto Utama Unit Dropzone */}
                            <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-medium text-[#1C1B18]">Foto Utama Unit</span>
                                    <span className="font-mono-tech text-[11px] text-[#2E6F40]">Siap Pakai · Optimal</span>
                                </div>
                                <div className="rounded-xl border border-[#E3DDD3] bg-[#FAF8F4] p-4 flex flex-col md:flex-row md:items-center gap-4">
                                    <img
                                        src={resolveAssetUrl(form.cover_image, '/assets/production/type-tanaka.jpg')}
                                        alt={form.name || 'Foto Utama Unit'}
                                        className="w-full md:w-44 aspect-[16/10] rounded-lg object-cover border border-[#E3DDD3] bg-[#EFECE6] shrink-0"
                                    />
                                    <div className="flex-1 space-y-2.5 min-w-0">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#9A6B3F] hover:bg-[#7D5530] px-3 py-1.5 text-xs font-semibold text-white transition">
                                                    <Upload className="h-3.5 w-3.5" /> Ganti Gambar
                                                    <input
                                                        type="file"
                                                        accept="image/*"
                                                        className="hidden"
                                                        onChange={(e) =>
                                                            uploadToField(
                                                                e.target.files?.[0],
                                                                (url) => setForm((p) => ({ ...p, cover_image: url })),
                                                                'Foto Utama Unit',
                                                            )
                                                        }
                                                    />
                                                </label>
                                                <span className="text-xs text-[#666159]">
                                                    atau pilih aset bawaan / tempel URL
                                                </span>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setForm((p) => ({
                                                        ...p,
                                                        cover_image: '/assets/production/type-tanaka.jpg',
                                                    }))
                                                }
                                                className="inline-flex items-center gap-1 rounded-lg border border-[#E3DDD3] bg-white px-2.5 py-1 text-[11px] font-medium text-[#524E46] hover:text-[#1C1B18] cursor-pointer"
                                            >
                                                <RotateCcw className="h-3 w-3" /> Reset
                                            </button>
                                        </div>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                            <select
                                                aria-label="Pilih aset bawaan untuk Foto Utama Unit"
                                                value={
                                                    BUILTIN_PHOTO_PRESETS.some((o) => o.url === form.cover_image)
                                                        ? form.cover_image
                                                        : ''
                                                }
                                                onChange={(e) => {
                                                    if (e.target.value) {
                                                        setForm((p) => ({ ...p, cover_image: e.target.value }));
                                                    }
                                                }}
                                                className="rounded-lg border border-[#E3DDD3] bg-white px-3 py-1.5 text-xs text-[#1C1B18] focus:border-[#9A6B3F] focus:outline-none"
                                            >
                                                <option value="">Gambar Kustom / Diunggah</option>
                                                {BUILTIN_PHOTO_PRESETS.map((opt) => (
                                                    <option key={opt.url} value={opt.url}>
                                                        {opt.label}
                                                    </option>
                                                ))}
                                            </select>
                                            <input
                                                type="text"
                                                aria-label="URL gambar untuk Foto Utama Unit"
                                                placeholder="Tempel URL gambar..."
                                                value={form.cover_image}
                                                onChange={(e) => setForm((p) => ({ ...p, cover_image: e.target.value }))}
                                                className="rounded-lg border border-[#E3DDD3] bg-white px-3 py-1.5 font-mono-tech text-xs text-[#1C1B18] focus:border-[#9A6B3F] focus:outline-none"
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ==================== TAB 2: GALERI FOTO DETAIL UNIT ==================== */}
                    {editorTab === 'gallery' && (
                        <div className="space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <ImageIcon className="h-4 w-4 text-[#9A6B3F]" />
                                    <h3 className="text-sm font-semibold text-[#1C1B18]">
                                        Galeri Foto Detail Unit ({form.gallery_images.length})
                                    </h3>
                                </div>
                                <button
                                    type="button"
                                    onClick={addGallerySlot}
                                    className="px-3 py-1.5 text-xs font-semibold bg-[#F2EFE9] border border-[#E3DDD3] rounded-lg hover:bg-[#EAE4D8] whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                    + Tambah Foto Unit
                                </button>
                            </div>

                            {form.gallery_images.length === 0 ? (
                                <div className="rounded-xl border border-dashed border-[#E3DDD3] bg-[#FAF8F4] p-6 text-center text-xs text-[#666159]">
                                    Belum ada foto galeri detail. Klik <strong>+ Tambah Foto Unit</strong> untuk menambahkan.
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                                    {form.gallery_images.map((imgUrl, idx) => (
                                        <div
                                            key={idx}
                                            className="rounded-xl border border-[#E3DDD3] bg-white p-3.5 space-y-2.5"
                                        >
                                            <div className="flex items-center justify-between">
                                                <span className="font-mono-tech text-[11px] text-[#666159]">
                                                    Foto Galeri #{idx + 1}
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() => removeGallerySlot(idx)}
                                                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-[#B42318] hover:bg-[#FCECEB] rounded-lg cursor-pointer"
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" /> Hapus
                                                </button>
                                            </div>

                                            <div className="rounded-xl border border-[#E3DDD3] bg-[#FAF8F4] p-3 space-y-2.5">
                                                <div className="flex flex-wrap items-center gap-3">
                                                    <img
                                                        src={resolveAssetUrl(imgUrl, '/assets/production/kawasan.jpg')}
                                                        alt={`Slot Galeri #${idx + 1}`}
                                                        className="w-28 aspect-[16/10] rounded-lg object-cover border border-[#E3DDD3] bg-[#EFECE6] shrink-0"
                                                    />
                                                    <div className="flex-1 min-w-[140px] space-y-1.5">
                                                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                                                            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#9A6B3F] hover:bg-[#7D5530] px-2.5 py-1.5 text-[11px] font-semibold text-white transition">
                                                                <Upload className="h-3.5 w-3.5" /> Ganti Gambar
                                                                <input
                                                                    type="file"
                                                                    accept="image/*"
                                                                    className="hidden"
                                                                    onChange={(e) =>
                                                                        uploadToField(
                                                                            e.target.files?.[0],
                                                                            (url) => updateGallerySlot(idx, url),
                                                                            `Foto Galeri #${idx + 1}`,
                                                                        )
                                                                    }
                                                                />
                                                            </label>
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    updateGallerySlot(idx, '/assets/production/kawasan.jpg')
                                                                }
                                                                className="inline-flex items-center gap-1 rounded-lg border border-[#E3DDD3] bg-white px-2 py-1 text-[11px] text-[#524E46] hover:text-[#1C1B18] cursor-pointer"
                                                            >
                                                                <RotateCcw className="h-3 w-3" /> Reset
                                                            </button>
                                                        </div>
                                                        <span className="block text-[11px] text-[#666159]">
                                                            Slot Galeri #{idx + 1} · Tampil di modal detail unit
                                                        </span>
                                                    </div>
                                                </div>

                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                                    <select
                                                        value={
                                                            BUILTIN_PHOTO_PRESETS.some((o) => o.url === imgUrl)
                                                                ? imgUrl
                                                                : ''
                                                        }
                                                        onChange={(e) => {
                                                            if (e.target.value) updateGallerySlot(idx, e.target.value);
                                                        }}
                                                        className="rounded-lg border border-[#E3DDD3] bg-white px-2.5 py-1.5 text-xs text-[#1C1B18] focus:border-[#9A6B3F] focus:outline-none"
                                                    >
                                                        <option value="">Gambar Kustom / Diunggah</option>
                                                        {BUILTIN_PHOTO_PRESETS.map((opt) => (
                                                            <option key={opt.url} value={opt.url}>
                                                                {opt.label}
                                                            </option>
                                                        ))}
                                                    </select>
                                                    <input
                                                        type="text"
                                                        value={imgUrl}
                                                        onChange={(e) => updateGallerySlot(idx, e.target.value)}
                                                        placeholder="Tempel URL gambar..."
                                                        className="rounded-lg border border-[#E3DDD3] bg-white px-2.5 py-1.5 font-mono-tech text-xs text-[#1C1B18] focus:border-[#9A6B3F] focus:outline-none"
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {/* ==================== TAB 3: DESKRIPSI + KEUNGGULAN & SPESIFIKASI TEKNIS ==================== */}
                    {editorTab === 'specs' && (
                        <div className="space-y-5">
                            <div>
                                <label className="mb-1.5 block text-xs font-medium text-[#1C1B18]">
                                    Deskripsi Arsitektur <span className="font-normal text-[#666159]">(Opsional)</span>
                                </label>
                                <textarea
                                    rows={3}
                                    placeholder="Tambahkan deskripsi arsitektur unit (opsional — kosongkan jika tidak diperlukan)..."
                                    value={form.specifications_summary}
                                    onChange={(e) => setForm({ ...form, specifications_summary: e.target.value })}
                                    className="w-full rounded-xl border border-[#E3DDD3] bg-white px-3.5 py-2.5 text-[13px] text-[#1C1B18] focus:border-[#9A6B3F] focus:outline-none"
                                />
                            </div>

                            <div className="border-t border-[#E3DDD3] pt-4 space-y-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div>
                                        <h3 className="text-sm font-semibold text-[#1C1B18]">
                                            Keunggulan & Spesifikasi Teknis ({form.finishing_materials.length})
                                        </h3>
                                        <p className="text-[11px] text-[#666159]">
                                            Tampil sebagai daftar poin bernomor pada modal detail unit publik.
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={addSpecRow}
                                        className="px-3 py-1.5 text-xs font-semibold bg-[#F2EFE9] border border-[#E3DDD3] rounded-lg hover:bg-[#EAE4D8] whitespace-nowrap shrink-0 cursor-pointer"
                                    >
                                        + Tambah Keunggulan
                                    </button>
                                </div>

                                <div className="space-y-2">
                                    {form.finishing_materials.map((spec, idx) => (
                                        <div key={idx} className="flex items-center gap-2">
                                            <span className="w-6 shrink-0 font-mono-tech text-xs text-[#9A6B3F]">
                                                {String(idx + 1).padStart(2, '0')}.
                                            </span>
                                            <input
                                                type="text"
                                                value={spec}
                                                onChange={(e) => updateSpecRow(idx, e.target.value)}
                                                placeholder="Contoh: Sertifikat Hak Milik (SHM) terpecah per kavling"
                                                className="flex-1 rounded-lg border border-[#E3DDD3] bg-white px-3 py-2 text-xs text-[#1C1B18] focus:border-[#9A6B3F] focus:outline-none"
                                            />
                                            <button
                                                type="button"
                                                disabled={idx === 0}
                                                onClick={() => moveSpecRow(idx, -1)}
                                                aria-label={`Naikkan keunggulan ${idx + 1}`}
                                                className="rounded-lg border border-[#E3DDD3] p-1.5 text-[#666159] hover:text-[#1C1B18] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                                            >
                                                <ArrowUp className="h-3.5 w-3.5" />
                                            </button>
                                            <button
                                                type="button"
                                                disabled={idx === form.finishing_materials.length - 1}
                                                onClick={() => moveSpecRow(idx, 1)}
                                                aria-label={`Turunkan keunggulan ${idx + 1}`}
                                                className="rounded-lg border border-[#E3DDD3] p-1.5 text-[#666159] hover:text-[#1C1B18] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                                            >
                                                <ArrowDown className="h-3.5 w-3.5" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => removeSpecRow(idx)}
                                                aria-label={`Hapus keunggulan ${idx + 1}`}
                                                className="rounded-lg p-1.5 text-[#B42318] hover:bg-[#FCECEB] cursor-pointer"
                                            >
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ==================== TAB 4: TUR VIRTUAL 360° (SUB-ACCORDION RUANGAN) ==================== */}
                    {editorTab === 'tour' && (
                        <div className="space-y-3.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <Compass className="h-4 w-4 text-[#9A6B3F]" />
                                    <div>
                                        <h3 className="text-sm font-semibold text-[#1C1B18]">
                                            Daftar Ruangan Tur Virtual 360° ({form.tour_rooms.length})
                                        </h3>
                                        <p className="text-[11px] text-[#666159]">
                                            Klik bar ruangan untuk membuka/menutup pengaturan panorama & titik navigasi hotspot.
                                        </p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={addTourRoom}
                                    className="px-3 py-1.5 text-xs font-semibold bg-[#F2EFE9] border border-[#E3DDD3] rounded-lg hover:bg-[#EAE4D8] whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                    + Tambah Ruangan 360°
                                </button>
                            </div>

                            {form.tour_rooms.length === 0 ? (
                                <div className="rounded-xl border border-dashed border-[#E3DDD3] bg-[#FAF8F4] p-6 text-center text-xs text-[#666159]">
                                    Belum ada ruangan 360° khusus unit ini. Klik <strong>+ Tambah Ruangan 360°</strong>.
                                </div>
                            ) : (
                                <div className="space-y-2.5">
                                    {form.tour_rooms.map((room, rIdx) => {
                                        const isOpen = openRoomId === room.id;
                                        const hsCount = room.hotspots?.length ?? 0;
                                        return (
                                            <div
                                                key={room.id}
                                                className="overflow-hidden rounded-xl border border-[#E3DDD3] bg-[#FAF8F4]"
                                            >
                                                {/* Collapsible Room Header */}
                                                <div
                                                    role="button"
                                                    tabIndex={0}
                                                    onClick={() => setOpenRoomId(isOpen ? null : room.id)}
                                                    onKeyDown={(e) => {
                                                        if (e.key === 'Enter' || e.key === ' ') {
                                                            e.preventDefault();
                                                            setOpenRoomId(isOpen ? null : room.id);
                                                        }
                                                    }}
                                                    className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-[#F2EFE9] transition cursor-pointer"
                                                >
                                                    <div className="flex items-center gap-2.5 min-w-0">
                                                        <span className="font-mono-tech text-xs font-semibold text-[#9A6B3F]">
                                                            {String(rIdx + 1).padStart(2, '0')}.
                                                        </span>
                                                        <span className="text-xs font-semibold text-[#1C1B18] truncate">
                                                            {room.name || 'Ruangan Tanpa Nama'}
                                                        </span>
                                                        <span className="font-mono-tech text-[11px] text-[#666159] shrink-0">
                                                            · {hsCount} Hotspot
                                                        </span>
                                                    </div>
                                                    <div className="flex items-center gap-2 shrink-0">
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                removeTourRoom(room.id);
                                                            }}
                                                            aria-label="Hapus ruangan"
                                                            className="p-1.5 text-[#B42318] hover:bg-[#FCECEB] rounded-lg cursor-pointer"
                                                        >
                                                            <Trash2 className="h-3.5 w-3.5" />
                                                        </button>
                                                        {isOpen ? (
                                                            <ChevronUp className="h-4 w-4 text-[#666159]" />
                                                        ) : (
                                                            <ChevronDown className="h-4 w-4 text-[#666159]" />
                                                        )}
                                                    </div>
                                                </div>

                                                {/* Expanded Room Details */}
                                                {isOpen && (
                                                    <div className="border-t border-[#E3DDD3] bg-white p-4 space-y-4">
                                                        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
                                                            <div className="md:col-span-5">
                                                                <label className="mb-1 block text-[11px] font-medium text-[#666159]">
                                                                    Nama Ruangan
                                                                </label>
                                                                <input
                                                                    type="text"
                                                                    value={room.name}
                                                                    onChange={(e) =>
                                                                        updateTourRoom(room.id, { name: e.target.value })
                                                                    }
                                                                    className="w-full rounded-lg border border-[#E3DDD3] bg-white px-3 py-1.5 text-xs text-[#1C1B18] focus:border-[#9A6B3F] focus:outline-none"
                                                                />
                                                            </div>
                                                            <div className="md:col-span-5">
                                                                <label className="mb-1 block text-[11px] font-medium text-[#666159]">
                                                                    Deskripsi Sudut Pandang
                                                                </label>
                                                                <input
                                                                    type="text"
                                                                    value={room.description}
                                                                    onChange={(e) =>
                                                                        updateTourRoom(room.id, {
                                                                            description: e.target.value,
                                                                        })
                                                                    }
                                                                    className="w-full rounded-lg border border-[#E3DDD3] bg-white px-3 py-1.5 text-xs text-[#1C1B18] focus:border-[#9A6B3F] focus:outline-none"
                                                                />
                                                            </div>
                                                            <div className="md:col-span-2">
                                                                <label className="mb-1 block text-[11px] font-medium text-[#666159]">
                                                                    Arah Awal (°)
                                                                </label>
                                                                <input
                                                                    type="number"
                                                                    value={room.initial_yaw}
                                                                    onChange={(e) =>
                                                                        updateTourRoom(room.id, {
                                                                            initial_yaw: Number(e.target.value),
                                                                        })
                                                                    }
                                                                    className="w-full rounded-lg border border-[#E3DDD3] bg-white px-3 py-1.5 font-mono-tech text-xs text-[#1C1B18] focus:border-[#9A6B3F] focus:outline-none"
                                                                />
                                                            </div>
                                                        </div>

                                                        {/* Panorama 360° Texture Uploader */}
                                                        <div className="space-y-1.5">
                                                            <div className="text-[11px] font-medium text-[#666159]">
                                                                Tekstur Panorama 360° — {room.name}
                                                            </div>
                                                            <div className="rounded-xl border border-[#E3DDD3] bg-[#FAF8F4] p-3 flex flex-col sm:flex-row sm:items-center gap-3">
                                                                <img
                                                                    src={resolveAssetUrl(
                                                                        room.panorama_image,
                                                                        '/assets/panoramas/pano-living.svg',
                                                                    )}
                                                                    alt={room.name}
                                                                    className="w-full sm:w-32 aspect-[2/1] rounded-lg object-cover border border-[#E3DDD3] bg-[#1C1B18] shrink-0"
                                                                />
                                                                <div className="flex-1 space-y-2 min-w-0">
                                                                    <div className="flex flex-wrap items-center gap-2">
                                                                        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#9A6B3F] hover:bg-[#7D5530] px-2.5 py-1.5 text-[11px] font-semibold text-white transition">
                                                                            <Upload className="h-3.5 w-3.5" /> Unggah dari Perangkat
                                                                            <input
                                                                                type="file"
                                                                                accept="image/*"
                                                                                className="hidden"
                                                                                onChange={(e) =>
                                                                                    uploadToField(
                                                                                        e.target.files?.[0],
                                                                                        (url) =>
                                                                                            updateTourRoom(room.id, {
                                                                                                panorama_image: url,
                                                                                            }),
                                                                                        `Panorama ${room.name}`,
                                                                                    )
                                                                                }
                                                                            />
                                                                        </label>
                                                                        <span className="text-[11px] text-[#666159]">
                                                                            Disarankan rasio panorama 2:1 equirectangular
                                                                        </span>
                                                                    </div>
                                                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                                                        <select
                                                                            value={
                                                                                BUILTIN_PANO_PRESETS.some(
                                                                                    (o) => o.url === room.panorama_image,
                                                                                )
                                                                                    ? room.panorama_image
                                                                                    : ''
                                                                            }
                                                                            onChange={(e) => {
                                                                                if (e.target.value) {
                                                                                    updateTourRoom(room.id, {
                                                                                        panorama_image: e.target.value,
                                                                                    });
                                                                                }
                                                                            }}
                                                                            className="rounded-lg border border-[#E3DDD3] bg-white px-2.5 py-1.5 text-xs text-[#1C1B18] focus:border-[#9A6B3F] focus:outline-none"
                                                                        >
                                                                            <option value="">Panorama Kustom / Diunggah</option>
                                                                            {BUILTIN_PANO_PRESETS.map((opt) => (
                                                                                <option key={opt.url} value={opt.url}>
                                                                                    {opt.label}
                                                                                </option>
                                                                            ))}
                                                                        </select>
                                                                        <input
                                                                            type="text"
                                                                            value={room.panorama_image}
                                                                            onChange={(e) =>
                                                                                updateTourRoom(room.id, {
                                                                                    panorama_image: e.target.value,
                                                                                })
                                                                            }
                                                                            placeholder="Atau tempel URL panorama..."
                                                                            className="rounded-lg border border-[#E3DDD3] bg-white px-2.5 py-1.5 font-mono-tech text-xs text-[#1C1B18] focus:border-[#9A6B3F] focus:outline-none"
                                                                        />
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </div>

                                                        {/* Titik Navigasi Antar-Ruang (Hotspots) */}
                                                        <div className="border-t border-[#E3DDD3] pt-3 space-y-2">
                                                            <div className="flex items-center justify-between">
                                                                <span className="text-[11px] font-medium text-[#666159]">
                                                                    Titik Navigasi Antar-Ruang ({hsCount})
                                                                </span>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => addHotspot(room.id)}
                                                                    className="px-2.5 py-1 text-[11px] font-semibold bg-[#FAF8F4] border border-[#E3DDD3] rounded-md hover:bg-[#F2EFE9] cursor-pointer"
                                                                >
                                                                    + Tambah Hotspot
                                                                </button>
                                                            </div>

                                                            {(room.hotspots ?? []).map((hs) => (
                                                                <div
                                                                    key={hs.id}
                                                                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center rounded-lg border border-[#E3DDD3] bg-[#FAF8F4] p-2"
                                                                >
                                                                    <input
                                                                        type="text"
                                                                        placeholder="Label arah"
                                                                        value={hs.label}
                                                                        onChange={(e) =>
                                                                            updateHotspot(room.id, hs.id, {
                                                                                label: e.target.value,
                                                                            })
                                                                        }
                                                                        className="sm:col-span-4 rounded-md border border-[#E3DDD3] bg-white px-2.5 py-1 text-xs text-[#1C1B18] focus:border-[#9A6B3F] focus:outline-none"
                                                                    />
                                                                    <select
                                                                        aria-label="Ruangan tujuan hotspot"
                                                                        value={hs.target_room_id}
                                                                        onChange={(e) =>
                                                                            updateHotspot(room.id, hs.id, {
                                                                                target_room_id: e.target.value,
                                                                            })
                                                                        }
                                                                        className="sm:col-span-4 rounded-md border border-[#E3DDD3] bg-white px-2.5 py-1 text-xs text-[#1C1B18] focus:border-[#9A6B3F] focus:outline-none"
                                                                    >
                                                                        {form.tour_rooms.map((optRoom) => (
                                                                            <option key={optRoom.id} value={optRoom.id}>
                                                                                → {optRoom.name}
                                                                            </option>
                                                                        ))}
                                                                    </select>
                                                                    <input
                                                                        type="number"
                                                                        min={-180}
                                                                        max={180}
                                                                        title="Yaw (°)"
                                                                        placeholder="Yaw"
                                                                        value={hs.yaw}
                                                                        onChange={(e) =>
                                                                            updateHotspot(room.id, hs.id, {
                                                                                yaw: Number(e.target.value),
                                                                            })
                                                                        }
                                                                        className="sm:col-span-2 rounded-md border border-[#E3DDD3] bg-white px-2 py-1 font-mono-tech text-xs text-[#1C1B18] focus:border-[#9A6B3F] focus:outline-none"
                                                                    />
                                                                    <input
                                                                        type="number"
                                                                        min={-60}
                                                                        max={60}
                                                                        title="Pitch (°)"
                                                                        placeholder="Pitch"
                                                                        value={hs.pitch}
                                                                        onChange={(e) =>
                                                                            updateHotspot(room.id, hs.id, {
                                                                                pitch: Number(e.target.value),
                                                                            })
                                                                        }
                                                                        className="sm:col-span-1 rounded-md border border-[#E3DDD3] bg-white px-2 py-1 font-mono-tech text-xs text-[#1C1B18] focus:border-[#9A6B3F] focus:outline-none"
                                                                    />
                                                                    <div className="sm:col-span-1 text-right">
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => removeHotspot(room.id, hs.id)}
                                                                            aria-label="Hapus hotspot"
                                                                            className="p-1 text-[#B42318] hover:bg-[#FCECEB] rounded cursor-pointer"
                                                                        >
                                                                            <Trash2 className="h-3.5 w-3.5" />
                                                                        </button>
                                                                    </div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    )}

                    {/* PERSISTENT FOOTER BAR ACROSS ALL TABS */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-[#E3DDD3]">
                        <p className="font-mono-tech text-[11px] text-[#666159]">
                            Ringkasan: {form.gallery_images.length} Foto Galeri · {form.finishing_materials.length} Keunggulan · {form.tour_rooms.length} Ruang 360° · Payload ~{estimatedPayloadKb} KB
                        </p>
                        <div className="flex justify-end gap-3">
                            <button
                                type="button"
                                onClick={() => setShowForm(false)}
                                className="px-4 py-2 text-xs font-semibold bg-[#F2EFE9] hover:bg-[#EAE4D8] text-[#1C1B18] rounded-lg whitespace-nowrap shrink-0 transition cursor-pointer"
                            >
                                Batal
                            </button>
                            <button
                                type="submit"
                                disabled={saving}
                                className="px-5 py-2 text-xs font-semibold bg-[#9A6B3F] hover:bg-[#7D5530] text-white rounded-lg disabled:opacity-50 whitespace-nowrap shrink-0 transition cursor-pointer"
                            >
                                {saving ? 'Menyimpan...' : 'Simpan Unit'}
                            </button>
                        </div>
                    </div>
                </form>
            )}

            {/* 6-COLUMN WARM EDITORIAL UNIT TABLE (VERCEL PARITY) */}
            {loading ? (
                <Text.Body>Memuat daftar tipe unit...</Text.Body>
            ) : (
                <div className="overflow-x-auto rounded-2xl border border-[#E3DDD3] bg-white">
                    <table className="w-full text-left text-[13px]">
                        <thead className="border-b border-[#E3DDD3] bg-[#F2EFE9] font-mono-tech text-[10px] uppercase text-[#666159]">
                            <tr>
                                <th className="px-5 py-3">Unit</th>
                                <th className="px-4 py-3">Klaster & Tipe</th>
                                <th className="px-4 py-3">Harga</th>
                                <th className="px-4 py-3">Ruang 360°</th>
                                <th className="px-4 py-3">Status</th>
                                <th className="px-5 py-3 text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E3DDD3]">
                            {items.map((u) => {
                                const roomCount = u.tour_rooms?.length ?? 0;
                                const typeLabel =
                                    u.type_label || `Tipe ${u.land_area_sqm}/${u.building_area_sqm}`;
                                return (
                                    <tr key={u.id} className="hover:bg-[#FAF8F4]/75">
                                        <td className="px-5 py-3.5">
                                            <div className="flex items-center gap-3">
                                                <img
                                                    src={resolveAssetUrl(
                                                        u.cover_image,
                                                        '/assets/production/type-tanaka.jpg',
                                                    )}
                                                    alt={u.name}
                                                    className="h-9 w-12 shrink-0 rounded-lg object-cover bg-[#F2EFE9] border border-[#E3DDD3]"
                                                />
                                                <span className="font-semibold text-[#1C1B18]">{u.name}</span>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3.5 text-[#666159]">
                                            {u.cluster?.name ?? `Klaster #${u.cluster_id}`} · {typeLabel}
                                        </td>
                                        <td className="px-4 py-3.5 font-mono-tech font-semibold text-[#1C1B18] whitespace-nowrap">
                                            {formatRupiah(u.price)}
                                        </td>
                                        <td className="px-4 py-3.5 font-mono-tech text-xs text-[#524E46]">
                                            {roomCount} Ruang
                                        </td>
                                        <td className="px-4 py-3.5">
                                            <span
                                                className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                                    STATUS_STYLE[u.status] ?? 'bg-[#F2EFE9] text-[#666159]'
                                                }`}
                                            >
                                                {STATUS_LABEL[u.status] ?? u.status}
                                            </span>
                                        </td>
                                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                                            <div className="inline-flex items-center gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() => openEdit(u)}
                                                    className="px-3 py-1.5 text-xs font-medium bg-[#F2EFE9] hover:bg-[#EAE4D8] text-[#1C1B18] rounded-lg transition cursor-pointer"
                                                >
                                                    Edit
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDelete(u)}
                                                    aria-label={`Hapus ${u.name}`}
                                                    className="p-1.5 text-[#B42318] hover:bg-[#FCECEB] rounded-lg transition cursor-pointer inline-flex align-middle"
                                                >
                                                    <Trash2 className="h-4 w-4" strokeWidth={2} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}
