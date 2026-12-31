import { Head, usePage, useForm } from '@inertiajs/react';
import { Upload } from 'lucide-react';
import type { FormEventHandler } from 'react';
import { useState } from 'react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { useAppearance } from '@/hooks/use-appearance';
import { edit } from '@/routes/profile';
import type { Auth } from '@/types';

type PageProps = {
    auth: Auth;
    mustVerifyEmail: boolean;
    status?: string;
};

export default function Profile() {
    const { auth } = usePage<PageProps>().props;
    const { appearance, updateAppearance } = useAppearance();

    const { data, setData, patch, errors, processing } = useForm({
        name: auth.user.name,
        email: auth.user.email,
    });

    // Handle First and Last name splitting/combining
    const [firstName, setFirstName] = useState(
        () => auth.user.name.split(' ')[0] || '',
    );
    const [lastName, setLastName] = useState(
        () => auth.user.name.split(' ').slice(1).join(' ') || '',
    );

    const handleFirstNameChange = (val: string) => {
        setFirstName(val);
        setData('name', `${val} ${lastName}`.trim());
    };

    const handleLastNameChange = (val: string) => {
        setLastName(val);
        setData('name', `${firstName} ${val}`.trim());
    };

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        patch(edit.url());
    };

    return (
        <>
            <Head title="Profile settings" />
            <h1 className="sr-only">Profile settings</h1>

            <div className="space-y-10">
                {/* Profile Section */}
                <section>
                    <div className="mb-4">
                        <h2 className="text-xl font-bold tracking-tight">
                            Profile
                        </h2>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Update your photo and personal details.
                        </p>
                    </div>

                    <Card className="border-sidebar-border/70 shadow-sm dark:border-sidebar-border">
                        <form onSubmit={submit}>
                            <CardContent className="space-y-6 p-6">
                                {/* Avatar */}
                                <div className="flex items-center gap-6">
                                    <div className="h-16 w-16 overflow-hidden rounded-full border border-border bg-muted">
                                        <img
                                            src={`https://ui-avatars.com/api/?name=${encodeURIComponent(auth.user.name)}&background=random`}
                                            alt="Avatar"
                                            className="h-full w-full object-cover"
                                        />
                                    </div>
                                    <div className="flex items-center gap-4">
                                        <Button
                                            variant="outline"
                                            type="button"
                                            size="sm"
                                        >
                                            <Upload className="mr-2 h-4 w-4" />{' '}
                                            Upload
                                        </Button>
                                        <button
                                            type="button"
                                            className="text-sm font-medium text-red-600 transition-colors hover:text-red-700"
                                        >
                                            Remove
                                        </button>
                                    </div>
                                </div>

                                {/* Name */}
                                <div>
                                    <div className="grid gap-4 sm:grid-cols-2">
                                        <div className="space-y-2">
                                            <Label htmlFor="firstName">
                                                First name
                                            </Label>
                                            <Input
                                                id="firstName"
                                                value={firstName}
                                                onChange={(e) =>
                                                    handleFirstNameChange(
                                                        e.target.value,
                                                    )
                                                }
                                                required
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="lastName">
                                                Last name
                                            </Label>
                                            <Input
                                                id="lastName"
                                                value={lastName}
                                                onChange={(e) =>
                                                    handleLastNameChange(
                                                        e.target.value,
                                                    )
                                                }
                                            />
                                        </div>
                                    </div>
                                    <InputError
                                        message={errors.name}
                                        className="mt-2"
                                    />
                                </div>

                                {/* Email */}
                                <div className="space-y-2">
                                    <Label htmlFor="email">Email</Label>
                                    <Input
                                        id="email"
                                        type="email"
                                        value={data.email}
                                        onChange={(e) =>
                                            setData('email', e.target.value)
                                        }
                                        required
                                    />
                                    <InputError
                                        message={errors.email}
                                        className="mt-2"
                                    />
                                </div>

                                {/* Country */}
                                <div className="space-y-2">
                                    <Label htmlFor="country">
                                        Country of residence
                                    </Label>
                                    <Select defaultValue="US">
                                        <SelectTrigger id="country">
                                            <SelectValue placeholder="Select country" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="US">
                                                United States
                                            </SelectItem>
                                            <SelectItem value="UK">
                                                United Kingdom
                                            </SelectItem>
                                            <SelectItem value="CA">
                                                Canada
                                            </SelectItem>
                                            <SelectItem value="AU">
                                                Australia
                                            </SelectItem>
                                            <SelectItem value="ID">
                                                Indonesia
                                            </SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>

                                {/* Submit */}
                                <div className="flex justify-end pt-4">
                                    <Button
                                        type="submit"
                                        disabled={processing}
                                        className="bg-blue-600 text-white hover:bg-blue-700"
                                    >
                                        Save Changes
                                    </Button>
                                </div>
                            </CardContent>
                        </form>
                    </Card>
                </section>

                {/* Appearance Section */}
                <section>
                    <div className="mb-4">
                        <h2 className="text-xl font-bold tracking-tight">
                            Appearance
                        </h2>
                    </div>

                    <Card className="border-sidebar-border/70 shadow-sm dark:border-sidebar-border">
                        <CardContent className="p-6">
                            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                                <div>
                                    <h3 className="text-sm font-medium">
                                        Theme
                                    </h3>
                                    <p className="mt-1 text-sm text-muted-foreground">
                                        Override your browser's preferred theme
                                        setting.
                                    </p>
                                </div>
                                <div className="w-full sm:w-48">
                                    <Select
                                        value={appearance}
                                        onValueChange={(val) =>
                                            updateAppearance(val as any)
                                        }
                                    >
                                        <SelectTrigger>
                                            <SelectValue placeholder="System" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="light">
                                                Light
                                            </SelectItem>
                                            <SelectItem value="dark">
                                                Dark
                                            </SelectItem>
                                            <SelectItem value="system">
                                                System
                                            </SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </section>
            </div>
        </>
    );
}

Profile.layout = {
    breadcrumbs: [
        {
            title: 'Profile settings',
            href: edit(),
        },
    ],
};
