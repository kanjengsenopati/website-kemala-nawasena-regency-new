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
                className={`w-full rounded-xl border border-[#E3DDD3] bg-white py-2.5 pl-10 pr-3.5 text-[14px] font-semibold tabular-nums tracking-[-0.015em] text-[#1C1B18] placeholder:text-[#64748B] focus:border-[#9A6B3F] focus:outline-none focus:ring-2 focus:ring-[#9A6B3F]/15 ${className}`}
            />
        </div>
    );
}
