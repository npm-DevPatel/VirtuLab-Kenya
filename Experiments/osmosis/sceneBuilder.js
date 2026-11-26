import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildLabRoomAndBench } from '../shared/labEnvironment.js';

const BENCH_Y = 0.5;

// =========================================================================
// PROCEDURAL CANVAS TEXTURES (Labels, Ruler, Balance LCD, Timer, Graph Board)
// =========================================================================
function createBeakerLabelTexture(letter, molarityText, subtitle, accentHex) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#fcfaf4';
    ctx.fillRect(0, 0, 512, 256);

    ctx.fillStyle = accentHex;
    ctx.fillRect(0, 0, 512, 46);
    ctx.fillRect(0, 224, 512, 32);

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 496, 240);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`BEAKER ${letter} — KCSE 231/3`, 256, 24);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 64px "IBM Plex Sans", sans-serif';
    ctx.fillText(molarityText, 256, 118);

    ctx.fillStyle = '#475569';
    ctx.font = '600 28px "IBM Plex Mono", monospace';
    ctx.fillText(subtitle, 256, 182);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

function createRulerTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 160;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#f3e5c3';
    ctx.fillRect(0, 0, 1024, 160);
    ctx.strokeStyle = '#785a28';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 1020, 156);

    // 0 to 60 mm scale
    const marginX = 52;
    const spanX = 920;
    ctx.strokeStyle = '#1e293b';
    ctx.fillStyle = '#1e293b';
    ctx.textAlign = 'center';

    for (let mm = 0; mm <= 60; mm++) {
        const x = marginX + (mm / 60) * spanX;
        const isCm = mm % 10 === 0;
        const isHalf = mm % 5 === 0;
        ctx.lineWidth = isCm ? 4 : isHalf ? 3 : 1.8;
        const h = isCm ? 56 : isHalf ? 40 : 25;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();

        if (isCm) {
            ctx.font = 'bold 28px "IBM Plex Mono", monospace';
            ctx.fillText(`${mm}`, x, 92);
        }
    }

    ctx.fillStyle = '#0f5257';
    ctx.font = 'bold 22px "IBM Plex Mono", monospace';
    ctx.fillText('MILLIMETRE SCALE (mm) — TARGET LENGTH L₁ = 40.0 mm', 512, 136);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

function createCapillaryScaleTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 128, 512);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 124, 508);

    // 0 to 50 mm vertical scale (0 at bottom, 50 at top)
    const botY = 472;
    const topY = 42;
    const spanY = botY - topY;

    ctx.strokeStyle = '#0f172a';
    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    for (let mm = 0; mm <= 50; mm += 2) {
        const y = botY - (mm / 50) * spanY;
        const isMajor = mm % 10 === 0;
        ctx.lineWidth = isMajor ? 3.5 : 1.8;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(isMajor ? 42 : 24, y);
        ctx.stroke();

        if (isMajor) {
            ctx.font = 'bold 22px "IBM Plex Mono", monospace';
            ctx.fillText(`${mm}`, 50, y);
        }
    }

    ctx.fillStyle = '#be185d';
    ctx.font = 'bold 18px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('mm', 64, 20);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

function createMatTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, 1024, 256);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 1008, 240);

    const slots = [
        { x: 148, title: 'A · 0.0 M', sub: 'DISTILLED H₂O', col: '#38bdf8' },
        { x: 392, title: 'B · 0.2 M', sub: 'SUCROSE', col: '#2dd4bf' },
        { x: 636, title: 'C · 0.4 M', sub: 'SUCROSE', col: '#fbbf24' },
        { x: 880, title: 'D · 0.8 M', sub: 'CONC. SUCROSE', col: '#fb7185' },
    ];

    slots.forEach((s) => {
        ctx.beginPath();
        ctx.arc(s.x, 114, 72, 0, Math.PI * 2);
        ctx.strokeStyle = s.col;
        ctx.lineWidth = 4;
        ctx.stroke();

        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 26px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(s.title, s.x, 214);

        ctx.fillStyle = s.col;
        ctx.font = 'bold 16px "IBM Plex Mono", monospace';
        ctx.fillText(s.sub, s.x, 238);
    });

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

function createComparisonCardTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 160;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 512, 160);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 5;
    ctx.strokeRect(4, 4, 504, 152);

    ctx.fillStyle = '#0f5257';
    ctx.fillRect(4, 4, 504, 34);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('TURGIDITY COMPARISON BENCH', 256, 26);

    const cols = [
        { x: 74, t: '0.0 M', sub: 'TURGID', c: '#0284c7' },
        { x: 196, t: '0.2 M', sub: 'FIRM', c: '#0d9488' },
        { x: 318, t: '0.4 M', sub: 'SOFT', c: '#d97706' },
        { x: 440, t: '0.8 M', sub: 'FLACCID', c: '#e11d48' },
    ];

    cols.forEach((col) => {
        ctx.fillStyle = col.c;
        ctx.font = 'bold 22px "IBM Plex Mono", monospace';
        ctx.fillText(col.t, col.x, 82);
        ctx.fillStyle = '#334155';
        ctx.font = 'bold 16px "IBM Plex Mono", monospace';
        ctx.fillText(col.sub, col.x, 118);
    });

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

function createDynamicCanvas(width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return { canvas, ctx, texture };
}

function drawBalanceLCD(ctx, canvas, grams, statusLabel) {
    const w = canvas.width;
    const h = canvas.height;

    ctx.fillStyle = '#0f2421';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#14b8a6';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, w - 12, h - 12);

    ctx.fillStyle = '#133530';
    ctx.fillRect(14, 14, w - 28, h - 28);

    ctx.fillStyle = '#5eead4';
    ctx.font = 'bold 22px "IBM Plex Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('ANALYTICAL BALANCE  ±0.01g', 28, 44);

    ctx.fillStyle = '#99f6e4';
    ctx.font = 'bold 22px "IBM Plex Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(statusLabel || 'READY', w - 28, 44);

    ctx.fillStyle = '#ecfeff';
    ctx.font = 'bold 92px "IBM Plex Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`${grams.toFixed(2)} g`, w - 32, 148);
}

function drawTimerLCD(ctx, canvas, minutes, modeLabel, active) {
    const w = canvas.width;
    const h = canvas.height;

    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = active ? '#2dd4bf' : '#475569';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, w - 16, h - 16);

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(20, 20, w - 40, h - 40);

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 22px "IBM Plex Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('OSMOSIS TIMER', 34, 52);

    ctx.fillStyle = active ? '#2dd4bf' : '#fbbf24';
    ctx.textAlign = 'right';
    ctx.fillText(modeLabel || 'STANDBY', w - 34, 52);

    const wholeMin = Math.floor(minutes);
    const secs = Math.floor((minutes - wholeMin) * 60);
    const formatted = `${String(wholeMin).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 96px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(formatted, w / 2, 152);

    ctx.fillStyle = '#64748b';
    ctx.font = '600 20px "IBM Plex Mono", monospace';
    ctx.fillText('TARGET INCUBATION: 30:00 MIN', w / 2, 198);
}

function drawOsmosisBoard(ctx, canvas, snapshot) {
    const w = canvas.width;
    const h = canvas.height;

    ctx.fillStyle = '#fcfaf4';
    ctx.fillRect(0, 0, w, h);

    // Header band
    ctx.fillStyle = '#0f5257';
    ctx.fillRect(0, 0, w, 68);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px "IBM Plex Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('KCSE BIOLOGY 231/3 — OSMOSIS ANALYSIS BOARD', 26, 44);

    ctx.fillStyle = '#99f6e4';
    ctx.font = 'bold 20px "IBM Plex Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(
        snapshot.curvePlotted ? 'ISOTONIC = 0.34 M' : `STEP ${snapshot.currentStep} OF 6`,
        w - 26,
        43
    );

    // ==========================================================
    // LEFT PANEL: % CHANGE IN MASS vs. SUCROSE MOLARITY GRAPH
    // ==========================================================
    const gx = 84;
    const gy = 104;
    const gw = 540;
    const gh = 450;

    const zeroY = gy + gh * 0.5;
    ctx.fillStyle = 'rgba(14, 165, 233, 0.08)';
    ctx.fillRect(gx, gy, gw, gh * 0.5);
    ctx.fillStyle = 'rgba(244, 63, 94, 0.07)';
    ctx.fillRect(gx, zeroY, gw, gh * 0.5);

    // Grid lines
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.5;
    for (let i = 0; i <= 8; i++) {
        const x = gx + (i / 8) * gw;
        ctx.beginPath();
        ctx.moveTo(x, gy);
        ctx.lineTo(x, gy + gh);
        ctx.stroke();
    }
    for (let j = 0; j <= 10; j++) {
        const y = gy + (j / 10) * gh;
        ctx.beginPath();
        ctx.moveTo(gx, y);
        ctx.lineTo(gx + gw, y);
        ctx.stroke();
    }

    // Axes
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx, gy + gh);
    ctx.stroke();

    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(gx, zeroY);
    ctx.lineTo(gx + gw, zeroY);
    ctx.stroke();

    // Zone badges
    ctx.fillStyle = '#0369a1';
    ctx.font = 'bold 16px "IBM Plex Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText('ENDOSMOSIS (+MASS · TURGID)', gx + gw - 10, gy + 24);

    ctx.fillStyle = '#be123c';
    ctx.fillText('EXOSMOSIS (−MASS · PLASMOLYSED)', gx + gw - 10, gy + gh - 14);

    // Y-axis ticks (-25% to +25%)
    ctx.fillStyle = '#334155';
    ctx.font = '600 17px "IBM Plex Mono", monospace';
    ctx.textAlign = 'right';
    [-25, -15, -5, 0, 5, 15, 25].forEach((pct) => {
        const y = zeroY - (pct / 25) * (gh * 0.5);
        ctx.fillText(`${pct > 0 ? '+' : ''}${pct}%`, gx - 10, y + 6);
    });

    // X-axis ticks (0.0 M to 0.8 M)
    ctx.textAlign = 'center';
    [0.0, 0.2, 0.4, 0.6, 0.8].forEach((m) => {
        const x = gx + (m / 0.8) * gw;
        ctx.fillText(`${m.toFixed(1)}M`, x, gy + gh + 26);
    });

    // Axis Titles
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 19px "IBM Plex Sans", sans-serif';
    ctx.fillText('Sucrose Concentration (M)', gx + gw / 2, gy + gh + 56);

    ctx.save();
    ctx.translate(24, gy + gh / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText('% Change in Mass', 0, 0);
    ctx.restore();

    const pts = [
        { m: 0.0, pct: 18.0, col: '#0284c7' },
        { m: 0.2, pct: 7.0, col: '#0d9488' },
        { m: 0.4, pct: -3.0, col: '#d97706' },
        { m: 0.8, pct: -22.0, col: '#e11d48' },
    ];

    const toXY = (m, pct) => ({
        x: gx + (m / 0.8) * gw,
        y: zeroY - (pct / 25) * (gh * 0.5),
    });

    // Progressive best-fit curve in Step 6
    const prog = snapshot.curveProgress || 0;
    if (prog > 0.01) {
        const steps = 60;
        const maxIdx = Math.floor(steps * prog);
        ctx.strokeStyle = '#0f5257';
        ctx.lineWidth = 5;
        ctx.beginPath();
        for (let i = 0; i <= maxIdx; i++) {
            const m = (i / steps) * 0.8;
            let pct;
            if (m <= 0.2) {
                pct = 18.0 + ((7.0 - 18.0) * m) / 0.2;
            } else if (m <= 0.4) {
                pct = 7.0 + ((-3.0 - 7.0) * (m - 0.2)) / 0.2;
            } else {
                pct = -3.0 + ((-22.0 - -3.0) * (m - 0.4)) / 0.4;
            }
            const p = toXY(m, pct);
            if (i === 0) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();
    }

    // Logged data points (Step 5 onward)
    snapshot.cylinders.forEach((cyl, idx) => {
        if (!cyl.finalMassLogged) return;
        const d = pts[idx];
        const p = toXY(d.m, d.pct);

        ctx.beginPath();
        ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
        ctx.fillStyle = d.col;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();

        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 16px "IBM Plex Mono", monospace';
        ctx.textAlign = idx === 3 ? 'right' : 'left';
        const labelOffX = idx === 3 ? -14 : 14;
        ctx.fillText(`${d.pct > 0 ? '+' : ''}${d.pct.toFixed(0)}%`, p.x + labelOffX, p.y - 6);
    });

    // Isotonic intercept marker (0.34 M, 0%)
    const isoRev = snapshot.isotonicReveal || 0;
    if (isoRev > 0.02) {
        const isoP = toXY(0.34, 0);
        ctx.save();
        ctx.strokeStyle = '#be185d';
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(isoP.x, isoP.y);
        ctx.lineTo(isoP.x, isoP.y + (gy + gh - isoP.y) * isoRev);
        ctx.stroke();
        ctx.restore();

        ctx.beginPath();
        ctx.arc(isoP.x, isoP.y, 10, 0, Math.PI * 2);
        ctx.fillStyle = '#be185d';
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.stroke();

        if (isoRev > 0.65) {
            ctx.fillStyle = '#be185d';
            ctx.fillRect(isoP.x + 12, isoP.y - 44, 184, 34);
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 17px "IBM Plex Mono", monospace';
            ctx.textAlign = 'left';
            ctx.fillText('ISOTONIC: 0.34 M', isoP.x + 22, isoP.y - 21);
        }
    }

    // ==========================================================
    // RIGHT PANEL: CELLULAR OSMOSIS DIAGRAM + VISKING READOUT
    // ==========================================================
    const rx = 660;
    const rw = 338;

    // Box 1: Turgid Plant Cell (0.0 M)
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(rx, 104, rw, 164);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(rx, 104, rw, 164);

    ctx.fillStyle = '#0369a1';
    ctx.font = 'bold 18px "IBM Plex Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('0.0 M H₂O → TURGID CELL', rx + 14, 132);

    const turgidAlpha = snapshot.incubationComplete || snapshot.osmosisProgress > 0.2 ? 1 : 0.35;
    ctx.save();
    ctx.globalAlpha = turgidAlpha;
    ctx.strokeStyle = '#15803d';
    ctx.lineWidth = 8;
    ctx.strokeRect(rx + 26, 150, 120, 96);
    ctx.fillStyle = '#dcfce7';
    ctx.fillRect(rx + 30, 154, 112, 88);
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.roundRect(rx + 38, 162, 96, 72, 16);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('FULL VACUOLE', rx + 86, 203);
    ctx.restore();

    ctx.fillStyle = '#334155';
    ctx.font = '600 15px "IBM Plex Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('• H₂O enters cell', rx + 162, 178);
    ctx.fillText('• High turgor press.', rx + 162, 204);
    ctx.fillText('• Strip stiff (+18%)', rx + 162, 230);

    // Box 2: Plasmolysed Plant Cell (0.8 M)
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(rx, 286, rw, 164);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(rx, 286, rw, 164);

    ctx.fillStyle = '#be123c';
    ctx.font = 'bold 18px "IBM Plex Mono", monospace';
    ctx.fillText('0.8 M → PLASMOLYSED', rx + 14, 314);

    ctx.save();
    ctx.globalAlpha = turgidAlpha;
    ctx.strokeStyle = '#15803d';
    ctx.lineWidth = 8;
    ctx.strokeRect(rx + 26, 332, 120, 96);
    ctx.fillStyle = '#fef2f2';
    ctx.fillRect(rx + 30, 336, 112, 88);
    ctx.fillStyle = '#fda4af';
    ctx.strokeStyle = '#9f1239';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(rx + 86, 380, 34, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#881337';
    ctx.font = 'bold 13px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('SHRUNK', rx + 86, 384);
    ctx.restore();

    ctx.fillStyle = '#334155';
    ctx.font = '600 15px "IBM Plex Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('• H₂O exits cell', rx + 162, 360);
    ctx.fillText('• Membrane retracts', rx + 162, 386);
    ctx.fillText('• Strip limp (−22%)', rx + 162, 412);

    // Box 3: Visking Tubing Summary Bar
    ctx.fillStyle = '#fff1f2';
    ctx.fillRect(rx, 468, rw, 154);
    ctx.strokeStyle = '#fda4af';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(rx, 468, rw, 154);

    ctx.fillStyle = '#9f1239';
    ctx.font = 'bold 18px "IBM Plex Mono", monospace';
    ctx.fillText('VISKING OSMOMETER (20%)', rx + 14, 498);

    const levelMm = snapshot.viskingLevelMm || 0;
    const riseMm = Math.max(0, levelMm - 10.0);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 34px "IBM Plex Mono", monospace';
    ctx.fillText(
        snapshot.viskingFilled ? `${levelMm.toFixed(1)} mm` : '0.0 mm',
        rx + 16,
        544
    );

    ctx.fillStyle = '#be185d';
    ctx.font = 'bold 18px "IBM Plex Mono", monospace';
    ctx.fillText(
        snapshot.viskingFilled ? `Net Rise: +${riseMm.toFixed(1)} mm` : 'Awaiting 20% sucrose',
        rx + 16,
        576
    );

    ctx.fillStyle = '#fecdd3';
    ctx.fillRect(rx + 16, 592, rw - 32, 16);
    ctx.fillStyle = '#e11d48';
    ctx.fillRect(rx + 16, 592, (rw - 32) * Math.min(1, levelMm / 50), 16);
}

// =========================================================================
// DEFORMABLE POTATO CYLINDER GEOMETRY (Turgid Swell vs. Flaccid Droop)
// =========================================================================
function createDeformablePotatoCylinder() {
    const baseRadius = 0.0062;
    const baseLength = 0.048; // represents 40.0 mm visually on bench
    const geo = new THREE.CylinderGeometry(baseRadius, baseRadius, baseLength, 18, 14, false);
    const basePos = new Float32Array(geo.attributes.position.array);

    const mat = new THREE.MeshStandardMaterial({
        color: 0xf6e6b4,
        roughness: 0.72,
        metalness: 0.02,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    let lastSig = '';

    function updateDeform({ lengthScale, radiusScale, droop, wrinkle, tintHex }) {
        const sig = `${lengthScale.toFixed(3)}|${radiusScale.toFixed(3)}|${droop.toFixed(3)}|${wrinkle.toFixed(3)}|${tintHex}`;
        if (sig === lastSig) return;
        lastSig = sig;

        mat.color.setHex(tintHex);
        const posAttr = geo.attributes.position;

        for (let i = 0; i < posAttr.count; i++) {
            const bx = basePos[i * 3];
            const by = basePos[i * 3 + 1];
            const bz = basePos[i * 3 + 2];

            const normY = by / (baseLength * 0.5); // -1 .. +1 along axis
            const angle = Math.atan2(bz, bx);

            // Subtle organic wrinkling when plasmolysed
            const wrinkleWave =
                1.0 +
                wrinkle *
                0.11 *
                Math.sin(angle * 6.0 + normY * 7.5) *
                (1.0 - 0.35 * Math.abs(normY));

            let x = bx * radiusScale * wrinkleWave;
            const y = by * lengthScale;
            const z = bz * radiusScale * wrinkleWave;

            // Parabolic droop when flaccid (curves downward when rotated by rotation.z = +Math.PI / 2)
            if (droop > 0.001) {
                const bendOffset = droop * 0.015 * (normY * normY);
                x -= bendOffset;
            }

            posAttr.setXYZ(i, x, y, z);
        }

        posAttr.needsUpdate = true;
        geo.computeVertexNormals();
    }

    return { mesh, updateDeform };
}

// =========================================================================
// MAIN SCENE BUILDER
// =========================================================================
export function createLabScene(container) {
    const width = container.clientWidth || window.innerWidth - 390;
    const height = container.clientHeight || window.innerHeight - 60;

    // 1. Scene + Shared 4-Wall Kenyan Laboratory Room & Workbench (Y = 0.50)
    const scene = new THREE.Scene();
    buildLabRoomAndBench(scene);

    // 2. Camera & Free-Roam OrbitControls
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.05, 80);
    camera.position.set(0.02, 1.24, 1.84);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 0.34;
    controls.maxDistance = 3.2;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.target.set(0.02, 0.70, 0.0);
    controls.update();

    // 3. Natural Bright Classroom Biology Lab Lighting (matches shared KCSE labs)
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xd6d3cd, 1.15);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffef8, 1.25);
    keyLight.position.set(2.0, 4.0, 2.8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 12;
    keyLight.shadow.camera.left = -2.5;
    keyLight.shadow.camera.right = 2.5;
    keyLight.shadow.camera.top = 2.5;
    keyLight.shadow.camera.bottom = -2.5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.015;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xe0f2fe, 0.55);
    fillLight.position.set(-2.8, 2.1, 1.2);
    scene.add(fillLight);

    // =========================================================================
    // 1. POTATO PREPARATION STATION (Front-Left: X = -0.54, Z = 0.18)
    // =========================================================================
    const tilePos = new THREE.Vector3(-0.54, BENCH_Y, 0.18);
    const cuttingGroup = new THREE.Group();
    cuttingGroup.position.copy(tilePos);
    scene.add(cuttingGroup);

    const tileMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.012, 0.18),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25, metalness: 0.05 })
    );
    tileMesh.position.y = 0.006;
    tileMesh.receiveShadow = true;
    tileMesh.castShadow = true;
    cuttingGroup.add(tileMesh);

    // Raw Irish Potato Tuber (with flat cut ivory face)
    const potatoGroup = new THREE.Group();
    potatoGroup.position.set(-0.068, 0.036, -0.01);
    cuttingGroup.add(potatoGroup);

    const potatoBody = new THREE.Mesh(
        new THREE.SphereGeometry(0.034, 24, 18),
        new THREE.MeshStandardMaterial({ color: 0x9c7248, roughness: 0.88 })
    );
    potatoBody.scale.set(1.22, 0.78, 0.92);
    potatoBody.castShadow = true;
    potatoGroup.add(potatoBody);

    const potatoCutFace = new THREE.Mesh(
        new THREE.CylinderGeometry(0.024, 0.024, 0.004, 20),
        new THREE.MeshStandardMaterial({ color: 0xf5e5b3, roughness: 0.65 })
    );
    potatoCutFace.position.set(0.016, 0.014, 0.0);
    potatoCutFace.rotation.z = -0.42;
    potatoGroup.add(potatoCutFace);

    const boreHolesGroup = new THREE.Group();
    boreHolesGroup.visible = false;
    [
        [0.012, 0.017, -0.008],
        [0.020, 0.013, 0.006],
        [0.009, 0.018, 0.007],
        [0.021, 0.012, -0.007],
    ].forEach(([hx, hy, hz]) => {
        const hole = new THREE.Mesh(
            new THREE.CylinderGeometry(0.0042, 0.0042, 0.005, 12),
            new THREE.MeshStandardMaterial({ color: 0x7c5a32, roughness: 0.95 })
        );
        hole.position.set(hx, hy, hz);
        hole.rotation.z = -0.42;
        boreHolesGroup.add(hole);
    });
    potatoGroup.add(boreHolesGroup);

    const potatoWorldCenter = new THREE.Vector3(-0.608, BENCH_Y + 0.044, 0.17);

    // Millimetre Ruler (0–60 mm) resting on front of tile
    const rulerMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.004, 0.026),
        new THREE.MeshStandardMaterial({ map: createRulerTexture(), roughness: 0.45 })
    );
    rulerMesh.position.set(0.02, 0.014, 0.064);
    rulerMesh.receiveShadow = true;
    cuttingGroup.add(rulerMesh);

    // Brass Cork Borer (animated in Step 1)
    const corkBorerGroup = new THREE.Group();
    const corkBorerHomePos = new THREE.Vector3(-0.46, BENCH_Y + 0.022, 0.11);
    const corkBorerHomeRot = new THREE.Euler(0, 0.25, Math.PI / 2);
    corkBorerGroup.position.copy(corkBorerHomePos);
    corkBorerGroup.rotation.copy(corkBorerHomeRot);
    scene.add(corkBorerGroup);

    const brassMat = new THREE.MeshStandardMaterial({
        color: 0xd4a437,
        metalness: 0.82,
        roughness: 0.24,
    });
    const borerTube = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0065, 0.0065, 0.095, 18, 1, true),
        brassMat
    );
    borerTube.material.side = THREE.DoubleSide;
    borerTube.castShadow = true;
    corkBorerGroup.add(borerTube);

    const borerHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.056, 12), brassMat);
    borerHandle.position.y = 0.048;
    borerHandle.rotation.z = Math.PI / 2;
    corkBorerGroup.add(borerHandle);

    // Stainless Steel Scalpel (animated in Step 1)
    const scalpelGroup = new THREE.Group();
    const scalpelHomePos = new THREE.Vector3(-0.45, BENCH_Y + 0.016, 0.215);
    const scalpelHomeRot = new THREE.Euler(0, -0.15, 0);
    scalpelGroup.position.copy(scalpelHomePos);
    scalpelGroup.rotation.copy(scalpelHomeRot);
    scene.add(scalpelGroup);

    const steelMat = new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        metalness: 0.88,
        roughness: 0.2,
    });
    const scalpelHandle = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.004, 0.009), steelMat);
    scalpelHandle.castShadow = true;
    scalpelGroup.add(scalpelHandle);

    const scalpelBlade = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.0018, 0.007), steelMat);
    scalpelBlade.position.set(-0.052, 0, 0.001);
    scalpelGroup.add(scalpelBlade);

    // =========================================================================
    // 2. DIGITAL ELECTRONIC ANALYTICAL BALANCE & BLOTTING PAD
    // =========================================================================
    const balancePos = new THREE.Vector3(-0.52, BENCH_Y, -0.14);
    const balanceGroup = new THREE.Group();
    balanceGroup.position.copy(balancePos);
    balanceGroup.rotation.y = 0.18;
    scene.add(balanceGroup);

    const balChassis = new THREE.Mesh(
        new THREE.BoxGeometry(0.20, 0.055, 0.20),
        new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35, metalness: 0.1 })
    );
    balChassis.position.y = 0.028;
    balChassis.castShadow = true;
    balChassis.receiveShadow = true;
    balanceGroup.add(balChassis);

    const balBezel = new THREE.Mesh(
        new THREE.BoxGeometry(0.185, 0.044, 0.042),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 })
    );
    balBezel.position.set(0, 0.026, 0.095);
    balBezel.rotation.x = -0.35;
    balanceGroup.add(balBezel);

    const balanceLcd = createDynamicCanvas(512, 180);
    drawBalanceLCD(balanceLcd.ctx, balanceLcd.canvas, 0.0, 'TARE 0.00 g');
    const balScreen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.165, 0.038),
        new THREE.MeshBasicMaterial({ map: balanceLcd.texture })
    );
    balScreen.position.set(0, 0.033, 0.114);
    balScreen.rotation.x = -0.35;
    balanceGroup.add(balScreen);

    const panBase = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.072, 0.008, 32), steelMat);
    panBase.position.set(0, 0.06, -0.015);
    panBase.castShadow = true;
    panBase.receiveShadow = true;
    balanceGroup.add(panBase);

    const balancePanWorldPos = new THREE.Vector3(-0.523, BENCH_Y + 0.071, -0.155);

    // Filter-Paper Blotting Pad (Front-Center-Left: X = -0.31, Z = 0.20)
    const blotterPos = new THREE.Vector3(-0.31, BENCH_Y, 0.20);
    const blotterGroup = new THREE.Group();
    blotterGroup.position.copy(blotterPos);
    scene.add(blotterGroup);

    const blotterPad = new THREE.Mesh(
        new THREE.BoxGeometry(0.115, 0.005, 0.105),
        new THREE.MeshStandardMaterial({ color: 0xfefdf9, roughness: 0.92 })
    );
    blotterPad.position.y = 0.0025;
    blotterPad.receiveShadow = true;
    blotterGroup.add(blotterPad);

    const blotterWetSpot = new THREE.Mesh(
        new THREE.CircleGeometry(0.028, 20),
        new THREE.MeshStandardMaterial({
            color: 0xcbd5e1,
            transparent: true,
            opacity: 0.0,
            roughness: 0.5,
        })
    );
    blotterWetSpot.rotation.x = -Math.PI / 2;
    blotterWetSpot.position.y = 0.0056;
    blotterGroup.add(blotterWetSpot);

    const blotterSurfaceWorldPos = new THREE.Vector3(-0.31, BENCH_Y + 0.013, 0.20);

    // =========================================================================
    // 3. FOUR LABELLED 250 cm³ SUCROSE BEAKERS (Center Row)
    // =========================================================================
    const beakerXs = [-0.21, -0.06, 0.09, 0.24];
    const beakerZ = 0.02;

    const matMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.64, 0.006, 0.175),
        new THREE.MeshStandardMaterial({ map: createMatTexture(), roughness: 0.72 })
    );
    matMesh.position.set(0.015, BENCH_Y + 0.003, beakerZ + 0.01);
    matMesh.receiveShadow = true;
    scene.add(matMesh);

    // Bright borosilicate glass material (tuned for classroom lighting without HDRI darkening)
    const glassMat = new THREE.MeshPhysicalMaterial({
        color: 0xdbeafe,
        transparent: true,
        opacity: 0.34,
        roughness: 0.07,
        metalness: 0.06,
        reflectivity: 0.92,
        depthWrite: false,
        side: THREE.DoubleSide,
    });

    const glassRimMat = new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        transparent: true,
        opacity: 0.65,
        roughness: 0.2,
    });

    const beakerConfigs = [
        { key: 'A', mol: '0.0 M', sub: 'Distilled Water', accent: '#0284c7', liqCol: 0xd8f1ff, liqOp: 0.36 },
        { key: 'B', mol: '0.2 M', sub: 'Sucrose (aq)', accent: '#0d9488', liqCol: 0xcae8fb, liqOp: 0.40 },
        { key: 'C', mol: '0.4 M', sub: 'Sucrose (aq)', accent: '#d97706', liqCol: 0xbde0f6, liqOp: 0.44 },
        { key: 'D', mol: '0.8 M', sub: 'Conc. Sucrose', accent: '#e11d48', liqCol: 0xadd4ee, liqOp: 0.50 },
    ];

    const beakersMap = {};
    beakerConfigs.forEach((cfg, idx) => {
        const bx = beakerXs[idx];
        const bGroup = new THREE.Group();
        bGroup.position.set(bx, BENCH_Y + 0.006, beakerZ);
        scene.add(bGroup);

        const bRadius = 0.048;
        const bHeight = 0.118;

        const wall = new THREE.Mesh(
            new THREE.CylinderGeometry(bRadius, bRadius * 0.96, bHeight, 28, 1, true),
            glassMat
        );
        wall.position.y = bHeight / 2;
        wall.renderOrder = 4;
        bGroup.add(wall);

        const bottom = new THREE.Mesh(
            new THREE.CylinderGeometry(bRadius * 0.96, bRadius * 0.96, 0.005, 24),
            glassMat
        );
        bottom.position.y = 0.0025;
        bGroup.add(bottom);

        const rim = new THREE.Mesh(new THREE.TorusGeometry(bRadius, 0.0025, 10, 28), glassRimMat);
        rim.rotation.x = Math.PI / 2;
        rim.position.y = bHeight;
        bGroup.add(rim);

        const liqHeight = 0.084;
        const liquid = new THREE.Mesh(
            new THREE.CylinderGeometry(bRadius * 0.91, bRadius * 0.89, liqHeight, 24),
            new THREE.MeshPhysicalMaterial({
                color: cfg.liqCol,
                transparent: true,
                opacity: cfg.liqOp,
                roughness: 0.12,
                depthWrite: false,
            })
        );
        liquid.position.y = 0.005 + liqHeight / 2;
        liquid.renderOrder = 2;
        bGroup.add(liquid);

        const meniscus = new THREE.Mesh(
            new THREE.TorusGeometry(bRadius * 0.9, 0.0014, 8, 28),
            new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.78 })
        );
        meniscus.rotation.x = Math.PI / 2;
        meniscus.position.y = 0.005 + liqHeight;
        bGroup.add(meniscus);

        const labelGeo = new THREE.CylinderGeometry(
            bRadius + 0.0008,
            bRadius * 0.985 + 0.0008,
            0.042,
            20,
            1,
            true,
            -0.65,
            1.3
        );
        const labelMesh = new THREE.Mesh(
            labelGeo,
            new THREE.MeshStandardMaterial({
                map: createBeakerLabelTexture(cfg.key, cfg.mol, cfg.sub, cfg.accent),
                roughness: 0.5,
            })
        );
        labelMesh.position.y = 0.072;
        labelMesh.renderOrder = 5;
        bGroup.add(labelMesh);

        beakersMap[cfg.key] = {
            group: bGroup,
            worldPos: new THREE.Vector3(bx, BENCH_Y + 0.006, beakerZ),
            liquidCenterWorld: new THREE.Vector3(bx, BENCH_Y + 0.044, beakerZ),
            topWorld: new THREE.Vector3(bx, BENCH_Y + 0.142, beakerZ),
            meniscus,
        };
    });

    // =========================================================================
    // 4. TURGIDITY COMPARISON BENCH & FOUR DEFORMABLE POTATO CYLINDERS + FORCEPS
    // =========================================================================
    const compareGroup = new THREE.Group();
    compareGroup.position.set(0.06, BENCH_Y, 0.215);
    scene.add(compareGroup);

    const compareCard = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.006, 0.095),
        new THREE.MeshStandardMaterial({ map: createComparisonCardTexture(), roughness: 0.45 })
    );
    compareCard.position.y = 0.003;
    compareCard.receiveShadow = true;
    compareGroup.add(compareCard);

    // Raised centre cradles so rigid 0.0 M stays straight while limp 0.8 M visibly droops
    const cradleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.35 });
    const compareSlotXs = [-0.114, -0.038, 0.038, 0.114];
    const compareWorldPositions = compareSlotXs.map((localX) => {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.006, 0.032, 12), cradleMat);
        pillar.position.set(localX, 0.022, 0.0);
        pillar.castShadow = true;
        compareGroup.add(pillar);

        const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.004, 0.016), cradleMat);
        saddle.position.set(localX, 0.039, 0.0);
        compareGroup.add(saddle);

        return new THREE.Vector3(0.06 + localX, BENCH_Y + 0.047, 0.215);
    });

    const potatoCylinders = beakerConfigs.map((cfg, idx) => {
        const { mesh, updateDeform } = createDeformablePotatoCylinder();
        mesh.visible = false;
        mesh.renderOrder = 3;
        scene.add(mesh);

        const tileSlotPos = new THREE.Vector3(-0.485, BENCH_Y + 0.0185, 0.132 + idx * 0.020);
        const beakerRestPos = new THREE.Vector3(beakerXs[idx], BENCH_Y + 0.038, beakerZ);

        return {
            key: cfg.key,
            index: idx,
            mesh,
            updateDeform,
            tileSlotPos,
            beakerRestPos,
            comparePos: compareWorldPositions[idx],
            fxControlled: false,
        };
    });

    // Stainless Steel Laboratory Forceps
    const forcepsGroup = new THREE.Group();
    const forcepsHomePos = new THREE.Vector3(-0.175, BENCH_Y + 0.011, 0.22);
    const forcepsHomeRot = new THREE.Euler(0, 0.22, 0);
    forcepsGroup.position.copy(forcepsHomePos);
    forcepsGroup.rotation.copy(forcepsHomeRot);
    scene.add(forcepsGroup);

    const armGeo = new THREE.BoxGeometry(0.115, 0.0035, 0.005);
    const armL = new THREE.Mesh(armGeo, steelMat);
    armL.position.set(0, 0, -0.0055);
    armL.rotation.y = -0.05;
    armL.castShadow = true;
    forcepsGroup.add(armL);

    const armR = new THREE.Mesh(armGeo, steelMat);
    armR.position.set(0, 0, 0.0055);
    armR.rotation.y = 0.05;
    armR.castShadow = true;
    forcepsGroup.add(armR);

    // =========================================================================
    // 5. SEMI-PERMEABLE VISKING TUBING OSMOMETER (Front-Right: X = +0.48, Z = 0.12)
    // =========================================================================
    const viskingX = 0.48;
    const viskingZ = 0.12;
    const viskingStation = new THREE.Group();
    scene.add(viskingStation);

    const standBase = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.016, 0.18),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65, metalness: 0.35 })
    );
    standBase.position.set(0.61, BENCH_Y + 0.008, viskingZ - 0.01);
    standBase.castShadow = true;
    standBase.receiveShadow = true;
    viskingStation.add(standBase);

    const standRod = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.48, 14), steelMat);
    standRod.position.set(0.64, BENCH_Y + 0.25, viskingZ - 0.01);
    standRod.castShadow = true;
    viskingStation.add(standRod);

    const bosshead = new THREE.Mesh(
        new THREE.BoxGeometry(0.024, 0.024, 0.024),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.35 })
    );
    bosshead.position.set(0.64, BENCH_Y + 0.30, viskingZ - 0.01);
    viskingStation.add(bosshead);

    const clampArm = new THREE.Mesh(new THREE.CylinderGeometry(0.0038, 0.0038, 0.165, 10), steelMat);
    clampArm.rotation.z = Math.PI / 2;
    clampArm.position.set(0.56, BENCH_Y + 0.30, viskingZ - 0.01);
    viskingStation.add(clampArm);

    const clampCollar = new THREE.Mesh(
        new THREE.TorusGeometry(0.0095, 0.003, 10, 20),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 })
    );
    clampCollar.rotation.x = Math.PI / 2;
    clampCollar.position.set(viskingX, BENCH_Y + 0.30, viskingZ);
    viskingStation.add(clampCollar);

    // Distilled Water Beaker for Visking Osmometer
    const vBeakerGroup = new THREE.Group();
    vBeakerGroup.position.set(viskingX, BENCH_Y, viskingZ);
    viskingStation.add(vBeakerGroup);

    const vBeakerR = 0.058;
    const vBeakerH = 0.145;
    const vWall = new THREE.Mesh(
        new THREE.CylinderGeometry(vBeakerR, vBeakerR * 0.96, vBeakerH, 30, 1, true),
        glassMat
    );
    vWall.position.y = vBeakerH / 2;
    vWall.renderOrder = 4;
    vBeakerGroup.add(vWall);

    const vRim = new THREE.Mesh(new THREE.TorusGeometry(vBeakerR, 0.0026, 10, 28), glassRimMat);
    vRim.rotation.x = Math.PI / 2;
    vRim.position.y = vBeakerH;
    vBeakerGroup.add(vRim);

    const vWater = new THREE.Mesh(
        new THREE.CylinderGeometry(vBeakerR * 0.92, vBeakerR * 0.9, 0.112, 26),
        new THREE.MeshPhysicalMaterial({
            color: 0xdcf4ff,
            transparent: true,
            opacity: 0.32,
            roughness: 0.08,
            depthWrite: false,
        })
    );
    vWater.position.y = 0.06;
    vWater.renderOrder = 2;
    vBeakerGroup.add(vWater);

    const vWaterLabel = new THREE.Mesh(
        new THREE.CylinderGeometry(vBeakerR + 0.001, vBeakerR * 0.99 + 0.001, 0.036, 18, 1, true, -0.55, 1.1),
        new THREE.MeshStandardMaterial({
            map: createBeakerLabelTexture('V', 'H₂O', 'Distilled Water', '#0f5257'),
            roughness: 0.5,
        })
    );
    vWaterLabel.position.y = 0.095;
    vWaterLabel.renderOrder = 5;
    vBeakerGroup.add(vWaterLabel);

    // Visking Assembly (raised before Step 3, lowers into distilled water in Step 3)
    const viskingAssemblyGroup = new THREE.Group();
    const viskingRaisedPos = new THREE.Vector3(viskingX, BENCH_Y + 0.165, viskingZ);
    const viskingSubmergedPos = new THREE.Vector3(viskingX, BENCH_Y + 0.065, viskingZ);
    viskingAssemblyGroup.position.copy(viskingRaisedPos);
    viskingStation.add(viskingAssemblyGroup);

    const bagPoints = [
        new THREE.Vector2(0.002, -0.044),
        new THREE.Vector2(0.015, -0.036),
        new THREE.Vector2(0.024, -0.018),
        new THREE.Vector2(0.026, 0.0),
        new THREE.Vector2(0.023, 0.022),
        new THREE.Vector2(0.012, 0.038),
        new THREE.Vector2(0.0055, 0.044),
    ];
    const bagGeo = new THREE.LatheGeometry(bagPoints, 26);

    const viskingLiquidMesh = new THREE.Mesh(
        bagGeo,
        new THREE.MeshStandardMaterial({
            color: 0xe11d48,
            transparent: true,
            opacity: 0.78,
            roughness: 0.25,
        })
    );
    viskingLiquidMesh.scale.set(0.92, 0.92, 0.92);
    viskingLiquidMesh.visible = false;
    viskingLiquidMesh.renderOrder = 2;
    viskingAssemblyGroup.add(viskingLiquidMesh);

    const viskingBagMesh = new THREE.Mesh(
        bagGeo,
        new THREE.MeshPhysicalMaterial({
            color: 0xfff7ed,
            transparent: true,
            opacity: 0.44,
            roughness: 0.32,
            metalness: 0.02,
            depthWrite: false,
        })
    );
    viskingBagMesh.renderOrder = 3;
    viskingAssemblyGroup.add(viskingBagMesh);

    const stringMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9 });
    const bottomTie = new THREE.Mesh(new THREE.TorusGeometry(0.0045, 0.0018, 8, 16), stringMat);
    bottomTie.rotation.x = Math.PI / 2;
    bottomTie.position.y = -0.042;
    viskingAssemblyGroup.add(bottomTie);

    const topTie = new THREE.Mesh(new THREE.TorusGeometry(0.0068, 0.002, 8, 16), stringMat);
    topTie.rotation.x = Math.PI / 2;
    topTie.position.y = 0.042;
    viskingAssemblyGroup.add(topTie);

    // Vertical Graduated Glass Capillary Tube (0.0 mm to 50.0 mm scale)
    const capBaseY = 0.042;
    const capHeight = 0.24;
    const capTube = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0055, 0.0055, capHeight, 16, 1, true),
        glassMat
    );
    capTube.position.y = capBaseY + capHeight / 2;
    capTube.renderOrder = 4;
    viskingAssemblyGroup.add(capTube);

    // Capillary Backing Scale Card (0–50 mm)
    const capScaleHeight = 0.19;
    const capScaleBaseY = 0.068; // corresponds to 0.0 mm
    const capScaleCard = new THREE.Mesh(
        new THREE.PlaneGeometry(0.038, capScaleHeight),
        new THREE.MeshStandardMaterial({ map: createCapillaryScaleTexture(), roughness: 0.45 })
    );
    capScaleCard.position.set(0.026, capScaleBaseY + capScaleHeight / 2, -0.002);
    viskingAssemblyGroup.add(capScaleCard);

    // Red Initial-Level Marker Band at 10.0 mm
    const startMarkerY = capScaleBaseY + (10.0 / 50.0) * capScaleHeight;
    const startMarkerBand = new THREE.Mesh(
        new THREE.TorusGeometry(0.0072, 0.0018, 8, 20),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.42, metalness: 0.1 })
    );
    startMarkerBand.rotation.x = Math.PI / 2;
    startMarkerBand.position.y = startMarkerY;
    viskingAssemblyGroup.add(startMarkerBand);

    // Rising Rose-Amber 20% Sucrose Capillary Liquid Column
    const capLiquidCol = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0038, 0.0038, 1.0, 14),
        new THREE.MeshStandardMaterial({
            color: 0xe11d48,
            emissive: 0x4c0519,
            emissiveIntensity: 0.22,
            roughness: 0.22,
        })
    );
    capLiquidCol.visible = false;
    capLiquidCol.renderOrder = 3;
    viskingAssemblyGroup.add(capLiquidCol);

    const capMeniscusCap = new THREE.Mesh(
        new THREE.TorusGeometry(0.004, 0.0011, 8, 18),
        new THREE.MeshBasicMaterial({ color: 0xfda4af })
    );
    capMeniscusCap.rotation.x = Math.PI / 2;
    capMeniscusCap.visible = false;
    viskingAssemblyGroup.add(capMeniscusCap);

    // 20% Sucrose Stock Vial & Filling Dropper (Front-Right beside Visking beaker)
    const sucroseVialPos = new THREE.Vector3(0.36, BENCH_Y, 0.23);
    const sucroseVialGroup = new THREE.Group();
    sucroseVialGroup.position.copy(sucroseVialPos);
    viskingStation.add(sucroseVialGroup);

    const vialWall = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.022, 0.064, 20, 1, true),
        glassMat
    );
    vialWall.position.y = 0.032;
    vialWall.renderOrder = 4;
    sucroseVialGroup.add(vialWall);

    const vialLiq = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0195, 0.0195, 0.044, 18),
        new THREE.MeshStandardMaterial({ color: 0xe11d48, transparent: true, opacity: 0.78, roughness: 0.2 })
    );
    vialLiq.position.y = 0.024;
    vialLiq.renderOrder = 2;
    sucroseVialGroup.add(vialLiq);

    const vialLabel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0228, 0.0228, 0.024, 16, 1, true, -0.75, 1.5),
        new THREE.MeshStandardMaterial({
            map: createBeakerLabelTexture('S', '20%', 'Sucrose Stock', '#be185d'),
            roughness: 0.5,
        })
    );
    vialLabel.position.y = 0.034;
    vialLabel.renderOrder = 5;
    sucroseVialGroup.add(vialLabel);

    // Animated Glass Dropping Pipette for filling Visking tubing in Step 3
    const viskingPipetteGroup = new THREE.Group();
    const viskingPipetteHomePos = new THREE.Vector3(0.36, BENCH_Y + 0.088, 0.23);
    viskingPipetteGroup.position.copy(viskingPipetteHomePos);
    scene.add(viskingPipetteGroup);

    const pipStem = new THREE.Mesh(new THREE.CylinderGeometry(0.0028, 0.0014, 0.085, 12), glassMat);
    pipStem.position.y = -0.02;
    viskingPipetteGroup.add(pipStem);

    const pipFluid = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0021, 0.0011, 0.056, 10),
        new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.25 })
    );
    pipFluid.position.y = -0.028;
    pipFluid.visible = false;
    viskingPipetteGroup.add(pipFluid);

    const pipBulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.0085, 14, 12),
        new THREE.MeshStandardMaterial({ color: 0xbe123c, roughness: 0.75 })
    );
    pipBulb.scale.set(0.85, 1.35, 0.85);
    pipBulb.position.y = 0.028;
    viskingPipetteGroup.add(pipBulb);

    // =========================================================================
    // 6. 3D DIGITAL BENCH TIMER (Back-Right: X = +0.48, Z = -0.22)
    // =========================================================================
    const timerGroup = new THREE.Group();
    timerGroup.position.set(0.48, BENCH_Y, -0.22);
    timerGroup.rotation.y = -0.34;
    scene.add(timerGroup);

    const timerBody = new THREE.Mesh(
        new THREE.BoxGeometry(0.19, 0.105, 0.065),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.2 })
    );
    timerBody.position.y = 0.0525;
    timerBody.castShadow = true;
    timerBody.receiveShadow = true;
    timerGroup.add(timerBody);

    const timerLcd = createDynamicCanvas(512, 230);
    drawTimerLCD(timerLcd.ctx, timerLcd.canvas, 0.0, 'STANDBY', false);
    const timerScreen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.168, 0.078),
        new THREE.MeshBasicMaterial({ map: timerLcd.texture })
    );
    timerScreen.position.set(0, 0.056, 0.0335);
    timerGroup.add(timerScreen);

    // =========================================================================
    // 7. OSMOSIS KINETICS & PLANT CELL EASEL BOARD (Back-Center: X = 0.02, Z = -0.35)
    // =========================================================================
    const easelGroup = new THREE.Group();
    easelGroup.position.set(0.02, BENCH_Y, -0.35);
    scene.add(easelGroup);

    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.75 });
    const easelLeftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.48, 0.018), woodMat);
    easelLeftLeg.position.set(-0.22, 0.23, 0.01);
    easelLeftLeg.rotation.x = -0.14;
    easelLeftLeg.castShadow = true;
    easelGroup.add(easelLeftLeg);

    const easelRightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.48, 0.018), woodMat);
    easelRightLeg.position.set(0.22, 0.23, 0.01);
    easelRightLeg.rotation.x = -0.14;
    easelRightLeg.castShadow = true;
    easelGroup.add(easelRightLeg);

    const easelBackProp = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.46, 0.018), woodMat);
    easelBackProp.position.set(0, 0.22, -0.11);
    easelBackProp.rotation.x = 0.36;
    easelGroup.add(easelBackProp);

    const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.425, 0.018), woodMat);
    boardFrame.position.set(0, 0.285, 0.01);
    boardFrame.rotation.x = -0.14;
    boardFrame.castShadow = true;
    boardFrame.receiveShadow = true;
    easelGroup.add(boardFrame);

    const boardLcd = createDynamicCanvas(1024, 660);
    const boardMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(0.608, 0.392),
        new THREE.MeshBasicMaterial({ map: boardLcd.texture })
    );
    boardMesh.position.set(0, 0.285, 0.0205);
    boardMesh.rotation.x = -0.14;
    easelGroup.add(boardMesh);

    // =========================================================================
    // 8. OSMOTIC WATER-MOLECULE FLUX PARTICLE POOL (Endosmosis vs. Exosmosis)
    // =========================================================================
    const fluxGroup = new THREE.Group();
    fluxGroup.visible = false;
    scene.add(fluxGroup);

    const fluxParticleGeo = new THREE.SphereGeometry(0.0024, 8, 8);
    const endoMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 });
    const exoMat = new THREE.MeshBasicMaterial({ color: 0xfb7185, transparent: true, opacity: 0.85 });

    const fluxParticles = [];
    const fluxDirs = [1, 1, -1, -1];
    const fluxCounts = [12, 7, 7, 12];
    beakerXs.forEach((bx, idx) => {
        const dir = fluxDirs[idx];
        const mat = dir > 0 ? endoMat : exoMat;
        for (let k = 0; k < fluxCounts[idx]; k++) {
            const m = new THREE.Mesh(fluxParticleGeo, mat);
            fluxGroup.add(m);
            fluxParticles.push({
                mesh: m,
                center: new THREE.Vector3(bx, BENCH_Y + 0.044, beakerZ),
                dir,
                angle: (k / fluxCounts[idx]) * Math.PI * 2,
                yOff: ((k % 3) - 1) * 0.015,
                phase: k / fluxCounts[idx] + idx * 0.17,
                minR: 0.009,
                maxR: 0.04,
            });
        }
    });

    // Endosmosis water particles entering the submerged Visking bag
    for (let k = 0; k < 14; k++) {
        const m = new THREE.Mesh(fluxParticleGeo, endoMat);
        fluxGroup.add(m);
        fluxParticles.push({
            mesh: m,
            center: new THREE.Vector3(viskingX, BENCH_Y + 0.065, viskingZ),
            dir: 1,
            angle: (k / 14) * Math.PI * 2,
            yOff: ((k % 4) - 1.5) * 0.016,
            phase: k / 14,
            minR: 0.022,
            maxR: 0.05,
        });
    }

    // =========================================================================
    // 9. 3D FLOATING APPARATUS LABELS (Read by LabShell "3D Labels" Toggle)
    // =========================================================================
    const labelAnchors = [
        {
            id: 'cuttingTile',
            title: 'Potato & Cork Borer Station',
            sub: '40.0 mm Cylinders · Ruler & Scalpel',
            pos: new THREE.Vector3(-0.54, 0.64, 0.18),
        },
        {
            id: 'balance',
            title: 'Analytical Balance (±0.01 g)',
            sub: 'Initial (m₁) & Final (m₂) Mass',
            pos: new THREE.Vector3(-0.52, 0.68, -0.14),
        },
        {
            id: 'blotter',
            title: 'Filter-Paper Blotting Pad',
            sub: 'Remove Excess Surface Moisture',
            pos: new THREE.Vector3(-0.31, 0.58, 0.20),
        },
        {
            id: 'beakerA',
            title: 'Beaker A (0.0 M H₂O)',
            sub: 'Hypotonic → Swells (+18.0%)',
            pos: new THREE.Vector3(-0.21, 0.69, 0.02),
        },
        {
            id: 'beakerB',
            title: 'Beaker B (0.2 M Sucrose)',
            sub: 'Slightly Hypotonic (+7.0%)',
            pos: new THREE.Vector3(-0.06, 0.69, 0.02),
        },
        {
            id: 'beakerC',
            title: 'Beaker C (0.4 M Sucrose)',
            sub: 'Slightly Hypertonic (−3.0%)',
            pos: new THREE.Vector3(0.09, 0.69, 0.02),
        },
        {
            id: 'beakerD',
            title: 'Beaker D (0.8 M Sucrose)',
            sub: 'Hypertonic → Flaccid (−22.0%)',
            pos: new THREE.Vector3(0.24, 0.69, 0.02),
        },
        {
            id: 'compareBench',
            title: 'Turgidity Comparison Bench',
            sub: 'Rigid Turgid vs. Limp Flaccid',
            pos: new THREE.Vector3(0.06, 0.60, 0.215),
        },
        {
            id: 'visking',
            title: 'Visking Tubing Osmometer',
            sub: '20% Sucrose in H₂O (+32.5 mm)',
            pos: new THREE.Vector3(0.48, 0.90, 0.12),
        },
        {
            id: 'timer',
            title: 'Digital Bench Timer',
            sub: '30-Minute Osmosis Incubation',
            pos: new THREE.Vector3(0.48, 0.68, -0.22),
        },
        {
            id: 'board',
            title: 'Osmosis Analysis Board',
            sub: '% Mass Curve & 0.34 M Isotonic',
            pos: new THREE.Vector3(0.02, 1.03, -0.35),
        },
    ];

    // =========================================================================
    // 10. CAMERA PRESETS & SMOOTH TRANSITION CONTROLLER
    // =========================================================================
    const CAMERA_PRESETS = {
        bench: {
            pos: new THREE.Vector3(0.02, 1.24, 1.84),
            target: new THREE.Vector3(0.02, 0.69, 0.0),
        },
        cutting: {
            pos: new THREE.Vector3(-0.54, 0.88, 0.62),
            target: new THREE.Vector3(-0.53, 0.54, 0.17),
        },
        balance: {
            pos: new THREE.Vector3(-0.34, 0.84, 0.42),
            target: new THREE.Vector3(-0.44, 0.56, -0.04),
        },
        beakers: {
            pos: new THREE.Vector3(0.02, 0.86, 0.64),
            target: new THREE.Vector3(0.02, 0.58, 0.04),
        },
        visking: {
            pos: new THREE.Vector3(0.42, 0.90, 0.66),
            target: new THREE.Vector3(0.49, 0.68, 0.12),
        },
        board: {
            pos: new THREE.Vector3(0.02, 0.90, 0.50),
            target: new THREE.Vector3(0.02, 0.77, -0.34),
        },
    };

    let camAnim = null;

    function setCameraPreset(presetId) {
        const preset = CAMERA_PRESETS[presetId] || CAMERA_PRESETS.bench;
        camAnim = {
            startPos: camera.position.clone(),
            endPos: preset.pos.clone(),
            startTarget: controls.target.clone(),
            endTarget: preset.target.clone(),
            startTime: performance.now(),
            duration: 680,
        };
    }

    const onControlsStart = () => {
        camAnim = null;
    };
    controls.addEventListener('start', onControlsStart);

    function updateCamera() {
        if (camAnim) {
            const elapsed = performance.now() - camAnim.startTime;
            const t = Math.min(1, elapsed / camAnim.duration);
            const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
            camera.position.lerpVectors(camAnim.startPos, camAnim.endPos, ease);
            controls.target.lerpVectors(camAnim.startTarget, camAnim.endTarget, ease);
            if (t >= 1) camAnim = null;
        }
        controls.update();
    }

    // =========================================================================
    // 11. STATE SYNCHRONISATION
    // =========================================================================
    let lastBalanceSig = '';
    let lastTimerSig = '';
    let lastBoardSig = '';

    const sceneRefs = {
        viskingFxControlled: false,
    };

    function syncWithState(snapshot) {
        if (!snapshot) return;

        // 1. Potato bore holes
        boreHolesGroup.visible = !!snapshot.cylindersCut;

        // 2. Balance LCD
        const balSig = `${snapshot.balanceGrams.toFixed(2)}|${snapshot.balanceLabel}`;
        if (balSig !== lastBalanceSig) {
            lastBalanceSig = balSig;
            drawBalanceLCD(balanceLcd.ctx, balanceLcd.canvas, snapshot.balanceGrams, snapshot.balanceLabel);
            balanceLcd.texture.needsUpdate = true;
        }

        // 3. Bench Timer LCD
        const timSig = `${snapshot.timerMinutes.toFixed(2)}|${snapshot.timerModeLabel}|${snapshot.timerRunning}`;
        if (timSig !== lastTimerSig) {
            lastTimerSig = timSig;
            drawTimerLCD(
                timerLcd.ctx,
                timerLcd.canvas,
                snapshot.timerMinutes,
                snapshot.timerModeLabel,
                snapshot.timerRunning
            );
            timerLcd.texture.needsUpdate = true;
        }

        // 4. Four Deformable Potato Cylinders
        if (Array.isArray(snapshot.cylinders)) {
            snapshot.cylinders.forEach((cylState, idx) => {
                const cylObj = potatoCylinders[idx];
                if (!cylObj) return;

                cylObj.mesh.visible = !!cylState.visible;
                cylObj.updateDeform(cylState);

                if (!cylObj.fxControlled) {
                    if (cylState.location === 'tile') {
                        cylObj.mesh.position.copy(cylObj.tileSlotPos);
                        cylObj.mesh.rotation.set(0, 0, Math.PI / 2);
                    } else if (cylState.location === 'balance') {
                        cylObj.mesh.position.copy(balancePanWorldPos);
                        cylObj.mesh.rotation.set(0, 0.25, Math.PI / 2);
                    } else if (cylState.location === 'beaker') {
                        cylObj.mesh.position.copy(cylObj.beakerRestPos);
                        cylObj.mesh.rotation.set(0.18, idx * 0.7, 0.65);
                    } else if (cylState.location === 'blotting') {
                        cylObj.mesh.position.copy(blotterSurfaceWorldPos);
                        cylObj.mesh.rotation.set(0, 0.1, Math.PI / 2);
                    } else if (cylState.location === 'compare') {
                        cylObj.mesh.position.copy(cylObj.comparePos);
                        cylObj.mesh.rotation.set(0, 0, Math.PI / 2);
                    }
                }
            });
        }

        // 5. Visking Tubing Bag Swell, Height & Capillary Liquid Column
        if (!sceneRefs.viskingFxControlled) {
            viskingAssemblyGroup.position.copy(
                snapshot.viskingImmersed ? viskingSubmergedPos : viskingRaisedPos
            );
        }

        const turgor = snapshot.viskingTurgor ?? 0.28;
        const bagRadScale = 0.68 + turgor * 0.44;
        const bagHeightScale = 0.94 + turgor * 0.10;
        viskingBagMesh.scale.set(bagRadScale, bagHeightScale, bagRadScale);
        viskingLiquidMesh.visible = !!snapshot.viskingFilled;
        viskingLiquidMesh.scale.set(bagRadScale * 0.92, bagHeightScale * 0.92, bagRadScale * 0.92);

        const levelMm = Math.max(0, Math.min(50, snapshot.viskingLevelMm || 0));
        if (snapshot.viskingFilled && levelMm > 0.1) {
            const topY = capScaleBaseY + (levelMm / 50.0) * capScaleHeight;
            const colHeight = Math.max(0.004, topY - capBaseY);
            capLiquidCol.visible = true;
            capLiquidCol.scale.set(1, colHeight, 1);
            capLiquidCol.position.y = capBaseY + colHeight / 2;

            capMeniscusCap.visible = true;
            capMeniscusCap.position.y = topY;
        } else {
            capLiquidCol.visible = false;
            capMeniscusCap.visible = false;
        }

        // 6. Osmosis Analysis Easel Board
        const loggedFlags = snapshot.cylinders.map((c) => (c.finalMassLogged ? '1' : '0')).join('');
        const boardSig = [
            snapshot.currentStep,
            snapshot.curvePlotted ? 1 : 0,
            snapshot.incubationComplete ? 1 : 0,
            (snapshot.osmosisProgress || 0).toFixed(2),
            (snapshot.viskingLevelMm || 0).toFixed(1),
            snapshot.viskingFilled ? 1 : 0,
            (snapshot.curveProgress || 0).toFixed(2),
            (snapshot.isotonicReveal || 0).toFixed(2),
            loggedFlags,
        ].join('|');

        if (boardSig !== lastBoardSig) {
            lastBoardSig = boardSig;
            drawOsmosisBoard(boardLcd.ctx, boardLcd.canvas, snapshot);
            boardLcd.texture.needsUpdate = true;
        }
    }

    const onResize = () => {
        const w = container.clientWidth || window.innerWidth - 390;
        const h = container.clientHeight || window.innerHeight - 60;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    function dispose() {
        window.removeEventListener('resize', onResize);
        controls.removeEventListener('start', onControlsStart);
        controls.dispose();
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
        labelAnchors,
        syncWithState,
        setCameraPreset,
        updateCamera,
        update: updateCamera,
        dispose,
        cleanup: dispose,

        // Apparatus references used by fx.js
        BENCH_Y,
        potatoWorldCenter,
        corkBorerGroup,
        corkBorerHomePos,
        corkBorerHomeRot,
        scalpelGroup,
        scalpelHomePos,
        scalpelHomeRot,
        forcepsGroup,
        forcepsHomePos,
        forcepsHomeRot,
        potatoCylinders,
        beakersMap,
        balancePanWorldPos,
        blotterSurfaceWorldPos,
        blotterWetSpot,
        viskingAssemblyGroup,
        viskingRaisedPos,
        viskingSubmergedPos,
        viskingPipetteGroup,
        viskingPipetteHomePos,
        pipFluid,
        pipBulb,
        fluxGroup,
        fluxParticles,
        sceneRefs,
    };
}

export default createLabScene;