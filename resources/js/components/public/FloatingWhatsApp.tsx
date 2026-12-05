import { MessageCircle } from 'lucide-react';
import { DEFAULT_LANDING_CONTENT, interpolateTemplate } from '../../lib/landingContent';

export function FloatingWhatsApp({
    phone,
    brandName,
    label,
    messageTemplate,
}: {
    phone?: string | null;
    brandName?: string | null;
    label?: string;
    messageTemplate?: string;
}) {
    const clean = (phone || '628112577800').replace(/[^\d]/g, '');
    const btnLabel = label || DEFAULT_LANDING_CONTENT.floating_wa.label;
    const rawMsg = interpolateTemplate(
        messageTemplate || DEFAULT_LANDING_CONTENT.floating_wa.message_template,
        { brand: brandName || 'Kemala Nawasena Residence' },
    );
    const text = encodeURIComponent(rawMsg);

    return (
        <a
            href={`https://wa.me/${clean}?text=${text}`}
            target="_blank"
            rel="noreferrer"
            className="fixed bottom-5 right-5 z-40 hidden lg:inline-flex items-center gap-2 rounded-full bg-[#1C1B18] px-4 py-3 text-[12px] font-semibold text-[#FAF8F4] shadow-lg transition hover:bg-[#9A6B3F]"
            aria-label={`${btnLabel} via WhatsApp`}
        >
            <MessageCircle className="h-4 w-4" />
            <span>{btnLabel}</span>
        </a>
    );
}
