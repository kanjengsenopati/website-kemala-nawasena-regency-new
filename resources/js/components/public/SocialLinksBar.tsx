import { Mail } from 'lucide-react';
import type { CompanyProfile } from '../../types/domain';

interface SocialLinksBarProps {
    profile?: CompanyProfile | null;
    showEmail?: boolean;
    compact?: boolean;
}

interface SocialItem {
    key: string;
    label: string;
    url: string;
    icon: React.ReactNode;
}

export function getConfiguredSocials(profile?: CompanyProfile | null): SocialItem[] {
    if (!profile) return [];
    const list: SocialItem[] = [];

    if (profile.instagram_url?.trim()) {
        list.push({
            key: 'instagram',
            label: 'Instagram',
            url: profile.instagram_url.trim(),
            icon: (
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="2.5" y="2.5" width="19" height="19" rx="5" />
                    <circle cx="12" cy="12" r="4.2" />
                    <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
                </svg>
            ),
        });
    }

    if (profile.facebook_url?.trim()) {
        list.push({
            key: 'facebook',
            label: 'Facebook',
            url: profile.facebook_url.trim(),
            icon: (
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor">
                    <path d="M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.6-1.5h1.6V4.4c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.4-4 4.1v2.1H7.7v3h2.6V21h3.2z" />
                </svg>
            ),
        });
    }

    if (profile.tiktok_url?.trim()) {
        list.push({
            key: 'tiktok',
            label: 'TikTok',
            url: profile.tiktok_url.trim(),
            icon: (
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor">
                    <path d="M16.6 5.8A4.8 4.8 0 0 1 15.2 2h-3v13.1a2.7 2.7 0 1 1-1.9-2.6V9.4a5.7 5.7 0 1 0 4.9 5.7V8.7a7.8 7.8 0 0 0 4.5 1.4V7.2a4.8 4.8 0 0 1-3.1-1.4z" />
                </svg>
            ),
        });
    }

    if (profile.youtube_url?.trim()) {
        list.push({
            key: 'youtube',
            label: 'YouTube',
            url: profile.youtube_url.trim(),
            icon: (
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor">
                    <path d="M21.6 7.2a2.7 2.7 0 0 0-1.9-1.9C18 4.8 12 4.8 12 4.8s-6 0-7.7.5A2.7 2.7 0 0 0 2.4 7.2 28.4 28.4 0 0 0 2 12a28.4 28.4 0 0 0 .4 4.8 2.7 2.7 0 0 0 1.9 1.9c1.7.5 7.7.5 7.7.5s6 0 7.7-.5a2.7 2.7 0 0 0 1.9-1.9c.3-1.6.4-3.2.4-4.8s-.1-3.2-.4-4.8zM10 15.1V8.9l5.2 3.1-5.2 3.1z" />
                </svg>
            ),
        });
    }

    if (profile.linkedin_url?.trim()) {
        list.push({
            key: 'linkedin',
            label: 'LinkedIn',
            url: profile.linkedin_url.trim(),
            icon: (
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor">
                    <path d="M6.9 8.6H3.6V20h3.3V8.6zM5.2 3.4a1.9 1.9 0 1 0 0 3.8 1.9 1.9 0 0 0 0-3.8zM20.4 13.4c0-3.3-1.8-5.1-4.5-5.1-1.6 0-2.7.9-3.2 1.7V8.6H9.5V20h3.3v-6c0-1.6.9-2.6 2.2-2.6 1.3 0 2.1.8 2.1 2.6v6h3.3v-6.6z" />
                </svg>
            ),
        });
    }

    return list;
}

export function SocialLinksBar({ profile, showEmail = false, compact = false }: SocialLinksBarProps) {
    const socials = getConfiguredSocials(profile);
    const email = profile?.email?.trim();

    if (socials.length === 0 && (!showEmail || !email)) {
        return null;
    }

    return (
        <div className="space-y-2.5">
            {showEmail && email && (
                <a
                    href={`mailto:${email}`}
                    className="inline-flex max-w-full items-center gap-2 rounded-xl border border-[#E3DDD3] bg-white px-3 py-2 text-[12px] font-medium text-[#1C1B18] transition hover:border-[#9A6B3F] hover:text-[#9A6B3F]"
                >
                    <Mail className="h-3.5 w-3.5 shrink-0 text-[#9A6B3F]" />
                    <span className="truncate">{email}</span>
                </a>
            )}

            {socials.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                    {socials.map((item) => (
                        <a
                            key={item.key}
                            href={item.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={item.label}
                            aria-label={item.label}
                            className={`inline-flex items-center gap-1.5 rounded-xl border border-[#E3DDD3] bg-white text-[#1C1B18] transition hover:border-[#9A6B3F] hover:bg-[#9A6B3F] hover:text-[#FAF8F4] ${
                                compact ? 'p-2' : 'px-3 py-2 text-[12px] font-semibold'
                            }`}
                        >
                            {item.icon}
                            {!compact && <span>{item.label}</span>}
                        </a>
                    ))}
                </div>
            )}
        </div>
    );
}
