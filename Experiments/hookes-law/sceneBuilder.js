import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildLabRoomAndBench } from '../shared/labEnvironment.js';

const BENCH_Y = 0.5;
const RULE_TOP_Y = 1.5; // 0.0 cm mark at top of 100 cm vertical metre rule
const RULE_BOTTOM_Y = 0.5; // 100.0 cm mark resting on bench
const SPRING_X = -0.22;
const SPRING_Z = 0.02;
const SPRING_TOP_Y = 1.46; // Upper hook eye (at 4.0 cm mark)
const RULE_X = -0.105;
const RULE_Z = 0.01;
const MASS_HEIGHT = 0.018;
const MASS_RADIUS = 0.024;
const HANGER_DISC_OFFSET = 0.125; // Distance from pointer attachment down to hanger bottom disc

function cmToWorldY(cm) {
    return RULE_TOP_Y - cm / 100;
}

// 1. Procedural 100 cm Vertical Metre Rule Texture (0 cm at top -> 100 cm at bottom)
function createMetreRuleTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 160;
    canvas.height = 2048;
    const ctx = canvas.getContext('2d');

    // Warm varnished boxwood background
    ctx.fillStyle = '#e7c994';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle wood grain
    ctx.strokeStyle = 'rgba(139, 90, 43, 0.12)';
    ctx.lineWidth = 2;
    for (let x = 10; x < canvas.width; x += 14) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + 4, canvas.height);
        ctx.stroke();
    }

    // Anti-parallax silver mirror strip along left 22px edge
    const mirrorGrad = ctx.createLinearGradient(0, 0, 22, 0);
    mirrorGrad.addColorStop(0, '#cbd5e1');
    mirrorGrad.addColorStop(0.5, '#f8fafc');
    mirrorGrad.addColorStop(1, '#94a3b8');
    ctx.fillStyle = mirrorGrad;
    ctx.fillRect(0, 0, 22, canvas.height);

    // Border frame
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, canvas.width - 4, canvas.height - 4);

    // Graduations: 0.0 cm at top (y = 0) down to 100.0 cm at bottom (y = 2048)
    const pxPerMm = canvas.height / 1000;
    ctx.strokeStyle = '#1e293b';
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 24px "IBM Plex Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    for (let mm = 0; mm <= 1000; mm++) {
        const y = mm * pxPerMm;
        const isCm = mm % 10 === 0;
        const isHalfCm = mm % 5 === 0 && !isCm;
        const isFiveCm = mm % 50 === 0;

        let tickLen = 22;
        let lw = 1.1;
        if (isFiveCm) {
            tickLen = 58;
            lw = 3.0;
        } else if (isCm) {
            tickLen = 46;
            lw = 2.2;
        } else if (isHalfCm) {
            tickLen = 33;
            lw = 1.6;
        }

        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.moveTo(22, y);
        ctx.lineTo(22 + tickLen, y);
        ctx.stroke();

        if (isCm && (mm / 10) % 2 === 0 && mm >= 20 && mm <= 980) {
            const cmVal = mm / 10;
            ctx.font = isFiveCm
                ? 'bold 26px "IBM Plex Mono", monospace'
                : '600 20px "IBM Plex Mono", monospace';
            ctx.fillStyle = cmVal === 20 ? '#047857' : '#0f172a';
            ctx.fillText(cmVal.toString(), 86, y);
        }
    }

    // Unit label near top
    ctx.fillStyle = '#78350f';
    ctx.font = 'bold 18px "IBM Plex Sans", sans-serif';
    ctx.fillText('cm', 112, 24);

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 8;
    return tex;
}

// 2. Engraved "100 g" brass rim plaque texture for each slotted mass
function createMassStampTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#c9972e';
    ctx.fillRect(0, 0, 256, 64);

    // Dark vertical slot representation on back/side
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(216, 0, 24, 64);

    ctx.fillStyle = '#291c05';
    ctx.font = 'bold 28px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('100 g', 105, 34);

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 4;
    return tex;
}

// 3. Dynamic Zero-Allocation 3D Helical Steel Spring Geometry
function createDynamicHelicalSpring(material) {
    const coils = 14;
    const tubularSegs = 224;
    const radialSegs = 10;
    const coilRadius = 0.0145;
    const wireRadius = 0.0022;

    const vertCount = (tubularSegs + 1) * (radialSegs + 1);
    const positions = new Float32Array(vertCount * 3);
    const normals = new Float32Array(vertCount * 3);
    const indices = [];

    for (let i = 0; i < tubularSegs; i++) {
        for (let j = 0; j < radialSegs; j++) {
            const a = i * (radialSegs + 1) + j;
            const b = (i + 1) * (radialSegs + 1) + j;
            const c = (i + 1) * (radialSegs + 1) + (j + 1);
            const d = i * (radialSegs + 1) + (j + 1);
            indices.push(a, b, d);
            indices.push(b, c, d);
        }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geometry.setIndex(indices);

    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;

    function updateSpan(spanHeight) {
        const h = Math.max(0.05, spanHeight);
        const totalAngle = coils * Math.PI * 2;
        const dyDu = -h;

        let ptr = 0;
        for (let i = 0; i <= tubularSegs; i++) {
            const u = i / tubularSegs;
            const theta = u * totalAngle;
            const cosT = Math.cos(theta);
            const sinT = Math.sin(theta);

            // Smoothly taper coil radius to 0 at very top & bottom tips so it connects into the end loops
            let rC = coilRadius;
            if (u < 0.035) {
                rC = coilRadius * (u / 0.035);
            } else if (u > 0.965) {
                rC = coilRadius * ((1 - u) / 0.035);
            }

            const cx = rC * cosT;
            const cy = -u * h;
            const cz = rC * sinT;

            // Tangent vector dP/du
            const tx = -rC * totalAngle * sinT;
            const ty = dyDu;
            const tz = rC * totalAngle * cosT;
            const tLen = Math.hypot(tx, ty, tz) || 1;
            const ux = tx / tLen;
            const uy = ty / tLen;
            const uz = tz / tLen;

            // Outward radial normal N
            const nx = cosT;
            const ny = 0;
            const nz = sinT;

            // Binormal B = T x N
            const bx = uy * nz - uz * ny;
            const by = uz * nx - ux * nz;
            const bz = ux * ny - uy * nx;
            const bLen = Math.hypot(bx, by, bz) || 1;
            const bnx = bx / bLen;
            const bny = by / bLen;
            const bnz = bz / bLen;

            for (let j = 0; j <= radialSegs; j++) {
                const phi = (j / radialSegs) * Math.PI * 2;
                const cosP = Math.cos(phi);
                const sinP = Math.sin(phi);

                const vnx = cosP * nx + sinP * bnx;
                const vny = cosP * ny + sinP * bny;
                const vnz = cosP * nz + sinP * bnz;

                positions[ptr] = cx + wireRadius * vnx;
                positions[ptr + 1] = cy + wireRadius * vny;
                positions[ptr + 2] = cz + wireRadius * vnz;

                normals[ptr] = vnx;
                normals[ptr + 1] = vny;
                normals[ptr + 2] = vnz;

                ptr += 3;
            }
        }

        geometry.attributes.position.needsUpdate = true;
        geometry.attributes.normal.needsUpdate = true;
        geometry.computeBoundingSphere();
    }

    updateSpan(0.14);
    return { mesh, geometry, updateSpan };
}

// 4. Live 3D Optical Pointer Loupe & Force Readout Console Texture
function createOpticalConsoleCanvas() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 360;
    const ctx = canvas.getContext('2d');
    const texture = new THREE.CanvasTexture(canvas);
    texture.anisotropy = 4;

    function draw(snapshot) {
        const mounted = !!snapshot?.springMounted;
        const pointerCm = mounted ? (snapshot?.currentPointerCm ?? 20.0) : 20.0;
        const extCm = Math.max(0, pointerCm - 20.0);
        const extM = extCm / 100;
        const forceN = snapshot?.currentForceN ?? 0.0;
        const massG = (snapshot?.attachedMassCount ?? 0) * 100;
        const verified = !!snapshot?.elasticVerified;

        // Dark instrument chassis screen background
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, 512, 360);

        // Header bar
        ctx.fillStyle = '#0f5257';
        ctx.fillRect(0, 0, 512, 44);
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 17px "IBM Plex Sans", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('OPTICAL POINTER LOUPE & FORCE MONITOR', 16, 28);

        // --- LEFT PANEL: Magnified Parallax-Free Millimetre Scale Loupe ---
        const lx = 18;
        const ly = 58;
        const lw = 216;
        const lh = 282;

        ctx.save();
        ctx.beginPath();
        ctx.rect(lx, ly, lw, lh);
        ctx.clip();

        // Boxwood scale background
        ctx.fillStyle = '#f3dfba';
        ctx.fillRect(lx, ly, lw, lh);

        // Anti-parallax mirror strip on left side of loupe
        const mir = ctx.createLinearGradient(lx, 0, lx + 42, 0);
        mir.addColorStop(0, '#cbd5e1');
        mir.addColorStop(0.5, '#ffffff');
        mir.addColorStop(1, '#94a3b8');
        ctx.fillStyle = mir;
        ctx.fillRect(lx, ly, 42, lh);

        const centerY = ly + lh / 2;
        const pxPerCm = 46; // 1 mm = 4.6 px -> super crisp optical magnification!
        const minCm = Math.floor(pointerCm - 4);
        const maxCm = Math.ceil(pointerCm + 4);

        // Draw mm & cm ticks
        for (let mm = minCm * 10; mm <= maxCm * 10; mm++) {
            const cmVal = mm / 10;
            if (cmVal < 0 || cmVal > 100) continue;
            const y = centerY + (cmVal - pointerCm) * pxPerCm;
            if (y < ly - 10 || y > ly + lh + 10) continue;

            const isCm = mm % 10 === 0;
            const isHalf = mm % 5 === 0 && !isCm;
            const tickW = isCm ? 56 : isHalf ? 38 : 24;

            ctx.strokeStyle = '#1e293b';
            ctx.lineWidth = isCm ? 2.6 : isHalf ? 1.8 : 1.1;
            ctx.beginPath();
            ctx.moveTo(lx + 42, y);
            ctx.lineTo(lx + 42 + tickW, y);
            ctx.stroke();

            if (isCm) {
                ctx.fillStyle = cmVal === 20 ? '#047857' : '#0f172a';
                ctx.font = 'bold 22px "IBM Plex Mono", monospace';
                ctx.textAlign = 'left';
                ctx.textBaseline = 'middle';
                ctx.fillText(`${cmVal.toFixed(0)} cm`, lx + 108, y);
            }
        }

        // Green reference badge at l0 = 20.0 cm
        const l0Y = centerY + (20.0 - pointerCm) * pxPerCm;
        if (snapshot?.zeroMarkerVisible && l0Y >= ly && l0Y <= ly + lh) {
            ctx.strokeStyle = '#059669';
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 3]);
            ctx.beginPath();
            ctx.moveTo(lx, l0Y);
            ctx.lineTo(lx + lw, l0Y);
            ctx.stroke();
            ctx.setLineDash([]);
        }

        // Red 3D Optical Pointer Needle Tip crossing exact centerY
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.moveTo(lx + 4, centerY - 6);
        ctx.lineTo(lx + 84, centerY);
        ctx.lineTo(lx + 4, centerY + 6);
        ctx.closePath();
        ctx.fill();

        // Eye-level hairline across loupe
        ctx.strokeStyle = 'rgba(220, 38, 38, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(lx, centerY);
        ctx.lineTo(lx + lw, centerY);
        ctx.stroke();

        ctx.restore();

        // Loupe bezel border
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 3;
        ctx.strokeRect(lx, ly, lw, lh);

        // --- RIGHT PANEL: Live Digital Readouts ---
        const rx = 250;
        const rw = 244;

        function drawMetricBox(y, label, value, sub, accent) {
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(rx, y, rw, 80);
            ctx.fillStyle = accent;
            ctx.fillRect(rx, y, 5, 80);

            ctx.fillStyle = '#94a3b8';
            ctx.font = '600 13px "IBM Plex Sans", sans-serif';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'alphabetic';
            ctx.fillText(label, rx + 14, y + 22);

            ctx.fillStyle = '#f8fafc';
            ctx.font = 'bold 30px "IBM Plex Mono", monospace';
            ctx.fillText(value, rx + 14, y + 58);

            if (sub) {
                ctx.fillStyle = '#cbd5e1';
                ctx.font = '500 13px "IBM Plex Mono", monospace';
                ctx.textAlign = 'right';
                ctx.fillText(sub, rx + rw - 12, y + 58);
            }
        }

        drawMetricBox(
            58,
            'POINTER READING (l)',
            mounted ? `${pointerCm.toFixed(1)} cm` : '--.- cm',
            'l₀=20.0',
            '#ef4444'
        );

        drawMetricBox(
            148,
            'EXTENSION (e = l − l₀)',
            mounted ? `${extCm.toFixed(1)} cm` : '0.0 cm',
            `${extM.toFixed(3)} m`,
            '#14b8a6'
        );

        drawMetricBox(
            238,
            'APPLIED LOAD (F = mg)',
            `${forceN.toFixed(1)} N`,
            `${massG} g`,
            '#f59e0b'
        );

        // Bottom status bar
        ctx.fillStyle = verified ? '#065f46' : '#1e293b';
        ctx.fillRect(rx, 324, rw, 22);
        ctx.fillStyle = verified ? '#6ee7b7' : '#94a3b8';
        ctx.font = 'bold 12px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(
            verified
                ? 'ELASTIC LIMIT VERIFIED (0.0 cm SET)'
                : mounted
                    ? 'WITHIN ELASTIC LIMIT (g = 10 N/kg)'
                    : 'AWAITING SPRING SUSPENSION',
            rx + rw / 2,
            339
        );

        texture.needsUpdate = true;
    }

    return { texture, draw };
}

// 5. Live 3D KCSE Graph Paper Easel Texture (Force F vs Extension e)
function createGraphBoardCanvas() {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 540;
    const ctx = canvas.getContext('2d');
    const texture = new THREE.CanvasTexture(canvas);
    texture.anisotropy = 4;

    function draw(snapshot) {
        const readings = snapshot?.readings || [];
        const lineProg = snapshot?.graphLineProgress ?? 0;
        const triProg = snapshot?.graphTriangleProgress ?? 0;
        const shadeProg = snapshot?.energyShadeProgress ?? 0;
        const kVal = snapshot?.calculatedK;
        const epVal = snapshot?.storedEnergyJ;
        const revealed = !!snapshot?.constantRevealed;
        const glow = snapshot?.celebrationGlow ?? 0;

        // Warm KCSE exam graph-paper base
        ctx.fillStyle = '#fcfbf5';
        ctx.fillRect(0, 0, 640, 540);

        // Subtle celebration tint on final reveal
        if (glow > 0.01) {
            ctx.fillStyle = `rgba(16, 185, 129, ${glow * 0.08})`;
            ctx.fillRect(0, 0, 640, 540);
        }

        // Header bar
        ctx.fillStyle = '#0f5257';
        ctx.fillRect(0, 0, 640, 48);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 20px "IBM Plex Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('KCSE 232/3 GRAPH: FORCE F (N) AGAINST EXTENSION e (m)', 320, 31);

        // Plot box coordinates
        const ox = 86; // origin X (e = 0.00 m)
        const oy = 468; // origin Y (F = 0.0 N)
        const plotW = 504; // spans e = 0.00 to 0.24 m (6 major grid cols of 0.04 m)
        const plotH = 384; // spans F = 0.0 to 6.0 N (6 major grid rows of 1.0 N)
        const maxE = 0.24;
        const maxF = 6.0;

        const toPxX = (e) => ox + (e / maxE) * plotW;
        const toPxY = (f) => oy - (f / maxF) * plotH;

        // Fine millimetre sub-grid (30 x 30 subdivisions)
        ctx.strokeStyle = 'rgba(15, 118, 110, 0.12)';
        ctx.lineWidth = 1;
        for (let i = 0; i <= 30; i++) {
            const gx = ox + (i / 30) * plotW;
            ctx.beginPath();
            ctx.moveTo(gx, oy - plotH);
            ctx.lineTo(gx, oy);
            ctx.stroke();

            const gy = oy - (i / 30) * plotH;
            ctx.beginPath();
            ctx.moveTo(ox, gy);
            ctx.lineTo(ox + plotW, gy);
            ctx.stroke();
        }

        // Major grid lines
        ctx.strokeStyle = 'rgba(15, 118, 110, 0.30)';
        ctx.lineWidth = 1.6;
        for (let i = 0; i <= 6; i++) {
            const gx = ox + (i / 6) * plotW;
            ctx.beginPath();
            ctx.moveTo(gx, oy - plotH);
            ctx.lineTo(gx, oy);
            ctx.stroke();

            const gy = oy - (i / 6) * plotH;
            ctx.beginPath();
            ctx.moveTo(ox, gy);
            ctx.lineTo(ox + plotW, gy);
            ctx.stroke();
        }

        // Elastic Potential Energy Shaded Area under F-e curve (Step 6: Ep = ½Fe from 0 to 0.20 m)
        if (shadeProg > 0.01) {
            const curMaxE = 0.2 * shadeProg;
            const curMaxF = 5.0 * shadeProg;
            ctx.fillStyle = 'rgba(13, 148, 136, 0.22)';
            ctx.beginPath();
            ctx.moveTo(toPxX(0), toPxY(0));
            ctx.lineTo(toPxX(curMaxE), toPxY(curMaxF));
            ctx.lineTo(toPxX(curMaxE), toPxY(0));
            ctx.closePath();
            ctx.fill();

            if (shadeProg > 0.72) {
                ctx.fillStyle = '#0f5257';
                ctx.font = 'bold 16px "IBM Plex Sans", sans-serif';
                ctx.textAlign = 'center';
                ctx.fillText('Area = Ep = ½Fe', toPxX(0.135), toPxY(1.35));
                ctx.font = 'bold 18px "IBM Plex Mono", monospace';
                ctx.fillText('= 0.50 J', toPxX(0.135), toPxY(0.95));
            }
        }

        // Bold Black Axes
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(ox, oy - plotH - 10);
        ctx.lineTo(ox, oy);
        ctx.lineTo(ox + plotW + 12, oy);
        ctx.stroke();

        // Axis ticks & numeric labels
        ctx.fillStyle = '#0f172a';
        ctx.font = '600 15px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        for (let i = 0; i <= 6; i++) {
            const eVal = i * 0.04;
            ctx.fillText(eVal.toFixed(2), toPxX(eVal), oy + 22);
        }

        ctx.textAlign = 'right';
        for (let i = 0; i <= 6; i++) {
            const fVal = i * 1.0;
            ctx.fillText(fVal.toFixed(1), ox - 10, toPxY(fVal) + 5);
        }

        // Axis Titles
        ctx.font = 'bold 17px "IBM Plex Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Extension, e (m)', ox + plotW / 2, 520);

        ctx.save();
        ctx.translate(28, oy - plotH / 2);
        ctx.rotate(-Math.PI / 2);
        ctx.fillText('Applied Force, F (N)', 0, 0);
        ctx.restore();

        // Animated Best-Fit Straight Line through Origin (0,0) -> (0.22, 5.5)
        if (lineProg > 0.01) {
            const endE = 0.224 * lineProg;
            const endF = 25.0 * endE;
            ctx.strokeStyle = '#0f5257';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(toPxX(0), toPxY(0));
            ctx.lineTo(toPxX(endE), toPxY(endF));
            ctx.stroke();
        }

        // Animated KCSE Right-Angled Gradient Triangle between (0.04, 1.0) and (0.20, 5.0)
        if (triProg > 0.01) {
            const x1 = toPxX(0.04);
            const y1 = toPxY(1.0);
            const x2 = toPxX(0.2);
            const y2 = toPxY(5.0);

            ctx.strokeStyle = '#d97706';
            ctx.lineWidth = 3;
            ctx.setLineDash([8, 6]);

            // Horizontal run Δe = 0.160 m (first half)
            const hProg = Math.min(1, triProg * 2);
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x1 + (x2 - x1) * hProg, y1);
            ctx.stroke();

            // Vertical rise ΔF = 4.00 N (second half)
            if (triProg > 0.5) {
                const vProg = (triProg - 0.5) * 2;
                ctx.beginPath();
                ctx.moveTo(x2, y1);
                ctx.lineTo(x2, y1 + (y2 - y1) * vProg);
                ctx.stroke();
            }
            ctx.setLineDash([]);

            if (triProg > 0.85) {
                ctx.fillStyle = '#b45309';
                ctx.font = 'bold 16px "IBM Plex Mono", monospace';
                ctx.textAlign = 'center';
                ctx.fillText('Δe = 0.160 m', (x1 + x2) / 2, y1 + 22);

                ctx.textAlign = 'left';
                ctx.fillText('ΔF = 4.00 N', x2 + 8, (y1 + y2) / 2);
            }
        }

        // Plotted KCSE Circled-Cross (⊗) Data Points
        for (const r of readings) {
            const px = toPxX(r.extM);
            const py = toPxY(r.forceN);

            // Outer circle
            ctx.strokeStyle = '#dc2626';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.arc(px, py, 8, 0, Math.PI * 2);
            ctx.stroke();

            // Inner X
            ctx.beginPath();
            ctx.moveTo(px - 6, py - 6);
            ctx.lineTo(px + 6, py + 6);
            ctx.moveTo(px + 6, py - 6);
            ctx.lineTo(px - 6, py + 6);
            ctx.stroke();

            // Compact coordinate caption
            ctx.fillStyle = '#334155';
            ctx.font = '600 13px "IBM Plex Mono", monospace';
            ctx.textAlign = 'right';
            ctx.fillText(`(${r.extM.toFixed(2)}, ${r.forceN.toFixed(1)})`, px - 12, py - 8);
        }

        // Top-Left Result Summary Card when Slope or Constant Revealed
        if (kVal !== null) {
            ctx.fillStyle = revealed ? '#ecfdf5' : '#fffbeb';
            ctx.fillRect(ox + 16, 66, 260, revealed ? 92 : 58);
            ctx.strokeStyle = revealed ? '#059669' : '#d97706';
            ctx.lineWidth = 2.5;
            ctx.strokeRect(ox + 16, 66, 260, revealed ? 92 : 58);

            ctx.fillStyle = '#0f172a';
            ctx.font = 'bold 17px "IBM Plex Mono", monospace';
            ctx.textAlign = 'left';
            ctx.fillText(`Slope k = ΔF / Δe`, ox + 28, 92);
            ctx.fillStyle = '#0f5257';
            ctx.font = 'bold 20px "IBM Plex Mono", monospace';
            ctx.fillText(`k = ${kVal.toFixed(1)} N/m`, ox + 28, 116);

            if (revealed && epVal !== null) {
                ctx.fillStyle = '#047857';
                ctx.font = 'bold 16px "IBM Plex Mono", monospace';
                ctx.fillText(`Ep(5N) = ½Fe = ${epVal.toFixed(2)} J ✓`, ox + 28, 144);
            }
        }

        texture.needsUpdate = true;
    }

    return { texture, draw };
}

export function createLabScene(container) {
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight - 54;

    // 1. Scene & Shared 4-Wall Kenyan Laboratory Room + Bench
    const scene = new THREE.Scene();
    buildLabRoomAndBench(scene);

    // 2. Camera & OrbitControls
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.05, 80);
    camera.position.set(0.08, 1.24, 1.92);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0.04, 1.0, 0.0);
    controls.enableDamping = true;
    controls.dampingFactor = 0.075;
    controls.minDistance = 0.35;
    controls.maxDistance = 3.5;
    controls.maxPolarAngle = Math.PI / 2 + 0.04;
    controls.update();

    let cameraTransition = null;
    let lastPointerCmForCam = 20.0;

    // 3. Natural Classroom & Studio Lighting
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xd8cfc0, 0.78);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xfffbeb, 1.08);
    dirLight.position.set(1.6, 3.1, 2.1);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    dirLight.shadow.camera.near = 0.4;
    dirLight.shadow.camera.far = 8.5;
    dirLight.shadow.camera.left = -1.6;
    dirLight.shadow.camera.right = 1.6;
    dirLight.shadow.camera.top = 2.2;
    dirLight.shadow.camera.bottom = -1.0;
    dirLight.shadow.bias = -0.0005;
    scene.add(dirLight);

    const fillLight = new THREE.DirectionalLight(0xe0f2fe, 0.36);
    fillLight.position.set(-1.9, 1.7, 1.3);
    scene.add(fillLight);

    // Shared Materials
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
    const springSteelMat = new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        roughness: 0.25,
        metalness: 0.9,
    });
    const brassMat = new THREE.MeshStandardMaterial({
        color: 0xd4a438,
        roughness: 0.26,
        metalness: 0.86,
    });
    const woodMat = new THREE.MeshStandardMaterial({
        color: 0x8b5a2b,
        roughness: 0.72,
        metalness: 0.04,
    });
    const pointerMat = new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        roughness: 0.32,
        metalness: 0.2,
    });

    // Helper to build a single machined 100 g slotted brass weight with stamped label
    const massStampTex = createMassStampTexture();
    const slottedMassSideMat = new THREE.MeshStandardMaterial({
        map: massStampTex,
        roughness: 0.28,
        metalness: 0.82,
    });

    function createSlottedMassMesh() {
        const group = new THREE.Group();

        // Slotted outer cylinder (315° arc leaving a visible radial slot for the hanger stem)
        const body = new THREE.Mesh(
            new THREE.CylinderGeometry(
                MASS_RADIUS,
                MASS_RADIUS,
                MASS_HEIGHT - 0.001,
                28,
                1,
                false,
                0.38,
                Math.PI * 2 - 0.76
            ),
            [slottedMassSideMat, brassMat, brassMat]
        );
        body.castShadow = true;
        body.receiveShadow = true;
        group.add(body);

        // Chamfered top rim
        const rim = new THREE.Mesh(
            new THREE.TorusGeometry(MASS_RADIUS - 0.0012, 0.001, 8, 24, Math.PI * 2 - 0.76),
            brassMat
        );
        rim.rotation.x = Math.PI / 2;
        rim.rotation.z = 0.38;
        rim.position.y = (MASS_HEIGHT - 0.001) / 2;
        group.add(rim);

        return group;
    }

    // =========================================================================
    // 1. CAST-IRON RETORT STAND, CLAMP & VERTICAL 100 CM METRE RULE
    // =========================================================================
    const standGroup = new THREE.Group();
    scene.add(standGroup);

    // Main retort stand base supporting the helical spring
    const mainBase = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.024, 0.16), castIronMat);
    mainBase.position.set(-0.33, BENCH_Y + 0.012, SPRING_Z);
    mainBase.castShadow = true;
    mainBase.receiveShadow = true;
    standGroup.add(mainBase);

    const mainCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.026, 20), castIronMat);
    mainCollar.position.set(-0.37, BENCH_Y + 0.036, SPRING_Z);
    standGroup.add(mainCollar);

    const mainRodH = 1.04;
    const mainRod = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, mainRodH, 20), chromeMat);
    mainRod.position.set(-0.37, BENCH_Y + 0.024 + mainRodH / 2, SPRING_Z);
    mainRod.castShadow = true;
    standGroup.add(mainRod);

    // Upper bosshead & horizontal suspension arm
    const clampY = SPRING_TOP_Y + 0.02;
    const bosshead = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.044, 0.036), castIronMat);
    bosshead.position.set(-0.37, clampY, SPRING_Z);
    bosshead.castShadow = true;
    standGroup.add(bosshead);

    const thumbKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.012, 18), brassMat);
    thumbKnob.rotation.z = Math.PI / 2;
    thumbKnob.position.set(-0.402, clampY, SPRING_Z);
    standGroup.add(thumbKnob);

    const armSpan = Math.abs(SPRING_X - -0.37) + 0.012;
    const clampArm = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, armSpan, 16), chromeMat);
    clampArm.rotation.z = Math.PI / 2;
    clampArm.position.set(-0.37 + armSpan / 2, clampY, SPRING_Z);
    clampArm.castShadow = true;
    standGroup.add(clampArm);

    // Steel suspension hook ring at (SPRING_X, SPRING_TOP_Y, SPRING_Z)
    const clampCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.018, 16), castIronMat);
    clampCollar.position.set(SPRING_X, clampY, SPRING_Z);
    standGroup.add(clampCollar);

    const hookRing = new THREE.Mesh(new THREE.TorusGeometry(0.008, 0.0022, 10, 20), chromeMat);
    hookRing.position.set(SPRING_X, SPRING_TOP_Y + 0.004, SPRING_Z);
    standGroup.add(hookRing);

    // Secondary rear retort rod clamping the 100 cm vertical metre rule rock-steady
    const ruleStandX = RULE_X + 0.035;
    const ruleStandZ = RULE_Z - 0.075;
    const ruleBase = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.022, 0.14), castIronMat);
    ruleBase.position.set(ruleStandX, BENCH_Y + 0.011, ruleStandZ);
    ruleBase.castShadow = true;
    ruleBase.receiveShadow = true;
    standGroup.add(ruleBase);

    const ruleRod = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 1.02, 18), chromeMat);
    ruleRod.position.set(ruleStandX, BENCH_Y + 0.022 + 0.51, ruleStandZ);
    ruleRod.castShadow = true;
    standGroup.add(ruleRod);

    [0.74, 1.32].forEach((hy) => {
        const rBoss = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.034, 0.03), castIronMat);
        rBoss.position.set(ruleStandX, hy, ruleStandZ);
        standGroup.add(rBoss);

        const rArm = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.075, 12), chromeMat);
        rArm.rotation.x = Math.PI / 2;
        rArm.position.set(RULE_X, hy, ruleStandZ + 0.0375);
        standGroup.add(rArm);

        const rGrip = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.018, 0.016), castIronMat);
        rGrip.position.set(RULE_X, hy, RULE_Z - 0.004);
        standGroup.add(rGrip);
    });

    // 100 cm Vertical Metre Rule (0 cm at Y = 1.50 down to 100 cm at Y = 0.50)
    const metreRuleTex = createMetreRuleTexture();
    const woodEdgeMat = new THREE.MeshStandardMaterial({ color: 0xd9b578, roughness: 0.68 });
    const ruleMats = [
        woodEdgeMat,
        woodEdgeMat,
        woodEdgeMat,
        woodEdgeMat,
        new THREE.MeshStandardMaterial({ map: metreRuleTex, roughness: 0.52 }),
        woodEdgeMat,
    ];
    const ruleHeight = RULE_TOP_Y - RULE_BOTTOM_Y; // 1.00 m
    const metreRuleMesh = new THREE.Mesh(new THREE.BoxGeometry(0.042, ruleHeight, 0.008), ruleMats);
    metreRuleMesh.position.set(RULE_X, (RULE_TOP_Y + RULE_BOTTOM_Y) / 2, RULE_Z);
    metreRuleMesh.castShadow = true;
    metreRuleMesh.receiveShadow = true;
    scene.add(metreRuleMesh);

    // Green Zero-Reading Reference Flag (l0 = 20.0 cm)
    const zeroMarkerGroup = new THREE.Group();
    zeroMarkerGroup.position.set(RULE_X + 0.023, cmToWorldY(20.0), RULE_Z + 0.005);
    zeroMarkerGroup.visible = false;
    scene.add(zeroMarkerGroup);

    const zeroFlag = new THREE.Mesh(
        new THREE.BoxGeometry(0.032, 0.012, 0.003),
        new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.4 })
    );
    zeroFlag.position.x = 0.016;
    zeroMarkerGroup.add(zeroFlag);

    // =========================================================================
    // 2. UNMOUNTED SPRING IN BENCH TRAY & MOUNTED DYNAMIC HELICAL SPRING
    // =========================================================================
    const springTrayGroup = new THREE.Group();
    springTrayGroup.position.set(-0.34, BENCH_Y, 0.24);
    scene.add(springTrayGroup);

    const sTrayBase = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.012, 0.09), woodMat);
    sTrayBase.position.y = 0.006;
    sTrayBase.castShadow = true;
    sTrayBase.receiveShadow = true;
    springTrayGroup.add(sTrayBase);

    // Unmounted spring + hanger assembly that lifts from bench tray onto clamp in Step 1
    const unmountedSpringGroup = new THREE.Group();
    scene.add(unmountedSpringGroup);

    const unmountedCoil = createDynamicHelicalSpring(springSteelMat);
    unmountedCoil.updateSpan(0.13);
    unmountedSpringGroup.add(unmountedCoil.mesh);

    const unmountedPointer = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.003, 0.003), pointerMat);
    unmountedPointer.position.set(0.045, -0.135, 0.004);
    unmountedSpringGroup.add(unmountedPointer);

    const unmountedStem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0022, 0.0022, HANGER_DISC_OFFSET, 12),
        brassMat
    );
    unmountedStem.position.set(0, -0.135 - HANGER_DISC_OFFSET / 2, 0);
    unmountedSpringGroup.add(unmountedStem);

    const unmountedDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.006, 24), brassMat);
    unmountedDisc.position.set(0, -0.135 - HANGER_DISC_OFFSET, 0);
    unmountedSpringGroup.add(unmountedDisc);

    // Mounted Dynamic Helical Spring Assembly at (SPRING_X, SPRING_TOP_Y, SPRING_Z)
    const mountedSpringGroup = new THREE.Group();
    mountedSpringGroup.position.set(SPRING_X, SPRING_TOP_Y, SPRING_Z);
    mountedSpringGroup.visible = false;
    scene.add(mountedSpringGroup);

    // Top wire eye connecting hookRing to coil top
    const topWireEye = new THREE.Mesh(
        new THREE.CylinderGeometry(0.002, 0.002, 0.014, 10),
        springSteelMat
    );
    topWireEye.position.y = -0.007;
    mountedSpringGroup.add(topWireEye);

    const dynamicSpring = createDynamicHelicalSpring(springSteelMat);
    dynamicSpring.mesh.position.y = -0.012;
    mountedSpringGroup.add(dynamicSpring.mesh);

    // Pointer Collar, Horizontal Red Pointer Needle & Mass Hanger
    const pointerAndHangerGroup = new THREE.Group();
    pointerAndHangerGroup.position.y = -0.16; // starts at l0 = 20.0 cm
    mountedSpringGroup.add(pointerAndHangerGroup);

    const bottomLoop = new THREE.Mesh(new THREE.TorusGeometry(0.0065, 0.002, 10, 18), springSteelMat);
    bottomLoop.position.y = 0.005;
    pointerAndHangerGroup.add(bottomLoop);

    const pointerCollar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.006, 0.006, 0.012, 16),
        brassMat
    );
    pointerAndHangerGroup.add(pointerCollar);

    // Horizontal red pointer needle extending across metre rule anti-parallax mirror
    const needleLen = RULE_X - SPRING_X + 0.004;
    const pointerNeedle = new THREE.Mesh(
        new THREE.BoxGeometry(needleLen, 0.0032, 0.0032),
        pointerMat
    );
    pointerNeedle.position.set(needleLen / 2, 0, 0.007);
    pointerNeedle.castShadow = true;
    pointerAndHangerGroup.add(pointerNeedle);

    // Sharp triangular pointer tip right over scale ticks
    const tipGeom = new THREE.ConeGeometry(0.0036, 0.012, 4);
    tipGeom.rotateZ(-Math.PI / 2);
    const pointerTip = new THREE.Mesh(tipGeom, pointerMat);
    pointerTip.position.set(needleLen + 0.004, 0, 0.007);
    pointerAndHangerGroup.add(pointerTip);

    // Brass hanger rod & bottom circular disc
    const hangerStem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0024, 0.0024, HANGER_DISC_OFFSET, 14),
        brassMat
    );
    hangerStem.position.y = -HANGER_DISC_OFFSET / 2;
    hangerStem.castShadow = true;
    pointerAndHangerGroup.add(hangerStem);

    const hangerDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.006, 28), brassMat);
    hangerDisc.position.y = -HANGER_DISC_OFFSET;
    hangerDisc.castShadow = true;
    hangerDisc.receiveShadow = true;
    pointerAndHangerGroup.add(hangerDisc);

    // 5 Slotted Brass Masses stacked on the hanger (toggled by attachedMassCount)
    const attachedMassMeshes = [];
    for (let i = 0; i < 5; i++) {
        const mMesh = createSlottedMassMesh();
        mMesh.position.set(0, -HANGER_DISC_OFFSET + 0.003 + (i + 0.5) * MASS_HEIGHT, 0);
        mMesh.visible = false;
        pointerAndHangerGroup.add(mMesh);
        attachedMassMeshes.push(mMesh);
    }

    // =========================================================================
    // 3. BENCH SLOTTED MASSES RACK & FLYING TRANSFER MASS
    // =========================================================================
    const RACK_X = -0.02;
    const RACK_Z = 0.25;
    const PEG_SPACING = 0.056;

    const rackGroup = new THREE.Group();
    rackGroup.position.set(RACK_X, BENCH_Y, RACK_Z);
    scene.add(rackGroup);

    const rackBase = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.016, 0.075), woodMat);
    rackBase.position.y = 0.008;
    rackBase.castShadow = true;
    rackBase.receiveShadow = true;
    rackGroup.add(rackBase);

    const rackMassMeshes = [];
    const rackPegWorldPositions = [];

    for (let i = 0; i < 5; i++) {
        const localX = (i - 2) * PEG_SPACING;
        const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.042, 12), brassMat);
        peg.position.set(localX, 0.016 + 0.021, 0);
        rackGroup.add(peg);

        const mMesh = createSlottedMassMesh();
        const worldY = BENCH_Y + 0.016 + MASS_HEIGHT / 2;
        mMesh.position.set(RACK_X + localX, worldY, RACK_Z);
        scene.add(mMesh);
        rackMassMeshes.push(mMesh);

        rackPegWorldPositions.push({
            x: RACK_X + localX,
            y: worldY,
            z: RACK_Z,
        });
    }

    // Single flying slotted mass mesh used during loading/unloading animations
    const flyingMassMesh = createSlottedMassMesh();
    flyingMassMesh.visible = false;
    scene.add(flyingMassMesh);

    // =========================================================================
    // 4. 3D OPTICAL POINTER LOUPE & FORCE MONITOR CONSOLE
    // =========================================================================
    const consoleGroup = new THREE.Group();
    consoleGroup.position.set(0.18, BENCH_Y, 0.14);
    consoleGroup.rotation.y = -0.24;
    scene.add(consoleGroup);

    const chassisMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.5,
        metalness: 0.2,
    });
    const consoleBase = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.032, 0.18), chassisMat);
    consoleBase.position.y = 0.016;
    consoleBase.castShadow = true;
    consoleBase.receiveShadow = true;
    consoleGroup.add(consoleBase);

    const consoleHead = new THREE.Group();
    consoleHead.position.set(0, 0.115, -0.01);
    consoleHead.rotation.x = -0.32;
    consoleGroup.add(consoleHead);

    const consoleBezel = new THREE.Mesh(new THREE.BoxGeometry(0.275, 0.195, 0.024), chassisMat);
    consoleBezel.castShadow = true;
    consoleHead.add(consoleBezel);

    const opticalConsole = createOpticalConsoleCanvas();
    const consoleScreen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.256, 0.18),
        new THREE.MeshBasicMaterial({ map: opticalConsole.texture })
    );
    consoleScreen.position.z = 0.013;
    consoleHead.add(consoleScreen);

    // =========================================================================
    // 5. 3D KCSE GRAPH PAPER EASEL (FORCE F vs EXTENSION e)
    // =========================================================================
    const graphGroup = new THREE.Group();
    graphGroup.position.set(0.46, BENCH_Y, -0.11);
    graphGroup.rotation.y = -0.34;
    scene.add(graphGroup);

    const easelBase = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.018, 0.14), woodMat);
    easelBase.position.y = 0.009;
    easelBase.castShadow = true;
    easelBase.receiveShadow = true;
    graphGroup.add(easelBase);

    const easelStrut = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.34, 0.016), woodMat);
    easelStrut.position.set(0, 0.16, -0.055);
    easelStrut.rotation.x = 0.24;
    graphGroup.add(easelStrut);

    const graphHolder = new THREE.Group();
    graphHolder.position.set(0, 0.205, 0.005);
    graphHolder.rotation.x = -0.16;
    graphGroup.add(graphHolder);

    const boardFrameMat = new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.48,
        emissive: 0x000000,
        emissiveIntensity: 0.0,
    });
    const boardBacking = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.35, 0.014), boardFrameMat);
    boardBacking.castShadow = true;
    graphHolder.add(boardBacking);

    const graphBoard = createGraphBoardCanvas();
    const graphFace = new THREE.Mesh(
        new THREE.PlaneGeometry(0.388, 0.328),
        new THREE.MeshBasicMaterial({ map: graphBoard.texture })
    );
    graphFace.position.z = 0.008;
    graphHolder.add(graphFace);

    // =========================================================================
    // 6. FLOATING 3D APPARATUS ANCHORS & CAMERA PRESETS
    // =========================================================================
    const labelAnchors = [
        {
            title: 'Helical Steel Spring',
            sub: 'k = 25.0 N/m (Hooke’s Law)',
            pos: new THREE.Vector3(-0.34, BENCH_Y + 0.06, 0.24),
        },
        {
            title: '100 cm Metre Rule & Mirror',
            sub: 'Anti-Parallax Scale (l₀ = 20.0 cm)',
            pos: new THREE.Vector3(RULE_X, 1.32, RULE_Z + 0.02),
        },
        {
            title: 'Slotted Brass Masses (100 g)',
            sub: 'F = mg (g = 10.0 N/kg)',
            pos: new THREE.Vector3(RACK_X, BENCH_Y + 0.08, RACK_Z),
        },
        {
            title: 'Optical Pointer Loupe',
            sub: 'Magnified Millimetre Readout',
            pos: new THREE.Vector3(0.18, BENCH_Y + 0.24, 0.14),
        },
        {
            title: 'KCSE F vs e Graph Board',
            sub: 'Slope k = ΔF / Δe · Area = ½Fe',
            pos: new THREE.Vector3(0.46, BENCH_Y + 0.42, -0.11),
        },
    ];

    function getCameraPresetVectors(presetId, pointerCm = 20.0) {
        const pWorldY = cmToWorldY(pointerCm);
        switch (presetId) {
            case 'pointer':
                return {
                    pos: new THREE.Vector3(-0.14, pWorldY + 0.02, 0.44),
                    target: new THREE.Vector3(-0.15, pWorldY - 0.01, 0.01),
                };
            case 'spring':
                return {
                    pos: new THREE.Vector3(-0.18, pWorldY + 0.06, 0.68),
                    target: new THREE.Vector3(SPRING_X + 0.03, pWorldY - 0.03, SPRING_Z),
                };
            case 'console':
                return {
                    pos: new THREE.Vector3(0.24, 0.82, 0.56),
                    target: new THREE.Vector3(0.18, 0.62, 0.14),
                };
            case 'graph':
                return {
                    pos: new THREE.Vector3(0.62, 0.80, 0.44),
                    target: new THREE.Vector3(0.46, 0.71, -0.11),
                };
            case 'bench':
            default:
                return {
                    pos: new THREE.Vector3(0.08, 1.24, 1.92),
                    target: new THREE.Vector3(0.04, 1.0, 0.0),
                };
        }
    }

    let activePresetId = 'bench';

    const onControlStart = () => {
        cameraTransition = null;
    };
    controls.addEventListener('start', onControlStart);

    function setCameraPreset(presetId) {
        activePresetId = presetId || 'bench';
        const { pos, target } = getCameraPresetVectors(activePresetId, lastPointerCmForCam);
        cameraTransition = {
            targetPos: pos,
            targetLook: target,
        };
    }

    function updateCamera() {
        if (cameraTransition) {
            camera.position.lerp(cameraTransition.targetPos, 0.08);
            controls.target.lerp(cameraTransition.targetLook, 0.08);
            if (
                camera.position.distanceTo(cameraTransition.targetPos) < 0.006 &&
                controls.target.distanceTo(cameraTransition.targetLook) < 0.006
            ) {
                cameraTransition = null;
            }
        }
        controls.update();
    }

    // =========================================================================
    // 7. STATE SYNCHRONIZATION LOOP
    // =========================================================================
    let lastConsoleSig = '';
    let lastGraphSig = '';

    function syncWithState(snapshot) {
        const mounted = !!snapshot.springMounted;
        const mountProg = snapshot.mountProgress ?? (mounted ? 1 : 0);
        const pointerCm = snapshot.currentPointerCm ?? 20.0;
        const attachedCount = snapshot.attachedMassCount ?? 0;
        const fm = snapshot.flyingMass || null;

        lastPointerCmForCam = pointerCm;

        // 1. Unmounted vs Mounted Spring
        if (!mounted) {
            mountedSpringGroup.visible = false;
            unmountedSpringGroup.visible = true;

            // Interpolate from resting horizontally in bench tray (mountProg=0) to upright at clamp (mountProg=1)
            const trayPos = new THREE.Vector3(-0.42, BENCH_Y + 0.036, 0.24);
            const hookPos = new THREE.Vector3(SPRING_X, SPRING_TOP_Y, SPRING_Z);
            const arcLift = Math.sin(mountProg * Math.PI) * 0.14;

            unmountedSpringGroup.position.lerpVectors(trayPos, hookPos, mountProg);
            unmountedSpringGroup.position.y += arcLift;
            unmountedSpringGroup.rotation.z = (1 - mountProg) * (Math.PI / 2);
        } else {
            unmountedSpringGroup.visible = false;
            mountedSpringGroup.visible = true;

            const worldPointerY = cmToWorldY(pointerCm);
            const relPointerY = worldPointerY - SPRING_TOP_Y;
            const coilSpan = Math.max(0.05, -relPointerY - 0.02);

            dynamicSpring.updateSpan(coilSpan);
            pointerAndHangerGroup.position.y = relPointerY;

            // Update floating anchor to track live pointer/spring
            labelAnchors[0].pos.set(SPRING_X - 0.03, (SPRING_TOP_Y + worldPointerY) / 2, SPRING_Z);
            labelAnchors[0].sub = `l = ${pointerCm.toFixed(1)} cm · e = ${(pointerCm - 20.0).toFixed(1)} cm`;
        }

        // 2. Zero marker visibility
        zeroMarkerGroup.visible = !!snapshot.zeroMarkerVisible;

        // 3. Attached slotted masses on hanger
        for (let i = 0; i < 5; i++) {
            attachedMassMeshes[i].visible = mounted && i < attachedCount;
        }

        // 4. Bench rack masses visibility
        for (let i = 0; i < 5; i++) {
            const isFlyingThis = fm && fm.index === i;
            rackMassMeshes[i].visible = i >= attachedCount && !isFlyingThis;
        }

        // 5. Flying slotted mass transfer mesh
        if (fm) {
            flyingMassMesh.visible = true;
            flyingMassMesh.position.set(fm.x, fm.y, fm.z);
            flyingMassMesh.rotation.z = fm.rotZ || 0;
        } else {
            flyingMassMesh.visible = false;
        }

        // 6. Celebration glow on graph board
        const glow = snapshot.celebrationGlow || 0;
        boardFrameMat.emissive.setHex(0x10b981);
        boardFrameMat.emissiveIntensity = glow * 0.4;

        // 7. Update 3D Optical Console canvas when values change
        const cSig = `${mounted}|${pointerCm.toFixed(1)}|${attachedCount}|${snapshot.elasticVerified}`;
        if (cSig !== lastConsoleSig) {
            lastConsoleSig = cSig;
            opticalConsole.draw(snapshot);
        }

        // 8. Update 3D Graph Board canvas when readings or fit progress change
        const gSig = `${(snapshot.readings || []).length}|${(snapshot.graphLineProgress || 0).toFixed(3)}|${(snapshot.graphTriangleProgress || 0).toFixed(3)}|${(snapshot.energyShadeProgress || 0).toFixed(3)}|${snapshot.constantRevealed}|${glow.toFixed(2)}`;
        if (gSig !== lastGraphSig) {
            lastGraphSig = gSig;
            graphBoard.draw(snapshot);
        }
    }

    // Handle responsive window resizing
    const onResize = () => {
        if (!container) return;
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight - 54;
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
        rackPegWorldPositions,
        SPRING_X,
        SPRING_Z,
        SPRING_TOP_Y,
        HANGER_DISC_OFFSET,
        MASS_HEIGHT,
        cmToWorldY,
        syncWithState,
        setCameraPreset,
        updateCamera,
        cleanup,
    };
}

export default createLabScene;