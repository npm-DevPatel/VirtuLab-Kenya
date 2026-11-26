const RHEOSTAT_SETTINGS = [
    { index: 0, label: 'Setting 1 (Max R)', R: 14.0, I: 0.2, V: 2.8, sliderFrac: 1.0 },
    { index: 1, label: 'Setting 2', R: 6.5, I: 0.4, V: 2.6, sliderFrac: 0.76 },
    { index: 2, label: 'Setting 3', R: 4.0, I: 0.6, V: 2.4, sliderFrac: 0.52 },
    { index: 3, label: 'Setting 4', R: 2.75, I: 0.8, V: 2.2, sliderFrac: 0.28 },
    { index: 4, label: 'Setting 5 (Min R)', R: 2.0, I: 1.0, V: 2.0, sliderFrac: 0.06 },
];

export class ExperimentState {
    constructor(experiment) {
        this.experiment = experiment;
        this.totalSteps = 6;
        this.EMF = 3.0; // Two fresh 1.5 V dry cells in series
        this.INTERNAL_R = 1.0; // Total internal resistance r = 1.00 Ω (0.50 Ω per cell)
        this.reset();
    }

    reset() {
        this.currentStep = 1;
        this.completed = false;
        this.isAnimating = false;
        this.statusText = 'Circuit Disconnected';

        // Wiring & Switch State
        this.wireProgress = [0, 0, 0, 0, 0]; // 5 connecting leads (0.0 -> 1.0)
        this.circuitWired = false;
        this.switchClosed = false;
        this.switchAngle = 0.92; // Open knife blade angle in radians (~53 deg)

        // Rheostat & Live Electrical Readings
        this.settingIndex = 0; // Active preset index (0..4)
        this.rheostatFrac = 1.0; // 1.0 = max resistance (14.0 Ω), 0.06 = min (2.0 Ω)
        this.externalR = RHEOSTAT_SETTINGS[0].R;
        this.currentA = 0.0; // Ammeter reading I (A)
        this.voltageV = 0.0; // Voltmeter reading V (V)
        this.openCircuitMeasured = false;
        this.coilHeat = 0.0; // 0.0 to 1.0 subtle resistive warming glow

        // Logged KCSE Table Readings: [{ setting, R, I, V }]
        this.readings = [];

        // Graph Analysis Overlay Progress (0.0 -> 1.0)
        this.analysisProgress = 0.0;
        this.calculatedEMF = null;
        this.calculatedInternalR = null;
    }

    _computeElectricalValues(isClosed, sliderFrac) {
        if (!this.circuitWired) return { I: 0.0, V: 0.0, R: this.externalR };
        if (!isClosed) return { I: 0.0, V: this.EMF, R: this.externalR };

        const active = RHEOSTAT_SETTINGS[this.settingIndex];
        const R = active ? active.R : 2.0 + sliderFrac * 12.0;
        const I = this.EMF / (R + this.INTERNAL_R);
        const V = this.EMF - I * this.INTERNAL_R;
        return {
            R: parseFloat(R.toFixed(2)),
            I: parseFloat(I.toFixed(2)),
            V: parseFloat(V.toFixed(2)),
        };
    }

    handleAction(actionId, payload, { labScene, fx, syncAll }) {
        return new Promise((resolve) => {
            // STEP 1: Wire the Series–Parallel Circuit Leads
            if (actionId === 'CONNECT_CIRCUIT' && this.currentStep === 1 && !this.isAnimating) {
                this.isAnimating = true;
                this.statusText = 'Routing Circuit Leads...';
                labScene?.setCameraPreset?.('bench');
                syncAll(this.getSnapshot());

                fx?.playConnectCircuit?.(
                    (wireIdx, frac) => {
                        this.wireProgress[wireIdx] = frac;
                        const labels = [
                            'Connecting Cells (+) → Ammeter (+)',
                            'Connecting Ammeter (−) → Rheostat',
                            'Connecting Rheostat → Switch K',
                            'Connecting Switch K → Cells (−)',
                            'Connecting Voltmeter in Parallel',
                        ];
                        this.statusText = labels[wireIdx] || 'Connecting Leads...';
                        syncAll(this.getSnapshot());
                    },
                    () => {
                        this.wireProgress = [1, 1, 1, 1, 1];
                        this.circuitWired = true;
                        this.isAnimating = false;
                        this.currentStep = 2;
                        this.statusText = 'Circuit Wired (Switch Open)';
                        labScene?.setCameraPreset?.('meters');
                        const snap = this.getSnapshot();
                        syncAll(snap);
                        resolve(snap);
                    }
                );
                return;
            }

            // STEP 2: Measure Open-Circuit EMF (Switch Open -> I = 0.00 A, V = 3.00 V)
            if (actionId === 'MEASURE_EMF' && this.currentStep === 2 && !this.isAnimating) {
                this.isAnimating = true;
                this.statusText = 'Measuring Open-Circuit EMF...';
                labScene?.setCameraPreset?.('meters');
                syncAll(this.getSnapshot());

                fx?.playMeasureOpenCircuitEMF?.(
                    (vVal) => {
                        this.voltageV = parseFloat(vVal.toFixed(2));
                        this.currentA = 0.0;
                        this.statusText = `Open-Circuit V = ${this.voltageV.toFixed(2)} V`;
                        syncAll(this.getSnapshot());
                    },
                    () => {
                        this.voltageV = this.EMF;
                        this.currentA = 0.0;
                        this.openCircuitMeasured = true;
                        this.isAnimating = false;
                        this.currentStep = 3;
                        this.statusText = `EMF E = ${this.EMF.toFixed(2)} V Logged`;
                        labScene?.setCameraPreset?.('switch');
                        const snap = this.getSnapshot();
                        syncAll(snap);
                        resolve(snap);
                    }
                );
                return;
            }

            // STEP 3: Close Knife Switch K & Log Reading 1 (R = 14.0 Ω -> I = 0.20 A, V = 2.80 V)
            if (actionId === 'CLOSE_SWITCH_LOG_1' && this.currentStep === 3 && !this.isAnimating) {
                this.isAnimating = true;
                this.statusText = 'Closing Knife Switch K...';
                labScene?.setCameraPreset?.('switch');
                syncAll(this.getSnapshot());

                const s0 = RHEOSTAT_SETTINGS[0];
                fx?.playToggleSwitch?.(
                    true,
                    this.switchAngle,
                    this.currentA,
                    s0.I,
                    this.voltageV,
                    s0.V,
                    (angle, isClosedNow, liveI, liveV) => {
                        this.switchAngle = angle;
                        this.switchClosed = isClosedNow;
                        this.currentA = parseFloat(liveI.toFixed(2));
                        this.voltageV = parseFloat(liveV.toFixed(2));
                        this.coilHeat = Math.min(1, liveI * 0.45);
                        if (isClosedNow) {
                            this.statusText = `Closed: I = ${this.currentA.toFixed(2)} A, V = ${this.voltageV.toFixed(2)} V`;
                        }
                        syncAll(this.getSnapshot());
                    },
                    () => {
                        this.switchAngle = 0.0;
                        this.switchClosed = true;
                        this.settingIndex = 0;
                        this.externalR = s0.R;
                        this.currentA = s0.I;
                        this.voltageV = s0.V;
                        this.readings = [{ setting: 1, R: s0.R, I: s0.I, V: s0.V }];
                        this.isAnimating = false;
                        this.currentStep = 4;
                        this.statusText = 'Reading 1 Logged (0.20 A, 2.80 V)';
                        labScene?.setCameraPreset?.('rheostat');
                        const snap = this.getSnapshot();
                        syncAll(snap);
                        resolve(snap);
                    }
                );
                return;
            }

            // STEP 4 (or Step 6 Exploration): Slide Rheostat to Next Setting
            if (
                actionId === 'NEXT_RHEOSTAT_SETTING' &&
                (this.currentStep === 4 || this.currentStep === 6) &&
                !this.isAnimating
            ) {
                this.isAnimating = true;

                const nextIdx =
                    this.currentStep === 4
                        ? Math.min(RHEOSTAT_SETTINGS.length - 1, this.readings.length)
                        : (this.settingIndex + 1) % RHEOSTAT_SETTINGS.length;
                const target = RHEOSTAT_SETTINGS[nextIdx];
                const currentSetting = RHEOSTAT_SETTINGS[this.settingIndex] || RHEOSTAT_SETTINGS[0];

                const fromFrac = this.rheostatFrac;
                this.statusText = `Sliding Rheostat → ${target.R.toFixed(2)} Ω...`;
                labScene?.setCameraPreset?.('rheostat');
                syncAll(this.getSnapshot());

                const runSlide = (startI, startV) => {
                    fx?.playSlideRheostat?.(
                        fromFrac,
                        target.sliderFrac,
                        startI,
                        target.I,
                        startV,
                        target.V,
                        (frac, liveI, liveV) => {
                            this.rheostatFrac = frac;
                            this.currentA = parseFloat(liveI.toFixed(2));
                            this.voltageV = parseFloat(liveV.toFixed(2));
                            const approxR = liveI > 0.05 ? liveV / liveI : target.R;
                            this.externalR = parseFloat(approxR.toFixed(2));
                            this.coilHeat = Math.min(1, liveI * 0.72);
                            this.statusText = `I = ${this.currentA.toFixed(2)} A | V = ${this.voltageV.toFixed(2)} V`;
                            syncAll(this.getSnapshot());
                        },
                        () => {
                            this.settingIndex = nextIdx;
                            this.rheostatFrac = target.sliderFrac;
                            this.externalR = target.R;
                            this.currentA = target.I;
                            this.voltageV = target.V;
                            this.coilHeat = Math.min(1, target.I * 0.72);

                            if (this.currentStep === 4) {
                                const exists = this.readings.some((r) => r.setting === nextIdx + 1);
                                if (!exists) {
                                    this.readings.push({
                                        setting: nextIdx + 1,
                                        R: target.R,
                                        I: target.I,
                                        V: target.V,
                                    });
                                }

                                if (this.readings.length >= RHEOSTAT_SETTINGS.length) {
                                    this.currentStep = 5;
                                    this.statusText = 'All 5 (I, V) Pairs Logged!';
                                    labScene?.setCameraPreset?.('plotter');
                                } else {
                                    this.statusText = `Reading ${this.readings.length}/5 Logged (${target.I.toFixed(2)} A, ${target.V.toFixed(2)} V)`;
                                }
                            } else {
                                this.statusText = `R = ${target.R.toFixed(2)} Ω → ${target.I.toFixed(2)} A, ${target.V.toFixed(2)} V`;
                            }

                            this.isAnimating = false;
                            const snap = this.getSnapshot();
                            syncAll(snap);
                            resolve(snap);
                        }
                    );
                };

                // Ensure knife switch is closed before taking a live load reading
                if (!this.switchClosed) {
                    fx?.playToggleSwitch?.(
                        true,
                        this.switchAngle,
                        0.0,
                        currentSetting.I,
                        this.EMF,
                        currentSetting.V,
                        (angle, isClosedNow, liveI, liveV) => {
                            this.switchAngle = angle;
                            this.switchClosed = isClosedNow;
                            this.currentA = parseFloat(liveI.toFixed(2));
                            this.voltageV = parseFloat(liveV.toFixed(2));
                            syncAll(this.getSnapshot());
                        },
                        () => {
                            this.switchAngle = 0.0;
                            this.switchClosed = true;
                            this.currentA = currentSetting.I;
                            this.voltageV = currentSetting.V;
                            runSlide(currentSetting.I, currentSetting.V);
                        }
                    );
                } else {
                    runSlide(this.currentA, this.voltageV);
                }
                return;
            }

            // Interactive Toggle Switch K (available Steps 4, 5, 6 to conserve cells & verify EMF)
            if (actionId === 'TOGGLE_SWITCH' && this.circuitWired && !this.isAnimating) {
                this.isAnimating = true;
                const targetClosed = !this.switchClosed;
                const activeSetting = RHEOSTAT_SETTINGS[this.settingIndex] || RHEOSTAT_SETTINGS[0];
                const targetI = targetClosed ? activeSetting.I : 0.0;
                const targetV = targetClosed ? activeSetting.V : this.EMF;

                this.statusText = targetClosed ? 'Closing Switch K...' : 'Opening Switch K...';
                syncAll(this.getSnapshot());

                fx?.playToggleSwitch?.(
                    targetClosed,
                    this.switchAngle,
                    this.currentA,
                    targetI,
                    this.voltageV,
                    targetV,
                    (angle, isClosedNow, liveI, liveV) => {
                        this.switchAngle = angle;
                        this.switchClosed = isClosedNow;
                        this.currentA = parseFloat(liveI.toFixed(2));
                        this.voltageV = parseFloat(liveV.toFixed(2));
                        this.coilHeat = isClosedNow ? Math.min(1, liveI * 0.72) : 0.0;
                        syncAll(this.getSnapshot());
                    },
                    () => {
                        this.switchClosed = targetClosed;
                        this.switchAngle = targetClosed ? 0.0 : 0.92;
                        this.currentA = targetI;
                        this.voltageV = targetV;
                        this.coilHeat = targetClosed ? Math.min(1, targetI * 0.72) : 0.0;
                        this.isAnimating = false;
                        this.statusText = targetClosed
                            ? `Closed: I = ${targetI.toFixed(2)} A, V = ${targetV.toFixed(2)} V`
                            : `Switch Open: EMF = ${this.EMF.toFixed(2)} V`;
                        const snap = this.getSnapshot();
                        syncAll(snap);
                        resolve(snap);
                    }
                );
                return;
            }

            // STEP 5: Plot Best-Fit Line & Calculate E and r
            if (actionId === 'ANALYSE_GRAPH' && this.currentStep === 5 && !this.isAnimating) {
                this.isAnimating = true;
                this.statusText = 'Plotting Best-Fit Line...';
                labScene?.setCameraPreset?.('plotter');
                syncAll(this.getSnapshot());

                fx?.playPlotAnalysis?.(
                    (prog) => {
                        this.analysisProgress = prog;
                        if (prog < 0.55) {
                            this.statusText = 'Drawing V–I Best-Fit Line...';
                        } else {
                            this.statusText = 'Computing Intercept E & Slope (−r)...';
                        }
                        syncAll(this.getSnapshot());
                    },
                    () => {
                        this.analysisProgress = 1.0;
                        this.calculatedEMF = 3.0;
                        this.calculatedInternalR = 1.0;
                        this.isAnimating = false;
                        this.currentStep = 6;
                        this.completed = true;
                        this.statusText = 'E = 3.00 V | r = 1.00 Ω Confirmed';
                        const snap = this.getSnapshot();
                        syncAll(snap);
                        resolve(snap);
                    }
                );
                return;
            }

            // STEP 6: Reset Experiment
            if (actionId === 'RESET_EXP') {
                fx?.cancelAll?.();
                this.reset();
                labScene?.setCameraPreset?.('bench');
                const snap = this.getSnapshot();
                syncAll(snap);
                resolve(snap);
                return;
            }

            resolve(this.getSnapshot());
        });
    }

    getStepMetadata() {
        const nextReadingNum = Math.min(5, this.readings.length + 1);
        const nextSetting = RHEOSTAT_SETTINGS[Math.min(4, this.readings.length)];

        const steps = [
            {
                index: 1,
                tag: 'STEP 1 OF 6',
                title: 'Wire the Series–Parallel Ohm’s Law Circuit',
                shortTitle: 'Connect Cells, Ammeter, Rheostat & Voltmeter',
                instruction:
                    'Connect the two 1.5 V dry cells in series with the 0–1.5 A Ammeter, tubular sliding Rheostat, and Knife Switch K. Wire the 0–5.0 V Voltmeter in parallel directly across the battery terminals.',
                actions: [
                    {
                        id: 'CONNECT_CIRCUIT',
                        label: 'Connect All 5 Circuit Leads →',
                        style: 'btn-primary full-width',
                        disabled: this.isAnimating,
                    },
                ],
            },
            {
                index: 2,
                tag: 'STEP 2 OF 6',
                title: 'Measure Open-Circuit EMF (Switch K Open)',
                shortTitle: 'Record Open-Circuit EMF (E = 3.00 V)',
                instruction:
                    'Keep Knife Switch K open so zero current flows (I = 0.00 A). Read the high-resistance Voltmeter across the battery pack to determine the open-circuit electromotive force E.',
                actions: [
                    {
                        id: 'MEASURE_EMF',
                        label: 'Read Open-Circuit Voltmeter (EMF E) →',
                        style: 'btn-primary full-width',
                        disabled: this.isAnimating,
                    },
                ],
            },
            {
                index: 3,
                tag: 'STEP 3 OF 6',
                title: 'Close Switch K & Record First Load Reading',
                shortTitle: 'Close Switch K & Log Reading 1 (0.20 A)',
                instruction:
                    'With the rheostat positioned at maximum resistance (14.0 Ω) to protect the ammeter, close Knife Switch K. Observe the current rise to 0.20 A and notice the terminal p.d. drop from 3.00 V to 2.80 V due to lost volts (Ir).',
                actions: [
                    {
                        id: 'CLOSE_SWITCH_LOG_1',
                        label: 'Close Knife Switch K & Log Reading 1 →',
                        style: 'btn-accent full-width',
                        disabled: this.isAnimating,
                    },
                ],
            },
            {
                index: 4,
                tag: 'STEP 4 OF 6',
                title: `Vary Rheostat & Collect Readings (${this.readings.length} of 5 Logged)`,
                shortTitle: 'Slide Rheostat Across 5 Current Values',
                instruction: `Slide the rheostat wiper to decrease external resistance to ${nextSetting.R.toFixed(2)} Ω so current rises to ${nextSetting.I.toFixed(2)} A. Log all 5 (I, V) pairs to verify Ohm’s Law (R = V/I) and plot the V–I characteristic.`,
                actions: [
                    {
                        id: 'NEXT_RHEOSTAT_SETTING',
                        label: `Slide Rheostat → Setting ${nextReadingNum}/5 (${nextSetting.R.toFixed(2)} Ω) →`,
                        style: 'btn-primary full-width',
                        disabled: this.isAnimating,
                    },
                    {
                        id: 'TOGGLE_SWITCH',
                        label: this.switchClosed
                            ? 'Open Switch K (Check Open-Circuit E)'
                            : 'Close Switch K (Resume Load)',
                        style: 'btn-secondary full-width',
                        disabled: this.isAnimating,
                    },
                ],
            },
            {
                index: 5,
                tag: 'STEP 5 OF 6',
                title: 'Plot Best-Fit Line & Extract E and r',
                shortTitle: 'Find y-Intercept (E) & Gradient (−r)',
                instruction:
                    'All 5 data points are plotted on the 3D bench V–I Graph Plotter. Draw the straight line of best fit using V = E − Ir to read the y-intercept (EMF E) and calculate internal resistance r = −gradient.',
                actions: [
                    {
                        id: 'ANALYSE_GRAPH',
                        label: 'Draw Best-Fit Line & Calculate E, r →',
                        style: 'btn-primary full-width',
                        disabled: this.isAnimating,
                    },
                    {
                        id: 'TOGGLE_SWITCH',
                        label: this.switchClosed
                            ? 'Open Switch K (Conserve Dry Cells)'
                            : 'Close Switch K',
                        style: 'btn-secondary full-width',
                        disabled: this.isAnimating,
                    },
                ],
            },
            {
                index: 6,
                tag: 'STEP 6 OF 6 — COMPLETE',
                title: 'EMF & Internal Resistance Verified',
                shortTitle: 'Confirm E = 3.00 V & r = 1.00 Ω',
                instruction:
                    'Practical complete! Extrapolating the straight-line V–I graph to I = 0 gives EMF E = 3.00 V. Gradient = (2.00 − 2.80) / (1.00 − 0.20) = −1.00 V/A, giving total internal resistance r = 1.00 Ω (0.50 Ω per cell).',
                actions: [
                    {
                        id: 'NEXT_RHEOSTAT_SETTING',
                        label: 'Test Next Rheostat Setting',
                        style: 'btn-secondary full-width',
                        disabled: this.isAnimating,
                    },
                    {
                        id: 'TOGGLE_SWITCH',
                        label: this.switchClosed ? 'Open Knife Switch K' : 'Close Knife Switch K',
                        style: 'btn-secondary full-width',
                        disabled: this.isAnimating,
                    },
                    {
                        id: 'RESET_EXP',
                        label: '↺ Repeat Ohm’s Law Practical',
                        style: 'btn-primary full-width',
                        disabled: this.isAnimating,
                    },
                ],
            },
        ];

        return steps[this.currentStep - 1] || steps[0];
    }

    getSnapshot() {
        const stepMeta = this.getStepMetadata();
        const lostVolts =
            this.circuitWired && this.switchClosed
                ? Math.max(0, this.EMF - this.voltageV)
                : 0.0;

        const rows = [
            {
                label: 'Ammeter Current (I)',
                value: `${this.currentA.toFixed(2)} A`,
            },
            {
                label: 'Rheostat Setting (R = V/I)',
                value: `${this.externalR.toFixed(2)} Ω`,
            },
            {
                label: 'Knife Switch (K)',
                value: !this.circuitWired
                    ? 'Not Wired'
                    : this.switchClosed
                        ? 'CLOSED (Current Flowing)'
                        : 'OPEN (Open-Circuit)',
            },
            {
                label: 'Lost Volts (Ir = E − V)',
                value: this.openCircuitMeasured ? `${lostVolts.toFixed(2)} V` : 'Pending...',
            },
            {
                label: 'KCSE Data Table Logged',
                value: `${this.readings.length} / 5 (I, V) pairs`,
            },
        ];

        if (this.calculatedEMF !== null) {
            rows.push({
                label: 'y-Intercept (EMF E)',
                value: `${this.calculatedEMF.toFixed(2)} V`,
            });
            rows.push({
                label: 'Internal Resistance (r)',
                value: `${this.calculatedInternalR.toFixed(2)} Ω (−slope)`,
            });
        }

        return {
            currentStep: this.currentStep,
            totalSteps: this.totalSteps,
            completed: this.completed,
            isAnimating: this.isAnimating,
            statusText: this.statusText,
            stepMeta,

            // 3D Scene Visual State
            wireProgress: [...this.wireProgress],
            circuitWired: this.circuitWired,
            switchClosed: this.switchClosed,
            switchAngle: this.switchAngle,
            rheostatFrac: this.rheostatFrac,
            externalR: this.externalR,
            currentA: this.currentA,
            voltageV: this.voltageV,
            openCircuitMeasured: this.openCircuitMeasured,
            coilHeat: this.coilHeat,
            readings: this.readings.map((r) => ({ ...r })),
            analysisProgress: this.analysisProgress,
            calculatedEMF: this.calculatedEMF,
            calculatedInternalR: this.calculatedInternalR,

            allSteps: [
                { index: 1, shortTitle: 'Connect Series–Parallel Circuit' },
                { index: 2, shortTitle: 'Measure Open-Circuit EMF (E)' },
                { index: 3, shortTitle: 'Close Switch K & Log Reading 1' },
                { index: 4, shortTitle: 'Vary Rheostat (Collect 5 Pairs)' },
                { index: 5, shortTitle: 'Plot Best-Fit Line (V vs. I)' },
                { index: 6, shortTitle: 'Verify E = 3.00 V & r = 1.00 Ω' },
            ],

            instrument: {
                tabLabel: 'Meters',
                title: 'KCSE 232/3 — Voltmeter & Ammeter Log',
                primaryLabel: 'Terminal Voltage (V)',
                primaryValue: this.voltageV.toFixed(2),
                primaryUnit: 'V',
                rows,
            },

            cameraPresets: [
                { id: 'bench', label: 'Full Circuit Bench' },
                { id: 'meters', label: 'Zoom Ammeter & Voltmeter' },
                { id: 'rheostat', label: 'Zoom Sliding Rheostat' },
                { id: 'switch', label: 'Zoom Cells & Knife Switch' },
                { id: 'plotter', label: 'Zoom V–I Graph Plotter' },
            ],
        };
    }
}

export default ExperimentState;