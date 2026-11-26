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
        this.fluxTime = 0;
        this.reset();
    }

    reset() {
        this.activeTask = null;
        this.lastTime = performance.now();
        this.fluxTime = 0;

        const s = this.labScene;
        if (!s) return;

        // Return hand tools & props cleanly to home bench spots
        s.corkBorerGroup?.position.copy(s.corkBorerHomePos);
        s.corkBorerGroup?.rotation.copy(s.corkBorerHomeRot);
        s.scalpelGroup?.position.copy(s.scalpelHomePos);
        s.scalpelGroup?.rotation.copy(s.scalpelHomeRot);
        s.forcepsGroup?.position.copy(s.forcepsHomePos);
        s.forcepsGroup?.rotation.copy(s.forcepsHomeRot);
        s.viskingPipetteGroup?.position.copy(s.viskingPipetteHomePos);
        s.viskingPipetteGroup?.rotation.set(0, 0, 0);

        if (s.pipFluid) s.pipFluid.visible = false;
        if (s.pipBulb) s.pipBulb.scale.set(0.85, 1.35, 0.85);
        if (s.blotterWetSpot) s.blotterWetSpot.material.opacity = 0.0;
        if (s.fluxGroup) s.fluxGroup.visible = false;
        if (s.sceneRefs) s.sceneRefs.viskingFxControlled = false;

        s.potatoCylinders?.forEach((c) => {
            c.fxControlled = false;
        });
    }

    _runTask(duration, onStep, onComplete) {
        return new Promise((resolve) => {
            this.activeTask = {
                elapsed: 0,
                duration,
                onStep,
                onComplete: () => {
                    onComplete?.();
                    resolve();
                },
            };
        });
    }

    _positionForcepsForCylinder(cylWorldPos, tiltZ = 0.35) {
        const fg = this.labScene.forcepsGroup;
        if (!fg) return;
        // Tip of forceps meets the cylinder cleanly from the front-right angle
        fg.position.set(cylWorldPos.x + 0.056, cylWorldPos.y + 0.018, cylWorldPos.z + 0.012);
        fg.rotation.set(0, 0.16, tiltZ);
    }

    // =========================================================================
    // STEP 1: Bore 4 Uniform Cylinders with Brass Cork Borer & Trim to 40.0 mm
    // =========================================================================
    playBoreCylinders(state, emit) {
        const s = this.labScene;
        const potatoTop = s.potatoWorldCenter.clone().add(new THREE.Vector3(0.012, 0.055, 0));
        const potatoPlunge = s.potatoWorldCenter.clone().add(new THREE.Vector3(0.008, 0.012, 0));
        let hudAccum = 0;

        return this._runTask(
            4.2,
            (t, dt) => {
                if (t < 0.68) {
                    // 4 sequential cork-boring plunges into the Irish potato
                    const scaled = (t / 0.68) * 4;
                    const idx = Math.min(3, Math.floor(scaled));
                    const u = scaled - idx;

                    const zOff = (idx - 1.5) * 0.007;
                    const hoverPos = potatoTop.clone().add(new THREE.Vector3(0, 0, zOff));
                    const plungePos = potatoPlunge.clone().add(new THREE.Vector3(0, 0, zOff));

                    if (u < 0.45) {
                        const p = easeInOutCubic(u / 0.45);
                        s.corkBorerGroup.position.lerpVectors(hoverPos, plungePos, p);
                        s.corkBorerGroup.rotation.set(0, p * Math.PI * 2.2, 0.25);
                    } else {
                        const p = easeInOutCubic((u - 0.45) / 0.55);
                        s.corkBorerGroup.position.lerpVectors(plungePos, hoverPos, p);
                        s.corkBorerGroup.rotation.set(0, Math.PI * 2.2 + p * 0.8, 0.25);

                        // Reveal bored potato strip on the white tile as borer lifts
                        if (p > 0.35 && !state.cylinders[idx].visible) {
                            state.cylinders[idx].visible = true;
                            state.cylinders[idx].location = 'tile';
                            state.cylindersCut = true;
                        }
                    }
                } else {
                    // Return cork borer & sweep stainless scalpel across ruler edge to trim to 40.0 mm
                    const u = (t - 0.68) / 0.32;
                    const retP = easeInOutCubic(Math.min(1, u / 0.45));
                    s.corkBorerGroup.position.lerpVectors(potatoTop, s.corkBorerHomePos, retP);
                    s.corkBorerGroup.rotation.set(
                        0,
                        lerp(0.8, s.corkBorerHomeRot.y, retP),
                        lerp(0.25, s.corkBorerHomeRot.z, retP)
                    );

                    const trimStart = new THREE.Vector3(-0.462, s.BENCH_Y + 0.028, 0.125);
                    const trimEnd = new THREE.Vector3(-0.462, s.BENCH_Y + 0.028, 0.205);
                    if (u < 0.72) {
                        const sp = easeInOutCubic(u / 0.72);
                        s.scalpelGroup.position.lerpVectors(trimStart, trimEnd, sp);
                        s.scalpelGroup.rotation.set(0, 0.05, -0.35);
                    } else {
                        const rp = easeInOutCubic((u - 0.72) / 0.28);
                        s.scalpelGroup.position.lerpVectors(trimEnd, s.scalpelHomePos, rp);
                        s.scalpelGroup.rotation.set(0, lerp(0.05, s.scalpelHomeRot.y, rp), lerp(-0.35, 0, rp));
                    }
                }

                s.syncWithState(state.getSnapshot());
                hudAccum += dt;
                if (hudAccum >= 0.1) {
                    hudAccum = 0;
                    emit();
                }
            },
            () => {
                s.corkBorerGroup.position.copy(s.corkBorerHomePos);
                s.corkBorerGroup.rotation.copy(s.corkBorerHomeRot);
                s.scalpelGroup.position.copy(s.scalpelHomePos);
                s.scalpelGroup.rotation.copy(s.scalpelHomeRot);
                state.cylinders.forEach((c) => {
                    c.visible = true;
                    c.location = 'tile';
                });
                s.syncWithState(state.getSnapshot());
            }
        );
    }

    // =========================================================================
    // STEP 2A: Weigh Initial Mass (m1 = 3.00 g) on Analytical Balance
    // =========================================================================
    playWeighInitial(state, emit) {
        const s = this.labScene;
        const cyl0 = s.potatoCylinders[0];
        let hudAccum = 0;

        return this._runTask(
            3.8,
            (t, dt) => {
                if (t < 0.34) {
                    // Carry Cylinder A from cutting tile onto electronic balance pan
                    const p = easeInOutCubic(t / 0.34);
                    cyl0.fxControlled = true;
                    const pos = new THREE.Vector3().lerpVectors(cyl0.tileSlotPos, s.balancePanWorldPos, p);
                    pos.y += Math.sin(p * Math.PI) * 0.095;
                    cyl0.mesh.position.copy(pos);
                    cyl0.mesh.rotation.set(0, 0.25 * p, Math.PI / 2);
                    this._positionForcepsForCylinder(pos, 0.32);
                } else if (t < 0.70) {
                    // Rest on balance pan & ramp digital display cleanly to 3.00 g
                    const p = (t - 0.34) / 0.36;
                    cyl0.fxControlled = false;
                    state.cylinders[0].location = 'balance';

                    const parkP = easeOutCubic(Math.min(1, p / 0.4));
                    s.forcepsGroup.position.lerpVectors(
                        s.balancePanWorldPos.clone().add(new THREE.Vector3(0.056, 0.02, 0.012)),
                        s.forcepsHomePos,
                        parkP
                    );

                    const settle = easeOutCubic(Math.min(1, p / 0.55));
                    const mass = 3.0 * settle;
                    state.balanceGrams = mass;
                    state.balanceLabel = settle >= 0.99 ? 'm₁ = 3.00 g (×4)' : 'STABILISING...';
                    state.primaryValue = mass.toFixed(2);

                    if (p > 0.65) {
                        state.cylinders.forEach((c) => {
                            c.initialMassLogged = true;
                        });
                    }
                } else {
                    // Return Cylinder A back to cutting tile & tare balance to 0.00 g
                    const p = easeInOutCubic((t - 0.70) / 0.30);
                    cyl0.fxControlled = true;
                    const pos = new THREE.Vector3().lerpVectors(s.balancePanWorldPos, cyl0.tileSlotPos, p);
                    pos.y += Math.sin(p * Math.PI) * 0.09;
                    cyl0.mesh.position.copy(pos);
                    cyl0.mesh.rotation.set(0, 0.25 * (1 - p), Math.PI / 2);
                    this._positionForcepsForCylinder(pos, 0.32);

                    state.balanceGrams = 3.0 * Math.max(0, 1 - p * 3);
                    state.balanceLabel = p > 0.35 ? 'TARE 0.00 g' : 'm₁ LOGGED';
                }

                s.syncWithState(state.getSnapshot());
                hudAccum += dt;
                if (hudAccum >= 0.08) {
                    hudAccum = 0;
                    emit();
                }
            },
            () => {
                cyl0.fxControlled = false;
                state.cylinders.forEach((c) => {
                    c.location = 'tile';
                    c.initialMassLogged = true;
                });
                state.balanceGrams = 0.0;
                state.balanceLabel = 'TARE 0.00 g';
                s.forcepsGroup.position.copy(s.forcepsHomePos);
                s.forcepsGroup.rotation.copy(s.forcepsHomeRot);
                s.syncWithState(state.getSnapshot());
            }
        );
    }

    // =========================================================================
    // STEP 2B: Lower All 4 Cylinders Sequentially into Beakers A–D
    // =========================================================================
    playImmerseCylinders(state, emit) {
        const s = this.labScene;
        let hudAccum = 0;

        return this._runTask(
            4.0,
            (t, dt) => {
                const scaled = t * 4;
                const idx = Math.min(3, Math.floor(scaled));
                const u = scaled - idx;

                // Ensure earlier cylinders are cleanly seated in their beakers
                for (let k = 0; k < idx; k++) {
                    s.potatoCylinders[k].fxControlled = false;
                    state.cylinders[k].location = 'beaker';
                }

                const cylObj = s.potatoCylinders[idx];
                const beaker = s.beakersMap[cylObj.key];
                cylObj.fxControlled = true;

                if (u < 0.62) {
                    // Arc from tile to right above beaker rim
                    const p = easeInOutCubic(u / 0.62);
                    const pos = new THREE.Vector3().lerpVectors(cylObj.tileSlotPos, beaker.topWorld, p);
                    pos.y += Math.sin(p * Math.PI) * 0.09;
                    cylObj.mesh.position.copy(pos);
                    cylObj.mesh.rotation.set(0.12 * p, idx * 0.4 * p, lerp(Math.PI / 2, 0.65, p));
                    this._positionForcepsForCylinder(pos, 0.25);
                } else {
                    // Drop smoothly into sucrose solution
                    const p = easeOutCubic((u - 0.62) / 0.38);
                    const pos = new THREE.Vector3().lerpVectors(beaker.topWorld, cylObj.beakerRestPos, p);
                    cylObj.mesh.position.copy(pos);
                    cylObj.mesh.rotation.set(0.18, idx * 0.7, 0.65);

                    // Forceps release cleanly above rim
                    const fPos = beaker.topWorld.clone().add(new THREE.Vector3(0.056, 0.025 + p * 0.03, 0.012));
                    s.forcepsGroup.position.copy(fPos);
                }

                s.syncWithState(state.getSnapshot());
                hudAccum += dt;
                if (hudAccum >= 0.09) {
                    hudAccum = 0;
                    emit();
                }
            },
            () => {
                s.potatoCylinders.forEach((cylObj, idx) => {
                    cylObj.fxControlled = false;
                    state.cylinders[idx].location = 'beaker';
                });
                s.forcepsGroup.position.copy(s.forcepsHomePos);
                s.forcepsGroup.rotation.copy(s.forcepsHomeRot);
                s.syncWithState(state.getSnapshot());
            }
        );
    }

    // =========================================================================
    // STEP 3: Fill Visking Tubing with 20% Sucrose (10.0 mm) & Submerge in H₂O
    // =========================================================================
    playSetupVisking(state, emit) {
        const s = this.labScene;
        const capTopRaised = s.viskingRaisedPos.clone().add(new THREE.Vector3(0, 0.315, 0));
        let hudAccum = 0;

        s.sceneRefs.viskingFxControlled = true;

        return this._runTask(
            4.2,
            (t, dt) => {
                if (t < 0.24) {
                    // Draw 20% rose-amber sucrose solution from stock vial into glass pipette
                    const p = easeInOutCubic(t / 0.24);
                    s.pipFluid.visible = p > 0.25;
                    s.pipBulb.scale.set(0.85 - 0.14 * Math.sin(p * Math.PI), 1.35, 0.85 - 0.14 * Math.sin(p * Math.PI));
                    s.viskingPipetteGroup.position.set(
                        s.viskingPipetteHomePos.x,
                        s.viskingPipetteHomePos.y + p * 0.06,
                        s.viskingPipetteHomePos.z
                    );
                } else if (t < 0.56) {
                    // Fly pipette over capillary opening & dispense 20% sucrose into Visking bag
                    const u = (t - 0.24) / 0.32;
                    if (u < 0.4) {
                        const p = easeInOutCubic(u / 0.4);
                        const fromPos = s.viskingPipetteHomePos.clone().add(new THREE.Vector3(0, 0.06, 0));
                        const pos = new THREE.Vector3().lerpVectors(fromPos, capTopRaised, p);
                        pos.y += Math.sin(p * Math.PI) * 0.06;
                        s.viskingPipetteGroup.position.copy(pos);
                    } else {
                        const p = easeOutCubic((u - 0.4) / 0.6);
                        s.viskingPipetteGroup.position.copy(capTopRaised);
                        s.pipBulb.scale.set(0.85 - 0.22 * Math.sin(p * Math.PI), 1.35, 0.85 - 0.22 * Math.sin(p * Math.PI));
                        s.pipFluid.visible = p < 0.85;

                        state.viskingFilled = true;
                        state.viskingTurgor = lerp(0.28, 0.50, p);
                        state.viskingLevelMm = lerp(0.0, state.VISKING_START_MM, p);
                        state.primaryValue = state.viskingLevelMm.toFixed(1);
                    }
                } else {
                    // Park pipette & lower filled Visking tubing smoothly into distilled water beaker
                    const p = easeInOutCubic((t - 0.56) / 0.44);
                    s.pipFluid.visible = false;
                    s.pipBulb.scale.set(0.85, 1.35, 0.85);
                    s.viskingPipetteGroup.position.lerpVectors(
                        capTopRaised,
                        s.viskingPipetteHomePos,
                        Math.min(1, p * 1.4)
                    );

                    s.viskingAssemblyGroup.position.lerpVectors(s.viskingRaisedPos, s.viskingSubmergedPos, p);
                }

                s.syncWithState(state.getSnapshot());
                hudAccum += dt;
                if (hudAccum >= 0.08) {
                    hudAccum = 0;
                    emit();
                }
            },
            () => {
                s.sceneRefs.viskingFxControlled = false;
                s.viskingPipetteGroup.position.copy(s.viskingPipetteHomePos);
                s.pipFluid.visible = false;
                s.pipBulb.scale.set(0.85, 1.35, 0.85);
                state.viskingFilled = true;
                state.viskingImmersed = true;
                state.viskingTurgor = 0.50;
                state.viskingLevelMm = state.VISKING_START_MM;
                s.viskingAssemblyGroup.position.copy(s.viskingSubmergedPos);
                s.syncWithState(state.getSnapshot());
            }
        );
    }

    // =========================================================================
    // STEP 4: 30-Min Time-Lapse Incubation + Live Osmotic Water-Molecule Flux
    // =========================================================================
    playIncubateOsmosis(state, emit) {
        const s = this.labScene;
        let hudAccum = 0;
        this.fluxTime = 0;
        s.fluxGroup.visible = true;

        return this._runTask(
            6.4,
            (t, dt) => {
                this.fluxTime += dt;

                // Exponentially approaching osmotic equilibrium over 30 simulated minutes
                const bioEase = (1 - Math.exp(-3.1 * t)) / (1 - Math.exp(-3.1));
                state.timerMinutes = t * 30.0;
                state.osmosisProgress = bioEase;

                // Visking capillary climbs from 10.0 mm -> 42.5 mm (+32.5 mm) while bag swells taut
                state.viskingLevelMm = lerp(state.VISKING_START_MM, state.VISKING_END_MM, bioEase);
                state.viskingTurgor = lerp(0.50, 1.0, bioEase);
                const netRise = state.viskingLevelMm - state.VISKING_START_MM;
                state.primaryValue = `+${netRise.toFixed(1)}`;

                // Morph all 4 submerged potato cylinders live (swelling in A/B, shrinking & wrinkling in C/D)
                state.BEAKER_SERIES.forEach((b, idx) => {
                    const cyl = state.cylinders[idx];
                    cyl.lengthScale = lerp(1.0, b.targetLengthScale, bioEase);
                    cyl.radiusScale = lerp(1.0, b.targetRadiusScale, bioEase);
                    cyl.wrinkle = lerp(0.0, b.targetWrinkle, bioEase);
                    cyl.droop = lerp(0.0, b.targetDroop * 0.25, bioEase); // subtle bend inside liquid
                    cyl.tintHex = lerpColorHex(0xf6e6b4, b.targetTint, bioEase);
                    cyl.currentMass = lerp(b.m1, b.m2, bioEase);
                    cyl.currentLength = lerp(b.l1, b.l2, bioEase);
                });

                // Animate directional water-molecule flux particles (endosmosis = inward, exosmosis = outward)
                const fluxSpeed = 0.85 * (1.15 - 0.55 * t); // slows gradually as water potential equilibrates
                s.fluxParticles.forEach((fp) => {
                    const cycle = (this.fluxTime * fluxSpeed + fp.phase) % 1.0;
                    const r = fp.dir > 0 ? lerp(fp.maxR, fp.minR, cycle) : lerp(fp.minR, fp.maxR, cycle);
                    const ang = fp.angle + this.fluxTime * 0.6 * fp.dir;
                    fp.mesh.position.set(
                        fp.center.x + Math.cos(ang) * r,
                        fp.center.y + fp.yOff + Math.sin(cycle * Math.PI) * 0.004,
                        fp.center.z + Math.sin(ang) * r
                    );
                    const fade = Math.sin(cycle * Math.PI);
                    fp.mesh.scale.setScalar(0.45 + fade * 0.85);
                });

                s.syncWithState(state.getSnapshot());
                hudAccum += dt;
                if (hudAccum >= 0.09) {
                    hudAccum = 0;
                    emit();
                }
            },
            () => {
                s.fluxGroup.visible = false;
                state.timerMinutes = 30.0;
                state.osmosisProgress = 1.0;
                state.viskingLevelMm = state.VISKING_END_MM;
                state.viskingTurgor = 1.0;

                state.BEAKER_SERIES.forEach((b, idx) => {
                    const cyl = state.cylinders[idx];
                    cyl.lengthScale = b.targetLengthScale;
                    cyl.radiusScale = b.targetRadiusScale;
                    cyl.wrinkle = b.targetWrinkle;
                    cyl.tintHex = b.targetTint;
                    cyl.currentMass = b.m2;
                    cyl.currentLength = b.l2;
                });

                s.syncWithState(state.getSnapshot());
            }
        );
    }

    // =========================================================================
    // STEP 5: Blot on Filter Paper, Re-Weigh (m2) & Mount Turgidity Comparison
    // =========================================================================
    playBlotAndReweigh(state, emit) {
        const s = this.labScene;
        let hudAccum = 0;

        return this._runTask(
            8.4,
            (t, dt) => {
                const scaled = t * 4;
                const idx = Math.min(3, Math.floor(scaled));
                const u = scaled - idx;

                // Finalize any earlier strips neatly on the comparison cradles
                for (let k = 0; k < idx; k++) {
                    const prevB = state.BEAKER_SERIES[k];
                    s.potatoCylinders[k].fxControlled = false;
                    state.cylinders[k].location = 'compare';
                    state.cylinders[k].droop = prevB.targetDroop;
                    state.cylinders[k].finalMassLogged = true;
                }

                const b = state.BEAKER_SERIES[idx];
                const cylState = state.cylinders[idx];
                const cylObj = s.potatoCylinders[idx];
                const beaker = s.beakersMap[b.key];
                cylObj.fxControlled = true;

                if (u < 0.25) {
                    // Phase 1: Lift out of beaker -> blotter pad (droop emerges as strip leaves buoyant liquid!)
                    const p = easeInOutCubic(u / 0.25);
                    const pos = new THREE.Vector3().lerpVectors(cylObj.beakerRestPos, s.blotterSurfaceWorldPos, p);
                    pos.y += Math.sin(p * Math.PI) * 0.13;
                    cylObj.mesh.position.copy(pos);
                    cylObj.mesh.rotation.set(lerp(0.18, 0, p), lerp(idx * 0.7, 0, p), lerp(0.65, Math.PI / 2, p));
                    cylState.droop = lerp(b.targetDroop * 0.25, b.targetDroop, p);
                    this._positionForcepsForCylinder(pos, 0.30);
                } else if (u < 0.44) {
                    // Phase 2: Gently blot excess surface water on filter paper (2 dabs)
                    const p = (u - 0.25) / 0.19;
                    const dabY = Math.abs(Math.sin(p * Math.PI * 2)) * 0.012;
                    const pos = s.blotterSurfaceWorldPos.clone().add(new THREE.Vector3(0, dabY, 0));
                    cylObj.mesh.position.copy(pos);
                    cylObj.mesh.rotation.set(0, 0, Math.PI / 2);
                    cylState.droop = b.targetDroop;
                    this._positionForcepsForCylinder(pos, 0.32);

                    s.blotterWetSpot.material.opacity = Math.min(0.68, (idx + p) * 0.17);
                } else if (u < 0.78) {
                    // Phase 3: Carry to analytical balance pan & record final mass m2
                    const localU = (u - 0.44) / 0.34;
                    if (localU < 0.42) {
                        const p = easeInOutCubic(localU / 0.42);
                        const pos = new THREE.Vector3().lerpVectors(s.blotterSurfaceWorldPos, s.balancePanWorldPos, p);
                        pos.y += Math.sin(p * Math.PI) * 0.095;
                        cylObj.mesh.position.copy(pos);
                        cylObj.mesh.rotation.set(0, 0, Math.PI / 2);
                        this._positionForcepsForCylinder(pos, 0.30);
                    } else {
                        const p = (localU - 0.42) / 0.58;
                        cylObj.mesh.position.copy(s.balancePanWorldPos);
                        cylObj.mesh.rotation.set(0, 0, Math.PI / 2);

                        const settle = easeOutCubic(Math.min(1, p / 0.55));
                        const reading = b.m2 * settle;
                        state.balanceGrams = reading;
                        state.balanceLabel = `m₂ BEAKER ${b.key} (${b.molarity.toFixed(1)}M)`;
                        state.primaryValue = reading.toFixed(2);

                        if (p > 0.55) {
                            cylState.finalMassLogged = true;
                        }
                    }
                } else {
                    // Phase 4: Mount cylinder onto the raised Turgidity Comparison Bench cradle
                    const p = easeInOutCubic((u - 0.78) / 0.22);
                    const pos = new THREE.Vector3().lerpVectors(s.balancePanWorldPos, cylObj.comparePos, p);
                    pos.y += Math.sin(p * Math.PI) * 0.11;
                    cylObj.mesh.position.copy(pos);
                    cylObj.mesh.rotation.set(0, 0, Math.PI / 2);
                    cylState.droop = b.targetDroop;
                    this._positionForcepsForCylinder(pos, 0.28);

                    if (p > 0.25) {
                        state.balanceGrams = 0.0;
                        state.balanceLabel = `BEAKER ${b.key} LOGGED`;
                    }
                }

                // Shift camera near the end to admire the side-by-side turgid vs. flaccid contrast
                if (idx === 3 && u > 0.80) {
                    s.setCameraPreset('beakers');
                }

                s.syncWithState(state.getSnapshot());
                hudAccum += dt;
                if (hudAccum >= 0.08) {
                    hudAccum = 0;
                    emit();
                }
            },
            () => {
                s.potatoCylinders.forEach((cylObj, idx) => {
                    const b = state.BEAKER_SERIES[idx];
                    cylObj.fxControlled = false;
                    state.cylinders[idx].location = 'compare';
                    state.cylinders[idx].droop = b.targetDroop;
                    state.cylinders[idx].finalMassLogged = true;
                });
                state.balanceGrams = 0.0;
                state.balanceLabel = 'ALL m₂ LOGGED';
                s.forcepsGroup.position.copy(s.forcepsHomePos);
                s.forcepsGroup.rotation.copy(s.forcepsHomeRot);
                s.syncWithState(state.getSnapshot());
            }
        );
    }

    // =========================================================================
    // STEP 6: Plot % Change in Mass Curve & Reveal 0.34 M Isotonic Intercept
    // =========================================================================
    playPlotOsmosisCurve(state, emit) {
        const s = this.labScene;
        let hudAccum = 0;

        return this._runTask(
            3.0,
            (t, dt) => {
                if (t < 0.62) {
                    state.curveProgress = easeInOutCubic(t / 0.62);
                    state.isotonicReveal = 0.0;
                } else {
                    state.curveProgress = 1.0;
                    state.isotonicReveal = easeOutCubic((t - 0.62) / 0.38);
                }

                s.syncWithState(state.getSnapshot());
                hudAccum += dt;
                if (hudAccum >= 0.07) {
                    hudAccum = 0;
                    emit();
                }
            },
            () => {
                state.curveProgress = 1.0;
                state.isotonicReveal = 1.0;
                s.syncWithState(state.getSnapshot());
            }
        );
    }

    // Per-frame tick called by LabShell animation loop
    update() {
        const now = performance.now();
        const dt = Math.min((now - this.lastTime) / 1000, 0.05);
        this.lastTime = now;

        if (this.activeTask) {
            const task = this.activeTask;
            task.elapsed += dt;
            const t = Math.min(1, task.elapsed / task.duration);
            task.onStep(t, dt);

            if (t >= 1) {
                this.activeTask = null;
                task.onComplete?.();
            }
        }
    }
}

export default ExperimentFx;