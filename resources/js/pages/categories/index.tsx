import { Head } from '@inertiajs/react';
import { Plus, Tags, Edit2, TrendingDown, TrendingUp } from 'lucide-react';
import { useState, useEffect } from 'react';
import CategoryModal from '@/components/categories/CategoryModal';
import { Button } from '@/components/ui/button';
import axios from '@/lib/axios';
import type { Category } from '@/types/finance';

export default function CategoriesIndex() {
    const [categories, setCategories] = useState<Category[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [selectedCategory, setSelectedCategory] = useState<Category | null>(
        null,
    );

    const fetchCategories = async () => {
        setIsLoading(true);

        try {
            const response = await axios.get<{ data: Category[] }>(
                '/categories',
            );
            setCategories(response.data.data);
        } catch (error) {
            console.error('Failed to fetch categories', error);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        const loadCategories = async () => {
            try {
                const response = await axios.get<{ data: Category[] }>(
                    '/categories',
                );
                setCategories(response.data.data);
            } catch (error) {
                console.error('Failed to fetch categories', error);
            } finally {
                setIsLoading(false);
            }
        };

        void loadCategories();
    }, []);

    const handleOpenModal = (category?: Category) => {
        setSelectedCategory(category || null);
        setIsModalOpen(true);
    };

    const handleCloseModal = () => {
        setIsModalOpen(false);
        setSelectedCategory(null);
    };

    const [expandedCategories, setExpandedCategories] = useState<
        Record<number, boolean>
    >({});

    const toggleExpand = (id: number, e: React.MouseEvent) => {
        e.stopPropagation();
        setExpandedCategories((prev) => ({
            ...prev,
            [id]: !prev[id],
        }));
    };

    // Build hierarchical tree
    const rootCategories = categories.filter((c) => c.parent_id === null);

    const incomeCategories = rootCategories.filter((c) => c.type === 'income');
    const expenseCategories = rootCategories.filter(
        (c) => c.type === 'expense',
    );

    const renderCategoryItem = (category: Category, isSubcategory = false) => {
        const children = categories.filter((c) => c.parent_id === category.id);
        const tickClass =
            category.type === 'income'
                ? 'border-l-[var(--credit)]'
                : 'border-l-[var(--debit)]';
        const isExpanded = !!expandedCategories[category.id];

        return (
            <div key={category.id} className="space-y-2">
                <div
                    className={`flex items-center justify-between rounded-xl border border-l-2 border-border bg-card p-4 transition-colors ${tickClass} ${isSubcategory ? 'ml-8 bg-muted/30' : ''} ${children.length > 0 ? 'cursor-pointer hover:bg-muted/60' : ''}`}
                    onClick={(e) => {
                        if (children.length > 0) {
                            toggleExpand(category.id, e);
                        }
                    }}
                >
                    <div className="flex items-center gap-3">
                        <Tags
                            className="h-4 w-4 text-muted-foreground"
                            strokeWidth={1.5}
                        />
                        <span className="font-medium">{category.name}</span>
                        {children.length > 0 && !isSubcategory && (
                            <span className="text-xs text-muted-foreground tabular-nums">
                                {children.length} sub
                            </span>
                        )}
                    </div>
                    <div className="flex items-center gap-2">
                        <Button
                            variant="ghost"
                            size="icon"
                            onClick={(e) => {
                                e.stopPropagation();
                                handleOpenModal(category);
                            }}
                        >
                            <Edit2 className="h-4 w-4" />
                        </Button>
                        {children.length > 0 && (
                            <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-muted-foreground"
                                onClick={(e) => toggleExpand(category.id, e)}
                            >
                                <svg
                                    xmlns="http://www.w3.org/2000/svg"
                                    width="24"
                                    height="24"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    className={`h-4 w-4 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`}
                                >
                                    <path d="m6 9 6 6 6-6" />
                                </svg>
                            </Button>
                        )}
                    </div>
                </div>

                {/* Render children */}
                {children.length > 0 && isExpanded && (
                    <div className="mt-2 animate-in space-y-2 duration-200 fade-in slide-in-from-top-2">
                        {children.map((child) =>
                            renderCategoryItem(child, true),
                        )}
                    </div>
                )}
            </div>
        );
    };

    return (
        <div className="mx-auto flex h-full w-full max-w-[1600px] flex-1 flex-col gap-6 p-4 sm:p-6 lg:p-8">
            <Head title="Categories" />

            <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0">
                    <h1 className="text-2xl font-medium tracking-[-0.02em]">
                        Categories
                    </h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Organize your income and expenses.
                    </p>
                </div>
                <Button
                    className="min-h-11 w-full sm:w-auto"
                    onClick={() => handleOpenModal()}
                >
                    <Plus className="h-4 w-4" strokeWidth={1.75} /> Add category
                </Button>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
                {/* Expense Categories */}
                <div className="space-y-4">
                    <div className="flex items-center gap-2">
                        <TrendingDown
                            className="h-4 w-4 text-muted-foreground"
                            strokeWidth={1.5}
                        />
                        <h2 className="text-base font-medium">
                            Expense categories
                        </h2>
                    </div>
                    <div className="grid gap-3">
                        {isLoading ? (
                            <p className="text-sm text-muted-foreground">
                                Loading
                            </p>
                        ) : expenseCategories.length === 0 ? (
                            <div className="rounded-xl border border-dashed bg-card py-6 text-center">
                                <p className="text-sm text-muted-foreground">
                                    No expense categories yet
                                </p>
                            </div>
                        ) : (
                            expenseCategories.map((category) =>
                                renderCategoryItem(category),
                            )
                        )}
                    </div>
                </div>

                {/* Income Categories */}
                <div className="space-y-4">
                    <div className="flex items-center gap-2">
                        <TrendingUp
                            className="h-4 w-4 text-muted-foreground"
                            strokeWidth={1.5}
                        />
                        <h2 className="text-base font-medium">
                            Income categories
                        </h2>
                    </div>
                    <div className="grid gap-3">
                        {isLoading ? (
                            <p className="text-sm text-muted-foreground">
                                Loading
                            </p>
                        ) : incomeCategories.length === 0 ? (
                            <div className="rounded-xl border border-dashed bg-card py-6 text-center">
                                <p className="text-sm text-muted-foreground">
                                    No income categories yet
                                </p>
                            </div>
                        ) : (
                            incomeCategories.map((category) =>
                                renderCategoryItem(category),
                            )
                        )}
                    </div>
                </div>
            </div>

            <CategoryModal
                isOpen={isModalOpen}
                onClose={handleCloseModal}
                onSuccess={fetchCategories}
                category={selectedCategory}
                allCategories={categories}
            />
        </div>
    );
}
