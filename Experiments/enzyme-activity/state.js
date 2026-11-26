// KCSE Biology Paper 3 (231/3) — Experiment 10: Enzyme Activity (Temperature & pH)
// Substrate: 1% Starch solution | Enzyme: 1% Amylase (Diastase) | Indicator: Iodine (IKI)

const TEMP_CONDITIONS = {
    T0: {
        key: 'T0',
        label: '0 °C (Ice Bath)',
        short: '0 °C',
        targetTemp: 0.0,
        achromicMin: null,
        rate: 0.0,
        // 4 spotting intervals: 1m, 2m, 4m, 8m
        wellColors: [0x151338, 0x151338, 0x151338, 0x151338],
        resultLabel: 'Blue-black (>8 min)',
        conclusion: 'Enzyme inactive (low KE)',
        swatchHex: '#1e1b4b',
    },
    T37: {
        key: 'T37',
        label: '37 °C (Optimum)',
        short: '37 °C',
        targetTemp: 37.0,
        achromicMin: 2.0,
        rate: 0.5,
        // 1m pale violet-brown -> 2m, 4m, 8m golden-brown (starch fully hydrolysed)
        wellColors: [0x5e3b56, 0xc97b18, 0xc97b18, 0xc97b18],
        resultLabel: 'Golden-brown at 2.0 min',
        conclusion: 'Optimum rate (0.50 min⁻¹)',
        swatchHex: '#d97706',
    },
    T60: {
        key: 'T60',
        label: '60 °C (Hot Bath)',
        short: '60 °C',
        targetTemp: 60.0,
        achromicMin: 6.0,
        rate: 0.17,
        // Partial denaturation: slow breakdown, fading by 4m, clear by 8m
        wellColors: [0x1a1742, 0x2a1f4d, 0x6b4548, 0xc97b18],
        resultLabel: 'Golden-brown at 6.0 min',
        conclusion: 'Partially denatured (0.17 min⁻¹)',
        swatchHex: '#92400e',
    },
    T100: {
        key: 'T100',
        label: '100 °C (Boiled)',
        short: '100 °C',
        targetTemp: 100.0,
        achromicMin: null,
        rate: 0.0,
        wellColors: [0x151338, 0x151338, 0x151338, 0x151338],
        resultLabel: 'Blue-black (>8 min)',
        conclusion: 'Denatured permanently',
        swatchHex: '#1e1b4b',
    },
};

const PH_CONDITIONS = {
    P2: {
        key: 'P2',
        label: 'pH 2 (0.1M HCl)',
        short: 'pH 2',
        ph: 2.0,
        achromicMin: null,
        rate: 0.0,
        wellColors: [0x151338, 0x151338],
        resultLabel: 'Blue-black (No change)',
        conclusion: 'Denatured by strong acid',
        swatchHex: '#1e1b4b',
    },
    P7: {
        key: 'P7',
        label: 'pH 7 (Neutral H₂O)',
        short: 'pH 7',
        ph: 7.0,
        achromicMin: 2.0,
        rate: 0.5,
        wellColors: [0x6e4848, 0xc97b18],
        resultLabel: 'Golden-brown at 2.0 min',
        conclusion: 'Optimum pH (0.50 min⁻¹)',
        swatchHex: '#d97706',
    },
    P10: {
        key: 'P10',
        label: 'pH 10 (0.1M Na₂CO₃)',
        short: 'pH 10',
        ph: 10.0,
        achromicMin: null,
        rate: 0.0,
        wellColors: [0x151338, 0x151338],
        resultLabel: 'Blue-black (No change)',
        conclusion: 'Denatured by strong alkali',
        swatchHex: '#1e1b4b',
    },
};

export class ExperimentState {
    constructor(experiment) {
        this.experiment = experiment;
        this.totalSteps = 6;
        this.TEMP_META = TEMP_CONDITIONS;
        this.PH_META = PH_CONDITIONS;
        this.reset();
    }

    reset() {
        this.currentStep = 1;
        this.completed = false;
        this.isAnimating = false;
        this.status = 'READY';
        this.statusText = 'Apparatus Ready';
        this.statusVariant = 'neutral';

        // Step 1 flags
        this.starchDispensed = false;
        this.buffersAdded = false;

        // Step 2 thermal equilibration
        this.bathsEquilibrated = false;
        this.burnerLit = false;
        this.bathTemps = {
            T0: 24.0,
            T37: 24.0,
            T60: 24.0,
            T100: 24.0,
        };

        // Step 3 enzyme & stopwatch
        this.amylaseAdded = false;
        this.timerRunning = false;
        this.timerMinutes = 0.0;
        this.timerModeLabel = 'STANDBY';

        // Step 4 temperature assay flags
        this.testedTemp37 = false;
        this.testedTemp60 = false;
        this.testedTempExtremes = false;

        // Step 5 pH assay flags
        this.testedPhNeutral = false;
        this.testedPhExtremes = false;

        // Step 6 graph plotting progress (0..1)
        this.tempCurveProgress = 0.0;
        this.phCurveProgress = 0.0;
        this.curvesPlotted = false;

        // Liquid volumes in all 7 test tubes (cm³: 0 -> 5 starch -> 6 buffer -> 8 total)
        this.tubeVolumes = {
            T0: 0,
            T37: 0,
            T60: 0,
            T100: 0,
            P2: 0,
            P7: 0,
            P10: 0,
        };

        // Subtle visual clarity of starch inside tubes (milky when starch remains, clearer when hydrolysed)
        this.tubeHydrolysis = {
            T0: 0,
            T37: 0,
            T60: 0,
            T100: 0,
            P2: 0,
            P7: 0,
            P10: 0,
        };

        // Spotting tile well colours (all pre-loaded with golden-brown Iodine 0xc97b18)
        const IODINE_HEX = 0xc97b18;
        this.wells = {
            T0: [
                { color: IODINE_HEX, sampled: false },
                { color: IODINE_HEX, sampled: false },
                { color: IODINE_HEX, sampled: false },
                { color: IODINE_HEX, sampled: false },
            ],
            T37: [
                { color: IODINE_HEX, sampled: false },
                { color: IODINE_HEX, sampled: false },
                { color: IODINE_HEX, sampled: false },
                { color: IODINE_HEX, sampled: false },
            ],
            T60: [
                { color: IODINE_HEX, sampled: false },
                { color: IODINE_HEX, sampled: false },
                { color: IODINE_HEX, sampled: false },
                { color: IODINE_HEX, sampled: false },
            ],
            T100: [
                { color: IODINE_HEX, sampled: false },
                { color: IODINE_HEX, sampled: false },
                { color: IODINE_HEX, sampled: false },
                { color: IODINE_HEX, sampled: false },
            ],
            P2: [
                { color: IODINE_HEX, sampled: false },
                { color: IODINE_HEX, sampled: false },
            ],
            P7: [
                { color: IODINE_HEX, sampled: false },
                { color: IODINE_HEX, sampled: false },
            ],
            P10: [
                { color: IODINE_HEX, sampled: false },
                { color: IODINE_HEX, sampled: false },
            ],
        };

        // Active focus metric for sidebar digital readout
        this.activeMetricLabel = 'Optimum Bath Temp';
        this.activeMetricValue = '24.0';
        this.activeMetricUnit = '°C';
    }

    _allTempTestsDone() {
        return this.testedTemp37 && this.testedTemp60 && this.testedTempExtremes;
    }

    _allPhTestsDone() {
        return this.testedPhNeutral && this.testedPhExtremes;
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

            // STEP 1A: Dispense 5 cm³ of 1% Starch into all 7 tubes
            if (actionId === 'DISPENSE_STARCH') {
                this.isAnimating = true;
                this.status = 'PIPETTING';
                this.statusText = 'Dispensing 1% Starch...';
                this.activeMetricLabel = 'Starch Pipetted';
                this.activeMetricValue = '5.0';
                this.activeMetricUnit = 'cm³/tube';
                labScene?.setCameraPreset?.('bench');
                emit();

                fx.playDispenseStarch(this, emit).then(() => {
                    this.starchDispensed = true;
                    this.status = 'STARCH_READY';
                    this.statusText = 'Starch in 7 Tubes';
                    this.statusVariant = 'neutral';
                    finish();
                });
                return;
            }

            // STEP 1B: Add 1 cm³ pH buffers (HCl, H₂O, Na₂CO₃) to pH tubes -> advances to Step 2
            if (actionId === 'ADD_BUFFERS') {
                this.isAnimating = true;
                this.status = 'BUFFERING';
                this.statusText = 'Adding pH Buffers...';
                this.activeMetricLabel = 'pH Series';
                this.activeMetricValue = '2 / 7 / 10';
                this.activeMetricUnit = 'pH';
                labScene?.setCameraPreset?.('phRack');
                emit();

                fx.playAddBuffers(this, emit).then(() => {
                    this.buffersAdded = true;
                    this.currentStep = 2;
                    this.status = 'STEP2_READY';
                    this.statusText = 'Ready to Equilibrate';
                    this.statusVariant = 'neutral';
                    finish();
                });
                return;
            }

            // STEP 2: Equilibrate the 4 thermal water baths (0°C, 37°C, 60°C, 100°C)
            if (actionId === 'EQUILIBRATE_BATHS') {
                this.isAnimating = true;
                this.burnerLit = true;
                this.status = 'HEATING';
                this.statusText = 'Equilibrating Baths...';
                this.statusVariant = 'alkaline';
                this.activeMetricLabel = 'Boiling Bath (T4)';
                this.activeMetricValue = '24.0';
                this.activeMetricUnit = '°C';
                labScene?.setCameraPreset?.('baths');
                emit();

                fx.playEquilibrateBaths(this, emit).then(() => {
                    this.bathsEquilibrated = true;
                    this.currentStep = 3;
                    this.status = 'EQUILIBRATED';
                    this.statusText = 'Baths at Target Temp';
                    this.statusVariant = 'endpoint';
                    this.activeMetricLabel = 'Optimum Bath (T2)';
                    this.activeMetricValue = '37.0';
                    this.activeMetricUnit = '°C';
                    finish();
                });
                return;
            }

            // STEP 3: Add 2 cm³ 1% Amylase to all 7 tubes & start incubation timer
            if (actionId === 'ADD_AMYLASE') {
                this.isAnimating = true;
                this.status = 'ENZYME_ADDED';
                this.statusText = 'Adding 1% Amylase...';
                this.statusVariant = 'alkaline';
                this.timerModeLabel = 'MIXING';
                labScene?.setCameraPreset?.('bench');
                emit();

                fx.playAddAmylase(this, emit).then(() => {
                    this.amylaseAdded = true;
                    this.timerRunning = true;
                    this.timerModeLabel = 'INCUBATING';
                    this.currentStep = 4;
                    this.status = 'INCUBATING';
                    this.statusText = 'Enzyme Reaction Active';
                    this.statusVariant = 'endpoint';
                    this.activeMetricLabel = 'Incubation Timer';
                    this.activeMetricValue = '0.0';
                    this.activeMetricUnit = 'min';
                    labScene?.setCameraPreset?.('tile');
                    finish();
                });
                return;
            }

            // STEP 4A: Sample 37 °C Optimum Bath onto Spotting Tile
            if (actionId === 'SAMPLE_TEMP_37') {
                this.isAnimating = true;
                this.status = 'TESTING_37';
                this.statusText = 'Testing 37 °C Optimum...';
                this.statusVariant = 'alkaline';
                this.timerModeLabel = '37°C ASSAY';
                this.activeMetricLabel = '37 °C Achromic Time';
                this.activeMetricValue = 'Testing';
                this.activeMetricUnit = '';
                labScene?.setCameraPreset?.('tile');
                emit();

                fx.playSampleTempBath('T37', this, emit).then(() => {
                    this.testedTemp37 = true;
                    this.activeMetricLabel = '37 °C Rate (1/t)';
                    this.activeMetricValue = '0.50';
                    this.activeMetricUnit = 'min⁻¹';
                    this.statusText = '37 °C Cleared in 2.0 min';
                    this.statusVariant = 'endpoint';
                    if (this._allTempTestsDone()) {
                        this.currentStep = 5;
                        this.statusText = 'Temp Assay Complete';
                    }
                    finish();
                });
                return;
            }

            // STEP 4B: Sample 60 °C Hot Bath onto Spotting Tile
            if (actionId === 'SAMPLE_TEMP_60') {
                this.isAnimating = true;
                this.status = 'TESTING_60';
                this.statusText = 'Testing 60 °C Hot Bath...';
                this.statusVariant = 'alkaline';
                this.timerModeLabel = '60°C ASSAY';
                this.activeMetricLabel = '60 °C Achromic Time';
                this.activeMetricValue = 'Testing';
                this.activeMetricUnit = '';
                labScene?.setCameraPreset?.('tile');
                emit();

                fx.playSampleTempBath('T60', this, emit).then(() => {
                    this.testedTemp60 = true;
                    this.activeMetricLabel = '60 °C Rate (1/t)';
                    this.activeMetricValue = '0.17';
                    this.activeMetricUnit = 'min⁻¹';
                    this.statusText = '60 °C Slow (6.0 min)';
                    this.statusVariant = 'neutral';
                    if (this._allTempTestsDone()) {
                        this.currentStep = 5;
                        this.statusText = 'Temp Assay Complete';
                        this.statusVariant = 'endpoint';
                    }
                    finish();
                });
                return;
            }

            // STEP 4C: Sample 0 °C (Ice) & 100 °C (Boiled) Baths onto Spotting Tile
            if (actionId === 'SAMPLE_TEMP_EXTREMES') {
                this.isAnimating = true;
                this.status = 'TESTING_EXTREMES';
                this.statusText = 'Testing 0 °C & 100 °C...';
                this.statusVariant = 'overshot';
                this.timerModeLabel = '0°C & 100°C';
                this.activeMetricLabel = '0 °C / 100 °C Rate';
                this.activeMetricValue = '0.00';
                this.activeMetricUnit = 'min⁻¹';
                labScene?.setCameraPreset?.('tile');
                emit();

                fx.playSampleTempBath('EXTREMES', this, emit).then(() => {
                    this.testedTempExtremes = true;
                    this.statusText = 'Blue-Black: No Breakdown';
                    this.statusVariant = 'overshot';
                    if (this._allTempTestsDone()) {
                        this.currentStep = 5;
                        this.statusText = 'Temp Assay Complete';
                        this.statusVariant = 'endpoint';
                    }
                    finish();
                });
                return;
            }

            // STEP 5A: Test pH 7 Neutral Tube on Spotting Tile
            if (actionId === 'TEST_PH_NEUTRAL') {
                this.isAnimating = true;
                this.status = 'TESTING_PH7';
                this.statusText = 'Testing pH 7 Neutral...';
                this.statusVariant = 'alkaline';
                this.timerModeLabel = 'pH 7 ASSAY';
                labScene?.setCameraPreset?.('tile');
                emit();

                fx.playSamplePhTubes('NEUTRAL', this, emit).then(() => {
                    this.testedPhNeutral = true;
                    this.activeMetricLabel = 'pH 7 Rate (1/t)';
                    this.activeMetricValue = '0.50';
                    this.activeMetricUnit = 'min⁻¹';
                    this.statusText = 'pH 7 Optimum Confirmed';
                    this.statusVariant = 'endpoint';
                    if (this._allPhTestsDone()) {
                        this.currentStep = 6;
                        this.statusText = 'pH Assay Complete';
                    }
                    finish();
                });
                return;
            }

            // STEP 5B: Test pH 2 (Acidic) & pH 10 (Alkaline) Tubes on Spotting Tile
            if (actionId === 'TEST_PH_EXTREMES') {
                this.isAnimating = true;
                this.status = 'TESTING_PH_EXT';
                this.statusText = 'Testing pH 2 & pH 10...';
                this.statusVariant = 'overshot';
                this.timerModeLabel = 'pH 2 & 10';
                labScene?.setCameraPreset?.('tile');
                emit();

                fx.playSamplePhTubes('EXTREMES', this, emit).then(() => {
                    this.testedPhExtremes = true;
                    this.activeMetricLabel = 'pH 2 & 10 Rate';
                    this.activeMetricValue = '0.00';
                    this.activeMetricUnit = 'min⁻¹';
                    this.statusText = 'Denatured at Extreme pH';
                    this.statusVariant = 'overshot';
                    if (this._allPhTestsDone()) {
                        this.currentStep = 6;
                        this.statusText = 'Ready to Plot Curves';
                        this.statusVariant = 'endpoint';
                    }
                    finish();
                });
                return;
            }

            // STEP 6: Plot Temperature & pH Reaction Rate Curves on 3D Kinetics Board
            if (actionId === 'PLOT_CURVES') {
                this.isAnimating = true;
                this.status = 'PLOTTING';
                this.statusText = 'Plotting Kinetics Curves...';
                this.statusVariant = 'alkaline';
                this.timerRunning = false;
                this.timerModeLabel = 'COMPLETE';
                labScene?.setCameraPreset?.('board');
                emit();

                fx.playPlotKinetics(this, emit).then(() => {
                    this.curvesPlotted = true;
                    this.completed = true;
                    this.status = 'COMPLETE';
                    this.statusText = 'Practical Complete ✓';
                    this.statusVariant = 'endpoint';
                    this.activeMetricLabel = 'Optimum Amylase';
                    this.activeMetricValue = '37°C / pH 7';
                    this.activeMetricUnit = '';
                    finish();
                });
                return;
            }

            resolve(this.getSnapshot());
        });
    }

    _buildStepMeta() {
        switch (this.currentStep) {
            case 1:
                return {
                    title: 'Prepare 1% Starch & pH Buffer Tubes',
                    instruction: !this.starchDispensed
                        ? 'Pipette 5.0 cm³ of 1% starch solution into all 4 temperature test tubes (0 °C, 37 °C, 60 °C, 100 °C) and all 3 pH test tubes (pH 2, pH 7, pH 10).'
                        : 'Now add 1.0 cm³ of 0.1M HCl (pH 2), distilled water (pH 7), and 0.1M Na₂CO₃ (pH 10) into the three pH rack tubes to establish the pH gradient.',
                    actions: [
                        {
                            id: 'DISPENSE_STARCH',
                            label: this.starchDispensed
                                ? '✓ 1% Starch Dispensed (7 Tubes)'
                                : '1. Pipette 5 cm³ Starch into All Tubes →',
                            variant: 'primary',
                            disabled: this.isAnimating || this.starchDispensed,
                        },
                        {
                            id: 'ADD_BUFFERS',
                            label: '2. Add HCl, H₂O & Na₂CO₃ pH Buffers →',
                            variant: 'accent',
                            disabled:
                                this.isAnimating || !this.starchDispensed || this.buffersAdded,
                        },
                    ],
                };

            case 2:
                return {
                    title: 'Equilibrate Thermal Water Baths',
                    instruction:
                        'Bring the four water baths to 0 °C (crushed ice), 37 °C (body temperature optimum), 60 °C (warm), and 100 °C (boiling over Bunsen burner) for 5 minutes before adding enzyme.',
                    actions: [
                        {
                            id: 'EQUILIBRATE_BATHS',
                            label: 'Ignite Burner & Equilibrate 4 Water Baths →',
                            variant: 'primary',
                            disabled: this.isAnimating || this.bathsEquilibrated,
                        },
                    ],
                };

            case 3:
                return {
                    title: 'Add 1% Amylase & Start Incubation Timer',
                    instruction:
                        'Dispense 2.0 cm³ of 1% amylase enzyme solution into each equilibrated temperature tube and pH tube, mix gently, and immediately start the stopwatch.',
                    actions: [
                        {
                            id: 'ADD_AMYLASE',
                            label: 'Add 2 cm³ Amylase to All Tubes & Start Timer →',
                            variant: 'pink',
                            disabled: this.isAnimating || this.amylaseAdded,
                        },
                    ],
                };

            case 4:
                return {
                    title: 'Temperature Assay: Iodine Spotting Tile',
                    instruction:
                        'Withdraw drops at 1, 2, 4, and 8 min intervals onto the porcelain spotting tile pre-loaded with golden-brown Iodine. Note when blue-black starch colour disappears (achromic point).',
                    actions: [
                        {
                            id: 'SAMPLE_TEMP_37',
                            label: this.testedTemp37
                                ? '✓ 37 °C Tested (2.0 min)'
                                : 'Test 37 °C Optimum Bath →',
                            variant: 'primary',
                            disabled: this.isAnimating || this.testedTemp37,
                        },
                        {
                            id: 'SAMPLE_TEMP_60',
                            label: this.testedTemp60
                                ? '✓ 60 °C Tested (6.0 min)'
                                : 'Test 60 °C Hot Bath →',
                            variant: 'action',
                            disabled: this.isAnimating || this.testedTemp60,
                        },
                        {
                            id: 'SAMPLE_TEMP_EXTREMES',
                            label: this.testedTempExtremes
                                ? '✓ 0 °C & 100 °C Tested (Blue-Black)'
                                : 'Test 0 °C (Ice) & 100 °C (Boiled) →',
                            variant: 'secondary',
                            disabled: this.isAnimating || this.testedTempExtremes,
                        },
                    ],
                };

            case 5:
                return {
                    title: 'pH Assay: Acidic, Neutral & Alkaline Media',
                    instruction:
                        'Sample the three pH tubes (kept at 37 °C) onto the right section of the Iodine spotting tile to determine amylase’s optimum pH and the effect of extreme acidity or alkalinity.',
                    actions: [
                        {
                            id: 'TEST_PH_NEUTRAL',
                            label: this.testedPhNeutral
                                ? '✓ pH 7 Tested (Golden-Brown)'
                                : 'Test pH 7 (Neutral H₂O) →',
                            variant: 'primary',
                            disabled: this.isAnimating || this.testedPhNeutral,
                        },
                        {
                            id: 'TEST_PH_EXTREMES',
                            label: this.testedPhExtremes
                                ? '✓ pH 2 & pH 10 Tested (Blue-Black)'
                                : 'Test pH 2 (HCl) & pH 10 (Na₂CO₃) →',
                            variant: 'action',
                            disabled: this.isAnimating || this.testedPhExtremes,
                        },
                    ],
                };

            case 6:
            default:
                return {
                    title: 'Plot Enzyme Kinetics Curves & Conclude',
                    instruction: this.completed
                        ? 'Amylase activity peaks sharply at 37 °C and pH 7.0 (0.50 min⁻¹). Low temperature (0 °C) reversibly inactivates the enzyme, whereas 100 °C, pH 2, and pH 10 permanently denature its active site.'
                        : 'Plot Reaction Rate (1/t) against Temperature (°C) and pH on the bench kinetics easel to visualize the optimum peak and denaturation drop-off.',
                    actions: [
                        {
                            id: 'PLOT_CURVES',
                            label: this.completed
                                ? '✓ Kinetics Curves Plotted & Logged'
                                : 'Plot Temperature & pH Rate Curves →',
                            variant: 'primary',
                            disabled: this.isAnimating || this.completed,
                        },
                    ],
                };
        }
    }

    getSnapshot() {
        const rows = [
            {
                label: '0 °C (Ice)',
                value: this.testedTempExtremes
                    ? 'Blue-black • 0.00 min⁻¹'
                    : `${this.bathTemps.T0.toFixed(0)} °C • Pending`,
            },
            {
                label: '37 °C (Opt)',
                value: this.testedTemp37
                    ? 'Clear @ 2.0m • 0.50 min⁻¹'
                    : `${this.bathTemps.T37.toFixed(0)} °C • Pending`,
            },
            {
                label: '60 °C (Hot)',
                value: this.testedTemp60
                    ? 'Clear @ 6.0m • 0.17 min⁻¹'
                    : `${this.bathTemps.T60.toFixed(0)} °C • Pending`,
            },
            {
                label: '100 °C (Boil)',
                value: this.testedTempExtremes
                    ? 'Blue-black • 0.00 min⁻¹'
                    : `${this.bathTemps.T100.toFixed(0)} °C • Pending`,
            },
            {
                label: 'pH 2 / 7 / 10',
                value:
                    this.testedPhNeutral && this.testedPhExtremes
                        ? '0.00 / 0.50 / 0.00 min⁻¹'
                        : this.testedPhNeutral
                            ? 'Pending / 0.50 / Pending'
                            : this.testedPhExtremes
                                ? '0.00 / Pending / 0.00'
                                : 'Pending pH assay',
            },
        ];

        return {
            currentStep: this.currentStep,
            totalSteps: this.totalSteps,
            completed: this.completed,
            isAnimating: this.isAnimating,
            status: this.status,
            statusText: this.statusText,
            statusVariant: this.statusVariant,

            // Full experiment state mirrored for sceneBuilder.syncWithState
            starchDispensed: this.starchDispensed,
            buffersAdded: this.buffersAdded,
            bathsEquilibrated: this.bathsEquilibrated,
            burnerLit: this.burnerLit,
            bathTemps: { ...this.bathTemps },
            amylaseAdded: this.amylaseAdded,
            timerRunning: this.timerRunning,
            timerMinutes: this.timerMinutes,
            timerModeLabel: this.timerModeLabel,
            testedTemp37: this.testedTemp37,
            testedTemp60: this.testedTemp60,
            testedTempExtremes: this.testedTempExtremes,
            testedPhNeutral: this.testedPhNeutral,
            testedPhExtremes: this.testedPhExtremes,
            tempCurveProgress: this.tempCurveProgress,
            phCurveProgress: this.phCurveProgress,
            curvesPlotted: this.curvesPlotted,
            tubeVolumes: { ...this.tubeVolumes },
            tubeHydrolysis: { ...this.tubeHydrolysis },
            wells: {
                T0: this.wells.T0.map((w) => ({ ...w })),
                T37: this.wells.T37.map((w) => ({ ...w })),
                T60: this.wells.T60.map((w) => ({ ...w })),
                T100: this.wells.T100.map((w) => ({ ...w })),
                P2: this.wells.P2.map((w) => ({ ...w })),
                P7: this.wells.P7.map((w) => ({ ...w })),
                P10: this.wells.P10.map((w) => ({ ...w })),
            },

            stepMeta: this._buildStepMeta(),

            allSteps: [
                '1. Dispense 1% Starch & pH Buffers',
                '2. Equilibrate 4 Thermal Water Baths',
                '3. Add 1% Amylase & Start Timer',
                '4. Temperature Assay (Iodine Tile)',
                '5. pH Assay (pH 2, pH 7, pH 10)',
                '6. Plot Rate Curves & Conclude',
            ],

            instrument: {
                tabLabel: 'Assay Log',
                title: 'Amylase Kinetics & Spotting Log',
                subLabel: this.activeMetricLabel,
                primaryLabel: this.activeMetricLabel,
                value: this.activeMetricValue,
                primaryValue: this.activeMetricValue,
                unit: this.activeMetricUnit,
                primaryUnit: this.activeMetricUnit,
                rows,
            },

            cameraPresets: [
                { id: 'bench', label: 'Full Lab Bench' },
                { id: 'baths', label: 'Thermal Water Baths' },
                { id: 'tile', label: 'Iodine Spotting Tile' },
                { id: 'phRack', label: 'pH Test-Tube Rack' },
                { id: 'board', label: 'Kinetics Graph Board' },
            ],
        };
    }
}