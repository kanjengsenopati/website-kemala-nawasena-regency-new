import type { ReactNode } from 'react';
import { formatRupiah } from '../../lib/api';

interface BaseProps {
    children: ReactNode;
    className?: string;
    title?: string;
}

function H1({ children, className = '', title }: BaseProps) {
    return (
        <h1
            title={title ?? (typeof children === 'string' ? children : undefined)}
            className={`text-[22px] font-bold tracking-[-0.03em] text-slate-900 ${className}`}
        >
            {children}
        </h1>
    );
}

function H2({ children, className = '', title }: BaseProps) {
    return (
        <h2
            title={title ?? (typeof children === 'string' ? children : undefined)}
            className={`text-[16px] font-semibold tracking-[-0.025em] text-slate-800 whitespace-nowrap truncate ${className}`}
        >
            {children}
        </h2>
    );
}

function Amount({
    value,
    children,
    className = '',
    negative = false,
}: {
    value?: number | string | null;
    children?: ReactNode;
    className?: string;
    negative?: boolean;
}) {
    return (
        <span
            className={`text-[18px] font-bold tracking-[-0.03em] tabular-nums whitespace-nowrap ${
                negative ? 'text-red-600' : 'text-emerald-600'
            } ${className}`}
        >
            {children ?? formatRupiah(value)}
        </span>
    );
}

function Label({ children, className = '', title }: BaseProps) {
    return (
        <span
            title={title ?? (typeof children === 'string' ? children : undefined)}
            className={`block text-[11px] font-bold uppercase tracking-[-0.015em] text-slate-600 whitespace-nowrap truncate ${className}`}
        >
            {children}
        </span>
    );
}

function Body({ children, className = '' }: BaseProps) {
    return (
        <p className={`text-[14px] font-medium tracking-[-0.015em] text-slate-700 leading-relaxed ${className}`}>
            {children}
        </p>
    );
}

function Caption({ children, className = '' }: BaseProps) {
    return (
        <span className={`text-[12px] font-medium not-italic tracking-[-0.015em] text-slate-600 ${className}`}>
            {children}
        </span>
    );
}

export const Text = { H1, H2, Amount, Label, Body, Caption };
