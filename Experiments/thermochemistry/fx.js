import * as THREE from 'three';

function easeInOutCubic(t) {
    const c = Math.max(0, Math.min(1, t));
    return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function easeOutQuad(t) {
    const c = Math.max(0, Math.min(1, t));
    return 1 - (1 - c) * (1 - c);
}

export class ExperimentFx {
    constructor(labScene) {
        this.labScene = labScene;
        this.scene = labScene.scene;
        this.refs = labScene.refs;

        // Wall-clock driven animation tasks (frame-rate independent!)
        this.tasks = [];
        this.lastTime = performance.now();

        // Active continuous particle systems
        this.fallingGranules = [];
        this.heatWisps = [];
        this.steamIntensity = 0.0;
        this.steamSpawnAccum = 0;

        // Blue Liquid Pour Stream (used in Step 1)
        const streamGeo = new THREE.CylinderGeometry(0.0038, 0.0026, 0.16, 12);
        const streamMat = new THREE.MeshPhysicalMaterial({
            color: 0x0ea5e9,
            transparent: true,
            opacity: 0.78,
            roughness: 0.08,
        });
        this.pourStream = new THREE.Mesh(streamGeo, streamMat);
        this.pourStream.visible = false;
        this.scene.add(this.pourStream);

        // Expanding Surface Ripple Ring inside Calorimeter
        const rippleGeo = new THREE.RingGeometry(0.008, 0.014, 24);
        const rippleMat = new THREE.MeshBasicMaterial({
            color: 0xe0f2fe,
            transparent: true,
            opacity: 0.0,
            side: THREE.DoubleSide,
        });
        this.rippleRing = new THREE.Mesh(rippleGeo, rippleMat);
        this.rippleRing.rotation.x = -Math.PI / 2;
        this.rippleRing.visible = false;
        this.scene.add(this.rippleRing);
        this.ripplePhase = 0;
        this.rippleActive = false;

        // Shared Particle Geometries / Materials
        this.granuleGeo = new THREE.DodecahedronGeometry(0.0026, 0);
        this.granuleMat = new THREE.MeshStandardMaterial({
            color: 0x71717a,
            metalness: 0.72,
            roughness: 0.4,
        });

        this.wispGeo = new THREE.SphereGeometry(0.011, 10, 10);
    }

    cancelAll() {
        this.tasks = [];
        this.pourStream.visible = false;
        this.rippleActive = false;
        this.rippleRing.visible = false;
        this.steamIntensity = 0.0;

        this.fallingGranules.forEach((g) => this.scene.remove(g.mesh));
        this.fallingGranules = [];

        this.heatWisps.forEach((w) => {
            this.scene.remove(w.mesh);
            w.mesh.material.dispose();
        });
        this.heatWisps = [];
    }

    // Push a timed sequential animation step onto the real-time runner
    runSequence(steps, onComplete) {
        let idx = 0;

        const launchNext = () => {
            if (idx >= steps.length) {
                if (onComplete) onComplete();
                return;
            }
            const step = steps[idx++];
            const durationMs = Math.max(16, step.durationMs || 1000);
            const startTime = performance.now();
            if (step.onStart) step.onStart();

            this.tasks.push({
                startTime,
                durationMs,
                onUpdate: step.onUpdate,
                onDone: () => {
                    if (step.onEnd) step.onEnd();
                    launchNext();
                },
            });
        };

        launchNext();
    }

    spawnZincGranule(originX, originY, originZ) {
        const mesh = new THREE.Mesh(this.granuleGeo, this.granuleMat);
        mesh.position.set(
            originX + (Math.random() - 0.5) * 0.014,
            originY,
            originZ + (Math.random() - 0.5) * 0.014
        );
        mesh.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
        this.scene.add(mesh);

        this.fallingGranules.push({
            mesh,
            vy: -0.05 - Math.random() * 0.06,
            floorY: this.refs.BENCH_Y + 0.055,
            inLiquid: false,
            life: 0,
        });
    }

    spawnHeatWisp() {
        const { caloX, caloZ, BENCH_Y } = this.refs;
        const mat = new THREE.MeshBasicMaterial({
            color: 0xf8fafc,
            transparent: true,
            opacity: 0.22 * this.steamIntensity,
            depthWrite: false,
        });
        const mesh = new THREE.Mesh(this.wispGeo, mat);
        mesh.position.set(
            caloX + (Math.random() - 0.5) * 0.045,
            BENCH_Y + 0.165,
            caloZ + (Math.random() - 0.5) * 0.045
        );
        mesh.scale.setScalar(0.6 + Math.random() * 0.5);
        this.scene.add(mesh);

        this.heatWisps.push({
            mesh,
            vx: (Math.random() - 0.5) * 0.018,
            vy: 0.042 + Math.random() * 0.024,
            vz: (Math.random() - 0.5) * 0.018,
            age: 0,
            maxAge: 2.4 + Math.random() * 1.0,
        });
    }

    // ============================================================================
    // STEP 1: DELIBERATE POUR OF 50.0 cm³ OF 0.5M CuSO4(aq) (~7.8 seconds total)
    // ============================================================================
    playPourCuSO4(onProgress, onDone) {
        const { cylinderGroup, cylHomePos, caloX, caloZ, BENCH_Y } = this.refs;

        const liftPos = new THREE.Vector3(cylHomePos.x, BENCH_Y + 0.24, cylHomePos.z);
        const overCaloPos = new THREE.Vector3(caloX - 0.145, BENCH_Y + 0.255, caloZ);
        const startPos = cylinderGroup.position.clone();

        this.runSequence(
            [
                // 1. Lift cylinder slowly off bench
                {
                    durationMs: 1150,
                    onUpdate: (t) => {
                        const e = easeInOutCubic(t);
                        cylinderGroup.position.lerpVectors(startPos, liftPos, e);
                    },
                },
                // 2. Glide smoothly across to calorimeter lip
                {
                    durationMs: 1300,
                    onUpdate: (t) => {
                        const e = easeInOutCubic(t);
                        cylinderGroup.position.lerpVectors(liftPos, overCaloPos, e);
                    },
                },
                // 3. Gently tilt cylinder to pouring angle
                {
                    durationMs: 950,
                    onUpdate: (t) => {
                        const e = easeInOutCubic(t);
                        cylinderGroup.rotation.z = -1.68 * e;
                    },
                },
                // 4. Steady 2.6-second translucent blue pour into calorimeter
                {
                    durationMs: 2600,
                    onStart: () => {
                        this.pourStream.position.set(caloX - 0.012, BENCH_Y + 0.165, caloZ);
                        this.pourStream.visible = true;
                        this.rippleActive = true;
                        this.rippleRing.visible = true;
                    },
                    onUpdate: (t) => {
                        const e = easeInOutCubic(t);
                        cylinderGroup.rotation.z = -1.68 - 0.24 * e;
                        const streamTop = BENCH_Y + 0.245;
                        const liquidSurf = BENCH_Y + 0.03 + 0.088 * e;
                        const streamH = Math.max(0.04, streamTop - liquidSurf);
                        this.pourStream.scale.y = streamH / 0.16;
                        this.pourStream.position.y = liquidSurf + streamH / 2;
                        this.rippleRing.position.set(caloX - 0.012, liquidSurf + 0.002, caloZ);

                        if (onProgress) onProgress(e);
                    },
                    onEnd: () => {
                        this.pourStream.visible = false;
                        this.rippleActive = false;
                        this.rippleRing.visible = false;
                    },
                },
                // 5. Straighten cylinder upright
                {
                    durationMs: 850,
                    onUpdate: (t) => {
                        const e = easeInOutCubic(t);
                        cylinderGroup.rotation.z = -1.92 * (1 - e);
                    },
                },
                // 6. Glide back & set gently onto bench
                {
                    durationMs: 1350,
                    onUpdate: (t) => {
                        const e = easeInOutCubic(t);
                        cylinderGroup.position.lerpVectors(overCaloPos, cylHomePos, e);
                    },
                },
            ],
            onDone
        );
    }

    // ============================================================================
    // STEP 2: LOWER THERMOMETER, PLACE LID & STIR FOR BASELINE T1 (~6.2 seconds)
    // ============================================================================
    playLowerThermometerAndBaseline(onPhase, onDone) {
        const {
            thermHolderGroup,
            thermRaisedY,
            thermImmersedY,
            lidGroup,
            lidRestPos,
            lidClosedPos,
            stirrerGroup,
            stirrerHomePos,
            stirrerHomeRot,
            caloX,
            caloZ,
            BENCH_Y,
        } = this.refs;

        const stirrerReadyPos = new THREE.Vector3(caloX + 0.022, BENCH_Y + 0.24, caloZ + 0.012);
        const stirrerCupPos = new THREE.Vector3(caloX + 0.022, BENCH_Y + 0.145, caloZ + 0.012);

        this.runSequence(
            [
                // 1. Place insulating slotted lid gently over calorimeter cup
                {
                    durationMs: 1200,
                    onUpdate: (t) => {
                        const e = easeInOutCubic(t);
                        const arcY = Math.sin(t * Math.PI) * 0.09;
                        lidGroup.position.lerpVectors(lidRestPos, lidClosedPos, e);
                        lidGroup.position.y += arcY;
                    },
                },
                // 2. Smoothly lower retort clamp & thermometer into blue CuSO4(aq)
                {
                    durationMs: 1550,
                    onUpdate: (t) => {
                        const e = easeInOutCubic(t);
                        thermHolderGroup.position.y =
                            thermRaisedY + (thermImmersedY - thermRaisedY) * e;
                    },
                    onEnd: () => {
                        if (onPhase) onPhase('immersed');
                    },
                },
                // 3. Bring glass stirring rod into the calorimeter slot
                {
                    durationMs: 1250,
                    onUpdate: (t) => {
                        const e = easeInOutCubic(t);
                        const midPos = new THREE.Vector3().lerpVectors(stirrerHomePos, stirrerReadyPos, Math.min(1, e * 1.4));
                        if (t < 0.65) {
                            stirrerGroup.position.copy(midPos);
                        } else {
                            const sub = easeInOutCubic((t - 0.65) / 0.35);
                            stirrerGroup.position.lerpVectors(stirrerReadyPos, stirrerCupPos, sub);
                        }
                        stirrerGroup.rotation.z = stirrerHomeRot.z * (1 - e) - 0.08 * e;
                        stirrerGroup.rotation.y = stirrerHomeRot.y * (1 - e);
                    },
                    onEnd: () => {
                        if (onPhase) onPhase('t0');
                    },
                },
                // 4. Slow, calm circular stirring while confirming 30 s baseline temperature
                {
                    durationMs: 2400,
                    onUpdate: (t) => {
                        const angle = t * Math.PI * 4; // 2 calm full circles over 2.4 s
                        stirrerGroup.position.set(
                            caloX + 0.018 + Math.cos(angle) * 0.012,
                            BENCH_Y + 0.145,
                            caloZ + 0.01 + Math.sin(angle) * 0.012
                        );
                        if (t >= 0.72) {
                            if (onPhase) onPhase('t30');
                        }
                    },
                },
            ],
            onDone
        );
    }

    // ============================================================================
    // STEP 3: SCOOP & WEIGH 2.00 g OF ZINC POWDER ON BALANCE (~6.2 seconds)
    // ============================================================================
    playWeighZincPowder(onMassProgress, onDone) {
        const {
            spatulaGroup,
            spatulaHomePos,
            spatulaHomeRot,
            spatulaZincMesh,
            watchGlassHomePos,
            jarX,
            jarZ,
            BENCH_Y,
        } = this.refs;

        const overJarPos = new THREE.Vector3(jarX, BENCH_Y + 0.18, jarZ - 0.05);
        const dipJarPos = new THREE.Vector3(jarX, BENCH_Y + 0.10, jarZ - 0.06);
        const overDishPos = new THREE.Vector3(
            watchGlassHomePos.x,
            watchGlassHomePos.y + 0.075,
            watchGlassHomePos.z - 0.08
        );

        let lastGranuleT = 0;

        this.runSequence(
            [
                // 1. Lift spatula to Zinc Powder jar mouth
                {
                    durationMs: 1150,
                    onUpdate: (t) => {
                        const e = easeInOutCubic(t);
                        spatulaGroup.position.lerpVectors(spatulaHomePos, overJarPos, e);
                        spatulaGroup.rotation.y = spatulaHomeRot.y * (1 - e);
                        spatulaGroup.rotation.x = 0.25 * e;
                    },
                },
                // 2. Dip smoothly into jar & scoop Zinc powder
                {
                    durationMs: 1100,
                    onUpdate: (t) => {
                        const e = easeInOutCubic(t);
                        spatulaGroup.position.lerpVectors(overJarPos, dipJarPos, e);
                        spatulaGroup.rotation.x = 0.25 + 0.35 * e;
                    },
                    onEnd: () => {
                        spatulaZincMesh.visible = true;
                    },
                },
                // 3. Lift out and carry smoothly over Watch Glass on Balance
                {
                    durationMs: 1450,
                    onUpdate: (t) => {
                        const e = easeInOutCubic(t);
                        const arcY = Math.sin(t * Math.PI) * 0.07;
                        spatulaGroup.position.lerpVectors(dipJarPos, overDishPos, e);
                        spatulaGroup.position.y += arcY;
                        spatulaGroup.rotation.x = 0.6 * (1 - e) + 0.1 * e;
                    },
                },
                // 4. Slowly tip Zinc powder onto watch glass while balance counts 0.00 g -> 2.00 g
                {
                    durationMs: 1650,
                    onUpdate: (t) => {
                        const e = easeInOutCubic(t);
                        spatulaGroup.rotation.z = 1.15 * Math.sin(t * Math.PI);
                        if (t - lastGranuleT > 0.08 && t < 0.85) {
                            lastGranuleT = t;
                            this.spawnZincGranule(
                                watchGlassHomePos.x,
                                watchGlassHomePos.y + 0.065,
                                watchGlassHomePos.z
                            );
                        }
                        if (t > 0.72) spatulaZincMesh.visible = false;
                        if (onMassProgress) onMassProgress(e);
                    },
                    onEnd: () => {
                        spatulaGroup.rotation.z = 0;
                        spatulaZincMesh.visible = false;
                    },
                },
                // 5. Return spatula calmly to bench
                {
                    durationMs: 1150,
                    onUpdate: (t) => {
                        const e = easeInOutCubic(t);
                        spatulaGroup.position.lerpVectors(overDishPos, spatulaHomePos, e);
                        spatulaGroup.rotation.x = 0.1 * (1 - e);
                        spatulaGroup.rotation.y = spatulaHomeRot.y * e;
                    },
                },
            ],
            onDone
        );
    }

    // ============================================================================
    // STEP 4: TRANSFER ZINC POWDER, STIR & TRACK EXOTHERMIC RISE (~13.5 seconds)
    // ============================================================================
    playAddZincAndReact(onDumpProgress, onReactionTick, onDone) {
        const {
            watchGlassGroup,
            watchGlassHomePos,
            lidGroup,
            lidClosedPos,
            stirrerGroup,
            caloX,
            caloZ,
            BENCH_Y,
        } = this.refs;

        const lidOffsetPos = new THREE.Vector3(0.055, lidClosedPos.y + 0.015, -0.02);
        const liftDishPos = new THREE.Vector3(
            watchGlassHomePos.x,
            BENCH_Y + 0.25,
            watchGlassHomePos.z
        );
        const overCaloDishPos = new THREE.Vector3(caloX + 0.075, BENCH_Y + 0.245, caloZ);

        const startColor = new THREE.Color(0x0284c7); // Deep CuSO4 blue
        const midColor = new THREE.Color(0x7dd3fc); // Pale sky blue
        const endColor = new THREE.Color(0xe8f4fa); // Clear colourless ZnSO4(aq)
        const tmpColor = new THREE.Color();

        let lastGranuleT = 0;
        let logged60 = false;
        let logged90 = false;
        let logged120 = false;

        this.runSequence(
            [
                // 1. Lift watch glass smoothly from balance & slide lid slightly open
                {
                    durationMs: 1200,
                    onUpdate: (t) => {
                        const e = easeInOutCubic(t);
                        watchGlassGroup.position.lerpVectors(watchGlassHomePos, liftDishPos, e);
                        lidGroup.position.lerpVectors(lidClosedPos, lidOffsetPos, e);
                    },
                },
                // 2. Glide watch glass across to calorimeter rim
                {
                    durationMs: 1350,
                    onUpdate: (t) => {
                        const e = easeInOutCubic(t);
                        watchGlassGroup.position.lerpVectors(liftDishPos, overCaloDishPos, e);
                    },
                },
                // 3. Tilt watch glass slowly & pour sparkling metallic Zinc granules into blue CuSO4
                {
                    durationMs: 2100,
                    onUpdate: (t) => {
                        const e = easeInOutCubic(t);
                        watchGlassGroup.rotation.z = 1.05 * Math.sin(Math.min(1, t * 1.15) * (Math.PI / 2));
                        if (t - lastGranuleT > 0.045 && t < 0.9) {
                            lastGranuleT = t;
                            this.spawnZincGranule(caloX + 0.02, BENCH_Y + 0.22, caloZ);
                        }
                        if (onDumpProgress) onDumpProgress(e);
                    },
                },
                // 4. Return watch glass to balance & close lid back cleanly
                {
                    durationMs: 1450,
                    onUpdate: (t) => {
                        const e = easeInOutCubic(t);
                        watchGlassGroup.position.lerpVectors(overCaloDishPos, watchGlassHomePos, e);
                        watchGlassGroup.rotation.z = 1.05 * (1 - e);
                        lidGroup.position.lerpVectors(lidOffsetPos, lidClosedPos, e);
                    },
                },
                // 5. Deliberate 7.5-second exothermic reaction & continuous gentle stirring
                //    Simulates 30 s -> 60 s (34.5°C) -> 90 s (43.0°C) -> 120 s (46.5°C peak)
                {
                    durationMs: 7500,
                    onUpdate: (t) => {
                        const timeSec = 30 + t * 90; // 30 s -> 120 s

                        // Realistic piecewise smooth exothermic rise curve
                        let tempC;
                        if (t < 0.333) {
                            // 30 s -> 60 s: 22.0 -> 34.5 °C (rapid initial rate)
                            const u = easeOutQuad(t / 0.333);
                            tempC = 22.0 + 12.5 * u;
                        } else if (t < 0.667) {
                            // 60 s -> 90 s: 34.5 -> 43.0 °C
                            const u = easeInOutCubic((t - 0.333) / 0.334);
                            tempC = 34.5 + 8.5 * u;
                        } else {
                            // 90 s -> 120 s: 43.0 -> 46.5 °C (reaches exothermic peak)
                            const u = easeOutQuad((t - 0.667) / 0.333);
                            tempC = 43.0 + 3.5 * u;
                        }

                        // Smooth color fade: Deep Blue -> Pale Blue -> Clear Colourless ZnSO4(aq)
                        const colorProg = easeInOutCubic(t);
                        if (colorProg < 0.5) {
                            tmpColor.lerpColors(startColor, midColor, colorProg * 2);
                        } else {
                            tmpColor.lerpColors(midColor, endColor, (colorProg - 0.5) * 2);
                        }
                        const opacity = 0.78 - 0.42 * colorProg;
                        const copperAmt = easeOutQuad(t);

                        // Update gentle heat steam wisp intensity
                        this.steamIntensity = Math.min(1.0, Math.max(0.0, (tempC - 28.0) / 18.5));

                        // Smooth, steady stirring circles inside calorimeter
                        const angle = t * Math.PI * 10; // 5 unhurried full circles over 7.5 s
                        stirrerGroup.position.set(
                            caloX + 0.018 + Math.cos(angle) * 0.013,
                            BENCH_Y + 0.145,
                            caloZ + 0.01 + Math.sin(angle) * 0.013
                        );

                        // Check 30-second KCSE table milestones
                        let milestone = null;
                        if (!logged60 && timeSec >= 60) {
                            logged60 = true;
                            milestone = { t: 60, T: 34.5 };
                        } else if (!logged90 && timeSec >= 90) {
                            logged90 = true;
                            milestone = { t: 90, T: 43.0 };
                        } else if (!logged120 && timeSec >= 119.2) {
                            logged120 = true;
                            milestone = { t: 120, T: 46.5 };
                        }

                        if (onReactionTick) {
                            onReactionTick(
                                t,
                                tempC,
                                timeSec,
                                tmpColor.getHex(),
                                opacity,
                                copperAmt,
                                milestone
                            );
                        }
                    },
                },
            ],
            onDone
        );
    }

    // ============================================================================
    // STEP 5: DELIBERATE COOLING CURVE TRACKING (120 s -> 210 s, ~4.8 seconds)
    // ============================================================================
    playCoolingCurve(onCoolingTick, onDone) {
        const { stirrerGroup, caloX, caloZ, BENCH_Y } = this.refs;
        let logged150 = false;
        let logged180 = false;
        let logged210 = false;

        this.runSequence(
            [
                {
                    durationMs: 4800,
                    onUpdate: (t) => {
                        const timeSec = 120 + t * 90; // 120 s -> 210 s
                        // Smooth linear cooling: 46.5 -> 45.5 (150s) -> 44.0 (180s) -> 42.5 (210s)
                        let tempC;
                        if (t < 0.333) {
                            tempC = 46.5 - 1.0 * (t / 0.333);
                        } else {
                            tempC = 45.5 - 3.0 * ((t - 0.333) / 0.667);
                        }

                        this.steamIntensity = Math.max(0.25, (tempC - 28.0) / 18.5);

                        // Occasional gentle stir during cooling measurement
                        const angle = t * Math.PI * 4;
                        stirrerGroup.position.set(
                            caloX + 0.018 + Math.cos(angle) * 0.01,
                            BENCH_Y + 0.145,
                            caloZ + 0.01 + Math.sin(angle) * 0.01
                        );

                        let milestone = null;
                        if (!logged150 && timeSec >= 150) {
                            logged150 = true;
                            milestone = { t: 150, T: 45.5 };
                        } else if (!logged180 && timeSec >= 180) {
                            logged180 = true;
                            milestone = { t: 180, T: 44.0 };
                        } else if (!logged210 && timeSec >= 209.2) {
                            logged210 = true;
                            milestone = { t: 210, T: 42.5 };
                        }

                        if (onCoolingTick) onCoolingTick(tempC, timeSec, milestone);
                    },
                },
            ],
            onDone
        );
    }

    // Manual Gentle Stir (interactive button)
    playManualStir(onDone) {
        const { stirrerGroup, caloX, caloZ, BENCH_Y } = this.refs;
        this.runSequence(
            [
                {
                    durationMs: 2200,
                    onUpdate: (t) => {
                        const angle = t * Math.PI * 4;
                        stirrerGroup.position.set(
                            caloX + 0.018 + Math.cos(angle) * 0.012,
                            BENCH_Y + 0.145,
                            caloZ + 0.01 + Math.sin(angle) * 0.012
                        );
                    },
                },
            ],
            onDone
        );
    }

    // Frame-Rate Independent Render Loop Hook
    update() {
        const now = performance.now();
        const dt = Math.min(0.05, (now - this.lastTime) / 1000);
        this.lastTime = now;

        // 1. Update Active Wall-Clock Animation Tasks
        for (let i = this.tasks.length - 1; i >= 0; i--) {
            const task = this.tasks[i];
            const elapsed = now - task.startTime;
            const t = Math.min(1, elapsed / task.durationMs);
            if (task.onUpdate) task.onUpdate(t);

            if (t >= 1) {
                this.tasks.splice(i, 1);
                if (task.onDone) task.onDone();
            }
        }

        // 2. Animate Liquid Surface Pour Ripples
        if (this.rippleActive) {
            this.ripplePhase = (this.ripplePhase + dt * 1.4) % 1;
            const s = 0.6 + this.ripplePhase * 2.4;
            this.rippleRing.scale.set(s, s, 1);
            this.rippleRing.material.opacity = (1 - this.ripplePhase) * 0.65;
        }

        // 3. Animate Falling Metallic Zinc Granules
        for (let i = this.fallingGranules.length - 1; i >= 0; i--) {
            const g = this.fallingGranules[i];
            g.life += dt;
            if (!g.inLiquid) {
                g.vy -= 1.8 * dt; // Gravity
                g.mesh.position.y += g.vy * dt;
                g.mesh.rotation.x += dt * 4;
                if (g.mesh.position.y <= this.refs.BENCH_Y + 0.115) {
                    g.inLiquid = true;
                    g.vy = -0.08; // Gentle slow settling inside liquid
                }
            } else {
                g.mesh.position.y += g.vy * dt;
            }

            if (g.mesh.position.y <= g.floorY || g.life > 1.8) {
                this.scene.remove(g.mesh);
                this.fallingGranules.splice(i, 1);
            }
        }

        // 4. Animate Soft Warm Exothermic Convection Steam Wisps
        if (this.steamIntensity > 0.08) {
            this.steamSpawnAccum += dt * (2.5 + this.steamIntensity * 3.5);
            while (this.steamSpawnAccum >= 1) {
                this.steamSpawnAccum -= 1;
                this.spawnHeatWisp();
            }
        }

        for (let i = this.heatWisps.length - 1; i >= 0; i--) {
            const w = this.heatWisps[i];
            w.age += dt;
            const frac = w.age / w.maxAge;
            w.mesh.position.x += w.vx * dt;
            w.mesh.position.y += w.vy * dt;
            w.mesh.position.z += w.vz * dt;
            w.mesh.scale.setScalar(0.7 + frac * 1.6);
            w.mesh.material.opacity = Math.sin(frac * Math.PI) * 0.2 * Math.max(0.3, this.steamIntensity);

            if (frac >= 1) {
                this.scene.remove(w.mesh);
                w.mesh.material.dispose();
                this.heatWisps.splice(i, 1);
            }
        }
    }
}

export default ExperimentFx;