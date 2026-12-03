import { useEffect, useState } from 'react';
import { Clock, Mail, MapPin, Phone } from 'lucide-react';
import { publicApi } from '../../lib/api';
import type { CompanyProfile } from '../../types/domain';
import { InquiryForm } from '../../components/public/InquiryForm';

export function ContactPage() {
    const [profile, setProfile] = useState<CompanyProfile | null>(null);

    useEffect(() => {
        publicApi.getProfile().then(setProfile).catch(() => {});
    }, []);

    return (
        <div className="mx-auto max-w-7xl px-5 py-14 lg:px-10 lg:py-20 space-y-12">
            <header className="max-w-3xl space-y-3 border-b border-[#DDD5C7] pb-10">
                <span className="inline-flex items-center rounded-full bg-[#9A6B3F]/12 px-3 py-1 text-[12px] font-semibold uppercase tracking-[-0.015em] text-[#9A6B3F]">
                    Kontak &amp; Private Viewing
                </span>
                <h1 className="font-display text-[32px] sm:text-[40px] font-extrabold leading-[1.15] tracking-[-0.025em] text-[#1C1B18]">
                    Hubungi Konsultan Privat Kami
                </h1>
                <p className="text-[15px] leading-[1.65] text-[#524E46]">
                    Jadwalkan kunjungan langsung ke Marketing Gallery Kemala Nawasena Residence atau kirimkan pertanyaan mengenai ketersediaan unit, skema pembiayaan, dan masterplan.
                </p>
            </header>

            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
                <div className="lg:col-span-5 space-y-6">
                    <div className="border border-[#DDD5C7] bg-[#EFEAE0]/70 p-7 space-y-5">
                        <div className="flex items-start gap-3">
                            <MapPin className="h-5 w-5 text-[#9A7B4F] shrink-0 mt-0.5" />
                            <div>
                                <div className="text-[11px] font-bold uppercase text-[#9A7B4F]">Marketing Gallery</div>
                                <p className="mt-1 text-[14px] text-[#1C1B19]">
                                    {profile?.marketing_gallery_address ?? profile?.office_address ?? 'Memuat alamat...'}
                                </p>
                            </div>
                        </div>

                        {profile?.office_address && profile.office_address !== profile.marketing_gallery_address && (
                            <div className="flex items-start gap-3 border-t border-[#DDD5C7] pt-4">
                                <MapPin className="h-5 w-5 text-[#9A7B4F] shrink-0 mt-0.5" />
                                <div>
                                    <div className="text-[11px] font-bold uppercase text-[#9A7B4F]">Kantor Pusat</div>
                                    <p className="mt-1 text-[14px] text-[#1C1B19]">{profile.office_address}</p>
                                </div>
                            </div>
                        )}

                        <div className="flex items-start gap-3 border-t border-[#DDD5C7] pt-4">
                            <Clock className="h-5 w-5 text-[#9A7B4F] shrink-0 mt-0.5" />
                            <div>
                                <div className="text-[11px] font-bold uppercase text-[#9A7B4F]">Jam Operasional</div>
                                <p className="mt-1 text-[14px] text-[#1C1B19]">
                                    {profile?.marketing_hours ?? 'Senin – Minggu, 09.00 – 17.30 WIB'}
                                </p>
                            </div>
                        </div>

                        <div className="flex items-start gap-3 border-t border-[#DDD5C7] pt-4">
                            <Phone className="h-5 w-5 text-[#9A7B4F] shrink-0 mt-0.5" />
                            <div>
                                <div className="text-[11px] font-bold uppercase text-[#9A7B4F]">Telepon & WhatsApp</div>
                                <p className="mt-1 text-[14px] font-medium text-[#1C1B19]">{profile?.phone ?? '-'}</p>
                                {profile?.whatsapp && (
                                    <p className="text-[13px] text-[#554F47]">WhatsApp: {profile.whatsapp}</p>
                                )}
                            </div>
                        </div>

                        <div className="flex items-start gap-3 border-t border-[#DDD5C7] pt-4">
                            <Mail className="h-5 w-5 text-[#9A7B4F] shrink-0 mt-0.5" />
                            <div>
                                <div className="text-[11px] font-bold uppercase text-[#9A7B4F]">Email Resmi</div>
                                <p className="mt-1 text-[14px] font-medium text-[#1C1B19]">{profile?.email ?? '-'}</p>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="lg:col-span-7 border border-[#DDD5C7] bg-[#F6F3EC] p-6 sm:p-8">
                    <InquiryForm />
                </div>
            </div>
        </div>
    );
}
