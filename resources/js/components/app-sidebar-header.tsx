import { Eye, EyeOff } from 'lucide-react';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { NotificationDropdown } from '@/components/NotificationDropdown';
import { Button } from '@/components/ui/button';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { usePrivacy } from '@/contexts/PrivacyContext';
import type { BreadcrumbItem as BreadcrumbItemType } from '@/types';

export function AppSidebarHeader({
    breadcrumbs = [],
}: {
    breadcrumbs?: BreadcrumbItemType[];
}) {
    const { isPrivacyMode, togglePrivacyMode } = usePrivacy();

    return (
        <header className="flex h-16 shrink-0 items-center gap-2 border-b border-sidebar-border/50 px-6 transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12 md:px-4">
            <div className="flex items-center gap-2">
                <SidebarTrigger className="-ml-1" />
                <Breadcrumbs breadcrumbs={breadcrumbs} />
            </div>

            <div className="ml-auto flex items-center gap-2">
                <NotificationDropdown />
                <Button
                    variant="ghost"
                    size="icon"
                    onClick={togglePrivacyMode}
                    className="h-8 w-8 text-muted-foreground hover:text-foreground"
                    title={isPrivacyMode ? 'Show balances' : 'Hide balances'}
                >
                    {isPrivacyMode ? (
                        <EyeOff className="h-4 w-4" />
                    ) : (
                        <Eye className="h-4 w-4" />
                    )}
                </Button>
            </div>
        </header>
    );
}
