function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
}

function lerp(a, b, t) {
    return a + (b - a) * t;
}

export class ExperimentFx {
    constructor(labScene) {
        this.labScene = labScene;
        this.reset();
    }

    reset() {
        this.activeTask = null;
        this.lastTime = performance.now();
    }

    // STEP 1: Lift helical spring from bench tray, hook onto clamp & settle at l0 = 20.0 cm
    playMountSpring(state, onTick, onDone) {
        let hudAccum = 0;

        this.activeTask = {
            elapsed: 0,
            duration: 2.3,
            update: (dt) => {
                const task = this.activeTask;
                task.elapsed += dt;
                const t = Math.min(1, task.elapsed / task.duration);

                if (t < 0.72) {
                    const p = easeInOutCubic(t / 0.72);
                    state.mountProgress = p;
                    state.springMounted = false;
                    state.zeroMarkerVisible = false;
                } else {
                    // Hooked onto clamp: reveal green l0 = 20.0 cm flag & perform tiny settle bounce
                    const u = (t - 0.72) / 0.28;
                    state.mountProgress = 1.0;
                    state.springMounted = true;
                    state.zeroMarkerVisible = true;
                    const settleOffset = 0.8 * Math.exp(-5.5 * u) * Math.sin(16 * u);
                    state.currentPointerCm = state.L0_CM + settleOffset;
                }

                this.labScene.syncWithState(state.getSnapshot());
                hudAccum += dt;
                if (hudAccum >= 0.08) {
                    hudAccum = 0;
                    onTick?.();
                }

                if (t >= 1) {
                    state.mountProgress = 1.0;
                    state.springMounted = true;
                    state.zeroMarkerVisible = true;
                    state.currentPointerCm = state.L0_CM;
                    this.activeTask = null;
                    onDone?.();
                }
            },
        };
    }

    // STEP 2 & STEP 3: Fly 100 g slotted mass onto hanger, then oscillate at ω = √(k / m) until damped
    playAddSlottedMass(state, massIndex, load, onTick, onDone) {
        const startPeg = this.labScene.rackPegWorldPositions[massIndex] || {
            x: -0.02,
            y: 0.525,
            z: 0.25,
        };
        const prevPointerCm = state.equilibriumPointerCm;
        const targetPointerCm = load.pointerCm;
        const totalMassKg = load.massKg; // 0.1 .. 0.5 kg
        const omega = Math.sqrt(state.TRUE_K / totalMassKg); // 15.81 rad/s (100g) -> 7.07 rad/s (500g)

        let seated = false;
        let hudAccum = 0;

        this.activeTask = {
            elapsed: 0,
            duration: 2.55,
            update: (dt) => {
                const task = this.activeTask;
                task.elapsed += dt;
                const t = Math.min(1, task.elapsed / task.duration);

                const curPointerWorldY = this.labScene.cmToWorldY(state.currentPointerCm);
                const stackTargetY =
                    curPointerWorldY -
                    this.labScene.HANGER_DISC_OFFSET +
                    0.003 +
                    (massIndex + 0.5) * this.labScene.MASS_HEIGHT;

                if (t < 0.48) {
                    // Phase 1: Lift slotted mass from bench rack peg & slide onto hanger stem
                    const p = easeInOutCubic(t / 0.48);
                    const arcLift = Math.sin(p * Math.PI) * 0.11;
                    state.flyingMass = {
                        index: massIndex,
                        x: lerp(startPeg.x, this.labScene.SPRING_X, p),
                        y: lerp(startPeg.y, stackTargetY, p) + arcLift,
                        z: lerp(startPeg.z, this.labScene.SPRING_Z, p),
                        rotZ: Math.sin(p * Math.PI) * 0.22,
                    };
                } else {
                    // Phase 2: Seat mass onto hanger & simulate damped harmonic bounce around new equilibrium
                    if (!seated) {
                        seated = true;
                        state.flyingMass = null;
                        state.attachedMassCount = massIndex + 1;
                        state.currentForceN = load.forceN;
                        state.equilibriumPointerCm = targetPointerCm;
                        state.isBouncing = true;
                    }

                    const bounceTime = (t - 0.48) * task.duration;
                    const u = (t - 0.48) / 0.52;
                    // Starts at previous height (-4.0 cm relative to new equilibrium) and damps cleanly
                    const initialDispCm = prevPointerCm - targetPointerCm; // -4.0 cm
                    const envelope = Math.exp(-4.2 * u) * (1 - u * u);
                    state.currentPointerCm =
                        targetPointerCm + initialDispCm * envelope * Math.cos(omega * bounceTime);
                }

                this.labScene.syncWithState(state.getSnapshot());
                hudAccum += dt;
                if (hudAccum >= 0.075) {
                    hudAccum = 0;
                    onTick?.();
                }

                if (t >= 1) {
                    state.flyingMass = null;
                    state.isBouncing = false;
                    state.attachedMassCount = massIndex + 1;
                    state.currentForceN = load.forceN;
                    state.equilibriumPointerCm = targetPointerCm;
                    state.currentPointerCm = targetPointerCm;
                    this.activeTask = null;
                    onDone?.();
                }
            },
        };
    }

    // Interactive Action: Gently pluck the loaded spring and observe damped SHM at ω = √(k / m)
    playPluckSpring(state, onTick, onDone) {
        const eqCm = state.equilibriumPointerCm;
        const effMassKg = Math.max(0.05, state.attachedMassCount * 0.1);
        const omega = Math.sqrt(state.TRUE_K / effMassKg);
        const pullAmpCm = 2.4;
        let hudAccum = 0;

        this.activeTask = {
            elapsed: 0,
            duration: 2.3,
            update: (dt) => {
                const task = this.activeTask;
                task.elapsed += dt;
                const t = Math.min(1, task.elapsed / task.duration);

                state.isBouncing = true;

                if (t < 0.22) {
                    // Gently pull downward by 2.4 cm
                    const p = easeOutCubic(t / 0.22);
                    state.currentPointerCm = eqCm + pullAmpCm * p;
                } else {
                    // Release into underdamped simple harmonic oscillation
                    const oscTime = (t - 0.22) * task.duration;
                    const u = (t - 0.22) / 0.78;
                    const envelope = Math.exp(-3.4 * u) * (1 - u * u);
                    state.currentPointerCm = eqCm + pullAmpCm * envelope * Math.cos(omega * oscTime);
                }

                this.labScene.syncWithState(state.getSnapshot());
                hudAccum += dt;
                if (hudAccum >= 0.075) {
                    hudAccum = 0;
                    onTick?.();
                }

                if (t >= 1) {
                    state.isBouncing = false;
                    state.currentPointerCm = eqCm;
                    this.activeTask = null;
                    onDone?.();
                }
            },
        };
    }

    // STEP 4: Unload all 5 masses back to bench rack & verify spring recoils cleanly to l0 = 20.0 cm
    playUnloadAllMasses(state, onTick, onDone) {
        const totalToUnload = state.attachedMassCount; // normally 5
        const startPointerCm = state.currentPointerCm; // 40.0 cm
        let hudAccum = 0;

        this.activeTask = {
            elapsed: 0,
            duration: 2.8,
            update: (dt) => {
                const task = this.activeTask;
                task.elapsed += dt;
                const t = Math.min(1, task.elapsed / task.duration);

                if (t < 0.78 && totalToUnload > 0) {
                    // Sequential removal of top-most mass (index 4 -> 0) over 0..0.78
                    const scaled = (t / 0.78) * totalToUnload;
                    const stepIdx = Math.min(totalToUnload - 1, Math.floor(scaled));
                    const localP = easeInOutCubic(scaled - stepIdx);
                    const massIndex = totalToUnload - 1 - stepIdx; // 4 down to 0

                    // Remaining count on hanger drops as soon as massIndex lifts off
                    const remaining = massIndex;
                    state.attachedMassCount = remaining;
                    state.currentForceN = remaining * 1.0;
                    const targetEq = state.L0_CM + remaining * 4.0;
                    state.equilibriumPointerCm = targetEq;
                    state.currentPointerCm = lerp(targetEq + 4.0, targetEq, localP);

                    const curPointerWorldY = this.labScene.cmToWorldY(state.currentPointerCm);
                    const fromY =
                        curPointerWorldY -
                        this.labScene.HANGER_DISC_OFFSET +
                        0.003 +
                        (massIndex + 0.5) * this.labScene.MASS_HEIGHT;

                    const destPeg = this.labScene.rackPegWorldPositions[massIndex] || {
                        x: -0.02,
                        y: 0.525,
                        z: 0.25,
                    };

                    state.flyingMass = {
                        index: massIndex,
                        x: lerp(this.labScene.SPRING_X, destPeg.x, localP),
                        y: lerp(fromY, destPeg.y, localP) + Math.sin(localP * Math.PI) * 0.09,
                        z: lerp(this.labScene.SPRING_Z, destPeg.z, localP),
                        rotZ: -Math.sin(localP * Math.PI) * 0.2,
                    };
                } else {
                    // All masses returned to rack: light unloaded spring snaps & settles right at l0 = 20.0 cm
                    state.flyingMass = null;
                    state.attachedMassCount = 0;
                    state.currentForceN = 0.0;
                    state.equilibriumPointerCm = state.L0_CM;

                    const u = (t - 0.78) / 0.22;
                    const recoilTime = u * 0.62;
                    const unloadedOmega = Math.sqrt(state.TRUE_K / 0.04); // fast light-spring recoil
                    const recoilAmp = Math.min(2.2, Math.abs(startPointerCm - state.L0_CM) * 0.11);
                    state.currentPointerCm =
                        state.L0_CM +
                        recoilAmp * Math.exp(-5.0 * u) * (1 - u) * Math.cos(unloadedOmega * recoilTime);
                }

                this.labScene.syncWithState(state.getSnapshot());
                hudAccum += dt;
                if (hudAccum >= 0.075) {
                    hudAccum = 0;
                    onTick?.();
                }

                if (t >= 1) {
                    state.flyingMass = null;
                    state.attachedMassCount = 0;
                    state.currentForceN = 0.0;
                    state.equilibriumPointerCm = state.L0_CM;
                    state.currentPointerCm = state.L0_CM;
                    state.isBouncing = false;
                    this.activeTask = null;
                    onDone?.();
                }
            },
        };
    }

    // STEP 5: Draw Best-Fit Line through Origin (0..0.52) & KCSE Gradient Triangle (0.52..1.0)
    playGraphBestFit(state, onTick, onDone) {
        this.activeTask = {
            elapsed: 0,
            duration: 2.7,
            update: (dt) => {
                const task = this.activeTask;
                task.elapsed += dt;
                const t = Math.min(1, task.elapsed / task.duration);

                if (t < 0.52) {
                    state.graphLineProgress = easeInOutCubic(t / 0.52);
                    state.graphTriangleProgress = 0.0;
                } else {
                    state.graphLineProgress = 1.0;
                    state.graphTriangleProgress = easeInOutCubic((t - 0.52) / 0.48);
                }

                this.labScene.syncWithState(state.getSnapshot());

                if (t >= 1) {
                    state.graphLineProgress = 1.0;
                    state.graphTriangleProgress = 1.0;
                    this.activeTask = null;
                    onDone?.();
                }
            },
        };
    }

    // STEP 6: Shade Elastic Potential Energy Area (Ep = ½Fe) & Reveal k = 25.0 N/m
    playComputeConstant(state, onTick, onDone) {
        this.activeTask = {
            elapsed: 0,
            duration: 2.1,
            update: (dt) => {
                const task = this.activeTask;
                task.elapsed += dt;
                const t = Math.min(1, task.elapsed / task.duration);

                state.energyShadeProgress = easeInOutCubic(Math.min(1, t / 0.65));
                if (t > 0.42) {
                    state.constantRevealed = true;
                }
                state.celebrationGlow = Math.sin(t * Math.PI);

                this.labScene.syncWithState(state.getSnapshot());

                if (t >= 1) {
                    state.energyShadeProgress = 1.0;
                    state.constantRevealed = true;
                    state.celebrationGlow = 0.0;
                    this.activeTask = null;
                    onDone?.();
                }
            },
        };
    }

    // Per-frame tick called by LabShell animation loop
    update() {
        const now = performance.now();
        const dt = Math.min((now - this.lastTime) / 1000, 0.05);
        this.lastTime = now;

        if (this.activeTask) {
            this.activeTask.update(dt);
        }
    }
}

export default ExperimentFx;