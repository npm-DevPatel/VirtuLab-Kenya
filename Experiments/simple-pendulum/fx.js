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

        // Live free-swinging Simple Harmonic Motion physics
        this.shmActive = false;
        this.shmStateRef = null;
        this.shmPhase = 0; // radians
        this.shmAmplitude = (10 * Math.PI) / 180; // 10 degrees in radians
        this.shmLengthM = 0.40;
        this.prevSin = 0;
        this.fiducialFlash = 0;

        // Reset unmounted bob back to bench tray
        if (this.labScene?.unmountedBob) {
            this.labScene.unmountedBob.position.set(
                0.05,
                this.labScene.BENCH_Y + 0.012 + this.labScene.BOB_RADIUS,
                0.22
            );
        }
    }

    // STEP 1: Smoothly lift brass bob from bench tray, clamp thread at 40.0 cm, glide set-square & place fiducial pin
    playMountPendulum(state, onTick, onDone) {
        this.shmActive = false;
        const startX = 0.05;
        const startY = this.labScene.BENCH_Y + 0.012 + this.labScene.BOB_RADIUS;
        const startZ = 0.22;
        const targetX = this.labScene.PIVOT_X;
        const targetY = this.labScene.PIVOT_Y - 0.40;
        const targetZ = this.labScene.PIVOT_Z;

        this.activeTask = {
            type: 'mount',
            elapsed: 0,
            duration: 3.1,
            state,
            onTick,
            onDone,
            update: (dt) => {
                const task = this.activeTask;
                task.elapsed += dt;
                const t = Math.min(1, task.elapsed / task.duration);

                // Phase 1 (0.0 -> 0.52): Lift bob from tray along graceful arc up to L = 0.40 m
                if (t < 0.52) {
                    const p = easeInOutCubic(t / 0.52);
                    const arcLift = Math.sin(p * Math.PI) * 0.12;
                    this.labScene.unmountedBob.position.set(
                        lerp(startX, targetX, p),
                        lerp(startY, targetY, p) + arcLift,
                        lerp(startZ, targetZ, p)
                    );
                    state.corkOpen = 1.0;
                    state.isMounted = false;
                } else if (t < 0.72) {
                    // Phase 2 (0.52 -> 0.72): Mount thread & tighten split-cork clamp
                    const p = easeInOutCubic((t - 0.52) / 0.20);
                    state.isMounted = true;
                    state.currentLengthM = 0.40;
                    state.bobAngleRad = 0;
                    state.corkOpen = lerp(1.0, 0.0, p);
                    state.fiducialVisible = p > 0.4;
                } else {
                    // Phase 3 (0.72 -> 1.0): Glide transparent acrylic set-square smoothly down from top to 40.0 cm
                    const p = easeOutCubic((t - 0.72) / 0.28);
                    state.isMounted = true;
                    state.corkOpen = 0.0;
                    state.fiducialVisible = true;
                    state.setSquareVisible = true;
                    state.setSquareLengthM = lerp(0.12, 0.40, p);
                }

                this.labScene.syncWithState(state.getSnapshot());

                if (t >= 1) {
                    this.activeTask = null;
                    onDone?.();
                }
            },
        };
    }

    // STEP 2 / Re-displace: Smoothly pull bob out to +10.0°, pause to inspect protractor, then release into SHM
    playDisplaceAndRelease(state, onTick, onDone) {
        this.shmActive = false;
        const startAngle = state.bobAngleRad || 0;
        const targetAngle = (10 * Math.PI) / 180; // +10 degrees

        this.activeTask = {
            type: 'displace',
            elapsed: 0,
            duration: 2.1,
            state,
            onTick,
            onDone,
            update: (dt) => {
                const task = this.activeTask;
                task.elapsed += dt;
                const t = Math.min(1, task.elapsed / task.duration);

                if (t < 0.65) {
                    // Smooth pull out to +10°
                    const p = easeInOutCubic(t / 0.65);
                    state.bobAngleRad = lerp(startAngle, targetAngle, p);
                } else {
                    // Hold steadily at +10° so student sees protractor alignment
                    state.bobAngleRad = targetAngle;
                }

                this.labScene.syncWithState(state.getSnapshot());

                if (t >= 1) {
                    this.activeTask = null;
                    // Release cleanly into live real-time SHM starting at θ = +10° (phase = π/2 for sin, or cos(0) = 1)
                    this.shmStateRef = state;
                    this.shmLengthM = state.currentLengthM;
                    this.shmAmplitude = targetAngle;
                    this.shmPhase = Math.PI / 2; // sin(π/2) = +1 -> θ = +10°
                    this.prevSin = 1;
                    this.shmActive = true;
                    onDone?.();
                }
            },
        };
    }

    // STEP 3 & 4B: Realistic 20-Oscillation Digital Stopwatch Run (1x real -> 4.5x time-lapse -> 1x real finish)
    playTimingRun(state, trial, onTick, onDone) {
        this.shmActive = false;

        const targetT20 = trial.t20; // exact KCSE 20-oscillation time
        const truePeriod = targetT20 / 20;
        const omega = (2 * Math.PI) / truePeriod; // rad/s
        const amp = (10 * Math.PI) / 180;

        let simElapsed = 0; // simulated stopwatch seconds (0 -> t20)
        let hudSyncAccum = 0;
        let lastCount = 0;
        let started = false;
        let finishHold = 0;

        // Start smoothly from right-going equilibrium crossing (phase = 0, sin(0) = 0, cos(0) > 0)
        // First take a brief 0.55 s lead-in swing into crossing 0 so stopwatch starts right at the fiducial pin
        let leadPhase = -Math.PI * 0.72;

        this.activeTask = {
            type: 'timing',
            update: (dt) => {
                if (!started) {
                    leadPhase += omega * dt;
                    state.bobAngleRad = amp * Math.sin(leadPhase);
                    state.stopwatchBtnPress = { start: 0, stop: 0 };

                    if (leadPhase >= 0) {
                        started = true;
                        simElapsed = 0;
                        state.stopwatchBtnPress = { start: 1, stop: 0 };
                        this.fiducialFlash = 1.0;
                        state.fiducialFlash = 1.0;
                        onTick?.();
                    }
                    this.labScene.syncWithState(state.getSnapshot());
                    return;
                }

                // Compute current oscillation progress (0.0 -> 20.0)
                const oscFloat = simElapsed / truePeriod;

                if (oscFloat < 20.0) {
                    // Smooth speed profile:
                    // Osc 0..2.5: 1.0x real time (feel true physical period)
                    // Osc 2.5..4.0: smoothly ramp 1.0x -> 4.5x
                    // Osc 4.0..17.5: 4.5x time-lapse
                    // Osc 17.5..18.8: smoothly ease 4.5x -> 1.0x
                    // Osc 18.8..20.0: 1.0x real time for crisp stop at count 20!
                    let speed = 1.0;
                    if (oscFloat >= 2.5 && oscFloat < 4.0) {
                        speed = lerp(1.0, 4.5, easeInOutCubic((oscFloat - 2.5) / 1.5));
                    } else if (oscFloat >= 4.0 && oscFloat < 17.5) {
                        speed = 4.5;
                    } else if (oscFloat >= 17.5 && oscFloat < 18.8) {
                        speed = lerp(4.5, 1.0, easeInOutCubic((oscFloat - 17.5) / 1.3));
                    }

                    state.timeScale = speed;
                    const prevOscInt = Math.floor(oscFloat);
                    simElapsed = Math.min(targetT20, simElapsed + dt * speed);
                    const newOscFloat = simElapsed / truePeriod;
                    const newOscInt = Math.min(20, Math.floor(newOscFloat));

                    // Release start button smoothly after 0.25s
                    state.stopwatchBtnPress.start = Math.max(0, state.stopwatchBtnPress.start - dt * 4);

                    // Flash fiducial pin on every full rightward equilibrium crossing
                    if (newOscInt > lastCount) {
                        lastCount = newOscInt;
                        this.fiducialFlash = 1.0;
                    }
                    this.fiducialFlash = Math.max(0, this.fiducialFlash - dt * 3.8);
                    state.fiducialFlash = this.fiducialFlash;

                    // Update bob SHM angle
                    const phase = omega * simElapsed;
                    // Very subtle realistic damping over 20 swings (10° -> 9.2°)
                    const liveAmp = amp * (1 - 0.08 * (newOscFloat / 20));
                    state.bobAngleRad = liveAmp * Math.sin(phase);
                    state.stopwatchElapsed = simElapsed;
                    state.oscillationCount = newOscInt;

                    this.labScene.syncWithState(state.getSnapshot());

                    hudSyncAccum += dt;
                    if (hudSyncAccum >= 0.085 || newOscInt !== prevOscInt) {
                        hudSyncAccum = 0;
                        onTick?.();
                    }
                } else {
                    // Hit exactly 20 oscillations -> depress red STOP button & hold 0.65 s so student sees exact reading
                    if (finishHold === 0) {
                        state.stopwatchElapsed = targetT20;
                        state.oscillationCount = 20;
                        state.timeScale = 1.0;
                        state.stopwatchRunning = false;
                        state.stopwatchBtnPress = { start: 0, stop: 1 };
                        this.fiducialFlash = 1.0;
                        state.fiducialFlash = 1.0;
                        onTick?.();
                    }

                    finishHold += dt;
                    state.stopwatchBtnPress.stop = Math.max(0, 1 - finishHold * 2.5);
                    this.fiducialFlash = Math.max(0, this.fiducialFlash - dt * 2.5);
                    state.fiducialFlash = this.fiducialFlash;

                    // Keep bob gently continuing past equilibrium after stopping stopwatch
                    const continuePhase = omega * (targetT20 + finishHold);
                    state.bobAngleRad = amp * 0.92 * Math.sin(continuePhase);
                    this.labScene.syncWithState(state.getSnapshot());

                    if (finishHold >= 0.70) {
                        this.activeTask = null;
                        // Hand off smoothly back to continuous free-swinging SHM
                        this.shmStateRef = state;
                        this.shmLengthM = trial.L;
                        this.shmAmplitude = amp * 0.92;
                        this.shmPhase = continuePhase;
                        this.prevSin = Math.sin(continuePhase);
                        this.shmActive = true;
                        onDone?.();
                    }
                }
            },
        };
    }

    // STEP 4A: Damp bob, loosen split cork, feed thread smoothly to new length L, glide set-square, displace 10° & release
    playAdjustLength(state, newLengthM, onTick, onDone) {
        this.shmActive = false;
        const oldLengthM = state.currentLengthM;
        const oldAngle = state.bobAngleRad || 0;
        const targetAngle = (10 * Math.PI) / 180;

        this.activeTask = {
            type: 'adjustLength',
            elapsed: 0,
            duration: 3.4,
            update: (dt) => {
                const task = this.activeTask;
                task.elapsed += dt;
                const t = Math.min(1, task.elapsed / task.duration);

                if (t < 0.22) {
                    // Phase 1: Bring bob smoothly to vertical rest & open split cork
                    const p = easeInOutCubic(t / 0.22);
                    state.bobAngleRad = lerp(oldAngle, 0, p);
                    state.corkOpen = lerp(0.0, 0.85, p);
                } else if (t < 0.62) {
                    // Phase 2: Feed thread through cork & glide set-square synchronously to new length
                    const p = easeInOutCubic((t - 0.22) / 0.40);
                    const curL = lerp(oldLengthM, newLengthM, p);
                    state.currentLengthM = curL;
                    state.setSquareLengthM = curL;
                    state.bobAngleRad = 0;
                    state.corkOpen = 0.85;
                } else if (t < 0.74) {
                    // Phase 3: Re-clamp split cork tightly
                    const p = easeInOutCubic((t - 0.62) / 0.12);
                    state.currentLengthM = newLengthM;
                    state.setSquareLengthM = newLengthM;
                    state.corkOpen = lerp(0.85, 0.0, p);
                } else if (t < 0.92) {
                    // Phase 4: Displace smoothly to +10°
                    const p = easeInOutCubic((t - 0.74) / 0.18);
                    state.bobAngleRad = lerp(0, targetAngle, p);
                    state.corkOpen = 0.0;
                } else {
                    // Brief steady hold at +10° before release
                    state.bobAngleRad = targetAngle;
                }

                this.labScene.syncWithState(state.getSnapshot());

                if (t >= 1) {
                    this.activeTask = null;
                    this.shmStateRef = state;
                    this.shmLengthM = newLengthM;
                    this.shmAmplitude = targetAngle;
                    this.shmPhase = Math.PI / 2;
                    this.prevSin = 1;
                    this.shmActive = true;
                    onDone?.();
                }
            },
        };
    }

    // STEP 5: Calmly draw Best-Fit Line (0..0.55) then KCSE Gradient Triangle (0.55..1.0)
    playGraphBestFit(state, onTick, onDone) {
        this.activeTask = {
            type: 'graphFit',
            elapsed: 0,
            duration: 3.0,
            update: (dt) => {
                const task = this.activeTask;
                task.elapsed += dt;
                const t = Math.min(1, task.elapsed / task.duration);

                if (t < 0.52) {
                    state.graphLineProgress = easeInOutCubic(t / 0.52);
                    state.graphTriangleProgress = 0;
                } else {
                    state.graphLineProgress = 1.0;
                    state.graphTriangleProgress = easeInOutCubic((t - 0.52) / 0.48);
                }

                this.labScene.syncWithState(state.getSnapshot());

                if (t >= 1) {
                    this.activeTask = null;
                    onDone?.();
                }
            },
        };
    }

    // STEP 6: Reveal g = 9.81 m/s² result card with gentle golden celebration pulse
    playComputeGravity(state, onTick, onDone) {
        this.activeTask = {
            type: 'computeG',
            elapsed: 0,
            duration: 1.9,
            update: (dt) => {
                const task = this.activeTask;
                task.elapsed += dt;
                const t = Math.min(1, task.elapsed / task.duration);

                if (t > 0.35) {
                    state.gravityRevealed = true;
                }
                state.celebrationGlow = Math.sin(t * Math.PI);
                this.labScene.syncWithState(state.getSnapshot());

                if (t >= 1) {
                    state.celebrationGlow = 0;
                    state.gravityRevealed = true;
                    this.activeTask = null;
                    onDone?.();
                }
            },
        };
    }

    // Main per-frame update called from LabShell.js requestAnimationFrame loop
    update() {
        const now = performance.now();
        const dt = Math.min((now - this.lastTime) / 1000, 0.05);
        this.lastTime = now;

        if (this.activeTask) {
            this.activeTask.update(dt);
            return;
        }

        // Continuous background Simple Harmonic Motion when swinging freely between steps
        if (this.shmActive && this.shmStateRef) {
            const state = this.shmStateRef;
            const L = Math.max(0.2, state.currentLengthM || this.shmLengthM);
            const omega = Math.sqrt(9.81 / L);
            this.shmPhase += omega * dt;

            // Gentle realistic air-resistance damping, keeping a minimal visible sway so lab stays alive
            this.shmAmplitude = Math.max((4.5 * Math.PI) / 180, this.shmAmplitude * (1 - 0.012 * dt));

            const s = Math.sin(this.shmPhase);
            state.bobAngleRad = this.shmAmplitude * s;

            // Subtle fiducial flash on rightward equilibrium crossing
            if (this.prevSin < 0 && s >= 0) {
                this.fiducialFlash = 0.65;
            }
            this.prevSin = s;
            this.fiducialFlash = Math.max(0, this.fiducialFlash - dt * 3.0);
            state.fiducialFlash = this.fiducialFlash;

            this.labScene.syncWithState(state.getSnapshot());
        }
    }
}

export default ExperimentFx;