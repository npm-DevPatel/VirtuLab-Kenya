import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildLabRoomAndBench } from '../shared/labEnvironment.js';

const BENCH_Y = 0.50;
const PIVOT_X = -0.05;
const PIVOT_Y = 1.48;
const PIVOT_Z = 0.0;
const BOB_RADIUS = 0.028;

// Procedural 100 cm Metre Rule texture (top = 0 cm at pivot Y=1.48, down to 100 cm at Y=0.48)
function createMetreRuleTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 160;
    canvas.height = 1024;
    const ctx = canvas.getContext('2d');

    // Warm varnished boxwood background
    const grad = ctx.createLinearGradient(0, 0, canvas.width, 0);
    grad.addColorStop(0, '#e3c38a');
    grad.addColorStop(0.5, '#efd4a0');
    grad.addColorStop(1, '#d8b474');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle wood grain
    ctx.strokeStyle = 'rgba(130, 88, 36, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 6; x < canvas.width; x += 8) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + Math.sin(x) * 3, canvas.height);
        ctx.stroke();
    }

    // Metric graduation ticks from 0 cm (top, y=14) to 98 cm (bottom, y=1010)
    const topPad = 14;
    const pxPerCm = (canvas.height - 28) / 98;
    ctx.fillStyle = '#1f2937';
    ctx.strokeStyle = '#1f2937';
    ctx.font = 'bold 20px "IBM Plex Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    for (let mm = 0; mm <= 980; mm += 2) {
        const cm = mm / 10;
        const y = topPad + cm * pxPerCm;
        const isMajor = mm % 100 === 0;
        const isHalf = mm % 50 === 0 && !isMajor;
        const isCm = mm % 10 === 0 && !isMajor && !isHalf;

        let tickW = 14;
        ctx.lineWidth = 1.1;
        if (isMajor) {
            tickW = 54;
            ctx.lineWidth = 2.6;
        } else if (isHalf) {
            tickW = 40;
            ctx.lineWidth = 2.0;
        } else if (isCm) {
            tickW = 28;
            ctx.lineWidth = 1.5;
        }

        // Ticks along right edge (facing pendulum bob)
        ctx.beginPath();
        ctx.moveTo(canvas.width, y);
        ctx.lineTo(canvas.width - tickW, y);
        ctx.stroke();

        if (isMajor && cm <= 90) {
            ctx.fillText(`${cm}`, 14, y);
        }
    }

    // "cm" unit stamp near top
    ctx.font = 'bold 18px "IBM Plex Sans", sans-serif';
    ctx.fillStyle = '#7c2d12';
    ctx.fillText('cm', 14, 46);

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 8;
    return tex;
}

// Procedural ±20° Protractor Arc Texture
function createProtractorTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    ctx.clearRect(0, 0, 512, 256);

    const cx = 256;
    const cy = 22;
    const outerR = 212;
    const innerR = 128;

    // Semi-transparent tinted acrylic arc body (-32° to +32°)
    const minAng = Math.PI / 2 - (32 * Math.PI) / 180;
    const maxAng = Math.PI / 2 + (32 * Math.PI) / 180;

    ctx.beginPath();
    ctx.arc(cx, cy, outerR, minAng, maxAng, false);
    ctx.arc(cx, cy, innerR, maxAng, minAng, true);
    ctx.closePath();
    ctx.fillStyle = 'rgba(241, 248, 252, 0.82)';
    ctx.fill();
    ctx.strokeStyle = '#0f5257';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Safe small-angle green band (-10° to +10°)
    const safeMin = Math.PI / 2 - (10 * Math.PI) / 180;
    const safeMax = Math.PI / 2 + (10 * Math.PI) / 180;
    ctx.beginPath();
    ctx.arc(cx, cy, outerR - 4, safeMin, safeMax, false);
    ctx.arc(cx, cy, outerR - 22, safeMax, safeMin, true);
    ctx.closePath();
    ctx.fillStyle = 'rgba(16, 185, 129, 0.28)';
    ctx.fill();

    // Degree tick marks (-25° to +25°)
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let deg = -25; deg <= 25; deg += 1) {
        const rad = Math.PI / 2 - (deg * Math.PI) / 180;
        const isTen = deg % 10 === 0;
        const isFive = deg % 5 === 0 && !isTen;

        const r1 = outerR;
        const r2 = isTen ? outerR - 30 : isFive ? outerR - 22 : outerR - 12;

        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(rad) * r1, cy + Math.sin(rad) * r1);
        ctx.lineTo(cx + Math.cos(rad) * r2, cy + Math.sin(rad) * r2);
        ctx.strokeStyle = Math.abs(deg) === 10 ? '#dc2626' : '#0f172a';
        ctx.lineWidth = isTen ? 3.2 : isFive ? 2.0 : 1.1;
        ctx.stroke();

        if (isTen) {
            const rLabel = outerR - 50;
            ctx.font = 'bold 20px "IBM Plex Mono", monospace';
            ctx.fillStyle = Math.abs(deg) === 10 ? '#b91c1c' : '#0f172a';
            ctx.fillText(
                `${deg === 0 ? '0°' : `${Math.abs(deg)}°`}`,
                cx + Math.cos(rad) * rLabel,
                cy + Math.sin(rad) * rLabel
            );
        }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 8;
    return tex;
}

// Live Digital Stopwatch LCD Renderer
function createStopwatchScreen() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 320;
    const ctx = canvas.getContext('2d');
    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 8;

    function draw(elapsed, oscCount, running, timeScale) {
        // Classic greenish-silver backlit LCD
        const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
        grad.addColorStop(0, '#c7d8c6');
        grad.addColorStop(1, '#b4cab2');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Inner LCD bezel border
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 6;
        ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);

        // Top status bar
        ctx.fillStyle = '#1e293b';
        ctx.font = 'bold 22px "IBM Plex Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText('CHRONO-LAB 0.01s', 28, 48);

        // Running / Ready status pill
        ctx.fillStyle = running ? '#047857' : elapsed > 0 ? '#1d4ed8' : '#475569';
        ctx.fillRect(344, 24, 142, 34);
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 20px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        const badgeText = running
            ? timeScale > 1.2
                ? `${timeScale.toFixed(1)}x SIM`
                : 'TIMING'
            : elapsed > 0
                ? 'STOPPED'
                : 'READY';
        ctx.fillText(badgeText, 415, 48);

        // Main digital time readout (00.00 s)
        const mins = Math.floor(elapsed / 60);
        const secs = elapsed % 60;
        const timeStr = `${String(mins).padStart(2, '0')}:${secs.toFixed(2).padStart(5, '0')}`;

        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 94px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(timeStr, canvas.width / 2, 166);

        // Divider line
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(28, 206);
        ctx.lineTo(canvas.width - 28, 206);
        ctx.stroke();

        // Bottom Oscillation Counter & Period preview
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 30px "IBM Plex Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`OSC: ${String(oscCount).padStart(2, '0')} / 20`, 30, 260);

        ctx.textAlign = 'right';
        ctx.font = 'bold 26px "IBM Plex Mono", monospace';
        ctx.fillStyle = '#1e3a8a';
        const estT = oscCount > 0 ? (elapsed / oscCount).toFixed(2) : '--';
        ctx.fillText(`T ≈ ${estT} s`, canvas.width - 30, 260);

        // Progress bar along bottom edge
        const pct = Math.min(1, oscCount / 20);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
        ctx.fillRect(28, 282, canvas.width - 56, 14);
        ctx.fillStyle = '#0f5257';
        ctx.fillRect(28, 282, (canvas.width - 56) * pct, 14);

        tex.needsUpdate = true;
    }

    draw(0, 0, false, 1.0);
    return { texture: tex, draw };
}

// Live KCSE T² vs L Graph Board Renderer
function createGraphBoardScreen() {
    const canvas = document.createElement('canvas');
    canvas.width = 768;
    canvas.height = 640;
    const ctx = canvas.getContext('2d');
    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 8;

    const padL = 88;
    const padR = 36;
    const padT = 66;
    const padB = 74;
    const plotW = canvas.width - padL - padR;
    const plotH = canvas.height - padT - padB;

    const maxL = 0.90; // m
    const maxT2 = 3.60; // s²

    const toX = (L) => padL + (L / maxL) * plotW;
    const toY = (T2) => padT + plotH - (T2 / maxT2) * plotH;

    function draw(snapshot) {
        const readings = snapshot.readings || [];
        const lineP = snapshot.graphLineProgress || 0;
        const triP = snapshot.graphTriangleProgress || 0;
        const slope = snapshot.calculatedSlope;
        const gVal = snapshot.calculatedG;
        const revealed = snapshot.gravityRevealed;

        // Warm cream KCSE graph sheet
        ctx.fillStyle = '#fbfaf5';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Header banner
        ctx.fillStyle = '#0f5257';
        ctx.fillRect(0, 0, canvas.width, 48);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 22px "IBM Plex Sans", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('KCSE 232/3 GRAPH: T² (s²) vs LENGTH L (m)', 22, 31);

        ctx.textAlign = 'right';
        ctx.font = '600 18px "IBM Plex Mono", monospace';
        ctx.fillStyle = '#cbd5e1';
        ctx.fillText(`${readings.length} / 5 pts`, canvas.width - 22, 31);

        // Fine millimetre-style graph paper grid
        for (let i = 0; i <= 45; i++) {
            const L = (i / 45) * maxL;
            const x = toX(L);
            const isMajor = i % 5 === 0;
            ctx.strokeStyle = isMajor ? 'rgba(15, 82, 87, 0.24)' : 'rgba(15, 82, 87, 0.08)';
            ctx.lineWidth = isMajor ? 1.4 : 0.7;
            ctx.beginPath();
            ctx.moveTo(x, padT);
            ctx.lineTo(x, padT + plotH);
            ctx.stroke();
        }
        for (let j = 0; j <= 36; j++) {
            const T2 = (j / 36) * maxT2;
            const y = toY(T2);
            const isMajor = j % 4 === 0;
            ctx.strokeStyle = isMajor ? 'rgba(15, 82, 87, 0.24)' : 'rgba(15, 82, 87, 0.08)';
            ctx.lineWidth = isMajor ? 1.4 : 0.7;
            ctx.beginPath();
            ctx.moveTo(padL, y);
            ctx.lineTo(padL + plotW, y);
            ctx.stroke();
        }

        // Axes
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(padL, padT - 10);
        ctx.lineTo(padL, padT + plotH);
        ctx.lineTo(padL + plotW + 12, padT + plotH);
        ctx.stroke();

        // Axis ticks & numbers
        ctx.fillStyle = '#1e293b';
        ctx.font = '600 17px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        for (let i = 0; i <= 9; i++) {
            const L = i * 0.1;
            ctx.fillText(L.toFixed(1), toX(L), padT + plotH + 24);
        }
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        for (let j = 0; j <= 9; j++) {
            const T2 = j * 0.4;
            ctx.fillText(T2.toFixed(1), padL - 12, toY(T2));
        }

        // Axis titles
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 20px "IBM Plex Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Pendulum Length, L (m)', padL + plotW / 2, canvas.height - 18);

        ctx.save();
        ctx.translate(26, padT + plotH / 2);
        ctx.rotate(-Math.PI / 2);
        ctx.fillText('Period Squared, T² (s²)', 0, 0);
        ctx.restore();

        // Animated Best-Fit Straight Line through origin (0,0) -> (0.86, 3.46)
        if (lineP > 0) {
            const sVal = slope || 4.025;
            const endL = 0.86 * lineP;
            const endT2 = sVal * endL;

            ctx.strokeStyle = '#0f5257';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(toX(0), toY(0));
            ctx.lineTo(toX(endL), toY(endT2));
            ctx.stroke();
        }

        // Animated KCSE Gradient Right Triangle: L1=0.20 to L2=0.80
        if (triP > 0) {
            const sVal = slope || 4.025;
            const L1 = 0.20;
            const L2 = 0.80;
            const y1 = sVal * L1;
            const y2 = sVal * L2;

            const x1 = toX(L1);
            const x2 = toX(L2);
            const py1 = toY(y1);
            const py2 = toY(y2);

            // Fill subtle triangle tint
            ctx.fillStyle = `rgba(217, 119, 6, ${0.12 * triP})`;
            ctx.beginPath();
            ctx.moveTo(x1, py1);
            ctx.lineTo(x1 + (x2 - x1) * triP, py1);
            ctx.lineTo(x1 + (x2 - x1) * triP, py1 + (py2 - py1) * triP);
            ctx.closePath();
            ctx.fill();

            // Dashed horizontal & vertical legs
            ctx.save();
            ctx.setLineDash([8, 6]);
            ctx.strokeStyle = '#d97706';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(x1, py1);
            ctx.lineTo(x1 + (x2 - x1) * triP, py1);
            ctx.stroke();

            if (triP > 0.35) {
                const vProg = Math.min(1, (triP - 0.35) / 0.65);
                ctx.beginPath();
                ctx.moveTo(x2, py1);
                ctx.lineTo(x2, py1 + (py2 - py1) * vProg);
                ctx.stroke();
            }
            ctx.restore();

            if (triP > 0.8) {
                ctx.fillStyle = '#b45309';
                ctx.font = 'bold 18px "IBM Plex Mono", monospace';
                ctx.textAlign = 'center';
                ctx.fillText('ΔL = 0.600 m', (x1 + x2) / 2, py1 + 22);

                ctx.textAlign = 'left';
                ctx.fillText(`ΔT² = ${(y2 - y1).toFixed(2)} s²`, x2 - 146, (py1 + py2) / 2 - 6);
            }
        }

        // Plotted KCSE Data Points (⊗ cross-in-circle markers)
        for (const r of readings) {
            const px = toX(r.L);
            const py = toY(r.T2);

            ctx.strokeStyle = '#dc2626';
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.arc(px, py, 9, 0, Math.PI * 2);
            ctx.stroke();

            ctx.beginPath();
            ctx.moveTo(px - 6, py - 6);
            ctx.lineTo(px + 6, py + 6);
            ctx.moveTo(px + 6, py - 6);
            ctx.lineTo(px - 6, py + 6);
            ctx.stroke();

            ctx.fillStyle = '#0f172a';
            ctx.font = '600 14px "IBM Plex Mono", monospace';
            ctx.textAlign = 'right';
            ctx.fillText(`(${r.L.toFixed(2)}, ${r.T2.toFixed(2)})`, px - 14, py - 10);
        }

        // Formula & Result Card in Top-Left of Plot
        if (slope !== null || revealed) {
            const boxX = padL + 18;
            const boxY = padT + 14;
            const boxW = 300;
            const boxH = revealed ? 128 : 74;

            ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
            ctx.fillRect(boxX, boxY, boxW, boxH);
            ctx.strokeStyle = revealed ? '#059669' : '#0f5257';
            ctx.lineWidth = 3;
            ctx.strokeRect(boxX, boxY, boxW, boxH);

            ctx.textAlign = 'left';
            ctx.textBaseline = 'alphabetic';
            ctx.fillStyle = '#0f172a';
            ctx.font = 'bold 18px "IBM Plex Mono", monospace';
            ctx.fillText(`T² = (4π² / g) · L`, boxX + 14, boxY + 28);
            ctx.fillStyle = '#0f5257';
            ctx.fillText(`Slope S = ${(slope || 4.025).toFixed(3)} s²/m`, boxX + 14, boxY + 56);

            if (revealed) {
                ctx.fillStyle = '#047857';
                ctx.font = 'bold 26px "IBM Plex Mono", monospace';
                ctx.fillText(`g = 4π²/S = ${(gVal || 9.81).toFixed(2)} m/s²`, boxX + 14, boxY + 94);
                ctx.font = '600 15px "IBM Plex Sans", sans-serif';
                ctx.fillStyle = '#475569';
                ctx.fillText('KCSE Verified (Std: 9.81 m/s²)', boxX + 14, boxY + 116);
            }
        }

        tex.needsUpdate = true;
    }

    draw({ readings: [], graphLineProgress: 0, graphTriangleProgress: 0 });
    return { texture: tex, draw };
}

export function createLabScene(container) {
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xeef2f6);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.05, 40);
    camera.position.set(0.05, 1.32, 2.02);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);

    // OrbitControls kept inside the 4-walled laboratory room
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.target.set(0.04, 0.94, -0.02);
    controls.minDistance = 0.32;
    controls.maxDistance = 3.2;
    controls.maxPolarAngle = Math.PI * 0.49;

    // Shared 4-Walled Kenyan School Laboratory Room & Bench (Bench surface Y = 0.50)
    buildLabRoomAndBench(scene);

    // Lighting
    const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0xd6cfc2, 0.72);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xfffbeb, 1.05);
    dirLight.position.set(1.8, 3.2, 2.2);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    dirLight.shadow.camera.near = 0.5;
    dirLight.shadow.camera.far = 9;
    dirLight.shadow.camera.left = -1.8;
    dirLight.shadow.camera.right = 1.8;
    dirLight.shadow.camera.top = 2.2;
    dirLight.shadow.camera.bottom = -1.2;
    dirLight.shadow.bias = -0.0005;
    scene.add(dirLight);

    const fillLight = new THREE.DirectionalLight(0xe0f2fe, 0.35);
    fillLight.position.set(-2.0, 1.8, 1.4);
    scene.add(fillLight);

    // Materials
    const castIronMat = new THREE.MeshStandardMaterial({
        color: 0x1e242b,
        roughness: 0.78,
        metalness: 0.35,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
        color: 0xdbe2e8,
        roughness: 0.22,
        metalness: 0.92,
    });
    const brassMat = new THREE.MeshStandardMaterial({
        color: 0xd4a438,
        roughness: 0.24,
        metalness: 0.88,
        emissive: 0x000000,
        emissiveIntensity: 0.0,
    });
    const corkMat = new THREE.MeshStandardMaterial({
        color: 0xb68a56,
        roughness: 0.92,
        metalness: 0.0,
    });
    const woodMat = new THREE.MeshStandardMaterial({
        color: 0x8b5a2b,
        roughness: 0.72,
        metalness: 0.04,
    });
    const threadMat = new THREE.MeshStandardMaterial({
        color: 0xf4f1ea,
        roughness: 0.9,
        metalness: 0.0,
    });

    // =========================================================================
    // 1. HEAVY CAST-IRON RETORT STAND, TALL ROD & SPLIT-CORK CLAMP
    // =========================================================================
    const standGroup = new THREE.Group();
    scene.add(standGroup);

    // Cast-iron rectangular base sitting squarely on bench (Y = 0.50)
    const standBase = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.024, 0.16), castIronMat);
    standBase.position.set(-0.34, BENCH_Y + 0.012, -0.02);
    standBase.castShadow = true;
    standBase.receiveShadow = true;
    standGroup.add(standBase);

    // Rod collar nut
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.028, 20), castIronMat);
    collar.position.set(-0.38, BENCH_Y + 0.036, -0.02);
    standGroup.add(collar);

    // Tall vertical chrome retort rod (from Y = 0.524 up to Y = 1.58)
    const rodHeight = 1.056;
    const retortRod = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, rodHeight, 20), chromeMat);
    retortRod.position.set(-0.38, BENCH_Y + 0.024 + rodHeight / 2, -0.02);
    retortRod.castShadow = true;
    standGroup.add(retortRod);

    // Bosshead block at Y = 1.495
    const bosshead = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.046, 0.036), castIronMat);
    bosshead.position.set(-0.38, 1.495, -0.02);
    bosshead.castShadow = true;
    standGroup.add(bosshead);

    // Brass thumbscrew on bosshead
    const thumbScrewShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.032, 12), brassMat);
    thumbScrewShaft.rotation.z = Math.PI / 2;
    thumbScrewShaft.position.set(-0.408, 1.495, -0.02);
    standGroup.add(thumbScrewShaft);

    const thumbScrewKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.008, 18), brassMat);
    thumbScrewKnob.rotation.z = Math.PI / 2;
    thumbScrewKnob.position.set(-0.425, 1.495, -0.02);
    standGroup.add(thumbScrewKnob);

    // Horizontal clamp arm reaching from X = -0.38 to pivot X = -0.05
    const armLen = Math.abs(PIVOT_X - -0.38);
    const clampArm = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, armLen, 16), chromeMat);
    clampArm.rotation.z = Math.PI / 2;
    clampArm.position.set(-0.38 + armLen / 2, 1.495, -0.02);
    clampArm.castShadow = true;
    standGroup.add(clampArm);

    // Clamp jaw U-yoke right around the split cork at PIVOT_X
    const clampYoke = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.026, 0.044), castIronMat);
    clampYoke.position.set(PIVOT_X, 1.495, -0.01);
    clampYoke.castShadow = true;
    standGroup.add(clampYoke);

    // Animated Split-Cork Halves gripping the thread at (PIVOT_X, PIVOT_Y + 0.016, PIVOT_Z)
    const corkLeft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.013, 0.011, 0.034, 16, 1, false, Math.PI / 2, Math.PI),
        corkMat
    );
    corkLeft.position.set(PIVOT_X - 0.006, PIVOT_Y + 0.016, PIVOT_Z);
    corkLeft.castShadow = true;
    standGroup.add(corkLeft);

    const corkRight = new THREE.Mesh(
        new THREE.CylinderGeometry(0.013, 0.011, 0.034, 16, 1, false, -Math.PI / 2, Math.PI),
        corkMat
    );
    corkRight.position.set(PIVOT_X + 0.006, PIVOT_Y + 0.016, PIVOT_Z);
    corkRight.castShadow = true;
    standGroup.add(corkRight);

    // Excess thread tail draping over top of split cork toward the retort rod
    const excessThreadCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(PIVOT_X, PIVOT_Y + 0.032, PIVOT_Z),
        new THREE.Vector3(PIVOT_X - 0.02, PIVOT_Y + 0.052, PIVOT_Z - 0.005),
        new THREE.Vector3(PIVOT_X - 0.05, PIVOT_Y + 0.036, PIVOT_Z - 0.015),
        new THREE.Vector3(PIVOT_X - 0.08, PIVOT_Y - 0.02, PIVOT_Z - 0.018),
    ]);
    const excessThreadMesh = new THREE.Mesh(
        new THREE.TubeGeometry(excessThreadCurve, 18, 0.0014, 8, false),
        threadMat
    );
    excessThreadMesh.visible = false;
    standGroup.add(excessThreadMesh);

    // =========================================================================
    // 2. PROTRACTOR ARC SCALE & EQUILIBRIUM REFERENCE LINE
    // =========================================================================
    const protractorTex = createProtractorTexture();
    const protractorMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(0.32, 0.16),
        new THREE.MeshBasicMaterial({
            map: protractorTex,
            transparent: true,
            side: THREE.DoubleSide,
            depthWrite: false,
        })
    );
    // Center of protractor arc sits directly at PIVOT_Y (top of canvas cy=22/256 -> offset down)
    protractorMesh.position.set(PIVOT_X, PIVOT_Y - 0.066, PIVOT_Z - 0.018);
    scene.add(protractorMesh);

    // Vertical dashed equilibrium reference guide (θ = 0°)
    const eqPoints = [
        new THREE.Vector3(PIVOT_X, PIVOT_Y, PIVOT_Z - 0.022),
        new THREE.Vector3(PIVOT_X, BENCH_Y + 0.04, PIVOT_Z - 0.022),
    ];
    const eqGeom = new THREE.BufferGeometry().setFromPoints(eqPoints);
    const eqMat = new THREE.LineDashedMaterial({
        color: 0x0f5257,
        dashSize: 0.018,
        gapSize: 0.014,
        transparent: true,
        opacity: 0.5,
    });
    const eqLine = new THREE.Line(eqGeom, eqMat);
    eqLine.computeLineDistances();
    scene.add(eqLine);

    // =========================================================================
    // 3. PENDULUM PIVOT GROUP (TAUT THREAD + BRASS BOB + MOTION TRAIL ARC)
    // =========================================================================
    const pendulumPivot = new THREE.Group();
    pendulumPivot.position.set(PIVOT_X, PIVOT_Y, PIVOT_Z);
    scene.add(pendulumPivot);

    // Taut cotton thread (unit height 1.0 scaled dynamically to L)
    const stringMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0016, 0.0016, 1.0, 10),
        threadMat
    );
    stringMesh.position.y = -0.5;
    stringMesh.castShadow = true;
    pendulumPivot.add(stringMesh);

    // Bob assembly (eyelet hook + machined brass sphere)
    const bobGroup = new THREE.Group();
    pendulumPivot.add(bobGroup);

    const bobSphere = new THREE.Mesh(new THREE.SphereGeometry(BOB_RADIUS, 32, 24), brassMat);
    bobSphere.castShadow = true;
    bobSphere.receiveShadow = true;
    bobGroup.add(bobSphere);

    // Engraved equator band on bob to clearly mark the centre of mass for ruler alignment
    const equatorRing = new THREE.Mesh(
        new THREE.TorusGeometry(BOB_RADIUS + 0.0007, 0.0012, 10, 32),
        new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.4, metalness: 0.6 })
    );
    equatorRing.rotation.x = Math.PI / 2;
    bobGroup.add(equatorRing);

    const bobEyelet = new THREE.Mesh(new THREE.TorusGeometry(0.006, 0.0018, 10, 18), brassMat);
    bobEyelet.position.y = BOB_RADIUS + 0.004;
    bobGroup.add(bobEyelet);

    // Subtle SHM motion trajectory arc behind the bob
    const arcSegments = 40;
    const arcPositions = new Float32Array((arcSegments + 1) * 3);
    const arcGeom = new THREE.BufferGeometry();
    arcGeom.setAttribute('position', new THREE.BufferAttribute(arcPositions, 3));
    const arcMat = new THREE.LineBasicMaterial({
        color: 0xd97706,
        transparent: true,
        opacity: 0.45,
    });
    const motionArcLine = new THREE.Line(arcGeom, arcMat);
    motionArcLine.position.set(PIVOT_X, PIVOT_Y, PIVOT_Z - 0.012);
    motionArcLine.visible = false;
    scene.add(motionArcLine);

    function updateMotionArc(lengthM) {
        const posAttr = arcGeom.attributes.position;
        const maxA = (10.5 * Math.PI) / 180;
        for (let i = 0; i <= arcSegments; i++) {
            const a = -maxA + (i / arcSegments) * (2 * maxA);
            posAttr.setXYZ(i, Math.sin(a) * lengthM, -Math.cos(a) * lengthM, 0);
        }
        posAttr.needsUpdate = true;
    }

    // Wooden Bob Resting Tray (front-center of bench, used in Step 1 before mounting)
    const bobTrayGroup = new THREE.Group();
    bobTrayGroup.position.set(0.05, BENCH_Y, 0.22);
    scene.add(bobTrayGroup);

    const trayBase = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.012, 0.09), woodMat);
    trayBase.position.y = 0.006;
    trayBase.castShadow = true;
    trayBase.receiveShadow = true;
    bobTrayGroup.add(trayBase);

    const trayRimMat = new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.75 });
    const rimF = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.02, 0.008), trayRimMat);
    rimF.position.set(0, 0.014, 0.041);
    bobTrayGroup.add(rimF);
    const rimB = rimF.clone();
    rimB.position.z = -0.041;
    bobTrayGroup.add(rimB);
    const rimL = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.02, 0.09), trayRimMat);
    rimL.position.set(-0.051, 0.014, 0);
    bobTrayGroup.add(rimL);
    const rimR = rimL.clone();
    rimR.position.x = 0.051;
    bobTrayGroup.add(rimR);

    // Separate unmounted bob clone sitting in tray during Step 1 (hidden once mounted)
    const unmountedBob = bobGroup.clone();
    unmountedBob.position.set(0.05, BENCH_Y + 0.012 + BOB_RADIUS, 0.22);
    scene.add(unmountedBob);

    // =========================================================================
    // 4. STANDING 100 CM METRE RULE & SLIDING ACRYLIC SET-SQUARE
    // =========================================================================
    const rulerGroup = new THREE.Group();
    rulerGroup.position.set(-0.20, BENCH_Y, -0.12);
    scene.add(rulerGroup);

    // Weighted wooden stand foot (clear of retort base and swing plane)
    const rulerFoot = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.022, 0.068), woodMat);
    rulerFoot.position.y = 0.011;
    rulerFoot.castShadow = true;
    rulerFoot.receiveShadow = true;
    rulerGroup.add(rulerFoot);

    // Vertical 100 cm Metre Rule (top aligns cleanly with PIVOT_Y = 1.48)
    const rulerTex = createMetreRuleTexture();
    const rulerMats = [
        new THREE.MeshStandardMaterial({ color: 0xd4b073, roughness: 0.7 }),
        new THREE.MeshStandardMaterial({ color: 0xd4b073, roughness: 0.7 }),
        new THREE.MeshStandardMaterial({ color: 0xd4b073, roughness: 0.7 }),
        new THREE.MeshStandardMaterial({ color: 0xd4b073, roughness: 0.7 }),
        new THREE.MeshStandardMaterial({ map: rulerTex, roughness: 0.55 }), // front face
        new THREE.MeshStandardMaterial({ color: 0xd4b073, roughness: 0.7 }),
    ];
    const rulerHeight = 0.98;
    const rulerMesh = new THREE.Mesh(new THREE.BoxGeometry(0.036, rulerHeight, 0.008), rulerMats);
    rulerMesh.position.set(0, rulerHeight / 2, 0); // Y=0.50 to Y=1.48!
    rulerMesh.castShadow = true;
    rulerGroup.add(rulerMesh);

    // Sliding Transparent Acrylic Set-Square Pointer (glides to exact bob centre height)
    const setSquareGroup = new THREE.Group();
    const sqShape = new THREE.Shape();
    sqShape.moveTo(0, 0);
    sqShape.lineTo(0.145, 0);
    sqShape.lineTo(0, 0.095);
    sqShape.closePath();

    const setSquareMesh = new THREE.Mesh(
        new THREE.ExtrudeGeometry(sqShape, { depth: 0.004, bevelEnabled: false }),
        new THREE.MeshPhysicalMaterial({
            color: 0x38bdf8,
            transparent: true,
            opacity: 0.36,
            roughness: 0.12,
            transmission: 0.35,
            side: THREE.DoubleSide,
        })
    );
    setSquareGroup.add(setSquareMesh);

    // High-visibility red alignment edge along the bottom horizontal leg of the set-square
    const alignStrip = new THREE.Mesh(
        new THREE.BoxGeometry(0.146, 0.004, 0.006),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 })
    );
    alignStrip.position.set(0.073, 0, 0.002);
    setSquareGroup.add(alignStrip);

    setSquareGroup.position.set(-0.182, PIVOT_Y - 0.40, -0.095);
    setSquareGroup.visible = false;
    scene.add(setSquareGroup);

    // =========================================================================
    // 5. FIDUCIAL MARKER PIN ON PLASTICINE BLOCK (EQUILIBRIUM REFERENCE)
    // =========================================================================
    const fiducialGroup = new THREE.Group();
    fiducialGroup.position.set(PIVOT_X, BENCH_Y, -0.072);
    scene.add(fiducialGroup);

    const plasticineMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.85 });
    const plasticineBlock = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.024, 0.024, 18),
        plasticineMat
    );
    plasticineBlock.position.y = 0.012;
    plasticineBlock.castShadow = true;
    fiducialGroup.add(plasticineBlock);

    const pinNeedle = new THREE.Mesh(new THREE.CylinderGeometry(0.0018, 0.0018, 0.14, 10), chromeMat);
    pinNeedle.position.y = 0.09;
    fiducialGroup.add(pinNeedle);

    const pinHeadMat = new THREE.MeshStandardMaterial({
        color: 0xef4444,
        roughness: 0.3,
        emissive: 0xef4444,
        emissiveIntensity: 0.15,
    });
    const pinHead = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 16, 16), pinHeadMat);
    pinHead.position.y = 0.162;
    fiducialGroup.add(pinHead);
    fiducialGroup.visible = false;

    // =========================================================================
    // 6. 3D BENCH DIGITAL STOPWATCH (LIVE CANVAS LCD + TACTILE BUTTONS)
    // =========================================================================
    const stopwatchGroup = new THREE.Group();
    stopwatchGroup.position.set(0.24, BENCH_Y, 0.18);
    stopwatchGroup.rotation.y = -0.22;
    scene.add(stopwatchGroup);

    // Angled wedge housing
    const swBodyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.15 });
    const swCradle = new THREE.Mesh(new THREE.BoxGeometry(0.148, 0.044, 0.165), swBodyMat);
    swCradle.position.set(0, 0.022, 0);
    swCradle.castShadow = true;
    swCradle.receiveShadow = true;
    stopwatchGroup.add(swCradle);

    // Tilted face group
    const swFaceGroup = new THREE.Group();
    swFaceGroup.position.set(0, 0.046, 0);
    swFaceGroup.rotation.x = -0.34;
    stopwatchGroup.add(swFaceGroup);

    const swBezel = new THREE.Mesh(
        new THREE.BoxGeometry(0.144, 0.016, 0.152),
        new THREE.MeshStandardMaterial({ color: 0x0f5257, roughness: 0.42, metalness: 0.18 })
    );
    swBezel.castShadow = true;
    swFaceGroup.add(swBezel);

    const stopwatchScreen = createStopwatchScreen();
    const swLcdMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(0.122, 0.076),
        new THREE.MeshBasicMaterial({ map: stopwatchScreen.texture })
    );
    swLcdMesh.rotation.x = -Math.PI / 2;
    swLcdMesh.position.set(0, 0.0095, -0.014);
    swFaceGroup.add(swLcdMesh);

    // Physical tactile buttons (Green START / Red STOP)
    const startBtn = new THREE.Mesh(
        new THREE.CylinderGeometry(0.016, 0.017, 0.014, 18),
        new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.35 })
    );
    startBtn.position.set(-0.034, 0.013, 0.046);
    swFaceGroup.add(startBtn);

    const stopBtn = new THREE.Mesh(
        new THREE.CylinderGeometry(0.016, 0.017, 0.014, 18),
        new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 })
    );
    stopBtn.position.set(0.034, 0.013, 0.046);
    swFaceGroup.add(stopBtn);

    // =========================================================================
    // 7. 3D BENCH T² vs L GRAPH PLOTTER BOARD ON HARDWOOD EASEL
    // =========================================================================
    const graphGroup = new THREE.Group();
    graphGroup.position.set(0.45, BENCH_Y, -0.13);
    graphGroup.rotation.y = -0.32;
    scene.add(graphGroup);

    // Easel base resting solidly on bench at Y = 0.50
    const easelBase = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.018, 0.14), woodMat);
    easelBase.position.set(0, 0.009, 0.0);
    easelBase.castShadow = true;
    easelBase.receiveShadow = true;
    graphGroup.add(easelBase);

    // Rear easel strut
    const easelStrut = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.34, 0.016), woodMat);
    easelStrut.position.set(0, 0.16, -0.055);
    easelStrut.rotation.x = 0.24;
    graphGroup.add(easelStrut);

    // Tilted Graph Frame
    const graphBoardHolder = new THREE.Group();
    graphBoardHolder.position.set(0, 0.205, 0.005);
    graphBoardHolder.rotation.x = -0.16;
    graphGroup.add(graphBoardHolder);

    const boardFrameMat = new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.5,
        emissive: 0x000000,
        emissiveIntensity: 0.0,
    });
    const boardBacking = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.355, 0.014), boardFrameMat);
    boardBacking.castShadow = true;
    graphBoardHolder.add(boardBacking);

    const graphScreen = createGraphBoardScreen();
    const graphFace = new THREE.Mesh(
        new THREE.PlaneGeometry(0.396, 0.33),
        new THREE.MeshBasicMaterial({ map: graphScreen.texture })
    );
    graphFace.position.z = 0.008;
    graphBoardHolder.add(graphFace);

    // =========================================================================
    // 8. FLOATING 3D APPARATUS LABELS & DYNAMIC CAMERA PRESETS
    // =========================================================================
    const labelAnchors = [
        {
            title: 'Split-Cork Clamp & Protractor',
            sub: 'Pivot O (Small Angle ≤ 10°)',
            pos: new THREE.Vector3(PIVOT_X, PIVOT_Y + 0.06, PIVOT_Z),
        },
        {
            title: 'Brass Pendulum Bob',
            sub: 'L = 0.40 m (Centre of Mass)',
            pos: new THREE.Vector3(0.05, BENCH_Y + 0.08, 0.22),
        },
        {
            title: '100 cm Metre Rule & Set-Square',
            sub: 'Parallax-Free Length Measure',
            pos: new THREE.Vector3(-0.22, 1.18, -0.12),
        },
        {
            title: 'Fiducial Marker Pin',
            sub: 'Equilibrium Reference (θ = 0°)',
            pos: new THREE.Vector3(PIVOT_X, BENCH_Y + 0.20, -0.072),
        },
        {
            title: 'Digital Stopwatch (0.01 s)',
            sub: 'Times 20 Complete Oscillations',
            pos: new THREE.Vector3(0.24, BENCH_Y + 0.14, 0.18),
        },
        {
            title: 'KCSE T² vs L Graph Board',
            sub: 'Slope S = 4π² / g',
            pos: new THREE.Vector3(0.45, BENCH_Y + 0.42, -0.13),
        },
    ];

    const cameraPresets = {
        bench: {
            pos: new THREE.Vector3(0.05, 1.32, 2.02),
            target: new THREE.Vector3(0.04, 0.94, -0.02),
        },
        pivot: {
            pos: new THREE.Vector3(-0.04, 1.48, 0.56),
            target: new THREE.Vector3(PIVOT_X, 1.43, 0.0),
        },
        bob: {
            pos: new THREE.Vector3(-0.02, 1.12, 0.72),
            target: new THREE.Vector3(-0.09, 1.06, -0.02),
        },
        stopwatch: {
            pos: new THREE.Vector3(0.32, 0.86, 0.58),
            target: new THREE.Vector3(0.24, 0.56, 0.18),
        },
        graph: {
            pos: new THREE.Vector3(0.62, 0.80, 0.46),
            target: new THREE.Vector3(0.45, 0.71, -0.13),
        },
    };

    let targetCamPos = cameraPresets.bench.pos.clone();
    let targetCamLook = cameraPresets.bench.target.clone();
    let isCameraLerping = false;

    const onControlStart = () => {
        isCameraLerping = false;
    };
    controls.addEventListener('start', onControlStart);

    function setCameraPreset(presetId) {
        const preset = cameraPresets[presetId] || cameraPresets.bench;
        targetCamPos.copy(preset.pos);
        targetCamLook.copy(preset.target);
        isCameraLerping = true;
    }

    function updateCamera() {
        if (isCameraLerping) {
            camera.position.lerp(targetCamPos, 0.075);
            controls.target.lerp(targetCamLook, 0.075);
            if (
                camera.position.distanceTo(targetCamPos) < 0.008 &&
                controls.target.distanceTo(targetCamLook) < 0.008
            ) {
                isCameraLerping = false;
            }
        }
        controls.update();
    }

    // Track last graph state signature to avoid unnecessary redraws
    let lastGraphSig = '';
    let lastSwSig = '';

    function syncWithState(snapshot) {
        const L = snapshot.currentLengthM || 0.40;
        const mounted = !!snapshot.isMounted;

        // Show mounted pendulum vs bob resting in bench tray
        pendulumPivot.visible = mounted;
        excessThreadMesh.visible = mounted;
        unmountedBob.visible = !mounted;

        // Split cork jaw separation
        const openGap = (snapshot.corkOpen ?? 0) * 0.008;
        corkLeft.position.x = PIVOT_X - 0.001 - openGap;
        corkRight.position.x = PIVOT_X + 0.001 + openGap;

        // Pendulum length & live angle
        const stringLen = Math.max(0.1, L - BOB_RADIUS);
        stringMesh.scale.set(1, stringLen, 1);
        stringMesh.position.y = -stringLen / 2;
        bobGroup.position.set(0, -L, 0);
        pendulumPivot.rotation.z = snapshot.bobAngleRad || 0;

        // Motion arc visibility
        motionArcLine.visible = mounted && (snapshot.isSwinging || Math.abs(snapshot.bobAngleRad || 0) > 0.02);
        if (motionArcLine.visible) {
            updateMotionArc(L);
        }

        // Sliding set-square height
        setSquareGroup.visible = !!snapshot.setSquareVisible;
        const sqL = snapshot.setSquareLengthM || L;
        setSquareGroup.position.y = PIVOT_Y - sqL;

        // Fiducial marker visibility & crossing glow pulse
        fiducialGroup.visible = !!snapshot.fiducialVisible;
        const flash = snapshot.fiducialFlash || 0;
        pinHeadMat.emissiveIntensity = 0.15 + flash * 1.8;
        eqMat.opacity = 0.45 + flash * 0.55;

        // Celebration golden glow on brass bob & graph frame at completion
        const glow = snapshot.celebrationGlow || 0;
        brassMat.emissive.setHex(0xf59e0b);
        brassMat.emissiveIntensity = glow * 0.45;
        boardFrameMat.emissive.setHex(0x10b981);
        boardFrameMat.emissiveIntensity = glow * 0.35;

        // Stopwatch physical buttons depression
        const btnP = snapshot.stopwatchBtnPress || { start: 0, stop: 0 };
        startBtn.position.y = 0.013 - btnP.start * 0.006;
        stopBtn.position.y = 0.013 - btnP.stop * 0.006;

        // Update Stopwatch 3D LCD texture
        const swSig = `${(snapshot.stopwatchElapsed || 0).toFixed(2)}|${snapshot.oscillationCount}|${snapshot.stopwatchRunning}|${(snapshot.timeScale || 1).toFixed(1)}`;
        if (swSig !== lastSwSig) {
            lastSwSig = swSig;
            stopwatchScreen.draw(
                snapshot.stopwatchElapsed || 0,
                snapshot.oscillationCount || 0,
                !!snapshot.stopwatchRunning,
                snapshot.timeScale || 1.0
            );
        }

        // Update 3D Graph Board texture when readings or fit progress change
        const gSig = `${(snapshot.readings || []).length}|${(snapshot.graphLineProgress || 0).toFixed(3)}|${(snapshot.graphTriangleProgress || 0).toFixed(3)}|${snapshot.gravityRevealed}|${snapshot.calculatedSlope}`;
        if (gSig !== lastGraphSig) {
            lastGraphSig = gSig;
            graphScreen.draw(snapshot);
        }

        // Dynamically track bob anchor & 'bob' camera preset to current length L
        const bobCenterY = PIVOT_Y - L;
        if (mounted) {
            labelAnchors[1].pos.set(PIVOT_X + 0.055, bobCenterY, PIVOT_Z);
            labelAnchors[1].sub = `L = ${L.toFixed(2)} m (${(L * 100).toFixed(0)} cm)`;
            cameraPresets.bob.pos.set(-0.02, Math.max(0.76, bobCenterY + 0.08), 0.72);
            cameraPresets.bob.target.set(-0.09, Math.max(0.68, bobCenterY), -0.02);
        } else {
            labelAnchors[1].pos.set(0.05, BENCH_Y + 0.08, 0.22);
            labelAnchors[1].sub = 'Waiting on Bench Tray';
        }
    }

    // Responsive resize
    const onResize = () => {
        if (!container) return;
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    function cleanup() {
        window.removeEventListener('resize', onResize);
        controls.removeEventListener('start', onControlStart);
        controls.dispose();
        scene.traverse((obj) => {
            if (obj.geometry) obj.geometry.dispose();
            if (obj.material) {
                if (Array.isArray(obj.material)) {
                    obj.material.forEach((m) => {
                        if (m.map) m.map.dispose();
                        m.dispose();
                    });
                } else {
                    if (obj.material.map) obj.material.map.dispose();
                    obj.material.dispose();
                }
            }
        });
        renderer.dispose();
        if (renderer.domElement && renderer.domElement.parentNode) {
            renderer.domElement.parentNode.removeChild(renderer.domElement);
        }
    }

    return {
        scene,
        camera,
        renderer,
        controls,
        labelAnchors,
        // Expose scene refs for fx.js choreography
        unmountedBob,
        pendulumPivot,
        setSquareGroup,
        fiducialGroup,
        stopwatchScreen,
        graphScreen,
        PIVOT_X,
        PIVOT_Y,
        PIVOT_Z,
        BENCH_Y,
        BOB_RADIUS,
        syncWithState,
        setCameraPreset,
        updateCamera,
        cleanup,
    };
}

export default createLabScene;