// Exact KCSE Physics Paper 3 (232/3) Hooke's Law dataset
// Spring constant k = 25.0 N/m, g = 10.0 N/kg, unloaded pointer reading l0 = 20.0 cm
const HOOKES_LOADS = [
    { index: 0, massG: 100, massKg: 0.1, forceN: 1.0, pointerCm: 24.0, extCm: 4.0, extM: 0.04 },
    { index: 1, massG: 200, massKg: 0.2, forceN: 2.0, pointerCm: 28.0, extCm: 8.0, extM: 0.08 },
    { index: 2, massG: 300, massKg: 0.3, forceN: 3.0, pointerCm: 32.0, extCm: 12.0, extM: 0.12 },
    { index: 3, massG: 400, massKg: 0.4, forceN: 4.0, pointerCm: 36.0, extCm: 16.0, extM: 0.16 },
    { index: 4, massG: 500, massKg: 0.5, forceN: 5.0, pointerCm: 40.0, extCm: 20.0, extM: 0.2 },
];

export class ExperimentState {
    constructor(experiment) {
        this.experiment = experiment;
        this.totalSteps = 6;
        this.L0_CM = 20.0; // Unloaded zero pointer reading (cm)
        this.TRUE_K = 25.0; // Spring constant k = 25.0 N/m
        this.G_ACCEL = 10.0; // Standard KCSE gravitational field strength (10 N/kg)
        this._fxRef = null;
        this.reset();
    }

    reset() {
        this._fxRef?.reset?.();

        this.currentStep = 1;
        this.completed = false;
        this.isAnimating = false;
        this.statusText = 'Spring Unmounted';

        // Mechanical & spring state
        this.springMounted = false;
        this.zeroMarkerVisible = false;
        this.attachedMassCount = 0; // 0..5 slotted 100 g masses on hanger
        this.currentPointerCm = this.L0_CM; // live pointer reading (cm)
        this.equilibriumPointerCm = this.L0_CM;
        this.currentForceN = 0.0;
        this.isBouncing = false;
        this.elasticVerified = false;

        // Animated transfer objects (null when idle)
        this.mountProgress = 0.0; // 0 = in bench tray, 1 = hooked on clamp
        this.flyingMass = null; // { index, x, y, z, rotZ }

        // Logged KCSE table readings: [{ index, massG, forceN, pointerCm, extCm, extM }]
        this.readings = [];

        // 3D Graph analysis state
        this.graphLineProgress = 0.0;
        this.graphTriangleProgress = 0.0;
        this.energyShadeProgress = 0.0;
        this.constantRevealed = false;
        this.calculatedK = null;
        this.storedEnergyJ = null;
        this.celebrationGlow = 0.0;
    }

    _computeLinearFit() {
        if (this.readings.length < 2) {
            return { k: 25.0, energyJ: 0.5 };
        }
        let sumE = 0;
        let sumF = 0;
        for (const r of this.readings) {
            sumE += r.extM;
            sumF += r.forceN;
        }
        const meanE = sumE / this.readings.length;
        const meanF = sumF / this.readings.length;

        let num = 0;
        let den = 0;
        for (const r of this.readings) {
            num += (r.extM - meanE) * (r.forceN - meanF);
            den += (r.extM - meanE) * (r.extM - meanE);
        }

        const k = den > 0 ? num / den : 25.0;
        const maxR = this.readings[this.readings.length - 1];
        const energyJ = 0.5 * k * maxR.extM * maxR.extM;
        return {
            k: parseFloat(k.toFixed(1)),
            energyJ: parseFloat(energyJ.toFixed(2)),
        };
    }

    handleAction(actionId, payload, { labScene, fx, syncAll }) {
        this._fxRef = fx;

        return new Promise((resolve) => {
            // Optional interactive action: Pluck / gently bounce the loaded spring
            if (actionId === 'PLUCK_SPRING' && this.springMounted && !this.isAnimating) {
                this.isAnimating = true;
                this.statusText = 'Observing Damped Oscillation...';
                syncAll(this.getSnapshot());

                fx?.playPluckSpring?.(
                    this,
                    () => syncAll(this.getSnapshot()),
                    () => {
                        this.isAnimating = false;
                        this.currentPointerCm = this.equilibriumPointerCm;
                        this.statusText = `Settled at l = ${this.equilibriumPointerCm.toFixed(1)} cm`;
                        syncAll(this.getSnapshot());
                        resolve(this.getSnapshot());
                    }
                );
                return;
            }

            // STEP 1: Suspend Helical Spring & Record Initial Unloaded Pointer Reading (l0 = 20.0 cm)
            if (actionId === 'MOUNT_SPRING' && this.currentStep === 1 && !this.isAnimating) {
                this.isAnimating = true;
                this.statusText = 'Suspending Helical Spring...';
                labScene?.setCameraPreset?.('bench');
                syncAll(this.getSnapshot());

                fx?.playMountSpring?.(
                    this,
                    () => syncAll(this.getSnapshot()),
                    () => {
                        this.isAnimating = false;
                        this.springMounted = true;
                        this.mountProgress = 1.0;
                        this.zeroMarkerVisible = true;
                        this.currentPointerCm = this.L0_CM;
                        this.equilibriumPointerCm = this.L0_CM;
                        this.currentStep = 2;
                        this.statusText = 'Zero Reading l₀ = 20.0 cm Logged';
                        labScene?.setCameraPreset?.('pointer');
                        syncAll(this.getSnapshot());
                        resolve(this.getSnapshot());
                    }
                );
                return;
            }

            // STEP 2: Hang First 100 g (1.0 N) Slotted Mass & Record Extension
            if (actionId === 'ADD_FIRST_MASS' && this.currentStep === 2 && !this.isAnimating) {
                const load = HOOKES_LOADS[0];
                this.isAnimating = true;
                this.statusText = 'Hanging 100 g (1.0 N) Mass...';
                labScene?.setCameraPreset?.('bench');
                syncAll(this.getSnapshot());

                fx?.playAddSlottedMass?.(
                    this,
                    0,
                    load,
                    () => syncAll(this.getSnapshot()),
                    () => {
                        this.isAnimating = false;
                        this.attachedMassCount = 1;
                        this.currentForceN = load.forceN;
                        this.equilibriumPointerCm = load.pointerCm;
                        this.currentPointerCm = load.pointerCm;
                        if (!this.readings.some((r) => r.index === load.index)) {
                            this.readings.push({ ...load });
                        }
                        this.currentStep = 3;
                        this.statusText = `1.0 N Logged (e = ${load.extCm.toFixed(1)} cm)`;
                        labScene?.setCameraPreset?.('pointer');
                        syncAll(this.getSnapshot());
                        resolve(this.getSnapshot());
                    }
                );
                return;
            }

            // STEP 3: Add Next 100 g Mass (200 g -> 500 g) & Log Extension
            if (
                actionId === 'ADD_NEXT_MASS' &&
                this.currentStep === 3 &&
                !this.isAnimating &&
                this.attachedMassCount < HOOKES_LOADS.length
            ) {
                const nextIdx = this.attachedMassCount;
                const load = HOOKES_LOADS[nextIdx];
                this.isAnimating = true;
                this.statusText = `Loading ${load.massG} g (${load.forceN.toFixed(1)} N)...`;
                labScene?.setCameraPreset?.('bench');
                syncAll(this.getSnapshot());

                fx?.playAddSlottedMass?.(
                    this,
                    nextIdx,
                    load,
                    () => syncAll(this.getSnapshot()),
                    () => {
                        this.isAnimating = false;
                        this.attachedMassCount = nextIdx + 1;
                        this.currentForceN = load.forceN;
                        this.equilibriumPointerCm = load.pointerCm;
                        this.currentPointerCm = load.pointerCm;
                        if (!this.readings.some((r) => r.index === load.index)) {
                            this.readings.push({ ...load });
                        }

                        if (this.attachedMassCount >= HOOKES_LOADS.length) {
                            this.currentStep = 4;
                            this.statusText = 'All 5 Loads Logged (Max 5.0 N) ✓';
                            setTimeout(() => {
                                labScene?.setCameraPreset?.('spring');
                                syncAll(this.getSnapshot());
                            }, 300);
                        } else {
                            const upcoming = HOOKES_LOADS[this.attachedMassCount];
                            this.statusText = `${load.forceN.toFixed(1)} N Logged → Next: ${upcoming.massG} g`;
                        }

                        syncAll(this.getSnapshot());
                        resolve(this.getSnapshot());
                    }
                );
                return;
            }

            // STEP 4: Unload All Slotted Masses & Verify Return to l0 = 20.0 cm (Elastic Limit Check)
            if (actionId === 'UNLOAD_VERIFY' && this.currentStep === 4 && !this.isAnimating) {
                this.isAnimating = true;
                this.statusText = 'Unloading Masses & Checking Recoil...';
                labScene?.setCameraPreset?.('bench');
                syncAll(this.getSnapshot());

                fx?.playUnloadAllMasses?.(
                    this,
                    () => syncAll(this.getSnapshot()),
                    () => {
                        this.isAnimating = false;
                        this.attachedMassCount = 0;
                        this.currentForceN = 0.0;
                        this.equilibriumPointerCm = this.L0_CM;
                        this.currentPointerCm = this.L0_CM;
                        this.elasticVerified = true;
                        this.currentStep = 5;
                        this.statusText = 'Returned to 20.0 cm — Elastic Limit OK ✓';
                        setTimeout(() => {
                            labScene?.setCameraPreset?.('graph');
                            syncAll(this.getSnapshot());
                        }, 350);
                        syncAll(this.getSnapshot());
                        resolve(this.getSnapshot());
                    }
                );
                return;
            }

            // STEP 5: Plot Best-Fit Straight Line & KCSE Gradient Triangle on F vs e Graph
            if (actionId === 'PLOT_BEST_FIT' && this.currentStep === 5 && !this.isAnimating) {
                this.isAnimating = true;
                this.statusText = 'Drawing Best-Fit Line & Gradient...';
                labScene?.setCameraPreset?.('graph');
                syncAll(this.getSnapshot());

                const { k } = this._computeLinearFit();
                fx?.playGraphBestFit?.(
                    this,
                    () => syncAll(this.getSnapshot()),
                    () => {
                        this.isAnimating = false;
                        this.graphLineProgress = 1.0;
                        this.graphTriangleProgress = 1.0;
                        this.calculatedK = k;
                        this.currentStep = 6;
                        this.statusText = `Gradient k = ${k.toFixed(1)} N/m`;
                        syncAll(this.getSnapshot());
                        resolve(this.getSnapshot());
                    }
                );
                return;
            }

            // STEP 6: Finalise Spring Constant k & Shade Stored Elastic Potential Energy Ep = ½Fe
            if (actionId === 'COMPUTE_CONSTANT' && this.currentStep === 6 && !this.isAnimating) {
                this.isAnimating = true;
                this.statusText = 'Calculating k & Elastic Energy Ep...';
                labScene?.setCameraPreset?.('graph');
                syncAll(this.getSnapshot());

                const { k, energyJ } = this._computeLinearFit();
                this.calculatedK = k;
                this.storedEnergyJ = energyJ;

                fx?.playComputeConstant?.(
                    this,
                    () => syncAll(this.getSnapshot()),
                    () => {
                        this.isAnimating = false;
                        this.energyShadeProgress = 1.0;
                        this.constantRevealed = true;
                        this.completed = true;
                        this.statusText = `k = ${k.toFixed(1)} N/m · Ep = ${energyJ.toFixed(2)} J ✓`;
                        syncAll(this.getSnapshot());
                        resolve(this.getSnapshot());
                    }
                );
                return;
            }

            if (actionId === 'RESET_EXP') {
                this.reset();
                labScene?.setCameraPreset?.('bench');
                syncAll(this.getSnapshot());
                resolve(this.getSnapshot());
                return;
            }

            resolve(this.getSnapshot());
        });
    }

    getStepMetadata() {
        const busy = this.isAnimating;
        const nextLoad =
            HOOKES_LOADS[Math.min(this.attachedMassCount, HOOKES_LOADS.length - 1)];

        const steps = [
            {
                step: 1,
                index: 1,
                tag: 'STEP 1 OF 6',
                title: 'Suspend Helical Spring & Record Zero Reading (l₀)',
                shortTitle: 'Mount spring & record zero reading l₀',
                instruction:
                    'Hook the helical steel spring onto the retort stand clamp with the horizontal pointer right beside the clamped metre rule. Read the unloaded pointer position at eye level using the anti-parallax mirror to establish l₀ = 20.0 cm.',
                statusLabel: this.statusText,
                statusTone: 'status-neutral',
                actions: [
                    {
                        id: 'MOUNT_SPRING',
                        label: busy
                            ? 'Mounting Spring & Checking l₀...'
                            : 'Suspend Spring & Record l₀ (20.0 cm) →',
                        style: 'btn-primary full-width',
                        disabled: busy,
                    },
                ],
            },
            {
                step: 2,
                index: 2,
                tag: 'STEP 2 OF 6',
                title: 'Hang First 100 g (1.0 N) Mass & Measure Extension',
                shortTitle: 'Hang 100 g (1.0 N) & log extension e',
                instruction:
                    'Place the first 100 g slotted brass mass (Force F = mg = 0.1 kg × 10 N/kg = 1.0 N) gently onto the mass hanger. Wait for the spring bounce to damp out, read pointer position l, and calculate extension e = l − l₀.',
                statusLabel: this.statusText,
                statusTone: 'status-neutral',
                actions: [
                    {
                        id: 'ADD_FIRST_MASS',
                        label: busy
                            ? 'Hanging 100 g & Settling Spring...'
                            : 'Hang 100 g Mass (F = 1.0 N) & Log →',
                        style: 'btn-primary full-width',
                        disabled: busy,
                    },
                ],
            },
            {
                step: 3,
                index: 3,
                tag: 'STEP 3 OF 6',
                title: `Add Slotted Masses Progressively (${this.readings.length} / 5 Loads)`,
                shortTitle: 'Load 200 g–500 g & log all extensions',
                instruction: `Add another 100 g slotted brass mass to reach total load m = ${nextLoad.massG} g (F = ${nextLoad.forceN.toFixed(1)} N). Observe how each equal 1.0 N increment produces an identical 4.0 cm extension while the heavier stack oscillates more slowly (ω = √(k/m)).`,
                statusLabel: this.statusText,
                statusTone: 'status-warning',
                actions: [
                    {
                        id: 'ADD_NEXT_MASS',
                        label: busy
                            ? `Loading ${nextLoad.massG} g (${nextLoad.forceN.toFixed(1)} N)...`
                            : `+ Add 100 g Mass → Total ${nextLoad.massG} g (${nextLoad.forceN.toFixed(1)} N)`,
                        style: 'btn-accent full-width',
                        disabled: busy,
                    },
                    {
                        id: 'PLUCK_SPRING',
                        label: 'Pluck & Observe Spring Bounce',
                        style: 'btn-secondary full-width',
                        disabled: busy,
                    },
                ],
            },
            {
                step: 4,
                index: 4,
                tag: 'STEP 4 OF 6',
                title: 'Unload Masses & Verify Elastic Limit Recovery',
                shortTitle: 'Unload masses & verify return to l₀',
                instruction:
                    'Hooke’s Law only holds if the elastic limit has not been exceeded. Remove the 500 g stack back to the bench rack and check that the pointer returns cleanly to l₀ = 20.0 cm with zero permanent deformation.',
                statusLabel: this.statusText,
                statusTone: 'status-warning',
                actions: [
                    {
                        id: 'UNLOAD_VERIFY',
                        label: busy
                            ? 'Unloading Stack & Checking Recoil...'
                            : 'Unload All Masses & Verify Elastic Recovery →',
                        style: 'btn-primary full-width',
                        disabled: busy,
                    },
                    {
                        id: 'PLUCK_SPRING',
                        label: 'Test Bounce at 500 g Load',
                        style: 'btn-secondary full-width',
                        disabled: busy,
                    },
                ],
            },
            {
                step: 5,
                index: 5,
                tag: 'STEP 5 OF 6',
                title: 'Plot Best-Fit Line & Gradient Triangle (F vs e)',
                shortTitle: 'Draw F vs e best-fit line & slope',
                instruction:
                    'All five (e, F) data pairs are plotted on the KCSE graph board. Draw the straight line of best fit passing through the origin (0, 0) and construct a large gradient triangle to compute the spring constant k = ΔF / Δe.',
                statusLabel: this.statusText,
                statusTone: 'status-warning',
                actions: [
                    {
                        id: 'PLOT_BEST_FIT',
                        label: busy
                            ? 'Drawing Best-Fit Line & Triangle...'
                            : 'Draw Best-Fit Line & Gradient Triangle →',
                        style: 'btn-primary full-width',
                        disabled: busy,
                    },
                ],
            },
            {
                step: 6,
                index: 6,
                tag: this.completed ? 'STEP 6 OF 6 — COMPLETE' : 'STEP 6 OF 6',
                title: this.completed
                    ? `Hooke’s Law Verified: k = ${this.calculatedK?.toFixed(1) || '25.0'} N/m`
                    : 'Calculate Spring Constant (k) & Elastic Energy (Ep)',
                shortTitle: 'Compute k = ΔF/Δe & elastic energy Ep',
                instruction: this.completed
                    ? `Practical complete! The straight line through the origin verifies F ∝ e within the elastic limit. Gradient k = ΔF/Δe = ${this.calculatedK?.toFixed(1)} N/m, and the shaded area under the graph gives elastic potential energy Ep = ½Fe = ${this.storedEnergyJ?.toFixed(2)} J at 5.0 N.`
                    : `From F = ke, your measured slope yields k = ${this.calculatedK?.toFixed(1) || '25.0'} N/m. Shade the area under the F–e graph to compute the elastic potential energy stored in the spring at maximum load (5.0 N).`,
                statusLabel: this.statusText,
                statusTone: 'status-success',
                actions: this.completed
                    ? [
                        {
                            id: 'RESET_EXP',
                            label: '↺ Repeat Hooke’s Law Lab',
                            style: 'btn-secondary full-width',
                        },
                    ]
                    : [
                        {
                            id: 'COMPUTE_CONSTANT',
                            label: busy
                                ? 'Shading Area & Computing k, Ep...'
                                : 'Compute k = 25.0 N/m & Energy Ep ✓',
                            style: 'btn-primary full-width',
                            disabled: busy,
                        },
                    ],
            },
        ];

        return steps[this.currentStep - 1] || steps[0];
    }

    getSnapshot() {
        const stepMeta = this.getStepMetadata();
        const liveExtCm = Math.max(0, this.currentPointerCm - this.L0_CM);
        const liveExtM = liveExtCm / 100;

        let primaryLabel = 'Live Pointer Reading (l)';
        let primaryValue = this.springMounted ? this.currentPointerCm.toFixed(1) : '--.-';
        let primaryUnit = this.springMounted
            ? `cm  ·  e = ${liveExtCm.toFixed(1)} cm`
            : 'Unmounted';

        if (this.constantRevealed && this.calculatedK !== null) {
            primaryLabel = 'Spring Constant (k = ΔF / Δe)';
            primaryValue = this.calculatedK.toFixed(1);
            primaryUnit = `N/m  ·  Ep = ${this.storedEnergyJ.toFixed(2)} J`;
        } else if (this.calculatedK !== null && this.currentStep === 6) {
            primaryLabel = 'Graph Gradient (k = ΔF / Δe)';
            primaryValue = this.calculatedK.toFixed(1);
            primaryUnit = 'N/m';
        }

        const rows = [
            {
                label: 'Zero Reading (l₀)',
                value: this.springMounted ? `${this.L0_CM.toFixed(1)} cm` : 'Pending...',
            },
            {
                label: 'Active Load (F = mg)',
                value: `${this.currentForceN.toFixed(1)} N (${this.attachedMassCount * 100} g) · e = ${liveExtM.toFixed(3)} m`,
            },
        ];

        for (const load of HOOKES_LOADS) {
            const logged = this.readings.find((r) => r.index === load.index);
            rows.push({
                label: `${load.massG} g (${load.forceN.toFixed(1)} N)`,
                value: logged
                    ? `l=${logged.pointerCm.toFixed(1)} cm | e=${logged.extM.toFixed(3)} m`
                    : 'Pending...',
            });
        }

        rows.push({
            label: 'Elastic Limit Check',
            value: this.elasticVerified
                ? 'Returned to 20.0 cm (0.0 cm set ✓)'
                : this.attachedMassCount === 5
                    ? 'Ready to unload'
                    : 'Pending...',
        });

        if (this.calculatedK !== null) {
            rows.push({
                label: 'Spring Constant (k)',
                value: `${this.calculatedK.toFixed(1)} N/m (F = ke)`,
            });
        }
        if (this.constantRevealed && this.storedEnergyJ !== null) {
            rows.push({
                label: 'Elastic Energy (Ep)',
                value: `${this.storedEnergyJ.toFixed(2)} J (Area = ½Fe)`,
            });
        }

        return {
            currentStep: this.currentStep,
            totalSteps: this.totalSteps,
            completed: this.completed,
            isAnimating: this.isAnimating,
            statusText: this.statusText,
            stepMeta,
            springMounted: this.springMounted,
            mountProgress: this.mountProgress,
            zeroMarkerVisible: this.zeroMarkerVisible,
            attachedMassCount: this.attachedMassCount,
            currentPointerCm: this.currentPointerCm,
            equilibriumPointerCm: this.equilibriumPointerCm,
            currentForceN: this.currentForceN,
            liveExtCm,
            liveExtM,
            elasticVerified: this.elasticVerified,
            flyingMass: this.flyingMass ? { ...this.flyingMass } : null,
            readings: this.readings.map((r) => ({ ...r })),
            graphLineProgress: this.graphLineProgress,
            graphTriangleProgress: this.graphTriangleProgress,
            energyShadeProgress: this.energyShadeProgress,
            constantRevealed: this.constantRevealed,
            calculatedK: this.calculatedK,
            storedEnergyJ: this.storedEnergyJ,
            celebrationGlow: this.celebrationGlow,
            allSteps: [
                'Suspend helical spring & record zero reading l₀',
                'Hang 100 g (1.0 N) mass & measure extension e',
                'Load 200 g–500 g progressively & log all 5 pairs',
                'Unload masses & verify elastic return to 20.0 cm',
                'Draw F vs e best-fit line & gradient triangle',
                'Calculate spring constant k & elastic energy Ep',
            ],
            cameraPresets: [
                { id: 'bench', label: 'Full Spring Bench' },
                { id: 'pointer', label: 'Pointer & Metre Rule' },
                { id: 'spring', label: 'Helical Coils & Stack' },
                { id: 'console', label: 'Optical Scale Loupe' },
                { id: 'graph', label: 'F vs e Graph Board' },
            ],
            instrument: {
                tabLabel: 'Spring & k',
                title: 'KCSE 232/3 — Force & Extension Log',
                primaryLabel,
                primaryValue,
                primaryUnit,
                rows,
            },
        };
    }
}

export default ExperimentState;