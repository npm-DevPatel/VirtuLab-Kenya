'use client';

import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
    registerServiceWorker,
    getSavedExperimentIds,
    saveExperimentOffline,
    removeExperimentOffline,
    saveAllExperimentsOffline,
    isOfflineSupported,
} from '@/lib/offline';

const OfflineContext = createContext({
    isOnline: true,
    supported: false,
    savedIds: [],
    savingIds: [],
    bulkProgress: null,
    saveExperiment: async () => { },
    removeExperiment: async () => { },
    saveAll: async () => { },
    isSaved: () => false,
    isSaving: () => false,
});

export function OfflineProvider({ children }) {
    const [isOnline, setIsOnline] = useState(true);
    const [supported, setSupported] = useState(false);
    const [savedIds, setSavedIds] = useState([]);
    const [savingIds, setSavingIds] = useState([]);
    const [bulkProgress, setBulkProgress] = useState(null);

    useEffect(() => {
        setSupported(isOfflineSupported());
        setIsOnline(navigator.onLine);
        setSavedIds(getSavedExperimentIds());

        registerServiceWorker();

        const handleOnline = () => setIsOnline(true);
        const handleOffline = () => setIsOnline(false);

        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);
        return () => {
            window.removeEventListener('online', handleOnline);
            window.removeEventListener('offline', handleOffline);
        };
    }, []);

    const saveExperiment = useCallback(async (expId) => {
        setSavingIds((prev) => (prev.includes(expId) ? prev : [...prev, expId]));
        try {
            const updated = await saveExperimentOffline(expId);
            setSavedIds(updated);
            return true;
        } catch (err) {
            console.error(`Could not save ${expId} offline:`, err);
            return false;
        } finally {
            setSavingIds((prev) => prev.filter((id) => id !== expId));
        }
    }, []);

    const removeExperiment = useCallback(async (expId) => {
        const updated = await removeExperimentOffline(expId);
        setSavedIds(updated);
    }, []);

    const saveAll = useCallback(async (expIds) => {
        setBulkProgress({ completed: 0, total: expIds.length, currentId: expIds[0] });
        try {
            const updated = await saveAllExperimentsOffline(expIds, setBulkProgress);
            setSavedIds(updated);
        } catch (err) {
            console.error('Bulk offline download failed:', err);
        } finally {
            setBulkProgress(null);
        }
    }, []);

    const isSaved = useCallback((expId) => savedIds.includes(expId), [savedIds]);
    const isSaving = useCallback((expId) => savingIds.includes(expId), [savingIds]);

    return (
        <OfflineContext.Provider
            value={{
                isOnline,
                supported,
                savedIds,
                savingIds,
                bulkProgress,
                saveExperiment,
                removeExperiment,
                saveAll,
                isSaved,
                isSaving,
            }}
        >
            {!isOnline && (
                <div
                    role="status"
                    style={{
                        background: '#141413',
                        color: '#f7f5f0',
                        fontSize: '12.5px',
                        padding: '8px 16px',
                        textAlign: 'center',
                        borderBottom: '2px solid #14b8a6',
                        position: 'sticky',
                        top: 0,
                        zIndex: 2000,
                    }}
                >
                    <strong>Offline Mode</strong> — Showing locally saved VirtuLab Kenya
                    experiments ({savedIds.length} available offline).
                </div>
            )}
            {children}
        </OfflineContext.Provider>
    );
}

export const useOffline = () => useContext(OfflineContext);