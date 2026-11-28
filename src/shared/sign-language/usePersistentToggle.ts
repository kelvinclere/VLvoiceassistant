import { useCallback, useState } from 'react';

const read = (key: string): boolean | null => {
    try {
        const value = window.localStorage.getItem(key);
        return value === null ? null : value === 'true';
    } catch {
        return null;
    }
};

const write = (key: string, value: boolean) => {
    try {
        window.localStorage.setItem(key, String(value));
    } catch {
        /* storage unavailable (private mode, blocked): the choice is just not remembered */
    }
};

/** An on/off preference remembered in this browser between visits. */
export const usePersistentToggle = (storageKey: string, defaultValue = false) => {
    const [value, setValue] = useState(() => read(storageKey) ?? defaultValue);
    const set = useCallback((next: boolean) => {
        setValue(next);
        write(storageKey, next);
    }, [storageKey]);
    return [value, set] as const;
};
