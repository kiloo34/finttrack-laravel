import React, { createContext, useContext, useState } from 'react';

interface PrivacyContextType {
    isPrivacyMode: boolean;
    togglePrivacyMode: () => void;
}

const PrivacyContext = createContext<PrivacyContextType>({
    isPrivacyMode: false,
    togglePrivacyMode: () => {},
});

export const usePrivacy = () => useContext(PrivacyContext);

export const PrivacyProvider: React.FC<{ children: React.ReactNode }> = ({
    children,
}) => {
    const [isPrivacyMode, setIsPrivacyMode] = useState(
        () =>
            typeof window !== 'undefined' &&
            localStorage.getItem('privacy_mode') === 'true',
    );

    const togglePrivacyMode = () => {
        setIsPrivacyMode((prev) => {
            const next = !prev;
            localStorage.setItem('privacy_mode', String(next));

            return next;
        });
    };

    return (
        <PrivacyContext.Provider value={{ isPrivacyMode, togglePrivacyMode }}>
            {children}
        </PrivacyContext.Provider>
    );
};
