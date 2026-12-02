import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useFeedback } from '../../context/FeedbackContext';
import { ApiError } from '../../lib/api';

export function LoginPage() {
    const { user, login } = useAuth();
    const { notify } = useFeedback();
    const navigate = useNavigate();

    const [email, setEmail] = useState('admin@kemalanawasena.id');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [forgotMode, setForgotMode] = useState(false);
    const [recoveryEmail, setRecoveryEmail] = useState('admin@kemalanawasena.id');
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    if (user) {
        return <Navigate to="/admin" replace />;
    }

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        setSubmitting(true);
        setError(null);
        try {
            await login(email, password);
            navigate('/admin', { replace: true });
        } catch (err) {
            setError(err instanceof ApiError ? err.message : 'Email atau kata sandi tidak valid.');
        } finally {
            setSubmitting(false);
        }
    };

    const handleRecovery = (e: FormEvent) => {
        e.preventDefault();
        void notify({
            variant: 'info',
            title: 'Instruksi Pemulihan Dicatat',
            description: `Permintaan atur ulang kata sandi untuk ${recoveryEmail} telah dicatat. Hubungi administrator sistem utama untuk reset kredensial lokal.`,
            buttonLabel: 'Mengerti',
        });
        setForgotMode(false);
    };

    return (
        <div className="min-h-screen bg-[#FAF8F4] text-[#1C1B18] grid grid-cols-1 lg:grid-cols-12">
            {/* Left Decorative Architectural Panel (#1C1B18) */}
            <div className="relative lg:col-span-6 min-h-[300px] lg:min-h-screen bg-[#1C1B18] text-[#FAF8F4] flex flex-col justify-between p-6 sm:p-10 lg:p-14 overflow-hidden">
                <img
                    src="/assets/production/hero-entrance.jpeg"
                    alt="Arsitektur kawasan Kemala Nawasena Residence"
                    className="absolute inset-0 h-full w-full object-cover opacity-30"
                />
                <div className="absolute inset-0 bg-gradient-to-b from-[#1C1B18]/80 via-[#1C1B18]/65 to-[#1C1B18]/92" />

                {/* Top Brand + Back to Site */}
                <div className="relative z-10 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 border border-white/15 p-1.5 backdrop-blur-sm">
                            <img
                                src="/assets/production/logo-kemala.png"
                                alt="Logo"
                                className="h-full w-full object-contain"
                            />
                        </div>
                        <div className="min-w-0">
                            <div className="font-display text-lg font-semibold leading-tight truncate">
                                Kemala Nawasena Residence
                            </div>
                            <div className="font-mono-tech text-[10px] uppercase text-[#D6C2A8]">
                                Portal Admin
                            </div>
                        </div>
                    </div>

                    <Link
                        to="/"
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-[12px] font-semibold text-[#E5DFD5] transition hover:bg-white/10"
                    >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        Lihat Situs
                    </Link>
                </div>

                {/* Center Editorial Hero Copy */}
                <div className="relative z-10 my-10 lg:my-0 max-w-lg space-y-4">
                    <div className="font-mono-tech text-[11px] uppercase text-[#D6C2A8]">
                        Sistem Manajemen Properti & Prospek
                    </div>
                    <h1 className="font-display text-4xl md:text-5xl font-semibold leading-[1.08] tracking-tight text-[#FAF8F4]">
                        Pusat Kendali Konten & Kolaborasi Tim Pengembang
                    </h1>
                    <p className="text-[14px] leading-relaxed text-[#E5DFD5]/85">
                        Kelola koleksi tipe rumah, tur virtual 360°, galeri kawasan, jurnal proyek, titik peta interaktif, dan prospek kunjungan dalam satu ruang kerja editorial.
                    </p>
                </div>

                {/* Bottom 3 Numbered Pillars */}
                <div className="relative z-10 grid grid-cols-3 gap-4 border-t border-white/15 pt-6">
                    <div>
                        <div className="font-mono-tech text-[11px] text-[#D6C2A8]">01. Akses Privat</div>
                        <div className="mt-0.5 text-[12px] text-[#E5DFD5]/80">Khusus Email Terdaftar</div>
                    </div>
                    <div>
                        <div className="font-mono-tech text-[11px] text-[#D6C2A8]">02. Data Aman</div>
                        <div className="mt-0.5 text-[12px] text-[#E5DFD5]/80">SQLite & Sanctum Auth</div>
                    </div>
                    <div>
                        <div className="font-mono-tech text-[11px] text-[#D6C2A8]">03. Real-Time</div>
                        <div className="mt-0.5 text-[12px] text-[#E5DFD5]/80">Sinkronisasi Instan</div>
                    </div>
                </div>
            </div>

            {/* Right Warm Alabaster Auth Panel (#FAF8F4) */}
            <div className="lg:col-span-6 flex items-center justify-center px-6 py-12 sm:px-10">
                <div className="w-full max-w-[448px] space-y-7">
                    {!forgotMode ? (
                        <>
                            <div className="space-y-2">
                                <h2 className="font-display text-3xl md:text-4xl font-semibold tracking-tight text-[#1C1B18]">
                                    Masuk ke Ruang Pengelola
                                </h2>
                                <p className="text-[14px] leading-relaxed text-[#666159]">
                                    Akses khusus tim pengelola. Masukkan email dan kata sandi resmi Anda.
                                </p>
                            </div>

                            {error && (
                                <div className="rounded-xl border border-[#B42318]/25 bg-[#FCECEB] px-4 py-3 text-[13px] font-semibold text-[#B42318]">
                                    {error}
                                </div>
                            )}

                            <form onSubmit={handleSubmit} className="space-y-5">
                                <div className="space-y-1.5">
                                    <label htmlFor="email" className="block text-[13px] font-medium text-[#1C1B18]">
                                        Alamat Email Admin / Staf
                                    </label>
                                    <div className="relative">
                                        <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8B857B]" />
                                        <input
                                            id="email"
                                            type="email"
                                            required
                                            value={email}
                                            onChange={(e) => setEmail(e.target.value)}
                                            placeholder="admin@kemalanawasena.id"
                                            className="w-full rounded-xl border border-[#E3DDD3] bg-white py-3 pl-10 pr-4 text-[14px] text-[#1C1B18] placeholder:text-[#8B857B] focus:border-[#9A6B3F] focus:outline-none focus:ring-2 focus:ring-[#9A6B3F]/15"
                                        />
                                    </div>
                                </div>

                                <div className="space-y-1.5">
                                    <div className="flex items-center justify-between">
                                        <label htmlFor="password" className="block text-[13px] font-medium text-[#1C1B18]">
                                            Kata Sandi
                                        </label>
                                        <button
                                            type="button"
                                            onClick={() => setForgotMode(true)}
                                            className="text-[12px] font-semibold text-[#9A6B3F] hover:text-[#7D5530] hover:underline cursor-pointer"
                                        >
                                            Lupa kata sandi?
                                        </button>
                                    </div>
                                    <div className="relative">
                                        <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8B857B]" />
                                        <input
                                            id="password"
                                            type={showPassword ? 'text' : 'password'}
                                            required
                                            value={password}
                                            onChange={(e) => setPassword(e.target.value)}
                                            placeholder="Masukkan kata sandi Anda"
                                            className="w-full rounded-xl border border-[#E3DDD3] bg-white py-3 pl-10 pr-11 text-[14px] text-[#1C1B18] placeholder:text-[#8B857B] focus:border-[#9A6B3F] focus:outline-none focus:ring-2 focus:ring-[#9A6B3F]/15"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword((v) => !v)}
                                            aria-label={showPassword ? 'Sembunyikan sandi' : 'Lihat sandi'}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[#666159] hover:text-[#1C1B18] cursor-pointer"
                                        >
                                            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                        </button>
                                    </div>
                                </div>

                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="w-full rounded-xl bg-[#9A6B3F] py-3 px-5 text-[14px] font-semibold text-white transition hover:bg-[#7D5530] disabled:opacity-50 cursor-pointer"
                                >
                                    {submitting ? 'Memverifikasi Sesi...' : 'Masuk ke Panel Admin'}
                                </button>
                            </form>

                            <div className="flex items-center justify-between border-t border-[#E3DDD3] pt-5 text-[12px] text-[#666159]">
                                <span>Kredensial lokal: <span className="font-mono-tech text-[#1C1B18]">admin@kemalanawasena.id</span></span>
                                <span className="font-mono-tech text-[#9A6B3F]">Sanctum</span>
                            </div>
                        </>
                    ) : (
                        <div className="space-y-6">
                            <div className="space-y-2">
                                <h2 className="font-display text-3xl md:text-4xl font-semibold tracking-tight text-[#1C1B18]">
                                    Atur Ulang Kata Sandi
                                </h2>
                                <p className="text-[14px] leading-relaxed text-[#666159]">
                                    Masukkan alamat email pengelola yang terdaftar untuk menerima panduan pemulihan akses.
                                </p>
                            </div>

                            <form onSubmit={handleRecovery} className="space-y-4">
                                <div className="space-y-1.5">
                                    <label htmlFor="recovery-email" className="block text-[13px] font-medium text-[#1C1B18]">
                                        Email Terdaftar
                                    </label>
                                    <div className="relative">
                                        <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8B857B]" />
                                        <input
                                            id="recovery-email"
                                            type="email"
                                            required
                                            value={recoveryEmail}
                                            onChange={(e) => setRecoveryEmail(e.target.value)}
                                            className="w-full rounded-xl border border-[#E3DDD3] bg-white py-3 pl-10 pr-4 text-[14px] text-[#1C1B18] focus:border-[#9A6B3F] focus:outline-none focus:ring-2 focus:ring-[#9A6B3F]/15"
                                        />
                                    </div>
                                </div>
                                <button
                                    type="submit"
                                    className="w-full rounded-xl bg-[#9A6B3F] py-3 px-5 text-[14px] font-semibold text-white transition hover:bg-[#7D5530] cursor-pointer"
                                >
                                    Kirim Instruksi Pemulihan
                                </button>
                            </form>

                            <button
                                type="button"
                                onClick={() => setForgotMode(false)}
                                className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#9A6B3F] hover:text-[#7D5530] cursor-pointer"
                            >
                                <ArrowLeft className="h-4 w-4" />
                                Kembali ke Form Masuk
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
