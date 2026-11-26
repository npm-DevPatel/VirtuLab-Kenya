'use client';

import { useState } from 'react';
import Link from 'next/link';
import SiteNav from '@/components/Nav';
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

  const visibleSubjects =
    activeFilter === 'All' ? subjects : [activeFilter];

  return (
    <>
      <SiteNav />
      <main className={styles.page}>
        {/* Page header */}
        <div className={`container ${styles.pageHeader}`}>
          <h1 className={styles.pageTitle}>Experiments</h1>
          <p className={`text-muted ${styles.pageSubtitle}`}>
            12 guided practicals across Chemistry, Physics and Biology.
          </p>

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
                  {exps.map((exp) => (
                    <article
                      key={exp.id}
                      className={`experiment-card ${styles.card}`}
                    >
                      <h3 className="experiment-card__title">{exp.title}</h3>
                      <p className="experiment-card__desc">{exp.description}</p>
                      <Link
                        href={`/experiments/${exp.id}`}
                        className={`btn btn-primary ${styles.cardBtn}`}
                        aria-label={`Open ${exp.title}`}
                      >
                        Open Experiment →
                      </Link>
                    </article>
                  ))}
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