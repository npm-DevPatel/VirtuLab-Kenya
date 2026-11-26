// KCSE Biology Paper 3 (231/3) — Experiment 11: Osmosis in Plant Tissue & Visking Tubing
// Potato cylinders (L1 = 40.0 mm, m1 = 3.00 g) in 0.0 M, 0.2 M, 0.4 M, 0.8 M sucrose
// + Semi-permeable Visking tubing (20% sucrose in distilled water, capillary rise +32.5 mm)

const BEAKER_SERIES = [
    {
        key: 'A',
        index: 0,
        molarity: 0.0,
        label: 'Beaker A (0.0 M)',
        short: '0.0 M H₂O',
        tonicity: 'Hypotonic',
        liquidColor: 0xd8f1ff,
        liquidOpacity: 0.34,
        m1: 3.0,
        m2: 3.54,
        pctMass: 18.0,
        l1: 40.0,
        l2: 44.5,
        targetLengthScale: 1.113,
        targetRadiusScale: 1.11,
        targetDroop: 0.0,
        targetWrinkle: 0.0,
        targetTint: 0xfef3c7,
        textureState: 'Firm, swollen & turgid',
        fluxDir: 1, // +1 = endosmosis (water enters cylinder)
    },
    {
        key: 'B',
        index: 1,
        molarity: 0.2,
        label: 'Beaker B (0.2 M)',
        short: '0.2 M Sucrose',
        tonicity: 'Slightly Hypotonic',
        liquidColor: 0xcae8fb,
        liquidOpacity: 0.38,
        m1: 3.0,
        m2: 3.21,
        pctMass: 7.0,
        l1: 40.0,
        l2: 41.8,
        targetLengthScale: 1.045,
        targetRadiusScale: 1.045,
        targetDroop: 0.08,
        targetWrinkle: 0.04,
        targetTint: 0xfbecc0,
        textureState: 'Slightly swollen & firm',
        fluxDir: 1,
    },
    {
        key: 'C',
        index: 2,
        molarity: 0.4,
        label: 'Beaker C (0.4 M)',
        short: '0.4 M Sucrose',
        tonicity: 'Slightly Hypertonic',
        liquidColor: 0xbde0f6,
        liquidOpacity: 0.42,
        m1: 3.0,
        m2: 2.91,
        pctMass: -3.0,
        l1: 40.0,
        l2: 39.2,
        targetLengthScale: 0.98,
        targetRadiusScale: 0.96,
        targetDroop: 0.32,
        targetWrinkle: 0.28,
        targetTint: 0xe9d8a6,
        textureState: 'Slightly soft & flexible',
        fluxDir: -1, // -1 = exosmosis (water leaves cylinder)
    },
    {
        key: 'D',
        index: 3,
        molarity: 0.8,
        label: 'Beaker D (0.8 M)',
        short: '0.8 M Sucrose',
        tonicity: 'Strongly Hypertonic',
        liquidColor: 0xadd4ee,
        liquidOpacity: 0.48,
        m1: 3.0,
        m2: 2.34,
        pctMass: -22.0,
        l1: 40.0,
        l2: 34.8,
        targetLengthScale: 0.87,
        targetRadiusScale: 0.84,
        targetDroop: 1.0,
        targetWrinkle: 0.88,
        targetTint: 0xd4be8d,
        textureState: 'Shrunk, limp & flaccid',
        fluxDir: -1,
    },
];

export class ExperimentState {
    constructor(experiment) {
        this.experiment = experiment;
        this.totalSteps = 6;
        this.BEAKER_SERIES = BEAKER_SERIES;
        this.ISOTONIC_M = 0.34;
        this.VISKING_START_MM = 10.0;
        this.VISKING_END_MM = 42.5;
        this._fxRef = null;
        this.reset();
    }

    reset() {
        if (this._fxRef?.reset) {
            this._fxRef.reset();
        }

        this.currentStep = 1;
        this.completed = false;
        this.isAnimating = false;
        this.status = 'READY';
        this.statusText = 'Bench Ready';

        // Stage progression flags
        this.cylindersCut = false;
        this.initialWeighed = false;
        this.cylindersImmersed = false;
        this.viskingReady = false;
        this.viskingImmersed = false;
        this.incubationComplete = false;
        this.finalWeighed = false;
        this.turgidityCompared = false;
        this.curvePlotted = false;

        // Live instrument values
        this.balanceGrams = 0.0;
        this.balanceLabel = 'TARE 0.00 g';
        this.timerMinutes = 0.0;
        this.timerRunning = false;
        this.timerModeLabel = 'STANDBY';
        this.osmosisProgress = 0.0; // 0..1 across 30-min incubation
        this.viskingLevelMm = 0.0; // 0 (empty) -> 10.0 (initial) -> 42.5 (final)
        this.viskingTurgor = 0.28; // 0.28 (slack) -> 1.00 (taut & swollen)
        this.viskingFilled = false;
        this.curveProgress = 0.0; // 0..1 for 3D easel curve draw
        this.isotonicReveal = 0.0; // 0..1 for dashed 0.34 M drop-line

        // Active readout for Sidebar Instrument Tab
        this.primaryLabel = 'Analytical Balance';
        this.primaryValue = '0.00';
        this.primaryUnit = 'g';

        // Individual state for the 4 potato cylinders
        this.cylinders = BEAKER_SERIES.map((b) => ({
            key: b.key,
            molarity: b.molarity,
            visible: false,
            location: 'hidden', // 'tile' | 'balance' | 'beaker' | 'blotting' | 'compare'
            lengthScale: 1.0,
            radiusScale: 1.0,
            droop: 0.0,
            wrinkle: 0.0,
            tintHex: 0xf6e6b4,
            initialMassLogged: false,
            finalMassLogged: false,
            currentMass: b.m1,
            currentLength: b.l1,
        }));
    }

    _buildStepMeta() {
        const busy = this.isAnimating;

        switch (this.currentStep) {
            case 1:
                return {
                    tag: 'STEP 1 OF 6',
                    title: 'Bore & Trim 4 Uniform Potato Cylinders',
                    instruction:
                        'Use the brass cork borer to cut four identical cylinders from the Irish potato and trim each to exactly 40.0 mm against the millimetre ruler so surface area and initial length are controlled.',
                    actions: [
                        {
                            id: 'BORE_CYLINDERS',
                            label: busy
                                ? 'Boring & Trimming Cylinders (40.0 mm)...'
                                : 'Bore & Trim 4 Potato Cylinders (40.0 mm) →',
                            style: 'btn-primary full-width',
                            disabled: busy,
                        },
                    ],
                };

            case 2:
                return {
                    tag: 'STEP 2 OF 6',
                    title: !this.initialWeighed
                        ? 'Weigh Initial Mass (m₁) on Analytical Balance'
                        : 'Immerse Cylinders in 0.0 M–0.8 M Sucrose',
                    instruction: !this.initialWeighed
                        ? 'Transfer the fresh potato cylinders onto the zeroed electronic balance to record their initial mass (m₁ = 3.00 g each) before osmotic exposure.'
                        : 'Lower each weighed potato cylinder into Beakers A (0.0 M distilled water), B (0.2 M), C (0.4 M), and D (0.8 M concentrated sucrose solution).',
                    actions: !this.initialWeighed
                        ? [
                            {
                                id: 'WEIGH_INITIAL',
                                label: busy
                                    ? 'Weighing Initial Mass (m₁)...'
                                    : '1. Weigh Initial Mass (m₁ = 3.00 g) →',
                                style: 'btn-primary full-width',
                                disabled: busy,
                            },
                        ]
                        : [
                            {
                                id: 'IMMERSE_CYLINDERS',
                                label: busy
                                    ? 'Lowering Cylinders into Beakers A–D...'
                                    : '2. Immerse Cylinders into Beakers A–D →',
                                style: 'btn-accent full-width',
                                disabled: busy,
                            },
                        ],
                };

            case 3:
                return {
                    tag: 'STEP 3 OF 6',
                    title: 'Set Up Semi-Permeable Visking Tubing',
                    instruction:
                        'Fill the tied semi-permeable Visking tubing with concentrated 20% sucrose solution, mark the initial capillary meniscus at 10.0 mm with the red band, and submerge it into distilled water.',
                    actions: [
                        {
                            id: 'SETUP_VISKING',
                            label: busy
                                ? 'Filling & Submerging Visking Tubing...'
                                : 'Fill Visking Tubing (20% Sucrose) & Immerse →',
                            style: 'btn-primary btn-pink full-width',
                            disabled: busy,
                        },
                    ],
                };

            case 4:
                return {
                    tag: 'STEP 4 OF 6',
                    title: 'Incubate 30 Minutes & Observe Osmosis',
                    instruction:
                        'Leave both the four potato cylinders and the Visking osmometer undisturbed for 30 minutes. Watch water diffuse down its water-potential gradient into hypotonic tissues and up the capillary tube.',
                    actions: [
                        {
                            id: 'INCUBATE_OSMOSIS',
                            label: busy
                                ? `Incubating (${this.timerMinutes.toFixed(0)} / 30 min)...`
                                : 'Run 30-Min Osmosis Incubation →',
                            style: 'btn-action full-width',
                            disabled: busy,
                        },
                    ],
                };

            case 5:
                return {
                    tag: 'STEP 5 OF 6',
                    title: 'Blot, Re-Weigh (m₂) & Test Turgidity',
                    instruction:
                        'Remove each potato cylinder, gently blot excess surface moisture on filter paper, measure final mass (m₂) and length (L₂), and compare the rigid turgid strip (0.0 M) against the limp flaccid strip (0.8 M).',
                    actions: [
                        {
                            id: 'BLOT_REWEIGH',
                            label: busy
                                ? 'Blotting, Re-Weighing & Comparing...'
                                : 'Blot, Re-Weigh & Compare Turgidity →',
                            style: 'btn-primary full-width',
                            disabled: busy,
                        },
                    ],
                };

            case 6:
            default:
                return {
                    tag: this.completed ? 'STEP 6 OF 6 — COMPLETE' : 'STEP 6 OF 6',
                    title: this.completed
                        ? 'Isotonic Concentration Confirmed (0.34 M)'
                        : 'Plot % Mass Change Curve & Find Isotonic Point',
                    instruction: this.completed
                        ? 'Zero net mass change occurs at 0.34 M sucrose — equal to the potato cell sap water potential. Below 0.34 M cells gain water (turgid); above 0.34 M they lose water (plasmolysed), matching the +32.5 mm Visking capillary rise.'
                        : 'Plot % Change in Mass against Sucrose Concentration on the bench easel board to locate the isotonic x-intercept (0% change) and verify cellular turgor vs. plasmolysis.',
                    actions: !this.completed
                        ? [
                            {
                                id: 'PLOT_OSMOSIS_CURVE',
                                label: busy
                                    ? 'Plotting Curve & Isotonic Intercept...'
                                    : 'Plot Curve & Determine Isotonic Point →',
                                style: 'btn-primary full-width',
                                disabled: busy,
                            },
                        ]
                        : [
                            {
                                id: 'RESET_EXP',
                                label: '↺ Repeat Osmosis Practical',
                                style: 'btn-secondary full-width',
                                disabled: busy,
                            },
                        ],
                };
        }
    }

    handleAction(actionId, payload, { labScene, fx, syncAll }) {
        this._fxRef = fx;

        return new Promise((resolve) => {
            if (actionId === 'RESET_EXP') {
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

            // STEP 1: Bore & Trim 4 Potato Cylinders
            if (actionId === 'BORE_CYLINDERS') {
                this.isAnimating = true;
                this.status = 'BORING';
                this.statusText = 'Cutting 40 mm Strips';
                this.primaryLabel = 'Cylinder Length (L₁)';
                this.primaryValue = '40.0';
                this.primaryUnit = 'mm (×4)';
                labScene?.setCameraPreset?.('cutting');
                emit();

                fx.playBoreCylinders(this, emit).then(() => {
                    this.cylindersCut = true;
                    this.currentStep = 2;
                    this.status = 'CUT_DONE';
                    this.statusText = '4 Strips Ready';
                    finish();
                });
                return;
            }

            // STEP 2A: Weigh Initial Mass (m1 = 3.00 g)
            if (actionId === 'WEIGH_INITIAL') {
                this.isAnimating = true;
                this.status = 'WEIGHING_M1';
                this.statusText = 'Weighing m₁';
                this.primaryLabel = 'Initial Mass (m₁)';
                this.primaryValue = '0.00';
                this.primaryUnit = 'g';
                labScene?.setCameraPreset?.('balance');
                emit();

                fx.playWeighInitial(this, emit).then(() => {
                    this.initialWeighed = true;
                    this.status = 'WEIGHED_M1';
                    this.statusText = 'm₁ = 3.00 g Logged';
                    this.primaryLabel = 'Initial Mass (m₁)';
                    this.primaryValue = '3.00';
                    this.primaryUnit = 'g each';
                    finish();
                });
                return;
            }

            // STEP 2B: Immerse Cylinders into Beakers A–D
            if (actionId === 'IMMERSE_CYLINDERS') {
                this.isAnimating = true;
                this.status = 'IMMERSING';
                this.statusText = 'Loading Beakers A–D';
                labScene?.setCameraPreset?.('beakers');
                emit();

                fx.playImmerseCylinders(this, emit).then(() => {
                    this.cylindersImmersed = true;
                    this.currentStep = 3;
                    this.status = 'IMMERSED';
                    this.statusText = '4 Beakers Loaded';
                    this.primaryLabel = 'Sucrose Series';
                    this.primaryValue = '0.0–0.8';
                    this.primaryUnit = 'M';
                    finish();
                });
                return;
            }

            // STEP 3: Fill & Submerge Semi-Permeable Visking Tubing
            if (actionId === 'SETUP_VISKING') {
                this.isAnimating = true;
                this.status = 'VISKING_SETUP';
                this.statusText = 'Mounting Visking';
                this.primaryLabel = 'Capillary Meniscus';
                this.primaryValue = '10.0';
                this.primaryUnit = 'mm (Start)';
                labScene?.setCameraPreset?.('visking');
                emit();

                fx.playSetupVisking(this, emit).then(() => {
                    this.viskingReady = true;
                    this.viskingImmersed = true;
                    this.currentStep = 4;
                    this.status = 'VISKING_READY';
                    this.statusText = 'Ready to Incubate';
                    finish();
                });
                return;
            }

            // STEP 4: 30-Minute Osmosis Incubation (Time-Lapse)
            if (actionId === 'INCUBATE_OSMOSIS') {
                this.isAnimating = true;
                this.timerRunning = true;
                this.timerModeLabel = '120× SIM';
                this.status = 'INCUBATING';
                this.statusText = 'Osmosis Active';
                this.primaryLabel = 'Visking Capillary Rise';
                this.primaryValue = '+0.0';
                this.primaryUnit = 'mm';
                labScene?.setCameraPreset?.('bench');
                emit();

                fx.playIncubateOsmosis(this, emit).then(() => {
                    this.timerRunning = false;
                    this.timerModeLabel = '30:00 DONE';
                    this.incubationComplete = true;
                    this.currentStep = 5;
                    this.status = 'INCUBATED';
                    this.statusText = '30 min Complete';
                    this.primaryLabel = 'Visking Capillary Rise';
                    this.primaryValue = '+32.5';
                    this.primaryUnit = 'mm';
                    finish();
                });
                return;
            }

            // STEP 5: Blot, Re-Weigh (m2) & Compare Turgidity
            if (actionId === 'BLOT_REWEIGH') {
                this.isAnimating = true;
                this.status = 'REWEIGHING';
                this.statusText = 'Measuring m₂ & L₂';
                this.primaryLabel = 'Final Mass (m₂)';
                this.primaryValue = '0.00';
                this.primaryUnit = 'g';
                labScene?.setCameraPreset?.('balance');
                emit();

                fx.playBlotAndReweigh(this, emit).then(() => {
                    this.finalWeighed = true;
                    this.turgidityCompared = true;
                    this.currentStep = 6;
                    this.status = 'REWEIGHED';
                    this.statusText = 'All Data Logged';
                    this.primaryLabel = 'Mass Span (0.0 vs 0.8M)';
                    this.primaryValue = '+18 / −22';
                    this.primaryUnit = '%';
                    finish();
                });
                return;
            }

            // STEP 6: Plot Osmosis Curve & Locate Isotonic Concentration
            if (actionId === 'PLOT_OSMOSIS_CURVE') {
                this.isAnimating = true;
                this.status = 'PLOTTING';
                this.statusText = 'Plotting Curve';
                labScene?.setCameraPreset?.('board');
                emit();

                fx.playPlotOsmosisCurve(this, emit).then(() => {
                    this.curvePlotted = true;
                    this.completed = true;
                    this.status = 'COMPLETE';
                    this.statusText = 'Isotonic: 0.34 M ✓';
                    this.primaryLabel = 'Isotonic Concentration';
                    this.primaryValue = '0.34';
                    this.primaryUnit = 'M sucrose';
                    finish();
                });
                return;
            }

            resolve(this.getSnapshot());
        });
    }

    getSnapshot() {
        const stepMeta = this._buildStepMeta();

        const rows = BEAKER_SERIES.map((b, idx) => {
            const cyl = this.cylinders[idx];
            let val = 'Pending cut';
            if (cyl.finalMassLogged) {
                const sign = b.pctMass >= 0 ? '+' : '';
                val = `${b.m2.toFixed(2)} g (${sign}${b.pctMass.toFixed(1)}%) · ${b.l2.toFixed(1)} mm`;
            } else if (this.incubationComplete) {
                val = `Soaked 30m — ready to blot`;
            } else if (cyl.location === 'beaker') {
                val = `Immersed (m₁=${b.m1.toFixed(2)} g)`;
            } else if (cyl.initialMassLogged) {
                val = `m₁ = ${b.m1.toFixed(2)} g · L₁ = 40.0 mm`;
            } else if (cyl.visible) {
                val = `Cut to 40.0 mm`;
            }
            return {
                label: b.short,
                value: val,
            };
        });

        const viskingRise = Math.max(0, this.viskingLevelMm - this.VISKING_START_MM);
        rows.push({
            label: 'Visking Level',
            value: !this.viskingFilled
                ? 'Empty (Not filled)'
                : `${this.viskingLevelMm.toFixed(1)} mm (+${viskingRise.toFixed(1)} mm)`,
        });

        if (this.curvePlotted) {
            rows.push({
                label: 'Isotonic Point',
                value: '0.34 M sucrose (0% Δm)',
            });
        }

        return {
            currentStep: this.currentStep,
            totalSteps: this.totalSteps,
            completed: this.completed,
            isAnimating: this.isAnimating,
            status: this.status,
            statusText: this.statusText,
            stepMeta,

            // Full 3D Scene Visual State
            cylindersCut: this.cylindersCut,
            initialWeighed: this.initialWeighed,
            cylindersImmersed: this.cylindersImmersed,
            viskingReady: this.viskingReady,
            viskingImmersed: this.viskingImmersed,
            incubationComplete: this.incubationComplete,
            finalWeighed: this.finalWeighed,
            turgidityCompared: this.turgidityCompared,
            curvePlotted: this.curvePlotted,
            balanceGrams: this.balanceGrams,
            balanceLabel: this.balanceLabel,
            timerMinutes: this.timerMinutes,
            timerRunning: this.timerRunning,
            timerModeLabel: this.timerModeLabel,
            osmosisProgress: this.osmosisProgress,
            viskingLevelMm: this.viskingLevelMm,
            viskingTurgor: this.viskingTurgor,
            viskingFilled: this.viskingFilled,
            curveProgress: this.curveProgress,
            isotonicReveal: this.isotonicReveal,
            cylinders: this.cylinders.map((c) => ({ ...c })),

            // Exact object schema expected by Experiments/shared/hudController.js
            allSteps: [
                { index: 1, shortTitle: 'Bore & trim 4 potato cylinders (40 mm)' },
                { index: 2, shortTitle: 'Weigh m₁ & immerse in 0.0–0.8 M sucrose' },
                { index: 3, shortTitle: 'Fill & submerge Visking tubing (20%)' },
                { index: 4, shortTitle: 'Incubate 30 min & watch osmotic flux' },
                { index: 5, shortTitle: 'Blot, re-weigh m₂ & test turgidity' },
                { index: 6, shortTitle: 'Plot curve & find 0.34 M isotonic point' },
            ],

            instrument: {
                tabLabel: 'Osmosis Log',
                title: 'KCSE 231/3 — Osmosis & Mass Log',
                primaryLabel: this.primaryLabel,
                primaryValue: this.primaryValue,
                primaryUnit: this.primaryUnit,
                rows,
            },

            cameraPresets: [
                { id: 'bench', label: 'Full Biology Bench' },
                { id: 'cutting', label: 'Potato & Cork Borer Tile' },
                { id: 'balance', label: 'Analytical Balance & Blotter' },
                { id: 'beakers', label: '4 Sucrose Beakers (A–D)' },
                { id: 'visking', label: 'Visking Tubing Osmometer' },
                { id: 'board', label: 'Osmosis Graph & Cell Board' },
            ],
        };
    }
}

export default ExperimentState;