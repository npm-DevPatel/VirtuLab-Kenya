// Exact KCSE Physics Paper 3 (232/3) Simple Pendulum dataset (g = 9.81 m/s²)
// T = 2π * sqrt(L / g), measured over N = 20 complete oscillations
const PENDULUM_TRIALS = [
    { index: 0, L: 0.40, Lcm: 40.0, t20: 25.38, T: 1.269, T2: 1.610 },
    { index: 1, L: 0.50, Lcm: 50.0, t20: 28.37, T: 1.419, T2: 2.012 },
    { index: 2, L: 0.60, Lcm: 60.0, t20: 31.08, T: 1.554, T2: 2.415 },
    { index: 3, L: 0.70, Lcm: 70.0, t20: 33.57, T: 1.679, T2: 2.817 },
    { index: 4, L: 0.80, Lcm: 80.0, t20: 35.89, T: 1.795, T2: 3.220 },
];

export class ExperimentState {
    constructor(experiment) {
        this.experiment = experiment;
        this.totalSteps = 6;
        this.TRUE_G = 9.81; // m/s²
        this.OSC_TARGET = 20;
        this._fxRef = null;
        this.reset();
    }

    reset() {
        this._fxRef?.reset?.();

        this.currentStep = 1;
        this.completed = false;
        this.isAnimating = false;
        this.statusText = 'Apparatus Unassembled';

        // Pendulum mechanical state
        this.isMounted = false;
        this.corkOpen = 1.0; // 1.0 = open, 0.0 = clamped tight
        this.activeTrialIndex = 0; // 0..4
        this.currentLengthM = PENDULUM_TRIALS[0].L; // 0.40 m
        this.bobAngleRad = 0.0; // live angle (radians)
        this.isSwinging = false;
        this.isDisplaced = false;
        this.setSquareLengthM = 0.40;
        this.setSquareVisible = false;
        this.fiducialVisible = false;
        this.fiducialFlash = 0.0; // 0..1 glow pulse on equilibrium crossing

        // Stopwatch & oscillation timing state
        this.stopwatchRunning = false;
        this.stopwatchElapsed = 0.0; // seconds
        this.oscillationCount = 0; // 0..20
        this.timeScale = 1.0; // 1.0 real-time, up to 4.5x during middle swings
        this.stopwatchBtnPress = { start: 0, stop: 0 };
        this.trialReadyToTime = false; // true after length set & displaced for active trial

        // Logged KCSE table readings: [{ index, L, Lcm, t20, T, T2 }]
        this.readings = [];

        // Graph analysis & final gravity calculation
        this.graphLineProgress = 0.0; // 0..1 best-fit line draw
        this.graphTriangleProgress = 0.0; // 0..1 gradient triangle draw
        this.gravityRevealed = false;
        this.calculatedSlope = null; // s²/m
        this.calculatedG = null; // m/s²
        this.celebrationGlow = 0.0;
    }

    _computeLinearFit() {
        if (this.readings.length < 2) return { slope: 4.025, g: 9.81 };
        let sumL = 0;
        let sumT2 = 0;
        for (const r of this.readings) {
            sumL += r.L;
            sumT2 += r.T2;
        }
        const meanL = sumL / this.readings.length;
        const meanT2 = sumT2 / this.readings.length;

        let num = 0;
        let den = 0;
        for (const r of this.readings) {
            num += (r.L - meanL) * (r.T2 - meanT2);
            den += (r.L - meanL) * (r.L - meanL);
        }
        const slope = den > 0 ? num / den : 4.025;
        const g = (4 * Math.PI * Math.PI) / slope;
        return {
            slope: parseFloat(slope.toFixed(3)),
            g: parseFloat(g.toFixed(2)),
        };
    }

    handleAction(actionId, payload, { labScene, fx, syncAll }) {
        this._fxRef = fx;

        return new Promise((resolve) => {
            // Allow re-displacing the bob anytime when idle and mounted
            if (actionId === 'RE_DISPLACE' && this.isMounted && !this.isAnimating) {
                this.isAnimating = true;
                this.statusText = 'Re-releasing from 10°...';
                labScene?.setCameraPreset?.('bob');
                syncAll(this.getSnapshot());

                fx?.playDisplaceAndRelease?.(
                    this,
                    () => syncAll(this.getSnapshot()),
                    () => {
                        this.isAnimating = false;
                        this.isSwinging = true;
                        this.statusText = `Swinging (L = ${this.currentLengthM.toFixed(2)} m)`;
                        syncAll(this.getSnapshot());
                        resolve(this.getSnapshot());
                    }
                );
                return;
            }

            // STEP 1: Mount Brass Bob, Clamp Thread in Split Cork at 40.0 cm & Align Set-Square
            if (actionId === 'MOUNT_PENDULUM' && this.currentStep === 1 && !this.isAnimating) {
                this.isAnimating = true;
                this.statusText = 'Assembling Pendulum (40.0 cm)...';
                labScene?.setCameraPreset?.('bench');
                syncAll(this.getSnapshot());

                fx?.playMountPendulum?.(
                    this,
                    () => syncAll(this.getSnapshot()),
                    () => {
                        this.isAnimating = false;
                        this.isMounted = true;
                        this.corkOpen = 0.0;
                        this.currentLengthM = PENDULUM_TRIALS[0].L;
                        this.setSquareLengthM = PENDULUM_TRIALS[0].L;
                        this.setSquareVisible = true;
                        this.fiducialVisible = true;
                        this.currentStep = 2;
                        this.statusText = 'Mounted at L = 0.40 m';
                        labScene?.setCameraPreset?.('pivot');
                        syncAll(this.getSnapshot());
                        resolve(this.getSnapshot());
                    }
                );
                return;
            }

            // STEP 2: Displace Bob to Small Angle (10°) & Release into SHM
            if (actionId === 'DISPLACE_FIRST' && this.currentStep === 2 && !this.isAnimating) {
                this.isAnimating = true;
                this.statusText = 'Displacing to θ₀ = 10°...';
                labScene?.setCameraPreset?.('bench');
                syncAll(this.getSnapshot());

                fx?.playDisplaceAndRelease?.(
                    this,
                    () => syncAll(this.getSnapshot()),
                    () => {
                        this.isAnimating = false;
                        this.isDisplaced = true;
                        this.isSwinging = true;
                        this.trialReadyToTime = true;
                        this.currentStep = 3;
                        this.statusText = 'SHM Active — Ready to Time';
                        labScene?.setCameraPreset?.('bench');
                        syncAll(this.getSnapshot());
                        resolve(this.getSnapshot());
                    }
                );
                return;
            }

            // STEP 3: Time 20 Oscillations for Trial 1 (L = 0.40 m) & Log Reading
            if (actionId === 'TIME_TRIAL_1' && this.currentStep === 3 && !this.isAnimating) {
                const trial = PENDULUM_TRIALS[0];
                this.isAnimating = true;
                this.stopwatchRunning = true;
                this.oscillationCount = 0;
                this.stopwatchElapsed = 0.0;
                this.statusText = 'Timing 20 Oscillations...';
                labScene?.setCameraPreset?.('bench');
                syncAll(this.getSnapshot());

                fx?.playTimingRun?.(
                    this,
                    trial,
                    () => syncAll(this.getSnapshot()),
                    () => {
                        this.isAnimating = false;
                        this.stopwatchRunning = false;
                        this.timeScale = 1.0;
                        this.oscillationCount = this.OSC_TARGET;
                        this.stopwatchElapsed = trial.t20;

                        if (!this.readings.some((r) => r.index === trial.index)) {
                            this.readings.push({ ...trial });
                        }

                        this.activeTrialIndex = 1; // Advance queue to 0.50 m
                        this.trialReadyToTime = false;
                        this.currentStep = 4;
                        this.statusText = `Logged L = 0.40 m (T = ${trial.T.toFixed(2)} s)`;
                        syncAll(this.getSnapshot());
                        resolve(this.getSnapshot());
                    }
                );
                return;
            }

            // STEP 4A: Adjust Thread Length to Next Trial (0.50, 0.60, 0.70, 0.80 m) & Release from 10°
            if (
                actionId === 'ADJUST_NEXT_LENGTH' &&
                this.currentStep === 4 &&
                !this.isAnimating &&
                !this.trialReadyToTime &&
                this.activeTrialIndex < PENDULUM_TRIALS.length
            ) {
                const trial = PENDULUM_TRIALS[this.activeTrialIndex];
                this.isAnimating = true;
                this.stopwatchElapsed = 0.0;
                this.oscillationCount = 0;
                this.statusText = `Adjusting Length to ${trial.Lcm.toFixed(0)} cm...`;
                labScene?.setCameraPreset?.('bob');
                syncAll(this.getSnapshot());

                fx?.playAdjustLength?.(
                    this,
                    trial.L,
                    () => syncAll(this.getSnapshot()),
                    () => {
                        this.isAnimating = false;
                        this.currentLengthM = trial.L;
                        this.setSquareLengthM = trial.L;
                        this.isSwinging = true;
                        this.trialReadyToTime = true;
                        this.statusText = `L = ${trial.L.toFixed(2)} m Swinging (10°)`;
                        labScene?.setCameraPreset?.('bench');
                        syncAll(this.getSnapshot());
                        resolve(this.getSnapshot());
                    }
                );
                return;
            }

            // STEP 4B: Time 20 Oscillations for Active Trial (0.50..0.80 m) & Plot Point on 3D Graph
            if (
                actionId === 'TIME_ACTIVE_TRIAL' &&
                this.currentStep === 4 &&
                !this.isAnimating &&
                this.trialReadyToTime &&
                this.activeTrialIndex < PENDULUM_TRIALS.length
            ) {
                const trial = PENDULUM_TRIALS[this.activeTrialIndex];
                this.isAnimating = true;
                this.stopwatchRunning = true;
                this.oscillationCount = 0;
                this.stopwatchElapsed = 0.0;
                this.statusText = `Timing 20 Osc (L = ${trial.L.toFixed(2)} m)...`;
                labScene?.setCameraPreset?.('bench');
                syncAll(this.getSnapshot());

                fx?.playTimingRun?.(
                    this,
                    trial,
                    () => syncAll(this.getSnapshot()),
                    () => {
                        this.isAnimating = false;
                        this.stopwatchRunning = false;
                        this.timeScale = 1.0;
                        this.oscillationCount = this.OSC_TARGET;
                        this.stopwatchElapsed = trial.t20;

                        if (!this.readings.some((r) => r.index === trial.index)) {
                            this.readings.push({ ...trial });
                        }

                        this.trialReadyToTime = false;
                        this.activeTrialIndex += 1;

                        if (this.readings.length >= PENDULUM_TRIALS.length) {
                            this.currentStep = 5;
                            this.statusText = 'All 5 Lengths Recorded ✓';
                            setTimeout(() => {
                                labScene?.setCameraPreset?.('graph');
                                syncAll(this.getSnapshot());
                            }, 350);
                        } else {
                            const nextTrial = PENDULUM_TRIALS[this.activeTrialIndex];
                            this.statusText = `Logged ${trial.L.toFixed(2)} m → Next: ${nextTrial.L.toFixed(2)} m`;
                        }

                        syncAll(this.getSnapshot());
                        resolve(this.getSnapshot());
                    }
                );
                return;
            }

            // STEP 5: Plot Best-Fit Line & Draw KCSE Gradient Triangle on T² vs L Graph
            if (actionId === 'PLOT_BEST_FIT' && this.currentStep === 5 && !this.isAnimating) {
                this.isAnimating = true;
                this.statusText = 'Drawing Best-Fit Line & Slope...';
                labScene?.setCameraPreset?.('graph');
                syncAll(this.getSnapshot());

                const { slope } = this._computeLinearFit();
                fx?.playGraphBestFit?.(
                    this,
                    () => syncAll(this.getSnapshot()),
                    () => {
                        this.isAnimating = false;
                        this.graphLineProgress = 1.0;
                        this.graphTriangleProgress = 1.0;
                        this.calculatedSlope = slope;
                        this.currentStep = 6;
                        this.statusText = `Slope S = ${slope.toFixed(3)} s²/m`;
                        syncAll(this.getSnapshot());
                        resolve(this.getSnapshot());
                    }
                );
                return;
            }

            // STEP 6: Compute Acceleration Due to Gravity g = 4π² / S
            if (actionId === 'COMPUTE_GRAVITY' && this.currentStep === 6 && !this.isAnimating) {
                this.isAnimating = true;
                this.statusText = 'Calculating g = 4π² / S...';
                labScene?.setCameraPreset?.('graph');
                syncAll(this.getSnapshot());

                const { slope, g } = this._computeLinearFit();
                this.calculatedSlope = slope;
                this.calculatedG = g;

                fx?.playComputeGravity?.(
                    this,
                    () => syncAll(this.getSnapshot()),
                    () => {
                        this.isAnimating = false;
                        this.gravityRevealed = true;
                        this.completed = true;
                        this.statusText = `g = ${g.toFixed(2)} m/s² Verified ✓`;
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
        const activeTrial =
            PENDULUM_TRIALS[Math.min(this.activeTrialIndex, PENDULUM_TRIALS.length - 1)];

        const steps = [
            {
                step: 1,
                index: 1,
                tag: 'STEP 1 OF 6',
                title: 'Mount Pendulum & Clamp Thread at 40.0 cm',
                shortTitle: 'Mount bob & clamp thread at 40.0 cm',
                instruction:
                    'Suspend the brass pendulum bob from the split-cork clamp on the retort stand. Align the sliding acrylic set-square against the metre rule to measure L = 0.40 m from the clamp bottom to the centre of the bob, and place the fiducial marker pin at equilibrium.',
                statusLabel: this.statusText,
                statusTone: 'status-neutral',
                actions: [
                    {
                        id: 'MOUNT_PENDULUM',
                        label: busy
                            ? 'Mounting Bob & Aligning 40.0 cm...'
                            : 'Attach Bob & Clamp Thread at 40.0 cm →',
                        style: 'btn-primary full-width',
                        disabled: busy,
                    },
                ],
            },
            {
                step: 2,
                index: 2,
                tag: 'STEP 2 OF 6',
                title: 'Displace Bob to Small Angle (θ₀ = 10°) & Release',
                shortTitle: 'Displace bob to 10° & release smoothly',
                instruction:
                    'Keep the displacement angle small (θ₀ ≤ 10°) so that sin θ ≈ θ and the motion remains true Simple Harmonic Motion. Pull the bob smoothly to 10° on the protractor scale and release without twisting.',
                statusLabel: this.statusText,
                statusTone: 'status-neutral',
                actions: [
                    {
                        id: 'DISPLACE_FIRST',
                        label: busy
                            ? 'Pulling to 10° & Releasing...'
                            : 'Displace Bob to 10° & Release →',
                        style: 'btn-primary full-width',
                        disabled: busy,
                    },
                ],
            },
            {
                step: 3,
                index: 3,
                tag: 'STEP 3 OF 6',
                title: 'Time 20 Complete Oscillations (L = 0.40 m)',
                shortTitle: 'Time 20 oscillations for L = 0.40 m',
                instruction:
                    'Allow a few steady swings, then start the digital stopwatch as the bob sweeps rightward past the fiducial pin (count 0). Count 20 complete to-and-fro oscillations to minimise human reaction-time error and record t₂₀, T = t₂₀ / 20, and T².',
                statusLabel: this.statusText,
                statusTone: this.stopwatchRunning ? 'status-warning' : 'status-neutral',
                actions: [
                    {
                        id: 'TIME_TRIAL_1',
                        label: busy
                            ? `Timing... Osc ${this.oscillationCount} / 20 (${this.stopwatchElapsed.toFixed(2)} s)`
                            : 'Start Stopwatch (Time 20 Oscillations) →',
                        style: 'btn-accent full-width',
                        disabled: busy,
                    },
                ],
            },
            {
                step: 4,
                index: 4,
                tag: 'STEP 4 OF 6',
                title: `Vary Length & Repeat (${this.readings.length} / 5 Lengths Logged)`,
                shortTitle: 'Vary length (0.50–0.80 m) & log T²',
                instruction: !this.trialReadyToTime
                    ? `Loosen the split cork and let out thread until the set-square reads L = ${activeTrial.L.toFixed(2)} m (${activeTrial.Lcm.toFixed(0)} cm) at the bob's centre, then displace to 10° and release. Notice how the oscillation slows down as L increases.`
                    : `The pendulum is swinging cleanly at L = ${activeTrial.L.toFixed(2)} m. Start the digital stopwatch to time 20 complete oscillations and plot (L, T²) directly onto the 3D graph board.`,
                statusLabel: this.statusText,
                statusTone: this.stopwatchRunning
                    ? 'status-warning'
                    : this.trialReadyToTime
                        ? 'status-success'
                        : 'status-neutral',
                actions: !this.trialReadyToTime
                    ? [
                        {
                            id: 'ADJUST_NEXT_LENGTH',
                            label: busy
                                ? `Adjusting to ${activeTrial.Lcm.toFixed(0)} cm & Releasing...`
                                : `Set Length to ${activeTrial.Lcm.toFixed(0)} cm (${activeTrial.L.toFixed(2)} m) & Release →`,
                            style: 'btn-primary full-width',
                            disabled: busy,
                        },
                    ]
                    : [
                        {
                            id: 'TIME_ACTIVE_TRIAL',
                            label: busy
                                ? `Timing... Osc ${this.oscillationCount} / 20 (${this.stopwatchElapsed.toFixed(2)} s)`
                                : `Time 20 Oscillations for L = ${activeTrial.L.toFixed(2)} m →`,
                            style: 'btn-accent full-width',
                            disabled: busy,
                        },
                        {
                            id: 'RE_DISPLACE',
                            label: 'Re-Release from 10°',
                            style: 'btn-secondary full-width',
                            disabled: busy,
                        },
                    ],
            },
            {
                step: 5,
                index: 5,
                tag: 'STEP 5 OF 6',
                title: 'Plot Best-Fit Line & Gradient (T² vs L)',
                shortTitle: 'Draw best-fit line & find gradient S',
                instruction:
                    'All five (L, T²) data points are plotted on the KCSE graph board. Draw the straight line of best fit passing through the origin (0, 0) and construct a large right-angled gradient triangle to determine slope S = ΔT² / ΔL.',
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
                    ? `Gravity Determined: g = ${this.calculatedG?.toFixed(2) || '9.81'} m/s²`
                    : 'Calculate Acceleration Due to Gravity (g)',
                shortTitle: 'Compute g = 4π² / S & verify',
                instruction: this.completed
                    ? `Practical complete! From T² = (4π²/g)L, the slope S = ${this.calculatedSlope?.toFixed(3)} s²/m yields g = 4π² / S = ${this.calculatedG?.toFixed(2)} m/s² — matching the standard value 9.81 m/s² within 0.1%. Inspect the 3D graph or repeat the lab.`
                    : `Using the theoretical relation T² = (4π² / g) · L, equate your measured gradient S = ${this.calculatedSlope?.toFixed(3) || '4.025'} s²/m to 4π² / g and solve for g.`,
                statusLabel: this.statusText,
                statusTone: 'status-success',
                actions: this.completed
                    ? [
                        {
                            id: 'RESET_EXP',
                            label: '↺ Repeat Simple Pendulum Lab',
                            style: 'btn-secondary full-width',
                        },
                    ]
                    : [
                        {
                            id: 'COMPUTE_GRAVITY',
                            label: busy
                                ? 'Solving g = 4π² / S...'
                                : 'Calculate g = 4π² / S & Finalise ✓',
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
        const angleDeg = (this.bobAngleRad * 180) / Math.PI;

        let primaryLabel = 'Digital Stopwatch (20 Osc)';
        let primaryValue = `${this.stopwatchElapsed.toFixed(2)}`;
        let primaryUnit = `s  ·  Osc ${this.oscillationCount}/${this.OSC_TARGET}`;

        if (this.gravityRevealed && this.calculatedG !== null) {
            primaryLabel = 'Acceleration Due to Gravity (g)';
            primaryValue = this.calculatedG.toFixed(2);
            primaryUnit = 'm/s²  (Ref: 9.81)';
        } else if (this.calculatedSlope !== null && this.currentStep === 6) {
            primaryLabel = 'Graph Slope S = ΔT² / ΔL';
            primaryValue = this.calculatedSlope.toFixed(3);
            primaryUnit = 's²/m';
        }

        const rows = [
            {
                label: 'Active Length (L)',
                value: this.isMounted
                    ? `${this.currentLengthM.toFixed(2)} m (${(this.currentLengthM * 100).toFixed(0)} cm)`
                    : 'Not mounted',
            },
            {
                label: 'Live Angle (θ)',
                value: this.isMounted
                    ? `${angleDeg >= 0 ? '+' : ''}${angleDeg.toFixed(1)}° ${this.stopwatchRunning && this.timeScale > 1.2 ? `(${this.timeScale.toFixed(1)}× sim)` : ''}`
                    : '0.0°',
            },
        ];

        for (const trial of PENDULUM_TRIALS) {
            const logged = this.readings.find((r) => r.index === trial.index);
            rows.push({
                label: `L = ${trial.L.toFixed(2)} m`,
                value: logged
                    ? `t₂₀=${logged.t20.toFixed(2)}s | T=${logged.T.toFixed(2)}s | T²=${logged.T2.toFixed(2)}s²`
                    : 'Pending...',
            });
        }

        if (this.calculatedSlope !== null) {
            rows.push({
                label: 'Slope S = ΔT²/ΔL',
                value: `${this.calculatedSlope.toFixed(3)} s²/m`,
            });
        }
        if (this.gravityRevealed && this.calculatedG !== null) {
            rows.push({
                label: 'Gravity g = 4π²/S',
                value: `${this.calculatedG.toFixed(2)} m/s² (99.9% accuracy)`,
            });
        }

        return {
            currentStep: this.currentStep,
            totalSteps: this.totalSteps,
            completed: this.completed,
            isAnimating: this.isAnimating,
            statusText: this.statusText,
            stepMeta,
            isMounted: this.isMounted,
            corkOpen: this.corkOpen,
            currentLengthM: this.currentLengthM,
            bobAngleRad: this.bobAngleRad,
            isSwinging: this.isSwinging,
            setSquareLengthM: this.setSquareLengthM,
            setSquareVisible: this.setSquareVisible,
            fiducialVisible: this.fiducialVisible,
            fiducialFlash: this.fiducialFlash,
            stopwatchRunning: this.stopwatchRunning,
            stopwatchElapsed: this.stopwatchElapsed,
            oscillationCount: this.oscillationCount,
            timeScale: this.timeScale,
            stopwatchBtnPress: { ...this.stopwatchBtnPress },
            readings: this.readings.map((r) => ({ ...r })),
            graphLineProgress: this.graphLineProgress,
            graphTriangleProgress: this.graphTriangleProgress,
            gravityRevealed: this.gravityRevealed,
            calculatedSlope: this.calculatedSlope,
            calculatedG: this.calculatedG,
            celebrationGlow: this.celebrationGlow,
            allSteps: [
                'Mount brass bob & clamp thread at 40.0 cm',
                'Displace bob to small angle (10°) & release',
                'Time 20 oscillations for L = 0.40 m',
                'Vary length (0.50–0.80 m) & log all 5 readings',
                'Draw T² vs L best-fit line & gradient triangle',
                'Calculate g = 4π² / S & verify result',
            ],
            cameraPresets: [
                { id: 'bench', label: 'Full Pendulum Bench' },
                { id: 'pivot', label: 'Split-Cork & Protractor' },
                { id: 'bob', label: 'Bob, Set-Square & Pin' },
                { id: 'stopwatch', label: 'Digital Stopwatch' },
                { id: 'graph', label: 'T² vs L Graph Board' },
            ],
            instrument: {
                tabLabel: 'Stopwatch & g',
                title: 'KCSE 232/3 — Pendulum Timing Log',
                primaryLabel,
                primaryValue,
                primaryUnit,
                rows,
            },
        };
    }
}

export default ExperimentState;