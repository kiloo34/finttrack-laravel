import { Head } from '@inertiajs/react';
import {
    CalendarClock,
    Plus,
    ArrowRightLeft,
    TrendingUp,
    TrendingDown,
    Pencil,
    Trash2,
    Play,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import AmountDisplay from '@/components/AmountDisplay';
import RecurringTransactionForm from '@/components/recurring-transactions/RecurringTransactionForm';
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
import AppLayout from '@/layouts/app-layout';
import axios from '@/lib/axios';
import type { Account, Category, RecurringTransaction } from '@/types/finance';

export default function RecurringTransactionsPage() {
    const [recurring, setRecurring] = useState<RecurringTransaction[]>([]);
    const [accounts, setAccounts] = useState<Account[]>([]);
    const [categories, setCategories] = useState<Category[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [editingSchedule, setEditingSchedule] =
        useState<RecurringTransaction | null>(null);
    const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
    const [executeSchedule, setExecuteSchedule] =
        useState<RecurringTransaction | null>(null);
    const [overrideAmount, setOverrideAmount] = useState<string>('');

    const fetchRecurring = async () => {
        try {
            const [recurringRes, accountsRes, categoriesRes] =
                await Promise.all([
                    axios.get('/recurring-transactions'),
                    axios.get('/accounts'),
                    axios.get('/categories'),
                ]);
            setRecurring(recurringRes.data.data);
            setAccounts(accountsRes.data.data);
            setCategories(categoriesRes.data.data);
        } catch (error) {
            console.error('Failed to fetch recurring transactions', error);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        const loadRecurring = async () => {
            try {
                const [recurringRes, accountsRes, categoriesRes] =
                    await Promise.all([
                        axios.get('/recurring-transactions'),
                        axios.get('/accounts'),
                        axios.get('/categories'),
                    ]);
                setRecurring(recurringRes.data.data);
                setAccounts(accountsRes.data.data);
                setCategories(categoriesRes.data.data);
            } catch (error) {
                console.error('Failed to fetch recurring transactions', error);
            } finally {
                setIsLoading(false);
            }
        };

        void loadRecurring();
    }, []);

    const getTypeIcon = (type: string) => {
        switch (type) {
            case 'income':
                return <TrendingUp className="h-4 w-4 text-emerald-500" />;
            case 'expense':
                return <TrendingDown className="h-4 w-4 text-red-500" />;
            case 'transfer':
                return <ArrowRightLeft className="h-4 w-4 text-blue-500" />;
            default:
                return null;
        }
    };

    const handleDelete = async () => {
        if (!deleteConfirmId) {
            return;
        }

        try {
            await axios.delete(`/recurring-transactions/${deleteConfirmId}`);
            toast.success('Schedule deleted', {
                description:
                    'The recurring schedule has been successfully removed.',
            });
            fetchRecurring();
            setDeleteConfirmId(null);
        } catch (error) {
            toast.error('Deletion failed', {
                description:
                    'An error occurred while trying to delete the schedule.',
            });
            console.error('Failed to delete schedule', error);
        }
    };

    const handleExecute = async () => {
        if (!executeSchedule) {
            return;
        }

        try {
            await axios.post(
                `/recurring-transactions/${executeSchedule.id}/execute`,
                {
                    amount: overrideAmount ? Number(overrideAmount) : null,
                },
            );
            toast.success('Schedule executed', {
                description:
                    'The transaction has been created successfully. Check your transactions list.',
            });
            fetchRecurring();
            setExecuteSchedule(null);
            setOverrideAmount('');
        } catch (error: any) {
            if (error.response?.status === 409) {
                toast.warning('Schedule Skipped', {
                    description: error.response.data.message,
                });
                fetchRecurring();
                setExecuteSchedule(null);
                setOverrideAmount('');
            } else {
                toast.error('Execution failed', {
                    description:
                        'An error occurred while trying to execute the schedule manually.',
                });
                console.error('Failed to execute schedule', error);
            }
        }
    };

    // Calculate today's date string for comparison
    const todayStr = new Date().toISOString().split('T')[0];

    return (
        <>
            <Head title="Recurring Transactions" />
            <div className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-6 p-4 pb-12 sm:p-6 lg:p-8">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="min-w-0">
                        <h1 className="text-2xl font-medium tracking-[-0.02em] text-foreground">
                            Recurring transactions
                        </h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Manage your automated and scheduled transactions.
                        </p>
                    </div>
                    <Button
                        className="min-h-11 w-full sm:w-auto"
                        onClick={() => {
                            setEditingSchedule(null);
                            setIsFormOpen(true);
                        }}
                    >
                        <Plus className="h-4 w-4" strokeWidth={1.75} /> New
                        schedule
                    </Button>
                </div>

                <Card className="overflow-hidden border-border">
                    <CardHeader className="px-5 py-4">
                        <CardTitle className="text-[15px] font-medium">
                            Active schedules
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="p-0">
                        {isLoading ? (
                            <div className="border-t border-border py-8 text-center text-sm text-muted-foreground">
                                Loading schedules
                            </div>
                        ) : recurring.length === 0 ? (
                            <div className="border-t border-border py-10 text-center text-muted-foreground">
                                <CalendarClock
                                    className="mx-auto mb-3 h-8 w-8 text-muted-foreground/50"
                                    strokeWidth={1.5}
                                />
                                <p className="text-sm">
                                    No recurring transactions found
                                </p>
                                <Button
                                    variant="link"
                                    className="mt-2"
                                    onClick={() => setIsFormOpen(true)}
                                >
                                    Create your first schedule
                                </Button>
                            </div>
                        ) : (
                            <div className="flex flex-col">
                                {recurring.map((rt) => (
                                    <div
                                        key={rt.id}
                                        className={`flex flex-wrap items-center justify-between gap-4 border-t border-l-2 border-border px-5 py-4 transition-colors hover:bg-muted/60 ${
                                            rt.type === 'income'
                                                ? 'border-l-[var(--credit)]'
                                                : rt.type === 'expense'
                                                  ? 'border-l-[var(--debit)]'
                                                  : 'border-l-border'
                                        }`}
                                    >
                                        <div className="flex min-w-0 items-center gap-3">
                                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
                                                {getTypeIcon(rt.type)}
                                            </div>
                                            <div className="min-w-0">
                                                <h4 className="truncate text-sm font-medium text-foreground">
                                                    {rt.description ||
                                                        'Unnamed schedule'}
                                                </h4>
                                                <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                                                    <span className="capitalize">
                                                        {rt.frequency}
                                                    </span>
                                                    <span>•</span>
                                                    <span>
                                                        Next run:{' '}
                                                        {rt.nextRunDate}
                                                    </span>
                                                    {rt.nextRunDate <
                                                        todayStr && (
                                                        <>
                                                            <span>•</span>
                                                            <Badge
                                                                variant="outline"
                                                                className="border-red-500/30 bg-red-500/10 text-red-500"
                                                            >
                                                                Overdue
                                                            </Badge>
                                                        </>
                                                    )}
                                                    {rt.nextRunDate ===
                                                        todayStr && (
                                                        <>
                                                            <span>•</span>
                                                            <Badge
                                                                variant="outline"
                                                                className="border-blue-500/30 bg-blue-500/10 text-blue-500"
                                                            >
                                                                Due Today
                                                            </Badge>
                                                        </>
                                                    )}
                                                    {rt.executionType ===
                                                        'draft' && (
                                                        <>
                                                            <span>•</span>
                                                            <Badge
                                                                variant="outline"
                                                                className="border-amber-500/30 bg-amber-500/10 text-amber-500"
                                                            >
                                                                Requires
                                                                Confirmation
                                                            </Badge>
                                                        </>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                        <div className="flex flex-col items-end gap-2 text-right">
                                            <div className="text-right">
                                                <AmountDisplay
                                                    amount={Number(rt.amount)}
                                                    className="text-base font-medium"
                                                />
                                                <div className="mt-1 flex items-center justify-end gap-1 text-xs text-muted-foreground">
                                                    {rt.isActive ? (
                                                        <>
                                                            <div className="h-2 w-2 rounded-full bg-emerald-500"></div>{' '}
                                                            Active
                                                        </>
                                                    ) : (
                                                        <>
                                                            <div className="h-2 w-2 rounded-full bg-muted-foreground"></div>{' '}
                                                            Paused
                                                        </>
                                                    )}
                                                </div>
                                            </div>
                                            <div className="mt-2 flex items-center gap-2">
                                                {rt.isActive &&
                                                    rt.nextRunDate <=
                                                        todayStr && (
                                                        <Button
                                                            variant="default"
                                                            size="sm"
                                                            onClick={() => {
                                                                setExecuteSchedule(
                                                                    rt,
                                                                );
                                                                setOverrideAmount(
                                                                    Number(
                                                                        rt.amount,
                                                                    ).toString(),
                                                                );
                                                            }}
                                                            title="Execute manually now"
                                                        >
                                                            <Play className="mr-1 h-3 w-3" />{' '}
                                                            Execute Now
                                                        </Button>
                                                    )}
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => {
                                                        setEditingSchedule(rt);
                                                        setIsFormOpen(true);
                                                    }}
                                                >
                                                    <Pencil className="mr-1 h-3 w-3" />{' '}
                                                    Edit
                                                </Button>
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    className="text-red-500 hover:bg-red-50 hover:text-red-600"
                                                    onClick={() =>
                                                        setDeleteConfirmId(
                                                            rt.id,
                                                        )
                                                    }
                                                >
                                                    <Trash2 className="mr-1 h-3 w-3" />{' '}
                                                    Delete
                                                </Button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>

            <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[600px]">
                    <DialogHeader>
                        <DialogTitle>
                            {editingSchedule
                                ? 'Edit Schedule'
                                : 'Create Recurring Transaction'}
                        </DialogTitle>
                    </DialogHeader>
                    {isFormOpen && (
                        <RecurringTransactionForm
                            accounts={accounts}
                            categories={categories}
                            schedule={editingSchedule}
                            onSuccess={() => {
                                setIsFormOpen(false);
                                fetchRecurring();
                            }}
                            onCancel={() => setIsFormOpen(false)}
                        />
                    )}
                </DialogContent>
            </Dialog>

            {/* Delete Confirmation Dialog */}
            <Dialog
                open={deleteConfirmId !== null}
                onOpenChange={(open) => !open && setDeleteConfirmId(null)}
            >
                <DialogContent className="sm:max-w-[425px]">
                    <DialogHeader>
                        <DialogTitle>Delete Schedule</DialogTitle>
                        <DialogDescription>
                            Are you sure you want to delete this schedule? This
                            action will prevent future automated transactions,
                            but past transactions will remain intact.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="mt-4 gap-2 sm:gap-0">
                        <Button
                            variant="outline"
                            onClick={() => setDeleteConfirmId(null)}
                        >
                            Cancel
                        </Button>
                        <Button variant="destructive" onClick={handleDelete}>
                            Yes, delete it
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Execute Confirmation Dialog */}
            <Dialog
                open={executeSchedule !== null}
                onOpenChange={(open) => !open && setExecuteSchedule(null)}
            >
                <DialogContent className="sm:max-w-[425px]">
                    <DialogHeader>
                        <DialogTitle>Execute Manually</DialogTitle>
                        <DialogDescription>
                            Confirm or adjust the amount for this execution. A
                            transaction will be created and the next run date
                            will advance.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-2 py-4">
                        {executeSchedule?.executionType === 'draft' ? (
                            <>
                                <Label htmlFor="overrideAmount">
                                    Actual Amount
                                </Label>
                                <Input
                                    id="overrideAmount"
                                    type="number"
                                    step="0.01"
                                    value={overrideAmount}
                                    onChange={(e) =>
                                        setOverrideAmount(e.target.value)
                                    }
                                    placeholder="Enter the actual amount"
                                />
                                <p className="text-xs text-muted-foreground">
                                    You can adjust the final amount before it is
                                    added to your pending list.
                                </p>
                            </>
                        ) : (
                            <div className="rounded-md bg-muted/50 p-3 text-sm">
                                <p>
                                    This auto-complete schedule will be executed
                                    immediately.
                                </p>
                            </div>
                        )}
                    </div>
                    <DialogFooter className="mt-2 gap-2 sm:gap-0">
                        <Button
                            variant="outline"
                            onClick={() => setExecuteSchedule(null)}
                        >
                            Cancel
                        </Button>
                        <Button variant="default" onClick={handleExecute}>
                            Yes, execute now
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

RecurringTransactionsPage.layout = (page: any) => (
    <AppLayout
        breadcrumbs={[
            {
                title: 'Recurring Transactions',
                href: '/recurring-transactions',
            },
        ]}
    >
        {page}
    </AppLayout>
);
