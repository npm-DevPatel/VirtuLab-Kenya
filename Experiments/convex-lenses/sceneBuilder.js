import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildLabRoomAndBench } from '../shared/labEnvironment.js';

const BENCH_Y = 0.5;
const RAIL_Z = 0.1;
const AXIS_Y = 0.78;
const RULE_ZERO_X = -0.6;
const CM_TO_WORLD = 0.012; // 100 cm spans X = -0.60 to +0.60 (1.20 world units)

function cmToX(cm) {
    return RULE_ZERO_X + cm * CM_TO_WORLD;
}

// Reusable vector math for zero-allocation 3D glowing optical ray cylinders
const _beamDir = new THREE.Vector3();
const _beamMid = new THREE.Vector3();
const _upAxis = new THREE.Vector3(0, 1, 0);
const _beamQuat = new THREE.Quaternion();

function positionBeam(mesh, p1, p2) {
    _beamDir.subVectors(p2, p1);
    const len = _beamDir.length();
    if (len < 0.001) {
        mesh.visible = false;
        return;
    }
    mesh.visible = true;
    _beamMid.addVectors(p1, p2).multiplyScalar(0.5);
    mesh.position.copy(_beamMid);
    mesh.scale.set(1, len, 1);
    _beamDir.normalize();
    _beamQuat.setFromUnitVectors(_upAxis, _beamDir);
    mesh.quaternion.copy(_beamQuat);
}

// Procedural 0–100 cm Metre Rule Scale Texture
function createMetreRuleTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 2048;
    canvas.height = 192;
    const ctx = canvas.getContext('2d');

    // Warm varnished boxwood ruler body
    const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    grad.addColorStop(0, '#f4e0a8');
    grad.addColorStop(0.5, '#ecd088');
    grad.addColorStop(1, '#dfc070');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle top/bottom brass edge lines
    ctx.fillStyle = '#92400e';
    ctx.fillRect(0, 0, canvas.width, 6);
    ctx.fillRect(0, canvas.height - 6, canvas.width, 6);

    const padX = 64;
    const usableW = canvas.width - padX * 2;

    ctx.strokeStyle = '#1e293b';
    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';

    for (let cm = 0; cm <= 100; cm++) {
        const x = padX + (cm / 100) * usableW;
        const isTen = cm % 10 === 0;
        const isFive = cm % 5 === 0;

        ctx.lineWidth = isTen ? 4 : isFive ? 3 : 1.8;
        const tickH = isTen ? 68 : isFive ? 48 : 30;

        ctx.beginPath();
        ctx.moveTo(x, 8);
        ctx.lineTo(x, 8 + tickH);
        ctx.stroke();

        if (isTen) {
            ctx.font = 'bold 40px "IBM Plex Mono", monospace';
            ctx.fillText(String(cm), x, 86);
        }
    }

    ctx.font = 'bold 26px "IBM Plex Sans", sans-serif';
    ctx.fillStyle = '#7c2d12';
    ctx.textAlign = 'right';
    ctx.fillText('METRE RULE (cm)', canvas.width - padX - 8, 144);

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 8;
    return tex;
}

// Illuminated Cross-Wire & Upright Arrow Mask Texture (Lamp Front Aperture)
function createCrossWireMaskTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    // Dark matte aperture mask
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 512, 512);

    // Glowing circular frosted window
    const radGrad = ctx.createRadialGradient(256, 256, 20, 256, 256, 210);
    radGrad.addColorStop(0, '#fffbeb');
    radGrad.addColorStop(0.55, '#fde68a');
    radGrad.addColorStop(0.88, '#f59e0b');
    radGrad.addColorStop(1, '#78350f');
    ctx.fillStyle = radGrad;
    ctx.beginPath();
    ctx.arc(256, 256, 208, 0, Math.PI * 2);
    ctx.fill();

    // Crisp dark wire cross-hairs
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(48, 256);
    ctx.lineTo(464, 256);
    ctx.moveTo(256, 48);
    ctx.lineTo(256, 464);
    ctx.stroke();

    // Prominent Upright Reference Arrow (so inversion on screen is unmistakable)
    ctx.strokeStyle = '#991b1b';
    ctx.fillStyle = '#991b1b';
    ctx.lineWidth = 16;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(256, 370);
    ctx.lineTo(256, 132);
    ctx.stroke();

    // Arrowhead pointing UP
    ctx.beginPath();
    ctx.moveTo(256, 98);
    ctx.lineTo(208, 178);
    ctx.lineTo(304, 178);
    ctx.closePath();
    ctx.fill();

    // Small 'O' ring near top-right quadrant for lateral inversion check
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#111827';
    ctx.beginPath();
    ctx.arc(340, 175, 28, 0, Math.PI * 2);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 4;
    return tex;
}

// Dynamic White Projection Screen CanvasTexture (renders live optical blur & inverted image)
function createProjectionScreenCanvas() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 4;

    function draw(snapshot) {
        // Matte off-white laboratory card background
        ctx.filter = 'none';
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, 0, 512, 512);

        // Subtle measurement grid (1 cm reference lines on white card)
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
        ctx.lineWidth = 1.5;
        for (let i = 32; i < 512; i += 32) {
            ctx.beginPath();
            ctx.moveTo(i, 0);
            ctx.lineTo(i, 512);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(0, i);
            ctx.lineTo(512, i);
            ctx.stroke();
        }

        // Center faint alignment cross on white card
        ctx.strokeStyle = 'rgba(100, 116, 139, 0.35)';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        ctx.moveTo(256, 16);
        ctx.lineTo(256, 496);
        ctx.moveTo(16, 256);
        ctx.lineTo(496, 256);
        ctx.stroke();
        ctx.setLineDash([]);

        const blur = snapshot?.blurAmount ?? 1.0;

        // MODE 1: Distant Window / Parallel Sunlight Focus (Step 1)
        if (snapshot?.opticalMode === 'distant') {
            const intensity = snapshot.distantBeamIntensity ?? 0.85;
            if (intensity > 0.02) {
                const spotRadius = 18 + blur * 155;
                const coreAlpha = Math.min(1.0, (0.28 + (1 - blur) * 0.72) * intensity);

                const g = ctx.createRadialGradient(256, 256, 2, 256, 256, spotRadius);
                g.addColorStop(0, `rgba(255, 253, 232, ${coreAlpha})`);
                g.addColorStop(0.32, `rgba(253, 224, 71, ${coreAlpha * 0.88})`);
                g.addColorStop(0.68, `rgba(251, 146, 60, ${coreAlpha * 0.36})`);
                g.addColorStop(1, 'rgba(251, 146, 60, 0)');

                ctx.fillStyle = g;
                ctx.beginPath();
                ctx.arc(256, 256, spotRadius, 0, Math.PI * 2);
                ctx.fill();

                // Crisp distant windowpane silhouette when nearly focused
                if (blur < 0.25) {
                    const sharpAlpha = (1 - blur / 0.25) * 0.85 * intensity;
                    ctx.save();
                    ctx.strokeStyle = `rgba(120, 53, 15, ${sharpAlpha})`;
                    ctx.lineWidth = 2.5;
                    ctx.strokeRect(240, 240, 32, 32);
                    ctx.beginPath();
                    ctx.moveTo(256, 240);
                    ctx.lineTo(256, 272);
                    ctx.moveTo(240, 256);
                    ctx.lineTo(272, 256);
                    ctx.stroke();
                    ctx.restore();
                }
            }
        } else if (snapshot?.lampOn && (snapshot?.lampGlow ?? 0) > 0.05) {
            // MODE 2: Illuminated Cross-Wire Object Projected & INVERTED
            const glow = snapshot.lampGlow ?? 1.0;
            const mag = Math.max(0.45, Math.min(3.1, snapshot.exactMag ?? 1.5));
            // Visual radius scaled smoothly so 0.5x is crisp & readable and 3.0x fills screen cleanly
            const baseR = 64 * (0.48 + mag * 0.62);
            const blurPx = blur * 26;

            ctx.save();
            ctx.translate(256, 256);

            // Soft outer optical bloom / circle of confusion when defocused
            const haloR = baseR + blur * 85;
            const haloGrad = ctx.createRadialGradient(0, 0, baseR * 0.1, 0, 0, haloR);
            const brightness = (0.38 + (1 - blur) * 0.58) * glow;
            haloGrad.addColorStop(0, `rgba(254, 240, 138, ${brightness})`);
            haloGrad.addColorStop(0.65, `rgba(245, 158, 11, ${brightness * 0.55})`);
            haloGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
            ctx.fillStyle = haloGrad;
            ctx.beginPath();
            ctx.arc(0, 0, haloR, 0, Math.PI * 2);
            ctx.fill();

            // Apply optical defocus blur to the projected inverted target
            ctx.filter = blurPx > 0.5 ? `blur(${blurPx.toFixed(1)}px)` : 'none';

            // Illuminated disc
            const discGrad = ctx.createRadialGradient(0, 0, baseR * 0.05, 0, 0, baseR);
            discGrad.addColorStop(0, `rgba(255, 251, 235, ${0.95 * glow})`);
            discGrad.addColorStop(0.7, `rgba(253, 224, 71, ${0.82 * glow})`);
            discGrad.addColorStop(1, `rgba(217, 119, 6, ${0.42 * glow})`);
            ctx.fillStyle = discGrad;
            ctx.beginPath();
            ctx.arc(0, 0, baseR, 0, Math.PI * 2);
            ctx.fill();

            // Rotate 180 deg for REAL INVERTED IMAGE (both vertically & laterally inverted!)
            ctx.rotate(Math.PI);

            const wireAlpha = Math.max(0.18, (1 - blur * 0.78) * glow);
            ctx.strokeStyle = `rgba(15, 23, 42, ${wireAlpha})`;
            ctx.lineWidth = Math.max(3, baseR * 0.052);
            ctx.beginPath();
            ctx.moveTo(-baseR * 0.92, 0);
            ctx.lineTo(baseR * 0.92, 0);
            ctx.moveTo(0, -baseR * 0.92);
            ctx.lineTo(0, baseR * 0.92);
            ctx.stroke();

            // Inverted Arrow (drawn pointing up in 180-deg rotated space -> appears pointing DOWN!)
            ctx.strokeStyle = `rgba(153, 27, 27, ${wireAlpha})`;
            ctx.fillStyle = `rgba(153, 27, 27, ${wireAlpha})`;
            ctx.lineWidth = Math.max(4, baseR * 0.08);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(0, baseR * 0.56);
            ctx.lineTo(0, -baseR * 0.52);
            ctx.stroke();

            ctx.beginPath();
            ctx.moveTo(0, -baseR * 0.72);
            ctx.lineTo(-baseR * 0.24, -baseR * 0.34);
            ctx.lineTo(baseR * 0.24, -baseR * 0.34);
            ctx.closePath();
            ctx.fill();

            // Inverted small reference ring (appears bottom-left!)
            ctx.lineWidth = Math.max(2.5, baseR * 0.045);
            ctx.strokeStyle = `rgba(15, 23, 42, ${wireAlpha})`;
            ctx.beginPath();
            ctx.arc(baseR * 0.42, -baseR * 0.4, baseR * 0.14, 0, Math.PI * 2);
            ctx.stroke();

            ctx.restore();
        }

        // Top status strip printed softly onto the screen header bezel
        ctx.filter = 'none';
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(0, 0, 512, 34);
        ctx.fillStyle = snapshot?.inFocus ? '#4ade80' : '#f8fafc';
        ctx.font = 'bold 18px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const labelStr = snapshot?.inFocus
            ? snapshot.opticalMode === 'distant'
                ? 'SHARP FOCUS — DISTANT OBJECT (f ≈ 15.0 cm)'
                : `SHARP INVERTED IMAGE (m = ${(snapshot.exactMag ?? 1).toFixed(2)}×)`
            : 'WHITE SCREEN — ADJUST POSITION FOR SHARP FOCUS';
        ctx.fillText(labelStr, 256, 17);

        tex.needsUpdate = true;
    }

    return { tex, draw };
}

// 3D Bench Optical Graph Plotter (1/v against 1/u)
function createOpticsPlotterCanvas() {
    const canvas = document.createElement('canvas');
    canvas.width = 768;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 4;

    function draw(snapshot) {
        const W = canvas.width;
        const H = canvas.height;

        // Dark Slate Instrument Screen
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, W, H);

        // Header Bar
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(0, 0, W, 56);
        ctx.fillStyle = '#38bdf8';
        ctx.font = 'bold 21px "IBM Plex Sans", sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText('OPTICAL DATA LOGGER — 1/v vs 1/u GRAPH', 24, 28);

        ctx.fillStyle = snapshot?.calculatedF ? '#4ade80' : '#fbbf24';
        ctx.font = 'bold 19px "IBM Plex Mono", monospace';
        ctx.textAlign = 'right';
        const rightStatus = snapshot?.calculatedF
            ? `f = 15.0 cm | P = +6.67 D`
            : `POINTS: ${(snapshot?.readings || []).length}/5`;
        ctx.fillText(rightStatus, W - 24, 28);

        // Plot Area Geometry (0.00 to 0.08 cm^-1 on both axes)
        const padL = 96;
        const padR = 44;
        const padT = 82;
        const padB = 76;
        const plotW = W - padL - padR;
        const plotH = H - padT - padB;
        const maxVal = 0.08;

        const toX = (invU) => padL + (invU / maxVal) * plotW;
        const toY = (invV) => padT + plotH - (invV / maxVal) * plotH;

        // Subtle Grid
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
        ctx.lineWidth = 1.5;
        for (let i = 0; i <= 8; i++) {
            const v = i * 0.01;
            const gx = toX(v);
            const gy = toY(v);
            ctx.beginPath();
            ctx.moveTo(gx, padT);
            ctx.lineTo(gx, padT + plotH);
            ctx.stroke();

            ctx.beginPath();
            ctx.moveTo(padL, gy);
            ctx.lineTo(padL + plotW, gy);
            ctx.stroke();
        }

        // Axes
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(padL, padT);
        ctx.lineTo(padL, padT + plotH);
        ctx.lineTo(padL + plotW, padT + plotH);
        ctx.stroke();

        // Axis Tick Numbers
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        for (let i = 0; i <= 8; i += 2) {
            const v = (i * 0.01).toFixed(2);
            ctx.fillText(v, toX(i * 0.01), padT + plotH + 10);
        }

        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        for (let i = 0; i <= 8; i += 2) {
            const v = (i * 0.01).toFixed(2);
            ctx.fillText(v, padL - 12, toY(i * 0.01));
        }

        // Axis Titles
        ctx.fillStyle = '#e2e8f0';
        ctx.font = 'bold 17px "IBM Plex Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('1/u (cm⁻¹)', padL + plotW / 2, H - 22);

        ctx.save();
        ctx.translate(28, padT + plotH / 2);
        ctx.rotate(-Math.PI / 2);
        ctx.fillText('1/v (cm⁻¹)', 0, 0);
        ctx.restore();

        // Step 5 Animated Best-Fit Line & Intercepts (1/f = 0.0667 cm^-1)
        const prog = snapshot?.analysisProgress ?? 0;
        const invF = 1 / 15.0; // 0.06667

        if (prog > 0.01) {
            const xStart = toX(0);
            const yStart = toY(invF);
            const xEnd = toX(invF);
            const yEnd = toY(0);

            const curX = xStart + (xEnd - xStart) * Math.min(1, prog * 1.15);
            const curY = yStart + (yEnd - yStart) * Math.min(1, prog * 1.15);

            // Best-fit line
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(xStart, yStart);
            ctx.lineTo(curX, curY);
            ctx.stroke();

            // Gradient Triangle (appears once line crosses midpoint)
            if (prog > 0.45) {
                const triAlpha = Math.min(1, (prog - 0.45) / 0.35);
                const gx1 = toX(0.02);
                const gy1 = toY(invF - 0.02);
                const gx2 = toX(0.05);
                const gy2 = toY(invF - 0.05);

                ctx.strokeStyle = `rgba(251, 191, 36, ${triAlpha})`;
                ctx.lineWidth = 2.5;
                ctx.setLineDash([7, 5]);
                ctx.beginPath();
                ctx.moveTo(gx1, gy1);
                ctx.lineTo(gx1, gy2);
                ctx.lineTo(gx2, gy2);
                ctx.stroke();
                ctx.setLineDash([]);

                ctx.fillStyle = `rgba(251, 191, 36, ${triAlpha})`;
                ctx.font = 'bold 15px "IBM Plex Mono", monospace';
                ctx.textAlign = 'left';
                ctx.fillText('Gradient = −1.00', gx1 + 10, gy2 + 18);
            }

            // Intercept Markers & Result Badge
            if (prog > 0.72) {
                const badgeAlpha = Math.min(1, (prog - 0.72) / 0.28);
                ctx.fillStyle = `rgba(74, 222, 128, ${badgeAlpha})`;

                // Y-intercept dot
                ctx.beginPath();
                ctx.arc(xStart, yStart, 8, 0, Math.PI * 2);
                ctx.fill();
                ctx.font = 'bold 15px "IBM Plex Mono", monospace';
                ctx.textAlign = 'left';
                ctx.fillText('1/f = 0.0667', xStart + 14, yStart - 6);

                // X-intercept dot
                ctx.beginPath();
                ctx.arc(xEnd, yEnd, 8, 0, Math.PI * 2);
                ctx.fill();
                ctx.textAlign = 'center';
                ctx.fillText('0.0667', xEnd, yEnd - 18);

                // Formula callout card
                ctx.fillStyle = `rgba(15, 23, 42, ${0.88 * badgeAlpha})`;
                ctx.strokeStyle = `rgba(74, 222, 128, ${badgeAlpha})`;
                ctx.lineWidth = 2;
                ctx.fillRect(W - 310, padT + 12, 254, 86);
                ctx.strokeRect(W - 310, padT + 12, 254, 86);

                ctx.fillStyle = `rgba(226, 232, 240, ${badgeAlpha})`;
                ctx.font = 'bold 16px "IBM Plex Mono", monospace';
                ctx.textAlign = 'left';
                ctx.fillText('1/u + 1/v = 1/f', W - 294, padT + 36);
                ctx.fillStyle = `rgba(74, 222, 128, ${badgeAlpha})`;
                ctx.fillText('f = 1/0.0667 = 15.0 cm', W - 294, padT + 62);
                ctx.fillStyle = `rgba(56, 189, 248, ${badgeAlpha})`;
                ctx.fillText('Power P = +6.67 D', W - 294, padT + 84);
            }
        }

        // Plotted Experimental Data Points
        const readings = snapshot?.readings || [];
        readings.forEach((pt) => {
            const px = toX(pt.invU);
            const py = toY(pt.invV);

            ctx.fillStyle = '#f97316';
            ctx.beginPath();
            ctx.arc(px, py, 7.5, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2.5;
            ctx.stroke();

            ctx.fillStyle = '#f8fafc';
            ctx.font = '13px "IBM Plex Mono", monospace';
            ctx.textAlign = 'left';
            ctx.fillText(`(${pt.u}, ${pt.v})`, px + 11, py - 10);
        });

        if (readings.length === 0) {
            ctx.fillStyle = 'rgba(148, 163, 184, 0.75)';
            ctx.font = 'italic 18px "IBM Plex Sans", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(
                'Awaiting (u, v) conjugate lens measurements...',
                padL + plotW / 2,
                padT + plotH / 2
            );
        }

        tex.needsUpdate = true;
    }

    return { tex, draw };
}

export function createLabScene(container) {
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight - 64;

    const scene = new THREE.Scene();
    buildLabRoomAndBench(scene);

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.05, 100);
    camera.position.set(-0.28, 1.18, 1.68);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0.02, 0.74, 0.04);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minDistance = 0.35;
    controls.maxDistance = 4.2;
    controls.maxPolarAngle = Math.PI / 2 + 0.02;
    controls.update();

    // Balanced Laboratory Lighting (slightly controlled so optical rays & projection pop crisply)
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xcbd5e1, 0.92);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffdf5, 1.05);
    keyLight.position.set(1.8, 3.8, 2.6);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    scene.add(keyLight);

    // Shared Materials
    const darkMetalMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.38,
        metalness: 0.78,
    });
    const brushedSteelMat = new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        roughness: 0.24,
        metalness: 0.88,
    });
    const brassMat = new THREE.MeshStandardMaterial({
        color: 0xd97706,
        roughness: 0.28,
        metalness: 0.82,
    });
    const hardwoodMat = new THREE.MeshStandardMaterial({
        color: 0x78350f,
        roughness: 0.62,
        metalness: 0.05,
    });
    const rubberMat = new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.85,
    });

    // =========================================================================
    // 1. 100 cm TWIN-RAIL OPTICAL BENCH & METRE RULE (Y = 0.50, Z = 0.10)
    // =========================================================================
    const opticalBenchGroup = new THREE.Group();
    opticalBenchGroup.position.set(0, BENCH_Y, RAIL_Z);

    // Left & Right Heavy Leveling Pedestal Feet
    [-0.65, 0.65].forEach((footX) => {
        const footBase = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.024, 0.24), darkMetalMat);
        footBase.position.set(footX, 0.012, 0);
        footBase.castShadow = true;
        footBase.receiveShadow = true;
        opticalBenchGroup.add(footBase);

        const riser = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.055, 0.14), darkMetalMat);
        riser.position.set(footX, 0.05, 0);
        riser.castShadow = true;
        opticalBenchGroup.add(riser);
    });

    // Central Structural Track Spine
    const trackSpine = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.032, 0.11), darkMetalMat);
    trackSpine.position.set(0, 0.068, 0);
    trackSpine.castShadow = true;
    trackSpine.receiveShadow = true;
    opticalBenchGroup.add(trackSpine);

    // Twin Precision Chrome Guide Rods
    [-0.04, 0.04].forEach((rodZ) => {
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 1.32, 16), brushedSteelMat);
        rod.rotation.z = Math.PI / 2;
        rod.position.set(0, 0.088, rodZ);
        rod.castShadow = true;
        opticalBenchGroup.add(rod);
    });

    // Front-Mounted 0–100 cm Metre Rule Bar
    const ruleTex = createMetreRuleTexture();
    const ruleMat = new THREE.MeshStandardMaterial({ map: ruleTex, roughness: 0.45 });
    const metreRule = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.044, 0.014), [
        hardwoodMat,
        hardwoodMat,
        hardwoodMat,
        hardwoodMat,
        ruleMat, // +Z front readable face
        hardwoodMat,
    ]);
    metreRule.position.set(0, 0.068, 0.062);
    metreRule.castShadow = true;
    opticalBenchGroup.add(metreRule);

    scene.add(opticalBenchGroup);

    // =========================================================================
    // 2. ILLUMINATED CROSS-WIRE OBJECT LAMP BOX (Rest Pad -> 0.0 cm Mark)
    // =========================================================================
    const lampRestPos = new THREE.Vector3(-0.74, BENCH_Y, -0.26);
    const lampMountedPos = new THREE.Vector3(cmToX(0), BENCH_Y, RAIL_Z);

    const lampGroup = new THREE.Group();
    lampGroup.position.copy(lampRestPos);

    // Sliding Carriage Base (sits cleanly on twin rails when mounted)
    const lampCarriage = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.13), darkMetalMat);
    lampCarriage.position.set(-0.065, 0.11, 0);
    lampCarriage.castShadow = true;
    lampGroup.add(lampCarriage);

    const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.11, 16), brushedSteelMat);
    lampStem.position.set(-0.065, 0.175, 0);
    lampGroup.add(lampStem);

    // Ventilated Metal Ray-Box Lamp Housing (front aperture plane exactly at local X = 0)
    const lampHousing = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.13), darkMetalMat);
    lampHousing.position.set(-0.072, AXIS_Y - BENCH_Y, 0);
    lampHousing.castShadow = true;
    lampGroup.add(lampHousing);

    // Top Ventilation Chimney Cap
    const lampChimney = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.036, 0.038, 20), darkMetalMat);
    lampChimney.position.set(-0.072, AXIS_Y - BENCH_Y + 0.088, 0);
    lampGroup.add(lampChimney);

    // Red Power Rocker Switch on Front Side
    const switchBezel = new THREE.Mesh(
        new THREE.BoxGeometry(0.024, 0.018, 0.012),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 })
    );
    switchBezel.position.set(-0.09, AXIS_Y - BENCH_Y - 0.035, 0.067);
    lampGroup.add(switchBezel);

    // Circular Aperture Ring + Illuminated Cross-Wire Mask at local X = 0
    const apertureCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.016, 28), brassMat);
    apertureCollar.rotation.z = Math.PI / 2;
    apertureCollar.position.set(-0.004, AXIS_Y - BENCH_Y, 0);
    lampGroup.add(apertureCollar);

    const crossWireTex = createCrossWireMaskTexture();
    const crossWireMat = new THREE.MeshStandardMaterial({
        map: crossWireTex,
        emissive: new THREE.Color(0xfbbf24),
        emissiveMap: crossWireTex,
        emissiveIntensity: 0.0,
        roughness: 0.3,
    });
    const crossWireDisc = new THREE.Mesh(new THREE.CircleGeometry(0.039, 32), crossWireMat);
    crossWireDisc.rotation.y = Math.PI / 2; // Faces +X toward the convex lens
    crossWireDisc.position.set(0.0045, AXIS_Y - BENCH_Y, 0);
    lampGroup.add(crossWireDisc);

    // Warm Tungsten PointLight emitting out of the cross-wire aperture
    const lampLight = new THREE.PointLight(0xffd27d, 0, 1.4, 1.8);
    lampLight.position.set(0.04, AXIS_Y - BENCH_Y, 0);
    lampGroup.add(lampLight);

    // Brass Vernier Pointer reading 0.0 cm on the front metre rule
    const lampPointer = new THREE.Mesh(new THREE.ConeGeometry(0.007, 0.026, 4), brassMat);
    lampPointer.rotation.x = Math.PI;
    lampPointer.position.set(0, 0.1, 0.068);
    lampGroup.add(lampPointer);

    scene.add(lampGroup);

    // =========================================================================
    // 3. BICONVEX GLASS LENS (f = 15.0 cm) IN V-BLOCK HOLDER
    // =========================================================================
    const lensGroup = new THREE.Group();
    lensGroup.position.set(cmToX(35.0), BENCH_Y, RAIL_Z);

    // Sliding Carriage Block
    const lensCarriage = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.038, 0.128), hardwoodMat);
    lensCarriage.position.set(0, 0.108, 0);
    lensCarriage.castShadow = true;
    lensGroup.add(lensCarriage);

    // Brass Index Pointer on Metre Rule
    const lensPointer = new THREE.Mesh(new THREE.ConeGeometry(0.007, 0.028, 4), brassMat);
    lensPointer.rotation.x = Math.PI;
    lensPointer.position.set(0, 0.095, 0.068);
    lensGroup.add(lensPointer);

    // Vertical Pillar & Brass Locking Thumbscrew
    const lensPost = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.012, 0.085, 16), brushedSteelMat);
    lensPost.position.set(0, 0.168, 0);
    lensGroup.add(lensPost);

    const thumbScrew = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.022, 16), brassMat);
    thumbScrew.rotation.x = Math.PI / 2;
    thumbScrew.position.set(0, 0.145, 0.02);
    lensGroup.add(thumbScrew);

    // Machined Brass Lens Bezel Ring (Optical Centre at AXIS_Y)
    const lensRadius = 0.068;
    const lensBezel = new THREE.Mesh(new THREE.TorusGeometry(lensRadius, 0.0075, 16, 42), brassMat);
    lensBezel.rotation.y = Math.PI / 2;
    lensBezel.position.set(0, AXIS_Y - BENCH_Y, 0);
    lensBezel.castShadow = true;
    lensGroup.add(lensBezel);

    // True Curved Biconvex Optical Crown Glass Lens
    const lensGlassMat = new THREE.MeshPhysicalMaterial({
        color: 0xdcf4ff,
        transparent: true,
        opacity: 0.44,
        roughness: 0.04,
        metalness: 0.05,
        reflectivity: 0.95,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        depthWrite: false,
    });
    const biconvexGlass = new THREE.Mesh(new THREE.SphereGeometry(lensRadius * 0.96, 36, 28), lensGlassMat);
    biconvexGlass.scale.set(0.24, 1, 1); // Smooth double-convex curvature along optical axis X
    biconvexGlass.position.set(0, AXIS_Y - BENCH_Y, 0);
    biconvexGlass.renderOrder = 3;
    lensGroup.add(biconvexGlass);

    // Subtle Focal Point Markers (F and F' pins resting just below rail axis)
    const focalPinMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.45,
    });
    const focalMarkerRight = new THREE.Mesh(new THREE.SphereGeometry(0.007, 14, 14), focalPinMat);
    focalMarkerRight.position.set(15.0 * CM_TO_WORLD, AXIS_Y - BENCH_Y, 0);
    lensGroup.add(focalMarkerRight);

    const focalMarkerLeft = new THREE.Mesh(new THREE.SphereGeometry(0.007, 14, 14), focalPinMat);
    focalMarkerLeft.position.set(-15.0 * CM_TO_WORLD, AXIS_Y - BENCH_Y, 0);
    lensGroup.add(focalMarkerLeft);

    scene.add(lensGroup);

    // =========================================================================
    // 4. WHITE PROJECTION SCREEN ON SLIDING CARRIAGE
    // =========================================================================
    const screenGroup = new THREE.Group();
    screenGroup.position.set(cmToX(68.0), BENCH_Y, RAIL_Z);

    const screenCarriage = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.038, 0.132), hardwoodMat);
    screenCarriage.position.set(0, 0.108, 0);
    screenCarriage.castShadow = true;
    screenGroup.add(screenCarriage);

    const screenPointer = new THREE.Mesh(new THREE.ConeGeometry(0.007, 0.028, 4), brassMat);
    screenPointer.rotation.x = Math.PI;
    screenPointer.position.set(0, 0.095, 0.068);
    screenGroup.add(screenPointer);

    const screenStem = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 0.065, 16), brushedSteelMat);
    screenStem.position.set(0, 0.155, 0);
    screenGroup.add(screenStem);

    // Matte-White Projection Board Frame + Dynamic Live Projection Surface
    const screenCanvas = createProjectionScreenCanvas();
    const screenFaceMat = new THREE.MeshStandardMaterial({
        map: screenCanvas.tex,
        emissive: new THREE.Color(0xffffff),
        emissiveMap: screenCanvas.tex,
        emissiveIntensity: 0.22,
        roughness: 0.72,
    });

    const screenBackMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 });
    const screenFrame = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.23, 0.23), [
        screenBackMat, // +X back side
        screenFaceMat, // -X front projection surface facing the convex lens!
        darkMetalMat,
        darkMetalMat,
        darkMetalMat,
        darkMetalMat,
    ]);
    screenFrame.position.set(0.009, AXIS_Y - BENCH_Y, 0);
    screenFrame.castShadow = true;
    screenFrame.receiveShadow = true;
    screenGroup.add(screenFrame);

    scene.add(screenGroup);

    // =========================================================================
    // 5. VOLUMETRIC 3D PRINCIPAL LIGHT RAYS (Reusable Zero-Allocation Beams)
    // =========================================================================
    const raysGroup = new THREE.Group();
    const beamGeo = new THREE.CylinderGeometry(0.0024, 0.0024, 1.0, 10);

    const makeRayMat = (hex, opacity = 0.82) =>
        new THREE.MeshBasicMaterial({
            color: hex,
            transparent: true,
            opacity,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });

    // 5 Parallel Ray pairs for Step 1 (Distant Object Mode)
    const parallelBeamsIn = [];
    const parallelBeamsOut = [];
    const parallelHeights = [-0.048, -0.024, 0, 0.024, 0.048];
    for (let i = 0; i < parallelHeights.length; i++) {
        const mIn = new THREE.Mesh(beamGeo, makeRayMat(0xfef08a, 0.75));
        const mOut = new THREE.Mesh(beamGeo, makeRayMat(0xfde047, 0.85));
        mIn.renderOrder = 4;
        mOut.renderOrder = 4;
        raysGroup.add(mIn, mOut);
        parallelBeamsIn.push(mIn);
        parallelBeamsOut.push(mOut);
    }

    // 3 Principal Object-Image Rays + Principal Axis Line (Steps 2–6)
    const ray1In = new THREE.Mesh(beamGeo, makeRayMat(0xfbbf24, 0.92)); // Parallel -> F
    const ray1Out = new THREE.Mesh(beamGeo, makeRayMat(0xfbbf24, 0.92));
    const ray2In = new THREE.Mesh(beamGeo, makeRayMat(0x38bdf8, 0.88)); // Straight through O
    const ray2Out = new THREE.Mesh(beamGeo, makeRayMat(0x38bdf8, 0.88));
    const ray3In = new THREE.Mesh(beamGeo, makeRayMat(0xf97316, 0.88)); // Through F' -> Parallel
    const ray3Out = new THREE.Mesh(beamGeo, makeRayMat(0xf97316, 0.88));
    const axisBeam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0014, 0.0014, 1.0, 8),
        makeRayMat(0xe2e8f0, 0.32)
    );

    [ray1In, ray1Out, ray2In, ray2Out, ray3In, ray3Out, axisBeam].forEach((b) => {
        b.renderOrder = 4;
        raysGroup.add(b);
    });

    scene.add(raysGroup);

    // =========================================================================
    // 6. 3D BENCH OPTICAL GRAPH PLOTTER (1/v vs 1/u) AT BACK OF BENCH
    // =========================================================================
    const plotterGroup = new THREE.Group();
    plotterGroup.position.set(0.18, BENCH_Y, -0.32);

    const plotterStand = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.022, 0.16), darkMetalMat);
    plotterStand.position.y = 0.011;
    plotterStand.castShadow = true;
    plotterGroup.add(plotterStand);

    const plotterCanvas = createOpticsPlotterCanvas();
    const plotterDisplayMat = new THREE.MeshStandardMaterial({
        map: plotterCanvas.tex,
        emissive: new THREE.Color(0xffffff),
        emissiveMap: plotterCanvas.tex,
        emissiveIntensity: 0.42,
        roughness: 0.22,
    });

    const plotterBody = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.31, 0.024), [
        darkMetalMat,
        darkMetalMat,
        darkMetalMat,
        darkMetalMat,
        plotterDisplayMat,
        darkMetalMat,
    ]);
    plotterBody.position.set(0, 0.175, 0);
    plotterBody.rotation.x = -0.14;
    plotterBody.castShadow = true;
    plotterGroup.add(plotterBody);

    scene.add(plotterGroup);

    // =========================================================================
    // 7. DYNAMIC 3D FLOATING APPARATUS LABELS
    // =========================================================================
    const labelAnchors = [
        {
            id: 'lamp',
            title: 'Illuminated Cross-Wire',
            sub: 'Object at 0.0 cm',
            pos: new THREE.Vector3(lampRestPos.x, 0.94, lampRestPos.z),
        },
        {
            id: 'lens',
            title: 'Convex Lens (f = 15 cm)',
            sub: 'Sliding Lens Holder',
            pos: new THREE.Vector3(cmToX(35.0), 0.94, RAIL_Z),
        },
        {
            id: 'screen',
            title: 'White Projection Screen',
            sub: 'Real Inverted Image',
            pos: new THREE.Vector3(cmToX(68.0), 0.96, RAIL_Z),
        },
        {
            id: 'rule',
            title: '100 cm Optical Bench',
            sub: 'Metre Rule Scale',
            pos: new THREE.Vector3(0, 0.56, RAIL_Z + 0.1),
        },
        {
            id: 'plotter',
            title: '1/v vs 1/u Graph Plotter',
            sub: 'Extract Focal Length f',
            pos: new THREE.Vector3(0.18, 0.88, -0.32),
        },
    ];

    // =========================================================================
    // 8. STATE SYNCHRONIZATION & REAL-TIME RAY TRACING
    // =========================================================================
    let latestSnapshot = null;

    const pA = new THREE.Vector3();
    const pB = new THREE.Vector3();
    const pC = new THREE.Vector3();

    function updateOpticalRays(snapshot) {
        const visible = Boolean(snapshot?.showRays);
        raysGroup.visible = visible;
        if (!visible) return;

        const xLens = cmToX(snapshot.lensCm);
        const xScreen = cmToX(snapshot.screenCm);
        const fWorld = (snapshot.trueF || 15.0) * CM_TO_WORLD;

        const isDistant = snapshot.opticalMode === 'distant';
        const showObjectRays = !isDistant && snapshot.lampOn && (snapshot.lampGlow ?? 0) > 0.05;

        // 1. Step 1 Parallel Window Rays
        const beamAlpha = snapshot.distantBeamIntensity ?? 0;
        const showParallel = isDistant && beamAlpha > 0.02;
        const xFocusDistant = xLens + fWorld;

        for (let i = 0; i < parallelHeights.length; i++) {
            const mIn = parallelBeamsIn[i];
            const mOut = parallelBeamsOut[i];
            if (!showParallel) {
                mIn.visible = false;
                mOut.visible = false;
                continue;
            }

            const h = parallelHeights[i];
            mIn.material.opacity = 0.72 * beamAlpha;
            mOut.material.opacity = 0.85 * beamAlpha;

            pA.set(-0.74, AXIS_Y + h, RAIL_Z);
            pB.set(xLens, AXIS_Y + h, RAIL_Z);
            positionBeam(mIn, pA, pB);

            // Refract through focal point (xFocusDistant, AXIS_Y) and intercept xScreen plane
            const t = (xScreen - xLens) / (xFocusDistant - xLens);
            const yAtScreen = AXIS_Y + h * (1 - t);
            pC.set(xScreen, yAtScreen, RAIL_Z);
            positionBeam(mOut, pB, pC);
        }

        // 2. Steps 2–6 Principal Object-Image Rays
        const objBeams = [ray1In, ray1Out, ray2In, ray2Out, ray3In, ray3Out, axisBeam];
        if (!showObjectRays) {
            objBeams.forEach((b) => {
                b.visible = false;
            });
            return;
        }

        const xObj = cmToX(0);
        const u = snapshot.lensCm;
        const f = snapshot.trueF || 15.0;
        const vExact = u > f + 0.5 ? (f * u) / (u - f) : 60.0;
        const xImg = xLens + vExact * CM_TO_WORLD;
        const hObj = 0.02; // Fits inside radius 0.068 glass lens even at 3.0x magnification
        const hImg = -hObj * (vExact / u);

        const tScreen = (xScreen - xLens) / Math.max(0.001, xImg - xLens);
        const glow = snapshot.lampGlow ?? 1.0;

        ray1In.material.opacity = 0.9 * glow;
        ray1Out.material.opacity = 0.9 * glow;
        ray2In.material.opacity = 0.85 * glow;
        ray2Out.material.opacity = 0.85 * glow;
        ray3In.material.opacity = 0.85 * glow;
        ray3Out.material.opacity = 0.85 * glow;
        axisBeam.material.opacity = 0.3 * glow;

        // Principal Optical Axis
        pA.set(xObj, AXIS_Y, RAIL_Z);
        pC.set(xScreen, AXIS_Y, RAIL_Z);
        positionBeam(axisBeam, pA, pC);

        // Ray 1 (Gold): Parallel to axis -> refracts through focal point F
        const yHit1 = AXIS_Y + hObj;
        const yScr1 = yHit1 + (AXIS_Y + hImg - yHit1) * tScreen;
        pA.set(xObj, yHit1, RAIL_Z);
        pB.set(xLens, yHit1, RAIL_Z);
        pC.set(xScreen, yScr1, RAIL_Z);
        positionBeam(ray1In, pA, pB);
        positionBeam(ray1Out, pB, pC);

        // Ray 2 (Cyan): Straight through Optical Centre O (undeviated)
        const yHit2 = AXIS_Y;
        const yScr2 = yHit2 + (AXIS_Y + hImg - yHit2) * tScreen;
        pA.set(xObj, AXIS_Y + hObj, RAIL_Z);
        pB.set(xLens, yHit2, RAIL_Z);
        pC.set(xScreen, yScr2, RAIL_Z);
        positionBeam(ray2In, pA, pB);
        positionBeam(ray2Out, pB, pC);

        // Ray 3 (Orange): Through near focal point F' -> emerges parallel to axis
        const yHit3 = AXIS_Y + hImg;
        const yScr3 = yHit3;
        pA.set(xObj, AXIS_Y + hObj, RAIL_Z);
        pB.set(xLens, yHit3, RAIL_Z);
        pC.set(xScreen, yScr3, RAIL_Z);
        positionBeam(ray3In, pA, pB);
        positionBeam(ray3Out, pB, pC);
    }

    function syncWithState(snapshot) {
        if (!snapshot) return;
        latestSnapshot = snapshot;

        // 1. Lamp Position & Illumination
        const mp = snapshot.lampMountProgress ?? 0;
        const arcLift = Math.sin(mp * Math.PI) * 0.14;
        lampGroup.position.lerpVectors(lampRestPos, lampMountedPos, mp);
        lampGroup.position.y += arcLift;

        const glow = snapshot.lampGlow ?? 0;
        crossWireMat.emissiveIntensity = glow * 1.85;
        lampLight.intensity = glow * 1.4;

        // 2. Convex Lens & White Screen Carriage Positions
        const lensX = cmToX(snapshot.lensCm);
        const screenX = cmToX(snapshot.screenCm);
        lensGroup.position.x = lensX;
        screenGroup.position.x = screenX;

        // 3. Keep 3D Labels Gliding with Moving Carriages
        labelAnchors[0].pos.set(
            lampGroup.position.x - 0.04,
            lampGroup.position.y + 0.44,
            lampGroup.position.z
        );
        labelAnchors[1].pos.set(lensX, 0.94, RAIL_Z);
        labelAnchors[2].pos.set(screenX, 0.96, RAIL_Z);

        // 4. Refresh Live Screen Projection, Volumetric Rays & 1/v vs 1/u Plotter
        screenCanvas.draw(snapshot);
        plotterCanvas.draw(snapshot);
        updateOpticalRays(snapshot);
    }

    // =========================================================================
    // 9. CAMERA PRESETS & SMOOTH TRANSITIONS
    // =========================================================================
    let cameraTransition = null;

    function setCameraPreset(presetName) {
        const lensX = lensGroup.position.x;
        const screenX = screenGroup.position.x;

        let targetPos;
        let targetLook;

        if (presetName === 'bench') {
            targetPos = new THREE.Vector3(-0.28, 1.18, 1.68);
            targetLook = new THREE.Vector3(0.02, 0.74, 0.04);
        } else if (presetName === 'screen') {
            targetPos = new THREE.Vector3(screenX - 0.42, 0.86, RAIL_Z + 0.32);
            targetLook = new THREE.Vector3(screenX, AXIS_Y, RAIL_Z);
        } else if (presetName === 'lens') {
            targetPos = new THREE.Vector3(lensX - 0.12, 0.96, RAIL_Z + 0.58);
            targetLook = new THREE.Vector3(lensX, AXIS_Y - 0.02, RAIL_Z);
        } else if (presetName === 'lamp') {
            targetPos = new THREE.Vector3(
                lampGroup.position.x + 0.34,
                0.92,
                lampGroup.position.z + 0.42
            );
            targetLook = new THREE.Vector3(lampGroup.position.x - 0.04, AXIS_Y, lampGroup.position.z);
        } else if (presetName === 'plotter') {
            targetPos = new THREE.Vector3(0.18, 0.82, 0.46);
            targetLook = new THREE.Vector3(0.18, 0.68, -0.32);
        }

        if (targetPos && targetLook) {
            cameraTransition = { targetPos, targetLook, framesLeft: 42 };
        }
    }

    function updateCamera() {
        if (cameraTransition) {
            camera.position.lerp(cameraTransition.targetPos, 0.11);
            controls.target.lerp(cameraTransition.targetLook, 0.11);
            cameraTransition.framesLeft -= 1;
            if (cameraTransition.framesLeft <= 0) cameraTransition = null;
        }
        controls.update();
    }

    function handleResize() {
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight - 64;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
    }
    window.addEventListener('resize', handleResize);

    function cleanup() {
        window.removeEventListener('resize', handleResize);
        controls.dispose();
        ruleTex.dispose();
        crossWireTex.dispose();
        screenCanvas.tex.dispose();
        plotterCanvas.tex.dispose();
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
            container.removeChild(renderer.domElement);
        }
    }

    return {
        scene,
        camera,
        renderer,
        controls,
        lampGroup,
        lensGroup,
        screenGroup,
        raysGroup,
        focalMarkerLeft,
        focalMarkerRight,
        labelAnchors,
        getLatestSnapshot: () => latestSnapshot,
        syncWithState,
        setCameraPreset,
        updateCamera,
        cleanup,
    };
}

export default createLabScene;