import { useEffect, useState, type FormEvent } from 'react';
import {
    ArrowDown,
    ArrowUp,
    Compass,
    ExternalLink,
    GripVertical,
    Image as ImageIcon,
    ListChecks,
    Plus,
    RotateCcw,
    Share2,
    SlidersHorizontal,
    Trash2,
    Upload,
    X,
} from 'lucide-react';
import { adminApi, ApiError, formatRupiah, resolveAssetUrl } from '../../lib/api';
import { useFeedback } from '../../context/FeedbackContext';
import type { Cluster, CompanyProfile, UnitTourRoom, UnitType } from '../../types/domain';
import { Text } from '../../components/ui/Typography';
import { CurrencyInput } from '../../components/ui/CurrencyInput';
import { TourStudioEditor } from '../../components/admin/TourStudioEditor';
import { VirtualTour360 } from '../../components/public/VirtualTour360';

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
    const [previewRoomId, setPreviewRoomId] = useState<string | null>(null);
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
        floorplan_image: '/assets/arch/floorplan-lantai-1.svg',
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
            floorplan_image: '/assets/arch/floorplan-lantai-1.svg',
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
        const gallery = u.gallery_images && u.gallery_images.length > 0 ? [...u.gallery_images] : [];
        const specs = u.finishing_materials && u.finishing_materials.length > 0 ? [...u.finishing_materials] : [];
        const rooms = u.tour_rooms && u.tour_rooms.length > 0 ? JSON.parse(JSON.stringify(u.tour_rooms)) : [];

        setEditingId(u.id);
        setError(null);
        setEditorTab('info');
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
            cover_image: u.cover_image ?? '',
            floorplan_image: u.floorplan_image ?? '',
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
                cover_image: form.cover_image.trim() || null,
                floorplan_image: form.floorplan_image.trim() || null,
                gallery_images: cleanedGallery,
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

    // --- 360° Rooms Template Helper ---
    const loadTwoFloorTemplate = () => {
        const template = createDefaultRooms();
        setForm((p) => ({ ...p, tour_rooms: template }));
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
                        <TourStudioEditor
                            unitName={form.name || 'Unit'}
                            unitSlug={editingId ? items.find((u) => u.id === editingId)?.slug : undefined}
                            rooms={form.tour_rooms}
                            presets={BUILTIN_PANO_PRESETS}
                            onChangeRooms={(nextRooms) => setForm((p) => ({ ...p, tour_rooms: nextRooms }))}
                            onUploadFile={async (file, onDone, label) => {
                                await uploadToField(file, (url) => onDone(url, null), label);
                            }}
                            onResetTemplate={loadTwoFloorTemplate}
                            onNotify={(msg) => void notify(msg)}
                        />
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
                                                    {roomCount > 0 && u.slug && (
                                                        <>
                                                            <button
                                                                type="button"
                                                                onClick={async () => {
                                                                    const shareUrl = `${window.location.origin}/tour/${encodeURIComponent(u.slug)}`;
                                                                    try {
                                                                        await navigator.clipboard.writeText(shareUrl);
                                                                        void notify({
                                                                            variant: 'success',
                                                                            title: 'Link 360° Disalin',
                                                                            description: `${shareUrl} siap ditempel ke WhatsApp.`,
                                                                        });
                                                                    } catch {
                                                                        window.prompt('Salin tautan Virtual Tour 360°:', shareUrl);
                                                                    }
                                                                }}
                                                                title={`Salin link share 360° ${u.name}`}
                                                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-[#9A6B3F]/12 hover:bg-[#9A6B3F]/22 text-[#7D5530] rounded-lg transition cursor-pointer"
                                                            >
                                                                <Share2 className="h-3.5 w-3.5" />
                                                                <span>Link 360°</span>
                                                            </button>
                                                            <a
                                                                href={`/tour/${encodeURIComponent(u.slug)}`}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                title={`Buka Virtual Tour 360° ${u.name} di tab baru`}
                                                                className="p-1.5 text-[#524E46] hover:bg-[#F2EFE9] hover:text-[#1C1B18] rounded-lg transition inline-flex align-middle"
                                                            >
                                                                <ExternalLink className="h-4 w-4" strokeWidth={2} />
                                                            </a>
                                                        </>
                                                    )}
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
