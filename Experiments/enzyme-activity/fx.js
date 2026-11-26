import * as THREE from 'three';

function easeInOutCubic(u) {
    return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
}

export class ExperimentFX {
    constructor(labScene) {
        this.labScene = labScene;
        this.app = labScene?.apparatus || {};
        this._runId = 0;
        this._activeRafs = new Set();
    }

    reset() {
        this.cancelAll();
        const { pipetteGroup, pipetteHomePos, pipetteLiquid, bulbMesh, dropMesh } = this.app;
        if (pipetteGroup && pipetteHomePos) {
            pipetteGroup.position.copy(pipetteHomePos);
            pipetteGroup.rotation.set(0, 0, 0);
        }
        if (pipetteLiquid) {
            pipetteLiquid.visible = false;
            pipetteLiquid.scale.y = 0.0001;
        }
        if (bulbMesh) {
            bulbMesh.scale.set(0.85, 1.45, 0.85);
        }
        if (dropMesh) {
            dropMesh.visible = false;
        }
    }

    cancelAll() {
        this._runId += 1;
        for (const id of this._activeRafs) {
            cancelAnimationFrame(id);
        }
        this._activeRafs.clear();
    }

    update() {
        // Wall-clock RAF tweens self-drive smoothly; kept for LabShell compatibility
    }

    _tween(durationMs, onStep, runId) {
        return new Promise((resolve) => {
            if (runId !== this._runId) {
                resolve(false);
                return;
            }
            const start = performance.now();
            const tick = (now) => {
                this._activeRafs.delete(id);
                if (runId !== this._runId) {
                    resolve(false);
                    return;
                }
                const raw = Math.min(1, (now - start) / Math.max(1, durationMs));
                onStep(easeInOutCubic(raw), raw);
                if (raw < 1) {
                    id = requestAnimationFrame(tick);
                    this._activeRafs.add(id);
                } else {
                    resolve(true);
                }
            };
            let id = requestAnimationFrame(tick);
            this._activeRafs.add(id);
        });
    }

    _wait(ms, runId) {
        return this._tween(ms, () => { }, runId);
    }

    async _flyPipette(targetVec, durationMs, arcHeight, runId) {
        const { pipetteGroup } = this.app;
        if (!pipetteGroup) return true;
        const start = pipetteGroup.position.clone();
        const end = targetVec.clone();
        return this._tween(
            durationMs,
            (e) => {
                pipetteGroup.position.lerpVectors(start, end, e);
                pipetteGroup.position.y += Math.sin(e * Math.PI) * arcHeight;
            },
            runId
        );
    }

    async _drawFromSource(sourcePos, liquidHex, runId) {
        const { pipetteLiquid, pipetteLiqMat, bulbMesh } = this.app;
        const hoverPos = sourcePos.clone().add(new THREE.Vector3(0, 0.06, 0));
        const dipPos = sourcePos.clone().add(new THREE.Vector3(0, -0.025, 0));

        if (!(await this._flyPipette(hoverPos, 420, 0.06, runId))) return false;
        if (!(await this._flyPipette(dipPos, 240, 0.0, runId))) return false;

        if (pipetteLiqMat) pipetteLiqMat.color.setHex(liquidHex);
        if (pipetteLiquid) pipetteLiquid.visible = true;

        const ok = await this._tween(
            260,
            (e) => {
                if (pipetteLiquid) pipetteLiquid.scale.y = 0.001 + e * 0.055;
                if (bulbMesh) {
                    const squeeze = Math.sin(e * Math.PI);
                    bulbMesh.scale.set(0.85 - squeeze * 0.16, 1.45 + squeeze * 0.1, 0.85 - squeeze * 0.16);
                }
            },
            runId
        );
        if (!ok) return false;

        return this._flyPipette(hoverPos, 220, 0.0, runId);
    }

    async _dispenseDrop(targetPos, dropEndY, liquidHex, runId, drainLiquid = true) {
        const { pipetteGroup, pipetteLiquid, bulbMesh, dropMesh, dropMat } = this.app;
        const hoverPos = targetPos.clone().add(new THREE.Vector3(0, 0.055, 0));

        if (!(await this._flyPipette(hoverPos, 360, 0.055, runId))) return false;

        const startScaleY = pipetteLiquid ? pipetteLiquid.scale.y : 0.05;
        if (dropMat) dropMat.color.setHex(liquidHex);
        if (dropMesh && pipetteGroup) {
            dropMesh.position.set(pipetteGroup.position.x, pipetteGroup.position.y, pipetteGroup.position.z);
            dropMesh.visible = true;
        }

        const startY = pipetteGroup ? pipetteGroup.position.y : hoverPos.y;
        const ok = await this._tween(
            270,
            (e, raw) => {
                if (bulbMesh) {
                    const sq = Math.sin(raw * Math.PI);
                    bulbMesh.scale.set(0.85 - sq * 0.2, 1.45 + sq * 0.14, 0.85 - sq * 0.2);
                }
                if (dropMesh) {
                    dropMesh.position.y = THREE.MathUtils.lerp(startY, dropEndY, raw * raw);
                }
                if (drainLiquid && pipetteLiquid) {
                    pipetteLiquid.scale.y = Math.max(0.0001, startScaleY * (1 - e));
                }
            },
            runId
        );

        if (dropMesh) dropMesh.visible = false;
        if (drainLiquid && pipetteLiquid) pipetteLiquid.visible = false;
        return ok;
    }

    async _returnPipetteHome(runId) {
        const { pipetteHomePos, pipetteLiquid } = this.app;
        if (pipetteLiquid) pipetteLiquid.visible = false;
        if (!pipetteHomePos) return true;
        return this._flyPipette(pipetteHomePos, 480, 0.05, runId);
    }

    // =========================================================================
    // STEP 1A: Dispense 5.0 cm³ of 1% Starch into all 7 tubes
    // =========================================================================
    async playDispenseStarch(state, emit) {
        const runId = ++this._runId;
        const { reagentBottles, allTubes } = this.app;
        const starchSrc = reagentBottles?.STARCH?.mouthWorldPos;
        const tubeKeys = ['T0', 'T37', 'T60', 'T100', 'P2', 'P7', 'P10'];

        if (!starchSrc || !allTubes) {
            tubeKeys.forEach((k) => (state.tubeVolumes[k] = 5.0));
            emit();
            return;
        }

        if (!(await this._drawFromSource(starchSrc, 0xf6f3e8, runId))) return;

        for (let i = 0; i < tubeKeys.length; i++) {
            const key = tubeKeys[i];
            const tube = allTubes[key];
            if (!tube) continue;
            const drainNow = i === tubeKeys.length - 1;
            const ok = await this._dispenseDrop(
                tube.mouthWorldPos,
                tube.mouthWorldPos.y - 0.11,
                0xf6f3e8,
                runId,
                drainNow
            );
            if (!ok) return;
            state.tubeVolumes[key] = 5.0;
            emit();
        }

        await this._returnPipetteHome(runId);
    }

    // =========================================================================
    // STEP 1B: Add 1.0 cm³ pH Buffers (HCl, H₂O, Na₂CO₃) to pH Rack Tubes
    // =========================================================================
    async playAddBuffers(state, emit) {
        const runId = ++this._runId;
        const { reagentBottles, allTubes } = this.app;
        const pairs = [
            { bottle: 'HCl', tube: 'P2', hex: 0xfca5a5 },
            { bottle: 'H2O', tube: 'P7', hex: 0xbae6fd },
            { bottle: 'Na2CO3', tube: 'P10', hex: 0xd8b4fe },
        ];

        for (const p of pairs) {
            const src = reagentBottles?.[p.bottle]?.mouthWorldPos;
            const dst = allTubes?.[p.tube]?.mouthWorldPos;
            if (!src || !dst) continue;

            if (!(await this._drawFromSource(src, p.hex, runId))) return;
            if (!(await this._dispenseDrop(dst, dst.y - 0.1, p.hex, runId, true))) return;
            state.tubeVolumes[p.tube] = 6.0;
            emit();
        }

        await this._returnPipetteHome(runId);
    }

    // =========================================================================
    // STEP 2: Equilibrate the 4 Thermal Water Baths (0, 37, 60, 100 °C)
    // =========================================================================
    async playEquilibrateBaths(state, emit) {
        const runId = ++this._runId;
        const startTemps = { ...state.bathTemps };
        const targets = { T0: 0.0, T37: 37.0, T60: 60.0, T100: 100.0 };
        let lastEmit = 0;

        await this._tween(
            3400,
            (e) => {
                Object.keys(targets).forEach((k) => {
                    state.bathTemps[k] = THREE.MathUtils.lerp(startTemps[k], targets[k], e);
                });
                state.activeMetricValue = state.bathTemps.T100.toFixed(1);

                const now = performance.now();
                if (now - lastEmit > 60 || e >= 0.999) {
                    lastEmit = now;
                    emit();
                }
            },
            runId
        );
    }

    // =========================================================================
    // STEP 3: Add 2.0 cm³ 1% Amylase to all 7 tubes & start incubation timer
    // =========================================================================
    async playAddAmylase(state, emit) {
        const runId = ++this._runId;
        const { reagentBottles, allTubes } = this.app;
        const amylaseSrc = reagentBottles?.AMYLASE?.mouthWorldPos;
        const tubeKeys = ['T0', 'T37', 'T60', 'T100', 'P2', 'P7', 'P10'];

        if (!amylaseSrc || !allTubes) {
            tubeKeys.forEach((k) => (state.tubeVolumes[k] += 2.0));
            emit();
            return;
        }

        if (!(await this._drawFromSource(amylaseSrc, 0xfef3c7, runId))) return;

        for (let i = 0; i < tubeKeys.length; i++) {
            const key = tubeKeys[i];
            const tube = allTubes[key];
            if (!tube) continue;
            const drainNow = i === tubeKeys.length - 1;
            const ok = await this._dispenseDrop(
                tube.mouthWorldPos,
                tube.mouthWorldPos.y - 0.09,
                0xfef3c7,
                runId,
                drainNow
            );
            if (!ok) return;
            state.tubeVolumes[key] += 2.0;
            emit();
        }

        await this._returnPipetteHome(runId);
    }

    // =========================================================================
    // STEP 4: Sample Temperature Baths onto 4×4 Iodine Spotting Tile Grid
    // =========================================================================
    async playSampleTempBath(mode, state, emit) {
        const runId = ++this._runId;
        const { allTubes, wellsMap } = this.app;
        const keysToTest = mode === 'EXTREMES' ? ['T0', 'T100'] : [mode];
        const intervals = [1.0, 2.0, 4.0, 8.0];

        for (const key of keysToTest) {
            const tube = allTubes?.[key];
            const wellRow = wellsMap?.[key];
            const meta = state.TEMP_META?.[key];
            if (!tube || !wellRow || !meta) continue;

            if (!(await this._drawFromSource(tube.mouthWorldPos, 0xf4f1e6, runId))) return;

            for (let c = 0; c < 4; c++) {
                // Advance simulated bench stopwatch to each sampling interval
                const prevMin = c === 0 ? 0.0 : intervals[c - 1];
                const nextMin = intervals[c];
                await this._tween(
                    260,
                    (e) => {
                        state.timerMinutes = THREE.MathUtils.lerp(prevMin, nextMin, e);
                        this.app.stopwatchScreen?.draw(state);
                    },
                    runId
                );

                const targetWell = wellRow[c];
                const drainNow = c === 3;
                const ok = await this._dispenseDrop(
                    targetWell.worldPos,
                    targetWell.worldPos.y,
                    0xf4f1e6,
                    runId,
                    drainNow
                );
                if (!ok) return;

                // Trigger well colour reaction & ripple
                state.wells[key][c].color = meta.wellColors[c];
                state.wells[key][c].sampled = true;
                this.labScene?.triggerWellRipple?.(key, c);

                // Progressively clarify starch in active tubes (37 °C fast, 60 °C slow)
                if (key === 'T37') {
                    state.tubeHydrolysis.T37 = Math.min(1, (c + 1) * 0.45);
                } else if (key === 'T60') {
                    state.tubeHydrolysis.T60 = Math.min(0.85, (c + 1) * 0.22);
                }

                emit();
                if (!(await this._wait(140, runId))) return;
            }
        }

        await this._returnPipetteHome(runId);
    }

    // =========================================================================
    // STEP 5: Sample pH Tubes (pH 7 or pH 2 & pH 10) onto 3×2 Tile Section
    // =========================================================================
    async playSamplePhTubes(mode, state, emit) {
        const runId = ++this._runId;
        const { allTubes, wellsMap } = this.app;
        const keysToTest = mode === 'NEUTRAL' ? ['P7'] : ['P2', 'P10'];
        const intervals = [1.0, 3.0];

        for (const key of keysToTest) {
            const tube = allTubes?.[key];
            const wellRow = wellsMap?.[key];
            const meta = state.PH_META?.[key];
            if (!tube || !wellRow || !meta) continue;

            if (!(await this._drawFromSource(tube.mouthWorldPos, 0xf4f1e6, runId))) return;

            for (let c = 0; c < 2; c++) {
                const prevMin = c === 0 ? 0.0 : intervals[0];
                const nextMin = intervals[c];
                await this._tween(
                    240,
                    (e) => {
                        state.timerMinutes = THREE.MathUtils.lerp(prevMin, nextMin, e);
                        this.app.stopwatchScreen?.draw(state);
                    },
                    runId
                );

                const targetWell = wellRow[c];
                const drainNow = c === 1;
                const ok = await this._dispenseDrop(
                    targetWell.worldPos,
                    targetWell.worldPos.y,
                    0xf4f1e6,
                    runId,
                    drainNow
                );
                if (!ok) return;

                state.wells[key][c].color = meta.wellColors[c];
                state.wells[key][c].sampled = true;
                this.labScene?.triggerWellRipple?.(key, c);

                if (key === 'P7') {
                    state.tubeHydrolysis.P7 = c === 0 ? 0.5 : 1.0;
                }

                emit();
                if (!(await this._wait(160, runId))) return;
            }
        }

        await this._returnPipetteHome(runId);
    }

    // =========================================================================
    // STEP 6: Progressive Rendering of Temperature & pH Rate Curves on Easel
    // =========================================================================
    async playPlotKinetics(state, emit) {
        const runId = ++this._runId;
        let lastEmit = 0;

        // Curve A: Asymmetric Temperature vs Rate (peaks at 37 °C, crashes to 0 at 100 °C)
        const ok1 = await this._tween(
            1700,
            (e) => {
                state.tempCurveProgress = e;
                this.app.kineticsBoard?.draw(state);
                const now = performance.now();
                if (now - lastEmit > 80 || e >= 0.999) {
                    lastEmit = now;
                    emit();
                }
            },
            runId
        );
        if (!ok1) return;

        if (!(await this._wait(260, runId))) return;

        // Curve B: Symmetric pH vs Rate Bell Curve (peaks at pH 7.0)
        await this._tween(
            1500,
            (e) => {
                state.phCurveProgress = e;
                this.app.kineticsBoard?.draw(state);
                const now = performance.now();
                if (now - lastEmit > 80 || e >= 0.999) {
                    lastEmit = now;
                    emit();
                }
            },
            runId
        );
    }
}

export function createFX(labScene) {
    return new ExperimentFX(labScene);
}

export default ExperimentFX;