import { usePrivacy } from '@/contexts/PrivacyContext';
import { cn } from '@/lib/utils';

interface AmountDisplayProps {
    amount: number | string;
    currency?: string;
    className?: string;
    showSymbol?: boolean;
    sign?: '+' | '-' | '';
}

export default function AmountDisplay({
    amount,
    currency = 'IDR',
    className = '',
    showSymbol = true,
    sign = '',
}: AmountDisplayProps) {
    const { isPrivacyMode } = usePrivacy();

    const formattedAmount = Math.abs(Number(amount)).toLocaleString('id-ID');
    const symbol = currency === 'IDR' ? 'Rp' : currency;
    const prefix = sign ? `${sign} ` : '';

    if (isPrivacyMode) {
        return (
            <span className={cn('font-mono tabular-nums', className)}>
                {prefix}
                {showSymbol && `${symbol} `}••••••
            </span>
        );
    }

    return (
        <span className={cn('font-mono tabular-nums', className)}>
            {prefix}
            {showSymbol && `${symbol} `}
            {formattedAmount}
        </span>
    );
}
