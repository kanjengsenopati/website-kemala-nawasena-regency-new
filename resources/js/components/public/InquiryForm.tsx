import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { ApiError, publicApi } from '../../lib/api';
import { DEFAULT_LANDING_CONTENT } from '../../lib/landingContent';
import type { LandingContent } from '../../types/domain';

interface InquiryFormProps {
    clusterId?: number | null;
    unitTypeId?: number | null;
    defaultSubject?: string;
    compact?: boolean;
    content?: LandingContent['inquiry_form'];
}

export function InquiryForm({
    clusterId = null,
    unitTypeId = null,
    defaultSubject,
    compact = false,
    content,
}: InquiryFormProps) {
    const copy = content ?? DEFAULT_LANDING_CONTENT.inquiry_form;
    const resolvedDefaultSubject = defaultSubject ?? copy.default_subject;
    const [fullName, setFullName] = useState('');
    const [email, setEmail] = useState('');
    const [phone, setPhone] = useState('');
    const [visitDate, setVisitDate] = useState('');
    const [subject, setSubject] = useState(resolvedDefaultSubject);
    const [message, setMessage] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [successMsg, setSuccessMsg] = useState<string | null>(null);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    useEffect(() => {
        setSubject(resolvedDefaultSubject);
    }, [resolvedDefaultSubject]);

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        setSubmitting(true);
        setErrorMsg(null);
        setSuccessMsg(null);

        try {
            const res = await publicApi.submitInquiry({
                cluster_id: clusterId,
                unit_type_id: unitTypeId,
                full_name: fullName,
                email,
                phone,
                preferred_visit_date: visitDate || null,
                subject,
                message,
            });
            setSuccessMsg(res.message);
            setFullName('');
            setEmail('');
            setPhone('');
            setVisitDate('');
            setMessage('');
        } catch (err) {
            if (err instanceof ApiError) {
                const firstFieldErr = err.errors ? Object.values(err.errors).flat()[0] : null;
                setErrorMsg(firstFieldErr ?? err.message);
            } else {
                setErrorMsg('Gagal mengirim permintaan. Silakan coba kembali.');
            }
        } finally {
            setSubmitting(false);
        }
    };

    if (successMsg) {
        return (
            <div className="border border-[#9A7B4F] bg-[#F6F3EC] p-6 space-y-3" data-testid="inquiry-success">
                <div className="flex items-center gap-2.5 text-[#1C1B19]">
                    <CheckCircle2 className="h-5 w-5 text-emerald-700 shrink-0" />
                    <span className="font-editorial text-xl font-semibold">{copy.success_title}</span>
                </div>
                <p className="text-[14px] text-[#554F47]">{successMsg}</p>
                <button
                    type="button"
                    onClick={() => setSuccessMsg(null)}
                    className="border border-[#1C1B19] px-4 py-2 text-[12px] font-medium text-[#1C1B19] hover:bg-[#1C1B19] hover:text-[#F6F3EC] transition"
                >
                    {copy.success_reset_label}
                </button>
            </div>
        );
    }

    return (
        <form onSubmit={handleSubmit} className={compact ? 'space-y-4' : 'space-y-5'}>
            {errorMsg && (
                <div className="border border-red-300 bg-red-50 px-4 py-3 text-[13px] font-medium text-red-700">
                    {errorMsg}
                </div>
            )}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                    <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-[-0.015em] text-[#554F47]">
                        Nama Lengkap *
                    </label>
                    <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Nama lengkap Anda"
                        className="w-full border border-[#DDD5C7] bg-[#F6F3EC] px-3.5 py-2.5 text-[14px] text-[#1C1B19] placeholder:text-[#7D756A] focus:border-[#9A7B4F] focus:outline-none"
                    />
                </div>
                <div>
                    <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-[-0.015em] text-[#554F47]">
                        Email *
                    </label>
                    <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="nama@domain.com"
                        className="w-full border border-[#DDD5C7] bg-[#F6F3EC] px-3.5 py-2.5 text-[14px] text-[#1C1B19] placeholder:text-[#7D756A] focus:border-[#9A7B4F] focus:outline-none"
                    />
                </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                    <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-[-0.015em] text-[#554F47]">
                        Nomor Telepon / WhatsApp *
                    </label>
                    <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+62 812 ..."
                        className="w-full border border-[#DDD5C7] bg-[#F6F3EC] px-3.5 py-2.5 text-[14px] text-[#1C1B19] placeholder:text-[#7D756A] focus:border-[#9A7B4F] focus:outline-none"
                    />
                </div>
                <div>
                    <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-[-0.015em] text-[#554F47]">
                        Rencana Tanggal Kunjungan
                    </label>
                    <input
                        type="date"
                        value={visitDate}
                        onChange={(e) => setVisitDate(e.target.value)}
                        className="w-full border border-[#DDD5C7] bg-[#F6F3EC] px-3.5 py-2.5 text-[14px] text-[#1C1B19] focus:border-[#9A7B4F] focus:outline-none"
                    />
                </div>
            </div>

            <div>
                <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-[-0.015em] text-[#554F47]">
                    Subjek *
                </label>
                <input
                    type="text"
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full border border-[#DDD5C7] bg-[#F6F3EC] px-3.5 py-2.5 text-[14px] text-[#1C1B19] focus:border-[#9A7B4F] focus:outline-none"
                />
            </div>

            <div>
                <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-[-0.015em] text-[#554F47]">
                    Pesan / Kebutuhan Hunian *
                </label>
                <textarea
                    required
                    rows={compact ? 3 : 4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder={copy.message_placeholder}
                    className="w-full border border-[#DDD5C7] bg-[#F6F3EC] px-3.5 py-2.5 text-[14px] text-[#1C1B19] placeholder:text-[#7D756A] focus:border-[#9A7B4F] focus:outline-none"
                />
            </div>

            <button
                type="submit"
                disabled={submitting}
                className="w-full sm:w-auto bg-[#1C1B19] px-7 py-3 text-[13px] font-medium tracking-[-0.015em] text-[#F6F3EC] transition hover:bg-[#9A7B4F] disabled:opacity-50"
            >
                {submitting ? 'Mengirim Permintaan...' : copy.submit_label}
            </button>
        </form>
    );
}
