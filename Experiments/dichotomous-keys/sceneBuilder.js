import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildLabRoomAndBench } from '../shared/labEnvironment.js';
import { SPECIMEN_CATALOG, DICHOTOMOUS_COUPLETS } from './state.js';

const BENCH_Y = 0.5;

// =========================================================================
// PROCEDURAL CANVAS TEXTURES (Venation, Ruler, Specimen Cards, Macro, Board)
// =========================================================================

function createSpecimenCardTexture(letter, sub = 'UNKNOWN') {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    // Cream archival herbarium card
    ctx.fillStyle = '#faf8f2';
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 240, 240);

    // Subtle botanical grid lines
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1.5;
    for (let i = 32; i < 256; i += 32) {
        ctx.beginPath();
        ctx.moveTo(i, 12);
        ctx.lineTo(i, 244);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(12, i);
        ctx.lineTo(244, i);
        ctx.stroke();
    }

    // Corner specimen badge
    ctx.fillStyle = '#0f5257';
    ctx.fillRect(16, 16, 56, 44);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(letter, 44, 39);

    // Bottom strip
    ctx.fillStyle = '#475569';
    ctx.font = 'bold 16px "IBM Plex Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(sub, 238, 232);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

function createLeafVenationTexture(type, baseHex, veinHex) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    // Rich organic leaf gradient
    const grad = ctx.createLinearGradient(0, 0, 256, 512);
    grad.addColorStop(0, baseHex);
    grad.addColorStop(0.5, baseHex);
    grad.addColorStop(1, '#1b4332');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 512);

    // Subtle chlorophyll mottling
    for (let i = 0; i < 160; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.04)';
        ctx.beginPath();
        ctx.arc(Math.random() * 256, Math.random() * 512, 4 + Math.random() * 14, 0, Math.PI * 2);
        ctx.fill();
    }

    if (type === 'parallel') {
        // Prominent pale central midrib + crisp parallel longitudinal veins
        ctx.strokeStyle = veinHex;
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(128, 0);
        ctx.lineTo(128, 512);
        ctx.stroke();

        ctx.lineWidth = 3;
        ctx.globalAlpha = 0.78;
        for (let x = 16; x <= 240; x += 14) {
            if (Math.abs(x - 128) < 10) continue;
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, 512);
            ctx.stroke();
        }
        ctx.globalAlpha = 1;
    } else {
        // Central midrib + branching reticulate (network) secondary & tertiary veins
        ctx.strokeStyle = veinHex;
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(128, 12);
        ctx.lineTo(128, 500);
        ctx.stroke();

        ctx.lineWidth = 3.2;
        ctx.globalAlpha = 0.75;
        for (let y = 52; y <= 460; y += 44) {
            // Left lateral vein curving upward
            ctx.beginPath();
            ctx.moveTo(128, y);
            ctx.quadraticCurveTo(68, y - 16, 14, y - 48);
            ctx.stroke();
            // Right lateral vein curving upward
            ctx.beginPath();
            ctx.moveTo(128, y + 14);
            ctx.quadraticCurveTo(188, y - 2, 242, y - 34);
            ctx.stroke();

            // Tertiary cross-reticulation
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(72, y - 14);
            ctx.lineTo(54, y - 40);
            ctx.moveTo(184, y);
            ctx.lineTo(202, y - 28);
            ctx.stroke();
            ctx.lineWidth = 3.2;
        }
        ctx.globalAlpha = 1;
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

function createRulerTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 160;
    const ctx = canvas.getContext('2d');

    // Translucent laboratory ruler tint
    ctx.fillStyle = 'rgba(241, 245, 249, 0.88)';
    ctx.fillRect(0, 0, 1024, 160);

    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 1020, 156);

    const marginX = 48;
    const spanX = 1024 - marginX * 2;
    const pxPerMm = spanX / 150;

    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.font = 'bold 26px "IBM Plex Mono", monospace';

    for (let mm = 0; mm <= 150; mm++) {
        const x = marginX + mm * pxPerMm;
        const isCm = mm % 10 === 0;
        const isHalf = mm % 5 === 0 && !isCm;
        const h = isCm ? 54 : isHalf ? 36 : 22;

        ctx.lineWidth = isCm ? 3 : 1.5;
        ctx.beginPath();
        ctx.moveTo(x, 6);
        ctx.lineTo(x, 6 + h);
        ctx.stroke();

        if (isCm) {
            ctx.fillText(String(mm / 10), x, 92);
        }
    }

    ctx.fillStyle = '#0f5257';
    ctx.font = 'bold 20px "IBM Plex Sans", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('METRIC 15 cm · KCSE BIOLOGY', 980, 138);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

function createStageGridTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 512, 512);

    // Fine centimetre botanical grid
    ctx.strokeStyle = 'rgba(15, 82, 87, 0.14)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i <= 512; i += 32) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, 512);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(512, i);
        ctx.stroke();
    }

    // Framing border & label
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, 492, 492);

    ctx.fillStyle = '#334155';
    ctx.font = 'bold 18px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('WHITE PORCELAIN EXAMINATION STAGE', 256, 38);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

// =========================================================================
// LIVE ×10 MACRO SPECIMEN VIEWER DISPLAY (CanvasTexture)
// =========================================================================
function createMacroViewerDisplay() {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 480;
    const ctx = canvas.getContext('2d');
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;

    function draw(snap) {
        // Deep optical microscope slate background
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, 640, 480);

        // Header bar
        ctx.fillStyle = '#0f5257';
        ctx.fillRect(0, 0, 640, 54);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 21px "IBM Plex Mono", monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText('×10 OPTICAL HAND-LENS MACRO VIEW', 20, 27);

        const activeId = snap?.activeSpecimen;
        const sp = activeId ? SPECIMEN_CATALOG[activeId] : null;

        // Circular optical field-of-view reticle
        const cx = 215;
        const cy = 250;
        const r = 158;

        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fillStyle = sp ? '#ecfdf5' : '#1e293b';
        ctx.fill();
        ctx.clip();

        if (!sp) {
            // Standby optical grid
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
            ctx.lineWidth = 1.5;
            for (let g = cx - r; g <= cx + r; g += 26) {
                ctx.beginPath();
                ctx.moveTo(g, cy - r);
                ctx.lineTo(g, cy + r);
                ctx.stroke();
            }
            for (let g = cy - r; g <= cy + r; g += 26) {
                ctx.beginPath();
                ctx.moveTo(cx - r, g);
                ctx.lineTo(cx + r, g);
                ctx.stroke();
            }
            ctx.fillStyle = '#94a3b8';
            ctx.font = 'bold 20px "IBM Plex Sans", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('NO SPECIMEN ON STAGE', cx, cy - 10);
            ctx.font = '15px "IBM Plex Mono", monospace';
            ctx.fillText('Transfer leaf A–F to magnify', cx, cy + 20);
        } else if (activeId === 'A') {
            // Maize: Parallel longitudinal venation close-up
            ctx.fillStyle = '#3f8f45';
            ctx.fillRect(cx - 88, cy - 165, 176, 330);
            // Central midrib
            ctx.fillStyle = '#dcfce7';
            ctx.fillRect(cx - 9, cy - 165, 18, 330);
            // Crisp parallel veins
            ctx.strokeStyle = '#bbf7d0';
            ctx.lineWidth = 3;
            for (let dx = -76; dx <= 76; dx += 15) {
                if (Math.abs(dx) < 12) continue;
                ctx.beginPath();
                ctx.moveTo(cx + dx, cy - 165);
                ctx.lineTo(cx + dx, cy + 165);
                ctx.stroke();
            }
            // Callout
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(cx + 35, cy - 35);
            ctx.lineTo(cx + 100, cy - 65);
            ctx.stroke();
            ctx.fillStyle = '#0f172a';
            ctx.font = 'bold 15px "IBM Plex Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillText('PARALLEL VEINS', cx, cy + 128);
        } else if (activeId === 'B') {
            // Hibiscus: Serrated teeth + branching network veins
            ctx.fillStyle = '#2d7a46';
            ctx.beginPath();
            ctx.moveTo(cx - 110, cy + 150);
            ctx.lineTo(cx - 110, cy - 150);
            // Distinct saw-like serrated right margin
            for (let i = 0; i < 7; i++) {
                const y0 = cy - 140 + i * 42;
                ctx.lineTo(cx + 58, y0);
                ctx.lineTo(cx + 96, y0 + 16);
                ctx.lineTo(cx + 54, y0 + 36);
            }
            ctx.closePath();
            ctx.fill();
            // Reticulate veins
            ctx.strokeStyle = '#a7f3d0';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(cx - 60, cy + 150);
            ctx.lineTo(cx - 60, cy - 150);
            ctx.stroke();
            ctx.lineWidth = 2.5;
            for (let y = cy - 105; y <= cy + 110; y += 44) {
                ctx.beginPath();
                ctx.moveTo(cx - 60, y);
                ctx.quadraticCurveTo(cx + 10, y - 12, cx + 65, y - 24);
                ctx.stroke();
            }
            ctx.fillStyle = '#dc2626';
            ctx.font = 'bold 15px "IBM Plex Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillText('SERRATED TEETH', cx + 32, cy + 132);
        } else if (activeId === 'C') {
            // Mango: Smooth entire margin + pinnate network veins
            ctx.fillStyle = '#1f6f4a';
            ctx.beginPath();
            ctx.moveTo(cx - 100, cy + 160);
            ctx.lineTo(cx - 100, cy - 160);
            ctx.quadraticCurveTo(cx + 95, cy - 80, cx + 78, cy + 160);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#86efac';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.moveTo(cx - 45, cy + 160);
            ctx.lineTo(cx - 45, cy - 160);
            ctx.stroke();
            ctx.lineWidth = 2.5;
            for (let y = cy - 110; y <= cy + 120; y += 38) {
                ctx.beginPath();
                ctx.moveTo(cx - 45, y);
                ctx.quadraticCurveTo(cx + 15, y - 16, cx + 68, y - 26);
                ctx.stroke();
            }
            // Smooth margin highlight arc
            ctx.strokeStyle = '#0d9488';
            ctx.lineWidth = 4;
            ctx.setLineDash([7, 5]);
            ctx.beginPath();
            ctx.moveTo(cx + 68, cy - 95);
            ctx.quadraticCurveTo(cx + 94, cy + 10, cx + 82, cy + 125);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = '#0f172a';
            ctx.font = 'bold 15px "IBM Plex Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillText('ENTIRE (SMOOTH)', cx + 10, cy + 132);
        } else if (activeId === 'D') {
            // Acacia: Bipinnate — primary rachis -> secondary rachillae -> tiny pinnules
            ctx.strokeStyle = '#365314';
            ctx.lineWidth = 7;
            ctx.beginPath();
            ctx.moveTo(cx, cy + 150);
            ctx.lineTo(cx, cy - 140);
            ctx.stroke();

            for (let row = -1; row <= 1; row++) {
                const py = cy + row * 72;
                [-1, 1].forEach((dir) => {
                    ctx.strokeStyle = '#4d7c0f';
                    ctx.lineWidth = 3.5;
                    ctx.beginPath();
                    ctx.moveTo(cx, py);
                    ctx.lineTo(cx + dir * 115, py - 24);
                    ctx.stroke();
                    // Tiny opposite pinnules
                    for (let p = 1; p <= 6; p++) {
                        const px = cx + dir * (18 * p);
                        const yOff = py - 4 * p;
                        ctx.fillStyle = '#4d9b47';
                        ctx.beginPath();
                        ctx.ellipse(px, yOff - 10, 5, 11, dir * 0.25, 0, Math.PI * 2);
                        ctx.fill();
                        ctx.beginPath();
                        ctx.ellipse(px, yOff + 10, 5, 11, -dir * 0.25, 0, Math.PI * 2);
                        ctx.fill();
                    }
                });
            }
            ctx.fillStyle = '#92400e';
            ctx.font = 'bold 15px "IBM Plex Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillText('2° RACHILLAE + PINNULES', cx, cy + 134);
        } else if (activeId === 'E') {
            // Bean: Trifoliate — 3 distinct broad leaflets on one petiole
            ctx.strokeStyle = '#3f6212';
            ctx.lineWidth = 6;
            ctx.beginPath();
            ctx.moveTo(cx, cy + 145);
            ctx.lineTo(cx, cy + 18);
            ctx.stroke();

            const drawLeaflet = (lx, ly, rot, rx, ry) => {
                ctx.save();
                ctx.translate(lx, ly);
                ctx.rotate(rot);
                ctx.fillStyle = '#2f8548';
                ctx.beginPath();
                ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = '#bbf7d0';
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                ctx.moveTo(0, ry - 6);
                ctx.lineTo(0, -ry + 6);
                ctx.stroke();
                ctx.restore();
            };
            drawLeaflet(cx, cy - 62, 0, 44, 62);
            drawLeaflet(cx - 66, cy + 28, -0.78, 38, 54);
            drawLeaflet(cx + 66, cy + 28, 0.78, 38, 54);

            ctx.fillStyle = '#9a3412';
            ctx.font = 'bold 15px "IBM Plex Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillText('3 LEAFLETS (TRIFOLIATE)', cx, cy + 134);
        } else if (activeId === 'F') {
            // Cassia: Pinnate — 4 opposite pairs along single unbranched rachis
            ctx.strokeStyle = '#365314';
            ctx.lineWidth = 6;
            ctx.beginPath();
            ctx.moveTo(cx, cy + 145);
            ctx.lineTo(cx, cy - 130);
            ctx.stroke();

            for (let i = 0; i < 4; i++) {
                const y = cy - 95 + i * 58;
                [-1, 1].forEach((dir) => {
                    ctx.save();
                    ctx.translate(cx + dir * 56, y);
                    ctx.rotate(dir * 0.2);
                    ctx.fillStyle = '#2b7a4b';
                    ctx.beginPath();
                    ctx.ellipse(0, 0, 42, 20, 0, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.strokeStyle = '#a7f3d0';
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.moveTo(-36, 0);
                    ctx.lineTo(36, 0);
                    ctx.stroke();
                    ctx.restore();
                });
            }
            ctx.fillStyle = '#9a3412';
            ctx.font = 'bold 15px "IBM Plex Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillText('PAIRED PINNATE LEAFLETS', cx, cy + 134);
        }
        ctx.restore();

        // Brass optical lens ring outline
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();

        // Crosshair ticks
        ctx.strokeStyle = 'rgba(15, 82, 87, 0.55)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - r, cy);
        ctx.lineTo(cx - r + 18, cy);
        ctx.moveTo(cx + r - 18, cy);
        ctx.lineTo(cx + r, cy);
        ctx.moveTo(cx, cy - r);
        ctx.lineTo(cx, cy - r + 18);
        ctx.moveTo(cx, cy + r - 18);
        ctx.lineTo(cx, cy + r);
        ctx.stroke();

        // Right-hand telemetry panel
        const rx = 400;
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(rx, 76, 222, 376);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 2;
        ctx.strokeRect(rx, 76, 222, 376);

        ctx.textAlign = 'left';
        ctx.fillStyle = '#38bdf8';
        ctx.font = 'bold 15px "IBM Plex Mono", monospace';
        ctx.fillText('MORPHOLOGY READOUT', rx + 14, 102);

        if (!sp) {
            ctx.fillStyle = '#94a3b8';
            ctx.font = '15px "IBM Plex Sans", sans-serif';
            ctx.fillText('Ready for Step 1:', rx + 14, 146);
            ctx.fillText('Survey leaves A–F', rx + 14, 172);
            ctx.fillText('to begin keying.', rx + 14, 198);
        } else {
            const fields = [
                ['SPECIMEN', `Leaf ${sp.id}`],
                ['LEAF TYPE', sp.leafType],
                ['VENATION', sp.venation],
                ['BLADE FORM', sp.marginOrForm.split(',')[0]],
                ['LENGTH', `${sp.lengthCm.toFixed(1)} cm`],
                ['KEY STEPS', sp.pathway],
                ['IDENTITY', sp.scientificName],
            ];

            fields.forEach(([lbl, val], idx) => {
                const y = 136 + idx * 44;
                ctx.fillStyle = '#94a3b8';
                ctx.font = 'bold 12px "IBM Plex Mono", monospace';
                ctx.fillText(lbl, rx + 14, y);
                ctx.fillStyle = lbl === 'IDENTITY' ? '#34d399' : '#f8fafc';
                ctx.font = lbl === 'IDENTITY' ? 'italic bold 16px "IBM Plex Sans", sans-serif' : 'bold 15px "IBM Plex Sans", sans-serif';
                ctx.fillText(val, rx + 14, y + 19);
            });
        }

        texture.needsUpdate = true;
    }

    draw(null);
    return { texture, draw };
}

// =========================================================================
// LIVE 3D DICHOTOMOUS KEY & BRANCHING TREE EASEL BOARD (CanvasTexture)
// =========================================================================
function createDichotomousBoardDisplay() {
    const canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 820;
    const ctx = canvas.getContext('2d');
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;

    function draw(snap) {
        // Crisp laboratory chart paper
        ctx.fillStyle = '#fcfbf7';
        ctx.fillRect(0, 0, 1280, 820);

        // Header band
        ctx.fillStyle = '#0f5257';
        ctx.fillRect(0, 0, 1280, 74);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 30px "IBM Plex Sans", sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText('KCSE BIOLOGY 231/3 — DICHOTOMOUS KEY & TAXONOMIC TREE', 28, 38);

        const idCount = snap ? Object.values(snap.identified || {}).filter(Boolean).length : 0;
        ctx.fillStyle = '#a7f3d0';
        ctx.font = 'bold 22px "IBM Plex Mono", monospace';
        ctx.textAlign = 'right';
        ctx.fillText(`IDENTIFIED: ${idCount} / 6`, 1250, 38);

        // Divider line between Left (5-Couplet Key) and Right (Branching Tree + Table)
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(645, 90);
        ctx.lineTo(645, 795);
        ctx.stroke();

        // -----------------------------------------------------------------
        // LEFT COLUMN: 5-COUPLET DICHOTOMOUS KEY
        // -----------------------------------------------------------------
        ctx.textAlign = 'left';
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 22px "IBM Plex Mono", monospace';
        ctx.fillText('1. FIVE-COUPLET DICHOTOMOUS KEY', 28, 112);

        const focused = new Set(snap?.focusedCouplets || []);

        DICHOTOMOUS_COUPLETS.forEach((c, idx) => {
            const y = 144 + idx * 128;
            const aCode = `${c.num}a`;
            const bCode = `${c.num}b`;
            const aHit = focused.has(aCode);
            const bHit = focused.has(bCode);

            // Card container
            ctx.fillStyle = '#f1f5f9';
            ctx.fillRect(26, y, 598, 112);
            ctx.strokeStyle = aHit || bHit ? '#0f766e' : '#cbd5e1';
            ctx.lineWidth = aHit || bHit ? 3 : 1.5;
            ctx.strokeRect(26, y, 598, 112);

            // Row A
            if (aHit) {
                ctx.fillStyle = 'rgba(16, 185, 129, 0.18)';
                ctx.fillRect(28, y + 2, 594, 52);
            }
            ctx.fillStyle = aHit ? '#065f46' : '#0f5257';
            ctx.font = 'bold 20px "IBM Plex Mono", monospace';
            ctx.fillText(aCode, 40, y + 28);
            ctx.fillStyle = '#0f172a';
            ctx.font = aHit ? 'bold 17px "IBM Plex Sans", sans-serif' : '16.5px "IBM Plex Sans", sans-serif';
            ctx.fillText(c.a, 82, y + 28);

            // Row B
            if (bHit) {
                ctx.fillStyle = 'rgba(245, 158, 11, 0.18)';
                ctx.fillRect(28, y + 56, 594, 54);
            }
            ctx.fillStyle = bHit ? '#92400e' : '#b45309';
            ctx.font = 'bold 20px "IBM Plex Mono", monospace';
            ctx.fillText(bCode, 40, y + 83);
            ctx.fillStyle = '#0f172a';
            ctx.font = bHit ? 'bold 17px "IBM Plex Sans", sans-serif' : '16.5px "IBM Plex Sans", sans-serif';
            ctx.fillText(c.b, 82, y + 83);
        });

        // -----------------------------------------------------------------
        // RIGHT COLUMN TOP: BRANCHING CLASSIFICATION TREE
        // -----------------------------------------------------------------
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 22px "IBM Plex Mono", monospace';
        ctx.fillText('2. BRANCHING CLASSIFICATION TREE', 672, 112);

        const treeBoxX = 670;
        const treeBoxY = 136;
        const treeBoxW = 584;
        const treeBoxH = 310;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(treeBoxX, treeBoxY, treeBoxW, treeBoxH);
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 2;
        ctx.strokeRect(treeBoxX, treeBoxY, treeBoxW, treeBoxH);

        const idMap = snap?.identified || {};
        const c1 = Boolean(snap?.couplet1Sorted);
        const treeProg = snap?.treeProgress || 0;

        const drawNode = (x, y, text, bg, fg = '#ffffff', w = 112, h = 30) => {
            ctx.fillStyle = bg;
            ctx.fillRect(x - w / 2, y - h / 2, w, h);
            ctx.fillStyle = fg;
            ctx.font = 'bold 13.5px "IBM Plex Mono", monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(text, x, y);
        };

        const drawEdge = (x1, y1, x2, y2, active, color = '#0f766e') => {
            ctx.strokeStyle = active ? color : '#cbd5e1';
            ctx.lineWidth = active ? 3.5 : 2;
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();
        };

        // Node coordinates
        const root = { x: 962, y: 164 };
        const simple = { x: 816, y: 222 };
        const compound = { x: 1108, y: 222 };

        const nA = { x: 726, y: 292 };
        const net = { x: 874, y: 292 };
        const nB = { x: 816, y: 386 };
        const nC = { x: 928, y: 386 };

        const nD = { x: 1034, y: 292 };
        const simpComp = { x: 1166, y: 292 };
        const nE = { x: 1110, y: 386 };
        const nF = { x: 1212, y: 386 };

        // Edges
        drawEdge(root.x, root.y + 15, simple.x, simple.y - 15, c1 || treeProg > 0.1, '#059669');
        drawEdge(root.x, root.y + 15, compound.x, compound.y - 15, c1 || treeProg > 0.1, '#d97706');

        drawEdge(simple.x, simple.y + 15, nA.x, nA.y - 15, idMap.A || treeProg > 0.3, '#059669');
        drawEdge(simple.x, simple.y + 15, net.x, net.y - 15, idMap.B || idMap.C || treeProg > 0.3, '#059669');
        drawEdge(net.x, net.y + 15, nB.x, nB.y - 15, idMap.B || treeProg > 0.55, '#059669');
        drawEdge(net.x, net.y + 15, nC.x, nC.y - 15, idMap.C || treeProg > 0.55, '#0d9488');

        drawEdge(compound.x, compound.y + 15, nD.x, nD.y - 15, idMap.D || treeProg > 0.45, '#d97706');
        drawEdge(compound.x, compound.y + 15, simpComp.x, simpComp.y - 15, idMap.E || idMap.F || treeProg > 0.5, '#d97706');
        drawEdge(simpComp.x, simpComp.y + 15, nE.x, nE.y - 15, idMap.E || treeProg > 0.8, '#ea580c');
        drawEdge(simpComp.x, simpComp.y + 15, nF.x, nF.y - 15, idMap.F || treeProg > 0.85, '#c2410c');

        // Nodes
        drawNode(root.x, root.y, '6 LEAF SPECIMENS (A–F)', '#0f5257', '#ffffff', 226, 30);
        drawNode(simple.x, simple.y, '1a: SIMPLE', c1 ? '#059669' : '#94a3b8', '#ffffff', 124, 28);
        drawNode(compound.x, compound.y, '1b: COMPOUND', c1 ? '#d97706' : '#94a3b8', '#ffffff', 136, 28);

        drawNode(nA.x, nA.y, idMap.A ? 'A: Zea mays' : '2a: Parallel', idMap.A ? '#059669' : '#e2e8f0', idMap.A ? '#fff' : '#334155', 102, 28);
        drawNode(net.x, net.y, '2b: Network', idMap.B || idMap.C ? '#0f766e' : '#e2e8f0', idMap.B || idMap.C ? '#fff' : '#334155', 108, 28);
        drawNode(nB.x, nB.y, idMap.B ? 'B: Hibiscus' : '3a: Serrated', idMap.B ? '#059669' : '#e2e8f0', idMap.B ? '#fff' : '#334155', 102, 28);
        drawNode(nC.x, nC.y, idMap.C ? 'C: Mango' : '3b: Entire', idMap.C ? '#0d9488' : '#e2e8f0', idMap.C ? '#fff' : '#334155', 96, 28);

        drawNode(nD.x, nD.y, idMap.D ? 'D: Acacia' : '4a: Bipinnate', idMap.D ? '#d97706' : '#e2e8f0', idMap.D ? '#fff' : '#334155', 108, 28);
        drawNode(simpComp.x, simpComp.y, '4b: Simple Cmp', idMap.E || idMap.F ? '#b45309' : '#e2e8f0', idMap.E || idMap.F ? '#fff' : '#334155', 124, 28);
        drawNode(nE.x, nE.y, idMap.E ? 'E: Bean' : '5a: 3-Foliate', idMap.E ? '#ea580c' : '#e2e8f0', idMap.E ? '#fff' : '#334155', 98, 28);
        drawNode(nF.x, nF.y, idMap.F ? 'F: Cassia' : '5b: Pinnate', idMap.F ? '#c2410c' : '#e2e8f0', idMap.F ? '#fff' : '#334155', 94, 28);

        // -----------------------------------------------------------------
        // RIGHT COLUMN BOTTOM: KCSE PAPER 3 IDENTIFICATION TABLE
        // -----------------------------------------------------------------
        ctx.textAlign = 'left';
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 20px "IBM Plex Mono", monospace';
        ctx.fillText('3. SPECIMEN IDENTIFICATION TABLE', 672, 480);

        // Table header
        const tY = 500;
        ctx.fillStyle = '#0f5257';
        ctx.fillRect(670, tY, 584, 38);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 16px "IBM Plex Mono", monospace';
        ctx.fillText('SPECIMEN', 684, tY + 20);
        ctx.fillText('STEPS FOLLOWED', 808, tY + 20);
        ctx.fillText('IDENTITY (SPECIES)', 984, tY + 20);

        ['A', 'B', 'C', 'D', 'E', 'F'].forEach((k, idx) => {
            const ry = tY + 38 + idx * 42;
            const sp = SPECIMEN_CATALOG[k];
            const done = Boolean(idMap[k]);
            const isActive = snap?.activeSpecimen === k;

            ctx.fillStyle = isActive
                ? 'rgba(14, 165, 233, 0.16)'
                : idx % 2 === 0
                    ? '#ffffff'
                    : '#f8fafc';
            ctx.fillRect(670, ry, 584, 42);
            ctx.strokeStyle = '#e2e8f0';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(670, ry, 584, 42);

            ctx.fillStyle = '#0f172a';
            ctx.font = 'bold 17px "IBM Plex Mono", monospace';
            ctx.fillText(`Leaf ${k}`, 684, ry + 22);

            ctx.fillStyle = done ? '#0f766e' : '#94a3b8';
            ctx.font = 'bold 16px "IBM Plex Mono", monospace';
            ctx.fillText(done ? sp.pathway : 'Pending...', 808, ry + 22);

            ctx.fillStyle = done ? '#065f46' : '#94a3b8';
            ctx.font = done ? 'italic bold 16.5px "IBM Plex Sans", sans-serif' : '15.5px "IBM Plex Sans", sans-serif';
            ctx.fillText(done ? `${sp.scientificName} (${sp.commonName.split(' ')[0]})` : '—', 984, ry + 22);
        });

        texture.needsUpdate = true;
    }

    draw(null);
    return { texture, draw };
}

// =========================================================================
// PROCEDURAL 3D BOTANICAL LEAF SPECIMEN BUILDERS (A–F)
// =========================================================================

function buildLeafA_Maize(parallelTex) {
    // Narrow linear monocot blade with slight graceful arch + sheathing stem base
    const group = new THREE.Group();
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.068);
    shape.bezierCurveTo(0.011, -0.04, 0.013, 0.02, 0.008, 0.055);
    shape.lineTo(0, 0.074);
    shape.lineTo(-0.008, 0.055);
    shape.bezierCurveTo(-0.013, 0.02, -0.011, -0.04, 0, -0.068);

    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.0018, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);

    // Normalize UVs onto [0..1] for parallel venation texture
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        uv.setXY(i, (x + 0.014) / 0.028, (z + 0.075) / 0.15);
    }
    uv.needsUpdate = true;

    const mat = new THREE.MeshStandardMaterial({
        map: parallelTex,
        roughness: 0.42,
        metalness: 0.02,
        side: THREE.DoubleSide,
    });
    const blade = new THREE.Mesh(geo, mat);
    blade.castShadow = true;
    blade.receiveShadow = true;
    group.add(blade);

    // Prominent pale central midrib ridge
    const midrib = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0011, 0.0016, 0.132, 8),
        new THREE.MeshStandardMaterial({ color: 0xd9f99d, roughness: 0.5 })
    );
    midrib.rotation.x = Math.PI / 2;
    midrib.position.set(0, 0.0022, 0.002);
    group.add(midrib);

    return group;
}

function buildLeafB_Hibiscus(reticTex) {
    // Broad ovate leaf with true serrated saw-tooth margin + petiole
    const group = new THREE.Group();
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.044);

    // Right serrated edge (7 visible teeth)
    const rightPts = [
        [0.024, -0.040],
        [0.036, -0.030],
        [0.032, -0.022],
        [0.044, -0.010],
        [0.036, -0.001],
        [0.045, 0.012],
        [0.034, 0.020],
        [0.038, 0.032],
        [0.025, 0.038],
        [0.026, 0.048],
        [0.012, 0.052],
        [0.0, 0.062],
    ];
    rightPts.forEach(([x, y]) => shape.lineTo(x, y));

    // Mirror left serrated edge back to base
    for (let i = rightPts.length - 2; i >= 0; i--) {
        shape.lineTo(-rightPts[i][0], rightPts[i][1]);
    }
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.002, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
        uv.setXY(i, (pos.getX(i) + 0.046) / 0.092, (pos.getZ(i) + 0.064) / 0.115);
    }
    uv.needsUpdate = true;

    const blade = new THREE.Mesh(
        geo,
        new THREE.MeshStandardMaterial({
            map: reticTex,
            roughness: 0.45,
            metalness: 0.03,
            side: THREE.DoubleSide,
        })
    );
    blade.castShadow = true;
    blade.receiveShadow = true;
    group.add(blade);

    // Petiole stem
    const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0016, 0.002, 0.024, 8),
        new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.65 })
    );
    stem.rotation.x = Math.PI / 2;
    stem.position.set(0, 0.0015, 0.054);
    group.add(stem);

    return group;
}

function buildLeafC_Mango(reticTex) {
    // Sleek glossy lanceolate leaf with completely smooth (entire) margins
    const group = new THREE.Group();
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.062);
    shape.bezierCurveTo(0.024, -0.036, 0.026, 0.022, 0, 0.066);
    shape.bezierCurveTo(-0.026, 0.022, -0.024, -0.036, 0, -0.062);

    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.0022, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
        uv.setXY(i, (pos.getX(i) + 0.028) / 0.056, (pos.getZ(i) + 0.068) / 0.132);
    }
    uv.needsUpdate = true;

    const blade = new THREE.Mesh(
        geo,
        new THREE.MeshStandardMaterial({
            map: reticTex,
            roughness: 0.24, // leathery glossy mango cuticle
            metalness: 0.06,
            side: THREE.DoubleSide,
        })
    );
    blade.castShadow = true;
    blade.receiveShadow = true;
    group.add(blade);

    // Thick woody petiole + prominent yellow-green midrib
    const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0018, 0.0022, 0.026, 8),
        new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.55 })
    );
    stem.rotation.x = Math.PI / 2;
    stem.position.set(0, 0.0018, 0.068);
    group.add(stem);

    const midrib = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0009, 0.0015, 0.118, 8),
        new THREE.MeshStandardMaterial({ color: 0xbef264, roughness: 0.4 })
    );
    midrib.rotation.x = Math.PI / 2;
    midrib.position.set(0, 0.0026, 0.002);
    group.add(midrib);

    return group;
}

function buildLeafD_Acacia() {
    // Bipinnate compound leaf: central rachis -> 4 pairs of secondary rachillae -> tiny pinnules
    const group = new THREE.Group();
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.65 });
    const pinnuleMat = new THREE.MeshStandardMaterial({
        color: 0x3b8c40,
        roughness: 0.48,
        side: THREE.DoubleSide,
    });

    // Main rachis
    const rachis = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0018, 0.125, 8), stemMat);
    rachis.rotation.x = Math.PI / 2;
    rachis.position.set(0, 0.0022, 0.004);
    group.add(rachis);

    const pinnuleGeo = new THREE.CylinderGeometry(0.0022, 0.0022, 0.0012, 8);
    pinnuleGeo.scale(0.65, 1.0, 1.9);

    const rowZs = [-0.044, -0.018, 0.008, 0.034];
    const branchLens = [0.030, 0.044, 0.044, 0.034];

    rowZs.forEach((rz, idx) => {
        const bLen = branchLens[idx];
        [-1, 1].forEach((dir) => {
            const pinnaGroup = new THREE.Group();
            pinnaGroup.position.set(0, 0.0022, rz);
            pinnaGroup.rotation.y = dir * 0.22;

            const subRachis = new THREE.Mesh(
                new THREE.CylinderGeometry(0.0007, 0.0009, bLen, 6),
                stemMat
            );
            subRachis.rotation.z = Math.PI / 2;
            subRachis.position.set(dir * (bLen / 2), 0, 0);
            pinnaGroup.add(subRachis);

            const count = Math.floor(bLen / 0.0062);
            for (let p = 1; p <= count; p++) {
                const px = dir * (p * 0.0056);
                [-1, 1].forEach((side) => {
                    const leaf = new THREE.Mesh(pinnuleGeo, pinnuleMat);
                    leaf.position.set(px, 0.0004, side * 0.0042);
                    leaf.castShadow = true;
                    pinnaGroup.add(leaf);
                });
            }
            group.add(pinnaGroup);
        });
    });

    return group;
}

function buildLeafE_Bean(reticTex) {
    // Trifoliate compound leaf: 1 terminal + 2 lateral broad ovate leaflets on a petiole
    const group = new THREE.Group();
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.62 });

    // Main petiole
    const petiole = new THREE.Mesh(new THREE.CylinderGeometry(0.0015, 0.002, 0.045, 8), stemMat);
    petiole.rotation.x = Math.PI / 2;
    petiole.position.set(0, 0.002, 0.042);
    group.add(petiole);

    const makeLeafletMesh = (sx, sz) => {
        const shape = new THREE.Shape();
        shape.moveTo(0, -0.024 * sz);
        shape.bezierCurveTo(0.022 * sx, -0.018 * sz, 0.022 * sx, 0.012 * sz, 0, 0.030 * sz);
        shape.bezierCurveTo(-0.022 * sx, 0.012 * sz, -0.022 * sx, -0.018 * sz, 0, -0.024 * sz);
        const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.0018, bevelEnabled: false });
        geo.rotateX(-Math.PI / 2);

        const pos = geo.attributes.position;
        const uv = geo.attributes.uv;
        for (let i = 0; i < pos.count; i++) {
            uv.setXY(
                i,
                (pos.getX(i) + 0.024 * sx) / (0.048 * sx),
                (pos.getZ(i) + 0.032 * sz) / (0.06 * sz)
            );
        }
        uv.needsUpdate = true;

        const mesh = new THREE.Mesh(
            geo,
            new THREE.MeshStandardMaterial({
                map: reticTex,
                roughness: 0.44,
                side: THREE.DoubleSide,
            })
        );
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        return mesh;
    };

    // Terminal leaflet (top)
    const term = makeLeafletMesh(1.05, 1.05);
    term.position.set(0, 0.0012, -0.032);
    group.add(term);

    // Left lateral leaflet
    const left = makeLeafletMesh(0.92, 0.92);
    left.position.set(-0.032, 0.0012, 0.014);
    left.rotation.y = 0.85;
    group.add(left);

    // Right lateral leaflet
    const right = makeLeafletMesh(0.92, 0.92);
    right.position.set(0.032, 0.0012, 0.014);
    right.rotation.y = -0.85;
    group.add(right);

    // Short petiolules connecting leaflets to apex of petiole
    const tStalk = new THREE.Mesh(new THREE.CylinderGeometry(0.001, 0.0012, 0.022, 6), stemMat);
    tStalk.rotation.x = Math.PI / 2;
    tStalk.position.set(0, 0.002, 0.008);
    group.add(tStalk);

    return group;
}

function buildLeafF_Cassia(reticTex) {
    // Paripinnate compound leaf: single unbranched rachis with 4 opposite pairs (8 leaflets)
    const group = new THREE.Group();
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.6 });

    const rachis = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0018, 0.132, 8), stemMat);
    rachis.rotation.x = Math.PI / 2;
    rachis.position.set(0, 0.0022, 0.006);
    group.add(rachis);

    const shape = new THREE.Shape();
    shape.moveTo(0, -0.011);
    shape.bezierCurveTo(0.014, -0.012, 0.028, -0.006, 0.034, 0);
    shape.bezierCurveTo(0.028, 0.006, 0.014, 0.012, 0, 0.011);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.0016, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
        uv.setXY(i, (pos.getZ(i) + 0.012) / 0.024, pos.getX(i) / 0.035);
    }
    uv.needsUpdate = true;

    const leafletMat = new THREE.MeshStandardMaterial({
        map: reticTex,
        roughness: 0.36,
        side: THREE.DoubleSide,
    });

    const pairZs = [-0.048, -0.022, 0.004, 0.030];
    const scales = [0.92, 1.05, 1.05, 0.9];

    pairZs.forEach((pz, i) => {
        const s = scales[i];
        // Right leaflet
        const rMesh = new THREE.Mesh(geo, leafletMat);
        rMesh.scale.set(s, 1, s);
        rMesh.position.set(0.002, 0.0018, pz);
        rMesh.rotation.y = 0.2;
        rMesh.castShadow = true;
        group.add(rMesh);

        // Left leaflet
        const lMesh = new THREE.Mesh(geo, leafletMat);
        lMesh.scale.set(-s, 1, s);
        lMesh.position.set(-0.002, 0.0018, pz);
        lMesh.rotation.y = -0.2;
        lMesh.castShadow = true;
        group.add(lMesh);
    });

    return group;
}

// =========================================================================
// MAIN 3D SCENE BUILDER
// =========================================================================

export function createLabScene(container) {
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xeef2f6);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.05, 30);
    camera.position.set(0.02, 1.34, 1.88);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minDistance = 0.35;
    controls.maxDistance = 3.2;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.target.set(0.02, 0.72, -0.02);
    controls.update();

    // Shared 4-walled Kenyan school laboratory room & bench (Y = 0.50)
    buildLabRoomAndBench(scene);

    // Natural Bright Classroom Biology Lab 3-Point Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xd6d3cd, 1.15);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffef8, 1.25);
    keyLight.position.set(2.0, 4.0, 2.8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xe0f2fe, 0.55);
    fillLight.position.set(-2.8, 2.1, 1.2);
    scene.add(fillLight);

    // =========================================================================
    // 1. MAHOGANY BOTANICAL SPECIMEN TRAY (6 Herbarium Mounting Slots A–F)
    // =========================================================================
    const trayX = -0.36;
    const trayZ = 0.12;
    const trayGroup = new THREE.Group();
    trayGroup.position.set(trayX, BENCH_Y, trayZ);
    scene.add(trayGroup);

    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.55, metalness: 0.04 });
    const woodDarkMat = new THREE.MeshStandardMaterial({ color: 0x4a2c18, roughness: 0.62 });

    const trayBase = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.016, 0.38), woodMat);
    trayBase.position.y = 0.008;
    trayBase.castShadow = true;
    trayBase.receiveShadow = true;
    trayGroup.add(trayBase);

    // Raised perimeter rim walls
    const rimF = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.026, 0.014), woodDarkMat);
    rimF.position.set(0, 0.016, 0.183);
    const rimB = rimF.clone();
    rimB.position.z = -0.183;
    const rimL = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.026, 0.38), woodDarkMat);
    rimL.position.set(-0.273, 0.016, 0);
    const rimR = rimL.clone();
    rimR.position.x = 0.273;
    trayGroup.add(rimF, rimB, rimL, rimR);

    // 6 Specimen Slots (Top row: A, B, C — Simple; Bottom row: D, E, F — Compound)
    const slotDefs = [
        { id: 'A', lx: -0.17, lz: -0.085, groupTag: '1a SIMPLE' },
        { id: 'B', lx: 0.0, lz: -0.085, groupTag: '1a SIMPLE' },
        { id: 'C', lx: 0.17, lz: -0.085, groupTag: '1a SIMPLE' },
        { id: 'D', lx: -0.17, lz: 0.085, groupTag: '1b COMPOUND' },
        { id: 'E', lx: 0.0, lz: 0.085, groupTag: '1b COMPOUND' },
        { id: 'F', lx: 0.17, lz: 0.085, groupTag: '1b COMPOUND' },
    ];

    const slotRings = {};
    const specimens = {};

    const parallelTex = createLeafVenationTexture('parallel', '#3a8c42', '#dcfce7');
    const reticBrightTex = createLeafVenationTexture('reticulate', '#2e7d47', '#bbf7d0');
    const reticDeepTex = createLeafVenationTexture('reticulate', '#1e6b46', '#a7f3d0');
    const reticWarmTex = createLeafVenationTexture('reticulate', '#368a48', '#d9f99d');

    slotDefs.forEach((slot) => {
        const cardTex = createSpecimenCardTexture(slot.id, 'LEAF SPECIMEN');
        const card = new THREE.Mesh(
            new THREE.PlaneGeometry(0.155, 0.155),
            new THREE.MeshStandardMaterial({ map: cardTex, roughness: 0.75 })
        );
        card.rotation.x = -Math.PI / 2;
        card.position.set(slot.lx, 0.0168, slot.lz);
        card.receiveShadow = true;
        trayGroup.add(card);

        // Subtle glowing classification indicator frame around each card
        const ringMat = new THREE.MeshBasicMaterial({
            color: slot.id <= 'C' ? 0x10b981 : 0xf59e0b,
            transparent: true,
            opacity: 0.0,
            side: THREE.DoubleSide,
        });
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.068, 0.075, 4), ringMat);
        ring.rotation.x = -Math.PI / 2;
        ring.rotation.z = Math.PI / 4;
        ring.position.set(slot.lx, 0.0176, slot.lz);
        trayGroup.add(ring);
        slotRings[slot.id] = ring;

        // Build unique 3D specimen mesh and place cleanly on its herbarium card
        let leafGroup;
        if (slot.id === 'A') leafGroup = buildLeafA_Maize(parallelTex);
        else if (slot.id === 'B') leafGroup = buildLeafB_Hibiscus(reticBrightTex);
        else if (slot.id === 'C') leafGroup = buildLeafC_Mango(reticDeepTex);
        else if (slot.id === 'D') leafGroup = buildLeafD_Acacia();
        else if (slot.id === 'E') leafGroup = buildLeafE_Bean(reticWarmTex);
        else leafGroup = buildLeafF_Cassia(reticBrightTex);

        const homePos = new THREE.Vector3(trayX + slot.lx, BENCH_Y + 0.0185, trayZ + slot.lz);
        leafGroup.position.copy(homePos);
        scene.add(leafGroup);

        specimens[slot.id] = {
            id: slot.id,
            group: leafGroup,
            homePos,
            onStage: false,
        };
    });

    // =========================================================================
    // 2. WHITE PORCELAIN EXAMINATION STAGE & 15 cm METRIC RULER
    // =========================================================================
    const stageX = 0.16;
    const stageZ = 0.13;
    const stageCenter = new THREE.Vector3(stageX, BENCH_Y + 0.0165, stageZ - 0.01);

    const stageGroup = new THREE.Group();
    stageGroup.position.set(stageX, BENCH_Y, stageZ);
    scene.add(stageGroup);

    const stageBase = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.015, 0.30),
        new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.25, metalness: 0.04 })
    );
    stageBase.position.y = 0.0075;
    stageBase.castShadow = true;
    stageBase.receiveShadow = true;
    stageGroup.add(stageBase);

    const stageTop = new THREE.Mesh(
        new THREE.PlaneGeometry(0.34, 0.28),
        new THREE.MeshStandardMaterial({ map: createStageGridTexture(), roughness: 0.3 })
    );
    stageTop.rotation.x = -Math.PI / 2;
    stageTop.position.y = 0.0154;
    stageTop.receiveShadow = true;
    stageGroup.add(stageTop);

    // Glowing optical inspection ring projected onto stage while Hand Lens scans
    const stageScanRing = new THREE.Mesh(
        new THREE.RingGeometry(0.054, 0.062, 48),
        new THREE.MeshBasicMaterial({
            color: 0x0ea5e9,
            transparent: true,
            opacity: 0.0,
            side: THREE.DoubleSide,
        })
    );
    stageScanRing.rotation.x = -Math.PI / 2;
    stageScanRing.position.set(0, 0.0162, -0.01);
    stageGroup.add(stageScanRing);

    // 15 cm Transparent Acrylic Millimetre Ruler along front edge of examination stage
    const rulerMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.0032, 0.038),
        new THREE.MeshStandardMaterial({
            map: createRulerTexture(),
            transparent: true,
            opacity: 0.92,
            roughness: 0.15,
        })
    );
    rulerMesh.position.set(0, 0.0172, 0.105);
    rulerMesh.castShadow = true;
    stageGroup.add(rulerMesh);

    // =========================================================================
    // 3. BRASS-RIMMED ×10 HAND LENS (MAGNIFYING GLASS) ON CRADLE
    // =========================================================================
    const lensHomePos = new THREE.Vector3(0.45, BENCH_Y + 0.022, 0.19);
    const lensGroup = new THREE.Group();
    lensGroup.position.copy(lensHomePos);
    scene.add(lensGroup);

    const brassMat = new THREE.MeshStandardMaterial({
        color: 0xd4a017,
        roughness: 0.28,
        metalness: 0.82,
    });
    const handleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45 });

    // Outer brass bezel ring
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.005, 16, 48), brassMat);
    bezel.rotation.x = Math.PI / 2;
    bezel.castShadow = true;
    lensGroup.add(bezel);

    // Crystal-clear non-darkening convex optical glass lens
    const lensGlass = new THREE.Mesh(
        new THREE.CylinderGeometry(0.046, 0.046, 0.0045, 36),
        new THREE.MeshPhysicalMaterial({
            color: 0xe0f2fe,
            transparent: true,
            opacity: 0.28,
            roughness: 0.05,
            metalness: 0.06,
            reflectivity: 0.95,
            depthWrite: false,
        })
    );
    lensGroup.add(lensGlass);

    // Brass ferrule + ergonomic ebony handle
    const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.007, 0.022, 12), brassMat);
    ferrule.rotation.z = Math.PI / 2;
    ferrule.position.set(0.058, 0, 0);
    lensGroup.add(ferrule);

    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0095, 0.105, 14), handleMat);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(0.118, 0, 0);
    handle.castShadow = true;
    lensGroup.add(handle);

    // Soft warm optical inspection glow light beneath lens
    const lensSpotLight = new THREE.PointLight(0xfef9c3, 0.0, 0.45);
    lensSpotLight.position.set(0, -0.02, 0);
    lensGroup.add(lensSpotLight);

    // Wooden lens rest block on bench
    const lensRest = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.016, 0.034), woodMat);
    lensRest.position.set(0.54, BENCH_Y + 0.008, 0.19);
    lensRest.castShadow = true;
    scene.add(lensRest);

    // =========================================================================
    // 4. STAINLESS STEEL DISSECTING FORCEPS (Transfers Specimens A–F)
    // =========================================================================
    const forcepsHomePos = new THREE.Vector3(-0.04, BENCH_Y + 0.012, 0.27);
    const forcepsGroup = new THREE.Group();
    forcepsGroup.position.copy(forcepsHomePos);
    scene.add(forcepsGroup);

    const steelMat = new THREE.MeshStandardMaterial({
        color: 0xdbe2ea,
        roughness: 0.22,
        metalness: 0.88,
    });

    // Two converging steel prongs meeting at a flat spring hinge
    const prongGeo = new THREE.BoxGeometry(0.0038, 0.0028, 0.155);
    const prongL = new THREE.Mesh(prongGeo, steelMat);
    prongL.position.set(-0.006, 0, 0);
    prongL.rotation.y = 0.055;
    prongL.castShadow = true;

    const prongR = new THREE.Mesh(prongGeo, steelMat);
    prongR.position.set(0.006, 0, 0);
    prongR.rotation.y = -0.055;
    prongR.castShadow = true;

    const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.0035, 12), steelMat);
    hinge.position.set(0, 0, 0.076);
    forcepsGroup.add(prongL, prongR, hinge);

    // =========================================================================
    // 5. TABLETOP ×10 MACRO VIEWER DISPLAY (Back-Left)
    // =========================================================================
    const macroViewer = createMacroViewerDisplay();
    const macroGroup = new THREE.Group();
    macroGroup.position.set(-0.38, BENCH_Y, -0.25);
    macroGroup.rotation.y = 0.22;
    scene.add(macroGroup);

    const standMetalMat = new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.35,
        metalness: 0.7,
    });

    const macroBase = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.016, 0.14), standMetalMat);
    macroBase.position.y = 0.008;
    macroBase.castShadow = true;
    macroGroup.add(macroBase);

    const macroNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.14, 14), standMetalMat);
    macroNeck.position.set(0, 0.08, -0.02);
    macroGroup.add(macroNeck);

    const macroFrame = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.018), standMetalMat);
    macroFrame.position.set(0, 0.23, 0.0);
    macroFrame.rotation.x = -0.16;
    macroFrame.castShadow = true;
    macroGroup.add(macroFrame);

    const macroScreen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.39, 0.292),
        new THREE.MeshBasicMaterial({ map: macroViewer.texture })
    );
    macroScreen.position.set(0, 0.23, 0.0105);
    macroScreen.rotation.x = -0.16;
    macroGroup.add(macroScreen);

    // =========================================================================
    // 6. KCSE DICHOTOMOUS KEY & TAXONOMIC TREE EASEL BOARD (Back-Right)
    // =========================================================================
    const keyBoard = createDichotomousBoardDisplay();
    const boardGroup = new THREE.Group();
    boardGroup.position.set(0.24, BENCH_Y, -0.27);
    boardGroup.rotation.y = -0.16;
    scene.add(boardGroup);

    // Hardwood easel legs
    const legGeo = new THREE.BoxGeometry(0.022, 0.44, 0.022);
    const legL = new THREE.Mesh(legGeo, woodDarkMat);
    legL.position.set(-0.26, 0.21, -0.03);
    legL.rotation.x = 0.14;
    const legR = legL.clone();
    legR.position.x = 0.26;
    const legBack = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.42, 0.022), woodDarkMat);
    legBack.position.set(0, 0.20, -0.11);
    legBack.rotation.x = -0.32;
    boardGroup.add(legL, legR, legBack);

    // Board backing + crisp chart canvas
    const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.47, 0.018), woodMat);
    boardFrame.position.set(0, 0.30, 0.0);
    boardFrame.rotation.x = -0.15;
    boardFrame.castShadow = true;
    boardGroup.add(boardFrame);

    const boardFace = new THREE.Mesh(
        new THREE.PlaneGeometry(0.68, 0.435),
        new THREE.MeshBasicMaterial({ map: keyBoard.texture })
    );
    boardFace.position.set(0, 0.30, 0.0105);
    boardFace.rotation.x = -0.15;
    boardGroup.add(boardFace);

    // =========================================================================
    // 7. 3D FLOATING APPARATUS LABELS (Wired to LabShell "3D Labels" Toggle)
    // =========================================================================
    const labelAnchors = [
        {
            id: 'tray',
            title: 'Botanical Specimen Tray',
            sub: 'Specimens A–C (Simple) · D–F (Compound)',
            pos: new THREE.Vector3(trayX, BENCH_Y + 0.09, trayZ),
        },
        {
            id: 'simpleRow',
            title: 'Leaves A, B, C',
            sub: 'Maize · Hibiscus · Mango',
            pos: new THREE.Vector3(trayX, BENCH_Y + 0.06, trayZ - 0.11),
        },
        {
            id: 'compoundRow',
            title: 'Leaves D, E, F',
            sub: 'Acacia · Bean · Cassia',
            pos: new THREE.Vector3(trayX, BENCH_Y + 0.06, trayZ + 0.12),
        },
        {
            id: 'stage',
            title: 'Porcelain Examination Stage',
            sub: 'Inspect Venation, Margin & Leaflets',
            pos: new THREE.Vector3(stageX, BENCH_Y + 0.08, stageZ - 0.02),
        },
        {
            id: 'ruler',
            title: '15 cm Metric Ruler',
            sub: 'Measure Lamina Length (mm/cm)',
            pos: new THREE.Vector3(stageX, BENCH_Y + 0.05, stageZ + 0.12),
        },
        {
            id: 'handLens',
            title: '×10 Optical Hand Lens',
            sub: 'Magnify Veins & Serrations',
            pos: new THREE.Vector3(lensHomePos.x + 0.04, BENCH_Y + 0.09, lensHomePos.z),
        },
        {
            id: 'forceps',
            title: 'Dissecting Forceps',
            sub: 'Handle Botanical Specimens',
            pos: new THREE.Vector3(forcepsHomePos.x, BENCH_Y + 0.07, forcepsHomePos.z),
        },
        {
            id: 'macroViewer',
            title: '×10 Macro Venation Scope',
            sub: 'Live Morphological Readout',
            pos: new THREE.Vector3(-0.38, BENCH_Y + 0.41, -0.25),
        },
        {
            id: 'keyBoard',
            title: 'KCSE Dichotomous Key Board',
            sub: '5-Couplet Key & Taxonomic Tree',
            pos: new THREE.Vector3(0.24, BENCH_Y + 0.56, -0.27),
        },
    ];

    // =========================================================================
    // 8. CAMERA PRESETS & SMOOTH TRANSITION CONTROLLER
    // =========================================================================
    const cameraPresets = {
        bench: {
            pos: new THREE.Vector3(0.02, 1.34, 1.88),
            target: new THREE.Vector3(0.02, 0.72, -0.02),
        },
        tray: {
            pos: new THREE.Vector3(-0.36, 1.18, 0.74),
            target: new THREE.Vector3(trayX, BENCH_Y + 0.03, trayZ),
        },
        stage: {
            pos: new THREE.Vector3(0.18, 1.06, 0.68),
            target: new THREE.Vector3(stageX, BENCH_Y + 0.04, stageZ),
        },
        macro: {
            pos: new THREE.Vector3(-0.22, 0.92, 0.44),
            target: new THREE.Vector3(-0.38, BENCH_Y + 0.23, -0.24),
        },
        board: {
            pos: new THREE.Vector3(0.14, 0.96, 0.66),
            target: new THREE.Vector3(0.24, BENCH_Y + 0.30, -0.26),
        },
    };

    let camLerpActive = false;
    let camStartPos = new THREE.Vector3();
    let camStartTarget = new THREE.Vector3();
    let camEndPos = new THREE.Vector3();
    let camEndTarget = new THREE.Vector3();
    let camStartTime = 0;
    const CAM_DURATION = 750;

    controls.addEventListener('start', () => {
        camLerpActive = false;
    });

    function setCameraPreset(presetId) {
        const preset = cameraPresets[presetId] || cameraPresets.bench;
        camStartPos.copy(camera.position);
        camStartTarget.copy(controls.target);
        camEndPos.copy(preset.pos);
        camEndTarget.copy(preset.target);
        camStartTime = performance.now();
        camLerpActive = true;
    }

    function updateCamera() {
        if (camLerpActive) {
            const t = Math.min(1, (performance.now() - camStartTime) / CAM_DURATION);
            const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
            camera.position.lerpVectors(camStartPos, camEndPos, e);
            controls.target.lerpVectors(camStartTarget, camEndTarget, e);
            if (t >= 1) camLerpActive = false;
        }
        controls.update();
    }

    // =========================================================================
    // 9. STATE SYNCHRONIZATION (Dirty-Checked CanvasTexture Redraws)
    // =========================================================================
    let lastDrawSig = '';

    function syncWithState(snapshot) {
        if (!snapshot) return;

        // Highlight Simple (emerald) vs Compound (amber) slot rings once Couplet 1 is sorted
        Object.keys(slotRings).forEach((k) => {
            const ring = slotRings[k];
            const isIdentified = Boolean(snapshot.identified?.[k]);
            const isActive = snapshot.activeSpecimen === k;
            if (isActive) {
                ring.material.color.setHex(0x0ea5e9);
                ring.material.opacity = 0.85;
            } else if (isIdentified) {
                ring.material.color.setHex(k <= 'C' ? 0x059669 : 0xd97706);
                ring.material.opacity = 0.72;
            } else if (snapshot.couplet1Sorted) {
                ring.material.color.setHex(k <= 'C' ? 0x34d399 : 0xfbbf24);
                ring.material.opacity = 0.48;
            } else {
                ring.material.opacity = 0.0;
            }
        });

        const sig = JSON.stringify({
            s: snapshot.currentStep,
            c1: snapshot.couplet1Sorted,
            act: snapshot.activeSpecimen,
            fc: snapshot.focusedCouplets,
            id: snapshot.identified,
            tp: Math.round((snapshot.treeProgress || 0) * 40),
        });

        if (sig !== lastDrawSig) {
            lastDrawSig = sig;
            macroViewer.draw(snapshot);
            keyBoard.draw(snapshot);
        }
    }

    // Resize handler
    function handleResize() {
        if (!container) return;
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
    }
    window.addEventListener('resize', handleResize);

    function dispose() {
        window.removeEventListener('resize', handleResize);
        controls.dispose();
        scene.traverse((obj) => {
            if (obj.geometry) obj.geometry.dispose();
            if (obj.material) {
                const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
                mats.forEach((m) => {
                    if (m.map) m.map.dispose();
                    m.dispose();
                });
            }
        });
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
            container.removeChild(renderer.domElement);
        }
    }

    const apparatus = {
        BENCH_Y,
        specimens,
        slotRings,
        stageCenter,
        stageScanRing,
        lensGroup,
        lensHomePos,
        lensSpotLight,
        forcepsGroup,
        forcepsHomePos,
        macroViewer,
        keyBoard,
    };

    return {
        scene,
        camera,
        renderer,
        controls,
        labelAnchors,
        apparatus,
        syncWithState,
        setCameraPreset,
        updateCamera,
        update: updateCamera,
        dispose,
        cleanup: dispose,
    };
}

export default createLabScene;