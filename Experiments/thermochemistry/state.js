export class ExperimentState {
    constructor(experiment) {
        this.experiment = experiment;
        this.totalSteps = 6;
        this.reset();
    }

    reset() {
        this.currentStep = 1;
        this.completed = false;
        this.isAnimating = false;
        this.statusText = 'Calorimeter Ready';

        // Physical & Chemical State
        this.cylinderVolume = 50.0; // cm³ of 0.5M CuSO4(aq) remaining in measuring cylinder
        this.calorimeterVolume = 0.0; // cm³ in polystyrene calorimeter (0 -> 50.0)
        this.solutionColorHex = 0x0284c7; // Deep vibrant CuSO4 blue
        this.solutionOpacity = 0.78;
        this.copperDeposit = 0.0; // 0.0 to 1.0 reddish-brown Cu(s) precipitate at bottom
        this.reactionProgress = 0.0; // 0.0 to 1.0

        // Balance & Zinc Powder State
        this.balanceMass = 0.0; // grams on electronic balance (0.00 -> 2.00 -> 0.00)
        this.zincOnWatchGlass = 0.0; // 0.0 to 1.0 visual heap height on watch glass
        this.zincAdded = false;

        // Thermometer & Stirrer Placement
        this.thermometerImmersed = false;
        this.stirrerInCup = false;

        // Temperature & Time Tracking (KCSE Calorimetry Table)
        this.initialTemp = 22.0; // °C
        this.peakTemp = 46.5; // °C (ΔT = +24.5 °C => ΔH = -205.8 kJ/mol)
        this.currentTemp = 22.0; // °C (ambient room temp)
        this.elapsedTimeSec = 0; // 0 to 210 s
        this.heatShimmer = 0.0; // 0.0 to 1.0 gentle warm convection steam

        // Recorded (timeSec, tempC) points plotted on 3D Bench Logger & HUD
        this.readings = [];

        // Thermochemical Results (populated at Step 5 / 6)
        this.deltaT = null;
        this.heatJoules = null;
        this.molesCu = 0.025; // 0.5M * (50 / 1000)
        this.molarEnthalpy = null;
    }

    handleAction(actionId, payload, { labScene, fx, syncAll }) {
        return new Promise((resolve) => {
            // Allow user to gently stir anytime after CuSO4 is poured
            if (actionId === 'STIR_MIXTURE') {
                if (this.isAnimating || this.calorimeterVolume <= 0) {
                    resolve(this.getSnapshot());
                    return;
                }
                this.isAnimating = true;
                this.statusText = 'Stirring Gently...';
                syncAll(this.getSnapshot());

                fx?.playManualStir?.(() => {
                    this.isAnimating = false;
                    this.statusText =
                        this.currentStep >= 5
                            ? `T = ${this.currentTemp.toFixed(1)} °C`
                            : 'Uniform Temperature';
                    const snap = this.getSnapshot();
                    syncAll(snap);
                    resolve(snap);
                });
                return;
            }

            // STEP 1: Pour 50.0 cm³ of 0.5M CuSO4(aq) into Calorimeter
            if (actionId === 'POUR_CUSO4' && this.currentStep === 1 && !this.isAnimating) {
                this.isAnimating = true;
                this.statusText = 'Pouring 50.0 cm³ CuSO₄...';
                labScene?.setCameraPreset?.('calorimeter');
                syncAll(this.getSnapshot());

                fx?.playPourCuSO4?.(
                    (pourFrac) => {
                        this.calorimeterVolume = parseFloat((50.0 * pourFrac).toFixed(1));
                        this.cylinderVolume = parseFloat((50.0 * (1 - pourFrac)).toFixed(1));
                        syncAll(this.getSnapshot());
                    },
                    () => {
                        this.calorimeterVolume = 50.0;
                        this.cylinderVolume = 0.0;
                        this.isAnimating = false;
                        this.currentStep = 2;
                        this.statusText = '50.0 cm³ CuSO₄ Ready';
                        labScene?.setCameraPreset?.('thermometer');
                        const snap = this.getSnapshot();
                        syncAll(snap);
                        resolve(snap);
                    }
                );
                return;
            }

            // STEP 2: Lower Thermometer, Stir & Record Initial Steady Temperature (T1)
            if (actionId === 'MEASURE_INITIAL_TEMP' && this.currentStep === 2 && !this.isAnimating) {
                this.isAnimating = true;
                this.statusText = 'Equilibrating Thermometer...';
                labScene?.setCameraPreset?.('thermometer');
                syncAll(this.getSnapshot());

                fx?.playLowerThermometerAndBaseline?.(
                    (phase, val) => {
                        if (phase === 'immersed') {
                            this.thermometerImmersed = true;
                            this.stirrerInCup = true;
                            this.statusText = 'Reading T₁ (0 s)...';
                        } else if (phase === 't0') {
                            this.elapsedTimeSec = 0;
                            this.currentTemp = 22.0;
                            this.readings = [{ t: 0, T: 22.0 }];
                            this.statusText = '0 s: 22.0 °C';
                        } else if (phase === 't30') {
                            this.elapsedTimeSec = 30;
                            this.currentTemp = 22.0;
                            this.readings = [
                                { t: 0, T: 22.0 },
                                { t: 30, T: 22.0 },
                            ];
                            this.statusText = 'T₁ Steady at 22.0 °C';
                        }
                        syncAll(this.getSnapshot());
                    },
                    () => {
                        this.isAnimating = false;
                        this.currentStep = 3;
                        this.statusText = 'T₁ = 22.0 °C Logged';
                        labScene?.setCameraPreset?.('balance');
                        const snap = this.getSnapshot();
                        syncAll(snap);
                        resolve(snap);
                    }
                );
                return;
            }

            // STEP 3: Weigh 2.00 g of Excess Zinc Powder on Electronic Balance
            if (actionId === 'WEIGH_ZINC' && this.currentStep === 3 && !this.isAnimating) {
                this.isAnimating = true;
                this.statusText = 'Weighing Excess Zn(s)...';
                labScene?.setCameraPreset?.('balance');
                syncAll(this.getSnapshot());

                fx?.playWeighZincPowder?.(
                    (massFrac) => {
                        this.zincOnWatchGlass = massFrac;
                        this.balanceMass = parseFloat((2.0 * massFrac).toFixed(2));
                        this.statusText = `Balance: ${this.balanceMass.toFixed(2)} g Zn`;
                        syncAll(this.getSnapshot());
                    },
                    () => {
                        this.zincOnWatchGlass = 1.0;
                        this.balanceMass = 2.0;
                        this.isAnimating = false;
                        this.currentStep = 4;
                        this.statusText = '2.00 g Zn(s) Weighed';
                        labScene?.setCameraPreset?.('calorimeter');
                        const snap = this.getSnapshot();
                        syncAll(snap);
                        resolve(snap);
                    }
                );
                return;
            }

            // STEP 4: Add Zinc Powder to CuSO4(aq), Stir Continuously & Track Exothermic Rise
            if (actionId === 'ADD_ZINC_REACT' && this.currentStep === 4 && !this.isAnimating) {
                this.isAnimating = true;
                this.statusText = 'Transferring Zn(s)...';
                labScene?.setCameraPreset?.('calorimeter');
                syncAll(this.getSnapshot());

                fx?.playAddZincAndReact?.(
                    // Callback 1: Zinc pouring off watch glass into calorimeter
                    (dumpFrac) => {
                        this.zincOnWatchGlass = Math.max(0, 1.0 - dumpFrac);
                        this.balanceMass = 0.0;
                        if (dumpFrac > 0.35) {
                            this.zincAdded = true;
                            this.statusText = 'Zinc Added — Stirring...';
                        }
                        syncAll(this.getSnapshot());
                    },
                    // Callback 2: Continuous exothermic progress (0.0 -> 1.0 across 30s -> 120s)
                    (prog, tempC, timeSec, colorHex, opacity, copperAmt, milestonePoint) => {
                        this.reactionProgress = prog;
                        this.currentTemp = parseFloat(tempC.toFixed(1));
                        this.elapsedTimeSec = Math.round(timeSec);
                        this.solutionColorHex = colorHex;
                        this.solutionOpacity = opacity;
                        this.copperDeposit = copperAmt;
                        this.heatShimmer = Math.min(1.0, Math.max(0.0, (tempC - 28.0) / 18.5));
                        this.statusText = `Exothermic! ${this.currentTemp.toFixed(1)} °C`;

                        if (milestonePoint) {
                            const exists = this.readings.some((r) => r.t === milestonePoint.t);
                            if (!exists) this.readings.push(milestonePoint);
                        }
                        syncAll(this.getSnapshot());
                    },
                    // Callback 3: Peak Temperature Reached (T2 = 46.5 °C at 120 s)
                    () => {
                        this.reactionProgress = 1.0;
                        this.currentTemp = this.peakTemp;
                        this.elapsedTimeSec = 120;
                        this.copperDeposit = 1.0;
                        this.solutionColorHex = 0xe8f4fa;
                        this.solutionOpacity = 0.36;
                        this.heatShimmer = 1.0;
                        this.deltaT = parseFloat((this.peakTemp - this.initialTemp).toFixed(1));
                        this.isAnimating = false;
                        this.currentStep = 5;
                        this.statusText = `Peak T₂ = ${this.peakTemp.toFixed(1)} °C!`;
                        labScene?.setCameraPreset?.('logger');
                        const snap = this.getSnapshot();
                        syncAll(snap);
                        resolve(snap);
                    }
                );
                return;
            }

            // STEP 5: Record Cooling Curve (150 s, 180 s, 210 s)
            if (actionId === 'RECORD_COOLING' && this.currentStep === 5 && !this.isAnimating) {
                this.isAnimating = true;
                this.statusText = 'Recording Cooling Curve...';
                labScene?.setCameraPreset?.('logger');
                syncAll(this.getSnapshot());

                fx?.playCoolingCurve?.(
                    (tempC, timeSec, milestonePoint) => {
                        this.currentTemp = parseFloat(tempC.toFixed(1));
                        this.elapsedTimeSec = Math.round(timeSec);
                        this.heatShimmer = Math.max(0.25, (tempC - 28.0) / 18.5);
                        this.statusText = `Cooling (${this.elapsedTimeSec} s): ${this.currentTemp.toFixed(1)} °C`;

                        if (milestonePoint) {
                            const exists = this.readings.some((r) => r.t === milestonePoint.t);
                            if (!exists) this.readings.push(milestonePoint);
                        }
                        syncAll(this.getSnapshot());
                    },
                    () => {
                        this.currentTemp = 42.5;
                        this.elapsedTimeSec = 210;
                        this.heatJoules = Math.round(50.0 * 4.2 * this.deltaT); // 5145 J
                        this.molarEnthalpy = parseFloat(
                            (-(this.heatJoules / 1000) / this.molesCu).toFixed(1)
                        ); // -205.8 kJ/mol
                        this.isAnimating = false;
                        this.currentStep = 6;
                        this.completed = true;
                        this.statusText = `ΔH = ${this.molarEnthalpy.toFixed(1)} kJ/mol`;
                        labScene?.setCameraPreset?.('bench');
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
        const steps = [
            {
                index: 1,
                tag: 'STEP 1 OF 6',
                title: 'Transfer 50.0 cm³ of 0.5M CuSO₄(aq) to Calorimeter',
                shortTitle: 'Pour 50.0 cm³ of 0.5M CuSO₄(aq)',
                instruction:
                    'Carefully pour 50.0 cm³ of 0.5M Copper(II) Sulphate solution from the graduated measuring cylinder into the insulated polystyrene cup calorimeter seated inside the 250 cm³ support beaker.',
                actions: [
                    {
                        id: 'POUR_CUSO4',
                        label: 'Pour 50.0 cm³ CuSO₄(aq) into Calorimeter →',
                        style: 'btn-primary full-width',
                        disabled: this.isAnimating,
                    },
                ],
            },
            {
                index: 2,
                tag: 'STEP 2 OF 6',
                title: 'Lower Thermometer & Record Initial Temperature (T₁)',
                shortTitle: 'Measure Baseline Temperature T₁',
                instruction:
                    'Lower the 0–60 °C thermometer into the blue CuSO₄(aq) solution without touching the bottom, stir gently, and log the steady initial temperature at t = 0 s and t = 30 s.',
                actions: [
                    {
                        id: 'MEASURE_INITIAL_TEMP',
                        label: 'Immerse Thermometer & Log T₁ (0 s – 30 s) →',
                        style: 'btn-primary full-width',
                        disabled: this.isAnimating,
                    },
                ],
            },
            {
                index: 3,
                tag: 'STEP 3 OF 6',
                title: 'Weigh 2.00 g of Excess Zinc Powder (Zn)',
                shortTitle: 'Weigh 2.00 g Zinc Powder',
                instruction:
                    'Using the clean metallic spatula and electronic balance, weigh exactly 2.00 g of Zinc powder onto the watch glass. Excess Zinc (0.0306 mol > 0.025 mol Cu²⁺) ensures all Copper(II) ions are displaced.',
                actions: [
                    {
                        id: 'WEIGH_ZINC',
                        label: 'Scoop & Weigh 2.00 g Zn(s) on Balance →',
                        style: 'btn-primary full-width',
                        disabled: this.isAnimating,
                    },
                ],
            },
            {
                index: 4,
                tag: 'STEP 4 OF 6',
                title: 'Add Zinc Powder & Track Exothermic Displacement',
                shortTitle: 'React Zn(s) + CuSO₄(aq) & Log T₂',
                instruction:
                    'Transfer the 2.00 g of Zinc powder into the calorimeter and stir steadily. Watch the blue CuSO₄(aq) fade to colourless ZnSO₄(aq), reddish-brown Copper(s) precipitate, and the thermometer climb to peak temperature T₂.',
                actions: [
                    {
                        id: 'ADD_ZINC_REACT',
                        label: 'Add Zinc Powder, Stir & Monitor Rise →',
                        style: 'btn-accent full-width',
                        disabled: this.isAnimating,
                    },
                ],
            },
            {
                index: 5,
                tag: 'STEP 5 OF 6',
                title: 'Track Cooling Curve (150 s – 210 s)',
                shortTitle: 'Record Post-Peak Cooling Curve',
                instruction:
                    'Peak temperature T₂ = 46.5 °C has been reached (ΔT = +24.5 °C). Continue recording readings at 30-second intervals (150 s, 180 s, 210 s) to plot the linear cooling tail for KCSE enthalpy calculation.',
                actions: [
                    {
                        id: 'RECORD_COOLING',
                        label: 'Log Cooling Curve & Calculate ΔH →',
                        style: 'btn-primary full-width',
                        disabled: this.isAnimating,
                    },
                    {
                        id: 'STIR_MIXTURE',
                        label: 'Stir Solution Gently',
                        style: 'btn-secondary full-width',
                        disabled: this.isAnimating,
                    },
                ],
            },
            {
                index: 6,
                tag: 'STEP 6 OF 6 — COMPLETE',
                title: 'Molar Enthalpy of Displacement Calculated',
                shortTitle: 'Confirm ΔH = -205.8 kJ mol⁻¹',
                instruction:
                    'Experiment complete! ΔT = 46.5 − 22.0 = +24.5 °C. Heat evolved Q = mcΔT = 50.0 × 4.2 × 24.5 = 5,145 J (5.145 kJ). For 0.025 mol Cu²⁺ displaced, ΔH = −5.145 / 0.025 = −205.8 kJ mol⁻¹ (Exothermic).',
                actions: [
                    {
                        id: 'STIR_MIXTURE',
                        label: 'Stir Final Cu(s) & ZnSO₄(aq) Mixture',
                        style: 'btn-secondary full-width',
                        disabled: this.isAnimating,
                    },
                    {
                        id: 'RESET_EXP',
                        label: '↺ Repeat Thermochemistry Practical',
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

        const rows = [
            {
                label: 'Elapsed Time (t)',
                value: `${this.elapsedTimeSec} s`,
            },
            {
                label: 'Initial Temp (T₁)',
                value: this.readings.length > 0 ? `${this.initialTemp.toFixed(1)} °C` : 'Pending...',
            },
            {
                label: 'Highest Temp (T₂)',
                value:
                    this.currentStep >= 5
                        ? `${this.peakTemp.toFixed(1)} °C (ΔT = +${this.deltaT.toFixed(1)} °C)`
                        : this.zincAdded
                            ? `${this.currentTemp.toFixed(1)} °C (rising...)`
                            : 'Pending...',
            },
            {
                label: 'Zinc Mass Weighed',
                value:
                    this.zincAdded
                        ? '2.00 g (transferred)'
                        : `${this.balanceMass.toFixed(2)} g`,
            },
            {
                label: 'Visual Observation',
                value:
                    this.copperDeposit > 0.75
                        ? 'Blue fades to colourless; red-brown Cu(s) ppt'
                        : this.copperDeposit > 0.15
                            ? 'Blue fading; red-brown Cu(s) forming...'
                            : this.calorimeterVolume > 0
                                ? 'Clear bright blue CuSO₄(aq)'
                                : 'Calorimeter empty',
            },
        ];

        if (this.molarEnthalpy !== null) {
            rows.push({
                label: 'Heat Evolved (Q = mcΔT)',
                value: `${this.heatJoules.toLocaleString()} J (5.145 kJ)`,
            });
            rows.push({
                label: 'Molar Enthalpy (ΔH)',
                value: `${this.molarEnthalpy.toFixed(1)} kJ mol⁻¹`,
            });
        }

        return {
            currentStep: this.currentStep,
            totalSteps: this.totalSteps,
            completed: this.completed,
            isAnimating: this.isAnimating,
            statusText: this.statusText,
            stepMeta,

            // Visual & Numeric State for 3D Scene
            cylinderVolume: this.cylinderVolume,
            calorimeterVolume: this.calorimeterVolume,
            solutionColorHex: this.solutionColorHex,
            solutionOpacity: this.solutionOpacity,
            copperDeposit: this.copperDeposit,
            reactionProgress: this.reactionProgress,
            balanceMass: this.balanceMass,
            zincOnWatchGlass: this.zincOnWatchGlass,
            zincAdded: this.zincAdded,
            thermometerImmersed: this.thermometerImmersed,
            stirrerInCup: this.stirrerInCup,
            currentTemp: this.currentTemp,
            elapsedTimeSec: this.elapsedTimeSec,
            heatShimmer: this.heatShimmer,
            readings: this.readings.map((r) => ({ ...r })),
            deltaT: this.deltaT,
            molarEnthalpy: this.molarEnthalpy,

            allSteps: [
                { index: 1, shortTitle: 'Pour 50.0 cm³ of 0.5M CuSO₄(aq)' },
                { index: 2, shortTitle: 'Measure Baseline Temp T₁ (0–30 s)' },
                { index: 3, shortTitle: 'Weigh 2.00 g Excess Zinc Powder' },
                { index: 4, shortTitle: 'Add Zn(s), Stir & Track Peak T₂' },
                { index: 5, shortTitle: 'Record Cooling Curve (150–210 s)' },
                { index: 6, shortTitle: 'Compute Q & ΔH (−205.8 kJ/mol)' },
            ],

            instrument: {
                tabLabel: 'Calorimeter',
                title: 'KCSE 233/3 — Thermochemistry Log',
                primaryLabel: 'Live Solution Temperature',
                primaryValue: this.currentTemp.toFixed(1),
                primaryUnit: '°C',
                rows,
            },

            cameraPresets: [
                { id: 'bench', label: 'Full Bench View' },
                { id: 'calorimeter', label: 'Zoom Calorimeter Cup' },
                { id: 'thermometer', label: 'Zoom Thermometer Scale' },
                { id: 'balance', label: 'Zoom Balance & Zn(s)' },
                { id: 'logger', label: 'Zoom Temp–Time Graph' },
            ],
        };
    }
}

export default ExperimentState;