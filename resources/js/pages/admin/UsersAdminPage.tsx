import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Search, Trash2 } from 'lucide-react';
import { adminApi, ApiError } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useFeedback } from '../../context/FeedbackContext';
import type { AdminUser } from '../../types/domain';

function initials(name: string): string {
    return name
        .split(' ')
        .map((w) => w[0])
        .join('')
        .slice(0, 2)
        .toUpperCase();
}

const ROLE_LABEL: Record<string, string> = {
    admin: 'Admin',
    staff: 'Staf',
    user: 'Pengguna',
};

export function UsersAdminPage() {
    const { user: currentUser } = useAuth();
    const { confirm, notify } = useFeedback();

    const [items, setItems] = useState<AdminUser[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [roleFilter, setRoleFilter] = useState('all');
    const [showForm, setShowForm] = useState(false);
    const [savingCreate, setSavingCreate] = useState(false);
    const [form, setForm] = useState({ name: '', email: '', password: '', role: 'staff' });

    // Inline row edit state (Vercel pattern)
    const [editingRowId, setEditingRowId] = useState<number | null>(null);
    const [rowDraft, setRowDraft] = useState<{ name: string; role: string }>({ name: '', role: 'staff' });
    const [savingRow, setSavingRow] = useState(false);

    const load = () => {
        setLoading(true);
        adminApi.getUsers().then(setItems).finally(() => setLoading(false));
    };

    useEffect(load, []);

    const handleCreate = async (e: FormEvent) => {
        e.preventDefault();
        setSavingCreate(true);
        try {
            await adminApi.createUser(form);
            setShowForm(false);
            const createdName = form.name;
            const createdRole = form.role;
            setForm({ name: '', email: '', password: '', role: 'staff' });
            load();
            void notify({
                variant: 'success',
                title: 'Akun Pengguna Ditambahkan',
                description: `Akun untuk “${createdName}” (${createdRole}) siap digunakan.`,
            });
        } catch (err) {
            void notify({
                variant: 'error',
                title: 'Gagal Menambah Pengguna',
                description:
                    err instanceof ApiError
                        ? err.message
                        : 'Pastikan email belum terdaftar dan sandi minimal 8 karakter.',
            });
        } finally {
            setSavingCreate(false);
        }
    };

    const startRowEdit = (u: AdminUser) => {
        setEditingRowId(u.id);
        setRowDraft({ name: u.name, role: u.role });
    };

    const saveRowEdit = async (u: AdminUser) => {
        if (!rowDraft.name.trim()) return;
        setSavingRow(true);
        try {
            const payload: { name: string; role?: string } = { name: rowDraft.name.trim() };
            if (currentUser?.id !== u.id) {
                payload.role = rowDraft.role;
            }
            await adminApi.updateUser(u.id, payload);
            setEditingRowId(null);
            load();
            void notify({
                variant: 'success',
                title: 'Data Pengguna Diperbarui',
                description: `Akun “${rowDraft.name.trim()}” berhasil diperbarui.`,
            });
        } catch (err) {
            void notify({
                variant: 'error',
                title: 'Gagal Memperbarui Pengguna',
                description: err instanceof ApiError ? err.message : 'Aksi tidak diizinkan.',
            });
        } finally {
            setSavingRow(false);
        }
    };

    const handleDelete = async (u: AdminUser) => {
        const ok = await confirm({
            title: 'Hapus Akun Pengguna?',
            description: `Akun “${u.name}” (${u.email}) akan dihapus permanen dan tidak lagi memiliki akses.`,
            confirmLabel: 'Ya, Hapus Akun',
            variant: 'danger',
        });
        if (!ok) return;
        try {
            await adminApi.deleteUser(u.id);
            load();
            void notify({
                variant: 'success',
                title: 'Akun Pengguna Dihapus',
                description: `Akun “${u.name}” telah dihapus.`,
            });
        } catch (err) {
            void notify({
                variant: 'error',
                title: 'Gagal Menghapus Akun',
                description: err instanceof ApiError ? err.message : 'Tidak dapat menghapus akun sendiri.',
            });
        }
    };

    const filtered = items.filter((u) => {
        const matchRole = roleFilter === 'all' || u.role === roleFilter;
        const q = search.trim().toLowerCase();
        const matchQ = q === '' || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
        return matchRole && matchQ;
    });

    const inputCls =
        'w-full rounded-xl border border-[#E3DDD3] bg-white px-3.5 py-2.5 text-[14px] text-[#1C1B18] focus:border-[#9A6B3F] focus:outline-none';

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E3DDD3] pb-5">
                <div>
                    <div className="font-mono-tech text-[11px] uppercase text-[#9A6B3F]">Sistem & Akses</div>
                    <h1 className="mt-1 font-display text-3xl md:text-4xl font-semibold tracking-tight text-[#1C1B18]">
                        Manajemen Pengguna
                    </h1>
                </div>
                <button
                    type="button"
                    onClick={() => setShowForm(true)}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#9A6B3F] px-4 py-2.5 text-[13px] font-semibold text-white hover:bg-[#7D5530] transition cursor-pointer"
                >
                    <Plus className="h-4 w-4" />
                    Tambah Akun Staf / Admin
                </button>
            </div>

            {/* 4 KPI Cards */}
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {[
                    { label: 'Total Akun Terdaftar', val: items.length },
                    { label: 'Administrator', val: items.filter((u) => u.role === 'admin').length },
                    { label: 'Staf Pemasaran & Konten', val: items.filter((u) => u.role === 'staff').length },
                    { label: 'Pengguna Umum', val: items.filter((u) => u.role === 'user').length },
                ].map((c) => (
                    <div key={c.label} className="rounded-2xl border border-[#E3DDD3] bg-white p-5">
                        <div className="text-[12px] text-[#666159]">{c.label}</div>
                        <div className="mt-1.5 font-mono-tech text-2xl font-semibold text-[#1C1B18]">{c.val}</div>
                    </div>
                ))}
            </div>

            {/* Inline Create Form */}
            {showForm && (
                <form
                    onSubmit={handleCreate}
                    className="rounded-2xl border border-[#9A6B3F] bg-white p-6 space-y-5"
                >
                    <div className="flex items-center justify-between gap-3">
                        <h2 className="font-display text-2xl font-semibold text-[#1C1B18]">
                            Tambah Akun Staf / Admin
                        </h2>
                        <button
                            type="button"
                            onClick={() => setShowForm(false)}
                            className="text-xs font-medium text-[#666159] hover:text-[#1C1B18] cursor-pointer"
                        >
                            Batal
                        </button>
                    </div>
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div>
                            <label className="mb-1.5 block text-[12px] font-medium text-[#524E46]">Nama Lengkap *</label>
                            <input
                                className={inputCls}
                                required
                                value={form.name}
                                onChange={(e) => setForm({ ...form, name: e.target.value })}
                            />
                        </div>
                        <div>
                            <label className="mb-1.5 block text-[12px] font-medium text-[#524E46]">Email *</label>
                            <input
                                className={inputCls}
                                type="email"
                                required
                                value={form.email}
                                onChange={(e) => setForm({ ...form, email: e.target.value })}
                            />
                        </div>
                        <div>
                            <label className="mb-1.5 block text-[12px] font-medium text-[#524E46]">
                                Kata Sandi (Min. 8 karakter) *
                            </label>
                            <input
                                className={inputCls}
                                type="password"
                                minLength={8}
                                required
                                value={form.password}
                                onChange={(e) => setForm({ ...form, password: e.target.value })}
                            />
                        </div>
                        <div>
                            <label className="mb-1.5 block text-[12px] font-medium text-[#524E46]">Peran (Role) *</label>
                            <select
                                className={inputCls}
                                value={form.role}
                                onChange={(e) => setForm({ ...form, role: e.target.value })}
                            >
                                <option value="admin">Administrator</option>
                                <option value="staff">Staf Pemasaran & Konten</option>
                                <option value="user">Pengguna</option>
                            </select>
                        </div>
                    </div>
                    <div className="flex items-center justify-end gap-2.5 border-t border-[#E3DDD3] pt-4">
                        <button
                            type="button"
                            onClick={() => setShowForm(false)}
                            className="px-4 py-2 text-xs font-semibold bg-[#F2EFE9] hover:bg-[#EAE4D8] text-[#1C1B18] rounded-lg cursor-pointer"
                        >
                            Batal
                        </button>
                        <button
                            type="submit"
                            disabled={savingCreate}
                            className="px-5 py-2 text-xs font-semibold bg-[#9A6B3F] hover:bg-[#7D5530] text-white rounded-lg disabled:opacity-50 cursor-pointer"
                        >
                            {savingCreate ? 'Menyimpan...' : 'Simpan Akun'}
                        </button>
                    </div>
                </form>
            )}

            {/* Search & Role Filter Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="relative w-full sm:w-72">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8B857B]" />
                    <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Cari nama atau email..."
                        className="w-full rounded-xl border border-[#E3DDD3] bg-white py-2 pl-9 pr-3 text-[13px] text-[#1C1B18] focus:border-[#9A6B3F] focus:outline-none"
                    />
                </div>
                <div className="inline-flex rounded-xl border border-[#E3DDD3] bg-[#F2EFE9] p-1">
                    {[
                        { v: 'all', l: 'Semua' },
                        { v: 'admin', l: 'Admin' },
                        { v: 'staff', l: 'Staf' },
                        { v: 'user', l: 'Pengguna' },
                    ].map((r) => (
                        <button
                            key={r.v}
                            type="button"
                            onClick={() => setRoleFilter(r.v)}
                            className={`rounded-lg px-3 py-1.5 text-[12px] font-semibold transition cursor-pointer ${
                                roleFilter === r.v ? 'bg-[#1C1B18] text-[#FAF8F4]' : 'text-[#666159] hover:text-[#1C1B18]'
                            }`}
                        >
                            {r.l}
                        </button>
                    ))}
                </div>
            </div>

            {/* Editorial Table with Inline Row Editing */}
            <div className="overflow-x-auto rounded-2xl border border-[#E3DDD3] bg-white">
                <table className="w-full text-left text-[13px]">
                    <thead className="border-b border-[#E3DDD3] bg-[#F2EFE9] font-mono-tech text-[10px] uppercase text-[#666159]">
                        <tr>
                            <th className="px-5 py-3">Pengguna</th>
                            <th className="px-4 py-3">Email</th>
                            <th className="px-4 py-3">Peran</th>
                            <th className="px-4 py-3">Status</th>
                            <th className="px-5 py-3 text-right">Aksi</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E3DDD3]">
                        {loading ? (
                            <tr>
                                <td colSpan={5} className="px-5 py-6 text-[#666159]">
                                    Memuat daftar pengguna...
                                </td>
                            </tr>
                        ) : (
                            filtered.map((u) => {
                                const isSelf = currentUser?.id === u.id;
                                const isEditing = editingRowId === u.id;
                                return (
                                    <tr key={u.id} className={isEditing ? 'bg-[#FAF8F4]' : 'hover:bg-[#FAF8F4]/70'}>
                                        <td className="px-5 py-3.5">
                                            {isEditing ? (
                                                <input
                                                    type="text"
                                                    value={rowDraft.name}
                                                    onChange={(e) => setRowDraft({ ...rowDraft, name: e.target.value })}
                                                    className="w-full max-w-xs rounded-md border border-[#9A6B3F] bg-white px-2.5 py-1 text-xs font-medium text-[#1C1B18] focus:outline-none"
                                                />
                                            ) : (
                                                <div className="flex items-center gap-3">
                                                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1C1B18] font-mono-tech text-[11px] font-semibold text-[#FAF8F4]">
                                                        {initials(u.name)}
                                                    </span>
                                                    <span className="font-semibold text-[#1C1B18]">
                                                        {u.name}{' '}
                                                        {isSelf && (
                                                            <span className="font-mono-tech text-[11px] text-[#9A6B3F]">
                                                                (Anda)
                                                            </span>
                                                        )}
                                                    </span>
                                                </div>
                                            )}
                                        </td>
                                        <td className="px-4 py-3.5 font-mono-tech text-[12px] text-[#666159]">
                                            {u.email}
                                        </td>
                                        <td className="px-4 py-3.5">
                                            {isEditing && !isSelf ? (
                                                <select
                                                    value={rowDraft.role}
                                                    onChange={(e) => setRowDraft({ ...rowDraft, role: e.target.value })}
                                                    className="rounded-md border border-[#9A6B3F] bg-white px-2.5 py-1 text-xs font-semibold text-[#1C1B18] focus:outline-none"
                                                >
                                                    <option value="admin">Admin</option>
                                                    <option value="staff">Staf</option>
                                                    <option value="user">Pengguna</option>
                                                </select>
                                            ) : (
                                                <span className="inline-flex rounded-md bg-[#F2EFE9] px-2.5 py-1 text-xs font-semibold text-[#1C1B18]">
                                                    {ROLE_LABEL[u.role] ?? u.role}
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3.5">
                                            <span className="inline-flex rounded-full bg-[#2E6F40]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#2E6F40]">
                                                Aktif
                                            </span>
                                        </td>
                                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                                            {isEditing ? (
                                                <div className="inline-flex items-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        disabled={savingRow}
                                                        onClick={() => saveRowEdit(u)}
                                                        className="px-2.5 py-1 text-xs font-medium bg-[#9A6B3F] hover:bg-[#7D5530] text-white rounded-md disabled:opacity-60 cursor-pointer"
                                                    >
                                                        {savingRow ? '...' : 'Simpan'}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setEditingRowId(null)}
                                                        className="px-2.5 py-1 text-xs font-medium bg-[#F2EFE9] hover:bg-[#EAE4D8] text-[#1C1B18] rounded-md cursor-pointer"
                                                    >
                                                        Batal
                                                    </button>
                                                </div>
                                            ) : (
                                                <div className="inline-flex items-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => startRowEdit(u)}
                                                        className="px-2.5 py-1 text-xs font-medium bg-[#F2EFE9] hover:bg-[#EAE4D8] text-[#1C1B18] rounded-md transition cursor-pointer"
                                                    >
                                                        Edit
                                                    </button>
                                                    {!isSelf && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDelete(u)}
                                                            aria-label={`Hapus ${u.name}`}
                                                            className="p-1.5 text-[#B42318] hover:bg-[#FCECEB] rounded-md transition cursor-pointer inline-flex align-middle"
                                                        >
                                                            <Trash2 className="h-3.5 w-3.5" />
                                                        </button>
                                                    )}
                                                </div>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
