import * as THREE from 'three';

function easeInOutCubic(u) {
    const t = Math.max(0, Math.min(1, u));
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export class ExperimentFx {
    constructor(labScene) {
        this.labScene = labScene;
        this.app = labScene?.apparatus || {};
        this._runId = 0;
        this._activeRafs = new Set();
        this._stagedSpecimenId = null;
    }

    cancelAll() {
        this._runId += 1;
        for (const id of this._activeRafs) {
            cancelAnimationFrame(id);
        }
        this._activeRafs.clear();
    }

    reset() {
        this.cancelAll();
        this._stagedSpecimenId = null;

        const {
            specimens,
            lensGroup,
            lensHomePos,
            lensSpotLight,
            forcepsGroup,
            forcepsHomePos,
            stageScanRing,
        } = this.app;

        if (specimens) {
            Object.values(specimens).forEach((sp) => {
                sp.group.position.copy(sp.homePos);
                sp.group.rotation.set(0, 0, 0);
                sp.group.scale.set(1, 1, 1);
                sp.onStage = false;
            });
        }

        if (lensGroup && lensHomePos) {
            lensGroup.position.copy(lensHomePos);
            lensGroup.rotation.set(0, 0, 0);
        }
        if (lensSpotLight) lensSpotLight.intensity = 0;

        if (forcepsGroup && forcepsHomePos) {
            forcepsGroup.position.copy(forcepsHomePos);
            forcepsGroup.rotation.set(0, 0, 0);
        }

        if (stageScanRing) {
            stageScanRing.material.opacity = 0;
            stageScanRing.scale.set(1, 1, 1);
        }
    }

    update() {
        // Wall-clock RAF tweens drive all animations smoothly; kept for LabShell hook compatibility
    }

    _tween(durationMs, onStep, runId) {
        return new Promise((resolve) => {
            if (runId !== this._runId) {
                resolve(false);
                return;
            }
            const start = performance.now();
            const tick = (now) => {
                this._activeRafs.delete(rafId);
                if (runId !== this._runId) {
                    resolve(false);
                    return;
                }
                const raw = Math.min(1, (now - start) / Math.max(1, durationMs));
                onStep(easeInOutCubic(raw), raw);
                if (raw < 1) {
                    rafId = requestAnimationFrame(tick);
                    this._activeRafs.add(rafId);
                } else {
                    resolve(true);
                }
            };
            let rafId = requestAnimationFrame(tick);
            this._activeRafs.add(rafId);
        });
    }

    _wait(ms, runId) {
        return this._tween(ms, () => { }, runId);
    }

    async _moveGroup(group, targetPos, targetRot, durationMs, arcY, runId) {
        if (!group) return true;
        const startPos = group.position.clone();
        const startRot = group.rotation.clone();
        return this._tween(
            durationMs,
            (e) => {
                group.position.lerpVectors(startPos, targetPos, e);
                group.position.y += Math.sin(e * Math.PI) * arcY;
                if (targetRot) {
                    group.rotation.x = THREE.MathUtils.lerp(startRot.x, targetRot.x, e);
                    group.rotation.y = THREE.MathUtils.lerp(startRot.y, targetRot.y, e);
                    group.rotation.z = THREE.MathUtils.lerp(startRot.z, targetRot.z, e);
                }
            },
            runId
        );
    }

    // Smoothly pick up a specimen with forceps and transfer it from origin -> destination
    async _transferSpecimenWithForceps(specimenId, destPos, destScale, runId) {
        const { specimens, forcepsGroup, forcepsHomePos } = this.app;
        const sp = specimens?.[specimenId];
        if (!sp || !forcepsGroup) return true;

        const grabOffset = new THREE.Vector3(0, 0.014, 0.072);
        const startLeafPos = sp.group.position.clone();
        const startScale = sp.group.scale.x;

        // 1. Glide forceps over specimen
        const approachPos = startLeafPos.clone().add(grabOffset).add(new THREE.Vector3(0, 0.06, 0));
        if (!(await this._moveGroup(forcepsGroup, approachPos, new THREE.Euler(0.28, 0, 0), 620, 0.06, runId))) {
            return false;
        }

        // 2. Lower forceps tip cleanly onto petiole
        const gripPos = startLeafPos.clone().add(grabOffset);
        if (!(await this._moveGroup(forcepsGroup, gripPos, new THREE.Euler(0.18, 0, 0), 340, 0.0, runId))) {
            return false;
        }

        // 3. Carry specimen smoothly in an unhurried arc to destination
        const ok = await this._tween(
            1150,
            (e) => {
                const arc = Math.sin(e * Math.PI) * 0.11;
                sp.group.position.lerpVectors(startLeafPos, destPos, e);
                sp.group.position.y += arc;
                const s = THREE.MathUtils.lerp(startScale, destScale, e);
                sp.group.scale.set(s, 1, s);

                forcepsGroup.position.copy(sp.group.position).add(grabOffset);
            },
            runId
        );
        if (!ok) return false;

        // 4. Lift forceps cleanly away and rest back on bench
        const releasePos = destPos.clone().add(grabOffset).add(new THREE.Vector3(0, 0.07, 0));
        if (!(await this._moveGroup(forcepsGroup, releasePos, new THREE.Euler(0.24, 0, 0), 300, 0.0, runId))) {
            return false;
        }
        return this._moveGroup(forcepsGroup, forcepsHomePos, new THREE.Euler(0, 0, 0), 580, 0.05, runId);
    }

    // Return whichever specimen is currently sitting on the examination stage back to its tray slot
    async _returnStagedSpecimenIfAny(runId) {
        if (!this._stagedSpecimenId) return true;
        const prevId = this._stagedSpecimenId;
        const prevSp = this.app.specimens?.[prevId];
        if (!prevSp) {
            this._stagedSpecimenId = null;
            return true;
        }
        const ok = await this._transferSpecimenWithForceps(prevId, prevSp.homePos, 1.0, runId);
        if (!ok) return false;
        prevSp.onStage = false;
        this._stagedSpecimenId = null;
        return true;
    }

    // =========================================================================
    // STEP 1: SURVEY ALL 6 SPECIMENS IN TRAY WITH ×10 HAND LENS (COUPLET 1)
    // =========================================================================
    async playSurveyCouplet1(state, emit) {
        const runId = ++this._runId;
        const { specimens, lensGroup, lensHomePos, lensSpotLight } = this.app;
        if (!specimens || !lensGroup) return;

        const order = ['A', 'B', 'C', 'D', 'E', 'F'];
        if (lensSpotLight) lensSpotLight.intensity = 0.75;

        for (let i = 0; i < order.length; i++) {
            const k = order[i];
            const sp = specimens[k];
            if (!sp) continue;

            const hoverPos = sp.homePos.clone().add(new THREE.Vector3(0, 0.085, 0));
            const ok = await this._moveGroup(
                lensGroup,
                hoverPos,
                new THREE.Euler(0.12, -0.35, 0),
                i === 0 ? 850 : 560,
                i === 0 ? 0.08 : 0.025,
                runId
            );
            if (!ok) return;

            // Subtle pulse on the card's Couplet 1 classification ring
            const ring = this.app.slotRings?.[k];
            if (ring) {
                ring.material.color.setHex(k <= 'C' ? 0x10b981 : 0xf59e0b);
                ring.material.opacity = 0.72;
            }

            if (i === 2) {
                state.statusText = 'A, B, C → Simple Leaves (1a)';
                emit();
            } else if (i === 5) {
                state.statusText = 'D, E, F → Compound Leaves (1b)';
                emit();
            }

            if (!(await this._wait(220, runId))) return;
        }

        if (lensSpotLight) lensSpotLight.intensity = 0.0;
        await this._moveGroup(lensGroup, lensHomePos, new THREE.Euler(0, 0, 0), 820, 0.08, runId);
    }

    // =========================================================================
    // STEPS 2–5: TRANSFER SPECIMEN TO STAGE & PERFORM ×10 HAND-LENS SCAN
    // =========================================================================
    async playInspectSpecimen(specimenId, state, emit) {
        const runId = ++this._runId;
        const {
            specimens,
            stageCenter,
            stageScanRing,
            lensGroup,
            lensHomePos,
            lensSpotLight,
        } = this.app;

        if (!specimens?.[specimenId] || !stageCenter) return;

        // 1. Return any previous leaf on the stage back to its herbarium slot
        if (!(await this._returnStagedSpecimenIfAny(runId))) return;

        // 2. Transfer chosen specimen onto the white porcelain examination stage (slightly enlarged 1.32× for clear visibility)
        state.activeSpecimen = specimenId;
        emit();

        const okTransfer = await this._transferSpecimenWithForceps(
            specimenId,
            stageCenter,
            1.32,
            runId
        );
        if (!okTransfer) return;

        specimens[specimenId].onStage = true;
        this._stagedSpecimenId = specimenId;
        emit();

        // 3. Glide ×10 Hand Lens over the specimen on the stage
        const scanStart = stageCenter.clone().add(new THREE.Vector3(-0.04, 0.085, -0.025));
        if (lensSpotLight) lensSpotLight.intensity = 0.95;

        if (!(await this._moveGroup(lensGroup, scanStart, new THREE.Euler(0.14, -0.5, 0), 780, 0.075, runId))) {
            return;
        }

        // 4. Slow deliberate figure-8 optical scan across lamina, venation & margin (~2.6 s)
        const okScan = await this._tween(
            2600,
            (e, raw) => {
                state.lensScanProgress = raw;
                const angle = raw * Math.PI * 2;
                lensGroup.position.set(
                    stageCenter.x + Math.sin(angle) * 0.048,
                    stageCenter.y + 0.082 + Math.sin(raw * Math.PI) * 0.008,
                    stageCenter.z + Math.sin(angle * 2) * 0.028
                );
                lensGroup.rotation.z = Math.sin(angle) * 0.08;

                if (stageScanRing) {
                    stageScanRing.material.opacity = Math.sin(raw * Math.PI) * 0.72;
                    const pulse = 0.92 + Math.sin(raw * Math.PI * 6) * 0.08;
                    stageScanRing.scale.set(pulse, pulse, 1);
                }
            },
            runId
        );
        if (!okScan) return;

        if (stageScanRing) {
            stageScanRing.material.opacity = 0;
            stageScanRing.scale.set(1, 1, 1);
        }
        if (lensSpotLight) lensSpotLight.intensity = 0.0;

        // 5. Return ×10 Hand Lens cleanly to its wooden cradle
        await this._moveGroup(lensGroup, lensHomePos, new THREE.Euler(0, 0, 0), 760, 0.07, runId);
        state.lensScanProgress = 0;
    }

    // =========================================================================
    // STEP 6: RETURN FINAL SPECIMEN & ANIMATE FULL BRANCHING TAXONOMIC TREE
    // =========================================================================
    async playFinalizeTree(state, emit) {
        const runId = ++this._runId;

        // Gently return the last examined specimen back to its tray card
        if (!(await this._returnStagedSpecimenIfAny(runId))) return;
        state.activeSpecimen = null;
        emit();

        let lastEmit = 0;
        await this._tween(
            2400,
            (e) => {
                state.treeProgress = e;
                this.app.keyBoard?.draw(state);
                const now = performance.now();
                if (now - lastEmit > 70 || e >= 0.999) {
                    lastEmit = now;
                    emit();
                }
            },
            runId
        );
    }
}

export { ExperimentFx as ExperimentFX };

export function createFX(labScene) {
    return new ExperimentFx(labScene);
}

export default ExperimentFx;