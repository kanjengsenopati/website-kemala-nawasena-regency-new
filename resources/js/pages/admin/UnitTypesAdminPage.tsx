import { useEffect, useState, type FormEvent } from 'react';
import {
    ArrowDown,
    ArrowUp,
    ChevronDown,
    ChevronUp,
    Compass,
    Eye,
    GripVertical,
    Image as ImageIcon,
    ListChecks,
    Plus,
    RotateCcw,
    SlidersHorizontal,
    Trash2,
    Upload,
    X,
} from 'lucide-react';
import { adminApi, ApiError, formatRupiah, resolveAssetUrl } from '../../lib/api';
import { useFeedback } from '../../context/FeedbackContext';
import type { Cluster, CompanyProfile, TourHotspotKind, UnitTourHotspot, UnitTourRoom, UnitType } from '../../types/domain';
import { Text } from '../../components/ui/Typography';
import { CurrencyInput } from '../../components/ui/CurrencyInput';
import { FloorplanPinPicker, PanoramaHotspotPicker } from '../../components/admin/TourVisualPicker';
import { VirtualTour360 } from '../../components/public/VirtualTour360';
import {
    isEquirectangularAllowed,
    percentToYawPitch,
    resolveEffectiveViewMode,
    resolveFlatHotspotPercent,
    yawPitchToPercent,
    type TourViewMode,
} from '../../lib/tourMedia';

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
    { label: 'Foto 360° Real 4K — Teras & Carport Depan (Lt. 1)', url: '/assets/panoramas/real/pano-real-teras.jpg' },
    { label: 'Foto 360° Real 4K — Depan Pintu Utama (Lt. 1)', url: '/assets/panoramas/real/pano-real-pintu.jpg' },
    { label: 'Foto 360° Real 4K — Ruang Tamu & Tangga (Lt. 1)', url: '/assets/panoramas/real/pano-real-tamu.jpg' },
    { label: 'Foto 360° Real 4K — Dapur & Ruang Makan (Lt. 1)', url: '/assets/panoramas/real/pano-real-dapur.jpg' },
    { label: 'Foto 360° Real 4K — Halaman Belakang & Taman (Lt. 1)', url: '/assets/panoramas/real/pano-real-belakang.jpg' },
    { label: 'Foto 360° Real 4K — Selasar Lantai 2 (Atas Tangga)', url: '/assets/panoramas/real/pano-real-selasar-l2.jpg' },
    { label: 'Foto 360° Real 4K — Kamar Tidur Utama (Lt. 2)', url: '/assets/panoramas/real/pano-real-kamar-utama.jpg' },
    { label: 'Foto 360° Real 4K — Balkon Lantai 2', url: '/assets/panoramas/real/pano-real-balkon.jpg' },
];

function makeId(prefix: string): string {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function createDefaultRooms(): UnitTourRoom[] {
    return [
        {
            id: 'room-teras',
            name: 'Teras & Carport Depan',
            description: 'Area fasad depan & carport — klik panah untuk maju ke depan pintu utama.',
            initial_yaw: 0,
            panorama_image: '/assets/panoramas/real/pano-real-teras.jpg',
            floor_level: 1,
            floor_label: 'Lantai 1',
            zone: 'outdoor',
            floorplan_x: 24,
            floorplan_y: 84,
            floorplan_image: '/assets/arch/floorplan-lantai-1.svg',
            hotspots: [
                {
                    id: 'hs-teras-pintu',
                    label: 'Maju ke Depan Pintu Utama',
                    target_room_id: 'room-pintu',
                    yaw: 8,
                    pitch: -12,
                    kind: 'walk',
                    target_yaw: 0,
                },
            ],
        },
        {
            id: 'room-pintu',
            name: 'Depan Pintu Utama',
            description: 'Beranda masuk dilengkapi Smart Door Lock — klik untuk masuk ke Ruang Tamu.',
            initial_yaw: 0,
            panorama_image: '/assets/panoramas/real/pano-real-pintu.jpg',
            floor_level: 1,
            floor_label: 'Lantai 1',
            zone: 'outdoor',
            floorplan_x: 42,
            floorplan_y: 76,
            floorplan_image: '/assets/arch/floorplan-lantai-1.svg',
            hotspots: [
                {
                    id: 'hs-pintu-tamu',
                    label: 'Masuk ke Ruang Tamu',
                    target_room_id: 'room-tamu',
                    yaw: 0,
                    pitch: -4,
                    kind: 'door',
                    target_yaw: 10,
                },
                {
                    id: 'hs-pintu-teras',
                    label: 'Kembali ke Teras & Carport',
                    target_room_id: 'room-teras',
                    yaw: 180,
                    pitch: -12,
                    kind: 'walk',
                    target_yaw: 180,
                },
            ],
        },
        {
            id: 'room-tamu',
            name: 'Ruang Tamu & Area Tangga',
            description: 'Ruang keluarga tropis dengan akses ke Dapur dan tangga menuju Lantai 2.',
            initial_yaw: 10,
            panorama_image: '/assets/panoramas/real/pano-real-tamu.jpg',
            floor_level: 1,
            floor_label: 'Lantai 1',
            zone: 'indoor',
            floorplan_x: 48,
            floorplan_y: 56,
            floorplan_image: '/assets/arch/floorplan-lantai-1.svg',
            hotspots: [
                {
                    id: 'hs-tamu-dapur',
                    label: 'Menuju Dapur & Ruang Makan',
                    target_room_id: 'room-dapur',
                    yaw: 42,
                    pitch: -8,
                    kind: 'walk',
                    target_yaw: 0,
                },
                {
                    id: 'hs-tamu-tangga',
                    label: 'Naik Tangga ke Lantai 2',
                    target_room_id: 'room-selasar-l2',
                    yaw: -55,
                    pitch: 6,
                    kind: 'stairs_up',
                    target_yaw: 0,
                },
                {
                    id: 'hs-tamu-pintu',
                    label: 'Keluar ke Depan Pintu',
                    target_room_id: 'room-pintu',
                    yaw: 172,
                    pitch: -6,
                    kind: 'door',
                    target_yaw: 180,
                },
            ],
        },
        {
            id: 'room-dapur',
            name: 'Dapur & Ruang Makan',
            description: 'Area makan keluarga dengan pintu akses menuju halaman belakang.',
            initial_yaw: 0,
            panorama_image: '/assets/panoramas/real/pano-real-dapur.jpg',
            floor_level: 1,
            floor_label: 'Lantai 1',
            zone: 'indoor',
            floorplan_x: 68,
            floorplan_y: 38,
            floorplan_image: '/assets/arch/floorplan-lantai-1.svg',
            hotspots: [
                {
                    id: 'hs-dapur-tamu',
                    label: 'Kembali ke Ruang Tamu',
                    target_room_id: 'room-tamu',
                    yaw: -125,
                    pitch: -8,
                    kind: 'walk',
                    target_yaw: -140,
                },
                {
                    id: 'hs-dapur-belakang',
                    label: 'Keluar ke Halaman Belakang',
                    target_room_id: 'room-belakang',
                    yaw: 26,
                    pitch: -4,
                    kind: 'door',
                    target_yaw: 0,
                },
            ],
        },
        {
            id: 'room-belakang',
            name: 'Halaman Belakang & Taman',
            description: 'Taman belakang privat untuk sirkulasi udara silang & santai keluarga.',
            initial_yaw: 0,
            panorama_image: '/assets/panoramas/real/pano-real-belakang.jpg',
            floor_level: 1,
            floor_label: 'Lantai 1',
            zone: 'outdoor',
            floorplan_x: 76,
            floorplan_y: 18,
            floorplan_image: '/assets/arch/floorplan-lantai-1.svg',
            hotspots: [
                {
                    id: 'hs-belakang-dapur',
                    label: 'Masuk ke Dapur & Ruang Makan',
                    target_room_id: 'room-dapur',
                    yaw: 165,
                    pitch: -6,
                    kind: 'door',
                    target_yaw: -140,
                },
            ],
        },
        {
            id: 'room-selasar-l2',
            name: 'Selasar Lantai 2 (Atas Tangga)',
            description: 'Area distribusi Lantai 2 menuju Kamar Tidur Utama, Balkon, & tangga turun.',
            initial_yaw: 0,
            panorama_image: '/assets/panoramas/real/pano-real-selasar-l2.jpg',
            floor_level: 2,
            floor_label: 'Lantai 2',
            zone: 'indoor',
            floorplan_x: 42,
            floorplan_y: 54,
            floorplan_image: '/assets/arch/floorplan-lantai-2.svg',
            hotspots: [
                {
                    id: 'hs-l2-turun',
                    label: 'Turun Tangga ke Lantai 1',
                    target_room_id: 'room-tamu',
                    yaw: -95,
                    pitch: -14,
                    kind: 'stairs_down',
                    target_yaw: 15,
                },
                {
                    id: 'hs-l2-kamar',
                    label: 'Masuk ke Kamar Tidur Utama',
                    target_room_id: 'room-kamar-utama',
                    yaw: 4,
                    pitch: -4,
                    kind: 'door',
                    target_yaw: 15,
                },
                {
                    id: 'hs-l2-balkon',
                    label: 'Keluar ke Balkon Lantai 2',
                    target_room_id: 'room-balkon',
                    yaw: 92,
                    pitch: -4,
                    kind: 'door',
                    target_yaw: 0,
                },
            ],
        },
        {
            id: 'room-kamar-utama',
            name: 'Kamar Tidur Utama (Lt. 2)',
            description: 'Master bedroom lantai 2 dengan pencahayaan alami & akses balkon.',
            initial_yaw: 15,
            panorama_image: '/assets/panoramas/real/pano-real-kamar-utama.jpg',
            floor_level: 2,
            floor_label: 'Lantai 2',
            zone: 'indoor',
            floorplan_x: 68,
            floorplan_y: 36,
            floorplan_image: '/assets/arch/floorplan-lantai-2.svg',
            hotspots: [
                {
                    id: 'hs-kamar-selasar',
                    label: 'Kembali ke Selasar Lantai 2',
                    target_room_id: 'room-selasar-l2',
                    yaw: -145,
                    pitch: -6,
                    kind: 'door',
                    target_yaw: -95,
                },
                {
                    id: 'hs-kamar-balkon',
                    label: 'Keluar ke Balkon Lantai 2',
                    target_room_id: 'room-balkon',
                    yaw: 38,
                    pitch: -4,
                    kind: 'door',
                    target_yaw: 0,
                },
            ],
        },
        {
            id: 'room-balkon',
            name: 'Balkon Lantai 2',
            description: 'Balkon luas lantai 2 menghadap kawasan Kemala Nawasena Salatiga.',
            initial_yaw: 0,
            panorama_image: '/assets/panoramas/real/pano-real-balkon.jpg',
            floor_level: 2,
            floor_label: 'Lantai 2',
            zone: 'outdoor',
            floorplan_x: 30,
            floorplan_y: 24,
            floorplan_image: '/assets/arch/floorplan-lantai-2.svg',
            hotspots: [
                {
                    id: 'hs-balkon-kamar',
                    label: 'Masuk ke Kamar Tidur Utama',
                    target_room_id: 'room-kamar-utama',
                    yaw: 155,
                    pitch: -6,
                    kind: 'door',
                    target_yaw: -120,
                },
                {
                    id: 'hs-balkon-selasar',
                    label: 'Ke Selasar Lantai 2',
                    target_room_id: 'room-selasar-l2',
                    yaw: -145,
                    pitch: -6,
                    kind: 'walk',
                    target_yaw: -95,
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
    const [previewRoomId, setPreviewRoomId] = useState<string | null>(null);
    const [activeHotspotId, setActiveHotspotId] = useState<string | null>(null);
    const [roomImageMeta, setRoomImageMeta] = useState<
        Record<string, { url: string; width: number; height: number; detectedMode: TourViewMode }>
    >({});
    const [editingId, setEditingId] = useState<number | null>(null);
    const [saving, setSaving] = useState(false);
    const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
    const [reordering, setReordering] = useState(false);
    const [draggingId, setDraggingId] = useState<number | null>(null);
    const [dragOverId, setDragOverId] = useState<number | null>(null);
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

    const commitReorder = async (nextItems: UnitType[], previousItems: UnitType[]) => {
        setItems(nextItems);
        setReordering(true);
        try {
            const res = await adminApi.reorderUnitTypes(nextItems.map((item) => item.id));
            setItems(res.data);
            void notify({
                variant: 'success',
                title: 'Urutan unit tersimpan',
                description: 'Urutan tabel & tampilan kartu di halaman publik Beranda otomatis disinkronkan.',
            });
        } catch (err) {
            setItems(previousItems);
            void notify({
                variant: 'error',
                title: 'Gagal menyimpan urutan unit',
                description: err instanceof ApiError ? err.message : 'Urutan dikembalikan ke posisi semula.',
            });
        } finally {
            setReordering(false);
        }
    };

    const moveUnitItem = (fromIndex: number, toIndex: number) => {
        if (
            reordering ||
            fromIndex < 0 ||
            toIndex < 0 ||
            fromIndex >= items.length ||
            toIndex >= items.length ||
            fromIndex === toIndex
        ) {
            return;
        }
        const previousItems = items;
        const nextItems = [...items];
        const [moved] = nextItems.splice(fromIndex, 1);
        nextItems.splice(toIndex, 0, moved);
        void commitReorder(nextItems, previousItems);
    };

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
        setRoomImageMeta({});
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
        setLastSavedAt(null);
        setShowForm(true);
    };

    const openEdit = (u: UnitType) => {
        setLastSavedAt(null);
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
        setRoomImageMeta({});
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

            const isEditing = editingId !== null;
            if (isEditing) {
                const res = await adminApi.updateUnitType(editingId, payload);
                setItems((prev) => prev.map((item) => (item.id === res.data.id ? res.data : item)));
            } else {
                const res = await adminApi.createUnitType(payload);
                setEditingId(res.data.id);
                setItems((prev) => [...prev, res.data]);
            }
            const savedTime = new Date().toLocaleTimeString('id-ID', {
                hour: '2-digit',
                minute: '2-digit',
                hour12: false,
            });
            setLastSavedAt(savedTime);
            void notify({
                variant: 'success',
                title: isEditing ? 'Data Unit Berhasil Diperbarui' : 'Unit Baru Ditambahkan',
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
            panorama_image: '/assets/panoramas/real/pano-real-tamu.jpg',
            floor_level: 1,
            floor_label: 'Lantai 1',
            zone: 'indoor',
            floorplan_x: 50,
            floorplan_y: 50,
            floorplan_image: '/assets/arch/floorplan-lantai-1.svg',
            hotspots: [],
        };
        setForm((p) => ({ ...p, tour_rooms: [...p.tour_rooms, newRoom] }));
        setOpenRoomId(newRoom.id);
        setActiveHotspotId(null);
    };

    const loadTwoFloorTemplate = () => {
        const template = createDefaultRooms();
        setForm((p) => ({ ...p, tour_rooms: template }));
        setOpenRoomId(template[0]?.id ?? null);
        setActiveHotspotId(template[0]?.hotspots?.[0]?.id ?? null);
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
        const newId = makeId('hs');
        setForm((p) => {
            const sibling = p.tour_rooms.find((r) => r.id !== roomId) ?? p.tour_rooms[0];
            const newHs: UnitTourHotspot = {
                id: newId,
                label: sibling ? `Menuju ${sibling.name}` : 'Menuju Ruangan Berikutnya',
                target_room_id: sibling?.id ?? roomId,
                yaw: 20,
                pitch: -6,
                kind: 'walk',
                target_yaw: null,
            };
            return {
                ...p,
                tour_rooms: p.tour_rooms.map((r) =>
                    r.id === roomId ? { ...r, hotspots: [...(r.hotspots ?? []), newHs] } : r,
                ),
            };
        });
        setActiveHotspotId(newId);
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
                            Tutup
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
                                                        onChange={(e) => {
                                                            const f = e.target.files?.[0];
                                                            e.currentTarget.value = '';
                                                            void uploadToField(
                                                                f,
                                                                (url) => setForm((p) => ({ ...p, cover_image: url })),
                                                                'Foto Utama Unit',
                                                            );
                                                        }}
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
                                                                    onChange={(e) => {
                                                                        const f = e.target.files?.[0];
                                                                        e.currentTarget.value = '';
                                                                        void uploadToField(
                                                                            f,
                                                                            (url) => updateGallerySlot(idx, url),
                                                                            `Foto Galeri #${idx + 1}`,
                                                                        );
                                                                    }}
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

                    {/* ==================== TAB 4: TUR VIRTUAL 360° (MULTI-LANTAI & VISUAL PICKER) ==================== */}
                    {editorTab === 'tour' && (
                        <div className="space-y-3.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <Compass className="h-4 w-4 text-[#9A6B3F]" />
                                    <div>
                                        <h3 className="text-sm font-semibold text-[#1C1B18]">
                                            Walkthrough Tur 360° Multi-Lantai ({form.tour_rooms.length} Titik)
                                        </h3>
                                        <p className="text-[11px] text-[#524E46]">
                                            Atur urutan dari Teras → Pintu → Ruang Tamu → Tangga Lt. 2 → Halaman Belakang. Mendukung foto kamera 360° (2:1), panorama wide melengkung (mis. 1520×336), maupun foto potret datar.
                                        </p>
                                    </div>
                                </div>
                                <div className="flex flex-wrap items-center gap-2 shrink-0">
                                    <button
                                        type="button"
                                        onClick={loadTwoFloorTemplate}
                                        className="px-3 py-1.5 text-xs font-semibold bg-[#FAF8F4] border border-[#9A6B3F]/45 text-[#9A6B3F] rounded-lg hover:bg-[#F2EFE9] whitespace-nowrap cursor-pointer"
                                    >
                                        Muat Template 2 Lantai (8 Titik)
                                    </button>
                                    <button
                                        type="button"
                                        onClick={addTourRoom}
                                        className="px-3 py-1.5 text-xs font-semibold bg-[#F2EFE9] border border-[#E3DDD3] rounded-lg hover:bg-[#EAE4D8] whitespace-nowrap cursor-pointer"
                                    >
                                        + Tambah Ruangan 360°
                                    </button>
                                </div>
                            </div>

                            {/* Panduan Alur Pengaturan Ruangan (4 Langkah Singkat) */}
                            <div className="rounded-xl border border-[#E3DDD3] bg-[#FAF8F4] p-3 text-[11px] leading-relaxed text-[#524E46]">
                                <p className="font-semibold text-[#1C1B18] mb-1">
                                    Panduan Alur Pengaturan Ruangan Tur Virtual:
                                </p>
                                <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 list-decimal pl-4">
                                    <li>
                                        <strong>Identitas &amp; Arah Awal:</strong> Isi nama ruangan, lantai, zona, dan arah hadap awal kamera (<code>Initial Yaw</code>).
                                    </li>
                                    <li>
                                        <strong>Unggah Foto &amp; Mode:</strong> Unggah foto (maks. 15 MB); rasio <code>2:1</code>, wide non-2:1, atau potret terdeteksi otomatis.
                                    </li>
                                    <li>
                                        <strong>Visual Picker &amp; Denah:</strong> Klik gambar untuk menaruh posisi panah (<code>Yaw</code>/<code>Pitch</code>) dan klik denah untuk pin lantai.
                                    </li>
                                    <li>
                                        <strong>Uji Putar &amp; Simpan:</strong> Haluskan koordinat panah jika perlu, klik <strong>Test Putar Langsung</strong>, lalu <strong>Simpan Unit</strong>.
                                    </li>
                                </ol>
                            </div>

                            {form.tour_rooms.length === 0 ? (
                                <div className="rounded-xl border border-dashed border-[#E3DDD3] bg-[#FAF8F4] p-6 text-center text-xs text-[#524E46]">
                                    Belum ada ruangan 360° khusus unit ini. Klik <strong>Muat Template 2 Lantai (8 Titik)</strong> atau <strong>+ Tambah Ruangan 360°</strong>.
                                </div>
                            ) : (
                                <div className="space-y-2.5">
                                    {form.tour_rooms.map((room, rIdx) => {
                                        const isOpen = openRoomId === room.id;
                                        const hsCount = room.hotspots?.length ?? 0;
                                        const floorLevel = room.floor_level ?? 1;
                                        const selectedHsId =
                                            (room.hotspots ?? []).some((h) => h.id === activeHotspotId)
                                                ? activeHotspotId
                                                : room.hotspots?.[0]?.id ?? null;
                                        const floorplanUrl =
                                            room.floorplan_image ||
                                            (floorLevel === 2
                                                ? '/assets/arch/floorplan-lantai-2.svg'
                                                : '/assets/arch/floorplan-lantai-1.svg');
                                        const resolvedRoomUrl = resolveAssetUrl(
                                            room.panorama_image,
                                            '/assets/panoramas/pano-living.svg',
                                        );
                                        const activeMeta =
                                            roomImageMeta[room.id]?.url === resolvedRoomUrl
                                                ? roomImageMeta[room.id]
                                                : undefined;
                                        const effectiveRoomMode = resolveEffectiveViewMode(
                                            resolvedRoomUrl,
                                            room.view_mode ?? null,
                                            activeMeta
                                                ? { width: activeMeta.width, height: activeMeta.height }
                                                : null,
                                        );
                                        const is360LockedByAspect = Boolean(
                                            activeMeta &&
                                                !isEquirectangularAllowed(resolvedRoomUrl, {
                                                    width: activeMeta.width,
                                                    height: activeMeta.height,
                                                }),
                                        );
                                        const isLegacyEquirectFallback = Boolean(
                                            is360LockedByAspect && room.view_mode === 'equirectangular',
                                        );
                                        const displayRoomMode: TourViewMode =
                                            is360LockedByAspect && effectiveRoomMode === 'equirectangular'
                                                ? activeMeta!.detectedMode
                                                : effectiveRoomMode;

                                        return (
                                            <div
                                                key={room.id}
                                                className="overflow-hidden rounded-xl border border-[#E3DDD3] bg-[#FAF8F4]"
                                            >
                                                {/* Collapsible Room Header */}
                                                <div
                                                    role="button"
                                                    tabIndex={0}
                                                    onClick={() => {
                                                        const nextOpen = isOpen ? null : room.id;
                                                        setOpenRoomId(nextOpen);
                                                        if (nextOpen) {
                                                            setActiveHotspotId(room.hotspots?.[0]?.id ?? null);
                                                        }
                                                    }}
                                                    onKeyDown={(e) => {
                                                        if (e.key === 'Enter' || e.key === ' ') {
                                                            e.preventDefault();
                                                            setOpenRoomId(isOpen ? null : room.id);
                                                        }
                                                    }}
                                                    className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-[#F2EFE9] transition cursor-pointer"
                                                >
                                                    <div className="flex items-center gap-2 min-w-0">
                                                        <span className="font-mono-tech text-xs font-semibold text-[#9A6B3F] shrink-0">
                                                            {String(rIdx + 1).padStart(2, '0')}.
                                                        </span>
                                                        <span className="rounded bg-[#1C1B18] px-1.5 py-0.5 font-mono-tech text-[10px] font-semibold text-[#FAF8F4] shrink-0">
                                                            Lt. {floorLevel}
                                                        </span>
                                                        <span className="text-xs font-semibold text-[#1C1B18] truncate">
                                                            {room.name || 'Ruangan Tanpa Nama'}
                                                        </span>
                                                        <span className="font-mono-tech text-[11px] text-[#524E46] shrink-0">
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
                                                            <ChevronUp className="h-4 w-4 text-[#524E46]" />
                                                        ) : (
                                                            <ChevronDown className="h-4 w-4 text-[#524E46]" />
                                                        )}
                                                    </div>
                                                </div>

                                                {/* Expanded Room Details */}
                                                {isOpen && (
                                                    <div className="border-t border-[#E3DDD3] bg-white p-4 space-y-4">
                                                        <div className="rounded-xl border border-[#E3DDD3] bg-[#FAF8F4] px-3 py-2 text-[11px] leading-relaxed text-[#524E46]">
                                                            <strong className="text-[#1C1B18]">Identitas Ruangan &amp; Arah Kamera Awal:</strong>{' '}
                                                            Lengkapi nama, posisi lantai, dan zona ruangan agar navigasi peta mini akurat.
                                                        </div>
                                                        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
                                                            <div className="md:col-span-5">
                                                                <label className="mb-1 block text-[11px] font-semibold text-[#1C1B18]">
                                                                    Nama Ruangan / Titik
                                                                </label>
                                                                <input
                                                                    type="text"
                                                                    value={room.name}
                                                                    onChange={(e) =>
                                                                        updateTourRoom(room.id, { name: e.target.value })
                                                                    }
                                                                    className="w-full rounded-lg border border-[#E3DDD3] bg-white px-3 py-1.5 text-xs text-[#1C1B18] focus:border-[#9A6B3F] focus:outline-none"
                                                                />
                                                                <p className="mt-1 text-[10px] text-[#666159]">
                                                                    Contoh: Teras &amp; Carport Depan, Ruang Tamu, atau Balkon Lantai 2.
                                                                </p>
                                                            </div>
                                                            <div className="md:col-span-2">
                                                                <label className="mb-1 block text-[11px] font-semibold text-[#1C1B18]">
                                                                    Lantai
                                                                </label>
                                                                <select
                                                                    value={floorLevel}
                                                                    onChange={(e) => {
                                                                        const lvl = Number(e.target.value);
                                                                        updateTourRoom(room.id, {
                                                                            floor_level: lvl,
                                                                            floor_label: `Lantai ${lvl}`,
                                                                            floorplan_image:
                                                                                lvl === 2
                                                                                    ? '/assets/arch/floorplan-lantai-2.svg'
                                                                                    : '/assets/arch/floorplan-lantai-1.svg',
                                                                        });
                                                                    }}
                                                                    className="w-full rounded-lg border border-[#E3DDD3] bg-white px-2.5 py-1.5 text-xs text-[#1C1B18] focus:border-[#9A6B3F] focus:outline-none"
                                                                >
                                                                    {[1, 2, 3, 4].map((lvl) => (
                                                                        <option key={lvl} value={lvl}>
                                                                            Lantai {lvl}
                                                                        </option>
                                                                    ))}
                                                                </select>
                                                                <p className="mt-1 text-[10px] text-[#666159]">
                                                                    Kelompok denah lantai.
                                                                </p>
                                                            </div>
                                                            <div className="md:col-span-2">
                                                                <label className="mb-1 block text-[11px] font-semibold text-[#1C1B18]">
                                                                    Zona
                                                                </label>
                                                                <select
                                                                    value={room.zone ?? 'indoor'}
                                                                    onChange={(e) =>
                                                                        updateTourRoom(room.id, {
                                                                            zone: e.target.value as 'outdoor' | 'indoor',
                                                                        })
                                                                    }
                                                                    className="w-full rounded-lg border border-[#E3DDD3] bg-white px-2.5 py-1.5 text-xs text-[#1C1B18] focus:border-[#9A6B3F] focus:outline-none"
                                                                >
                                                                    <option value="indoor">Interior</option>
                                                                    <option value="outdoor">Outdoor</option>
                                                                </select>
                                                                <p className="mt-1 text-[10px] text-[#666159]">
                                                                    Area dalam atau luar rumah.
                                                                </p>
                                                            </div>
                                                            <div className="md:col-span-3">
                                                                <label className="mb-1 block text-[11px] font-semibold text-[#1C1B18]">
                                                                    Arah Awal Kamera / Initial Yaw (°)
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
                                                                <p className="mt-1 text-[10px] text-[#666159]">
                                                                    Arah hadap kamera saat pengunjung pertama kali membuka ruangan ini; 0° = tengah foto.
                                                                </p>
                                                            </div>
                                                            <div className="md:col-span-12">
                                                                <label className="mb-1 block text-[11px] font-semibold text-[#1C1B18]">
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
                                                                <p className="mt-1 text-[10px] text-[#666159]">
                                                                    Keterangan singkat ruangan yang tampil di bilah informasi viewer publik.
                                                                </p>
                                                            </div>
                                                            <div className="md:col-span-12 space-y-2 pt-1">
                                                                <div className="flex flex-wrap items-center justify-between gap-2">
                                                                    <div>
                                                                        <span className="text-[11px] font-semibold text-[#1C1B18] block">
                                                                            Mode Tampilan di Website Publik
                                                                        </span>
                                                                        <span className="text-[10px] text-[#524E46]">
                                                                            Pilih <strong>Otomatis (Disarankan)</strong> agar sistem memilih mode terbaik sesuai rasio foto: <strong>Panorama Interaktif 3D</strong> untuk foto wide/melengkung (mis. 1520×336 atau 16:9), <strong>Putar 360° Penuh</strong> khusus foto 2:1, dan <strong>Foto Statis 1 Arah</strong> untuk foto potret.
                                                                        </span>
                                                                    </div>
                                                                    <div className="flex items-center gap-2 shrink-0">
                                                                        <button
                                                                            type="button"
                                                                            onClick={() =>
                                                                                updateTourRoom(room.id, {
                                                                                    view_mode: null,
                                                                                })
                                                                            }
                                                                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition cursor-pointer border ${
                                                                                !room.view_mode
                                                                                    ? 'border-[#9A6B3F] bg-[#9A6B3F] text-white'
                                                                                    : 'border-[#E3DDD3] bg-white text-[#524E46] hover:border-[#9A6B3F]'
                                                                            }`}
                                                                        >
                                                                            Otomatis (Disarankan)
                                                                        </button>
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => setPreviewRoomId(room.id)}
                                                                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1C1B18] hover:bg-[#9A6B3F] px-3 py-1 text-[11px] font-semibold text-[#FAF8F4] transition cursor-pointer"
                                                                        >
                                                                            <Eye className="h-3.5 w-3.5" />
                                                                            Test Putar Langsung
                                                                        </button>
                                                                    </div>
                                                                </div>

                                                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                                                    {[
                                                                        {
                                                                            value: 'curved' as const,
                                                                            title: 'Panorama Interaktif 3D',
                                                                            badge: 'Cocok Foto Wide',
                                                                            desc: 'Untuk foto wide / panoramic non-2:1 (mis. 1520×336 atau 16:9). Melengkung proporsional, bisa digeser kiri–kanan tanpa garis belahan.',
                                                                        },
                                                                        {
                                                                            value: 'equirectangular' as const,
                                                                            title: 'Putar 360° Penuh',
                                                                            badge: 'Foto 360° (2:1)',
                                                                            desc: 'Khusus foto kamera 360° penuh (rasio 2:1) agar bisa berputar 360° ke segala arah.',
                                                                        },
                                                                        {
                                                                            value: 'flat' as const,
                                                                            title: 'Foto Statis 1 Arah',
                                                                            badge: 'Datar Utuh',
                                                                            desc: 'Tampil proporsional utuh tanpa rotasi (cocok untuk foto potret atau detail statis).',
                                                                        },
                                                                    ].map((opt) => {
                                                                        const isActive = displayRoomMode === opt.value;
                                                                        const isAutoRecommended =
                                                                            activeMeta?.detectedMode === opt.value;
                                                                        const isLocked =
                                                                            opt.value === 'equirectangular' &&
                                                                            is360LockedByAspect;
                                                                        return (
                                                                            <button
                                                                                key={opt.value}
                                                                                type="button"
                                                                                disabled={isLocked}
                                                                                aria-disabled={isLocked}
                                                                                aria-pressed={isActive}
                                                                                data-view-mode-option={opt.value}
                                                                                onClick={() => {
                                                                                    if (isLocked) return;
                                                                                    updateTourRoom(room.id, {
                                                                                        view_mode: opt.value,
                                                                                    });
                                                                                }}
                                                                                className={`text-left rounded-xl border p-2.5 transition space-y-1 ${
                                                                                    isLocked
                                                                                        ? 'border-[#E3DDD3] bg-[#F5F2EC] opacity-60 cursor-not-allowed'
                                                                                        : isActive
                                                                                          ? 'border-[#9A6B3F] bg-[#9A6B3F]/8 ring-1 ring-[#9A6B3F]/40 cursor-pointer'
                                                                                          : 'border-[#E3DDD3] bg-white hover:border-[#9A6B3F]/60 cursor-pointer'
                                                                                }`}
                                                                            >
                                                                                <div className="flex items-center justify-between gap-1.5">
                                                                                    <span className="text-xs font-bold text-[#1C1B18]">
                                                                                        {opt.title}
                                                                                    </span>
                                                                                    <span
                                                                                        className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                                                                                            isLocked
                                                                                                ? 'bg-[#B4690E]/15 text-[#8A4F08]'
                                                                                                : isAutoRecommended
                                                                                                  ? 'bg-[#2E6F40]/15 text-[#2E6F40]'
                                                                                                  : 'bg-[#EFEAE0] text-[#524E46]'
                                                                                        }`}
                                                                                    >
                                                                                        {isLocked
                                                                                            ? 'Terkunci (Butuh 2:1)'
                                                                                            : isAutoRecommended
                                                                                              ? 'Rekomendasi'
                                                                                              : opt.badge}
                                                                                    </span>
                                                                                </div>
                                                                                <p className="text-[11px] leading-snug text-[#524E46]">
                                                                                    {opt.desc}
                                                                                </p>
                                                                            </button>
                                                                        );
                                                                    })}
                                                                </div>

                                                                {is360LockedByAspect && activeMeta && (
                                                                    <div
                                                                        data-testid="room-360-lock-notice"
                                                                        className="rounded-xl border border-[#B4690E]/30 bg-[#B4690E]/8 px-3 py-2 text-[11px] leading-relaxed text-[#6E3F07]"
                                                                    >
                                                                        {isLegacyEquirectFallback ? (
                                                                            <span>
                                                                                <strong>Pengamanan Otomatis Aktif:</strong> Pengaturan lama ruangan ini sempat memakai <em>Putar 360° Penuh</em>, padahal foto terukur beresolusi{' '}
                                                                                <code>
                                                                                    {activeMeta.width}×{activeMeta.height}
                                                                                </code>{' '}
                                                                                (rasio{' '}
                                                                                <code>
                                                                                    {(activeMeta.width / activeMeta.height).toFixed(2)}:1
                                                                                </code>
                                                                                , bukan 2:1). Sistem otomatis mengarahkannya menjadi{' '}
                                                                                <strong>
                                                                                    {activeMeta.detectedMode === 'curved'
                                                                                        ? 'Panorama Interaktif 3D (Melengkung)'
                                                                                        : 'Foto Statis 1 Arah'}
                                                                                </strong>{' '}
                                                                                di website publik agar tidak muncul garis potongan vertikal (seam).
                                                                            </span>
                                                                        ) : (
                                                                            <span>
                                                                                <strong>Mode Putar 360° Penuh Dikunci:</strong> Foto ruangan ini beresolusi{' '}
                                                                                <code>
                                                                                    {activeMeta.width}×{activeMeta.height}
                                                                                </code>{' '}
                                                                                (bukan rasio 2:1). Foto non-2:1 otomatis dikunci ke{' '}
                                                                                <strong>Panorama Interaktif 3D</strong> atau{' '}
                                                                                <strong>Foto Statis 1 Arah</strong> agar ujung kiri dan kanan foto tidak menyambung paksa menjadi garis potongan vertikal (seam).
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </div>

                                                        {/* Unggah Foto Ruangan / Tekstur Panorama (Support 360° 2:1, Wide Non-2:1, & Foto Datar) */}
                                                        <div className="space-y-1.5">
                                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                                <span className="text-[11px] font-semibold text-[#1C1B18]">
                                                                    Foto / Tekstur Ruangan — {room.name}
                                                                </span>
                                                                <span className="text-[10px] text-[#524E46]">
                                                                    Maks. 15 MB · Mendukung 360° (2:1), Wide Non-2:1 (mis. 1520×336 / 16:9), &amp; Potret
                                                                </span>
                                                            </div>
                                                            <p className="text-[11px] leading-relaxed text-[#524E46]">
                                                                Unggah foto baru atau pilih preset di bawah. Saat foto diganti, <strong>Mode Tampilan</strong> otomatis direset ke <strong>Otomatis (Disarankan)</strong> agar langsung menyesuaikan rasio foto terbaru.
                                                            </p>
                                                            <div className="rounded-xl border border-[#E3DDD3] bg-[#FAF8F4] p-3 flex flex-col gap-2.5">
                                                                <div className="flex-1 space-y-2 min-w-0">
                                                                    <div className="flex flex-wrap items-center gap-2">
                                                                        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#9A6B3F] hover:bg-[#7D5530] px-2.5 py-1.5 text-[11px] font-semibold text-white transition">
                                                                            <Upload className="h-3.5 w-3.5" /> Unggah Foto Ruangan (Maks 15 MB)
                                                                            <input
                                                                                type="file"
                                                                                accept="image/*"
                                                                                className="hidden"
                                                                                onChange={(e) => {
                                                                                    const f = e.target.files?.[0];
                                                                                    e.currentTarget.value = '';
                                                                                    void uploadToField(
                                                                                        f,
                                                                                        (url) =>
                                                                                            updateTourRoom(room.id, {
                                                                                                panorama_image: url,
                                                                                                view_mode: null,
                                                                                            }),
                                                                                        `Foto ${room.name}`,
                                                                                    );
                                                                                }}
                                                                            />
                                                                        </label>
                                                                        <span className="text-[11px] text-[#524E46]">
                                                                            JPG / WebP / PNG / SVG · Deteksi otomatis 360° (2:1), Wide Melengkung, atau Potret Datar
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
                                                                                        view_mode: null,
                                                                                    });
                                                                                }
                                                                            }}
                                                                            className="rounded-lg border border-[#E3DDD3] bg-white px-2.5 py-1.5 text-xs text-[#1C1B18] focus:border-[#9A6B3F] focus:outline-none"
                                                                        >
                                                                            <option value="">Foto / Panorama Kustom / Diunggah</option>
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
                                                                                    ...(room.view_mode === 'equirectangular'
                                                                                        ? { view_mode: null }
                                                                                        : {}),
                                                                                })
                                                                            }
                                                                            placeholder="Atau tempel URL foto/panorama..."
                                                                            className="rounded-lg border border-[#E3DDD3] bg-white px-2.5 py-1.5 font-mono-tech text-xs text-[#1C1B18] focus:border-[#9A6B3F] focus:outline-none"
                                                                        />
                                                                    </div>
                                                                </div>
                                                                {activeMeta && (
                                                                    <div
                                                                        data-testid="room-media-meta-badge"
                                                                        className={`inline-flex flex-wrap items-center gap-1.5 self-start rounded-lg border px-2.5 py-1 text-[11px] font-medium ${
                                                                            displayRoomMode === 'flat'
                                                                                ? 'border-[#9A6B3F]/30 bg-[#9A6B3F]/10 text-[#6F4B2A]'
                                                                                : 'border-[#2E6F40]/30 bg-[#2E6F40]/10 text-[#2E6F40]'
                                                                        }`}
                                                                    >
                                                                        <span>
                                                                            {activeMeta.detectedMode === 'equirectangular'
                                                                                ? `Terdeteksi Foto 360° Penuh (${activeMeta.width}×${activeMeta.height} · ${(activeMeta.width / activeMeta.height).toFixed(2)}:1) → Rekomendasi: Putar 360° Penuh`
                                                                                : activeMeta.detectedMode === 'curved'
                                                                                  ? `Terdeteksi Foto Wide (${activeMeta.width}×${activeMeta.height} · ${(activeMeta.width / activeMeta.height).toFixed(2)}:1) → Rekomendasi: Panorama Interaktif 3D`
                                                                                  : `Terdeteksi Foto Potret/Statis (${activeMeta.width}×${activeMeta.height} · ${(activeMeta.width / activeMeta.height).toFixed(2)}:1) → Rekomendasi: Foto Statis 1 Arah`}
                                                                        </span>
                                                                        {room.view_mode &&
                                                                            room.view_mode !== activeMeta.detectedMode && (
                                                                                <span className="font-mono-tech text-[10px] opacity-85">
                                                                                    {isLegacyEquirectFallback
                                                                                        ? '· Mode Lama 360° Diamankan Otomatis ke Publik'
                                                                                        : `· Dipilih Manual: ${
                                                                                              room.view_mode === 'flat'
                                                                                                  ? 'Foto Statis'
                                                                                                  : room.view_mode === 'curved'
                                                                                                    ? 'Panorama Interaktif 3D'
                                                                                                    : 'Putar 360° Penuh'
                                                                                          }`}
                                                                                </span>
                                                                            )}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </div>

                                                        {/* Visual Pickers: 360 / Curved / Flat Hotspot Picker + Denah Pin Picker */}
                                                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                                                            <div className="lg:col-span-8">
                                                                <PanoramaHotspotPicker
                                                                    panoramaUrl={room.panorama_image}
                                                                    viewMode={
                                                                        isLegacyEquirectFallback
                                                                            ? activeMeta?.detectedMode ?? null
                                                                            : room.view_mode ?? null
                                                                    }
                                                                    hotspots={room.hotspots ?? []}
                                                                    activeHotspotId={selectedHsId}
                                                                    onSelectHotspot={(id) => setActiveHotspotId(id)}
                                                                    onPickCoords={(yaw, pitch, x, y) => {
                                                                        if (!selectedHsId) return;
                                                                        updateHotspot(room.id, selectedHsId, {
                                                                            yaw,
                                                                            pitch,
                                                                            x: x ?? null,
                                                                            y: y ?? null,
                                                                        });
                                                                    }}
                                                                    onImageMetaDetected={(meta) => {
                                                                        setRoomImageMeta((prev) => ({
                                                                            ...prev,
                                                                            [room.id]: {
                                                                                url: resolvedRoomUrl,
                                                                                width: meta.width,
                                                                                height: meta.height,
                                                                                detectedMode: meta.detectedMode,
                                                                            },
                                                                        }));
                                                                    }}
                                                                />
                                                            </div>
                                                            <div className="lg:col-span-4">
                                                                <FloorplanPinPicker
                                                                    floorplanUrl={floorplanUrl}
                                                                    x={room.floorplan_x ?? 50}
                                                                    y={room.floorplan_y ?? 50}
                                                                    roomName={room.name}
                                                                    onPick={(x, y) =>
                                                                        updateTourRoom(room.id, {
                                                                            floorplan_x: x,
                                                                            floorplan_y: y,
                                                                        })
                                                                    }
                                                                />
                                                            </div>
                                                        </div>

                                                        {/* Titik Navigasi Antar-Ruang (Multi-Hotspots) */}
                                                        <div className="border-t border-[#E3DDD3] pt-3 space-y-2.5">
                                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                                <span className="text-[11px] font-semibold text-[#1C1B18]">
                                                                    Titik Navigasi / Panah Arah ({hsCount}) — klik baris untuk mengaktifkan Visual Picker
                                                                </span>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => addHotspot(room.id)}
                                                                    className="px-2.5 py-1 text-[11px] font-semibold bg-[#FAF8F4] border border-[#E3DDD3] rounded-md hover:bg-[#F2EFE9] cursor-pointer"
                                                                >
                                                                    + Tambah Panah / Tangga
                                                                </button>
                                                            </div>

                                                            {/* Kotak Panduan Narasi Koordinat (Yaw & Pitch) */}
                                                            <div
                                                                data-testid="hotspot-coordinate-guide"
                                                                className="rounded-xl border border-[#E3DDD3] bg-[#FAF8F4] p-3 text-[11px] leading-relaxed text-[#524E46] space-y-1"
                                                            >
                                                                <p className="font-semibold text-[#1C1B18]">
                                                                    Panduan Kolom Titik Navigasi (Yaw &amp; Pitch):
                                                                </p>
                                                                <ul className="list-disc pl-4 space-y-0.5">
                                                                    <li>
                                                                        <strong>Arah Horizontal / Yaw (-180° s/d +180°):</strong> Mengatur posisi kiri–kanan tombol panah (<code>0°</code> = tepat di tengah foto, nilai negatif = ke arah kiri, nilai positif = ke arah kanan; mis. <code>8°</code> = sedikit ke kanan dari tengah).
                                                                    </li>
                                                                    <li>
                                                                        <strong>Sudut Vertikal / Pitch (-90° s/d +90°):</strong> Mengatur ketinggian atas–bawah tombol panah (<code>0°</code> = sejajar garis pandang tengah, nilai negatif = turun ke arah lantai/jalan, nilai positif = naik ke arah atap/tangga; mis. <code>-12°</code> = sedikit turun ke permukaan lantai/jalan).
                                                                    </li>
                                                                    <li>
                                                                        <strong>Pengisian Otomatis:</strong> Klik baris panah di bawah lalu klik langsung pada <strong>Visual Hotspot Picker</strong> di atas untuk mengisi nilai <code>Yaw</code>, <code>Pitch</code>, <code>X%</code>, dan <code>Y%</code> secara otomatis, atau ketik angka secara presisi di kolom masing-masing.
                                                                    </li>
                                                                </ul>
                                                            </div>

                                                            {(room.hotspots ?? []).map((hs) => {
                                                                const isSelected = hs.id === selectedHsId;
                                                                const flatPos = resolveFlatHotspotPercent(hs);
                                                                return (
                                                                    <div
                                                                        key={hs.id}
                                                                        onClick={() => setActiveHotspotId(hs.id)}
                                                                        className={`grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end rounded-lg border p-2.5 transition cursor-pointer ${
                                                                            isSelected
                                                                                ? 'border-[#9A6B3F] bg-[#FAF8F4] ring-2 ring-[#9A6B3F]/20'
                                                                                : 'border-[#E3DDD3] bg-[#FAF8F4]/60'
                                                                        }`}
                                                                    >
                                                                        <div className="md:col-span-3">
                                                                            <span className="mb-1 block text-[10px] font-semibold text-[#524E46]">
                                                                                Label Tombol Panah
                                                                            </span>
                                                                            <input
                                                                                type="text"
                                                                                aria-label="Label Tombol Panah"
                                                                                placeholder="Label arah (mis. Naik Tangga ke Lt. 2)"
                                                                                value={hs.label}
                                                                                onChange={(e) =>
                                                                                    updateHotspot(room.id, hs.id, {
                                                                                        label: e.target.value,
                                                                                    })
                                                                                }
                                                                                className="w-full rounded-md border border-[#E3DDD3] bg-white px-2.5 py-1 text-xs text-[#1C1B18] focus:border-[#9A6B3F] focus:outline-none"
                                                                            />
                                                                        </div>
                                                                        <div className="md:col-span-2">
                                                                            <span className="mb-1 block text-[10px] font-semibold text-[#524E46]">
                                                                                Jenis Aksi / Ikon
                                                                            </span>
                                                                            <select
                                                                                aria-label="Jenis hotspot"
                                                                                value={hs.kind ?? 'walk'}
                                                                                onChange={(e) =>
                                                                                    updateHotspot(room.id, hs.id, {
                                                                                        kind: e.target.value as TourHotspotKind,
                                                                                    })
                                                                                }
                                                                                className="w-full rounded-md border border-[#E3DDD3] bg-white px-2 py-1 text-xs text-[#1C1B18] focus:border-[#9A6B3F] focus:outline-none"
                                                                            >
                                                                                <option value="walk">Panah Jalan</option>
                                                                                <option value="door">Pintu Masuk/Keluar</option>
                                                                                <option value="stairs_up">Naik Tangga</option>
                                                                                <option value="stairs_down">Turun Tangga</option>
                                                                                <option value="info">Info</option>
                                                                            </select>
                                                                        </div>
                                                                        <div className="md:col-span-2">
                                                                            <span className="mb-1 block text-[10px] font-semibold text-[#524E46]">
                                                                                Ruangan Tujuan
                                                                            </span>
                                                                            <select
                                                                                aria-label="Ruangan tujuan hotspot"
                                                                                value={hs.target_room_id}
                                                                                onChange={(e) =>
                                                                                    updateHotspot(room.id, hs.id, {
                                                                                        target_room_id: e.target.value,
                                                                                    })
                                                                                }
                                                                                className="w-full rounded-md border border-[#E3DDD3] bg-white px-2 py-1 text-xs text-[#1C1B18] focus:border-[#9A6B3F] focus:outline-none"
                                                                            >
                                                                                {form.tour_rooms.map((optRoom) => (
                                                                                    <option key={optRoom.id} value={optRoom.id}>
                                                                                        → Lt.{optRoom.floor_level ?? 1} · {optRoom.name}
                                                                                    </option>
                                                                                ))}
                                                                            </select>
                                                                        </div>
                                                                        {displayRoomMode === 'flat' ? (
                                                                            <div className="md:col-span-4 grid grid-cols-2 gap-1.5">
                                                                                <div>
                                                                                    <span className="mb-0.5 block text-[10px] font-semibold text-[#524E46]">
                                                                                        Posisi X (%)
                                                                                    </span>
                                                                                    <input
                                                                                        type="number"
                                                                                        min={0}
                                                                                        max={100}
                                                                                        step={0.1}
                                                                                        aria-label="X (%)"
                                                                                        title="Posisi X (%)"
                                                                                        value={Number(flatPos.x.toFixed(1))}
                                                                                        onChange={(e) => {
                                                                                            const raw = Number(e.target.value);
                                                                                            const nextX = Number.isFinite(raw)
                                                                                                ? Math.max(0, Math.min(100, raw))
                                                                                                : 0;
                                                                                            const nextY = flatPos.y;
                                                                                            const { yaw, pitch } = percentToYawPitch(
                                                                                                nextX,
                                                                                                nextY,
                                                                                            );
                                                                                            updateHotspot(room.id, hs.id, {
                                                                                                x: nextX,
                                                                                                y: nextY,
                                                                                                yaw,
                                                                                                pitch,
                                                                                            });
                                                                                        }}
                                                                                        className="w-full rounded-md border border-[#E3DDD3] bg-white px-2 py-1 font-mono-tech text-xs text-[#1C1B18] focus:border-[#9A6B3F] focus:outline-none"
                                                                                    />
                                                                                </div>
                                                                                <div>
                                                                                    <span className="mb-0.5 block text-[10px] font-semibold text-[#524E46]">
                                                                                        Posisi Y (%)
                                                                                    </span>
                                                                                    <input
                                                                                        type="number"
                                                                                        min={0}
                                                                                        max={100}
                                                                                        step={0.1}
                                                                                        aria-label="Y (%)"
                                                                                        title="Posisi Y (%)"
                                                                                        value={Number(flatPos.y.toFixed(1))}
                                                                                        onChange={(e) => {
                                                                                            const raw = Number(e.target.value);
                                                                                            const nextY = Number.isFinite(raw)
                                                                                                ? Math.max(0, Math.min(100, raw))
                                                                                                : 0;
                                                                                            const nextX = flatPos.x;
                                                                                            const { yaw, pitch } = percentToYawPitch(
                                                                                                nextX,
                                                                                                nextY,
                                                                                            );
                                                                                            updateHotspot(room.id, hs.id, {
                                                                                                x: nextX,
                                                                                                y: nextY,
                                                                                                yaw,
                                                                                                pitch,
                                                                                            });
                                                                                        }}
                                                                                        className="w-full rounded-md border border-[#E3DDD3] bg-white px-2 py-1 font-mono-tech text-xs text-[#1C1B18] focus:border-[#9A6B3F] focus:outline-none"
                                                                                    />
                                                                                </div>
                                                                                <div>
                                                                                    <span className="mb-0.5 block text-[10px] font-semibold text-[#524E46]">
                                                                                        Arah Horizontal / Yaw (°)
                                                                                    </span>
                                                                                    <input
                                                                                        type="number"
                                                                                        min={-180}
                                                                                        max={180}
                                                                                        step={0.1}
                                                                                        aria-label="Yaw (°)"
                                                                                        title="Arah Horizontal / Yaw (°)"
                                                                                        value={hs.yaw}
                                                                                        onChange={(e) => {
                                                                                            const nextYaw = Number(e.target.value);
                                                                                            const safeYaw = Number.isFinite(nextYaw)
                                                                                                ? nextYaw
                                                                                                : 0;
                                                                                            const base = resolveFlatHotspotPercent(hs);
                                                                                            const { x } = yawPitchToPercent(
                                                                                                safeYaw,
                                                                                                hs.pitch,
                                                                                            );
                                                                                            updateHotspot(room.id, hs.id, {
                                                                                                yaw: safeYaw,
                                                                                                x,
                                                                                                y: base.y,
                                                                                            });
                                                                                        }}
                                                                                        className="w-full rounded-md border border-[#E3DDD3] bg-white px-2 py-1 font-mono-tech text-xs text-[#1C1B18] focus:border-[#9A6B3F] focus:outline-none"
                                                                                    />
                                                                                </div>
                                                                                <div>
                                                                                    <span className="mb-0.5 block text-[10px] font-semibold text-[#524E46]">
                                                                                        Sudut Vertikal / Pitch (°)
                                                                                    </span>
                                                                                    <input
                                                                                        type="number"
                                                                                        min={-90}
                                                                                        max={90}
                                                                                        step={0.1}
                                                                                        aria-label="Pitch (°)"
                                                                                        title="Sudut Vertikal / Pitch (°)"
                                                                                        value={hs.pitch}
                                                                                        onChange={(e) => {
                                                                                            const nextPitch = Number(e.target.value);
                                                                                            const safePitch = Number.isFinite(nextPitch)
                                                                                                ? nextPitch
                                                                                                : 0;
                                                                                            const base = resolveFlatHotspotPercent(hs);
                                                                                            const { y } = yawPitchToPercent(
                                                                                                hs.yaw,
                                                                                                safePitch,
                                                                                            );
                                                                                            updateHotspot(room.id, hs.id, {
                                                                                                pitch: safePitch,
                                                                                                x: base.x,
                                                                                                y,
                                                                                            });
                                                                                        }}
                                                                                        className="w-full rounded-md border border-[#E3DDD3] bg-white px-2 py-1 font-mono-tech text-xs text-[#1C1B18] focus:border-[#9A6B3F] focus:outline-none"
                                                                                    />
                                                                                </div>
                                                                            </div>
                                                                        ) : (
                                                                            <>
                                                                                <div className="md:col-span-2">
                                                                                    <span className="mb-1 block text-[10px] font-semibold text-[#524E46]">
                                                                                        Arah Horizontal / Yaw (°)
                                                                                    </span>
                                                                                    <input
                                                                                        type="number"
                                                                                        min={-180}
                                                                                        max={180}
                                                                                        step={0.1}
                                                                                        aria-label="Yaw (°)"
                                                                                        title="Arah Horizontal / Yaw (°)"
                                                                                        placeholder="Yaw (°)"
                                                                                        value={hs.yaw}
                                                                                        onChange={(e) => {
                                                                                            const nextYaw = Number(e.target.value);
                                                                                            const safeYaw = Number.isFinite(nextYaw)
                                                                                                ? nextYaw
                                                                                                : 0;
                                                                                            const base = resolveFlatHotspotPercent(hs);
                                                                                            const { x } = yawPitchToPercent(
                                                                                                safeYaw,
                                                                                                hs.pitch,
                                                                                            );
                                                                                            updateHotspot(room.id, hs.id, {
                                                                                                yaw: safeYaw,
                                                                                                x,
                                                                                                y: base.y,
                                                                                            });
                                                                                        }}
                                                                                        className="w-full rounded-md border border-[#E3DDD3] bg-white px-2 py-1 font-mono-tech text-xs text-[#1C1B18] focus:border-[#9A6B3F] focus:outline-none"
                                                                                    />
                                                                                </div>
                                                                                <div className="md:col-span-2">
                                                                                    <span className="mb-1 block text-[10px] font-semibold text-[#524E46]">
                                                                                        Sudut Vertikal / Pitch (°)
                                                                                    </span>
                                                                                    <input
                                                                                        type="number"
                                                                                        min={-90}
                                                                                        max={90}
                                                                                        step={0.1}
                                                                                        aria-label="Pitch (°)"
                                                                                        title="Sudut Vertikal / Pitch (°)"
                                                                                        placeholder="Pitch (°)"
                                                                                        value={hs.pitch}
                                                                                        onChange={(e) => {
                                                                                            const nextPitch = Number(e.target.value);
                                                                                            const safePitch = Number.isFinite(nextPitch)
                                                                                                ? nextPitch
                                                                                                : 0;
                                                                                            const base = resolveFlatHotspotPercent(hs);
                                                                                            const { y } = yawPitchToPercent(
                                                                                                hs.yaw,
                                                                                                safePitch,
                                                                                            );
                                                                                            updateHotspot(room.id, hs.id, {
                                                                                                pitch: safePitch,
                                                                                                x: base.x,
                                                                                                y,
                                                                                            });
                                                                                        }}
                                                                                        className="w-full rounded-md border border-[#E3DDD3] bg-white px-2 py-1 font-mono-tech text-xs text-[#1C1B18] focus:border-[#9A6B3F] focus:outline-none"
                                                                                    />
                                                                                </div>
                                                                            </>
                                                                        )}
                                                                        <div className="md:col-span-1 flex md:flex-col items-center md:items-end justify-between">
                                                                            <span className="mb-1 block text-[10px] font-semibold text-[#524E46]">
                                                                                Aksi
                                                                            </span>
                                                                            <button
                                                                                type="button"
                                                                                onClick={(e) => {
                                                                                    e.stopPropagation();
                                                                                    removeHotspot(room.id, hs.id);
                                                                                }}
                                                                                aria-label="Hapus hotspot"
                                                                                className="p-1 text-[#B42318] hover:bg-[#FCECEB] rounded cursor-pointer"
                                                                            >
                                                                                <Trash2 className="h-3.5 w-3.5" />
                                                                            </button>
                                                                        </div>
                                                                    </div>
                                                                );
                                                            })}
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
                        <div className="flex flex-wrap items-center gap-2">
                            <p className="font-mono-tech text-[11px] text-[#666159]">
                                Ringkasan: {form.gallery_images.length} Foto Galeri · {form.finishing_materials.length} Keunggulan · {form.tour_rooms.length} Ruang 360° · Payload ~{estimatedPayloadKb} KB
                            </p>
                            {lastSavedAt && (
                                <span className="inline-flex items-center rounded-full bg-[#2E6F40]/12 px-2.5 py-0.5 text-[11px] font-semibold text-[#2E6F40]">
                                    ✓ Terakhir disimpan {lastSavedAt}
                                </span>
                            )}
                        </div>
                        <div className="flex justify-end gap-3">
                            <button
                                type="button"
                                onClick={() => setShowForm(false)}
                                className="px-4 py-2 text-xs font-semibold bg-[#F2EFE9] hover:bg-[#EAE4D8] text-[#1C1B18] rounded-lg whitespace-nowrap shrink-0 transition cursor-pointer"
                            >
                                Tutup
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

            {/* 7-COLUMN WARM EDITORIAL UNIT TABLE WITH DRAG & DROP AUTO-SAVE */}
            {loading ? (
                <Text.Body>Memuat daftar tipe unit...</Text.Body>
            ) : (
                <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[12px] text-[#524E46]">
                        <span className="inline-flex items-center gap-1.5">
                            <GripVertical className="h-3.5 w-3.5 text-[#9A6B3F]" />
                            Seret baris (atau klik panah naik/turun) untuk mengubah urutan — otomatis tersimpan &amp; sinkron ke Beranda publik.
                        </span>
                        {reordering && (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#9A6B3F]/12 px-2.5 py-0.5 text-[11px] font-semibold text-[#9A6B3F]">
                                Menyimpan urutan...
                            </span>
                        )}
                    </div>
                    <div className="overflow-x-auto rounded-2xl border border-[#E3DDD3] bg-white">
                        <table className="w-full text-left text-[13px]">
                            <thead className="border-b border-[#E3DDD3] bg-[#F2EFE9] font-mono-tech text-[10px] uppercase text-[#666159]">
                                <tr>
                                    <th className="w-24 px-3 py-3 text-center">Urutan</th>
                                    <th className="px-4 py-3">Unit</th>
                                    <th className="px-4 py-3">Klaster &amp; Tipe</th>
                                    <th className="px-4 py-3">Harga</th>
                                    <th className="px-4 py-3">Ruang 360°</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-5 py-3 text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#E3DDD3]">
                                {items.map((u, idx) => {
                                    const roomCount = u.tour_rooms?.length ?? 0;
                                    const typeLabel =
                                        u.type_label || `Tipe ${u.land_area_sqm}/${u.building_area_sqm}`;
                                    const isDragging = draggingId === u.id;
                                    const isDragOver = dragOverId === u.id && draggingId !== u.id;
                                    return (
                                        <tr
                                            key={u.id}
                                            draggable={!reordering}
                                            onDragStart={(e) => {
                                                setDraggingId(u.id);
                                                e.dataTransfer.effectAllowed = 'move';
                                                e.dataTransfer.setData('text/plain', String(u.id));
                                            }}
                                            onDragOver={(e) => {
                                                e.preventDefault();
                                                e.dataTransfer.dropEffect = 'move';
                                                if (dragOverId !== u.id) setDragOverId(u.id);
                                            }}
                                            onDragLeave={() => {
                                                if (dragOverId === u.id) setDragOverId(null);
                                            }}
                                            onDrop={(e) => {
                                                e.preventDefault();
                                                const sourceId =
                                                    draggingId ?? Number(e.dataTransfer.getData('text/plain'));
                                                setDraggingId(null);
                                                setDragOverId(null);
                                                const fromIdx = items.findIndex((item) => item.id === sourceId);
                                                if (fromIdx !== -1 && fromIdx !== idx) {
                                                    moveUnitItem(fromIdx, idx);
                                                }
                                            }}
                                            onDragEnd={() => {
                                                setDraggingId(null);
                                                setDragOverId(null);
                                            }}
                                            className={`transition-colors ${
                                                isDragging
                                                    ? 'opacity-45 bg-[#FAF8F4]'
                                                    : isDragOver
                                                      ? 'bg-[#9A6B3F]/10 border-t-2 border-t-[#9A6B3F]'
                                                      : 'hover:bg-[#FAF8F4]/75'
                                            }`}
                                        >
                                            <td className="px-3 py-3.5 whitespace-nowrap">
                                                <div className="flex items-center justify-center gap-1">
                                                    <span
                                                        title="Seret untuk mengubah urutan"
                                                        className="inline-flex cursor-grab active:cursor-grabbing items-center rounded p-1 text-[#9A6B3F] hover:bg-[#F2EFE9]"
                                                    >
                                                        <GripVertical className="h-4 w-4" />
                                                    </span>
                                                    <span className="font-mono-tech w-5 text-center text-[11px] font-semibold text-[#666159]">
                                                        #{idx + 1}
                                                    </span>
                                                    <div className="flex flex-col">
                                                        <button
                                                            type="button"
                                                            disabled={reordering || idx === 0}
                                                            onClick={() => moveUnitItem(idx, idx - 1)}
                                                            aria-label={`Naikkan urutan ${u.name}`}
                                                            className="rounded p-0.5 text-[#524E46] hover:bg-[#F2EFE9] hover:text-[#1C1B18] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                                                        >
                                                            <ArrowUp className="h-3 w-3" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            disabled={reordering || idx === items.length - 1}
                                                            onClick={() => moveUnitItem(idx, idx + 1)}
                                                            aria-label={`Turunkan urutan ${u.name}`}
                                                            className="rounded p-0.5 text-[#524E46] hover:bg-[#F2EFE9] hover:text-[#1C1B18] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                                                        >
                                                            <ArrowDown className="h-3 w-3" />
                                                        </button>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3.5">
                                                <div className="flex items-center gap-3">
                                                    <img
                                                        src={resolveAssetUrl(
                                                            u.cover_image,
                                                            '/assets/production/type-tanaka.jpg',
                                                        )}
                                                        alt={u.name}
                                                        draggable={false}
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
                </div>
            )}

            {/* Modal Test Putar Langsung (Live Preview 3D / 360° / Foto di Panel Admin) */}
            {previewRoomId && (() => {
                const targetRoom = form.tour_rooms.find((r) => r.id === previewRoomId);
                if (!targetRoom) return null;
                return (
                    <div
                        className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1B18]/80 p-4 backdrop-blur-sm"
                        onClick={() => setPreviewRoomId(null)}
                    >
                        <div
                            className="w-full max-w-5xl rounded-2xl border border-[#E3DDD3] bg-[#FAF8F4] p-4 sm:p-5 space-y-3 shadow-2xl"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="flex items-center justify-between gap-3 border-b border-[#E3DDD3] pb-3">
                                <div className="min-w-0">
                                    <div className="text-[11px] font-bold uppercase tracking-[-0.015em] text-[#9A6B3F]">
                                        Test Putar Langsung · Pratinjau UI Publik
                                    </div>
                                    <h3 className="font-display text-lg font-bold text-[#1C1B18] truncate">
                                        {form.name || 'Unit'} — {targetRoom.name}
                                    </h3>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setPreviewRoomId(null)}
                                    aria-label="Tutup pratinjau"
                                    className="rounded-lg border border-[#E3DDD3] bg-white p-1.5 text-[#1C1B18] hover:border-[#9A6B3F] cursor-pointer"
                                >
                                    <X className="h-5 w-5" />
                                </button>
                            </div>
                            <VirtualTour360
                                rooms={[targetRoom, ...form.tour_rooms.filter((r) => r.id !== targetRoom.id)]}
                                unitLabel={form.name || 'Pratinjau Unit'}
                            />
                        </div>
                    </div>
                );
            })()}
        </div>
    );
}
