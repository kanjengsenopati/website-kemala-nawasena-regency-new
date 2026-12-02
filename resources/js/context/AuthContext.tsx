import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { adminApi, getAuthToken, setAuthToken } from '../lib/api';
import type { AdminUser } from '../types/domain';

interface AuthContextValue {
    user: AdminUser | null;
    loading: boolean;
    login: (email: string, password: string) => Promise<void>;
    logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<AdminUser | null>(null);
    const [loading, setLoading] = useState<boolean>(true);

    useEffect(() => {
        const token = getAuthToken();
        if (!token) {
            setLoading(false);
            return;
        }
        adminApi
            .me()
            .then((u) => setUser(u))
            .catch(() => {
                setAuthToken(null);
                setUser(null);
            })
            .finally(() => setLoading(false));
    }, []);

    const login = useCallback(async (email: string, password: string) => {
        const res = await adminApi.login(email, password);
        setAuthToken(res.token);
        setUser(res.user);
    }, []);

    const logout = useCallback(async () => {
        try {
            await adminApi.logout();
        } catch {
            // ignore network errors on logout
        } finally {
            setAuthToken(null);
            setUser(null);
        }
    }, []);

    return (
        <AuthContext.Provider value={{ user, loading, login, logout }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth(): AuthContextValue {
    const ctx = useContext(AuthContext);
    if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
    return ctx;
}
