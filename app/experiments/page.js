'use client';

import { useState } from 'react';
import Link from 'next/link';
import SiteNav from '@/components/Nav';
import { useOffline } from '@/components/OfflineProvider';
import { experiments, subjects } from '@/lib/experiments';
import styles from './experiments.module.css';

const FILTERS = ['All', ...subjects];

const subjectTagClass = {
  Chemistry: 'subject-tag--chemistry',
  Physics: 'subject-tag--physics',
  Biology: 'subject-tag--biology',
};

export default function ExperimentsPage() {
  const [activeFilter, setActiveFilter] = useState('All');
  const {
    isOnline,
    supported,
    savedIds,
    bulkProgress,
    saveExperiment,
    removeExperiment,
    saveAll,
    isSaved,
    isSaving,
  } = useOffline();

  const visibleSubjects =
    activeFilter === 'All' ? subjects : [activeFilter];

  const allIds = experiments.map((e) => e.id);
  const allSaved = allIds.every((id) => savedIds.includes(id));

  return (
    <>
      <SiteNav />
      <main className={styles.page}>
        {/* Page header */}
        <div className={`container ${styles.pageHeader}`}>
          <div className={styles.headerTopRow}>
            <div>
              <h1 className={styles.pageTitle}>Experiments</h1>
              <p className={`text-muted ${styles.pageSubtitle}`}>
                12 guided practicals across Chemistry, Physics and Biology.
              </p>
            </div>

            {supported && (
              <div className={styles.offlineToolbar}>
                <span className={styles.offlineCount}>
                  {savedIds.length} / {experiments.length} saved offline
                </span>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={!isOnline || Boolean(bulkProgress) || allSaved}
                  onClick={() => saveAll(allIds)}
                >
                  {bulkProgress
                    ? `Downloading ${bulkProgress.completed}/${bulkProgress.total}…`
                    : allSaved
                      ? 'All 12 Labs Saved ✓'
                      : 'Download All 12 Labs'}
                </button>
              </div>
            )}
          </div>

          {/* Subject filter tabs */}
          <nav className={styles.filterTabs} aria-label="Filter experiments by subject">
            {FILTERS.map((f) => (
              <button
                key={f}
                id={`filter-${f.toLowerCase()}`}
                className={`${styles.filterTab} ${activeFilter === f ? styles.filterTabActive : ''}`}
                onClick={() => setActiveFilter(f)}
                aria-pressed={activeFilter === f}
              >
                {f}
              </button>
            ))}
          </nav>
        </div>

        <hr className="divider" />

        {/* Subject sections */}
        <div className="container">
          {visibleSubjects.map((subject) => {
            const exps = experiments.filter((e) => e.subject === subject);
            return (
              <section
                key={subject}
                className={styles.subjectSection}
                aria-labelledby={`section-${subject.toLowerCase()}`}
              >
                <div className={styles.subjectHeadRow}>
                  <h2
                    id={`section-${subject.toLowerCase()}`}
                    className={`${styles.subjectHeading} ${styles[`subjectHeading${subject}`]}`}
                  >
                    {subject}
                  </h2>
                  <span className={`subject-tag ${subjectTagClass[subject]}`}>{subject}</span>
                </div>

                <div className={styles.cardGrid}>
                  {exps.map((exp) => {
                    const saved = isSaved(exp.id);
                    const saving = isSaving(exp.id);
                    const unavailableOffline = !isOnline && !saved;

                    return (
                      <article
                        key={exp.id}
                        className={`experiment-card ${styles.card} ${unavailableOffline ? styles.cardDimmed : ''
                          }`}
                      >
                        <h3 className="experiment-card__title">{exp.title}</h3>
                        <p className="experiment-card__desc">{exp.description}</p>

                        <div className={styles.cardActions}>
                          <Link
                            href={`/experiments/${exp.id}`}
                            className={`btn btn-primary ${styles.cardBtn}`}
                            aria-label={`Open ${exp.title}`}
                          >
                            {unavailableOffline ? 'Needs Wi-Fi' : 'Open Experiment →'}
                          </Link>

                          {supported && (
                            <button
                              type="button"
                              className={`${styles.saveBtn} ${saved ? styles.saveBtnSaved : ''
                                }`}
                              disabled={saving || (!saved && !isOnline)}
                              onClick={() =>
                                saved
                                  ? removeExperiment(exp.id)
                                  : saveExperiment(exp.id)
                              }
                              title={
                                saved
                                  ? 'Saved for offline use (click to remove)'
                                  : 'Download this experiment for offline use'
                              }
                            >
                              {saving
                                ? 'Saving…'
                                : saved
                                  ? 'Offline ✓'
                                  : '↓ Save'}
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>

                <hr className="divider" style={{ marginTop: 'var(--sp-12)' }} />
              </section>
            );
          })}
        </div>
      </main>
    </>
  );
}