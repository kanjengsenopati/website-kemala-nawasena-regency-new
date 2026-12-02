import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info, Trash2, XCircle } from 'lucide-react';

export interface ConfirmOptions {
    title: string;
    description: string;
    confirmLabel?: string;
    cancelLabel?: string;
    variant?: 'danger' | 'warning' | 'primary';
}

export interface NoticeOptions {
    variant: 'success' | 'error' | 'info';
    title: string;
    description: string;
    buttonLabel?: string;
    autoCloseMs?: number;
}

interface FeedbackContextValue {
    confirm: (options: ConfirmOptions) => Promise<boolean>;
    notify: (options: NoticeOptions) => Promise<void>;
}

const FeedbackContext = createContext<FeedbackContextValue | null>(null);

export function FeedbackProvider({ children }: { children: ReactNode }) {
    const [confirmState, setConfirmState] = useState<ConfirmOptions | null>(null);
    const [noticeState, setNoticeState] = useState<NoticeOptions | null>(null);

    const confirmResolver = useRef<((val: boolean) => void) | null>(null);
    const noticeResolver = useRef<(() => void) | null>(null);

    const confirm = useCallback((options: ConfirmOptions): Promise<boolean> => {
        return new Promise<boolean>((resolve) => {
            confirmResolver.current = resolve;
            setConfirmState(options);
        });
    }, []);

    const notify = useCallback((options: NoticeOptions): Promise<void> => {
        return new Promise<void>((resolve) => {
            noticeResolver.current = resolve;
            setNoticeState(options);
        });
    }, []);

    const closeConfirm = useCallback((result: boolean) => {
        setConfirmState(null);
        const fn = confirmResolver.current;
        confirmResolver.current = null;
        fn?.(result);
    }, []);

    const closeNotice = useCallback(() => {
        setNoticeState(null);
        const fn = noticeResolver.current;
        noticeResolver.current = null;
        fn?.();
    }, []);

    useEffect(() => {
        if (!confirmState && !noticeState) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                if (confirmState) closeConfirm(false);
                else if (noticeState) closeNotice();
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [confirmState, noticeState, closeConfirm, closeNotice]);

    useEffect(() => {
        if (!noticeState) return;
        const ms = noticeState.autoCloseMs ?? (noticeState.variant === 'success' ? 3200 : 0);
        if (ms <= 0) return;
        const timer = window.setTimeout(closeNotice, ms);
        return () => window.clearTimeout(timer);
    }, [noticeState, closeNotice]);

    const confirmVariant = confirmState?.variant ?? 'danger';

    return (
        <FeedbackContext.Provider value={{ confirm, notify }}>
            {children}

            {/* Premium Confirmation Modal — Warm Editorial Style */}
            {confirmState && (
                <div
                    className="fixed inset-0 z-[70] flex items-center justify-center bg-[#1C1B18]/55 p-5 backdrop-blur-sm"
                    onClick={() => closeConfirm(false)}
                    role="dialog"
                    aria-modal="true"
                >
                    <div
                        className="w-full max-w-md rounded-[24px] border border-[#E3DDD3] bg-[#FAF8F4] p-6 sm:p-7 text-center shadow-[0_24px_60px_rgb(28,27,24,0.28)] space-y-5"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div
                            className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full ring-8 ${
                                confirmVariant === 'danger'
                                    ? 'bg-[#FCECEB] text-[#B42318] ring-[#B42318]/10'
                                    : confirmVariant === 'warning'
                                      ? 'bg-[#9A6B3F]/15 text-[#9A6B3F] ring-[#9A6B3F]/10'
                                      : 'bg-[#1C1B18]/10 text-[#1C1B18] ring-[#1C1B18]/5'
                            }`}
                        >
                            {confirmVariant === 'danger' ? (
                                <Trash2 className="h-6 w-6" strokeWidth={2} />
                            ) : confirmVariant === 'warning' ? (
                                <AlertTriangle className="h-6 w-6" strokeWidth={2} />
                            ) : (
                                <Info className="h-6 w-6" strokeWidth={2} />
                            )}
                        </div>

                        <div className="space-y-2">
                            <h3 className="font-display text-2xl font-semibold tracking-tight text-[#1C1B18]">
                                {confirmState.title}
                            </h3>
                            <p className="text-[14px] font-medium leading-relaxed text-[#666159]">
                                {confirmState.description}
                            </p>
                        </div>

                        <div className="grid grid-cols-2 gap-3 pt-1">
                            <button
                                type="button"
                                onClick={() => closeConfirm(false)}
                                className="rounded-xl border border-[#E3DDD3] bg-white py-2.5 px-4 text-[13px] font-semibold text-[#524E46] hover:bg-[#F2EFE9] transition cursor-pointer"
                            >
                                {confirmState.cancelLabel ?? 'Batal'}
                            </button>
                            <button
                                type="button"
                                onClick={() => closeConfirm(true)}
                                className={`rounded-xl py-2.5 px-4 text-[13px] font-semibold text-white transition cursor-pointer ${
                                    confirmVariant === 'danger'
                                        ? 'bg-[#B42318] hover:bg-[#911B12]'
                                        : confirmVariant === 'warning'
                                          ? 'bg-[#9A6B3F] hover:bg-[#7D5530]'
                                          : 'bg-[#1C1B18] hover:bg-[#9A6B3F]'
                                }`}
                            >
                                {confirmState.confirmLabel ?? (confirmVariant === 'danger' ? 'Ya, Hapus Data' : 'Lanjutkan')}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Premium Notice Modal — Warm Editorial Style */}
            {noticeState && (
                <div
                    className="fixed inset-0 z-[75] flex items-center justify-center bg-[#1C1B18]/55 p-5 backdrop-blur-sm"
                    onClick={closeNotice}
                    role="dialog"
                    aria-modal="true"
                >
                    <div
                        className="w-full max-w-md rounded-[24px] border border-[#E3DDD3] bg-[#FAF8F4] p-6 sm:p-7 text-center shadow-[0_24px_60px_rgb(28,27,24,0.28)] space-y-5"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div
                            className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full ring-8 ${
                                noticeState.variant === 'success'
                                    ? 'bg-[#2E6F40]/15 text-[#2E6F40] ring-[#2E6F40]/10'
                                    : noticeState.variant === 'error'
                                      ? 'bg-[#FCECEB] text-[#B42318] ring-[#B42318]/10'
                                      : 'bg-[#9A6B3F]/15 text-[#9A6B3F] ring-[#9A6B3F]/10'
                            }`}
                        >
                            {noticeState.variant === 'success' ? (
                                <CheckCircle2 className="h-7 w-7" strokeWidth={2} />
                            ) : noticeState.variant === 'error' ? (
                                <XCircle className="h-7 w-7" strokeWidth={2} />
                            ) : (
                                <Info className="h-7 w-7" strokeWidth={2} />
                            )}
                        </div>

                        <div className="space-y-2">
                            <h3 className="font-display text-2xl font-semibold tracking-tight text-[#1C1B18]">
                                {noticeState.title}
                            </h3>
                            <p className="text-[14px] font-medium leading-relaxed text-[#666159]">
                                {noticeState.description}
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={closeNotice}
                            className={`w-full rounded-xl py-2.5 px-5 text-[13px] font-semibold text-white transition cursor-pointer ${
                                noticeState.variant === 'error'
                                    ? 'bg-[#1C1B18] hover:bg-[#33312C]'
                                    : 'bg-[#9A6B3F] hover:bg-[#7D5530]'
                            }`}
                        >
                            {noticeState.buttonLabel ?? (noticeState.variant === 'error' ? 'Tutup' : 'Selesai')}
                        </button>
                    </div>
                </div>
            )}
        </FeedbackContext.Provider>
    );
}

export function useFeedback(): FeedbackContextValue {
    const ctx = useContext(FeedbackContext);
    if (!ctx) {
        throw new Error('useFeedback must be used within FeedbackProvider');
    }
    return ctx;
}
