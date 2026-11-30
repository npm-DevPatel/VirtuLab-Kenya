import Link from 'next/link';
import SiteNav from '@/components/Nav';
import { experiments, subjects } from '@/lib/experiments';
import styles from './about.module.css';

export const metadata = {
    title: 'About — VirtuLab Kenya',
    description:
        'Learn how VirtuLab Kenya delivers 12 interactive 3D KCSE Chemistry, Physics, and Biology practicals in the browser — online and completely offline.',
};

const subjectTagClass = {
    Chemistry: 'subject-tag--chemistry',
    Physics: 'subject-tag--physics',
    Biology: 'subject-tag--biology',
};

const capabilities = [
    {
        code: '01',
        title: 'Interactive 3D Laboratory Bench',
        body: 'Every practical takes place inside a shared 3D Kenyan school science laboratory built with Three.js. Orbit 360°, zoom into graduated scales, switch camera presets, and toggle 3D apparatus labels whenever you want guidance.',
    },
    {
        code: '02',
        title: 'Guided KCSE Paper 3 Procedures',
        body: 'Follow step-by-step practical workflows aligned to KCSE Chemistry (233/3), Physics (232/3), and Biology (231/3). Each step unlocks authentic apparatus actions—pipetting, dropwise titration, heating, focusing lenses, timing oscillations, and testing specimens.',
    },
    {
        code: '03',
        title: 'Live Instruments & Scientific Readouts',
        body: 'Read optical meniscus zoom loupes, digital calorimetry loggers, voltmeters and ammeters, analytical balances, stopwatches, and live KCSE observation tables directly in the collapsible experiment sidebar.',
    },
    {
        code: '04',
        title: 'Zero Reagents, Zero Risk, Unlimited Practice',
        body: 'Reset any experiment in one click to repeat concordant titration trials, test different circuit currents, or revise food tests without consumable costs, broken glassware, or chemical hazards.',
    },
];

const offlineSteps = [
    {
        step: '01',
        title: 'Sign in once while connected',
        desc: 'Log into your student or teacher account on Wi-Fi or mobile data. Firebase stores your session locally on the device so it remains active when you go offline.',
    },
    {
        step: '02',
        title: 'Save individual labs—or all 12 at once',
        desc: 'On the Experiments page, click "Save Offline" on any practical card, or click "Download All 12 Labs" in the top bar. VirtuLab pre-caches the page, styles, and full 3D Three.js simulation modules.',
    },
    {
        step: '03',
        title: 'Install as an app & run with Wi-Fi off',
        desc: 'Use your browser’s "Install App" / "Add to Home Screen" prompt for a full-screen standalone experience. Even with airplane mode on, saved 3D practicals launch smoothly straight from local storage.',
    },
];

export default function AboutPage() {
    return (
        <>
            <SiteNav />
            <main className={styles.page}>
                {/* Hero */}
                <section className={styles.hero}>
                    <div className="container">
                        <span className={`mono ${styles.eyebrow}`}>ABOUT VIRTULAB KENYA</span>
                        <h1 className={styles.heroTitle}>
                            Hands-on KCSE science practicals—accessible on any school computer, online or offline.
                        </h1>
                        <p className={styles.heroLead}>
                            VirtuLab Kenya is a browser-based 3D virtual laboratory built to help Kenyan
                            secondary school students and teachers practice core Chemistry, Physics, and
                            Biology practicals without being held back by limited apparatus, costly
                            reagents, or unreliable internet connections.
                        </p>
                        <div className={styles.heroActions}>
                            <Link href="/experiments" className="btn btn-primary">
                                Explore All 12 Experiments →
                            </Link>
                            <Link href="/signup" className="btn btn-secondary">
                                Create Free Account
                            </Link>
                        </div>

                        {/* Key stats strip */}
                        <div className={styles.statsGrid}>
                            <div className={styles.statCard}>
                                <span className={`mono ${styles.statNum}`}>12</span>
                                <span className={styles.statLabel}>Full 3D KCSE Practicals</span>
                            </div>
                            <div className={styles.statCard}>
                                <span className={`mono ${styles.statNum}`}>3</span>
                                <span className={styles.statLabel}>Core Sciences (Chem · Phys · Bio)</span>
                            </div>
                            <div className={styles.statCard}>
                                <span className={`mono ${styles.statNum}`}>100%</span>
                                <span className={styles.statLabel}>Browser WebGL &amp; Offline-Capable</span>
                            </div>
                            <div className={styles.statCard}>
                                <span className={`mono ${styles.statNum}`}>0</span>
                                <span className={styles.statLabel}>Plugins or Heavy Downloads Needed</span>
                            </div>
                        </div>
                    </div>
                </section>

                <hr className="divider" />

                {/* Mission / Why we built it */}
                <section className={styles.section}>
                    <div className={`container ${styles.twoCol}`}>
                        <div>
                            <span className={`mono ${styles.sectionTag}`}>THE MISSION</span>
                            <h2 className={styles.sectionTitle}>Bridging the practical science gap</h2>
                        </div>
                        <div className={styles.prose}>
                            <p>
                                In the KCSE curriculum, Paper 3 practicals are a decisive part of every
                                student&rsquo;s science grade. Yet across many Kenyan secondary schools,
                                large class sizes, recurring chemical costs, and limited laboratory glassware
                                mean students often watch demonstrations from the back of the room instead of
                                running procedures themselves.
                            </p>
                            <p>
                                VirtuLab Kenya puts a fully equipped 3D laboratory bench in every browser.
                                Students can practice procedures step by step—measuring volumes, watching
                                colour transitions and precipitates form, aligning optical benches, timing
                                pendulums, and applying dichotomous keys—as many times as they need before
                                stepping into an exam room.
                            </p>
                        </div>
                    </div>
                </section>

                <hr className="divider" />

                {/* What you can do */}
                <section className={styles.section}>
                    <div className="container">
                        <span className={`mono ${styles.sectionTag}`}>WHAT YOU CAN DO</span>
                        <h2 className={styles.sectionTitle}>Built for active practical learning</h2>
                        <p className={`text-muted ${styles.sectionLead}`}>
                            Every simulation pairs real-time 3D apparatus with structured scientific instrumentation.
                        </p>

                        <div className={styles.capGrid}>
                            {capabilities.map((item) => (
                                <article key={item.code} className={styles.capCard}>
                                    <span className={`mono ${styles.capCode}`}>{item.code}</span>
                                    <h3 className={styles.capTitle}>{item.title}</h3>
                                    <p className={styles.capBody}>{item.body}</p>
                                </article>
                            ))}
                        </div>
                    </div>
                </section>

                <hr className="divider" />

                {/* Offline-First PWA Feature Highlight */}
                <section className={`${styles.section} ${styles.offlineSection}`} id="offline-mode">
                    <div className="container">
                        <div className={styles.offlineHeader}>
                            <div>
                                <span className={`mono ${styles.sectionTag}`}>OFFLINE-FIRST PWA</span>
                                <h2 className={styles.sectionTitle}>Works without Wi-Fi or mobile data</h2>
                            </div>
                            <p className={styles.offlineIntro}>
                                Because every 3D scene and procedural texture is rendered directly on your
                                device with WebGL—not streamed from a remote server—VirtuLab Kenya can be
                                cached locally and used anywhere, including rural computer labs and homes with
                                intermittent connectivity.
                            </p>
                        </div>

                        <div className={styles.stepsGrid}>
                            {offlineSteps.map((s) => (
                                <div key={s.step} className={styles.stepCard}>
                                    <span className={`mono ${styles.stepBadge}`}>STEP {s.step}</span>
                                    <h3 className={styles.stepTitle}>{s.title}</h3>
                                    <p className={styles.stepDesc}>{s.desc}</p>
                                </div>
                            ))}
                        </div>

                        <div className={styles.offlineCallout}>
                            <div>
                                <strong>Offline status indicator included:</strong> Whenever your device
                                disconnects, VirtuLab displays an Offline Mode banner showing how many
                                practicals are saved locally and keeps all cached labs ready to launch.
                            </div>
                            <Link href="/experiments" className="btn btn-primary">
                                Manage Offline Labs →
                            </Link>
                        </div>
                    </div>
                </section>

                <hr className="divider" />

                {/* Complete 12-Experiment Curriculum Coverage */}
                <section className={styles.section}>
                    <div className="container">
                        <span className={`mono ${styles.sectionTag}`}>CURRICULUM COVERAGE</span>
                        <h2 className={styles.sectionTitle}>All 12 KCSE Practicals Included</h2>
                        <p className={`text-muted ${styles.sectionLead}`}>
                            Four guided 3D experiments in each core science, ready to launch or save offline.
                        </p>

                        <div className={styles.subjectGrid}>
                            {subjects.map((subject) => {
                                const subjectExps = experiments.filter((e) => e.subject === subject);
                                return (
                                    <div key={subject} className={styles.subjectCard}>
                                        <div className={styles.subjectCardHead}>
                                            <h3 className={styles.subjectCardTitle}>{subject}</h3>
                                            <span className={`subject-tag ${subjectTagClass[subject]}`}>
                                                {subjectExps.length} Labs
                                            </span>
                                        </div>
                                        <ul className={styles.expList}>
                                            {subjectExps.map((exp) => (
                                                <li key={exp.id}>
                                                    <Link href={`/experiments/${exp.id}`} className={styles.expLink}>
                                                        <span>{exp.title}</span>
                                                        <span aria-hidden="true">→</span>
                                                    </Link>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </section>

                <hr className="divider" />

                {/* Architecture & Closing CTA */}
                <section className={styles.section}>
                    <div className={`container ${styles.twoCol}`}>
                        <div>
                            <span className={`mono ${styles.sectionTag}`}>HOW IT&rsquo;S ENGINEERED</span>
                            <h2 className={styles.sectionTitle}>Lightweight by design</h2>
                        </div>
                        <div className={styles.prose}>
                            <p>
                                VirtuLab Kenya is built with <strong>Next.js App Router</strong>,{' '}
                                <strong>Three.js</strong> for client-side WebGL rendering,{' '}
                                <strong>Firebase Authentication</strong> with local session persistence, and a
                                custom <strong>Service Worker + Cache API</strong> engine for Progressive Web
                                App (PWA) offline support.
                            </p>
                            <p>
                                All 12 experiments share one unified laboratory environment and interface shell,
                                keeping download sizes compact so schools can cache the entire laboratory suite
                                in seconds.
                            </p>
                            <div className={styles.bottomCta}>
                                <Link href="/experiments" className="btn btn-primary">
                                    Open the Experiment Catalogue →
                                </Link>
                            </div>
                        </div>
                    </div>
                </section>
            </main>
        </>
    );
}