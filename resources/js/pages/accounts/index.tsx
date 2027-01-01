import { Head } from '@inertiajs/react';
import {
    Plus,
    Wallet,
    Edit2,
    ChevronDown,
    Building2,
    List,
    ArrowDownAZ,
    ArrowUpZA,
    HandCoins,
    CreditCard,
    Trash2,
} from 'lucide-react';
import { MoreHorizontal, RefreshCw } from 'lucide-react';
import { useState, useEffect } from 'react';
import AccountModal from '@/components/accounts/AccountModal';
import InvestmentAssetsModal from '@/components/accounts/InvestmentAssetsModal';
import SyncBalanceModal from '@/components/accounts/SyncBalanceModal';
import AmountDisplay from '@/components/AmountDisplay';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
    DialogDescription,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
    DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import axios from '@/lib/axios';
import type { Account } from '@/types/finance';

export default function AccountsIndex() {
    const [accounts, setAccounts] = useState<Account[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isMobileListModalOpen, setIsMobileListModalOpen] = useState(false);
    const [isAssetsModalOpen, setIsAssetsModalOpen] = useState(false);
    const [isSyncBalanceModalOpen, setIsSyncBalanceModalOpen] = useState(false);
    const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
    const [accountToDelete, setAccountToDelete] = useState<Account | null>(
        null,
    );
    const [isDeleting, setIsDeleting] = useState(false);
    const [deleteReason, setDeleteReason] = useState('');
    const [selectedAccount, setSelectedAccount] = useState<Account | null>(
        null,
    );
    const [expandedProviders, setExpandedProviders] = useState<
        Record<string, boolean>
    >({});
    const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
    const [showAllAccounts, setShowAllAccounts] = useState(false);

    const fetchAccounts = async () => {
        setIsLoading(true);

        try {
            const response = await axios.get<{ data: Account[] }>('/accounts');
            setAccounts(response.data.data);
        } catch (error) {
            console.error('Failed to fetch accounts', error);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        const loadAccounts = async () => {
            try {
                const response = await axios.get<{ data: Account[] }>(
                    '/accounts',
                );
                setAccounts(response.data.data);
            } catch (error) {
                console.error('Failed to fetch accounts', error);
            } finally {
                setIsLoading(false);
            }
        };

        void loadAccounts();
    }, []);

    const handleOpenModal = (account?: Account) => {
        setSelectedAccount(account || null);
        setIsModalOpen(true);
    };

    const handleCloseModal = () => {
        setIsModalOpen(false);
        setSelectedAccount(null);
    };

    const handleOpenAssetsModal = (account: Account) => {
        setSelectedAccount(account);
        setIsAssetsModalOpen(true);
    };

    const handleCloseAssetsModal = () => {
        setIsAssetsModalOpen(false);
        setSelectedAccount(null);
    };

    const handleOpenSyncBalanceModal = (account: Account) => {
        setSelectedAccount(account);
        setIsSyncBalanceModalOpen(true);
    };

    const handleCloseSyncBalanceModal = () => {
        setIsSyncBalanceModalOpen(false);
        setSelectedAccount(null);
    };

    const handleDeleteClick = (account: Account, e: React.MouseEvent) => {
        e.stopPropagation();
        setAccountToDelete(account);
        setIsDeleteConfirmOpen(true);
    };

    const handleConfirmDelete = async () => {
        if (!accountToDelete) {
            return;
        }

        setIsDeleting(true);

        try {
            await axios.delete(`/accounts/${accountToDelete.id}`, {
                data: { reason: deleteReason },
            });
            setIsDeleteConfirmOpen(false);
            setAccountToDelete(null);
            setDeleteReason('');
            fetchAccounts();
        } catch (error: any) {
            const msg =
                error?.response?.data?.message || 'Gagal menghapus akun.';
            alert(msg);
        } finally {
            setIsDeleting(false);
        }
    };

    const toggleExpand = (providerName: string, e: React.MouseEvent) => {
        e.stopPropagation();
        setExpandedProviders((prev) => ({
            ...prev,
            [providerName]: !prev[providerName],
        }));
    };

    const toggleSort = () => {
        setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    };

    const todayDate = new Date().getDate();
    const isSyncAllowed = todayDate >= 25 || todayDate <= 5;
    const syncTooltipMsg =
        'Sync balance hanya tersedia tanggal 25 hingga tanggal 5 setiap bulannya.';

    const totalBalance = accounts.reduce(
        (acc, account) => acc + Number(account.current_balance),
        0,
    );
    const totalDebt = accounts
        .filter((a) => a.type === 'debt')
        .reduce((acc, account) => acc + Number(account.current_balance), 0);
    const totalReceivable = accounts
        .filter((a) => a.type === 'receivable')
        .reduce((acc, account) => acc + Number(account.current_balance), 0);

    // Group accounts by provider
    const groupedAccounts = accounts.reduce(
        (acc, account) => {
            const groupName = account.provider_name || account.name; // Fallback to account name if no provider

            if (!acc[groupName]) {
                acc[groupName] = {
                    total: 0,
                    accounts: [],
                };
            }

            acc[groupName].total += Number(account.current_balance);
            acc[groupName].accounts.push(account);

            return acc;
        },
        {} as Record<string, { total: number; accounts: Account[] }>,
    );

    const sortedGroups = Object.entries(groupedAccounts).sort((a, b) => {
        if (sortOrder === 'asc') {
            return a[1].total - b[1].total;
        }

        return b[1].total - a[1].total;
    });

    const visibleGroups = showAllAccounts
        ? sortedGroups
        : sortedGroups.slice(0, 5);

    const accountListContent = isLoading ? (
        <p className="text-sm text-muted-foreground">Loading accounts...</p>
    ) : accounts.length === 0 ? (
        <div className="col-span-full rounded-xl border border-dashed bg-card py-12 text-center">
            <Wallet className="mx-auto mb-4 h-12 w-12 text-muted-foreground opacity-50" />
            <h3 className="text-lg font-medium">No accounts yet</h3>
            <p className="mb-4 text-sm text-muted-foreground">
                Add your first bank account or wallet to start tracking.
            </p>
            <Button variant="outline" onClick={() => handleOpenModal()}>
                Add Account
            </Button>
        </div>
    ) : (
        <div className="flex flex-col gap-4">
            {visibleGroups.map(([providerName, group]) => {
                const isExpanded = !!expandedProviders[providerName];
                const hasMultiple = group.accounts.length > 1;

                return (
                    <div
                        key={providerName}
                        className="flex flex-col overflow-hidden rounded-xl border bg-card text-card-foreground shadow-sm"
                    >
                        <div
                            className={`flex flex-row items-center justify-between p-6 transition-colors ${hasMultiple ? 'cursor-pointer hover:bg-muted/50' : ''}`}
                            onClick={(e) =>
                                hasMultiple && toggleExpand(providerName, e)
                            }
                        >
                            <div className="flex min-w-0 flex-1 items-center gap-3">
                                <div className="shrink-0 rounded-lg bg-blue-50 p-2 text-blue-500">
                                    <Building2 className="h-5 w-5" />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <h3
                                        className="truncate text-lg leading-none font-medium"
                                        title={providerName}
                                    >
                                        {providerName}
                                    </h3>
                                    <p className="mt-1 truncate text-sm text-muted-foreground">
                                        {group.accounts.length}{' '}
                                        {group.accounts.length === 1
                                            ? 'Account'
                                            : 'Accounts'}
                                    </p>
                                </div>
                            </div>
                            <div className="ml-4 flex shrink-0 items-center gap-1">
                                {!hasMultiple && (
                                    <div className="flex items-center gap-1">
                                        <DropdownMenu>
                                            <DropdownMenuTrigger
                                                asChild
                                                onClick={(e) =>
                                                    e.stopPropagation()
                                                }
                                            >
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    className="h-8 w-8"
                                                >
                                                    <MoreHorizontal className="h-4 w-4" />
                                                </Button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent align="end">
                                                {group.accounts[0].type ===
                                                    'investment' && (
                                                    <DropdownMenuItem
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            handleOpenAssetsModal(
                                                                group
                                                                    .accounts[0],
                                                            );
                                                        }}
                                                    >
                                                        <Wallet className="mr-2 h-4 w-4" />
                                                        Portfolio
                                                    </DropdownMenuItem>
                                                )}
                                                <DropdownMenuItem
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        handleOpenModal(
                                                            group.accounts[0],
                                                        );
                                                    }}
                                                >
                                                    <Edit2 className="mr-2 h-4 w-4" />
                                                    Edit Account
                                                </DropdownMenuItem>
                                                <TooltipProvider>
                                                    <Tooltip
                                                        delayDuration={300}
                                                    >
                                                        <TooltipTrigger asChild>
                                                            <div>
                                                                <DropdownMenuItem
                                                                    disabled={
                                                                        !isSyncAllowed
                                                                    }
                                                                    onClick={(
                                                                        e,
                                                                    ) => {
                                                                        e.stopPropagation();

                                                                        if (
                                                                            isSyncAllowed
                                                                        ) {
                                                                            handleOpenSyncBalanceModal(
                                                                                group
                                                                                    .accounts[0],
                                                                            );
                                                                        }
                                                                    }}
                                                                >
                                                                    <RefreshCw className="mr-2 h-4 w-4" />
                                                                    Sync Balance
                                                                </DropdownMenuItem>
                                                            </div>
                                                        </TooltipTrigger>
                                                        {!isSyncAllowed && (
                                                            <TooltipContent side="left">
                                                                <p>
                                                                    {
                                                                        syncTooltipMsg
                                                                    }
                                                                </p>
                                                            </TooltipContent>
                                                        )}
                                                    </Tooltip>
                                                </TooltipProvider>
                                                <DropdownMenuSeparator />
                                                <DropdownMenuItem
                                                    className="text-destructive focus:bg-destructive focus:text-destructive-foreground"
                                                    onClick={(e) =>
                                                        handleDeleteClick(
                                                            group.accounts[0],
                                                            e as any,
                                                        )
                                                    }
                                                >
                                                    <Trash2 className="mr-2 h-4 w-4" />
                                                    Hapus Akun
                                                </DropdownMenuItem>
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    </div>
                                )}
                                {hasMultiple && (
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        className="text-muted-foreground"
                                    >
                                        <ChevronDown
                                            className={`h-4 w-4 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`}
                                        />
                                    </Button>
                                )}
                            </div>
                        </div>
                        <div className="px-6 pt-0 pb-6">
                            <div className="text-2xl font-medium tracking-[-0.02em]">
                                <AmountDisplay amount={group.total} />
                            </div>
                        </div>

                        {/* Render sub accounts if expanded */}
                        {hasMultiple && isExpanded && (
                            <div className="animate-in border-t bg-muted/30 duration-200 fade-in slide-in-from-top-2">
                                {group.accounts.map((account, index) => (
                                    <div
                                        key={account.id}
                                        className={`flex items-center justify-between p-4 px-6 ${index !== group.accounts.length - 1 ? 'border-b' : ''}`}
                                    >
                                        <div>
                                            <h4 className="text-sm font-medium">
                                                {account.name}
                                            </h4>
                                            <p className="text-xs text-muted-foreground">
                                                {account.account_number ? (
                                                    account.account_number
                                                ) : (
                                                    <span className="capitalize">
                                                        {account.type}
                                                    </span>
                                                )}
                                            </p>
                                            <div className="mt-1 text-sm font-semibold">
                                                <AmountDisplay
                                                    amount={Number(
                                                        account.current_balance,
                                                    )}
                                                />
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-1">
                                            <DropdownMenu>
                                                <DropdownMenuTrigger
                                                    asChild
                                                    onClick={(e) =>
                                                        e.stopPropagation()
                                                    }
                                                >
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        className="h-8 w-8"
                                                    >
                                                        <MoreHorizontal className="h-4 w-4" />
                                                    </Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent align="end">
                                                    {account.type ===
                                                        'investment' && (
                                                        <DropdownMenuItem
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                handleOpenAssetsModal(
                                                                    account,
                                                                );
                                                            }}
                                                        >
                                                            <Wallet className="mr-2 h-4 w-4" />
                                                            Portfolio
                                                        </DropdownMenuItem>
                                                    )}
                                                    <DropdownMenuItem
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            handleOpenModal(
                                                                account,
                                                            );
                                                        }}
                                                    >
                                                        <Edit2 className="mr-2 h-4 w-4" />
                                                        Edit Account
                                                    </DropdownMenuItem>
                                                    <TooltipProvider>
                                                        <Tooltip
                                                            delayDuration={300}
                                                        >
                                                            <TooltipTrigger
                                                                asChild
                                                            >
                                                                <div>
                                                                    <DropdownMenuItem
                                                                        disabled={
                                                                            !isSyncAllowed
                                                                        }
                                                                        onClick={(
                                                                            e,
                                                                        ) => {
                                                                            e.stopPropagation();

                                                                            if (
                                                                                isSyncAllowed
                                                                            ) {
                                                                                handleOpenSyncBalanceModal(
                                                                                    account,
                                                                                );
                                                                            }
                                                                        }}
                                                                    >
                                                                        <RefreshCw className="mr-2 h-4 w-4" />
                                                                        Sync
                                                                        Balance
                                                                    </DropdownMenuItem>
                                                                </div>
                                                            </TooltipTrigger>
                                                            {!isSyncAllowed && (
                                                                <TooltipContent side="left">
                                                                    <p>
                                                                        {
                                                                            syncTooltipMsg
                                                                        }
                                                                    </p>
                                                                </TooltipContent>
                                                            )}
                                                        </Tooltip>
                                                    </TooltipProvider>
                                                    <DropdownMenuSeparator />
                                                    <DropdownMenuItem
                                                        className="text-destructive focus:bg-destructive focus:text-destructive-foreground"
                                                        onClick={(e) =>
                                                            handleDeleteClick(
                                                                account,
                                                                e as any,
                                                            )
                                                        }
                                                    >
                                                        <Trash2 className="mr-2 h-4 w-4" />
                                                        Hapus Akun
                                                    </DropdownMenuItem>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                );
            })}

            {sortedGroups.length > 5 && (
                <Button
                    variant="ghost"
                    className="mt-2 w-full"
                    onClick={() => setShowAllAccounts(!showAllAccounts)}
                >
                    {showAllAccounts
                        ? 'Tampilkan Lebih Sedikit'
                        : `Tampilkan Semua (${sortedGroups.length})`}
                    <ChevronDown
                        className={`ml-2 h-4 w-4 transition-transform ${showAllAccounts ? 'rotate-180' : ''}`}
                    />
                </Button>
            )}
        </div>
    );

    return (
        <div className="mx-auto flex h-full w-full max-w-[1600px] flex-1 flex-col gap-6 p-4 sm:p-6 lg:p-8">
            <Head title="Accounts" />

            <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0">
                    <h1 className="text-2xl font-medium tracking-[-0.02em]">
                        Accounts
                    </h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Manage your financial accounts and wallets.
                    </p>
                </div>
                <Button
                    className="min-h-11 w-full sm:w-auto"
                    onClick={() => handleOpenModal()}
                >
                    <Plus className="h-4 w-4" strokeWidth={1.75} /> Add account
                </Button>
            </div>

            <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
                {/* Main Left Section */}
                <div className="flex flex-col gap-6 lg:col-span-9">
                    <div className="grid gap-4 md:grid-cols-3">
                        <div className="rounded-xl border border-border bg-card p-6 text-card-foreground">
                            <div className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <h3 className="text-[13px] font-medium text-muted-foreground">
                                    Total balance
                                </h3>
                                <Wallet
                                    className="h-4 w-4 text-muted-foreground"
                                    strokeWidth={1.5}
                                />
                            </div>
                            <div className="text-2xl font-medium tracking-[-0.02em]">
                                <AmountDisplay amount={totalBalance} />
                            </div>
                        </div>

                        <div className="rounded-xl border border-border bg-card p-6 text-card-foreground">
                            <div className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <h3 className="text-[13px] font-medium text-muted-foreground">
                                    Total piutang
                                </h3>
                                <HandCoins
                                    className="h-4 w-4 text-muted-foreground"
                                    strokeWidth={1.5}
                                />
                            </div>
                            <div className="text-2xl font-medium tracking-[-0.02em] text-[var(--credit)]">
                                <AmountDisplay amount={totalReceivable} />
                            </div>
                        </div>

                        <div className="rounded-xl border border-border bg-card p-6 text-card-foreground">
                            <div className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <h3 className="text-[13px] font-medium text-muted-foreground">
                                    Total hutang
                                </h3>
                                <CreditCard
                                    className="h-4 w-4 text-muted-foreground"
                                    strokeWidth={1.5}
                                />
                            </div>
                            <div className="text-2xl font-medium tracking-[-0.02em] text-[var(--debit)]">
                                <AmountDisplay amount={totalDebt} />
                            </div>
                        </div>
                    </div>

                    <div className="lg:hidden">
                        <Button
                            variant="outline"
                            className="h-12 w-full"
                            onClick={() => setIsMobileListModalOpen(true)}
                        >
                            <List className="mr-2 h-4 w-4" />
                            Lihat Daftar Akun
                        </Button>
                    </div>
                </div>

                {/* Right Sidebar List */}
                <div className="hidden lg:col-span-3 lg:block">
                    <div className="mb-4 flex items-center justify-between">
                        <h2 className="text-lg font-semibold">Daftar Akun</h2>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={toggleSort}
                            className="h-8 gap-1 px-2 text-xs"
                        >
                            {sortOrder === 'asc' ? (
                                <ArrowDownAZ className="h-4 w-4" />
                            ) : (
                                <ArrowUpZA className="h-4 w-4" />
                            )}
                            {sortOrder === 'asc' ? 'Asc' : 'Desc'}
                        </Button>
                    </div>
                    {accountListContent}
                </div>
            </div>

            {/* Mobile Modal for Account List */}
            <Dialog
                open={isMobileListModalOpen}
                onOpenChange={setIsMobileListModalOpen}
            >
                <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-[425px]">
                    <DialogHeader className="flex flex-row items-center justify-between">
                        <DialogTitle>Daftar Akun</DialogTitle>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={toggleSort}
                            className="mr-6 h-8 gap-1 px-2 text-xs"
                        >
                            {sortOrder === 'asc' ? (
                                <ArrowDownAZ className="h-4 w-4" />
                            ) : (
                                <ArrowUpZA className="h-4 w-4" />
                            )}
                            {sortOrder === 'asc' ? 'Asc' : 'Desc'}
                        </Button>
                    </DialogHeader>
                    <div className="mt-4">{accountListContent}</div>
                </DialogContent>
            </Dialog>

            <AccountModal
                isOpen={isModalOpen}
                onClose={handleCloseModal}
                onSuccess={fetchAccounts}
                account={selectedAccount}
            />

            <InvestmentAssetsModal
                isOpen={isAssetsModalOpen}
                onClose={handleCloseAssetsModal}
                onSuccess={fetchAccounts}
                account={selectedAccount}
            />

            <SyncBalanceModal
                isOpen={isSyncBalanceModalOpen}
                onClose={handleCloseSyncBalanceModal}
                onSuccess={fetchAccounts}
                account={selectedAccount}
            />

            {/* Delete Confirmation Dialog */}
            <Dialog
                open={isDeleteConfirmOpen}
                onOpenChange={(open) => {
                    if (!open) {
                        setIsDeleteConfirmOpen(false);
                        setAccountToDelete(null);
                        setDeleteReason('');
                    }
                }}
            >
                <DialogContent className="sm:max-w-[400px]">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-destructive">
                            <Trash2 className="h-5 w-5" />
                            Hapus Akun
                        </DialogTitle>
                        <DialogDescription className="pt-2">
                            Apakah Anda yakin ingin menghapus akun{' '}
                            <span className="font-semibold text-foreground">
                                {accountToDelete?.name}
                            </span>
                            ?
                            <br />
                            <span className="mt-1 block text-xs text-destructive">
                                Akun yang memiliki transaksi tidak dapat
                                dihapus.
                            </span>
                        </DialogDescription>
                    </DialogHeader>
                    <div className="py-4">
                        <Label htmlFor="reason" className="text-sm font-medium">
                            Alasan Menghapus (Opsional)
                        </Label>
                        <Input
                            id="reason"
                            value={deleteReason}
                            onChange={(e) => setDeleteReason(e.target.value)}
                            placeholder="Contoh: Akun sudah ditutup, Double input..."
                            className="mt-1.5"
                        />
                    </div>
                    <DialogFooter className="mt-2 gap-2">
                        <Button
                            variant="outline"
                            onClick={() => {
                                setIsDeleteConfirmOpen(false);
                                setAccountToDelete(null);
                            }}
                            disabled={isDeleting}
                        >
                            Batal
                        </Button>
                        <Button
                            variant="destructive"
                            onClick={handleConfirmDelete}
                            disabled={isDeleting}
                        >
                            <Trash2 className="mr-2 h-4 w-4" />
                            {isDeleting ? 'Menghapus...' : 'Ya, Hapus'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
