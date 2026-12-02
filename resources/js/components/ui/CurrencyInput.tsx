import type { ChangeEvent } from 'react';
import { formatThousands } from '../../lib/api';

interface CurrencyInputProps {
    id?: string;
    name?: string;
    value: number;
    onChange: (value: number) => void;
    placeholder?: string;
    required?: boolean;
    className?: string;
}

export function CurrencyInput({
    id,
    name,
    value,
    onChange,
    placeholder = '0',
    required = false,
    className = '',
}: CurrencyInputProps) {
    const formatted = value > 0 ? formatThousands(value) : '';

    const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
        const digits = e.target.value.replace(/\D/g, '');
        const numeric = digits ? parseInt(digits, 10) : 0;
        onChange(Number.isFinite(numeric) ? numeric : 0);
    };

    return (
        <div className="relative flex items-center">
            <span className="pointer-events-none absolute left-3.5 text-[13px] font-semibold tracking-[-0.015em] text-slate-600">
                Rp
            </span>
            <input
                id={id}
                name={name}
                type="text"
                inputMode="numeric"
                required={required}
                value={formatted}
                onChange={handleChange}
                placeholder={placeholder}
                className={`w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-[14px] font-semibold tabular-nums tracking-[-0.015em] text-slate-900 placeholder:text-slate-500 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15 ${className}`}
            />
        </div>
    );
}
