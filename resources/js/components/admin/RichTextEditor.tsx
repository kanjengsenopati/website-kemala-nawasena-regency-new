import { useEffect, useRef, useState } from 'react';
import {
    AlignCenter,
    AlignLeft,
    AlignRight,
    Bold,
    Code2,
    Eraser,
    Heading2,
    Heading3,
    ImagePlus,
    Italic,
    Link2,
    List,
    ListOrdered,
    Pilcrow,
    Quote,
    Redo2,
    Underline,
    Undo2,
} from 'lucide-react';
import { resolveAssetUrl } from '../../lib/api';

interface RichTextEditorProps {
    value: string;
    onChange: (html: string) => void;
    onUploadInlineImage?: (file: File) => Promise<string | null>;
    placeholder?: string;
}

const ALLOWED_TAGS = new Set([
    'P',
    'BR',
    'STRONG',
    'B',
    'EM',
    'I',
    'U',
    'S',
    'H2',
    'H3',
    'H4',
    'UL',
    'OL',
    'LI',
    'BLOCKQUOTE',
    'A',
    'IMG',
    'DIV',
    'SPAN',
    'HR',
]);

/**
 * Strips HTML markup into plain text for accurate word count & required-field validation.
 */
export function stripHtmlToText(input: string): string {
    if (!input) return '';
    return input
        .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, ' ')
        .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&nbsp;/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

/**
 * Detects whether stored article body contains HTML tags (vs legacy plain-text).
 */
export function isRichHtml(input: string): boolean {
    return /<\/?(p|h2|h3|h4|ul|ol|li|strong|b|em|i|u|blockquote|a|img|div|br)\b/i.test(input);
}

/**
 * Converts legacy plain-text article bodies into semantic <p> paragraphs for WYSIWYG editing.
 */
export function ensureEditableHtml(input: string): string {
    const trimmed = (input ?? '').trim();
    if (!trimmed) return '';
    if (isRichHtml(trimmed)) return trimmed;
    return trimmed
        .split(/\n{2,}/)
        .map((para) => `<p>${para.replace(/\n/g, '<br>')}</p>`)
        .join('');
}

/**
 * Lightweight DOM-based HTML sanitizer safe for public article rendering.
 */
export function sanitizeArticleHtml(dirty: string): string {
    if (!dirty) return '';
    if (typeof window === 'undefined' || typeof DOMParser === 'undefined') {
        return dirty.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '');
    }

    const doc = new DOMParser().parseFromString(dirty, 'text/html');
    const cleanNode = (node: Node) => {
        const children = Array.from(node.childNodes);
        for (const child of children) {
            if (child.nodeType === Node.ELEMENT_NODE) {
                const el = child as HTMLElement;
                const tag = el.tagName.toUpperCase();

                if (!ALLOWED_TAGS.has(tag)) {
                    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'IFRAME' || tag === 'OBJECT' || tag === 'EMBED') {
                        el.remove();
                        continue;
                    }
                    // Unwrap disallowed formatting wrappers while keeping inner text
                    while (el.firstChild) {
                        node.insertBefore(el.firstChild, el);
                    }
                    el.remove();
                    continue;
                }

                // Strip dangerous attributes & event handlers
                for (const attr of Array.from(el.attributes)) {
                    const name = attr.name.toLowerCase();
                    const val = attr.value.trim();
                    if (name.startsWith('on')) {
                        el.removeAttribute(attr.name);
                        continue;
                    }
                    if (tag === 'A' && (name === 'href' || name === 'target' || name === 'rel')) {
                        if (name === 'href' && !/^(https?:|mailto:|tel:|\/)/i.test(val)) {
                            el.removeAttribute(attr.name);
                        }
                        continue;
                    }
                    if (tag === 'IMG' && (name === 'src' || name === 'alt')) {
                        if (name === 'src' && !/^(https?:|\/)/i.test(val)) {
                            el.removeAttribute(attr.name);
                        }
                        continue;
                    }
                    if (name === 'style') {
                        // Allow only safe text-align styles from WYSIWYG alignment buttons
                        const alignMatch = val.match(/text-align\s*:\s*(left|center|right|justify)/i);
                        if (alignMatch) {
                            el.setAttribute('style', `text-align:${alignMatch[1].toLowerCase()}`);
                        } else {
                            el.removeAttribute('style');
                        }
                        continue;
                    }
                    el.removeAttribute(attr.name);
                }

                if (tag === 'A') {
                    el.setAttribute('target', '_blank');
                    el.setAttribute('rel', 'noopener noreferrer');
                }

                cleanNode(el);
            }
        }
    };

    cleanNode(doc.body);
    return doc.body.innerHTML;
}

export function RichTextEditor({
    value,
    onChange,
    onUploadInlineImage,
    placeholder = 'Tulis isi artikel lengkap di sini...',
}: RichTextEditorProps) {
    const editorRef = useRef<HTMLDivElement | null>(null);
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const [htmlMode, setHtmlMode] = useState(false);
    const [uploadingInline, setUploadingInline] = useState(false);
    const lastExternalValueRef = useRef<string>('');

    // Sync external value changes (e.g. when clicking Edit on a different article)
    useEffect(() => {
        if (htmlMode) return;
        const el = editorRef.current;
        if (!el) return;
        const normalized = ensureEditableHtml(value);
        if (value !== lastExternalValueRef.current && el.innerHTML !== normalized) {
            el.innerHTML = normalized;
            lastExternalValueRef.current = value;
        }
    }, [value, htmlMode]);

    const emitChange = () => {
        const el = editorRef.current;
        if (!el) return;
        const html = el.innerHTML;
        lastExternalValueRef.current = html;
        onChange(html);
    };

    const runCmd = (command: string, commandVal?: string) => {
        if (htmlMode) return;
        editorRef.current?.focus();
        document.execCommand(command, false, commandVal);
        emitChange();
    };

    const handleInsertLink = () => {
        if (htmlMode) return;
        const url = window.prompt('Masukkan URL tautan (https://...):', 'https://');
        if (!url) return;
        const safeUrl = url.trim();
        if (!/^(https?:|mailto:|tel:|\/)/i.test(safeUrl)) return;
        runCmd('createLink', safeUrl);
    };

    const handleInlineImageFile = async (file: File | undefined) => {
        if (!file || !onUploadInlineImage) return;
        setUploadingInline(true);
        try {
            const url = await onUploadInlineImage(file);
            if (url) {
                const resolved = resolveAssetUrl(url);
                editorRef.current?.focus();
                document.execCommand(
                    'insertHTML',
                    false,
                    `<p><img src="${resolved}" alt="${file.name.replace(/"/g, '')}" /></p>`
                );
                emitChange();
            }
        } finally {
            setUploadingInline(false);
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    const toggleHtmlMode = () => {
        if (htmlMode) {
            setHtmlMode(false);
            window.setTimeout(() => {
                if (editorRef.current) {
                    editorRef.current.innerHTML = ensureEditableHtml(value);
                    lastExternalValueRef.current = value;
                }
            }, 0);
        } else {
            setHtmlMode(true);
        }
    };

    const btnCls =
        'inline-flex h-7 min-w-7 items-center justify-center rounded-md px-1.5 text-[#334155] hover:bg-[#EAE4D8] hover:text-[#1C1B18] transition cursor-pointer disabled:opacity-40';

    return (
        <div className="overflow-hidden rounded-xl border border-[#E3DDD3] bg-white focus-within:border-[#9A6B3F] transition">
            {/* Editorial WYSIWYG Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-[#E3DDD3] bg-[#FAF8F4] px-2 py-1.5">
                <div className="flex flex-wrap items-center gap-0.5">
                    <button type="button" disabled={htmlMode} onClick={() => runCmd('formatBlock', 'P')} title="Paragraf" className={btnCls}>
                        <Pilcrow className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" disabled={htmlMode} onClick={() => runCmd('formatBlock', 'H2')} title="Judul Bagian (H2)" className={btnCls}>
                        <Heading2 className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" disabled={htmlMode} onClick={() => runCmd('formatBlock', 'H3')} title="Subjudul (H3)" className={btnCls}>
                        <Heading3 className="h-3.5 w-3.5" />
                    </button>

                    <span className="mx-1 h-4 w-px bg-[#E3DDD3]" />

                    <button type="button" disabled={htmlMode} onClick={() => runCmd('bold')} title="Tebal (Ctrl+B)" className={btnCls}>
                        <Bold className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" disabled={htmlMode} onClick={() => runCmd('italic')} title="Miring (Ctrl+I)" className={btnCls}>
                        <Italic className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" disabled={htmlMode} onClick={() => runCmd('underline')} title="Garis Bawah (Ctrl+U)" className={btnCls}>
                        <Underline className="h-3.5 w-3.5" />
                    </button>

                    <span className="mx-1 h-4 w-px bg-[#E3DDD3]" />

                    <button type="button" disabled={htmlMode} onClick={() => runCmd('insertUnorderedList')} title="Daftar Poin" className={btnCls}>
                        <List className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" disabled={htmlMode} onClick={() => runCmd('insertOrderedList')} title="Daftar Bernomor" className={btnCls}>
                        <ListOrdered className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" disabled={htmlMode} onClick={() => runCmd('formatBlock', 'BLOCKQUOTE')} title="Kutipan" className={btnCls}>
                        <Quote className="h-3.5 w-3.5" />
                    </button>

                    <span className="mx-1 h-4 w-px bg-[#E3DDD3]" />

                    <button type="button" disabled={htmlMode} onClick={() => runCmd('justifyLeft')} title="Rata Kiri" className={btnCls}>
                        <AlignLeft className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" disabled={htmlMode} onClick={() => runCmd('justifyCenter')} title="Rata Tengah" className={btnCls}>
                        <AlignCenter className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" disabled={htmlMode} onClick={() => runCmd('justifyRight')} title="Rata Kanan" className={btnCls}>
                        <AlignRight className="h-3.5 w-3.5" />
                    </button>

                    <span className="mx-1 h-4 w-px bg-[#E3DDD3]" />

                    <button type="button" disabled={htmlMode} onClick={handleInsertLink} title="Sisipkan Tautan" className={btnCls}>
                        <Link2 className="h-3.5 w-3.5" />
                    </button>
                    {onUploadInlineImage && (
                        <>
                            <button
                                type="button"
                                disabled={htmlMode || uploadingInline}
                                onClick={() => fileInputRef.current?.click()}
                                title="Sisipkan Gambar Inline"
                                className={btnCls}
                            >
                                <ImagePlus className="h-3.5 w-3.5" />
                            </button>
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => void handleInlineImageFile(e.target.files?.[0])}
                            />
                        </>
                    )}
                    <button type="button" disabled={htmlMode} onClick={() => runCmd('removeFormat')} title="Bersihkan Format" className={btnCls}>
                        <Eraser className="h-3.5 w-3.5" />
                    </button>

                    <span className="mx-1 h-4 w-px bg-[#E3DDD3]" />

                    <button type="button" disabled={htmlMode} onClick={() => runCmd('undo')} title="Urungkan" className={btnCls}>
                        <Undo2 className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" disabled={htmlMode} onClick={() => runCmd('redo')} title="Ulangi" className={btnCls}>
                        <Redo2 className="h-3.5 w-3.5" />
                    </button>
                </div>

                <button
                    type="button"
                    onClick={toggleHtmlMode}
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition cursor-pointer ${
                        htmlMode
                            ? 'bg-[#1C1B18] text-[#FAF8F4]'
                            : 'border border-[#E3DDD3] bg-white text-[#524E46] hover:text-[#1C1B18]'
                    }`}
                >
                    <Code2 className="h-3.5 w-3.5" />
                    {htmlMode ? 'Visual' : 'HTML'}
                </button>
            </div>

            {uploadingInline && (
                <div className="border-b border-[#E3DDD3] bg-[#FAF8F4] px-3 py-1 text-[11px] font-medium text-[#9A6B3F]">
                    Mengunggah gambar inline...
                </div>
            )}

            {htmlMode ? (
                <textarea
                    value={value}
                    onChange={(e) => {
                        lastExternalValueRef.current = e.target.value;
                        onChange(e.target.value);
                    }}
                    rows={10}
                    placeholder="<p>Tulis markup HTML artikel...</p>"
                    className="w-full min-h-[240px] resize-y bg-[#1C1B18] p-3.5 font-mono-tech text-[12px] leading-relaxed text-[#FAF8F4] focus:outline-none"
                />
            ) : (
                <div
                    ref={editorRef}
                    contentEditable
                    suppressContentEditableWarning
                    onInput={emitChange}
                    onBlur={emitChange}
                    data-placeholder={placeholder}
                    className="min-h-[240px] max-h-[420px] overflow-y-auto px-4 py-3 text-[14px] leading-relaxed text-[#1C1B18] focus:outline-none [&:empty:before]:content-[attr(data-placeholder)] [&:empty:before]:text-[#64748B] [&_h2]:mt-3 [&_h2]:mb-1.5 [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:mt-2.5 [&_h3]:mb-1 [&_h3]:font-display [&_h3]:text-lg [&_h3]:font-semibold [&_p]:mb-2 [&_ul]:mb-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:mb-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_blockquote]:my-2 [&_blockquote]:border-l-3 [&_blockquote]:border-[#9A6B3F] [&_blockquote]:bg-[#FAF8F4] [&_blockquote]:px-3 [&_blockquote]:py-1.5 [&_blockquote]:italic [&_a]:text-[#9A6B3F] [&_a]:underline [&_img]:my-2 [&_img]:max-h-64 [&_img]:rounded-xl [&_img]:border [&_img]:border-[#E3DDD3] [&_img]:object-cover"
                />
            )}
        </div>
    );
}
