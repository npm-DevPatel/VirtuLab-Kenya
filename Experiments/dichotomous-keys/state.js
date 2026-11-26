// KCSE Biology Paper 3 (231/3) — Experiment 12: Dichotomous Keys & Specimen Identification
// 6 Botanical Leaf Specimens (A–F) keyed through a 5-couplet KCSE dichotomous key

export const SPECIMEN_CATALOG = {
    A: {
        id: 'A',
        commonName: 'Maize Leaf',
        scientificName: 'Zea mays',
        taxonGroup: 'Monocotyledonae',
        leafType: 'Simple',
        venation: 'Parallel',
        marginOrForm: 'Entire, narrow linear blade',
        lengthCm: 13.8,
        steps: ['1a', '2a'],
        pathway: '1a → 2a',
        diagnosticFeature: 'Single linear lamina with parallel longitudinal veins',
        accentHex: '#10b981',
    },
    B: {
        id: 'B',
        commonName: 'Hibiscus Leaf',
        scientificName: 'Hibiscus sp.',
        taxonGroup: 'Dicotyledonae',
        leafType: 'Simple',
        venation: 'Network (Reticulate)',
        marginOrForm: 'Serrated (toothed) margin',
        lengthCm: 9.4,
        steps: ['1a', '2b', '3a'],
        pathway: '1a → 2b → 3a',
        diagnosticFeature: 'Broad ovate lamina with network veins & toothed margin',
        accentHex: '#059669',
    },
    C: {
        id: 'C',
        commonName: 'Mango Leaf',
        scientificName: 'Mangifera indica',
        taxonGroup: 'Dicotyledonae',
        leafType: 'Simple',
        venation: 'Network (Reticulate)',
        marginOrForm: 'Entire (smooth) margin',
        lengthCm: 12.6,
        steps: ['1a', '2b', '3b'],
        pathway: '1a → 2b → 3b',
        diagnosticFeature: 'Glossy lanceolate lamina with smooth margin & network veins',
        accentHex: '#0d9488',
    },
    D: {
        id: 'D',
        commonName: 'Acacia Leaf',
        scientificName: 'Acacia sp.',
        taxonGroup: 'Mimosoideae',
        leafType: 'Compound',
        venation: 'Network (Reticulate)',
        marginOrForm: 'Bipinnate (secondary rachillae)',
        lengthCm: 11.2,
        steps: ['1b', '4a'],
        pathway: '1b → 4a',
        diagnosticFeature: 'Main rachis divides into secondary pinnae with tiny pinnules',
        accentHex: '#d97706',
    },
    E: {
        id: 'E',
        commonName: 'Bean Leaf',
        scientificName: 'Phaseolus vulgaris',
        taxonGroup: 'Papilionoideae',
        leafType: 'Compound',
        venation: 'Network (Reticulate)',
        marginOrForm: 'Trifoliate (3 broad leaflets)',
        lengthCm: 10.5,
        steps: ['1b', '4b', '5a'],
        pathway: '1b → 4b → 5a',
        diagnosticFeature: 'Three distinct ovate leaflets attached to one petiole',
        accentHex: '#ea580c',
    },
    F: {
        id: 'F',
        commonName: 'Cassia Leaf',
        scientificName: 'Senna (Cassia) sp.',
        taxonGroup: 'Caesalpinioideae',
        leafType: 'Compound',
        venation: 'Network (Reticulate)',
        marginOrForm: 'Pinnate (>3 paired leaflets)',
        lengthCm: 12.1,
        steps: ['1b', '4b', '5b'],
        pathway: '1b → 4b → 5b',
        diagnosticFeature: '4 opposite pairs of smooth leaflets along unbranched rachis',
        accentHex: '#c2410c',
    },
};

export const DICHOTOMOUS_COUPLETS = [
    { num: 1, a: 'Leaf simple (single undivided lamina) ............ Go to 2', b: 'Leaf compound (divided into leaflets) ............ Go to 4' },
    { num: 2, a: 'Parallel venation (linear blade) ..................... Specimen A (Zea mays)', b: 'Network (reticulate) venation ......................... Go to 3' },
    { num: 3, a: 'Leaf margin serrated (toothed) ....................... Specimen B (Hibiscus sp.)', b: 'Leaf margin entire (smooth) ........................... Specimen C (Mangifera indica)' },
    { num: 4, a: 'Bipinnate (leaflets on secondary branches) ... Specimen D (Acacia sp.)', b: 'Simply compound (pinnate / trifoliate) .......... Go to 5' },
    { num: 5, a: 'Trifoliate (3 broad leaflets) ............................ Specimen E (Phaseolus vulgaris)', b: 'Pinnate (>3 paired leaflets on rachis) ............ Specimen F (Senna sp.)' },
];

export class ExperimentState {
    constructor(experiment) {
        this.experiment = experiment;
        this.totalSteps = 6;
        this.SPECIMENS = SPECIMEN_CATALOG;
        this.COUPLETS = DICHOTOMOUS_COUPLETS;
        this.reset();
    }

    reset() {
        this.currentStep = 1;
        this.completed = false;
        this.isAnimating = false;
        this.status = 'READY';
        this.statusText = '6 Specimens Ready';
        this.statusVariant = 'neutral';

        // Taxonomic progress
        this.couplet1Sorted = false;
        this.activeSpecimen = null; // 'A'..'F' currently on the white examination stage
        this.focusedCouplets = []; // e.g. ['1a', '2b', '3a'] highlighted on the easel
        this.lensScanProgress = 0.0; // 0..1 while ×10 hand lens scans specimen
        this.treeProgress = 0.0; // 0..1 progressive animation of final branching key

        this.identified = {
            A: false,
            B: false,
            C: false,
            D: false,
            E: false,
            F: false,
        };

        // Active metric shown in sidebar Instrument tab
        this.activeMetricLabel = 'Specimens Identified';
        this.activeMetricValue = '0 / 6';
        this.activeMetricUnit = 'Pending';
    }

    _identifiedCount() {
        return Object.values(this.identified).filter(Boolean).length;
    }

    handleAction(actionId, payload, { labScene, fx, syncAll }) {
        return new Promise((resolve) => {
            if (actionId === 'RESET_EXP') {
                fx?.reset?.();
                this.reset();
                labScene?.setCameraPreset?.('bench');
                const snap = this.getSnapshot();
                syncAll(snap);
                resolve(snap);
                return;
            }

            if (this.isAnimating) {
                resolve(this.getSnapshot());
                return;
            }

            const emit = () => {
                const snap = this.getSnapshot();
                syncAll(snap);
                return snap;
            };

            const finish = () => {
                this.isAnimating = false;
                const snap = emit();
                resolve(snap);
            };

            // STEP 1: Survey all 6 specimens and classify Simple (A,B,C) vs Compound (D,E,F)
            if (actionId === 'SORT_COUPLET_1' && this.currentStep === 1) {
                this.isAnimating = true;
                this.status = 'SURVEYING';
                this.statusText = 'Applying Couplet 1...';
                this.statusVariant = 'alkaline';
                this.focusedCouplets = ['1a', '1b'];
                this.activeMetricLabel = 'Active Couplet';
                this.activeMetricValue = '1a / 1b';
                this.activeMetricUnit = 'Simple vs Compound';
                labScene?.setCameraPreset?.('tray');
                emit();

                fx.playSurveyCouplet1(this, emit).then(() => {
                    this.couplet1Sorted = true;
                    this.currentStep = 2;
                    this.status = 'COUPLET_1_DONE';
                    this.statusText = 'Simple (A–C) | Compound (D–F)';
                    this.statusVariant = 'endpoint';
                    this.activeMetricLabel = 'Couplet 1 Sorted';
                    this.activeMetricValue = '3 + 3';
                    this.activeMetricUnit = 'Simple / Compound';
                    finish();
                });
                return;
            }

            // STEP 2: Inspect Specimen A (Maize — Simple, Parallel Venation)
            if (actionId === 'EXAMINE_A' && this.currentStep === 2) {
                this.isAnimating = true;
                this.status = 'INSPECTING_A';
                this.statusText = 'Inspecting Specimen A...';
                this.statusVariant = 'alkaline';
                this.focusedCouplets = ['1a', '2a'];
                this.activeMetricLabel = 'Specimen A Length';
                this.activeMetricValue = '13.8';
                this.activeMetricUnit = 'cm (Parallel)';
                labScene?.setCameraPreset?.('stage');
                emit();

                fx.playInspectSpecimen('A', this, emit).then(() => {
                    this.identified.A = true;
                    this.currentStep = 3;
                    this.status = 'A_CONFIRMED';
                    this.statusText = 'A = Zea mays (1a → 2a)';
                    this.statusVariant = 'endpoint';
                    this.activeMetricLabel = 'Specimens Identified';
                    this.activeMetricValue = `${this._identifiedCount()} / 6`;
                    this.activeMetricUnit = 'A Confirmed';
                    finish();
                });
                return;
            }

            // STEP 3A: Inspect Specimen B (Hibiscus — Simple, Network, Serrated Margin)
            if (actionId === 'EXAMINE_B' && this.currentStep === 3 && !this.identified.B) {
                this.isAnimating = true;
                this.status = 'INSPECTING_B';
                this.statusText = 'Inspecting Specimen B...';
                this.statusVariant = 'alkaline';
                this.focusedCouplets = ['1a', '2b', '3a'];
                this.activeMetricLabel = 'Specimen B Margin';
                this.activeMetricValue = 'Serrated';
                this.activeMetricUnit = '9.4 cm';
                labScene?.setCameraPreset?.('stage');
                emit();

                fx.playInspectSpecimen('B', this, emit).then(() => {
                    this.identified.B = true;
                    this.statusText = 'B = Hibiscus sp. (1a→2b→3a)';
                    this.statusVariant = 'endpoint';
                    this.activeMetricLabel = 'Specimens Identified';
                    this.activeMetricValue = `${this._identifiedCount()} / 6`;
                    this.activeMetricUnit = 'B Confirmed';
                    if (this.identified.B && this.identified.C) {
                        this.currentStep = 4;
                    }
                    finish();
                });
                return;
            }

            // STEP 3B: Inspect Specimen C (Mango — Simple, Network, Entire Margin)
            if (actionId === 'EXAMINE_C' && this.currentStep === 3 && !this.identified.C) {
                this.isAnimating = true;
                this.status = 'INSPECTING_C';
                this.statusText = 'Inspecting Specimen C...';
                this.statusVariant = 'alkaline';
                this.focusedCouplets = ['1a', '2b', '3b'];
                this.activeMetricLabel = 'Specimen C Margin';
                this.activeMetricValue = 'Entire';
                this.activeMetricUnit = '12.6 cm';
                labScene?.setCameraPreset?.('stage');
                emit();

                fx.playInspectSpecimen('C', this, emit).then(() => {
                    this.identified.C = true;
                    this.statusText = 'C = Mangifera indica (1a→2b→3b)';
                    this.statusVariant = 'endpoint';
                    this.activeMetricLabel = 'Specimens Identified';
                    this.activeMetricValue = `${this._identifiedCount()} / 6`;
                    this.activeMetricUnit = 'Simple Leaves Done';
                    if (this.identified.B && this.identified.C) {
                        this.currentStep = 4;
                    }
                    finish();
                });
                return;
            }

            // STEP 4: Inspect Specimen D (Acacia — Bipinnate Compound)
            if (actionId === 'EXAMINE_D' && this.currentStep === 4) {
                this.isAnimating = true;
                this.status = 'INSPECTING_D';
                this.statusText = 'Inspecting Specimen D...';
                this.statusVariant = 'alkaline';
                this.focusedCouplets = ['1b', '4a'];
                this.activeMetricLabel = 'Specimen D Form';
                this.activeMetricValue = 'Bipinnate';
                this.activeMetricUnit = '11.2 cm';
                labScene?.setCameraPreset?.('stage');
                emit();

                fx.playInspectSpecimen('D', this, emit).then(() => {
                    this.identified.D = true;
                    this.currentStep = 5;
                    this.status = 'D_CONFIRMED';
                    this.statusText = 'D = Acacia sp. (1b → 4a)';
                    this.statusVariant = 'endpoint';
                    this.activeMetricLabel = 'Specimens Identified';
                    this.activeMetricValue = `${this._identifiedCount()} / 6`;
                    this.activeMetricUnit = 'D Confirmed';
                    finish();
                });
                return;
            }

            // STEP 5A: Inspect Specimen E (Bean — Trifoliate Compound)
            if (actionId === 'EXAMINE_E' && this.currentStep === 5 && !this.identified.E) {
                this.isAnimating = true;
                this.status = 'INSPECTING_E';
                this.statusText = 'Inspecting Specimen E...';
                this.statusVariant = 'alkaline';
                this.focusedCouplets = ['1b', '4b', '5a'];
                this.activeMetricLabel = 'Specimen E Form';
                this.activeMetricValue = 'Trifoliate';
                this.activeMetricUnit = '3 Leaflets';
                labScene?.setCameraPreset?.('stage');
                emit();

                fx.playInspectSpecimen('E', this, emit).then(() => {
                    this.identified.E = true;
                    this.statusText = 'E = Phaseolus vulgaris (1b→4b→5a)';
                    this.statusVariant = 'endpoint';
                    this.activeMetricLabel = 'Specimens Identified';
                    this.activeMetricValue = `${this._identifiedCount()} / 6`;
                    this.activeMetricUnit = 'E Confirmed';
                    if (this.identified.E && this.identified.F) {
                        this.currentStep = 6;
                    }
                    finish();
                });
                return;
            }

            // STEP 5B: Inspect Specimen F (Cassia — Pinnate Compound)
            if (actionId === 'EXAMINE_F' && this.currentStep === 5 && !this.identified.F) {
                this.isAnimating = true;
                this.status = 'INSPECTING_F';
                this.statusText = 'Inspecting Specimen F...';
                this.statusVariant = 'alkaline';
                this.focusedCouplets = ['1b', '4b', '5b'];
                this.activeMetricLabel = 'Specimen F Form';
                this.activeMetricValue = 'Pinnate';
                this.activeMetricUnit = '8 Leaflets';
                labScene?.setCameraPreset?.('stage');
                emit();

                fx.playInspectSpecimen('F', this, emit).then(() => {
                    this.identified.F = true;
                    this.statusText = 'F = Senna sp. (1b→4b→5b)';
                    this.statusVariant = 'endpoint';
                    this.activeMetricLabel = 'Specimens Identified';
                    this.activeMetricValue = `${this._identifiedCount()} / 6`;
                    this.activeMetricUnit = 'All 6 Keyed';
                    if (this.identified.E && this.identified.F) {
                        this.currentStep = 6;
                    }
                    finish();
                });
                return;
            }

            // STEP 6: Return Active Specimen & Animate Full Dichotomous Branching Tree
            if (actionId === 'BUILD_TAXONOMIC_TREE' && this.currentStep === 6 && !this.completed) {
                this.isAnimating = true;
                this.status = 'COMPILING_KEY';
                this.statusText = 'Drawing Taxonomic Tree...';
                this.statusVariant = 'alkaline';
                this.focusedCouplets = ['1a', '1b', '2a', '2b', '3a', '3b', '4a', '4b', '5a', '5b'];
                labScene?.setCameraPreset?.('board');
                emit();

                fx.playFinalizeTree(this, emit).then(() => {
                    this.completed = true;
                    this.status = 'COMPLETE';
                    this.statusText = '6 / 6 Specimens Verified ✓';
                    this.statusVariant = 'endpoint';
                    this.activeMetricLabel = 'KCSE Key Complete';
                    this.activeMetricValue = '6 / 6';
                    this.activeMetricUnit = 'Verified ✓';
                    finish();
                });
                return;
            }

            resolve(this.getSnapshot());
        });
    }

    getStepMetadata() {
        switch (this.currentStep) {
            case 1:
                return {
                    tag: 'STEP 1 OF 6',
                    title: 'Survey Leaf Tray & Apply Couplet 1',
                    instruction:
                        'Examine all six botanical specimens (A–F) with the ×10 hand lens to separate Simple leaves (single undivided blade: Couplet 1a) from Compound leaves (blade divided into distinct leaflets: Couplet 1b).',
                    actions: [
                        {
                            id: 'SORT_COUPLET_1',
                            label: 'Survey All 6 Specimens & Apply Couplet 1 →',
                            style: 'btn-primary full-width',
                            variant: 'primary',
                            disabled: this.isAnimating || this.couplet1Sorted,
                        },
                    ],
                };

            case 2:
                return {
                    tag: 'STEP 2 OF 6',
                    title: 'Key Specimen A: Parallel vs. Network Venation (Couplet 2)',
                    instruction:
                        'Use dissecting forceps to move Specimen A onto the white examination tile beside the 15 cm ruler. Scan its blade under the ×10 hand lens to observe parallel longitudinal veins (Couplet 1a → 2a: Monocotyledonae).',
                    actions: [
                        {
                            id: 'EXAMINE_A',
                            label: 'Transfer Specimen A & Magnify Parallel Veins →',
                            style: 'btn-primary full-width',
                            variant: 'primary',
                            disabled: this.isAnimating || this.identified.A,
                        },
                    ],
                };

            case 3:
                return {
                    tag: 'STEP 3 OF 6',
                    title: 'Key Simple Dicots B & C: Leaf Margin (Couplet 3)',
                    instruction:
                        'Both Specimen B and Specimen C have simple blades with network (reticulate) venation (1a → 2b). Inspect each leaf margin under the ×10 lens to distinguish serrated (toothed: 3a) from entire (smooth: 3b).',
                    actions: [
                        {
                            id: 'EXAMINE_B',
                            label: this.identified.B
                                ? '✓ Specimen B = Hibiscus sp. (Serrated)'
                                : '1. Inspect Specimen B Margin (Serrated) →',
                            style: 'btn-primary full-width',
                            variant: 'primary',
                            disabled: this.isAnimating || this.identified.B,
                        },
                        {
                            id: 'EXAMINE_C',
                            label: this.identified.C
                                ? '✓ Specimen C = Mangifera indica (Entire)'
                                : '2. Inspect Specimen C Margin (Entire) →',
                            style: 'btn-accent full-width',
                            variant: 'accent',
                            disabled: this.isAnimating || this.identified.C,
                        },
                    ],
                };

            case 4:
                return {
                    tag: 'STEP 4 OF 6',
                    title: 'Key Specimen D: Bipinnate Compound Structure (Couplet 4)',
                    instruction:
                        'Begin the compound leaf branch (Couplet 1b). Transfer Specimen D to the examination tile and magnify its branching rachis to confirm secondary rachillae bearing tiny opposite pinnules (1b → 4a).',
                    actions: [
                        {
                            id: 'EXAMINE_D',
                            label: 'Transfer Specimen D & Inspect Bipinnate Pinnae →',
                            style: 'btn-primary full-width',
                            variant: 'primary',
                            disabled: this.isAnimating || this.identified.D,
                        },
                    ],
                };

            case 5:
                return {
                    tag: 'STEP 5 OF 6',
                    title: 'Key Compound Leaves E & F: Trifoliate vs. Pinnate (Couplet 5)',
                    instruction:
                        'Both Specimen E and Specimen F are simply compound (1b → 4b). Count the leaflets and attachment pattern on the examination tile to separate Trifoliate (3 leaflets: 5a) from Pinnate (>3 paired leaflets: 5b).',
                    actions: [
                        {
                            id: 'EXAMINE_E',
                            label: this.identified.E
                                ? '✓ Specimen E = Phaseolus vulgaris (Trifoliate)'
                                : '1. Inspect Specimen E (3 Leaflets — Trifoliate) →',
                            style: 'btn-primary full-width',
                            variant: 'primary',
                            disabled: this.isAnimating || this.identified.E,
                        },
                        {
                            id: 'EXAMINE_F',
                            label: this.identified.F
                                ? '✓ Specimen F = Senna sp. (Pinnate)'
                                : '2. Inspect Specimen F (Paired Leaflets — Pinnate) →',
                            style: 'btn-accent full-width',
                            variant: 'accent',
                            disabled: this.isAnimating || this.identified.F,
                        },
                    ],
                };

            case 6:
            default:
                return {
                    tag: this.completed ? 'STEP 6 OF 6 — COMPLETE' : 'STEP 6 OF 6',
                    title: this.completed
                        ? 'Dichotomous Key Verified: All 6 Specimens Identified'
                        : 'Compile Full KCSE Taxonomic Tree & Summary',
                    instruction: this.completed
                        ? 'Outstanding classification work! All 6 specimens have been keyed out using observable morphological features (leaf type, venation, margin, and leaflet arrangement). Click Reset Lab to practice again.'
                        : 'Return the last specimen to the tray and animate the complete 5-couplet branching dichotomous tree on the bench easel board to verify every pathway.',
                    actions: this.completed
                        ? [
                            {
                                id: 'RESET_EXP',
                                label: '↺ Repeat Dichotomous Key Practical',
                                style: 'btn-secondary full-width',
                                variant: 'secondary',
                                disabled: this.isAnimating,
                            },
                        ]
                        : [
                            {
                                id: 'BUILD_TAXONOMIC_TREE',
                                label: 'Compile Full Branching Key & Confirm Results ✓',
                                style: 'btn-primary full-width',
                                variant: 'primary',
                                disabled: this.isAnimating,
                            },
                        ],
                };
        }
    }

    getSnapshot() {
        const keys = ['A', 'B', 'C', 'D', 'E', 'F'];
        const rows = keys.map((k) => {
            const sp = SPECIMEN_CATALOG[k];
            if (this.identified[k]) {
                return {
                    label: `Specimen ${k} (${sp.pathway})`,
                    value: `${sp.scientificName} — ${sp.commonName}`,
                };
            }
            if (this.couplet1Sorted) {
                return {
                    label: `Specimen ${k} (${sp.leafType})`,
                    value: sp.leafType === 'Simple' ? 'Couplet 1a → Pending' : 'Couplet 1b → Pending',
                };
            }
            return {
                label: `Specimen ${k}`,
                value: 'Awaiting inspection...',
            };
        });

        return {
            currentStep: this.currentStep,
            totalSteps: this.totalSteps,
            completed: this.completed,
            isAnimating: this.isAnimating,
            status: this.status,
            statusText: this.statusText,
            statusVariant: this.statusVariant,

            // Experiment state synced to sceneBuilder.js
            couplet1Sorted: this.couplet1Sorted,
            activeSpecimen: this.activeSpecimen,
            focusedCouplets: [...this.focusedCouplets],
            lensScanProgress: this.lensScanProgress,
            treeProgress: this.treeProgress,
            identified: { ...this.identified },

            stepMeta: this.getStepMetadata(),

            allSteps: [
                { index: 1, shortTitle: 'Couplet 1: Simple vs. Compound Leaves' },
                { index: 2, shortTitle: 'Couplet 2: Specimen A (Parallel Veins)' },
                { index: 3, shortTitle: 'Couplet 3: Specimens B & C (Margin)' },
                { index: 4, shortTitle: 'Couplet 4: Specimen D (Bipinnate)' },
                { index: 5, shortTitle: 'Couplet 5: Specimens E & F (Leaflets)' },
                { index: 6, shortTitle: 'Compile Full KCSE Taxonomic Tree' },
            ],

            instrument: {
                tabLabel: 'Key Log',
                title: 'KCSE 231/3 — Dichotomous Key Log',
                primaryLabel: this.activeMetricLabel,
                primaryValue: this.activeMetricValue,
                primaryUnit: this.activeMetricUnit,
                rows,
            },

            cameraPresets: [
                { id: 'bench', label: 'Full Biology Bench' },
                { id: 'tray', label: 'Specimen Tray (A–F)' },
                { id: 'stage', label: 'Examination Stage & ×10 Lens' },
                { id: 'macro', label: '×10 Macro Venation Scope' },
                { id: 'board', label: 'Dichotomous Key Board' },
            ],
        };
    }
}

export default ExperimentState;