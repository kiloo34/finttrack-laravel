import { Head, router } from '@inertiajs/react';
import { format } from 'date-fns';
import { Plus, Pencil, CheckCircle2, Search } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import AmountDisplay from '@/components/AmountDisplay';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';

export default function TransactionsIndex() {
    const [transactions, setTransactions] = useState<Transaction[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    const [search, setSearch] = useState('');
    const [type, setType] = useState('all');
    const [status, setStatus] = useState('all');

    const today = format(new Date(), 'yyyy-MM-dd');
    const [startDate, setStartDate] = useState(today);
    const [endDate, setEndDate] = useState(today);

    const [page, setPage] = useState(1);
    const [perPage, setPerPage] = useState('10');
    const [meta, setMeta] = useState({
        current_page: 1,
        last_page: 1,
        total: 0,
    });

    const fetchTransactions = useCallback(async () => {
        try {
            setIsLoading(true);
            const params = new URLSearchParams();

            if (search) {
                params.append('search', search);
            }

            if (type !== 'all') {
                params.append('type', type);
            }

            if (status !== 'all') {
                params.append('status', status);
            }

            if (startDate) {
                params.append('start_date', startDate);
            }

            if (endDate) {
                params.append('end_date', endDate);
            }

            params.append('page', page.toString());
            params.append('per_page', perPage);

            const res = await axios.get<{ data: Transaction[]; meta: any }>(
                `/transactions?${params.toString()}`,
            );
            setTransactions(
                res.data.data.filter(
                    (t: Transaction) => !t.reference?.startsWith('REC-IN-'),
                ),
            );

            if (res.data.meta) {
                setMeta(res.data.meta);
            }
        } catch (error) {
            console.error('Failed to fetch transactions', error);
        } finally {
            setIsLoading(false);
        }
    }, [search, type, status, startDate, endDate, page, perPage]);

    const [confirmTransaction, setConfirmTransaction] =
        useState<Transaction | null>(null);
    const [confirmAmount, setConfirmAmount] = useState<string>('');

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
            setConfirmTransaction(null);
            fetchTransactions();
        } catch (error) {
            console.error('Failed to confirm transaction', error);
            toast.error('Failed to confirm transaction.');
        }
    };

    useEffect(() => {
        const delayDebounceFn = setTimeout(() => {
            void fetchTransactions();
        }, 300);

        return () => clearTimeout(delayDebounceFn);
    }, [fetchTransactions]);

    // Reset page to 1 when filters change
    useEffect(() => {
        queueMicrotask(() => setPage(1));
    }, [search, type, status, startDate, endDate, perPage]);

    return (
        <>
            <Head title="Transactions" />
            <div className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-6 p-4 pb-12 sm:p-6 lg:p-8">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <h1 className="text-2xl font-medium tracking-[-0.02em]">
                        Transactions
                    </h1>
                    <Button
                        className="min-h-11 w-full sm:w-auto"
                        onClick={() => router.visit('/transactions/create')}
                    >
                        <Plus className="h-4 w-4" strokeWidth={1.75} /> Add
                        transaction
                    </Button>
                </div>

                {/* Filters */}
                <div className="mb-2 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                    <div className="relative min-w-0 flex-1 sm:min-w-[220px]">
                        <Search
                            className="absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground"
                            strokeWidth={1.5}
                        />
                        <Input
                            type="text"
                            placeholder="Search description or reference"
                            className="pl-9"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>
                    <div className="flex flex-wrap gap-3">
                        <Input
                            type="date"
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                            className="w-[140px] text-muted-foreground"
                            title="Start Date"
                        />
                        <Input
                            type="date"
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                            className="w-[140px] text-muted-foreground"
                            title="End Date"
                        />
                        <Select value={type} onValueChange={setType}>
                            <SelectTrigger className="w-[140px]">
                                <SelectValue placeholder="All Types" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Types</SelectItem>
                                <SelectItem value="income">Income</SelectItem>
                                <SelectItem value="expense">Expense</SelectItem>
                                <SelectItem value="transfer">
                                    Transfer
                                </SelectItem>
                            </SelectContent>
                        </Select>
                        <Select value={status} onValueChange={setStatus}>
                            <SelectTrigger className="w-[140px]">
                                <SelectValue placeholder="All Status" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Status</SelectItem>
                                <SelectItem value="completed">
                                    Completed
                                </SelectItem>
                                <SelectItem value="pending">Pending</SelectItem>
                                <SelectItem value="cancelled">
                                    Cancelled
                                </SelectItem>
                            </SelectContent>
                        </Select>
                        <Select value={perPage} onValueChange={setPerPage}>
                            <SelectTrigger className="w-[110px]">
                                <SelectValue placeholder="Show 10" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="10">Show 10</SelectItem>
                                <SelectItem value="20">Show 20</SelectItem>
                                <SelectItem value="50">Show 50</SelectItem>
                                <SelectItem value="100">Show 100</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                </div>

                <Card className="overflow-hidden border-border">
                    <CardHeader className="px-5 py-4">
                        <CardTitle className="text-[15px] font-medium">
                            All transactions
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="p-0">
                        {isLoading ? (
                            <div className="divide-y divide-border border-t border-border">
                                {[...Array(5)].map((_, i) => (
                                    <div
                                        key={i}
                                        className="flex items-center justify-between gap-4 px-5 py-3.5"
                                    >
                                        <div className="flex-1 space-y-2">
                                            <Skeleton className="h-4 w-1/3" />
                                            <Skeleton className="h-3 w-1/4" />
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
                                        className={`group flex items-center justify-between gap-3 border-t border-l-2 border-border px-5 py-3.5 transition-colors hover:bg-muted/60 ${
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
                                                    {format(
                                                        new Date(
                                                            tx.transaction_date,
                                                        ),
                                                        'd MMM yyyy',
                                                    )}
                                                </span>
                                                <span>·</span>
                                                <span>
                                                    {tx.account?.name ??
                                                        'Account'}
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
                                        <div className="flex shrink-0 items-center gap-3">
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
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="h-9 w-9 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100"
                                                aria-label="Edit transaction"
                                                onClick={() =>
                                                    router.visit(
                                                        `/transactions/${tx.id}/edit`,
                                                    )
                                                }
                                            >
                                                <Pencil
                                                    className="h-4 w-4 text-muted-foreground"
                                                    strokeWidth={1.5}
                                                />
                                            </Button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="border-t border-border px-5 py-10 text-center">
                                <p className="text-sm text-muted-foreground">
                                    No transactions found
                                </p>
                            </div>
                        )}

                        {/* Pagination UI */}
                        {!isLoading && meta.last_page > 1 && (
                            <div className="mt-6 flex items-center justify-between border-t border-border/50 pt-4">
                                <div className="text-sm text-muted-foreground">
                                    Showing page {meta.current_page} of{' '}
                                    {meta.last_page} ({meta.total} total
                                    transactions)
                                </div>
                                <div className="flex gap-2">
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        disabled={meta.current_page === 1}
                                        onClick={() =>
                                            setPage((p) => Math.max(1, p - 1))
                                        }
                                    >
                                        Previous
                                    </Button>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        disabled={
                                            meta.current_page === meta.last_page
                                        }
                                        onClick={() =>
                                            setPage((p) =>
                                                Math.min(meta.last_page, p + 1),
                                            )
                                        }
                                    >
                                        Next
                                    </Button>
                                </div>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>

            {/* Confirm Transaction Dialog */}
            <Dialog
                open={confirmTransaction !== null}
                onOpenChange={(open) => !open && setConfirmTransaction(null)}
            >
                <DialogContent className="sm:max-w-[425px]">
                    <DialogHeader>
                        <DialogTitle>Confirm Transaction</DialogTitle>
                        <DialogDescription>
                            Confirm or adjust the final amount before marking
                            this transaction as completed.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-2 py-4">
                        <Label htmlFor="confirmAmount">Actual Amount</Label>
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
                            Confirm Transaction
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

import AppLayout from '@/layouts/app-layout';
import axios from '@/lib/axios';
import type { Transaction } from '@/types/finance';

TransactionsIndex.layout = (page: any) => (
    <AppLayout breadcrumbs={[{ title: 'Transactions', href: '/transactions' }]}>
        {page}
    </AppLayout>
);
