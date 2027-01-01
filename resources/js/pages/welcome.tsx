import { Head, Link, usePage } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { dashboard, login, register } from '@/routes';
import type { PageProps } from '@/types';

const PREVIEW_ROWS = [
    {
        id: 'salary',
        title: 'Monthly salary',
        meta: 'BCA Checking · 1 Jan',
        amount: '+ Rp 12.500.000',
        tone: 'credit' as const,
    },
    {
        id: 'transfer',
        title: 'Transfer to Bibit RDPU',
        meta: 'BCA Checking → Bibit · 1 Jan',
        amount: 'Rp 2.000.000',
        tone: 'transfer' as const,
    },
    {
        id: 'internet',
        title: 'Fiber internet bill',
        meta: 'GoPay · Recurring · 31 Dec',
        amount: '- Rp 385.000',
        tone: 'debit' as const,
    },
    {
        id: 'groceries',
        title: 'Weekly groceries',
        meta: 'BCA Checking · 30 Dec',
        amount: '- Rp 640.000',
        tone: 'debit' as const,
    },
];

export default function Welcome() {
    const { auth } = usePage<PageProps>().props;

    return (
        <>
            <Head title="Finance Tracker" />
            <div className="min-h-screen bg-background text-foreground">
                <div className="mx-auto w-full max-w-[1440px] px-4 pb-16 sm:px-8">
                    <header className="flex h-18 items-center justify-between gap-4 border-b border-border">
                        <Link
                            href="/"
                            className="inline-flex items-center gap-2.5 text-[15px] font-semibold tracking-tight whitespace-nowrap text-foreground"
                        >
                            <span
                                className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-primary text-primary-foreground"
                                aria-hidden="true"
                            >
                                <svg
                                    width="14"
                                    height="14"
                                    viewBox="0 0 16 16"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.6"
                                >
                                    <path d="M3 4h10M3 8h7M3 12h10" />
                                </svg>
                            </span>
                            Finance Tracker
                        </Link>

                        <nav className="flex items-center gap-2">
                            {auth.user ? (
                                <Button asChild className="min-h-11">
                                    <Link href={dashboard()}>Dashboard</Link>
                                </Button>
                            ) : (
                                <>
                                    <Button
                                        asChild
                                        variant="ghost"
                                        className="min-h-11"
                                    >
                                        <Link href={login()}>Log in</Link>
                                    </Button>
                                    <Button asChild className="min-h-11">
                                        <Link href={register()}>
                                            Create account
                                        </Link>
                                    </Button>
                                </>
                            )}
                        </nav>
                    </header>

                    <main>
                        <section className="grid grid-cols-1 items-center gap-10 py-10 sm:py-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] lg:gap-12 lg:py-16">
                            <div className="flex min-w-0 flex-col gap-5">
                                <h1 className="max-w-[15ch] text-3xl leading-[1.08] font-medium tracking-[-0.025em] text-foreground sm:text-4xl lg:text-[44px]">
                                    Personal ledger for every account you hold
                                </h1>
                                <p className="max-w-[44ch] text-base leading-relaxed text-muted-foreground">
                                    Track bank accounts, e-wallets, investments,
                                    and recurring bills in one double-entry
                                    record without spreadsheets or noisy charts.
                                </p>
                                <div className="flex flex-wrap items-center gap-3 pt-1">
                                    <Button asChild className="min-h-11 px-5">
                                        <Link
                                            href={
                                                auth.user
                                                    ? dashboard()
                                                    : register()
                                            }
                                        >
                                            {auth.user
                                                ? 'Open dashboard'
                                                : 'Start tracking'}
                                        </Link>
                                    </Button>
                                    {!auth.user && (
                                        <a
                                            href="/auth/google/redirect"
                                            className="inline-flex min-h-11 items-center justify-center rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                                        >
                                            Sign in with Google
                                        </a>
                                    )}
                                </div>
                            </div>

                            <div
                                className="min-w-0 overflow-hidden rounded-xl border border-border bg-card"
                                aria-label="Ledger preview"
                            >
                                <div className="flex flex-col gap-1 px-5 pt-5 pb-4 sm:flex-row sm:items-baseline sm:justify-between">
                                    <div>
                                        <p className="text-[13px] font-medium text-muted-foreground">
                                            Net worth
                                        </p>
                                        <p className="mt-1 font-mono text-2xl font-medium tracking-tight text-foreground tabular-nums sm:text-[28px]">
                                            Rp 42.850.000
                                        </p>
                                    </div>
                                    <p className="text-xs whitespace-nowrap text-muted-foreground">
                                        January 2027
                                    </p>
                                </div>

                                <div className="grid grid-cols-2 border-t border-border bg-muted/70">
                                    <div className="px-5 py-3">
                                        <p className="text-xs text-muted-foreground">
                                            Income
                                        </p>
                                        <p className="mt-0.5 font-mono text-sm font-medium text-[var(--credit)] tabular-nums">
                                            + Rp 12.500.000
                                        </p>
                                    </div>
                                    <div className="border-l border-border px-5 py-3">
                                        <p className="text-xs text-muted-foreground">
                                            Expenses
                                        </p>
                                        <p className="mt-0.5 font-mono text-sm font-medium text-[var(--debit)] tabular-nums">
                                            - Rp 3.420.000
                                        </p>
                                    </div>
                                </div>

                                <div className="flex flex-col">
                                    {PREVIEW_ROWS.map((row) => (
                                        <div
                                            key={row.id}
                                            className={`flex items-center justify-between gap-3 border-t border-l-2 border-border px-5 py-3.5 transition-colors hover:bg-muted/60 ${
                                                row.tone === 'credit'
                                                    ? 'border-l-[var(--credit)]'
                                                    : row.tone === 'debit'
                                                      ? 'border-l-[var(--debit)]'
                                                      : 'border-l-border'
                                            }`}
                                        >
                                            <div className="min-w-0">
                                                <p className="truncate text-sm font-medium text-foreground">
                                                    {row.title}
                                                </p>
                                                <p className="text-xs text-muted-foreground">
                                                    {row.meta}
                                                </p>
                                            </div>
                                            <span
                                                className={`shrink-0 font-mono text-sm font-medium whitespace-nowrap tabular-nums ${
                                                    row.tone === 'credit'
                                                        ? 'text-[var(--credit)]'
                                                        : row.tone === 'debit'
                                                          ? 'text-[var(--debit)]'
                                                          : 'text-foreground'
                                                }`}
                                            >
                                                {row.amount}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </section>

                        <section className="grid grid-cols-1 gap-6 border-t border-border pt-8 sm:grid-cols-2 lg:grid-cols-3">
                            <div className="space-y-2">
                                <h2 className="text-[15px] font-medium text-foreground">
                                    Double-entry transfers
                                </h2>
                                <p className="text-sm leading-relaxed text-muted-foreground">
                                    Moving money between your own accounts posts
                                    matching debit and credit entries so total
                                    wealth stays accurate.
                                </p>
                            </div>
                            <div className="space-y-2">
                                <h2 className="text-[15px] font-medium text-foreground">
                                    Cash and investment accounts
                                </h2>
                                <p className="text-sm leading-relaxed text-muted-foreground">
                                    Keep bank balances, e-wallets, stocks, and
                                    mutual funds reconciled inside one ledger.
                                </p>
                            </div>
                            <div className="space-y-2">
                                <h2 className="text-[15px] font-medium text-foreground">
                                    Recurring schedules
                                </h2>
                                <p className="text-sm leading-relaxed text-muted-foreground">
                                    Automate fixed income and bills with draft
                                    confirmation and holiday workday shifting.
                                </p>
                            </div>
                        </section>
                    </main>
                </div>
            </div>
        </>
    );
}
