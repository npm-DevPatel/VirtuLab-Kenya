// Wall-clock paced procedural animations & continuous circuit FX for Exp 5 (Ohm's Law)
function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

// Underdamped spring curve for realistic moving-coil analogue meter needle settle
function easeMeterNeedle(t) {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    return 1 - Math.exp(-6.2 * t) * Math.cos(11.5 * t);
}

export class ExperimentFx {
    constructor(labScene) {
        this.labScene = labScene;
        this.activeAnimations = [];
        this.sparkIntensity = 0.0;
        this.flowPhase = 0.0;
        this.lastFrameTime = performance.now();
    }

    _addTween({ duration, onUpdate, onComplete }) {
        const tween = {
            startTime: performance.now(),
            duration,
            onUpdate,
            onComplete,
            cancelled: false,
        };
        this.activeAnimations.push(tween);
        return tween;
    }

    cancelAll() {
        this.activeAnimations.forEach((tw) => {
            tw.cancelled = true;
        });
        this.activeAnimations = [];
        this.sparkIntensity = 0.0;
        if (this.labScene?.sparkMesh) {
            this.labScene.sparkMesh.material.opacity = 0;
        }
        if (this.labScene?.sparkLight) {
            this.labScene.sparkLight.intensity = 0;
        }
    }

    triggerContactSpark() {
        this.sparkIntensity = 1.0;
    }

    // STEP 1: Sequentially route all 5 insulated circuit leads (~4.4 s total)
    playConnectCircuit(onWireProgress, onComplete) {
        const wireDurations = [780, 820, 920, 780, 1100];
        let currentIdx = 0;

        const runNextWire = () => {
            if (currentIdx >= wireDurations.length) {
                onComplete?.();
                return;
            }
            const idx = currentIdx;
            this._addTween({
                duration: wireDurations[idx],
                onUpdate: (t) => {
                    onWireProgress?.(idx, easeInOutCubic(t));
                },
                onComplete: () => {
                    onWireProgress?.(idx, 1.0);
                    currentIdx += 1;
                    runNextWire();
                },
            });
        };

        runNextWire();
    }

    // STEP 2: Smooth damped Voltmeter needle rise to Open-Circuit EMF (0.00 -> 3.00 V, ~1.8 s)
    playMeasureOpenCircuitEMF(onVoltageUpdate, onComplete) {
        const targetEMF = 3.0;
        this._addTween({
            duration: 1850,
            onUpdate: (t) => {
                const val = Math.max(0, Math.min(3.15, targetEMF * easeMeterNeedle(t)));
                onVoltageUpdate?.(val);
            },
            onComplete: () => {
                onVoltageUpdate?.(targetEMF);
                onComplete?.();
            },
        });
    }

    // STEP 3 & Toggle: Pivot copper knife switch blade + contact spark + damped meter response (~1.7 s)
    playToggleSwitch(targetClosed, fromAngle, fromI, toI, fromV, toV, onUpdate, onComplete) {
        const toAngle = targetClosed ? 0.0 : 0.92;
        let sparkFired = false;

        this._addTween({
            duration: 1700,
            onUpdate: (t) => {
                // First 48% of duration moves the physical copper blade; remaining time settles the needles
                const bladeT = Math.min(1, t / 0.48);
                const angle = fromAngle + (toAngle - fromAngle) * easeInOutCubic(bladeT);

                const isClosedNow = targetClosed ? bladeT >= 0.88 : bladeT <= 0.18;

                if (targetClosed && !sparkFired && bladeT >= 0.88) {
                    sparkFired = true;
                    this.triggerContactSpark();
                }

                // Needles respond smoothly as soon as electrical contact changes
                let meterT = 0;
                if (targetClosed) {
                    meterT = bladeT >= 0.85 ? (t - 0.408) / 0.592 : 0;
                } else {
                    meterT = bladeT >= 0.15 ? (t - 0.072) / 0.928 : 0;
                }
                const mEase = easeMeterNeedle(Math.max(0, Math.min(1, meterT)));

                const liveI = Math.max(0, fromI + (toI - fromI) * mEase);
                const liveV = Math.max(0, fromV + (toV - fromV) * mEase);

                onUpdate?.(angle, isClosedNow, liveI, liveV);
            },
            onComplete: () => {
                onUpdate?.(toAngle, targetClosed, toI, toV);
                onComplete?.();
            },
        });
    }

    // STEP 4: Smoothly glide rheostat wiper carriage while live I & V adjust (~2.3 s)
    playSlideRheostat(fromFrac, toFrac, fromI, toI, fromV, toV, onUpdate, onComplete) {
        this._addTween({
            duration: 2300,
            onUpdate: (t) => {
                const glide = easeInOutCubic(t);
                const frac = fromFrac + (toFrac - fromFrac) * glide;

                // Slight damped follow on moving-coil meters for physical realism
                const meterT = Math.min(1, t * 1.05);
                const mEase = easeInOutCubic(meterT);
                const liveI = Math.max(0, fromI + (toI - fromI) * mEase);
                const liveV = Math.max(0, fromV + (toV - fromV) * mEase);

                onUpdate?.(frac, liveI, liveV);
            },
            onComplete: () => {
                onUpdate?.(toFrac, toI, toV);
                onComplete?.();
            },
        });
    }

    // STEP 5: Animate Best-Fit Line & Gradient Triangle on the 3D V–I Graph Plotter (~2.8 s)
    playPlotAnalysis(onProgress, onComplete) {
        this._addTween({
            duration: 2800,
            onUpdate: (t) => {
                onProgress?.(easeInOutCubic(t));
            },
            onComplete: () => {
                onProgress?.(1.0);
                onComplete?.();
            },
        });
    }

    // Per-frame render loop hook (drives active tweens, spark decay, and live current-flow beads)
    update() {
        const now = performance.now();
        const dt = Math.min(0.1, (now - this.lastFrameTime) / 1000);
        this.lastFrameTime = now;

        // 1. Advance active wall-clock tweens
        if (this.activeAnimations.length > 0) {
            const remaining = [];
            for (const tw of this.activeAnimations) {
                if (tw.cancelled) continue;
                const t = Math.min(1, (now - tw.startTime) / tw.duration);
                tw.onUpdate?.(t);
                if (t >= 1) {
                    tw.onComplete?.();
                } else {
                    remaining.push(tw);
                }
            }
            this.activeAnimations = remaining;
        }

        // 2. Decay Switch Contact Spark Flash
        if (this.sparkIntensity > 0.001) {
            this.sparkIntensity = Math.max(0, this.sparkIntensity - dt * 5.2);
            if (this.labScene?.sparkMesh) {
                this.labScene.sparkMesh.material.opacity = this.sparkIntensity * 0.95;
                const s = 0.65 + this.sparkIntensity * 0.85;
                this.labScene.sparkMesh.scale.set(s, s, s);
            }
            if (this.labScene?.sparkLight) {
                this.labScene.sparkLight.intensity = this.sparkIntensity * 2.4;
            }
        }

        // 3. Animate Conventional Current Flow Beads along Closed Series Circuit
        const snap = this.labScene?.getLatestSnapshot?.();
        const beads = this.labScene?.flowBeads;
        if (beads && beads.length > 0) {
            const isFlowing = Boolean(snap?.circuitWired && snap?.switchClosed && (snap?.currentA ?? 0) > 0.02);
            if (isFlowing) {
                // Bead velocity scales smoothly with live current I (0.20 A -> 1.00 A)
                const speed = 0.22 + (snap.currentA || 0) * 0.55;
                this.flowPhase = (this.flowPhase + dt * speed) % 1.0;

                for (const item of beads) {
                    item.mesh.visible = true;
                    const u = (item.offset + this.flowPhase) % 1.0;
                    item.curve.getPointAt(u, item.mesh.position);
                }
            } else {
                for (const item of beads) {
                    item.mesh.visible = false;
                }
            }
        }
    }
}

export function createFx(labScene) {
    return new ExperimentFx(labScene);
}

export default ExperimentFx;