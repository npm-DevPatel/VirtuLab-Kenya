// Wall-clock paced optical choreography & fine-focus animations for Exp 6 (Convex Lenses)
function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

// Smooth lab-student focusing curve: approaches target, rocks slightly past focus, settles crisp
function easeFocusRock(t) {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    const base = easeInOutCubic(t);
    const rock = Math.sin(t * Math.PI * 2.0) * (1 - t) * 0.11;
    return base + rock;
}

export class ExperimentFx {
    constructor(labScene) {
        this.labScene = labScene;
        this.activeAnimations = [];
        this.pulsePhase = 0;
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
    }

    // STEP 1: Slide white screen from defocused position into pinpoint parallel-ray focus (~3.4 s)
    playDistantFocus(fromScreenCm, targetScreenCm, onUpdate, onComplete) {
        this._addTween({
            duration: 3400,
            onUpdate: (t) => {
                const beamAlpha = Math.min(1.0, 0.72 + t * 0.28);
                const fCurve = easeFocusRock(t);
                const liveScreen = fromScreenCm + (targetScreenCm - fromScreenCm) * fCurve;
                onUpdate?.(liveScreen, beamAlpha);
            },
            onComplete: () => {
                onUpdate?.(targetScreenCm, 1.0);
                onComplete?.();
            },
        });
    }

    // STEP 2: Lift & mount cross-wire lamp at 0.0 cm, warm bulb, slide lens to u = 20.0 cm (~3.2 s)
    playSetupLampAndLens(
        fromLensCm,
        targetLensCm,
        fromScreenCm,
        targetScreenCm,
        onUpdate,
        onComplete
    ) {
        this._addTween({
            duration: 3200,
            onUpdate: (t) => {
                // Phase A (0 -> 0.42): Lift & seat ray-box lamp onto 0.0 cm mark on rail
                const mountT = easeInOutCubic(Math.min(1, t / 0.42));

                // Phase B (0.38 -> 0.68): Warm up cross-wire tungsten lamp
                const glowT =
                    t < 0.38 ? 0 : easeInOutCubic(Math.min(1, (t - 0.38) / 0.3));

                // Phase C (0.45 -> 1.0): Glide convex lens to u = 20.0 cm & pre-position screen
                const moveT =
                    t < 0.45 ? 0 : easeInOutCubic(Math.min(1, (t - 0.45) / 0.55));
                const liveLens = fromLensCm + (targetLensCm - fromLensCm) * moveT;
                const liveScreen = fromScreenCm + (targetScreenCm - fromScreenCm) * moveT;

                onUpdate?.(mountT, glowT, liveLens, liveScreen, t >= 0.42);
            },
            onComplete: () => {
                onUpdate?.(1.0, 1.0, targetLensCm, targetScreenCm, true);
                onComplete?.();
            },
        });
    }

    // STEP 3: Deliberate screen glide with realistic fine-focus settle onto inverted image (~3.0 s)
    playFocusScreen(fromScreenCm, targetScreenCm, onUpdate, onComplete) {
        this._addTween({
            duration: 3000,
            onUpdate: (t) => {
                const liveScreen =
                    fromScreenCm + (targetScreenCm - fromScreenCm) * easeFocusRock(t);
                onUpdate?.(liveScreen);
            },
            onComplete: () => {
                onUpdate?.(targetScreenCm);
                onComplete?.();
            },
        });
    }

    // STEP 4 & 6: First slide lens to new u (image defocuses), then refocus screen to new v (~3.8 s)
    playMoveLensAndFocus(
        fromLensCm,
        targetLensCm,
        fromScreenCm,
        targetScreenCm,
        onUpdate,
        onComplete
    ) {
        this._addTween({
            duration: 3800,
            onUpdate: (t) => {
                if (t < 0.4) {
                    const lt = easeInOutCubic(t / 0.4);
                    const liveLens = fromLensCm + (targetLensCm - fromLensCm) * lt;
                    onUpdate?.('lens', liveLens, fromScreenCm);
                } else {
                    const st = (t - 0.4) / 0.6;
                    const liveScreen =
                        fromScreenCm + (targetScreenCm - fromScreenCm) * easeFocusRock(st);
                    onUpdate?.('screen', targetLensCm, liveScreen);
                }
            },
            onComplete: () => {
                onUpdate?.('screen', targetLensCm, targetScreenCm);
                onComplete?.();
            },
        });
    }

    // Interactive Focus Inspection: Rock screen out of focus (+/- 11 cm) and back to sharp focus (~2.6 s)
    playFocusSweep(baseScreenCm, onUpdate, onComplete) {
        this._addTween({
            duration: 2600,
            onUpdate: (t) => {
                const offset = Math.sin(t * Math.PI * 2.0) * 11.0 * (1 - t * 0.25);
                const clamped = Math.max(25.0, Math.min(96.0, baseScreenCm + offset));
                onUpdate?.(clamped);
            },
            onComplete: () => {
                onUpdate?.(baseScreenCm);
                onComplete?.();
            },
        });
    }

    // STEP 5: Animate Best-Fit Line, Gradient Triangle & Axis Intercepts on 3D Plotter (~2.8 s)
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

    // Per-frame render loop hook (wall-clock tween stepping + gentle optical focal-point pulse)
    update() {
        const now = performance.now();
        const dt = Math.min(0.1, (now - this.lastFrameTime) / 1000);
        this.lastFrameTime = now;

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

        // Subtle breathing glow on focal point F & F' markers when rays are visible
        this.pulsePhase += dt * 2.6;
        const pulseScale = 0.92 + Math.sin(this.pulsePhase) * 0.14;
        if (this.labScene?.focalMarkerLeft) {
            this.labScene.focalMarkerLeft.scale.setScalar(pulseScale);
        }
        if (this.labScene?.focalMarkerRight) {
            this.labScene.focalMarkerRight.scale.setScalar(pulseScale);
        }
    }
}

export function createFx(labScene) {
    return new ExperimentFx(labScene);
}

export default ExperimentFx;