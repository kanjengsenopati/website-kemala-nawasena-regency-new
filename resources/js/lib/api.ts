import type {
    AdminUser,
    Article,
    Award,
    Cluster,
    CompanyProfile,
    DashboardPayload,
    Facility,
    Faq,
    GalleryItem,
    HomePayload,
    Inquiry,
    MapPoint,
    MarketingContact,
    Milestone,
    Testimonial,
    TrackRecordPayload,
    UnitType,
    VirtualTourScene,
} from '../types/domain';

const TOKEN_KEY = 'nawasena_admin_token';

export function getAuthToken(): string | null {
    return window.localStorage.getItem(TOKEN_KEY);
}

export function setAuthToken(token: string | null): void {
    if (token) {
        window.localStorage.setItem(TOKEN_KEY, token);
    } else {
        window.localStorage.removeItem(TOKEN_KEY);
    }
}

export function formatThousands(value: number | string | null | undefined): string {
    if (value === null || value === undefined || value === '') return '0';
    const num = typeof value === 'number' ? value : Number(String(value).replace(/[^\d-]/g, ''));
    if (!Number.isFinite(num)) return '0';
    return new Intl.NumberFormat('id-ID').format(num);
}

export function formatRupiah(value: number | string | null | undefined): string {
    return `Rp ${formatThousands(value)}`;
}

const ID_MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

/**
 * Formats any date string (YYYY-MM-DD, ISO timestamp) or Date into global dd-mmm-yyyy (Indonesian short month).
 * Example: "2026-09-29" -> "29-Sep-2026", "2026-12-03" -> "03-Des-2026".
 */
export function formatDate(value: string | Date | null | undefined, fallback = '-'): string {
    if (!value) return fallback;

    let day: number;
    let monthIdx: number;
    let year: number;

    if (value instanceof Date) {
        if (Number.isNaN(value.getTime())) return fallback;
        day = value.getDate();
        monthIdx = value.getMonth();
        year = value.getFullYear();
    } else {
        const raw = String(value).trim();
        const isoMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (isoMatch) {
            year = Number(isoMatch[1]);
            monthIdx = Number(isoMatch[2]) - 1;
            day = Number(isoMatch[3]);
        } else {
            const parsed = new Date(raw);
            if (Number.isNaN(parsed.getTime())) return raw;
            day = parsed.getDate();
            monthIdx = parsed.getMonth();
            year = parsed.getFullYear();
        }
    }

    if (monthIdx < 0 || monthIdx > 11 || !Number.isFinite(day) || !Number.isFinite(year)) {
        return fallback;
    }

    return `${String(day).padStart(2, '0')}-${ID_MONTHS_SHORT[monthIdx]}-${year}`;
}

export function resolveAssetUrl(path: string | null | undefined, fallback = '/assets/production/hero-entrance.jpeg'): string {
    if (!path) return fallback;
    if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('/')) {
        return path;
    }
    return `/${path}`;
}

export class ApiError extends Error {
    status: number;
    errors?: Record<string, string[]>;

    constructor(message: string, status: number, errors?: Record<string, string[]>) {
        super(message);
        this.status = status;
        this.errors = errors;
    }
}

async function request<T>(
    path: string,
    options: RequestInit & { auth?: boolean } = {},
): Promise<T> {
    const { auth = false, headers = {}, ...rest } = options;
    const isFormData = rest.body instanceof FormData;
    const finalHeaders: Record<string, string> = {
        Accept: 'application/json',
        ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
        ...(headers as Record<string, string>),
    };

    if (auth) {
        const token = getAuthToken();
        if (token) {
            finalHeaders.Authorization = `Bearer ${token}`;
        }
    }

    const res = await fetch(`/api/v1${path}`, {
        ...rest,
        headers: finalHeaders,
    });

    const text = await res.text();
    let json: { message?: string; errors?: Record<string, string[]> } = {};
    if (text) {
        try {
            json = JSON.parse(text);
        } catch {
            json = {};
        }
    }

    if (!res.ok) {
        if (res.status === 401 && auth) {
            setAuthToken(null);
        }

        const firstFieldError = json.errors
            ? Object.values(json.errors).flat().find((m) => typeof m === 'string' && m.trim() !== '')
            : undefined;

        const fallbackMessage =
            res.status === 413
                ? 'Ukuran file terlalu besar untuk batas upload server (maks. 15 MB). Periksa juga client_max_body_size di Nginx.'
                : res.status >= 500
                  ? 'Terjadi kesalahan server saat memproses permintaan. Periksa log & permission storage server.'
                  : `Permintaan gagal (${res.status})`;

        throw new ApiError(
            firstFieldError || json.message || fallbackMessage,
            res.status,
            json.errors,
        );
    }

    return json as T;
}

export const publicApi = {
    getHome: () => request<HomePayload>('/home'),
    getProfile: () => request<{ data: CompanyProfile }>('/profile').then((r) => r.data),
    getClusters: (params?: { status?: string; bedrooms?: string; max_price?: string }) => {
        const qs = new URLSearchParams();
        if (params?.status && params.status !== 'all') qs.set('status', params.status);
        if (params?.bedrooms) qs.set('bedrooms', params.bedrooms);
        if (params?.max_price) qs.set('max_price', params.max_price);
        const q = qs.toString();
        return request<{ data: Cluster[] }>(`/clusters${q ? `?${q}` : ''}`).then((r) => r.data);
    },
    getCluster: (slug: string) => request<{ data: Cluster }>(`/clusters/${encodeURIComponent(slug)}`).then((r) => r.data),
    getFacilities: (category?: string) => {
        const q = category && category !== 'all' ? `?category=${encodeURIComponent(category)}` : '';
        return request<{ data: Facility[] }>(`/facilities${q}`).then((r) => r.data);
    },
    getGallery: (category?: string) => {
        const q = category && category !== 'all' ? `?category=${encodeURIComponent(category)}` : '';
        return request<{ data: GalleryItem[] }>(`/gallery${q}`).then((r) => r.data);
    },
    getTrackRecord: () => request<TrackRecordPayload>('/track-record'),
    getVirtualTours: (unitTypeId?: number) => {
        const q = unitTypeId ? `?unit_type_id=${unitTypeId}` : '';
        return request<{ data: VirtualTourScene[] }>(`/virtual-tours${q}`).then((r) => r.data);
    },
    getArticles: (params?: { category?: string; q?: string }) => {
        const qs = new URLSearchParams();
        if (params?.category && params.category !== 'all') qs.set('category', params.category);
        if (params?.q) qs.set('q', params.q);
        const s = qs.toString();
        return request<{ data: Article[] }>(`/articles${s ? `?${s}` : ''}`).then((r) => r.data);
    },
    getArticle: (slug: string) =>
        request<{ data: Article }>(`/articles/${encodeURIComponent(slug)}`).then((r) => r.data),
    getFaqs: (category?: string) => {
        const q = category && category !== 'all' ? `?category=${encodeURIComponent(category)}` : '';
        return request<{ data: Faq[] }>(`/faqs${q}`).then((r) => r.data);
    },
    submitInquiry: (payload: {
        cluster_id?: number | null;
        unit_type_id?: number | null;
        full_name: string;
        email: string;
        phone: string;
        preferred_visit_date?: string | null;
        subject: string;
        message: string;
    }) =>
        request<{ message: string; data: Inquiry }>('/inquiries', {
            method: 'POST',
            body: JSON.stringify(payload),
        }),
};

export const adminApi = {
    login: (email: string, password: string) =>
        request<{ token: string; user: AdminUser }>('/admin/login', {
            method: 'POST',
            body: JSON.stringify({ email, password }),
        }),
    logout: () => request<{ message: string }>('/admin/logout', { method: 'POST', auth: true }),
    me: () => request<{ user: AdminUser }>('/admin/me', { auth: true }).then((r) => r.user),
    getDashboard: () => request<DashboardPayload>('/admin/dashboard', { auth: true }),

    getProfile: () => request<{ data: CompanyProfile }>('/admin/profile', { auth: true }).then((r) => r.data),
    updateProfile: (payload: Partial<CompanyProfile>) =>
        request<{ message: string; data: CompanyProfile }>('/admin/profile', {
            method: 'PUT',
            auth: true,
            body: JSON.stringify(payload),
        }),

    getClusters: () => request<{ data: Cluster[] }>('/admin/clusters', { auth: true }).then((r) => r.data),
    createCluster: (payload: Partial<Cluster>) =>
        request<{ message: string; data: Cluster }>('/admin/clusters', { method: 'POST', auth: true, body: JSON.stringify(payload) }),
    updateCluster: (id: number, payload: Partial<Cluster>) =>
        request<{ message: string; data: Cluster }>(`/admin/clusters/${id}`, { method: 'PUT', auth: true, body: JSON.stringify(payload) }),
    deleteCluster: (id: number) =>
        request<{ message: string }>(`/admin/clusters/${id}`, { method: 'DELETE', auth: true }),

    getUnitTypes: () => request<{ data: UnitType[] }>('/admin/unit-types', { auth: true }).then((r) => r.data),
    createUnitType: (payload: Partial<UnitType>) =>
        request<{ message: string; data: UnitType }>('/admin/unit-types', { method: 'POST', auth: true, body: JSON.stringify(payload) }),
    updateUnitType: (id: number, payload: Partial<UnitType>) =>
        request<{ message: string; data: UnitType }>(`/admin/unit-types/${id}`, { method: 'PUT', auth: true, body: JSON.stringify(payload) }),
    deleteUnitType: (id: number) =>
        request<{ message: string }>(`/admin/unit-types/${id}`, { method: 'DELETE', auth: true }),
    reorderUnitTypes: (ids: number[]) =>
        request<{ message: string; data: UnitType[] }>('/admin/unit-types/reorder', {
            method: 'PUT',
            auth: true,
            body: JSON.stringify({ ids }),
        }),

    getFacilities: () => request<{ data: Facility[] }>('/admin/facilities', { auth: true }).then((r) => r.data),
    createFacility: (payload: Partial<Facility>) =>
        request<{ message: string; data: Facility }>('/admin/facilities', { method: 'POST', auth: true, body: JSON.stringify(payload) }),
    updateFacility: (id: number, payload: Partial<Facility>) =>
        request<{ message: string; data: Facility }>(`/admin/facilities/${id}`, { method: 'PUT', auth: true, body: JSON.stringify(payload) }),
    deleteFacility: (id: number) =>
        request<{ message: string }>(`/admin/facilities/${id}`, { method: 'DELETE', auth: true }),

    getGallery: () => request<{ data: GalleryItem[] }>('/admin/gallery', { auth: true }).then((r) => r.data),
    createGallery: (payload: Partial<GalleryItem>) =>
        request<{ message: string; data: GalleryItem }>('/admin/gallery', { method: 'POST', auth: true, body: JSON.stringify(payload) }),
    updateGallery: (id: number, payload: Partial<GalleryItem>) =>
        request<{ message: string; data: GalleryItem }>(`/admin/gallery/${id}`, { method: 'PUT', auth: true, body: JSON.stringify(payload) }),
    deleteGallery: (id: number) =>
        request<{ message: string }>(`/admin/gallery/${id}`, { method: 'DELETE', auth: true }),

    getMilestones: () => request<{ data: Milestone[] }>('/admin/milestones', { auth: true }).then((r) => r.data),
    createMilestone: (payload: Partial<Milestone>) =>
        request<{ message: string; data: Milestone }>('/admin/milestones', { method: 'POST', auth: true, body: JSON.stringify(payload) }),
    updateMilestone: (id: number, payload: Partial<Milestone>) =>
        request<{ message: string; data: Milestone }>(`/admin/milestones/${id}`, { method: 'PUT', auth: true, body: JSON.stringify(payload) }),
    deleteMilestone: (id: number) =>
        request<{ message: string }>(`/admin/milestones/${id}`, { method: 'DELETE', auth: true }),

    getAwards: () => request<{ data: Award[] }>('/admin/awards', { auth: true }).then((r) => r.data),
    createAward: (payload: Partial<Award>) =>
        request<{ message: string; data: Award }>('/admin/awards', { method: 'POST', auth: true, body: JSON.stringify(payload) }),
    updateAward: (id: number, payload: Partial<Award>) =>
        request<{ message: string; data: Award }>(`/admin/awards/${id}`, { method: 'PUT', auth: true, body: JSON.stringify(payload) }),
    deleteAward: (id: number) =>
        request<{ message: string }>(`/admin/awards/${id}`, { method: 'DELETE', auth: true }),

    getTestimonials: () => request<{ data: Testimonial[] }>('/admin/testimonials', { auth: true }).then((r) => r.data),
    createTestimonial: (payload: Partial<Testimonial>) =>
        request<{ message: string; data: Testimonial }>('/admin/testimonials', { method: 'POST', auth: true, body: JSON.stringify(payload) }),
    updateTestimonial: (id: number, payload: Partial<Testimonial>) =>
        request<{ message: string; data: Testimonial }>(`/admin/testimonials/${id}`, { method: 'PUT', auth: true, body: JSON.stringify(payload) }),
    deleteTestimonial: (id: number) =>
        request<{ message: string }>(`/admin/testimonials/${id}`, { method: 'DELETE', auth: true }),

    getVirtualTours: () => request<{ data: VirtualTourScene[] }>('/admin/virtual-tours', { auth: true }).then((r) => r.data),
    createVirtualTour: (payload: Partial<VirtualTourScene>) =>
        request<{ message: string; data: VirtualTourScene }>('/admin/virtual-tours', { method: 'POST', auth: true, body: JSON.stringify(payload) }),
    updateVirtualTour: (id: number, payload: Partial<VirtualTourScene>) =>
        request<{ message: string; data: VirtualTourScene }>(`/admin/virtual-tours/${id}`, { method: 'PUT', auth: true, body: JSON.stringify(payload) }),
    deleteVirtualTour: (id: number) =>
        request<{ message: string }>(`/admin/virtual-tours/${id}`, { method: 'DELETE', auth: true }),

    getArticles: () => request<{ data: Article[] }>('/admin/articles', { auth: true }).then((r) => r.data),
    createArticle: (payload: Partial<Article>) =>
        request<{ message: string; data: Article }>('/admin/articles', { method: 'POST', auth: true, body: JSON.stringify(payload) }),
    updateArticle: (id: number, payload: Partial<Article>) =>
        request<{ message: string; data: Article }>(`/admin/articles/${id}`, { method: 'PUT', auth: true, body: JSON.stringify(payload) }),
    deleteArticle: (id: number) =>
        request<{ message: string }>(`/admin/articles/${id}`, { method: 'DELETE', auth: true }),

    getFaqs: () => request<{ data: Faq[] }>('/admin/faqs', { auth: true }).then((r) => r.data),
    createFaq: (payload: Partial<Faq>) =>
        request<{ message: string; data: Faq }>('/admin/faqs', { method: 'POST', auth: true, body: JSON.stringify(payload) }),
    updateFaq: (id: number, payload: Partial<Faq>) =>
        request<{ message: string; data: Faq }>(`/admin/faqs/${id}`, { method: 'PUT', auth: true, body: JSON.stringify(payload) }),
    deleteFaq: (id: number) =>
        request<{ message: string }>(`/admin/faqs/${id}`, { method: 'DELETE', auth: true }),

    getMarketingContacts: () =>
        request<{ data: MarketingContact[] }>('/admin/marketing-contacts', { auth: true }).then((r) => r.data),
    createMarketingContact: (payload: Partial<MarketingContact>) =>
        request<{ message: string; data: MarketingContact }>('/admin/marketing-contacts', { method: 'POST', auth: true, body: JSON.stringify(payload) }),
    updateMarketingContact: (id: number, payload: Partial<MarketingContact>) =>
        request<{ message: string; data: MarketingContact }>(`/admin/marketing-contacts/${id}`, { method: 'PUT', auth: true, body: JSON.stringify(payload) }),
    deleteMarketingContact: (id: number) =>
        request<{ message: string }>(`/admin/marketing-contacts/${id}`, { method: 'DELETE', auth: true }),

    getMapPoints: () =>
        request<{ data: MapPoint[] }>('/admin/map-points', { auth: true }).then((r) => r.data),
    createMapPoint: (payload: Partial<MapPoint>) =>
        request<{ message: string; data: MapPoint }>('/admin/map-points', { method: 'POST', auth: true, body: JSON.stringify(payload) }),
    updateMapPoint: (id: number, payload: Partial<MapPoint>) =>
        request<{ message: string; data: MapPoint }>(`/admin/map-points/${id}`, { method: 'PUT', auth: true, body: JSON.stringify(payload) }),
    deleteMapPoint: (id: number) =>
        request<{ message: string }>(`/admin/map-points/${id}`, { method: 'DELETE', auth: true }),

    getUsers: () =>
        request<{ data: AdminUser[] }>('/admin/users', { auth: true }).then((r) => r.data),
    createUser: (payload: { name: string; email: string; password: string; role: string }) =>
        request<{ message: string; data: AdminUser }>('/admin/users', { method: 'POST', auth: true, body: JSON.stringify(payload) }),
    updateUser: (id: number, payload: { name?: string; email?: string; password?: string; role?: string }) =>
        request<{ message: string; data: AdminUser }>(`/admin/users/${id}`, { method: 'PUT', auth: true, body: JSON.stringify(payload) }),
    deleteUser: (id: number) =>
        request<{ message: string }>(`/admin/users/${id}`, { method: 'DELETE', auth: true }),

    getInquiries: (status?: string) => {
        const q = status && status !== 'all' ? `?status=${encodeURIComponent(status)}` : '';
        return request<{ data: Inquiry[] }>(`/admin/inquiries${q}`, { auth: true }).then((r) => r.data);
    },
    updateInquiry: (id: number, payload: { status?: string; admin_notes?: string | null }) =>
        request<{ message: string; data: Inquiry }>(`/admin/inquiries/${id}`, {
            method: 'PATCH',
            auth: true,
            body: JSON.stringify(payload),
        }),
    deleteInquiry: (id: number) =>
        request<{ message: string }>(`/admin/inquiries/${id}`, { method: 'DELETE', auth: true }),

    uploadMedia: (file: File) => {
        const fd = new FormData();
        fd.append('file', file);
        return request<{ path: string; url: string }>('/admin/media/upload', {
            method: 'POST',
            auth: true,
            body: fd,
        });
    },
};
