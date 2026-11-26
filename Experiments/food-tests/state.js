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
        this.status = 'READY';
        this.statusText = 'Sample X Ready';

        // Sample Preparation State (Step 1)
        this.mortarCrushProgress = 0.0; // 0 = solid food chunks, 1 = smooth creamy extract
        this.mortarLiquidLevel = 0.0; // 0 -> 1 after distilled water added
        this.extractPrepared = false;

        // Boiling Water Bath & Burner State (Step 3)
        this.burnerLit = false;
        this.waterTempC = 25.0;
        this.bathTimerSec = 0;
        this.bathHeatingActive = false;
        this.benedictsStage = 0; // 0=none, 1=blue, 2=green, 3=yellow, 4=orange, 5=brick-red

        // Sub-step progression flags for hands-on two-stage KCSE tests
        this.benedictsAdded = false;
        this.benedictsHeated = false;
        this.biuretNaOHAdded = false;
        this.biuretCuSO4Added = false;
        this.lipidEthanolAdded = false;
        this.lipidWaterAdded = false;

        // Filter Paper Grease-Spot Card State (Step 5)
        this.sampleSpotWet = 0.0; // 0..1 translucent oily spot
        this.sampleSpotDry = 0.0; // 0..1 permanent translucent grease ring
        this.waterSpotWet = 0.0; // 0..1 control water spot that dries away cleanly

        // 4 Labelled Borosilicate Test Tubes
        this.tubes = {
            1: {
                name: 'Starch',
                volume: 0.0, // cm3 (0 -> 2.0 -> 2.3)
                color: 0xf5eedc, // creamy pale food extract
                opacity: 0.72,
                precipitate: 0.0,
                precipitateColor: 0x1e1b4b,
                emulsionCloudiness: 0.0,
                tested: false,
            },
            2: {
                name: 'Reducing Sugars',
                volume: 0.0,
                color: 0xf5eedc,
                opacity: 0.72,
                precipitate: 0.0, // dense brick-red Cu2O layer
                precipitateColor: 0x9a2112,
                emulsionCloudiness: 0.0,
                tested: false,
            },
            3: {
                name: 'Proteins',
                volume: 0.0,
                color: 0xf5eedc,
                opacity: 0.72,
                precipitate: 0.0,
                precipitateColor: 0x6d28d9,
                emulsionCloudiness: 0.0,
                tested: false,
            },
            4: {
                name: 'Lipids',
                volume: 0.0,
                color: 0xf5eedc,
                opacity: 0.72,
                precipitate: 0.0,
                precipitateColor: 0xffffff,
                emulsionCloudiness: 0.0, // 0..1 milky-white emulsion
                tested: false,
            },
        };

        // Cumulative KCSE Biology Paper 3 (231/3) Food Tests Table
        this.observations = {
            starch: {
                food: 'Starch',
                procedure: '2 cm³ Extract X + 3 drops Iodine solution',
                obs: 'Pending test...',
                conclusion: 'Pending',
                swatchHex: '#cbd5e1',
                done: false,
            },
            sugars: {
                food: 'Reducing Sugars',
                procedure: "2 cm³ Extract X + 2 cm³ Benedict's, boil 3 min",
                obs: 'Pending test...',
                conclusion: 'Pending',
                swatchHex: '#cbd5e1',
                done: false,
            },
            proteins: {
                food: 'Proteins',
                procedure: '2 cm³ Extract X + 10% NaOH + drops 1% CuSO₄',
                obs: 'Pending test...',
                conclusion: 'Pending',
                swatchHex: '#cbd5e1',
                done: false,
            },
            lipids: {
                food: 'Lipids (Fats/Oils)',
                procedure: 'Extract X + Ethanol + Cold H₂O; Grease-spot',
                obs: 'Pending test...',
                conclusion: 'Pending',
                swatchHex: '#cbd5e1',
                done: false,
            },
        };
    }

    handleAction(actionId, payload, { labScene, fx, syncAll }) {
        return new Promise((resolve) => {
            if (actionId === 'RESET_EXP') {
                fx?.reset?.();
                this.reset();
                labScene?.setCameraPreset?.('bench');
                syncAll(this.getSnapshot());
                resolve(this.getSnapshot());
                return;
            }

            if (this.isAnimating) {
                resolve(this.getSnapshot());
                return;
            }

            // STEP 1: Crush Sample X in Mortar, Add Distilled Water & Fill Tubes 1–4
            if (actionId === 'PREPARE_EXTRACT' && this.currentStep === 1) {
                this.isAnimating = true;
                this.statusText = 'Grinding Food Sample X...';
                labScene?.setCameraPreset?.('mortar');
                syncAll(this.getSnapshot());

                fx.playPrepareExtract(
                    this,
                    (phaseLabel, camPreset) => {
                        if (phaseLabel) this.statusText = phaseLabel;
                        if (camPreset) labScene?.setCameraPreset?.(camPreset);
                        syncAll(this.getSnapshot());
                    },
                    () => {
                        this.isAnimating = false;
                        this.extractPrepared = true;
                        this.currentStep = 2;
                        this.statusText = '4 Portions Ready';
                        labScene?.setCameraPreset?.('rack');
                        syncAll(this.getSnapshot());
                        resolve(this.getSnapshot());
                    }
                );
                return;
            }

            // STEP 2: Test for Starch — Iodine Solution (Tube 1)
            if (actionId === 'TEST_STARCH' && this.currentStep === 2) {
                this.isAnimating = true;
                this.statusText = 'Adding Iodine to Tube 1...';
                labScene?.setCameraPreset?.('rack');
                syncAll(this.getSnapshot());

                fx.playIodineTest(
                    this,
                    (phaseLabel) => {
                        if (phaseLabel) this.statusText = phaseLabel;
                        syncAll(this.getSnapshot());
                    },
                    () => {
                        this.isAnimating = false;
                        this.tubes[1].tested = true;
                        this.tubes[1].color = 0x161442; // Deep blue-black starch-iodine complex
                        this.tubes[1].opacity = 0.96;
                        this.tubes[1].precipitate = 0.25;
                        this.observations.starch = {
                            ...this.observations.starch,
                            obs: 'Brown iodine turns deep blue-black',
                            conclusion: 'Starch Present ✓',
                            swatchHex: '#17154a',
                            done: true,
                        };
                        this.currentStep = 3;
                        this.statusText = 'Starch Confirmed (Blue-Black)';
                        syncAll(this.getSnapshot());
                        resolve(this.getSnapshot());
                    }
                );
                return;
            }

            // STEP 3A: Add Benedict's Solution to Tube 2
            if (actionId === 'ADD_BENEDICTS' && this.currentStep === 3 && !this.benedictsAdded) {
                this.isAnimating = true;
                this.statusText = "Adding Benedict's Solution...";
                labScene?.setCameraPreset?.('rack');
                syncAll(this.getSnapshot());

                fx.playAddBenedicts(
                    this,
                    (phaseLabel) => {
                        if (phaseLabel) this.statusText = phaseLabel;
                        syncAll(this.getSnapshot());
                    },
                    () => {
                        this.isAnimating = false;
                        this.benedictsAdded = true;
                        this.benedictsStage = 1;
                        this.tubes[2].color = 0x0284c7; // Vibrant sky-blue Benedict's mixture
                        this.tubes[2].opacity = 0.86;
                        this.observations.sugars = {
                            ...this.observations.sugars,
                            obs: "Blue mixture formed — ready to boil in water bath",
                            conclusion: 'Heating Needed...',
                            swatchHex: '#0284c7',
                            done: false,
                        };
                        this.statusText = 'Ready for Boiling Water Bath';
                        labScene?.setCameraPreset?.('waterBath');
                        syncAll(this.getSnapshot());
                        resolve(this.getSnapshot());
                    }
                );
                return;
            }

            // STEP 3B: Heat Tube 2 in Boiling Water Bath (100 °C) & Watch 5-Stage Color Cascade
            if (
                actionId === 'HEAT_BENEDICTS' &&
                this.currentStep === 3 &&
                this.benedictsAdded &&
                !this.benedictsHeated
            ) {
                this.isAnimating = true;
                this.statusText = 'Lighting Burner & Boiling...';
                labScene?.setCameraPreset?.('waterBath');
                syncAll(this.getSnapshot());

                fx.playHeatBenedicts(
                    this,
                    (phaseLabel) => {
                        if (phaseLabel) this.statusText = phaseLabel;
                        syncAll(this.getSnapshot());
                    },
                    () => {
                        this.isAnimating = false;
                        this.benedictsHeated = true;
                        this.benedictsStage = 5;
                        this.tubes[2].tested = true;
                        this.tubes[2].color = 0xb93118; // Deep brick-red suspension
                        this.tubes[2].opacity = 0.95;
                        this.tubes[2].precipitate = 1.0; // Dense Cu2O brick-red precipitate at bottom
                        this.observations.sugars = {
                            ...this.observations.sugars,
                            obs: 'Blue → Green → Yellow → Orange → Brick-red ppt',
                            conclusion: 'Reducing Sugars Present ✓',
                            swatchHex: '#b93118',
                            done: true,
                        };
                        this.currentStep = 4;
                        this.statusText = 'Reducing Sugars Confirmed!';
                        labScene?.setCameraPreset?.('rack');
                        syncAll(this.getSnapshot());
                        resolve(this.getSnapshot());
                    }
                );
                return;
            }

            // STEP 4A: Biuret Test Part 1 — Add 10% NaOH(aq) to Tube 3
            if (actionId === 'ADD_BIURET_NAOH' && this.currentStep === 4 && !this.biuretNaOHAdded) {
                this.isAnimating = true;
                this.statusText = 'Adding 10% NaOH(aq) to Tube 3...';
                labScene?.setCameraPreset?.('rack');
                syncAll(this.getSnapshot());

                fx.playBiuretNaOH(
                    this,
                    (phaseLabel) => {
                        if (phaseLabel) this.statusText = phaseLabel;
                        syncAll(this.getSnapshot());
                    },
                    () => {
                        this.isAnimating = false;
                        this.biuretNaOHAdded = true;
                        this.observations.proteins = {
                            ...this.observations.proteins,
                            obs: 'Alkaline medium set (10% NaOH) — add 1% CuSO₄',
                            conclusion: 'Awaiting CuSO₄...',
                            swatchHex: '#e2e8f0',
                            done: false,
                        };
                        this.statusText = 'Alkaline Medium Ready';
                        syncAll(this.getSnapshot());
                        resolve(this.getSnapshot());
                    }
                );
                return;
            }

            // STEP 4B: Biuret Test Part 2 — Add 1% CuSO4(aq) Dropwise & Observe Purple-Violet Complex
            if (
                actionId === 'ADD_BIURET_CUSO4' &&
                this.currentStep === 4 &&
                this.biuretNaOHAdded &&
                !this.biuretCuSO4Added
            ) {
                this.isAnimating = true;
                this.statusText = 'Adding 1% CuSO₄(aq) Dropwise...';
                labScene?.setCameraPreset?.('rack');
                syncAll(this.getSnapshot());

                fx.playBiuretCuSO4(
                    this,
                    (phaseLabel) => {
                        if (phaseLabel) this.statusText = phaseLabel;
                        syncAll(this.getSnapshot());
                    },
                    () => {
                        this.isAnimating = false;
                        this.biuretCuSO4Added = true;
                        this.tubes[3].tested = true;
                        this.tubes[3].color = 0x7c3aed; // Distinct Biuret lilac / deep violet-purple
                        this.tubes[3].opacity = 0.88;
                        this.observations.proteins = {
                            ...this.observations.proteins,
                            obs: 'Pale blue CuSO₄ turns vivid purple / violet',
                            conclusion: 'Proteins Present ✓',
                            swatchHex: '#7c3aed',
                            done: true,
                        };
                        this.currentStep = 5;
                        this.statusText = 'Proteins Confirmed (Violet)';
                        syncAll(this.getSnapshot());
                        resolve(this.getSnapshot());
                    }
                );
                return;
            }

            // STEP 5A: Lipids Test Part 1 — Add Ethanol & Shake Tube 4
            if (actionId === 'ADD_ETHANOL_LIPIDS' && this.currentStep === 5 && !this.lipidEthanolAdded) {
                this.isAnimating = true;
                this.statusText = 'Adding Ethanol to Tube 4...';
                labScene?.setCameraPreset?.('lipidCard');
                syncAll(this.getSnapshot());

                fx.playEthanolLipids(
                    this,
                    (phaseLabel) => {
                        if (phaseLabel) this.statusText = phaseLabel;
                        syncAll(this.getSnapshot());
                    },
                    () => {
                        this.isAnimating = false;
                        this.lipidEthanolAdded = true;
                        this.observations.lipids = {
                            ...this.observations.lipids,
                            obs: 'Lipids dissolved in ethanol — add cold water',
                            conclusion: 'Awaiting H₂O...',
                            swatchHex: '#f1f5f9',
                            done: false,
                        };
                        this.statusText = 'Ethanol Dissolved Lipids';
                        syncAll(this.getSnapshot());
                        resolve(this.getSnapshot());
                    }
                );
                return;
            }

            // STEP 5B: Lipids Test Part 2 — Add Cold Water (Milky Emulsion) & Filter Paper Grease Spot
            if (
                actionId === 'ADD_WATER_EMULSION' &&
                this.currentStep === 5 &&
                this.lipidEthanolAdded &&
                !this.lipidWaterAdded
            ) {
                this.isAnimating = true;
                this.statusText = 'Adding Cold Water & Spot Test...';
                labScene?.setCameraPreset?.('lipidCard');
                syncAll(this.getSnapshot());

                fx.playWaterEmulsionAndGreaseSpot(
                    this,
                    (phaseLabel) => {
                        if (phaseLabel) this.statusText = phaseLabel;
                        syncAll(this.getSnapshot());
                    },
                    () => {
                        this.isAnimating = false;
                        this.lipidWaterAdded = true;
                        this.tubes[4].tested = true;
                        this.tubes[4].color = 0xfefefe; // Dense cloudy milky-white emulsion
                        this.tubes[4].opacity = 0.96;
                        this.tubes[4].emulsionCloudiness = 1.0;
                        this.sampleSpotWet = 1.0;
                        this.sampleSpotDry = 1.0;
                        this.waterSpotWet = 0.0;
                        this.observations.lipids = {
                            ...this.observations.lipids,
                            obs: 'Milky-white emulsion + permanent translucent grease spot',
                            conclusion: 'Lipids Present ✓',
                            swatchHex: '#f8fafc',
                            done: true,
                        };
                        this.currentStep = 6;
                        this.completed = true;
                        this.statusText = 'All 4 Nutrients Confirmed!';
                        labScene?.setCameraPreset?.('bench');
                        syncAll(this.getSnapshot());
                        resolve(this.getSnapshot());
                    }
                );
                return;
            }

            // STEP 6 Bonus Interactive Action: Showcase Swirl & Inspect All 4 Tubes
            if (actionId === 'SWIRL_ALL_TUBES' && this.currentStep === 6) {
                this.isAnimating = true;
                this.statusText = 'Inspecting All 4 Colour Reactions...';
                labScene?.setCameraPreset?.('rack');
                syncAll(this.getSnapshot());

                fx.playSwirlAllTubes(
                    this,
                    () => {
                        this.isAnimating = false;
                        this.statusText = 'All 4 Nutrients Confirmed!';
                        syncAll(this.getSnapshot());
                        resolve(this.getSnapshot());
                    }
                );
                return;
            }

            resolve(this.getSnapshot());
        });
    }

    getStepMetadata() {
        const busy = this.isAnimating;

        // Dynamic Step 3 actions (Benedict's add -> Boil in Water Bath)
        const step3Actions = !this.benedictsAdded
            ? [
                {
                    id: 'ADD_BENEDICTS',
                    label: busy
                        ? "Dispensing Benedict's Solution..."
                        : "1. Add 2 cm³ Benedict's Solution to Tube 2 →",
                    style: 'btn-primary full-width',
                    disabled: busy,
                },
            ]
            : [
                {
                    id: 'HEAT_BENEDICTS',
                    label: busy
                        ? 'Boiling Tube 2 in Water Bath (100 °C)...'
                        : '2. Boil Tube 2 in 100 °C Water Bath 🔥 →',
                    style: 'btn-accent full-width',
                    disabled: busy,
                },
            ];

        // Dynamic Step 4 actions (Biuret: 10% NaOH -> 1% CuSO4)
        const step4Actions = !this.biuretNaOHAdded
            ? [
                {
                    id: 'ADD_BIURET_NAOH',
                    label: busy
                        ? 'Adding 10% NaOH(aq) to Tube 3...'
                        : '1. Add 2 cm³ 10% NaOH(aq) to Tube 3 →',
                    style: 'btn-primary full-width',
                    disabled: busy,
                },
            ]
            : [
                {
                    id: 'ADD_BIURET_CUSO4',
                    label: busy
                        ? 'Adding 1% CuSO₄ & Swirling...'
                        : '2. Add 3 Drops 1% CuSO₄(aq) & Swirl →',
                    style: 'btn-primary btn-pink full-width',
                    disabled: busy,
                },
            ];

        // Dynamic Step 5 actions (Lipids: Ethanol -> Cold Water & Grease Spot)
        const step5Actions = !this.lipidEthanolAdded
            ? [
                {
                    id: 'ADD_ETHANOL_LIPIDS',
                    label: busy
                        ? 'Adding Ethanol & Shaking Tube 4...'
                        : '1. Add 2 cm³ Ethanol & Shake Tube 4 →',
                    style: 'btn-primary full-width',
                    disabled: busy,
                },
            ]
            : [
                {
                    id: 'ADD_WATER_EMULSION',
                    label: busy
                        ? 'Forming Emulsion & Testing Grease Spot...'
                        : '2. Add Cold Water & Check Filter Paper →',
                    style: 'btn-accent full-width',
                    disabled: busy,
                },
            ];

        const steps = [
            {
                index: 1,
                tag: 'STEP 1 OF 6',
                title: 'Crush Sample X & Prepare Aqueous Food Extract',
                shortTitle: 'Grind Sample X & divide into 4 tubes',
                instruction:
                    'You are provided with unknown Food Sample X (crushed groundnut & germinating maize paste). Grind it finely in the porcelain mortar with distilled water to release soluble nutrients, then transfer 2.0 cm³ portions into Test Tubes 1, 2, 3, and 4.',
                actions: [
                    {
                        id: 'PREPARE_EXTRACT',
                        label: busy
                            ? 'Grinding & Dividing Food Extract X...'
                            : 'Grind Sample X & Fill Tubes 1–4 →',
                        style: 'btn-primary full-width',
                        disabled: busy,
                    },
                ],
            },
            {
                index: 2,
                tag: 'STEP 2 OF 6',
                title: 'Test for Starch — Iodine Solution (Tube 1)',
                shortTitle: 'Tube 1: Iodine test for Starch',
                instruction:
                    'Add 3 drops of brown Iodine solution (I₂/KI) to 2.0 cm³ of Food Extract X in Tube 1 and swirl gently. Observe whether the brown iodine retains its colour (starch absent) or turns deep blue-black (starch present).',
                actions: [
                    {
                        id: 'TEST_STARCH',
                        label: busy
                            ? 'Adding Iodine & Swirling Tube 1...'
                            : 'Add 3 Drops Iodine Solution to Tube 1 →',
                        style: 'btn-primary full-width',
                        disabled: busy,
                    },
                ],
            },
            {
                index: 3,
                tag: 'STEP 3 OF 6',
                title: !this.benedictsAdded
                    ? "Test for Reducing Sugars — Add Benedict's (Tube 2)"
                    : 'Heat Tube 2 in Boiling Water Bath (100 °C)',
                shortTitle: "Tube 2: Benedict's test & boiling bath",
                instruction: !this.benedictsAdded
                    ? "Add an equal volume (2.0 cm³) of sky-blue Benedict's solution to Food Extract X in Tube 2 and shake gently. Remember: Benedict's test requires boiling in a water bath to reduce Cu²⁺ ions."
                    : 'Use the wooden test-tube tongs to immerse Tube 2 into the 100 °C boiling water bath over the Bunsen burner for 3 minutes. Watch the exact KCSE colour progression: Blue → Green → Yellow → Orange → Brick-Red precipitate.',
                actions: step3Actions,
            },
            {
                index: 4,
                tag: 'STEP 4 OF 6',
                title: !this.biuretNaOHAdded
                    ? 'Test for Proteins — Biuret Step 1: 10% NaOH (Tube 3)'
                    : 'Test for Proteins — Biuret Step 2: 1% CuSO₄ (Tube 3)',
                shortTitle: 'Tube 3: Biuret test for Proteins',
                instruction: !this.biuretNaOHAdded
                    ? 'For the KCSE Biuret test, first add 2.0 cm³ of 10% Sodium Hydroxide (NaOH) to Tube 3 and shake gently to create the required alkaline medium (do not heat).'
                    : 'Now add 3 drops of pale-blue 1% Copper(II) Sulphate (CuSO₄) dropwise into the alkaline extract in Tube 3 and swirl gently. Peptide bonds form a vivid purple / violet complex with Cu²⁺ ions.',
                actions: step4Actions,
            },
            {
                index: 5,
                tag: 'STEP 5 OF 6',
                title: !this.lipidEthanolAdded
                    ? 'Test for Lipids — Add Ethanol & Shake (Tube 4)'
                    : 'Emulsion Formation & Translucent Grease Spot',
                shortTitle: 'Tube 4: Ethanol emulsion & grease spot',
                instruction: !this.lipidEthanolAdded
                    ? 'Lipids are insoluble in water but dissolve in organic solvents. Add 2.0 cm³ of Ethanol (C₂H₅OH) to Tube 4 and shake vigorously to dissolve any fats or oils in Sample X.'
                    : 'Add 2.0 cm³ of cold distilled water to Tube 4 to precipitate lipids as a milky-white emulsion, and verify with a drop of Sample X on white filter paper (permanent translucent grease spot vs. evaporating water control).',
                actions: step5Actions,
            },
            {
                index: 6,
                tag: 'STEP 6 OF 6 — COMPLETE',
                title: 'Nutritional Profile of Sample X Confirmed',
                shortTitle: 'Review KCSE 231/3 Food Tests Table',
                instruction:
                    'KCSE Biology Paper 3 Food Tests complete! Sample X tested positive for all four major food substances: Starch (blue-black), Reducing Sugars (brick-red Cu₂O ppt after boiling), Proteins (Biuret violet-purple), and Lipids (milky-white emulsion + translucent grease spot). Inspect the 3D Results Easel Board or swirl the rack to compare all four tubes.',
                actions: [
                    {
                        id: 'SWIRL_ALL_TUBES',
                        label: busy
                            ? 'Swirling All 4 Tubes...'
                            : 'Swirl & Compare All 4 Tubes ✨',
                        style: 'btn-accent full-width',
                        disabled: busy,
                    },
                    {
                        id: 'RESET_EXP',
                        label: '↺ Repeat Food Tests Practical',
                        style: 'btn-secondary full-width',
                        disabled: busy,
                    },
                ],
            },
        ];

        return steps[this.currentStep - 1] || steps[0];
    }

    getSnapshot() {
        const stepMeta = this.getStepMetadata();
        const obsList = [
            this.observations.starch,
            this.observations.sugars,
            this.observations.proteins,
            this.observations.lipids,
        ];
        const positiveCount = obsList.filter((o) => o.done).length;

        return {
            currentStep: this.currentStep,
            totalSteps: this.totalSteps,
            completed: this.completed,
            isAnimating: this.isAnimating,
            status: this.status,
            statusText: this.statusText,
            stepMeta,
            mortarCrushProgress: this.mortarCrushProgress,
            mortarLiquidLevel: this.mortarLiquidLevel,
            extractPrepared: this.extractPrepared,
            burnerLit: this.burnerLit,
            waterTempC: this.waterTempC,
            bathTimerSec: this.bathTimerSec,
            bathHeatingActive: this.bathHeatingActive,
            benedictsStage: this.benedictsStage,
            benedictsAdded: this.benedictsAdded,
            benedictsHeated: this.benedictsHeated,
            biuretNaOHAdded: this.biuretNaOHAdded,
            biuretCuSO4Added: this.biuretCuSO4Added,
            lipidEthanolAdded: this.lipidEthanolAdded,
            lipidWaterAdded: this.lipidWaterAdded,
            sampleSpotWet: this.sampleSpotWet,
            sampleSpotDry: this.sampleSpotDry,
            waterSpotWet: this.waterSpotWet,
            tubes: JSON.parse(JSON.stringify(this.tubes)),
            observations: JSON.parse(JSON.stringify(this.observations)),
            allSteps: [
                { index: 1, shortTitle: 'Grind Sample X & fill Tubes 1–4' },
                { index: 2, shortTitle: 'Starch Test (Iodine → Blue-Black)' },
                { index: 3, shortTitle: "Reducing Sugars (Benedict's + Boil)" },
                { index: 4, shortTitle: 'Proteins Test (Biuret → Violet)' },
                { index: 5, shortTitle: 'Lipids (Emulsion + Grease Spot)' },
                { index: 6, shortTitle: 'Confirm KCSE Nutritional Profile' },
            ],
            instrument: {
                tabLabel: 'Food Log',
                title: 'KCSE 231/3 — Biochemical Food Tests Log',
                primaryLabel: 'Positive Nutrients Identified',
                primaryValue: `${positiveCount} / 4`,
                primaryUnit: positiveCount === 4 ? 'Confirmed' : 'Tested',
                rows: [
                    {
                        label: 'Water Bath Temp',
                        value: `${this.waterTempC.toFixed(0)} °C${this.bathTimerSec > 0 ? ` (${this.bathTimerSec}s)` : ''}`,
                    },
                    ...obsList.map((o) => ({
                        label: o.food,
                        value: o.done ? `${o.obs} [${o.conclusion}]` : o.obs,
                    })),
                ],
            },
            cameraPresets: [
                { id: 'bench', label: 'Full Biology Bench' },
                { id: 'mortar', label: 'Mortar & Food Sample X' },
                { id: 'rack', label: '4 Test Tubes (Side-by-Side)' },
                { id: 'waterBath', label: 'Boiling Water Bath (100 °C)' },
                { id: 'lipidCard', label: 'Tube 4 & Grease Spot Card' },
                { id: 'board', label: 'KCSE Results Easel Board' },
            ],
        };
    }
}

export default ExperimentState;