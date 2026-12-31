import { Head } from '@inertiajs/react';
import TransactionForm from '@/components/transactions/TransactionForm';
import AppLayout from '@/layouts/app-layout';

export default function CreateTransaction() {
    return (
        <>
            <Head title="New Transaction" />
            <div className="flex flex-1 flex-col gap-6 p-6">
                <div className="mb-4 flex items-center justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">
                            New transaction
                        </h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Add a new expense, income, or transfer to your
                            tracker.
                        </p>
                    </div>
                </div>

                <TransactionForm />
            </div>
        </>
    );
}

CreateTransaction.layout = (page: any) => (
    <AppLayout
        breadcrumbs={[
            { title: 'Transactions', href: '/transactions' },
            { title: 'New transaction', href: '/transactions/create' },
        ]}
    >
        {page}
    </AppLayout>
);
