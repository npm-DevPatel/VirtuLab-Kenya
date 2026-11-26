import * as THREE from 'three';

function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
}

function lerp(a, b, t) {
    return a + (b - a) * t;
}

function lerpColorHex(hexA, hexB, t) {
    const cA = new THREE.Color(hexA);
    const cB = new THREE.Color(hexB);
    cA.lerp(cB, Math.max(0, Math.min(1, t)));
    return cA.getHex();
}

export class ExperimentFx {
    constructor(labScene) {
        this.labScene = labScene;
        this.activeTask = null;
        this.lastTime = performance.now();
        this.elapsedClock = 0;

        // Dynamic FX Particle Pools (Droplets, Water Stream, Boiling Bubbles & Steam)
        this.droplets = [];
        this.bathBubbles = [];
        this.steamPuffs = [];
        this.bubbleAccum = 0;
        this.steamAccum = 0;

        this.dropletGeo = new THREE.SphereGeometry(0.0052, 10, 10);
        this.bubbleGeo = new THREE.SphereGeometry(0.0038, 8, 8);
        this.steamGeo = new THREE.SphereGeometry(0.016, 10, 10);

        // Reusable Water Squeeze Stream Beam
        this.streamMesh = new THREE.Mesh(
            new THREE.CylinderGeometry(0.0028, 0.0022, 1.0, 10),
            new THREE.MeshBasicMaterial({
                color: 0xbae6fd,
                transparent: true,
                opacity: 0.78,
            })
        );
        this.streamMesh.visible = false;
        this.labScene.scene.add(this.streamMesh);
    }

    reset() {
        this.activeTask = null;
        this.streamMesh.visible = false;

        // Dispose active falling droplets
        this.droplets.forEach((d) => {
            this.labScene.scene.remove(d.mesh);
            d.mesh.material.dispose();
        });
        this.droplets = [];

        // Dispose water bath bubbles & steam
        this.bathBubbles.forEach((b) => {
            this.labScene.scene.remove(b.mesh);
            b.mesh.material.dispose();
        });
        this.bathBubbles = [];

        this.steamPuffs.forEach((s) => {
            this.labScene.scene.remove(s.mesh);
            s.mesh.material.dispose();
        });
        this.steamPuffs = [];

        // Restore all animated apparatus cleanly to home transforms
        const s = this.labScene;
        if (s.pestleGroup) {
            s.pestleGroup.position.copy(s.pestleHomePos);
            s.pestleGroup.rotation.set(0.18, 0, -0.44);
        }
        if (s.washBottleGroup) {
            s.washBottleGroup.position.copy(s.washBottleHomePos);
            s.washBottleGroup.rotation.set(0, 0, 0);
        }
        if (s.transferPipetteGroup) {
            s.transferPipetteGroup.position.copy(s.transferPipetteHomePos);
            s.transferPipetteGroup.rotation.set(0, 0.25, Math.PI / 2);
            if (s.tpLiquid) s.tpLiquid.visible = false;
        }
        if (s.tongsGroup) {
            s.tongsGroup.position.copy(s.tongsHomePos);
            s.tongsGroup.rotation.set(0, 0.35, 0);
        }
        if (s.tubesMap) {
            Object.values(s.tubesMap).forEach((tObj) => {
                tObj.group.position.copy(tObj.homePos);
                tObj.group.rotation.set(0, 0, 0);
            });
        }
        if (s.reagentsMap) {
            Object.values(s.reagentsMap).forEach((r) => {
                r.dropperGroup.position.copy(r.dropperHomePos);
                r.dropperGroup.rotation.set(0, 0, 0);
                r.bulb.scale.set(1, 1, 1);
            });
        }
    }

    cancelAll() {
        this.reset();
    }

    spawnDroplet(startPos, colorHex, floorY) {
        const mat = new THREE.MeshStandardMaterial({
            color: colorHex,
            roughness: 0.12,
            transparent: true,
            opacity: 0.92,
        });
        const mesh = new THREE.Mesh(this.dropletGeo, mat);
        mesh.position.copy(startPos);
        this.labScene.scene.add(mesh);

        this.droplets.push({
            mesh,
            vy: -0.14,
            floorY,
        });
    }

    _getWashBottleTipWorld() {
        const wb = this.labScene.washBottleGroup;
        return new THREE.Vector3(0.072, 0.168, 0)
            .applyEuler(wb.rotation)
            .add(wb.position);
    }

    _positionStreamBetween(pStart, pEnd) {
        const dir = new THREE.Vector3().subVectors(pEnd, pStart);
        const len = dir.length();
        if (len < 0.005) {
            this.streamMesh.visible = false;
            return;
        }
        this.streamMesh.visible = true;
        this.streamMesh.scale.set(1, len, 1);
        this.streamMesh.position.copy(pStart).addScaledVector(dir, 0.5);
        this.streamMesh.quaternion.setFromUnitVectors(
            new THREE.Vector3(0, 1, 0),
            dir.normalize()
        );
    }

    // =========================================================================
    // STEP 1: GRIND SAMPLE X -> SQUIRT DISTILLED WATER -> FILL TUBES 1–4 (~6.6 s)
    // =========================================================================
    playPrepareExtract(state, onPhase, onDone) {
        const s = this.labScene;
        let lastStage = '';
        const filled = { 1: false, 2: false, 3: false, 4: false };
        let dropFiredCount = 0;

        this.activeTask = {
            elapsed: 0,
            duration: 6.6,
            update: (dt) => {
                const task = this.activeTask;
                task.elapsed += dt;
                const t = Math.min(1, task.elapsed / task.duration);

                // Phase 1 (0.00 -> 0.30): Grind Sample X with ceramic pestle in circular orbits
                if (t < 0.3) {
                    const p = t / 0.3;
                    const angle = p * Math.PI * 6;
                    const radius = 0.016 * Math.sin(p * Math.PI);
                    s.pestleGroup.position.set(
                        s.mortarPos.x + Math.cos(angle) * radius,
                        s.BENCH_Y + 0.025 + Math.abs(Math.sin(angle)) * 0.005,
                        s.mortarPos.z + Math.sin(angle) * radius
                    );
                    s.pestleGroup.rotation.set(
                        0.18 + Math.sin(angle) * 0.14,
                        0,
                        -0.36 + Math.cos(angle) * 0.18
                    );
                    state.mortarCrushProgress = easeOutCubic(p);

                    if (lastStage !== 'grind') {
                        lastStage = 'grind';
                        onPhase?.('Crushing Sample X in Mortar...', 'mortar');
                    }
                }
                // Phase 2 (0.30 -> 0.52): Squeeze distilled water from wash bottle into mortar
                else if (t < 0.52) {
                    const p = (t - 0.3) / 0.22;
                    s.pestleGroup.position.lerp(s.pestleHomePos, 0.2);

                    const hoverPos = new THREE.Vector3(s.mortarPos.x - 0.16, s.BENCH_Y + 0.15, s.mortarPos.z);

                    if (p < 0.28) {
                        const u = easeInOutCubic(p / 0.28);
                        s.washBottleGroup.position.lerpVectors(s.washBottleHomePos, hoverPos, u);
                        s.washBottleGroup.rotation.z = lerp(0, -0.45, u);
                        this.streamMesh.visible = false;
                    } else if (p < 0.74) {
                        const u = (p - 0.28) / 0.46;
                        s.washBottleGroup.position.copy(hoverPos);
                        s.washBottleGroup.rotation.z = -0.45;
                        const nozzleTip = this._getWashBottleTipWorld();
                        const mortarTarget = new THREE.Vector3(s.mortarPos.x, s.BENCH_Y + 0.032, s.mortarPos.z);
                        this._positionStreamBetween(nozzleTip, mortarTarget);
                        state.mortarLiquidLevel = easeOutCubic(u);
                    } else {
                        const u = easeInOutCubic((p - 0.74) / 0.26);
                        this.streamMesh.visible = false;
                        s.washBottleGroup.position.lerpVectors(hoverPos, s.washBottleHomePos, u);
                        s.washBottleGroup.rotation.z = lerp(-0.45, 0, u);
                    }

                    if (lastStage !== 'water') {
                        lastStage = 'water';
                        onPhase?.('Adding Distilled Water to Mortar...', null);
                    }
                }
                // Phase 3 (0.52 -> 1.00): Pipette 2.0 cm³ of creamy Food Extract X into Tubes 1, 2, 3, 4
                else {
                    this.streamMesh.visible = false;
                    s.washBottleGroup.position.copy(s.washBottleHomePos);
                    s.washBottleGroup.rotation.set(0, 0, 0);

                    if (lastStage !== 'divide') {
                        lastStage = 'divide';
                        onPhase?.('Pipetting 2.0 cm³ Extract into Tubes 1–4...', 'rack');
                    }

                    const p = (t - 0.52) / 0.48;
                    const mortarDrawPos = new THREE.Vector3(s.mortarPos.x, s.BENCH_Y + 0.135, s.mortarPos.z);

                    if (p < 0.14) {
                        const u = easeInOutCubic(p / 0.14);
                        s.transferPipetteGroup.position.lerpVectors(s.transferPipetteHomePos, mortarDrawPos, u);
                        s.transferPipetteGroup.rotation.set(0, lerp(0.25, 0, u), lerp(Math.PI / 2, 0, u));
                        s.tpLiquid.visible = u > 0.65;
                    } else if (p < 0.88) {
                        const seqP = (p - 0.14) / 0.74;
                        const slotFloat = seqP * 4;
                        const slotIdx = Math.min(3, Math.floor(slotFloat));
                        const tubeId = slotIdx + 1;
                        const localP = slotFloat - slotIdx;

                        const prevPos =
                            tubeId === 1
                                ? mortarDrawPos
                                : new THREE.Vector3(
                                    s.tubesMap[tubeId - 1].homePos.x,
                                    s.BENCH_Y + 0.305,
                                    s.tubesMap[tubeId - 1].homePos.z
                                );
                        const targetPos = new THREE.Vector3(
                            s.tubesMap[tubeId].homePos.x,
                            s.BENCH_Y + 0.305,
                            s.tubesMap[tubeId].homePos.z
                        );

                        s.transferPipetteGroup.rotation.set(0, 0, 0);
                        s.tpLiquid.visible = true;

                        if (localP < 0.35) {
                            const u = easeInOutCubic(localP / 0.35);
                            s.transferPipetteGroup.position.lerpVectors(prevPos, targetPos, u);
                            s.transferPipetteGroup.position.y += Math.sin(u * Math.PI) * 0.035;
                        } else {
                            const u = (localP - 0.35) / 0.65;
                            s.transferPipetteGroup.position.copy(targetPos);
                            state.tubes[tubeId].volume = lerp(0, 2.0, easeOutCubic(u));

                            if (dropFiredCount < tubeId * 2 && u > 0.15) {
                                dropFiredCount = tubeId * 2;
                                this.spawnDroplet(
                                    new THREE.Vector3(targetPos.x, targetPos.y - 0.06, targetPos.z),
                                    0xf4ebd0,
                                    s.BENCH_Y + 0.055
                                );
                            }
                            if (!filled[tubeId] && u > 0.85) {
                                filled[tubeId] = true;
                                state.tubes[tubeId].volume = 2.0;
                                onPhase?.(`Filled Tube ${tubeId} (2.0 cm³ Extract X)`, null);
                            }
                        }
                    } else {
                        const u = easeInOutCubic((p - 0.88) / 0.12);
                        const lastTubePos = new THREE.Vector3(
                            s.tubesMap[4].homePos.x,
                            s.BENCH_Y + 0.305,
                            s.tubesMap[4].homePos.z
                        );
                        s.transferPipetteGroup.position.lerpVectors(lastTubePos, s.transferPipetteHomePos, u);
                        s.transferPipetteGroup.rotation.set(0, lerp(0, 0.25, u), lerp(0, Math.PI / 2, u));
                        s.tpLiquid.visible = false;
                    }
                }

                s.syncWithState(state.getSnapshot());

                if (t >= 1) {
                    s.pestleGroup.position.copy(s.pestleHomePos);
                    s.pestleGroup.rotation.set(0.18, 0, -0.44);
                    s.transferPipetteGroup.position.copy(s.transferPipetteHomePos);
                    s.transferPipetteGroup.rotation.set(0, 0.25, Math.PI / 2);
                    s.tpLiquid.visible = false;
                    [1, 2, 3, 4].forEach((id) => {
                        state.tubes[id].volume = 2.0;
                    });
                    this.activeTask = null;
                    onDone?.();
                }
            },
        };
    }

    // =========================================================================
    // GENERIC CHOREOGRAPHED DROPPER + TUBE SWIRL HELPER (Used by Steps 2–5)
    // =========================================================================
    _playDropperAndSwirl({
        state,
        reagentKey,
        tubeId,
        duration,
        targetVol,
        dropCount,
        colorStages, // { midHex, finalHex, finalOpacity, finalPrecipitate }
        swirlAmp = 0.014,
        swirlCycles = 5,
        swirlPhaseLabel = 'Swirling Test Tube...',
        onPhase,
        onDone,
    }) {
        const s = this.labScene;
        const reagent = s.reagentsMap[reagentKey];
        const tObj = s.tubesMap[tubeId];
        const startVol = state.tubes[tubeId].volume;
        const startHex = state.tubes[tubeId].color;
        const startOp = state.tubes[tubeId].opacity;
        const startPpt = state.tubes[tubeId].precipitate ?? 0;

        const liftPos = reagent.dropperHomePos.clone().add(new THREE.Vector3(0, 0.14, 0));
        const overTubePos = new THREE.Vector3(tObj.homePos.x, s.BENCH_Y + 0.315, tObj.homePos.z);

        let dropsSpawned = 0;
        let swirlAnnounced = false;

        this.activeTask = {
            elapsed: 0,
            duration,
            update: (dt) => {
                const task = this.activeTask;
                task.elapsed += dt;
                const t = Math.min(1, task.elapsed / task.duration);

                // Phase A (0.00 -> 0.24): Lift dropper out of bottle and travel over tube
                if (t < 0.24) {
                    const u = easeInOutCubic(t / 0.24);
                    if (u < 0.38) {
                        reagent.dropperGroup.position.lerpVectors(reagent.dropperHomePos, liftPos, u / 0.38);
                    } else {
                        const v = (u - 0.38) / 0.62;
                        reagent.dropperGroup.position.lerpVectors(liftPos, overTubePos, v);
                        reagent.dropperGroup.position.y += Math.sin(v * Math.PI) * 0.045;
                    }
                }
                // Phase B (0.24 -> 0.54): Squeeze bulb and dispense reagent drops
                else if (t < 0.54) {
                    const u = (t - 0.24) / 0.3;
                    reagent.dropperGroup.position.copy(overTubePos);
                    const squeeze = Math.abs(Math.sin(u * Math.PI * dropCount));
                    reagent.bulb.scale.set(1 - squeeze * 0.26, 1 + squeeze * 0.08, 1 - squeeze * 0.26);

                    const expectedDrops = Math.floor(u * dropCount) + 1;
                    if (dropsSpawned < Math.min(dropCount, expectedDrops)) {
                        dropsSpawned += 1;
                        this.spawnDroplet(
                            new THREE.Vector3(overTubePos.x, overTubePos.y - 0.1, overTubePos.z),
                            reagent.liquidHex,
                            s.BENCH_Y + 0.075
                        );
                    }

                    state.tubes[tubeId].volume = lerp(startVol, targetVol, easeOutCubic(u));

                    // Initial surface colour blend as drops hit the food extract
                    if (colorStages?.midHex !== undefined) {
                        state.tubes[tubeId].color = lerpColorHex(startHex, colorStages.midHex, u * 0.85);
                    }
                }
                // Phase C (0.54 -> 0.72): Return dropper cleanly to reagent bottle
                else if (t < 0.72) {
                    const u = easeInOutCubic((t - 0.54) / 0.18);
                    reagent.bulb.scale.set(1, 1, 1);
                    if (u < 0.65) {
                        const v = u / 0.65;
                        reagent.dropperGroup.position.lerpVectors(overTubePos, liftPos, v);
                        reagent.dropperGroup.position.y += Math.sin(v * Math.PI) * 0.04;
                    } else {
                        const v = (u - 0.65) / 0.35;
                        reagent.dropperGroup.position.lerpVectors(liftPos, reagent.dropperHomePos, v);
                    }
                }
                // Phase D (0.72 -> 1.00): Lift test tube slightly and perform realistic orbital swirl/shake
                else {
                    reagent.dropperGroup.position.copy(reagent.dropperHomePos);
                    reagent.bulb.scale.set(1, 1, 1);
                    const u = (t - 0.72) / 0.28;

                    if (!swirlAnnounced) {
                        swirlAnnounced = true;
                        onPhase?.(swirlPhaseLabel);
                    }

                    const env = Math.sin(u * Math.PI); // Smooth lift & return envelope
                    const ang = u * Math.PI * 2 * swirlCycles;
                    tObj.group.position.set(
                        tObj.homePos.x + Math.cos(ang) * swirlAmp * env,
                        tObj.homePos.y + env * 0.052,
                        tObj.homePos.z + Math.sin(ang) * (swirlAmp * 0.65) * env
                    );
                    tObj.group.rotation.set(
                        Math.sin(ang) * 0.11 * env,
                        0,
                        -Math.cos(ang) * 0.14 * env
                    );

                    // Full biochemical colour reaction completes during swirling
                    const blendStartHex = colorStages?.midHex ?? startHex;
                    if (colorStages?.finalHex !== undefined) {
                        state.tubes[tubeId].color = lerpColorHex(
                            blendStartHex,
                            colorStages.finalHex,
                            easeOutCubic(u)
                        );
                    }
                    if (colorStages?.finalOpacity !== undefined) {
                        state.tubes[tubeId].opacity = lerp(startOp, colorStages.finalOpacity, easeOutCubic(u));
                    }
                    if (colorStages?.finalPrecipitate !== undefined) {
                        state.tubes[tubeId].precipitate = lerp(
                            startPpt,
                            colorStages.finalPrecipitate,
                            easeOutCubic(u)
                        );
                    }
                }

                s.syncWithState(state.getSnapshot());

                if (t >= 1) {
                    reagent.dropperGroup.position.copy(reagent.dropperHomePos);
                    reagent.bulb.scale.set(1, 1, 1);
                    tObj.group.position.copy(tObj.homePos);
                    tObj.group.rotation.set(0, 0, 0);
                    state.tubes[tubeId].volume = targetVol;
                    this.activeTask = null;
                    onDone?.();
                }
            },
        };
    }

    // =========================================================================
    // STEP 2: STARCH TEST — IODINE SOLUTION ON TUBE 1 (Blue-Black Complex)
    // =========================================================================
    playIodineTest(state, onPhase, onDone) {
        this._playDropperAndSwirl({
            state,
            reagentKey: 'iodine',
            tubeId: 1,
            duration: 4.4,
            targetVol: 2.35,
            dropCount: 3,
            colorStages: {
                midHex: 0x451a03, // Dark brown iodine streak on impact
                finalHex: 0x161442, // Deep blue-black starch-iodine complex
                finalOpacity: 0.96,
                finalPrecipitate: 0.25,
            },
            swirlAmp: 0.014,
            swirlCycles: 5,
            swirlPhaseLabel: 'Swirling Tube 1 — Turning Blue-Black!',
            onPhase,
            onDone,
        });
    }

    // =========================================================================
    // STEP 3A: REDUCING SUGARS PART 1 — ADD BENEDICT'S SOLUTION TO TUBE 2
    // =========================================================================
    playAddBenedicts(state, onPhase, onDone) {
        this._playDropperAndSwirl({
            state,
            reagentKey: 'benedicts',
            tubeId: 2,
            duration: 4.3,
            targetVol: 4.0,
            dropCount: 5,
            colorStages: {
                midHex: 0x38bdf8,
                finalHex: 0x0284c7, // Vibrant sky-blue Benedict's mixture
                finalOpacity: 0.86,
            },
            swirlAmp: 0.013,
            swirlCycles: 4,
            swirlPhaseLabel: "Mixing Benedict's Solution (Sky-Blue)...",
            onPhase,
            onDone,
        });
    }

    // =========================================================================
    // STEP 3B: BOIL TUBE 2 IN 100 °C WATER BATH — 5-STAGE KCSE COLOUR CASCADE
    // =========================================================================
    playHeatBenedicts(state, onPhase, onDone) {
        const s = this.labScene;
        const t2 = s.tubesMap[2];

        const gripHeight = 0.165;
        const tongsAtRack = new THREE.Vector3(
            t2.homePos.x - 0.016,
            t2.homePos.y + gripHeight,
            t2.homePos.z
        );
        const tubeLiftRack = new THREE.Vector3(t2.homePos.x, 0.92, t2.homePos.z);
        const tubeOverBath = new THREE.Vector3(s.bathPos.x + 0.014, 0.94, s.bathPos.z + 0.008);
        const tubeInBath = new THREE.Vector3(s.bathPos.x + 0.014, s.bathPos.y + 0.022, s.bathPos.z + 0.008);

        const alignTongsToTube = (tubePos, leanZ = 0) => {
            const neckOffset = new THREE.Vector3(0, gripHeight, 0).applyAxisAngle(
                new THREE.Vector3(0, 0, 1),
                leanZ
            );
            s.tongsGroup.position.set(
                tubePos.x + neckOffset.x - 0.016,
                tubePos.y + neckOffset.y,
                tubePos.z
            );
            s.tongsGroup.rotation.set(0, 0, leanZ * 0.5);
        };

        let lastStageKey = '';

        this.activeTask = {
            elapsed: 0,
            duration: 9.6,
            update: (dt) => {
                const task = this.activeTask;
                task.elapsed += dt;
                const t = Math.min(1, task.elapsed / task.duration);

                // Phase 1 (0.00 -> 0.14): Light Bunsen burner & move wooden tongs to grip Tube 2
                if (t < 0.14) {
                    const u = easeInOutCubic(t / 0.14);
                    state.burnerLit = true;
                    state.bathHeatingActive = true;
                    state.waterTempC = lerp(25, 92, u);

                    s.tongsGroup.position.lerpVectors(s.tongsHomePos, tongsAtRack, u);
                    s.tongsGroup.position.y += Math.sin(u * Math.PI) * 0.06;
                    s.tongsGroup.rotation.set(0, lerp(0.35, 0, u), 0);

                    if (lastStageKey !== 'ignite') {
                        lastStageKey = 'ignite';
                        onPhase?.('Lighting Burner & Heating Water Bath...');
                    }
                }
                // Phase 2 (0.14 -> 0.28): Lift Tube 2 from rack and immerse into 100 °C boiling water bath
                else if (t < 0.28) {
                    const p = (t - 0.14) / 0.14;
                    state.waterTempC = lerp(92, 100, p);

                    if (p < 0.35) {
                        const u = easeInOutCubic(p / 0.35);
                        t2.group.position.lerpVectors(t2.homePos, tubeLiftRack, u);
                        t2.group.rotation.set(0, 0, 0);
                        alignTongsToTube(t2.group.position, 0);
                    } else if (p < 0.72) {
                        const u = easeInOutCubic((p - 0.35) / 0.37);
                        t2.group.position.lerpVectors(tubeLiftRack, tubeOverBath, u);
                        t2.group.position.y += Math.sin(u * Math.PI) * 0.04;
                        t2.group.rotation.set(0, 0, lerp(0, -0.14, u));
                        alignTongsToTube(t2.group.position, t2.group.rotation.z);
                    } else {
                        const u = easeInOutCubic((p - 0.72) / 0.28);
                        t2.group.position.lerpVectors(tubeOverBath, tubeInBath, u);
                        t2.group.rotation.set(0, 0, -0.14);
                        alignTongsToTube(t2.group.position, -0.14);
                    }

                    if (lastStageKey !== 'immerse') {
                        lastStageKey = 'immerse';
                        onPhase?.('Immersing Tube 2 in 100 °C Water Bath...');
                    }
                }
                // Phase 3 (0.28 -> 0.80): 3-Minute Boiling Water Bath (Blue -> Green -> Yellow -> Orange -> Brick-Red)
                else if (t < 0.8) {
                    const u = (t - 0.28) / 0.52;
                    state.waterTempC = 100.0;
                    state.bathTimerSec = Math.round(u * 180);

                    // Gentle simmering vibration of Tube 2 held in boiling bath
                    const simmer = Math.sin(u * Math.PI * 26) * 0.0018;
                    t2.group.position.set(tubeInBath.x + simmer, tubeInBath.y, tubeInBath.z);
                    t2.group.rotation.set(0, 0, -0.14 + simmer * 4);
                    alignTongsToTube(t2.group.position, t2.group.rotation.z);

                    if (u < 0.22) {
                        const k = u / 0.22;
                        state.benedictsStage = 2;
                        state.tubes[2].color = lerpColorHex(0x0284c7, 0x16a34a, k);
                        state.tubes[2].opacity = lerp(0.86, 0.88, k);
                        state.observations.sugars = {
                            ...state.observations.sugars,
                            obs: 'Boiling: Sky-blue → Green suspension...',
                            swatchHex: '#16a34a',
                        };
                        if (lastStageKey !== 'green') {
                            lastStageKey = 'green';
                            onPhase?.('100 °C Boil: Blue → Green...');
                        }
                    } else if (u < 0.46) {
                        const k = (u - 0.22) / 0.24;
                        state.benedictsStage = 3;
                        state.tubes[2].color = lerpColorHex(0x16a34a, 0xeab308, k);
                        state.tubes[2].opacity = lerp(0.88, 0.91, k);
                        state.tubes[2].precipitate = lerp(0.0, 0.2, k);
                        state.observations.sugars = {
                            ...state.observations.sugars,
                            obs: 'Boiling: Blue → Green → Yellow...',
                            swatchHex: '#eab308',
                        };
                        if (lastStageKey !== 'yellow') {
                            lastStageKey = 'yellow';
                            onPhase?.('100 °C Boil: Green → Yellow...');
                        }
                    } else if (u < 0.72) {
                        const k = (u - 0.46) / 0.26;
                        state.benedictsStage = 4;
                        state.tubes[2].color = lerpColorHex(0xeab308, 0xea580c, k);
                        state.tubes[2].opacity = lerp(0.91, 0.93, k);
                        state.tubes[2].precipitate = lerp(0.2, 0.58, k);
                        state.observations.sugars = {
                            ...state.observations.sugars,
                            obs: 'Boiling: Blue → Green → Yellow → Orange...',
                            swatchHex: '#ea580c',
                        };
                        if (lastStageKey !== 'orange') {
                            lastStageKey = 'orange';
                            onPhase?.('100 °C Boil: Yellow → Orange...');
                        }
                    } else {
                        const k = (u - 0.72) / 0.28;
                        state.benedictsStage = 5;
                        state.tubes[2].color = lerpColorHex(0xea580c, 0xb93118, k);
                        state.tubes[2].opacity = lerp(0.93, 0.95, k);
                        state.tubes[2].precipitate = lerp(0.58, 1.0, k);
                        state.observations.sugars = {
                            ...state.observations.sugars,
                            obs: 'Brick-red Cu₂O precipitate formed!',
                            swatchHex: '#b93118',
                        };
                        if (lastStageKey !== 'brickRed') {
                            lastStageKey = 'brickRed';
                            onPhase?.('Brick-Red Cu₂O Precipitate Formed!');
                        }
                    }
                }
                // Phase 4 (0.80 -> 0.93): Extinguish burner, lift Tube 2 back to Slot 2 in rack
                else if (t < 0.93) {
                    const p = (t - 0.8) / 0.13;
                    state.burnerLit = false;
                    state.bathHeatingActive = false;
                    state.waterTempC = lerp(100, 94, p);

                    if (p < 0.3) {
                        const u = easeInOutCubic(p / 0.3);
                        t2.group.position.lerpVectors(tubeInBath, tubeOverBath, u);
                        t2.group.rotation.set(0, 0, -0.14);
                        alignTongsToTube(t2.group.position, -0.14);
                    } else if (p < 0.7) {
                        const u = easeInOutCubic((p - 0.3) / 0.4);
                        t2.group.position.lerpVectors(tubeOverBath, tubeLiftRack, u);
                        t2.group.position.y += Math.sin(u * Math.PI) * 0.04;
                        t2.group.rotation.set(0, 0, lerp(-0.14, 0, u));
                        alignTongsToTube(t2.group.position, t2.group.rotation.z);
                    } else {
                        const u = easeInOutCubic((p - 0.7) / 0.3);
                        t2.group.position.lerpVectors(tubeLiftRack, t2.homePos, u);
                        t2.group.rotation.set(0, 0, 0);
                        alignTongsToTube(t2.group.position, 0);
                    }

                    if (lastStageKey !== 'returnTube') {
                        lastStageKey = 'returnTube';
                        onPhase?.('Returning Hot Tube 2 to Rack...');
                    }
                }
                // Phase 5 (0.93 -> 1.00): Release Tube 2 & return tongs cleanly to bench
                else {
                    const u = easeInOutCubic((t - 0.93) / 0.07);
                    t2.group.position.copy(t2.homePos);
                    t2.group.rotation.set(0, 0, 0);
                    s.tongsGroup.position.lerpVectors(tongsAtRack, s.tongsHomePos, u);
                    s.tongsGroup.position.y += Math.sin(u * Math.PI) * 0.045;
                    s.tongsGroup.rotation.set(0, lerp(0, 0.35, u), 0);
                }

                s.syncWithState(state.getSnapshot());

                if (t >= 1) {
                    state.burnerLit = false;
                    state.bathHeatingActive = false;
                    state.bathTimerSec = 180;
                    t2.group.position.copy(t2.homePos);
                    t2.group.rotation.set(0, 0, 0);
                    s.tongsGroup.position.copy(s.tongsHomePos);
                    s.tongsGroup.rotation.set(0, 0.35, 0);
                    this.activeTask = null;
                    onDone?.();
                }
            },
        };
    }

    // =========================================================================
    // STEP 4A: BIURET TEST PART 1 — ADD 10% NaOH(aq) TO TUBE 3
    // =========================================================================
    playBiuretNaOH(state, onPhase, onDone) {
        this._playDropperAndSwirl({
            state,
            reagentKey: 'naoh',
            tubeId: 3,
            duration: 4.0,
            targetVol: 3.6,
            dropCount: 4,
            colorStages: {
                midHex: 0xf4f1e6,
                finalHex: 0xf1f5f9, // Slightly clearer alkaline protein extract
                finalOpacity: 0.68,
            },
            swirlAmp: 0.013,
            swirlCycles: 4,
            swirlPhaseLabel: 'Mixing Alkaline Medium (10% NaOH)...',
            onPhase,
            onDone,
        });
    }

    // =========================================================================
    // STEP 4B: BIURET TEST PART 2 — ADD 1% CuSO4(aq) DROPWISE (Purple/Violet)
    // =========================================================================
    playBiuretCuSO4(state, onPhase, onDone) {
        this._playDropperAndSwirl({
            state,
            reagentKey: 'cuso4',
            tubeId: 3,
            duration: 4.5,
            targetVol: 4.1,
            dropCount: 3,
            colorStages: {
                midHex: 0x818cf8, // Brief blue-lilac tint before full chelation
                finalHex: 0x7c3aed, // Distinct Biuret vivid violet-purple
                finalOpacity: 0.88,
            },
            swirlAmp: 0.015,
            swirlCycles: 5,
            swirlPhaseLabel: 'Swirling Tube 3 — Purple Biuret Complex!',
            onPhase,
            onDone,
        });
    }

    // =========================================================================
    // STEP 5A: LIPIDS PART 1 — ADD ETHANOL & SHAKE VIGOROUSLY (Tube 4)
    // =========================================================================
    playEthanolLipids(state, onPhase, onDone) {
        this._playDropperAndSwirl({
            state,
            reagentKey: 'ethanol',
            tubeId: 4,
            duration: 4.3,
            targetVol: 3.8,
            dropCount: 5,
            colorStages: {
                midHex: 0xf5f2e6,
                finalHex: 0xf1f5f9, // Lipids dissolve into ethanolic phase
                finalOpacity: 0.62,
            },
            swirlAmp: 0.02,
            swirlCycles: 7,
            swirlPhaseLabel: 'Shaking Tube 4 Vigorously in Ethanol...',
            onPhase,
            onDone,
        });
    }

    // =========================================================================
    // STEP 5B: LIPIDS PART 2 — COLD WATER EMULSION + FILTER PAPER GREASE SPOT
    // =========================================================================
    playWaterEmulsionAndGreaseSpot(state, onPhase, onDone) {
        const s = this.labScene;
        const t4 = s.tubesMap[4];
        const startVol = state.tubes[4].volume;
        const startHex = state.tubes[4].color;
        const startOp = state.tubes[4].opacity;

        const wbOverTube4 = new THREE.Vector3(t4.homePos.x - 0.145, s.BENCH_Y + 0.19, t4.homePos.z);
        const mortarDipPos = new THREE.Vector3(s.mortarPos.x, s.BENCH_Y + 0.135, s.mortarPos.z);
        const sampleSpotOver = new THREE.Vector3(s.tilePos.x - 0.042, s.BENCH_Y + 0.145, s.tilePos.z);
        const wbOverCtrlSpot = new THREE.Vector3(s.tilePos.x - 0.095, s.BENCH_Y + 0.07, s.tilePos.z);

        let lastStage = '';
        let sampleDropFired = false;
        let ctrlDropFired = false;

        this.activeTask = {
            elapsed: 0,
            duration: 7.2,
            update: (dt) => {
                const task = this.activeTask;
                task.elapsed += dt;
                const t = Math.min(1, task.elapsed / task.duration);

                // Phase 1 (0.00 -> 0.28): Squirt cold distilled water into Tube 4
                if (t < 0.28) {
                    const p = t / 0.28;
                    if (lastStage !== 'coldWater') {
                        lastStage = 'coldWater';
                        onPhase?.('Adding Cold Distilled Water to Tube 4...');
                    }

                    if (p < 0.28) {
                        const u = easeInOutCubic(p / 0.28);
                        s.washBottleGroup.position.lerpVectors(s.washBottleHomePos, wbOverTube4, u);
                        s.washBottleGroup.position.y += Math.sin(u * Math.PI) * 0.08;
                        s.washBottleGroup.rotation.z = lerp(0, -0.45, u);
                        this.streamMesh.visible = false;
                    } else if (p < 0.78) {
                        const u = (p - 0.28) / 0.5;
                        s.washBottleGroup.position.copy(wbOverTube4);
                        s.washBottleGroup.rotation.z = -0.45;
                        const tip = this._getWashBottleTipWorld();
                        const target = new THREE.Vector3(t4.homePos.x, s.BENCH_Y + 0.12, t4.homePos.z);
                        this._positionStreamBetween(tip, target);

                        state.tubes[4].volume = lerp(startVol, 5.0, easeOutCubic(u));
                        state.tubes[4].color = lerpColorHex(startHex, 0xf8fafc, u * 0.7);
                        state.tubes[4].opacity = lerp(startOp, 0.85, u);
                        state.tubes[4].emulsionCloudiness = lerp(0, 0.55, u);
                    } else {
                        const u = easeInOutCubic((p - 0.78) / 0.22);
                        this.streamMesh.visible = false;
                        s.washBottleGroup.position.lerpVectors(wbOverTube4, s.washBottleHomePos, u);
                        s.washBottleGroup.rotation.z = lerp(-0.45, 0, u);
                    }
                }
                // Phase 2 (0.28 -> 0.44): Shake Tube 4 -> Dense Milky-White Lipid Emulsion
                else if (t < 0.44) {
                    this.streamMesh.visible = false;
                    s.washBottleGroup.position.copy(s.washBottleHomePos);
                    s.washBottleGroup.rotation.set(0, 0, 0);

                    if (lastStage !== 'emulsion') {
                        lastStage = 'emulsion';
                        onPhase?.('Milky-White Lipid Emulsion Forming!');
                    }

                    const u = (t - 0.28) / 0.16;
                    const env = Math.sin(u * Math.PI);
                    const ang = u * Math.PI * 2 * 6;
                    t4.group.position.set(
                        t4.homePos.x + Math.cos(ang) * 0.017 * env,
                        t4.homePos.y + env * 0.048,
                        t4.homePos.z + Math.sin(ang) * 0.011 * env
                    );
                    t4.group.rotation.set(Math.sin(ang) * 0.11 * env, 0, -Math.cos(ang) * 0.14 * env);

                    state.tubes[4].color = lerpColorHex(0xf8fafc, 0xfefefe, u);
                    state.tubes[4].opacity = lerp(0.85, 0.96, u);
                    state.tubes[4].emulsionCloudiness = lerp(0.55, 1.0, easeOutCubic(u));
                }
                // Phase 3 (0.44 -> 0.74): Apply Sample X & Water Control drops on Filter Paper Card
                else if (t < 0.74) {
                    t4.group.position.copy(t4.homePos);
                    t4.group.rotation.set(0, 0, 0);

                    if (lastStage !== 'greaseDrop') {
                        lastStage = 'greaseDrop';
                        onPhase?.('Spotting Sample X & Water on Filter Paper...');
                    }

                    const p = (t - 0.44) / 0.3;

                    // Pipette dips in mortar -> spots Sample X on left circle -> returns
                    if (p < 0.22) {
                        const u = easeInOutCubic(p / 0.22);
                        s.transferPipetteGroup.position.lerpVectors(s.transferPipetteHomePos, mortarDipPos, u);
                        s.transferPipetteGroup.rotation.set(0, lerp(0.25, 0, u), lerp(Math.PI / 2, 0, u));
                        s.tpLiquid.visible = u > 0.65;
                    } else if (p < 0.54) {
                        const u = easeInOutCubic((p - 0.22) / 0.32);
                        s.transferPipetteGroup.position.lerpVectors(mortarDipPos, sampleSpotOver, u);
                        s.transferPipetteGroup.position.y += Math.sin(u * Math.PI) * 0.05;
                        s.transferPipetteGroup.rotation.set(0, 0, 0);
                        s.tpLiquid.visible = true;
                    } else if (p < 0.74) {
                        const u = (p - 0.54) / 0.2;
                        s.transferPipetteGroup.position.copy(sampleSpotOver);
                        if (!sampleDropFired && u > 0.12) {
                            sampleDropFired = true;
                            this.spawnDroplet(
                                new THREE.Vector3(sampleSpotOver.x, sampleSpotOver.y - 0.06, sampleSpotOver.z),
                                0xe6c88a,
                                s.BENCH_Y + 0.014
                            );
                        }
                        state.sampleSpotWet = easeOutCubic(u);

                        // Simultaneously bring wash bottle to spot right control circle
                        s.washBottleGroup.position.lerpVectors(s.washBottleHomePos, wbOverCtrlSpot, easeInOutCubic(u));
                        s.washBottleGroup.rotation.z = lerp(0, -0.42, u);
                    } else {
                        const u = easeInOutCubic((p - 0.74) / 0.26);
                        s.transferPipetteGroup.position.lerpVectors(sampleSpotOver, s.transferPipetteHomePos, u);
                        s.transferPipetteGroup.rotation.set(0, lerp(0, 0.25, u), lerp(0, Math.PI / 2, u));
                        s.tpLiquid.visible = false;

                        if (!ctrlDropFired && u > 0.1) {
                            ctrlDropFired = true;
                            this.spawnDroplet(
                                new THREE.Vector3(s.tilePos.x + 0.042, s.BENCH_Y + 0.12, s.tilePos.z),
                                0x7dd3fc,
                                s.BENCH_Y + 0.014
                            );
                        }
                        state.waterSpotWet = easeOutCubic(Math.min(1, u * 1.4));
                        s.washBottleGroup.position.lerpVectors(wbOverCtrlSpot, s.washBottleHomePos, u);
                        s.washBottleGroup.rotation.z = lerp(-0.42, 0, u);
                    }
                }
                // Phase 4 (0.74 -> 1.00): Drying — Water Control evaporates clear; Grease Spot stays translucent!
                else {
                    s.transferPipetteGroup.position.copy(s.transferPipetteHomePos);
                    s.transferPipetteGroup.rotation.set(0, 0.25, Math.PI / 2);
                    s.tpLiquid.visible = false;
                    s.washBottleGroup.position.copy(s.washBottleHomePos);
                    s.washBottleGroup.rotation.set(0, 0, 0);

                    if (lastStage !== 'drying') {
                        lastStage = 'drying';
                        onPhase?.('Water Evaporates — Permanent Grease Spot Remains!');
                    }

                    const u = (t - 0.74) / 0.26;
                    state.sampleSpotWet = 1.0;
                    state.sampleSpotDry = easeOutCubic(u);
                    state.waterSpotWet = Math.max(0, 1.0 - easeInOutCubic(u));
                }

                s.syncWithState(state.getSnapshot());

                if (t >= 1) {
                    this.streamMesh.visible = false;
                    t4.group.position.copy(t4.homePos);
                    t4.group.rotation.set(0, 0, 0);
                    s.transferPipetteGroup.position.copy(s.transferPipetteHomePos);
                    s.transferPipetteGroup.rotation.set(0, 0.25, Math.PI / 2);
                    s.tpLiquid.visible = false;
                    s.washBottleGroup.position.copy(s.washBottleHomePos);
                    s.washBottleGroup.rotation.set(0, 0, 0);
                    state.tubes[4].volume = 5.0;
                    state.tubes[4].emulsionCloudiness = 1.0;
                    state.sampleSpotWet = 1.0;
                    state.sampleSpotDry = 1.0;
                    state.waterSpotWet = 0.0;
                    this.activeTask = null;
                    onDone?.();
                }
            },
        };
    }

    // =========================================================================
    // STEP 6 BONUS ACTION: SHOWCASE SWIRL ALL 4 TEST TUBES SIDE-BY-SIDE (~3.2 s)
    // =========================================================================
    playSwirlAllTubes(state, onDone) {
        const s = this.labScene;

        this.activeTask = {
            elapsed: 0,
            duration: 3.2,
            update: (dt) => {
                const task = this.activeTask;
                task.elapsed += dt;
                const t = Math.min(1, task.elapsed / task.duration);

                [1, 2, 3, 4].forEach((id, idx) => {
                    const tObj = s.tubesMap[id];
                    // Staggered wave across Tubes 1 -> 4
                    const start = idx * 0.1;
                    const span = 0.7;
                    const localU = Math.max(0, Math.min(1, (t - start) / span));
                    const env = Math.sin(localU * Math.PI);
                    const ang = localU * Math.PI * 2 * 4;

                    tObj.group.position.set(
                        tObj.homePos.x + Math.cos(ang) * 0.011 * env,
                        tObj.homePos.y + env * 0.055,
                        tObj.homePos.z + Math.sin(ang) * 0.008 * env
                    );
                    tObj.group.rotation.set(
                        Math.sin(ang) * 0.09 * env,
                        0,
                        -Math.cos(ang) * 0.12 * env
                    );
                });

                if (t >= 1) {
                    [1, 2, 3, 4].forEach((id) => {
                        const tObj = s.tubesMap[id];
                        tObj.group.position.copy(tObj.homePos);
                        tObj.group.rotation.set(0, 0, 0);
                    });
                    this.activeTask = null;
                    onDone?.();
                }
            },
        };
    }

    // =========================================================================
    // MAIN REAL-TIME ANIMATION & PARTICLE PHYSICS LOOP
    // =========================================================================
    update(dtArg) {
        const now = performance.now();
        const rawDt =
            typeof dtArg === 'number' && dtArg > 0 ? dtArg : (now - this.lastTime) / 1000;
        this.lastTime = now;
        const dt = Math.min(0.05, Math.max(0.001, rawDt));
        this.elapsedClock += dt;

        const s = this.labScene;
        const snap = s.getLatestSnapshot?.();

        // 1. Advance active choreographed experiment task
        if (this.activeTask) {
            this.activeTask.update(dt);
        }

        // 2. Falling Reagent & Extract Droplets
        for (let i = this.droplets.length - 1; i >= 0; i--) {
            const d = this.droplets[i];
            d.vy -= 2.85 * dt;
            d.mesh.position.y += d.vy * dt;
            if (d.mesh.position.y <= d.floorY) {
                s.scene.remove(d.mesh);
                d.mesh.material.dispose();
                this.droplets.splice(i, 1);
            }
        }

        // 3. Roaring Blue Bunsen Flame Flicker
        if (s.flameGroup && s.flameGroup.visible) {
            const f1 = Math.sin(this.elapsedClock * 34);
            const f2 = Math.cos(this.elapsedClock * 51);
            s.outerFlame.scale.set(1 + f1 * 0.07, 1 + f2 * 0.12, 1 + f1 * 0.07);
            s.innerFlame.scale.set(1 + f2 * 0.05, 1 + f1 * 0.09, 1 + f2 * 0.05);
            s.flameTipGlow.scale.set(1 + f1 * 0.12, 1 + f2 * 0.18, 1 + f1 * 0.12);
            s.flameLight.intensity = 1.25 + f1 * 0.22;
        }

        // 4. Boiling Water Bath Bubbles & Rising Steam Puffs
        const tempC = snap?.waterTempC ?? 25;
        const isHotBath = Boolean(snap?.burnerLit && tempC >= 82);
        const isSteaming = tempC >= 88;

        if (isHotBath) {
            this.bubbleAccum += dt * (tempC >= 98 ? 22 : 10);
            while (this.bubbleAccum >= 1) {
                this.bubbleAccum -= 1;
                const ang = Math.random() * Math.PI * 2;
                const rad = Math.random() * 0.052;
                const bMat = new THREE.MeshBasicMaterial({
                    color: 0xe0f2fe,
                    transparent: true,
                    opacity: 0.72,
                });
                const bMesh = new THREE.Mesh(this.bubbleGeo, bMat);
                bMesh.position.set(
                    s.bathPos.x + Math.cos(ang) * rad,
                    s.bathPos.y + 0.008,
                    s.bathPos.z + Math.sin(ang) * rad
                );
                const sc = 0.55 + Math.random() * 0.9;
                bMesh.scale.setScalar(sc);
                s.scene.add(bMesh);
                this.bathBubbles.push({
                    mesh: bMesh,
                    vy: 0.12 + Math.random() * 0.14,
                    wobblePhase: Math.random() * Math.PI * 2,
                    topY: s.bathPos.y + 0.114,
                });
            }
        }

        for (let i = this.bathBubbles.length - 1; i >= 0; i--) {
            const b = this.bathBubbles[i];
            b.mesh.position.y += b.vy * dt;
            b.mesh.position.x += Math.sin(this.elapsedClock * 12 + b.wobblePhase) * 0.012 * dt;
            if (b.mesh.position.y >= b.topY) {
                s.scene.remove(b.mesh);
                b.mesh.material.dispose();
                this.bathBubbles.splice(i, 1);
            }
        }

        if (isSteaming) {
            this.steamAccum += dt * (snap?.burnerLit ? 5.5 : 1.6);
            while (this.steamAccum >= 1) {
                this.steamAccum -= 1;
                const ang = Math.random() * Math.PI * 2;
                const rad = Math.random() * 0.036;
                const stMat = new THREE.MeshBasicMaterial({
                    color: 0xffffff,
                    transparent: true,
                    opacity: 0.28,
                    depthWrite: false,
                });
                const stMesh = new THREE.Mesh(this.steamGeo, stMat);
                stMesh.position.set(
                    s.bathPos.x + Math.cos(ang) * rad,
                    s.bathPos.y + 0.128,
                    s.bathPos.z + Math.sin(ang) * rad
                );
                s.scene.add(stMesh);
                this.steamPuffs.push({
                    mesh: stMesh,
                    age: 0,
                    life: 1.3 + Math.random() * 0.7,
                    vy: 0.095 + Math.random() * 0.04,
                    vx: (Math.random() - 0.5) * 0.025,
                    vz: (Math.random() - 0.5) * 0.025,
                });
            }
        }

        for (let i = this.steamPuffs.length - 1; i >= 0; i--) {
            const st = this.steamPuffs[i];
            st.age += dt;
            const frac = st.age / st.life;
            if (frac >= 1) {
                s.scene.remove(st.mesh);
                st.mesh.material.dispose();
                this.steamPuffs.splice(i, 1);
            } else {
                st.mesh.position.x += st.vx * dt;
                st.mesh.position.y += st.vy * dt;
                st.mesh.position.z += st.vz * dt;
                st.mesh.scale.setScalar(1 + frac * 1.9);
                st.mesh.material.opacity = 0.28 * (1 - frac);
            }
        }

        // 5. Suspended Lipid Emulsion Micro-Droplets Drift inside Tube 4
        if (s.emulsionMicroDrops && (snap?.tubes?.[4]?.emulsionCloudiness ?? 0) > 0.15) {
            s.emulsionMicroDrops.forEach((d) => {
                const tClk = this.elapsedClock * d.speed + d.phase;
                d.mesh.position.set(
                    d.baseX + Math.sin(tClk) * 0.0018,
                    d.baseY + Math.cos(tClk * 0.85) * 0.0024,
                    d.baseZ + Math.cos(tClk * 1.1) * 0.0018
                );
            });
        }
    }
}

export default ExperimentFx;