// Exact conjugate (u, v) pairs for a KCSE f = 15.0 cm biconvex lens on a 100 cm optical bench
const LENS_SETTINGS = [
    {
        index: 0,
        label: 'Setting 1 (Magnified)',
        u: 20.0,
        v: 60.0,
        screenCm: 80.0,
        m: 3.0,
        invU: 0.05,
        invV: 0.0167,
        nature: 'Real, inverted, 3.00× magnified',
    },
    {
        index: 1,
        label: 'Setting 2 (Magnified)',
        u: 22.5,
        v: 45.0,
        screenCm: 67.5,
        m: 2.0,
        invU: 0.0444,
        invV: 0.0222,
        nature: 'Real, inverted, 2.00× magnified',
    },
    {
        index: 2,
        label: 'Setting 3 (Magnified)',
        u: 25.0,
        v: 37.5,
        screenCm: 62.5,
        m: 1.5,
        invU: 0.04,
        invV: 0.0267,
        nature: 'Real, inverted, 1.50× magnified',
    },
    {
        index: 3,
        label: 'Setting 4 (u = 2f)',
        u: 30.0,
        v: 30.0,
        screenCm: 60.0,
        m: 1.0,
        invU: 0.0333,
        invV: 0.0333,
        nature: 'Real, inverted, same size (1.00×)',
    },
    {
        index: 4,
        label: 'Setting 5 (Diminished)',
        u: 45.0,
        v: 22.5,
        screenCm: 67.5,
        m: 0.5,
        invU: 0.0222,
        invV: 0.0444,
        nature: 'Real, inverted, 0.50× diminished',
    },
];

export class ExperimentState {
    constructor(experiment) {
        this.experiment = experiment;
        this.totalSteps = 6;
        this.TRUE_F = 15.0; // Focal length f = 15.0 cm
        this._fxRef = null;
        this.reset();
    }

    reset() {
        this._fxRef?.cancelAll?.();
        this.currentStep = 1;
        this.completed = false;
        this.isAnimating = false;
        this.statusText = 'Distant Object Ready';

        // Optical Mode: 'distant' (Step 1 parallel rays) | 'object' (Steps 2–6 cross-wire lamp)
        this.opticalMode = 'distant';
        this.showRays = true;

        // Lamp Box State
        this.lampMounted = false; // Starts parked on side bench until Step 2
        this.lampMountProgress = 0.0; // 0 = resting pad, 1 = mounted at 0.0 cm on rail
        this.lampOn = false;
        this.lampGlow = 0.0; // 0.0 -> 1.0 warm tungsten filament ramp
        this.distantBeamIntensity = 0.85; // Parallel window light beam in Step 1

        // Bench Positions along 0–100 cm Metre Rule
        this.lensCm = 35.0; // Step 1 starts at 35.0 cm so distant focus lands cleanly at 50.0 cm
        this.screenCm = 68.0; // Starts out of focus (33 cm behind lens vs 15 cm true focus)

        // Derived Optical Readouts
        this.estimatedF = null;
        this.settingIndex = 0;
        this.blurAmount = 1.0; // 0.0 = razor sharp, 1.0 = maximally blurred
        this.inFocus = false;

        // Logged KCSE Readings: [{ setting, u, v, m, invU, invV }]
        this.readings = [];

        // Graph Analysis State (1/v vs 1/u)
        this.analysisProgress = 0.0;
        this.calculatedF = null;
        this.opticalPowerD = null;

        this._recomputeFocus();
    }

    _recomputeFocus() {
        if (this.opticalMode === 'distant') {
            const exactScreenCm = this.lensCm + this.TRUE_F;
            const err = Math.abs(this.screenCm - exactScreenCm);
            this.blurAmount = Math.min(1.0, err / 16.0);
            this.inFocus = err <= 0.35;
            return;
        }

        const u = this.lensCm;
        if (u <= this.TRUE_F + 0.5) {
            this.blurAmount = 1.0;
            this.inFocus = false;
            return;
        }

        const exactV = (this.TRUE_F * u) / (u - this.TRUE_F);
        const exactScreenCm = u + exactV;
        const err = Math.abs(this.screenCm - exactScreenCm);
        this.blurAmount = Math.min(1.0, err / 16.0);
        this.inFocus = err <= 0.35;
    }

    _recordSetting(settingIdx) {
        const cfg = LENS_SETTINGS[settingIdx];
        if (!cfg) return;
        const exists = this.readings.some((r) => r.setting === settingIdx + 1);
        if (!exists) {
            this.readings.push({
                setting: settingIdx + 1,
                u: cfg.u,
                v: cfg.v,
                m: cfg.m,
                invU: cfg.invU,
                invV: cfg.invV,
            });
        }
    }

    handleAction(actionId, payload, { labScene, fx, syncAll }) {
        if (fx) this._fxRef = fx;

        return new Promise((resolve) => {
            // Utility Toggle: Show / Hide 3D Principal Optical Rays
            if (actionId === 'TOGGLE_RAYS') {
                this.showRays = !this.showRays;
                const snap = this.getSnapshot();
                syncAll(snap);
                resolve(snap);
                return;
            }

            // Utility Action: Sweep Screen Out of Focus & Back Into Razor-Sharp Focus
            if (actionId === 'FOCUS_SWEEP' && !this.isAnimating) {
                this.isAnimating = true;
                this.statusText = 'Checking Optical Focus...';
                const baseScreen = this.screenCm;
                labScene?.setCameraPreset?.('screen');
                syncAll(this.getSnapshot());

                fx?.playFocusSweep?.(
                    baseScreen,
                    (liveScreenCm) => {
                        this.screenCm = parseFloat(liveScreenCm.toFixed(1));
                        this._recomputeFocus();
                        this.statusText = this.inFocus
                            ? 'Sharp Focus Confirmed!'
                            : `Defocused (${(this.screenCm - this.lensCm).toFixed(1)} cm)`;
                        syncAll(this.getSnapshot());
                    },
                    () => {
                        this.screenCm = baseScreen;
                        this._recomputeFocus();
                        this.isAnimating = false;
                        this.statusText = this.inFocus ? 'Sharp Inverted Image' : 'Ready';
                        const snap = this.getSnapshot();
                        syncAll(snap);
                        resolve(snap);
                    }
                );
                return;
            }

            // STEP 1: Distant Object Method — Focus Parallel Rays onto White Screen
            if (actionId === 'FOCUS_DISTANT' && this.currentStep === 1 && !this.isAnimating) {
                this.isAnimating = true;
                this.statusText = 'Focusing Parallel Rays...';
                labScene?.setCameraPreset?.('bench');
                syncAll(this.getSnapshot());

                const fromScreen = this.screenCm;
                const targetScreen = this.lensCm + this.TRUE_F; // 35.0 + 15.0 = 50.0 cm

                fx?.playDistantFocus?.(
                    fromScreen,
                    targetScreen,
                    (liveScreenCm, beamAlpha) => {
                        this.screenCm = parseFloat(liveScreenCm.toFixed(1));
                        this.distantBeamIntensity = beamAlpha;
                        this._recomputeFocus();
                        const vEst = Math.max(0, this.screenCm - this.lensCm);
                        this.statusText = this.inFocus
                            ? `Sharp Focus! f ≈ ${vEst.toFixed(1)} cm`
                            : `Adjusting Screen (${vEst.toFixed(1)} cm)...`;
                        syncAll(this.getSnapshot());
                    },
                    () => {
                        this.screenCm = targetScreen;
                        this.estimatedF = 15.0;
                        this._recomputeFocus();
                        this.isAnimating = false;
                        this.currentStep = 2;
                        this.statusText = 'Approx. f = 15.0 cm';
                        labScene?.setCameraPreset?.('screen');
                        const snap = this.getSnapshot();
                        syncAll(snap);
                        resolve(snap);
                    }
                );
                return;
            }

            // STEP 2: Mount Illuminated Cross-Wire Object at 0.0 cm, Switch Lamp ON & Set u = 20.0 cm
            if (actionId === 'SETUP_LAMP_OBJECT' && this.currentStep === 2 && !this.isAnimating) {
                this.isAnimating = true;
                this.statusText = 'Mounting Cross-Wire Lamp...';
                labScene?.setCameraPreset?.('bench');
                syncAll(this.getSnapshot());

                const fromLens = this.lensCm;
                const fromScreen = this.screenCm;
                const targetLens = LENS_SETTINGS[0].u; // 20.0 cm
                const initialDefocusedScreen = 64.0; // Slightly out of focus before Step 3

                fx?.playSetupLampAndLens?.(
                    fromLens,
                    targetLens,
                    fromScreen,
                    initialDefocusedScreen,
                    (mountFrac, glowVal, liveLensCm, liveScreenCm, switchedToObject) => {
                        this.lampMountProgress = mountFrac;
                        this.lampMounted = mountFrac >= 0.92;
                        this.lampGlow = glowVal;
                        this.lampOn = glowVal > 0.08;
                        this.distantBeamIntensity = Math.max(0, 0.85 * (1 - mountFrac * 1.4));
                        if (switchedToObject) {
                            this.opticalMode = 'object';
                            this.statusText = 'Positioning Lens at u = 20.0 cm...';
                        }
                        this.lensCm = parseFloat(liveLensCm.toFixed(1));
                        this.screenCm = parseFloat(liveScreenCm.toFixed(1));
                        this._recomputeFocus();
                        syncAll(this.getSnapshot());
                    },
                    () => {
                        this.opticalMode = 'object';
                        this.lampMountProgress = 1.0;
                        this.lampMounted = true;
                        this.lampOn = true;
                        this.lampGlow = 1.0;
                        this.distantBeamIntensity = 0.0;
                        this.lensCm = targetLens;
                        this.screenCm = initialDefocusedScreen;
                        this.settingIndex = 0;
                        this._recomputeFocus();
                        this.isAnimating = false;
                        this.currentStep = 3;
                        this.statusText = 'Lamp ON — Image Blurred';
                        const snap = this.getSnapshot();
                        syncAll(snap);
                        resolve(snap);
                    }
                );
                return;
            }

            // STEP 3: Focus First Sharp Inverted Image (u = 20.0 cm -> v = 60.0 cm)
            if (actionId === 'FOCUS_FIRST_IMAGE' && this.currentStep === 3 && !this.isAnimating) {
                this.isAnimating = true;
                this.statusText = 'Sliding Screen to Focus...';
                labScene?.setCameraPreset?.('screen');
                syncAll(this.getSnapshot());

                const cfg = LENS_SETTINGS[0];
                fx?.playFocusScreen?.(
                    this.screenCm,
                    cfg.screenCm,
                    (liveScreenCm) => {
                        this.screenCm = parseFloat(liveScreenCm.toFixed(1));
                        this._recomputeFocus();
                        const liveV = Math.max(0, this.screenCm - this.lensCm);
                        this.statusText = this.inFocus
                            ? `Sharp Focus! v = ${liveV.toFixed(1)} cm`
                            : `Focusing... v = ${liveV.toFixed(1)} cm`;
                        syncAll(this.getSnapshot());
                    },
                    () => {
                        this.screenCm = cfg.screenCm;
                        this._recomputeFocus();
                        this._recordSetting(0);
                        this.isAnimating = false;
                        this.currentStep = 4;
                        this.statusText = 'Logged 1/5 (u=20, v=60 cm)';
                        const snap = this.getSnapshot();
                        syncAll(snap);
                        resolve(snap);
                    }
                );
                return;
            }

            // STEP 4 (and Step 6 exploration): Move Lens to Next u & Focus Screen
            if (
                actionId === 'NEXT_LENS_SETTING' &&
                (this.currentStep === 4 || this.currentStep === 6) &&
                !this.isAnimating
            ) {
                const nextIdx =
                    this.currentStep === 4
                        ? Math.min(LENS_SETTINGS.length - 1, this.readings.length)
                        : (this.settingIndex + 1) % LENS_SETTINGS.length;

                const cfg = LENS_SETTINGS[nextIdx];
                this.isAnimating = true;
                this.settingIndex = nextIdx;
                this.statusText = `Sliding Lens to u = ${cfg.u.toFixed(1)} cm...`;
                labScene?.setCameraPreset?.('bench');
                syncAll(this.getSnapshot());

                fx?.playMoveLensAndFocus?.(
                    this.lensCm,
                    cfg.u,
                    this.screenCm,
                    cfg.screenCm,
                    (phase, liveLensCm, liveScreenCm) => {
                        this.lensCm = parseFloat(liveLensCm.toFixed(1));
                        this.screenCm = parseFloat(liveScreenCm.toFixed(1));
                        this._recomputeFocus();
                        const liveV = Math.max(0, this.screenCm - this.lensCm);

                        if (phase === 'lens') {
                            this.statusText = `Moving Lens → u = ${this.lensCm.toFixed(1)} cm`;
                        } else {
                            this.statusText = this.inFocus
                                ? `Sharp Focus! v = ${liveV.toFixed(1)} cm`
                                : `Focusing Screen → v = ${liveV.toFixed(1)} cm`;
                        }
                        syncAll(this.getSnapshot());
                    },
                    () => {
                        this.lensCm = cfg.u;
                        this.screenCm = cfg.screenCm;
                        this._recomputeFocus();

                        if (this.currentStep === 4) {
                            this._recordSetting(nextIdx);
                            if (this.readings.length >= LENS_SETTINGS.length) {
                                this.currentStep = 5;
                                this.statusText = 'All 5 (u, v) Pairs Logged!';
                                labScene?.setCameraPreset?.('plotter');
                            } else {
                                this.statusText = `Logged ${this.readings.length}/5 (m = ${cfg.m.toFixed(2)}×)`;
                            }
                        } else {
                            this.statusText = `u = ${cfg.u.toFixed(1)} cm, v = ${cfg.v.toFixed(1)} cm`;
                        }

                        this.isAnimating = false;
                        const snap = this.getSnapshot();
                        syncAll(snap);
                        resolve(snap);
                    }
                );
                return;
            }

            // STEP 5: Plot 1/v vs 1/u Best-Fit Line & Determine Focal Length f & Power P
            if (actionId === 'ANALYSE_OPTICS_GRAPH' && this.currentStep === 5 && !this.isAnimating) {
                this.isAnimating = true;
                this.statusText = 'Plotting 1/v vs 1/u Line...';
                labScene?.setCameraPreset?.('plotter');
                syncAll(this.getSnapshot());

                fx?.playPlotAnalysis?.(
                    (prog) => {
                        this.analysisProgress = prog;
                        syncAll(this.getSnapshot());
                    },
                    () => {
                        this.analysisProgress = 1.0;
                        this.calculatedF = 15.0;
                        this.opticalPowerD = 6.67;
                        this.isAnimating = false;
                        this.currentStep = 6;
                        this.completed = true;
                        this.statusText = 'f = 15.0 cm (+6.67 D) ✓';
                        const snap = this.getSnapshot();
                        syncAll(snap);
                        resolve(snap);
                    }
                );
                return;
            }

            // STEP 6: Reset Experiment
            if (actionId === 'RESET_EXP') {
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
        const nextIdx = Math.min(LENS_SETTINGS.length - 1, this.readings.length);
        const nextCfg = LENS_SETTINGS[nextIdx];
        const nextNum = this.readings.length + 1;

        const steps = [
            {
                index: 1,
                tag: 'STEP 1 OF 6',
                title: 'Estimate Focal Length Using Parallel Distant Rays',
                shortTitle: 'Focus Distant Object to Estimate f',
                instruction:
                    'Place the convex lens on the optical bench at 35.0 cm so parallel daylight rays from the distant laboratory window pass through it. Slide the white screen until a razor-sharp bright spot forms to estimate f.',
                actions: [
                    {
                        id: 'FOCUS_DISTANT',
                        label: 'Slide Screen & Focus Parallel Rays (Est. f) →',
                        style: 'btn-primary full-width',
                        disabled: this.isAnimating,
                    },
                    {
                        id: 'TOGGLE_RAYS',
                        label: this.showRays ? 'Hide 3D Principal Rays' : 'Show 3D Principal Rays',
                        style: 'btn-secondary full-width',
                        disabled: this.isAnimating,
                    },
                ],
            },
            {
                index: 2,
                tag: 'STEP 2 OF 6',
                title: 'Mount Illuminated Cross-Wire Object & Set u = 20.0 cm',
                shortTitle: 'Mount Cross-Wire Lamp at 0.0 cm',
                instruction:
                    'Approximate focal length f ≈ 15.0 cm confirmed! Now mount the illuminated cross-wire ray box at the 0.0 cm mark, switch on the lamp, and position the convex lens at object distance u = 20.0 cm.',
                actions: [
                    {
                        id: 'SETUP_LAMP_OBJECT',
                        label: 'Mount Cross-Wire Lamp & Set u = 20.0 cm →',
                        style: 'btn-primary full-width',
                        disabled: this.isAnimating,
                    },
                ],
            },
            {
                index: 3,
                tag: 'STEP 3 OF 6',
                title: 'Focus First Sharp Inverted Image (u = 20.0 cm)',
                shortTitle: 'Focus & Log Reading 1 (v = 60.0 cm)',
                instruction:
                    'Notice the blurred circular glow on the white screen while out of focus. Slide the screen smoothly along the metre rule until a sharp, inverted, magnified image of the cross-wires forms and record v.',
                actions: [
                    {
                        id: 'FOCUS_FIRST_IMAGE',
                        label: 'Slide Screen to Sharp Focus & Log Reading 1 →',
                        style: 'btn-accent full-width',
                        disabled: this.isAnimating,
                    },
                    {
                        id: 'TOGGLE_RAYS',
                        label: this.showRays ? 'Hide 3D Principal Rays' : 'Show 3D Principal Rays',
                        style: 'btn-secondary full-width',
                        disabled: this.isAnimating,
                    },
                ],
            },
            {
                index: 4,
                tag: 'STEP 4 OF 6',
                title: `Vary Object Distance u & Log (${this.readings.length} of 5 Done)`,
                shortTitle: 'Collect 5 Conjugate (u, v) Pairs',
                instruction: `Slide the lens to u = ${nextCfg.u.toFixed(1)} cm and refocus the screen to find image distance v = ${nextCfg.v.toFixed(1)} cm (${nextCfg.nature}). Watch the inverted image shrink as u increases beyond 2f.`,
                actions: [
                    {
                        id: 'NEXT_LENS_SETTING',
                        label: `Set u = ${nextCfg.u.toFixed(1)} cm & Refocus (${nextNum}/5) →`,
                        style: 'btn-primary full-width',
                        disabled: this.isAnimating,
                    },
                    {
                        id: 'FOCUS_SWEEP',
                        label: 'Inspect Defocus → Sharp Focus Sweep',
                        style: 'btn-secondary full-width',
                        disabled: this.isAnimating,
                    },
                    {
                        id: 'TOGGLE_RAYS',
                        label: this.showRays ? 'Hide 3D Principal Rays' : 'Show 3D Principal Rays',
                        style: 'btn-secondary full-width',
                        disabled: this.isAnimating,
                    },
                ],
            },
            {
                index: 5,
                tag: 'STEP 5 OF 6',
                title: 'Plot 1/v Against 1/u & Determine Focal Length f',
                shortTitle: 'Draw Best-Fit Line & Extract f',
                instruction:
                    'All 5 conjugate (u, v) pairs are plotted on the 3D Optical Graph Plotter. Draw the straight line of best fit using 1/u + 1/v = 1/f to read both axis intercepts (1/f = 0.0667 cm⁻¹) and compute f.',
                actions: [
                    {
                        id: 'ANALYSE_OPTICS_GRAPH',
                        label: 'Draw Best-Fit Line & Calculate f and Power P →',
                        style: 'btn-primary full-width',
                        disabled: this.isAnimating,
                    },
                    {
                        id: 'FOCUS_SWEEP',
                        label: 'Inspect Focus on White Screen',
                        style: 'btn-secondary full-width',
                        disabled: this.isAnimating,
                    },
                ],
            },
            {
                index: 6,
                tag: 'STEP 6 OF 6 — COMPLETE',
                title: 'Focal Length & Optical Power Verified',
                shortTitle: 'Confirm f = 15.0 cm & P = +6.67 D',
                instruction:
                    'Practical complete! Extrapolating 1/v vs 1/u gives both intercepts at 0.0667 cm⁻¹ (gradient = −1.00), confirming f = 1 / 0.0667 = 15.0 cm and lens power P = 100 / f = +6.67 Dioptres.',
                actions: [
                    {
                        id: 'NEXT_LENS_SETTING',
                        label: 'Cycle Next u Distance (Compare Magnification)',
                        style: 'btn-secondary full-width',
                        disabled: this.isAnimating,
                    },
                    {
                        id: 'TOGGLE_RAYS',
                        label: this.showRays ? 'Hide 3D Principal Rays' : 'Show 3D Principal Rays',
                        style: 'btn-secondary full-width',
                        disabled: this.isAnimating,
                    },
                    {
                        id: 'RESET_EXP',
                        label: '↺ Repeat Convex Lens Practical',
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
        const liveU = this.opticalMode === 'distant' ? null : this.lensCm;
        const liveV = Math.max(0, parseFloat((this.screenCm - this.lensCm).toFixed(1)));
        const liveMag = liveU && liveU > 0 ? liveV / liveU : null;
        const exactV =
            this.opticalMode === 'distant'
                ? this.TRUE_F
                : this.lensCm > this.TRUE_F
                    ? (this.TRUE_F * this.lensCm) / (this.lensCm - this.TRUE_F)
                    : 60.0;
        const exactMag =
            this.opticalMode === 'distant' ? 0.0 : exactV / Math.max(1, this.lensCm);

        const rows = [
            {
                label: 'Object Distance (u)',
                value: liveU !== null ? `${liveU.toFixed(1)} cm` : '∞ (Distant Window)',
            },
            {
                label: 'Image Distance (v)',
                value: `${liveV.toFixed(1)} cm`,
            },
            {
                label: 'Screen Rule Mark',
                value: `${this.screenCm.toFixed(1)} cm`,
            },
            {
                label: 'Magnification (m = v/u)',
                value: liveMag !== null ? `${liveMag.toFixed(2)}× (Inverted)` : 'Pinpoint Focus',
            },
            {
                label: 'Screen Focus State',
                value: this.inFocus
                    ? 'Razor-Sharp Real Image ✓'
                    : `Blurred (${Math.round(this.blurAmount * 100)}% defocus)`,
            },
            {
                label: 'Logged KCSE Readings',
                value: `${this.readings.length} / ${LENS_SETTINGS.length} points`,
            },
        ];

        if (this.estimatedF !== null) {
            rows.push({
                label: 'Distant Est. Focal Length',
                value: `f ≈ ${this.estimatedF.toFixed(1)} cm`,
            });
        }

        if (this.calculatedF !== null) {
            rows.push({
                label: 'Graph Intercept (1/f)',
                value: '0.0667 cm⁻¹ (slope −1.00)',
            });
            rows.push({
                label: 'Focal Length & Power',
                value: `f = ${this.calculatedF.toFixed(1)} cm | P = +${this.opticalPowerD.toFixed(2)} D`,
            });
        }

        return {
            currentStep: this.currentStep,
            totalSteps: this.totalSteps,
            completed: this.completed,
            isAnimating: this.isAnimating,
            statusText: this.statusText,
            stepMeta,

            // 3D Scene Optics State
            opticalMode: this.opticalMode,
            showRays: this.showRays,
            lampMounted: this.lampMounted,
            lampMountProgress: this.lampMountProgress,
            lampOn: this.lampOn,
            lampGlow: this.lampGlow,
            distantBeamIntensity: this.distantBeamIntensity,
            lensCm: this.lensCm,
            screenCm: this.screenCm,
            trueF: this.TRUE_F,
            blurAmount: this.blurAmount,
            inFocus: this.inFocus,
            exactMag,
            readings: this.readings.map((r) => ({ ...r })),
            analysisProgress: this.analysisProgress,
            calculatedF: this.calculatedF,

            allSteps: [
                { index: 1, shortTitle: 'Focus Distant Rays (Est. f ≈ 15 cm)' },
                { index: 2, shortTitle: 'Mount Cross-Wire Lamp at 0.0 cm' },
                { index: 3, shortTitle: 'Focus Reading 1 (u = 20, v = 60 cm)' },
                { index: 4, shortTitle: 'Vary u Across 5 Conjugate Settings' },
                { index: 5, shortTitle: 'Plot 1/v vs 1/u & Read Intercepts' },
                { index: 6, shortTitle: 'Confirm f = 15.0 cm & P = +6.67 D' },
            ],

            instrument: {
                tabLabel: 'Optics',
                title: 'KCSE 232/3 — Convex Lens Optical Log',
                primaryLabel:
                    this.calculatedF !== null
                        ? 'Verified Focal Length (f)'
                        : this.opticalMode === 'distant'
                            ? 'Lens-to-Screen Distance'
                            : 'Live Image Distance (v)',
                primaryValue:
                    this.calculatedF !== null
                        ? this.calculatedF.toFixed(1)
                        : liveV.toFixed(1),
                primaryUnit: 'cm',
                rows,
            },

            cameraPresets: [
                { id: 'bench', label: 'Full Optical Bench' },
                { id: 'screen', label: 'Zoom White Screen' },
                { id: 'lens', label: 'Zoom Convex Lens' },
                { id: 'lamp', label: 'Zoom Cross-Wire Lamp' },
                { id: 'plotter', label: 'Zoom 1/v vs 1/u Graph' },
            ],
        };
    }
}

export default ExperimentState;