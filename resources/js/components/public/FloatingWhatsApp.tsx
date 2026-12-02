import { MessageCircle } from 'lucide-react';

export function FloatingWhatsApp({ phone }: { phone?: string | null }) {
    const clean = (phone || '628112577800').replace(/[^\d]/g, '');
    const text = encodeURIComponent(
        'Halo Kemala Nawasena Residence, saya ingin berkonsultasi mengenai koleksi hunian dan jadwal kunjungan lokasi.',
    );

    return (
        <a
            href={`https://wa.me/${clean}?text=${text}`}
            target="_blank"
            rel="noreferrer"
            className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-[#1C1B18] px-4 py-3 text-[12px] font-semibold text-[#FAF8F4] shadow-lg transition hover:bg-[#9A6B3F]"
            aria-label="Konsultasi Cepat via WhatsApp"
        >
            <MessageCircle className="h-4 w-4" />
            <span>Konsultasi Cepat</span>
        </a>
    );
}
