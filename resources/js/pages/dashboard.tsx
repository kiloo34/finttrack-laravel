import { Head, Link } from '@inertiajs/react';
import { format } from 'date-fns';
import {
    ArrowDown,
    ArrowUp,
    CheckCircle2,
    Eye,
    EyeOff,
    Plus,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import AmountDisplay from '@/components/AmountDisplay';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import axios from '@/lib/axios';
import { dashboard } from '@/routes';
import type { Account, Transaction } from '@/types/finance';

export default function Dashboard() {
    const [accounts, setAccounts] = useState<Account[]>([]);
    const [transactions, setTransactions] = useState<Transaction[]>([]);
    const [todayIncome, setTodayIncome] = useState(0);
    const [todayExpense, setTodayExpense] = useState(0);
    const [isLoading, setIsLoading] = useState(true);
    const [accountSortOrder, setAccountSortOrder] = useState<'desc' | 'asc'>(
        'desc',
    );
    const [confirmTransaction, setConfirmTransaction] =
        useState<Transaction | null>(null);
    const [confirmAmount, setConfirmAmount] = useState<string>('');
    const [isNetWorthHidden, setIsNetWorthHidden] = useState(
        () =>
            typeof window !== 'undefined' &&
            localStorage.getItem('hideNetWorth') === 'true',
    );

    useEffect(() => {
        if (typeof window !== 'undefined') {
            localStorage.setItem('hideNetWorth', isNetWorthHidden.toString());
        }
    }, [isNetWorthHidden]);

    const handleConfirmSubmit = async () => {
        if (!confirmTransaction) {
            return;
        }

        try {
            await axios.put(`/transactions/${confirmTransaction.id}`, {
                ...confirmTransaction,
                amount: confirmAmount
                    ? Number(confirmAmount)
                    : confirmTransaction.amount,
                status: 'completed',
            });
            toast.success('Transaction confirmed');
            window.location.reload();
        } catch (error) {
            console.error('Failed to confirm transaction', error);
            toast.error('Failed to confirm transaction');
        }
    };

    useEffect(() => {
        const fetchData = async () => {
            try {
                const today = format(new Date(), 'yyyy-MM-dd');
                const [accountsRes, transactionsRes, summaryRes] =
                    await Promise.all([
                        axios.get<{ data: Account[] }>('/accounts'),
                        axios.get<{ data: Transaction[] }>(
                            `/transactions?start_date=${today}&end_date=${today}`,
                        ),
                        axios.get<{
                            data: { income: string; expense: string };
                        }>(
                            `/transactions/summary?start_date=${today}&end_date=${today}&exclude_reference_prefix=REC-IN-`,
                        ),
                    ]);
                setAccounts(accountsRes.data.data);
                setTodayIncome(Number(summaryRes.data.data.income));
                setTodayExpense(Number(summaryRes.data.data.expense));

                const displayTx = transactionsRes.data.data.filter(
                    (t: Transaction) => !t.reference?.startsWith('REC-IN-'),
                );
                setTransactions(displayTx);
            } catch (error) {
                console.error('Failed to fetch dashboard data', error);
            } finally {
                setIsLoading(false);
            }
        };

        void fetchData();
    }, []);

    const totalBalance = accounts.reduce(
        (sum, account) => sum + Number(account.current_balance),
        0,
    );

    const todayLabel = format(new Date(), 'd MMMM yyyy');

    return (
        <>
            <Head title="Dashboard" />
            <div className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-6 p-4 pb-12 sm:p-6 lg:p-8">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="min-w-0">
                        <h1 className="text-2xl font-medium tracking-[-0.02em] text-foreground">
                            Overview
                        </h1>
                        <p className="mt-0.5 text-[13px] text-muted-foreground">
                            {todayLabel}
                        </p>
                    </div>
                    <Button asChild className="min-h-11 w-full sm:w-auto">
                        <Link href="/transactions/create">
                            <Plus className="h-4 w-4" strokeWidth={1.75} />
                            Record transaction
                        </Link>
                    </Button>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-card px-6 py-5">
                        <div className="flex min-h-7 items-center justify-between gap-2">
                            <span className="text-[13px] font-medium text-muted-foreground">
                                Net worth
                            </span>
                            <Button
                                variant="ghost"
                                size="icon"
                                className="-my-2 -mr-2 h-11 w-11 text-muted-foreground hover:text-foreground"
                                onClick={() =>
                                    setIsNetWorthHidden(!isNetWorthHidden)
                                }
                                aria-label={
                                    isNetWorthHidden
                                        ? 'Show net worth balance'
                                        : 'Hide net worth balance'
                                }
                                aria-pressed={isNetWorthHidden}
                            >
                                {isNetWorthHidden ? (
                                    <EyeOff
                                        className="h-4 w-4"
                                        strokeWidth={1.5}
                                    />
                                ) : (
                                    <Eye
                                        className="h-4 w-4"
                                        strokeWidth={1.5}
                                    />
                                )}
                            </Button>
                        </div>
                        <div className="truncate font-mono text-[26px] leading-tight font-medium tracking-[-0.02em] text-foreground tabular-nums">
                            {isNetWorthHidden ? (
                                'Rp ••••••'
                            ) : (
                                <AmountDisplay amount={totalBalance} />
                            )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                            Across {accounts.length} active accounts
                        </p>
                    </div>

                    <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-card px-6 py-5">
                        <div className="flex min-h-7 items-center">
                            <span className="text-[13px] font-medium text-muted-foreground">
                                Today's income
                            </span>
                        </div>
                        <div className="truncate text-[26px] leading-tight font-medium tracking-[-0.02em] text-[var(--credit)]">
                            <AmountDisplay amount={todayIncome} sign="+" />
                        </div>
                        <p className="text-xs text-muted-foreground">
                            {todayLabel}
                        </p>
                    </div>

                    <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-card px-6 py-5">
                        <div className="flex min-h-7 items-center">
                            <span className="text-[13px] font-medium text-muted-foreground">
                                Today's expenses
                            </span>
                        </div>
                        <div className="truncate text-[26px] leading-tight font-medium tracking-[-0.02em] text-[var(--debit)]">
                            <AmountDisplay amount={todayExpense} sign="-" />
                        </div>
                        <p className="text-xs text-muted-foreground">
                            {todayLabel}
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
                    <div className="min-w-0 overflow-hidden rounded-xl border border-border bg-card lg:col-span-7">
                        <div className="flex items-center justify-between gap-3 px-5 py-4">
                            <h2 className="text-[15px] font-medium text-foreground">
                                Recent transactions
                            </h2>
                            <Button
                                asChild
                                variant="outline"
                                size="sm"
                                className="h-9"
                            >
                                <Link href="/transactions">View all</Link>
                            </Button>
                        </div>

                        {isLoading ? (
                            <div className="divide-y divide-border border-t border-border">
                                {[...Array(4)].map((_, i) => (
                                    <div
                                        key={i}
                                        className="flex items-center justify-between gap-4 px-5 py-3.5"
                                    >
                                        <div className="flex-1 space-y-2">
                                            <Skeleton className="h-4 w-2/5" />
                                            <Skeleton className="h-3 w-1/3" />
                                        </div>
                                        <Skeleton className="h-4 w-24" />
                                    </div>
                                ))}
                            </div>
                        ) : transactions.length > 0 ? (
                            <div className="flex flex-col">
                                {transactions.map((tx) => (
                                    <div
                                        key={tx.id}
                                        className={`flex items-center justify-between gap-3 border-t border-l-2 border-border px-5 py-3.5 transition-colors hover:bg-muted/60 ${
                                            tx.type === 'income'
                                                ? 'border-l-[var(--credit)]'
                                                : tx.type === 'expense'
                                                  ? 'border-l-[var(--debit)]'
                                                  : 'border-l-border'
                                        }`}
                                    >
                                        <div className="min-w-0">
                                            <p className="truncate text-sm font-medium text-foreground">
                                                {tx.description ||
                                                    (tx.category?.name ??
                                                        'Uncategorized')}
                                            </p>
                                            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                                                <span>
                                                    {tx.account?.name ??
                                                        'Account'}
                                                </span>
                                                <span>·</span>
                                                <span>
                                                    {format(
                                                        new Date(
                                                            tx.transaction_date,
                                                        ),
                                                        'd MMM yyyy',
                                                    )}
                                                </span>
                                                {tx.status === 'pending' && (
                                                    <Badge
                                                        variant="outline"
                                                        className="px-1.5 py-0 text-[11px] font-medium text-muted-foreground"
                                                    >
                                                        Pending draft
                                                    </Badge>
                                                )}
                                            </div>
                                        </div>
                                        <div className="flex shrink-0 items-center gap-3 text-right">
                                            {tx.status === 'pending' && (
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    className="h-8 text-xs"
                                                    onClick={() => {
                                                        setConfirmTransaction(
                                                            tx,
                                                        );
                                                        setConfirmAmount(
                                                            Number(
                                                                tx.amount,
                                                            ).toString(),
                                                        );
                                                    }}
                                                >
                                                    <CheckCircle2
                                                        className="h-3.5 w-3.5"
                                                        strokeWidth={1.5}
                                                    />
                                                    Confirm
                                                </Button>
                                            )}
                                            <span
                                                className={`text-sm font-medium whitespace-nowrap ${
                                                    tx.type === 'income'
                                                        ? 'text-[var(--credit)]'
                                                        : tx.type === 'expense'
                                                          ? 'text-[var(--debit)]'
                                                          : 'text-foreground'
                                                }`}
                                            >
                                                <AmountDisplay
                                                    amount={Number(tx.amount)}
                                                    sign={
                                                        tx.type === 'income'
                                                            ? '+'
                                                            : tx.type ===
                                                                'expense'
                                                              ? '-'
                                                              : ''
                                                    }
                                                />
                                            </span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="border-t border-border px-5 py-10 text-center">
                                <p className="text-sm font-medium text-foreground">
                                    No transactions recorded today
                                </p>
                                <p className="mt-1 text-sm text-muted-foreground">
                                    Add an entry to update your ledger balance.
                                </p>
                            </div>
                        )}
                    </div>

                    <div className="min-w-0 overflow-hidden rounded-xl border border-border bg-card lg:col-span-5">
                        <div className="flex items-center justify-between gap-3 px-5 py-4">
                            <h2 className="text-[15px] font-medium text-foreground">
                                Accounts
                            </h2>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                    setAccountSortOrder((prev) =>
                                        prev === 'desc' ? 'asc' : 'desc',
                                    )
                                }
                                className="h-9 text-xs text-muted-foreground"
                            >
                                {accountSortOrder === 'desc' ? (
                                    <>
                                        Highest first
                                        <ArrowDown
                                            className="h-3.5 w-3.5"
                                            strokeWidth={1.5}
                                        />
                                    </>
                                ) : (
                                    <>
                                        Lowest first
                                        <ArrowUp
                                            className="h-3.5 w-3.5"
                                            strokeWidth={1.5}
                                        />
                                    </>
                                )}
                            </Button>
                        </div>

                        {isLoading ? (
                            <div className="divide-y divide-border border-t border-border">
                                {[...Array(3)].map((_, i) => (
                                    <div
                                        key={i}
                                        className="flex items-center justify-between gap-4 px-5 py-3.5"
                                    >
                                        <Skeleton className="h-4 w-1/3" />
                                        <Skeleton className="h-4 w-24" />
                                    </div>
                                ))}
                            </div>
                        ) : accounts.length > 0 ? (
                            <div className="flex flex-col">
                                {[...accounts]
                                    .sort((a, b) =>
                                        accountSortOrder === 'desc'
                                            ? Number(b.current_balance) -
                                              Number(a.current_balance)
                                            : Number(a.current_balance) -
                                              Number(b.current_balance),
                                    )
                                    .slice(0, 5)
                                    .map((account) => (
                                        <div
                                            key={account.id}
                                            className="flex items-center justify-between gap-3 border-t border-border px-5 py-3.5 transition-colors hover:bg-muted/60"
                                        >
                                            <div className="min-w-0">
                                                <p className="truncate text-sm font-medium text-foreground">
                                                    {account.name}
                                                </p>
                                                <p className="text-xs text-muted-foreground capitalize">
                                                    {account.type.replace(
                                                        '_',
                                                        ' ',
                                                    )}
                                                </p>
                                            </div>
                                            <span className="shrink-0 text-sm font-medium whitespace-nowrap text-foreground">
                                                <AmountDisplay
                                                    amount={Number(
                                                        account.current_balance,
                                                    )}
                                                />
                                            </span>
                                        </div>
                                    ))}
                            </div>
                        ) : (
                            <div className="border-t border-border px-5 py-8 text-center text-sm text-muted-foreground">
                                No accounts found
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <Dialog
                open={confirmTransaction !== null}
                onOpenChange={(open) => !open && setConfirmTransaction(null)}
            >
                <DialogContent className="sm:max-w-[425px]">
                    <DialogHeader>
                        <DialogTitle>Confirm transaction</DialogTitle>
                        <DialogDescription>
                            Confirm or adjust the final amount before marking
                            this transaction as completed.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-2 py-4">
                        <Label htmlFor="confirmAmount">Actual amount</Label>
                        <Input
                            id="confirmAmount"
                            type="number"
                            step="0.01"
                            value={confirmAmount}
                            onChange={(e) => setConfirmAmount(e.target.value)}
                            placeholder="Enter the actual amount"
                        />
                    </div>
                    <DialogFooter className="mt-2 gap-2 sm:gap-0">
                        <Button
                            variant="outline"
                            onClick={() => setConfirmTransaction(null)}
                        >
                            Cancel
                        </Button>
                        <Button variant="default" onClick={handleConfirmSubmit}>
                            Confirm transaction
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

Dashboard.layout = {
    breadcrumbs: [
        {
            title: 'Dashboard',
            href: dashboard(),
        },
    ],
};
