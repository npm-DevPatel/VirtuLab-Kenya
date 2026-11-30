'use client';

import Link from 'next/link';
import { useAuth } from '@/components/AuthProvider';
import styles from './about.module.css';

export default function AboutHeroActions() {
    const { user, loading } = useAuth();

    return (
        <div className={styles.heroActions}>
            <Link href="/experiments" className="btn btn-primary">
                Explore All 12 Experiments →
            </Link>
            {!loading && !user && (
                <Link href="/signup" className="btn btn-secondary">
                    Create Free Account
                </Link>
            )}
        </div>
    );
}