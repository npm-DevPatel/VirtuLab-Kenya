import * as THREE from 'three';

// ============================================================================
// PROCEDURAL CANVAS TEXTURES (100% Offline-Safe, High-DPI Lab Surfaces)
// ============================================================================

function createTerrazzoFloorTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    // Warm polished architectural terrazzo base (2x2 alternating subtle tones)
    ctx.fillStyle = '#e7e3da';
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = '#ded9ce';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillRect(256, 256, 256, 256);

    // Deterministic pseudo-random terrazzo stone aggregate flecks
    const palette = ['#b8b0a2', '#c8c1b4', '#94a3b8', '#d6c7b2', '#78716c', '#f5f2eb'];
    let seed = 42;
    const rand = () => {
        seed = (seed * 1664525 + 1013904223) % 4294967296;
        return seed / 4294967296;
    };

    for (let i = 0; i < 650; i++) {
        const x = rand() * 512;
        const y = rand() * 512;
        const r = 1.2 + rand() * 3.4;
        ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
        ctx.globalAlpha = 0.45 + rand() * 0.35;
        ctx.beginPath();
        ctx.ellipse(x, y, r, r * (0.55 + rand() * 0.5), rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Clean grout joints
    ctx.strokeStyle = '#c5bfb2';
    ctx.lineWidth = 3;
    ctx.strokeRect(0, 0, 512, 512);
    ctx.beginPath();
    ctx.moveTo(256, 0);
    ctx.lineTo(256, 512);
    ctx.moveTo(0, 256);
    ctx.lineTo(512, 256);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(9, 8);
    tex.anisotropy = 8;
    return tex;
}

function createCeilingGridTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#f5f7fa';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle acoustic speckle
    ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
    for (let i = 0; i < 400; i++) {
        ctx.fillRect((i * 73) % 512, (i * 139) % 512, 2, 2);
    }

    // Suspended aluminum T-bar grid
    ctx.strokeStyle = '#d1d9e2';
    ctx.lineWidth = 6;
    ctx.strokeRect(0, 0, 512, 512);
    ctx.beginPath();
    ctx.moveTo(256, 0);
    ctx.lineTo(256, 512);
    ctx.moveTo(0, 256);
    ctx.lineTo(512, 256);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(8, 7);
    return tex;
}

function createLabTileWallTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    // Glazed sage-mist ceramic lab wainscoting tiles
    ctx.fillStyle = '#dce6e3';
    ctx.fillRect(0, 0, 512, 256);

    const cols = 4;
    const rows = 4;
    const w = 512 / cols;
    const h = 256 / rows;

    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            const offsetX = r % 2 === 1 ? w / 2 : 0;
            const x = (c * w + offsetX) % 512;
            const grad = ctx.createLinearGradient(x, r * h, x, r * h + h);
            grad.addColorStop(0, '#e5eeeb');
            grad.addColorStop(1, '#d3e0dc');
            ctx.fillStyle = grad;
            ctx.fillRect(x + 2, r * h + 2, w - 4, h - 4);
        }
    }

    ctx.strokeStyle = '#bacac5';
    ctx.lineWidth = 2.5;
    for (let r = 0; r <= rows; r++) {
        ctx.beginPath();
        ctx.moveTo(0, r * h);
        ctx.lineTo(512, r * h);
        ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(10, 2.5);
    return tex;
}

function createChalkboardTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    // Authentic matte dark-green slate with subtle chalk dust
    const grad = ctx.createRadialGradient(480, 240, 40, 512, 256, 620);
    grad.addColorStop(0, '#224136');
    grad.addColorStop(0.65, '#19332a');
    grad.addColorStop(1, '#132720');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 512);

    // Subtle chalk smudge clouds
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    for (let i = 0; i < 18; i++) {
        ctx.beginPath();
        ctx.arc(90 + ((i * 197) % 860), 80 + ((i * 113) % 350), 40 + (i % 4) * 18, 0, Math.PI * 2);
        ctx.fill();
    }

    // Header
    ctx.fillStyle = 'rgba(248, 250, 252, 0.92)';
    ctx.font = 'bold 28px "IBM Plex Sans", sans-serif';
    ctx.fillText('VIRTULAB KENYA — KCSE PRACTICAL REFERENCE', 44, 58);

    ctx.strokeStyle = 'rgba(248, 250, 252, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(44, 74);
    ctx.lineTo(980, 74);
    ctx.stroke();

    // Column dividers
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.16)';
    ctx.beginPath();
    ctx.moveTo(355, 92);
    ctx.lineTo(355, 468);
    ctx.moveTo(685, 92);
    ctx.lineTo(685, 468);
    ctx.stroke();

    // Chemistry Column
    ctx.fillStyle = '#99f6e4';
    ctx.font = 'bold 21px "IBM Plex Mono", monospace';
    ctx.fillText('CHEMISTRY (233/3)', 48, 118);

    ctx.fillStyle = 'rgba(241, 245, 249, 0.86)';
    ctx.font = '19px "IBM Plex Mono", monospace';
    const chemLines = [
        'Moles: n = (M × V) / 1000',
        'Titration: M₁V₁ / a = M₂V₂ / b',
        'ΔH = -m · c · ΔT',
        'c = 4.2 J g⁻¹ K⁻¹',
        'Concordant titres: ±0.10 cm³',
        'Phenolphthalein: Pink → Clear',
    ];
    chemLines.forEach((line, idx) => ctx.fillText(line, 48, 162 + idx * 46));

    // Physics Column
    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 21px "IBM Plex Mono", monospace';
    ctx.fillText('PHYSICS (232/3)', 378, 118);

    ctx.fillStyle = 'rgba(241, 245, 249, 0.86)';
    ctx.font = '19px "IBM Plex Mono", monospace';
    const physLines = [
        "Ohm's Law: V = E - I·r",
        'Lens: 1/f = 1/u + 1/v',
        'Pendulum: T = 2π √(L / g)',
        'Slope (T² vs L) = 4π² / g',
        "Hooke's Law: F = k · e",
        'g ≈ 9.81 m s⁻²',
    ];
    physLines.forEach((line, idx) => ctx.fillText(line, 378, 162 + idx * 46));

    // Biology Column
    ctx.fillStyle = '#bbf7d0';
    ctx.font = 'bold 21px "IBM Plex Mono", monospace';
    ctx.fillText('BIOLOGY (231/3)', 708, 118);

    ctx.fillStyle = 'rgba(241, 245, 249, 0.86)';
    ctx.font = '18px "IBM Plex Mono", monospace';
    const bioLines = [
        'Starch + I₂ → Blue-black',
        "Sugars + Benedict's → Brick-red",
        'Protein + Biuret → Violet',
        'Lipids → Milky emulsion',
        'Osmosis: Δm% = (m₂-m₁)/m₁×100',
        'Record observations accurately!',
    ];
    bioLines.forEach((line, idx) => ctx.fillText(line, 708, 162 + idx * 46));

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
}

function createPeriodicChartTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 680;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#fcfbf7';
    ctx.fillRect(0, 0, 1024, 680);

    // Header band
    ctx.fillStyle = '#0f5257';
    ctx.fillRect(0, 0, 1024, 72);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px "IBM Plex Sans", sans-serif';
    ctx.fillText('PERIODIC TABLE OF THE ELEMENTS', 36, 45);
    ctx.font = '600 18px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#99f6e4';
    ctx.textAlign = 'right';
    ctx.fillText('KCSE CHEMISTRY LAB', 988, 45);
    ctx.textAlign = 'left';

    const elements = [
        ['H', 0, 0], ['He', 0, 17],
        ['Li', 1, 0], ['Be', 1, 1], ['B', 1, 12], ['C', 1, 13], ['N', 1, 14], ['O', 1, 15], ['F', 1, 16], ['Ne', 1, 17],
        ['Na', 2, 0], ['Mg', 2, 1], ['Al', 2, 12], ['Si', 2, 13], ['P', 2, 14], ['S', 2, 15], ['Cl', 2, 16], ['Ar', 2, 17],
        ['K', 3, 0], ['Ca', 3, 1], ['Sc', 3, 2], ['Ti', 3, 3], ['V', 3, 4], ['Cr', 3, 5], ['Mn', 3, 6], ['Fe', 3, 7], ['Co', 3, 8], ['Ni', 3, 9], ['Cu', 3, 10], ['Zn', 3, 11], ['Ga', 3, 12], ['Ge', 3, 13], ['As', 3, 14], ['Se', 3, 15], ['Br', 3, 16], ['Kr', 3, 17],
        ['Rb', 4, 0], ['Sr', 4, 1], ['Y', 4, 2], ['Zr', 4, 3], ['Nb', 4, 4], ['Mo', 4, 5], ['Tc', 4, 6], ['Ru', 4, 7], ['Rh', 4, 8], ['Pd', 4, 9], ['Ag', 4, 10], ['Cd', 4, 11], ['In', 4, 12], ['Sn', 4, 13], ['Sb', 4, 14], ['Te', 4, 15], ['I', 4, 16], ['Xe', 4, 17],
        ['Cs', 5, 0], ['Ba', 5, 1], ['La', 5, 2], ['Hf', 5, 3], ['Ta', 5, 4], ['W', 5, 5], ['Re', 5, 6], ['Os', 5, 7], ['Ir', 5, 8], ['Pt', 5, 9], ['Au', 5, 10], ['Hg', 5, 11], ['Tl', 5, 12], ['Pb', 5, 13], ['Bi', 5, 14], ['Po', 5, 15], ['At', 5, 16], ['Rn', 5, 17],
    ];

    const startX = 34;
    const startY = 104;
    const cellW = 50;
    const cellH = 68;
    const gap = 3;

    elements.forEach(([sym, r, c], idx) => {
        const x = startX + c * (cellW + gap);
        const y = startY + r * (cellH + gap);

        if (c === 0) ctx.fillStyle = '#fecdd3';
        else if (c === 1) ctx.fillStyle = '#fed7aa';
        else if (c >= 2 && c <= 11) ctx.fillStyle = '#fef08a';
        else if (c === 16) ctx.fillStyle = '#bae6fd';
        else if (c === 17) ctx.fillStyle = '#ddd6fe';
        else ctx.fillStyle = '#bbf7d0';

        ctx.fillRect(x, y, cellW, cellH);
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x, y, cellW, cellH);

        ctx.fillStyle = '#475569';
        ctx.font = '11px "IBM Plex Mono", monospace';
        ctx.fillText(String(idx + 1), x + 4, y + 14);

        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 22px "IBM Plex Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(sym, x + cellW / 2, y + 46);
        ctx.textAlign = 'left';
    });

    // Legend row at bottom
    const legend = [
        ['Alkali Metals', '#fecdd3'],
        ['Alkaline Earth', '#fed7aa'],
        ['Transition Metals', '#fef08a'],
        ['Non-Metals', '#bbf7d0'],
        ['Halogens', '#bae6fd'],
        ['Noble Gases', '#ddd6fe'],
    ];
    legend.forEach(([label, color], i) => {
        const lx = 36 + i * 160;
        const ly = 605;
        ctx.fillStyle = color;
        ctx.fillRect(lx, ly, 20, 20);
        ctx.strokeStyle = '#64748b';
        ctx.strokeRect(lx, ly, 20, 20);
        ctx.fillStyle = '#334155';
        ctx.font = '600 13px "IBM Plex Sans", sans-serif';
        ctx.fillText(label, lx + 27, ly + 15);
    });

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
}

function createWindowCourtyardTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    // Bright East African highland morning sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, 340);
    sky.addColorStop(0, '#93c5fd');
    sky.addColorStop(0.55, '#dbeafe');
    sky.addColorStop(1, '#fef9c3');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 512, 512);

    // Soft sunlit clouds
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    [
        [110, 95, 68, 22],
        [165, 90, 54, 18],
        [355, 130, 82, 24],
        [410, 125, 50, 18],
    ].forEach(([cx, cy, rx, ry]) => {
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
    });

    // Distant green hills
    ctx.fillStyle = '#86efac';
    ctx.beginPath();
    ctx.moveTo(0, 340);
    ctx.quadraticCurveTo(140, 275, 280, 325);
    ctx.quadraticCurveTo(400, 285, 512, 330);
    ctx.lineTo(512, 512);
    ctx.lineTo(0, 512);
    ctx.fill();

    // School courtyard lawn & lush acacia/jacaranda canopy silhouettes
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(0, 360, 512, 152);

    ctx.fillStyle = '#15803d';
    [
        [70, 345, 74, 42],
        [180, 355, 58, 36],
        [335, 340, 88, 46],
        [455, 350, 66, 38],
    ].forEach(([x, y, rx, ry]) => {
        ctx.beginPath();
        ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
    });

    // Subtle tree trunks
    ctx.fillStyle = '#78350f';
    ctx.fillRect(66, 365, 10, 55);
    ctx.fillRect(330, 362, 12, 60);

    // Warm sun wash from upper-left
    const sunGlow = ctx.createRadialGradient(90, 70, 10, 90, 70, 260);
    sunGlow.addColorStop(0, 'rgba(255, 251, 235, 0.7)');
    sunGlow.addColorStop(1, 'rgba(255, 251, 235, 0)');
    ctx.fillStyle = sunGlow;
    ctx.fillRect(0, 0, 512, 512);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

function createSafetyPosterTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 640;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#fffdf9';
    ctx.fillRect(0, 0, 512, 640);

    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(0, 0, 512, 92);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px "IBM Plex Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LABORATORY SAFETY', 256, 44);
    ctx.font = '600 17px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#fecaca';
    ctx.fillText('KCSE PRACTICAL GUIDELINES', 256, 74);

    const rules = [
        ['01', 'Wear lab coat & eye protection at all times.'],
        ['02', 'Never pipette reagents by mouth; use a filler.'],
        ['03', 'Always add acid slowly to water, never reverse.'],
        ['04', 'Keep Bunsen flames away from ethanol/solvents.'],
        ['05', 'Label every test tube, beaker & specimen clearly.'],
        ['06', 'Report broken glassware or spills immediately.'],
        ['07', 'Wash hands & clean your bench after practicals.'],
    ];

    ctx.textAlign = 'left';
    rules.forEach(([num, text], i) => {
        const y = 148 + i * 68;
        ctx.fillStyle = '#0f5257';
        ctx.fillRect(28, y - 24, 42, 34);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 18px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(num, 49, y - 1);

        ctx.textAlign = 'left';
        ctx.fillStyle = '#1e293b';
        ctx.font = '600 17px "IBM Plex Sans", sans-serif';
        ctx.fillText(text, 84, y - 2);

        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(28, y + 22);
        ctx.lineTo(484, y + 22);
        ctx.stroke();
    });

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
}

function createScienceChartTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 480;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#faf8f2';
    ctx.fillRect(0, 0, 640, 480);

    ctx.fillStyle = '#1e3a5f';
    ctx.fillRect(0, 0, 640, 58);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px "IBM Plex Sans", sans-serif';
    ctx.fillText('OPTICS, CIRCUITS & CELL STRUCTURE', 26, 37);

    // Left panel: Convex Lens Ray Diagram
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.strokeRect(24, 78, 286, 178);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 14px "IBM Plex Mono", monospace';
    ctx.fillText('CONVEX LENS RAY PATH', 38, 102);

    // Optical axis
    ctx.strokeStyle = '#64748b';
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(38, 174);
    ctx.lineTo(296, 174);
    ctx.stroke();
    ctx.setLineDash([]);

    // Lens oval
    ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.strokeStyle = '#0284c7';
    ctx.beginPath();
    ctx.ellipse(166, 174, 9, 54, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Rays
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(68, 134);
    ctx.lineTo(166, 134);
    ctx.lineTo(266, 204);
    ctx.moveTo(68, 134);
    ctx.lineTo(266, 204);
    ctx.stroke();

    // Right panel: Plant Cell Osmosis Diagram
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.strokeRect(330, 78, 286, 178);
    ctx.fillStyle = '#0f172a';
    ctx.fillText('PLANT CELL TURGIDITY', 344, 102);

    // Turgid cell
    ctx.fillStyle = '#dcfce7';
    ctx.strokeStyle = '#15803d';
    ctx.lineWidth = 4;
    ctx.fillRect(352, 122, 108, 108);
    ctx.strokeRect(352, 122, 108, 108);
    ctx.fillStyle = '#93c5fd';
    ctx.fillRect(374, 144, 64, 64);

    // Plasmolysed cell
    ctx.fillStyle = '#fef9c3';
    ctx.strokeStyle = '#15803d';
    ctx.fillRect(486, 122, 108, 108);
    ctx.strokeRect(486, 122, 108, 108);
    ctx.fillStyle = '#bbf7d0';
    ctx.beginPath();
    ctx.ellipse(540, 176, 30, 34, 0, 0, Math.PI * 2);
    ctx.fill();

    // Bottom panel: Circuit & Titration notes
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.strokeRect(24, 276, 592, 180);
    ctx.fillStyle = '#0f5257';
    ctx.font = 'bold 16px "IBM Plex Mono", monospace';
    ctx.fillText('MEASUREMENT ACCURACY CHECKLIST', 42, 308);

    ctx.fillStyle = '#334155';
    ctx.font = '16px "IBM Plex Sans", sans-serif';
    ctx.fillText('• Read burette & measuring cylinder from the bottom of the meniscus at eye level.', 42, 344);
    ctx.fillText('• Check zero error on ammeters, voltmeters, stopwatches and top-pan balances.', 42, 378);
    ctx.fillText('• Repeat trials for concordant titres and average pendulum oscillations (20T).', 42, 412);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
}

function createClockFaceTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(128, 128, 122, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 8;
    ctx.stroke();

    for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const r1 = i % 3 === 0 ? 86 : 96;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = i % 3 === 0 ? 5 : 2.5;
        ctx.beginPath();
        ctx.moveTo(128 + Math.cos(a) * r1, 128 + Math.sin(a) * r1);
        ctx.lineTo(128 + Math.cos(a) * 108, 128 + Math.sin(a) * 108);
        ctx.stroke();
    }

    // Hour & minute hands (10:10 classic readable pose)
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(128, 128);
    ctx.lineTo(86, 94);
    ctx.stroke();

    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(128, 128);
    ctx.lineTo(182, 82);
    ctx.stroke();

    // Teal second hand
    ctx.strokeStyle = '#0f766e';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(128, 146);
    ctx.lineTo(128, 52);
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(128, 128, 7, 0, Math.PI * 2);
    ctx.fill();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

function createNoticeboardTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 320;
    const ctx = canvas.getContext('2d');

    // Warm cork texture
    ctx.fillStyle = '#b78a5d';
    ctx.fillRect(0, 0, 512, 320);
    for (let i = 0; i < 900; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(92,56,24,0.16)' : 'rgba(255,235,205,0.14)';
        ctx.fillRect((i * 53) % 512, (i * 97) % 320, 3, 2);
    }

    // Pinned notices
    const cards = [
        { x: 24, y: 26, w: 144, h: 175, bg: '#fffdf7', head: '#0f5257', title: 'LAB TIMETABLE' },
        { x: 186, y: 34, w: 140, h: 155, bg: '#fef9c3', head: '#b45309', title: 'KCSE MOCKS' },
        { x: 344, y: 24, w: 144, h: 182, bg: '#f0fdfa', head: '#0d9488', title: 'OFFLINE LABS' },
        { x: 112, y: 214, w: 280, h: 82, bg: '#ffffff', head: '#be185d', title: 'CLEAN BENCH BEFORE EXIT' },
    ];

    cards.forEach((c) => {
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.fillRect(c.x + 4, c.y + 4, c.w, c.h);
        ctx.fillStyle = c.bg;
        ctx.fillRect(c.x, c.y, c.w, c.h);
        ctx.fillStyle = c.head;
        ctx.fillRect(c.x, c.y, c.w, 26);

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 12px "IBM Plex Mono", monospace';
        ctx.fillText(c.title, c.x + 10, c.y + 17);

        ctx.fillStyle = '#64748b';
        for (let l = 0; l < Math.floor((c.h - 46) / 18); l++) {
            ctx.fillRect(c.x + 12, c.y + 40 + l * 18, c.w - 28 - (l % 2) * 18, 5);
        }

        // Push-pin
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.arc(c.x + c.w / 2, c.y + 7, 5, 0, Math.PI * 2);
        ctx.fill();
    });

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

// ============================================================================
// MAIN LAB ENVIRONMENT BUILDER (SHARED BY ALL 12 EXPERIMENTS)
// ============================================================================

export function buildLabRoomAndBench(scene) {
    const roomGroup = new THREE.Group();
    roomGroup.name = 'virtulab-room-environment';

    // Soft daylight background & distant atmospheric haze (never obscures walls)
    scene.background = new THREE.Color(0xe9eef2);
    scene.fog = new THREE.Fog(0xe9eef2, 9.5, 22.0);

    // Room dimensions (generous clearances so OrbitControls never clips walls)
    const FLOOR_Y = -0.35;
    const CEIL_Y = 3.85;
    const ROOM_H = CEIL_Y - FLOOR_Y; // 4.20 m
    const WALL_MID_Y = FLOOR_Y + ROOM_H / 2; // 1.75 m
    const BACK_Z = -3.6;
    const FRONT_Z = 5.0;
    const LEFT_X = -4.8;
    const RIGHT_X = 4.8;
    const ROOM_W = RIGHT_X - LEFT_X; // 9.6 m
    const ROOM_D = FRONT_Z - BACK_Z; // 8.6 m
    const ROOM_CENTER_Z = (BACK_Z + FRONT_Z) / 2; // 0.7 m

    // Shared Architectural Materials
    const wallPlasterMat = new THREE.MeshStandardMaterial({
        color: 0xf4f1ea,
        roughness: 0.88,
        metalness: 0.0,
    });
    const wallTileMat = new THREE.MeshStandardMaterial({
        map: createLabTileWallTexture(),
        roughness: 0.34,
        metalness: 0.04,
    });
    const oakWoodMat = new THREE.MeshStandardMaterial({
        color: 0xa6784c,
        roughness: 0.56,
        metalness: 0.04,
    });
    const darkWoodMat = new THREE.MeshStandardMaterial({
        color: 0x5c3d24,
        roughness: 0.52,
        metalness: 0.05,
    });
    const slateTrimMat = new THREE.MeshStandardMaterial({
        color: 0x2c3847,
        roughness: 0.48,
        metalness: 0.18,
    });
    const brushedSteelMat = new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        roughness: 0.28,
        metalness: 0.82,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.16,
        metalness: 0.92,
    });
    const darkEpoxyMat = new THREE.MeshStandardMaterial({
        color: 0x26313d,
        roughness: 0.38,
        metalness: 0.1,
    });
    const cabinetGlassMat = new THREE.MeshPhysicalMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.24,
        roughness: 0.08,
        metalness: 0.05,
        depthWrite: false,
    });

    // ==========================================================================
    // 1. POLISHED SPECKLED TERRAZZO FLOOR & ACOUSTIC GRID CEILING
    // ==========================================================================
    const floorMat = new THREE.MeshStandardMaterial({
        map: createTerrazzoFloorTexture(),
        roughness: 0.38,
        metalness: 0.06,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, ROOM_D), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, FLOOR_Y, ROOM_CENTER_Z);
    floor.receiveShadow = true;
    roomGroup.add(floor);

    const ceilingMat = new THREE.MeshStandardMaterial({
        map: createCeilingGridTexture(),
        roughness: 0.92,
    });
    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, ROOM_D), ceilingMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, CEIL_Y, ROOM_CENTER_Z);
    roomGroup.add(ceiling);

    // 6 Recessed Architectural LED Troffer Panels (2 rows × 3 columns)
    const trofferFrameMat = new THREE.MeshStandardMaterial({
        color: 0xdbe3ec,
        roughness: 0.35,
        metalness: 0.45,
    });
    const trofferDiffuserMat = new THREE.MeshBasicMaterial({ color: 0xfffef8 });

    [-2.6, 0, 2.6].forEach((tx) => {
        [-1.2, 2.2].forEach((tz) => {
            const housing = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.04, 0.52), trofferFrameMat);
            housing.position.set(tx, CEIL_Y - 0.02, tz);
            roomGroup.add(housing);

            const panel = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 0.4), trofferDiffuserMat);
            panel.rotation.x = Math.PI / 2;
            panel.position.set(tx, CEIL_Y - 0.042, tz);
            roomGroup.add(panel);
        });
    });

    // Overhead Stainless Ventilation Duct along back ceiling (from fume hood across)
    const mainDuct = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.24, 0.32), brushedSteelMat);
    mainDuct.position.set(0.4, CEIL_Y - 0.14, BACK_Z + 0.42);
    roomGroup.add(mainDuct);

    // ==========================================================================
    // 2. FOUR ARCHITECTURAL WALLS WITH TILED WAINSCOTING, DADO RAIL & SKIRTING
    // ==========================================================================
    const addWallShell = (width, pos, rotY) => {
        const wallGroup = new THREE.Group();
        wallGroup.position.copy(pos);
        wallGroup.rotation.y = rotY;

        const upper = new THREE.Mesh(new THREE.PlaneGeometry(width, ROOM_H), wallPlasterMat);
        upper.receiveShadow = true;
        wallGroup.add(upper);

        // Glazed tiled wainscoting (from floor Y = -0.35 up to Y = 1.05 -> height 1.40)
        const lower = new THREE.Mesh(new THREE.BoxGeometry(width, 1.4, 0.03), wallTileMat);
        lower.position.set(0, -ROOM_H / 2 + 0.7, 0.015);
        lower.receiveShadow = true;
        wallGroup.add(lower);

        // Warm oak dado rail cap
        const dado = new THREE.Mesh(new THREE.BoxGeometry(width, 0.055, 0.055), oakWoodMat);
        dado.position.set(0, -ROOM_H / 2 + 1.41, 0.028);
        wallGroup.add(dado);

        // Dark slate floor skirting baseboard
        const skirt = new THREE.Mesh(new THREE.BoxGeometry(width, 0.12, 0.045), slateTrimMat);
        skirt.position.set(0, -ROOM_H / 2 + 0.06, 0.023);
        wallGroup.add(skirt);

        // Subtle ceiling cornice cove
        const cornice = new THREE.Mesh(new THREE.BoxGeometry(width, 0.09, 0.07), trofferFrameMat);
        cornice.position.set(0, ROOM_H / 2 - 0.045, 0.035);
        wallGroup.add(cornice);

        roomGroup.add(wallGroup);
    };

    addWallShell(ROOM_W, new THREE.Vector3(0, WALL_MID_Y, BACK_Z), 0);
    addWallShell(ROOM_W, new THREE.Vector3(0, WALL_MID_Y, FRONT_Z), Math.PI);
    addWallShell(ROOM_D, new THREE.Vector3(LEFT_X, WALL_MID_Y, ROOM_CENTER_Z), Math.PI / 2);
    addWallShell(ROOM_D, new THREE.Vector3(RIGHT_X, WALL_MID_Y, ROOM_CENTER_Z), -Math.PI / 2);

    // ==========================================================================
    // 3. BACK TEACHING WALL (Z = -3.6): CHALKBOARD, PERIODIC TABLE, CABINET, FUME HOOD
    // ==========================================================================

    // 3A. Large Framed KCSE Chalkboard (Center-Left)
    const boardGroup = new THREE.Group();
    boardGroup.position.set(-0.35, 1.96, BACK_Z + 0.045);

    const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(2.82, 1.38, 0.045), darkWoodMat);
    boardFrame.castShadow = true;
    boardGroup.add(boardFrame);

    const boardFace = new THREE.Mesh(
        new THREE.PlaneGeometry(2.7, 1.26),
        new THREE.MeshStandardMaterial({ map: createChalkboardTexture(), roughness: 0.78 })
    );
    boardFace.position.z = 0.025;
    boardGroup.add(boardFace);

    // Aluminum Chalk Tray + Chalk Sticks + Felt Duster
    const chalkTray = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.03, 0.09), brushedSteelMat);
    chalkTray.position.set(0, -0.68, 0.055);
    boardGroup.add(chalkTray);

    [
        [-0.55, 0xffffff],
        [-0.42, 0xfef08a],
        [-0.29, 0x99f6e4],
    ].forEach(([cx, hex]) => {
        const chalk = new THREE.Mesh(
            new THREE.CylinderGeometry(0.007, 0.007, 0.075, 10),
            new THREE.MeshStandardMaterial({ color: hex, roughness: 0.9 })
        );
        chalk.rotation.z = Math.PI / 2;
        chalk.position.set(cx, -0.658, 0.065);
        boardGroup.add(chalk);
    });

    const duster = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.036, 0.055), oakWoodMat);
    duster.position.set(0.62, -0.648, 0.062);
    boardGroup.add(duster);
    roomGroup.add(boardGroup);

    // 3B. Analogue Wall Clock Above Chalkboard
    const clockGroup = new THREE.Group();
    clockGroup.position.set(-0.35, 3.04, BACK_Z + 0.05);
    const clockRim = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.045, 32), slateTrimMat);
    clockRim.rotation.x = Math.PI / 2;
    clockGroup.add(clockRim);
    const clockFace = new THREE.Mesh(
        new THREE.CircleGeometry(0.19, 32),
        new THREE.MeshStandardMaterial({ map: createClockFaceTexture(), roughness: 0.35 })
    );
    clockFace.position.z = 0.025;
    clockGroup.add(clockFace);
    roomGroup.add(clockGroup);

    // 3C. Framed Periodic Table of Elements (Right of Chalkboard)
    const ptFrame = new THREE.Mesh(new THREE.BoxGeometry(1.62, 1.08, 0.035), darkWoodMat);
    ptFrame.position.set(1.98, 1.98, BACK_Z + 0.042);
    roomGroup.add(ptFrame);

    const ptPoster = new THREE.Mesh(
        new THREE.PlaneGeometry(1.54, 1.0),
        new THREE.MeshStandardMaterial({ map: createPeriodicChartTexture(), roughness: 0.42 })
    );
    ptPoster.position.set(1.98, 1.98, BACK_Z + 0.062);
    roomGroup.add(ptPoster);

    // 3D. Glass-Front Oak Reagent & Glassware Display Cabinet (Far Left of Back Wall)
    const cabGroup = new THREE.Group();
    cabGroup.position.set(-3.28, FLOOR_Y, BACK_Z + 0.3);

    // Lower solid cabinet
    const cabLower = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.92, 0.52), oakWoodMat);
    cabLower.position.set(0, 0.46, 0);
    cabLower.castShadow = true;
    cabLower.receiveShadow = true;
    cabGroup.add(cabLower);

    const cabCounter = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.045, 0.56), darkEpoxyMat);
    cabCounter.position.set(0, 0.94, 0.01);
    cabGroup.add(cabCounter);

    // Upper glass display cabinet frame (back + sides + top + 3 shelves)
    const cabBack = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.85, 0.03), new THREE.MeshStandardMaterial({ color: 0xf1ece2, roughness: 0.85 }));
    cabBack.position.set(0, 1.89, -0.2);
    cabGroup.add(cabBack);

    [-0.68, 0.68].forEach((sx) => {
        const side = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.88, 0.44), oakWoodMat);
        side.position.set(sx, 1.89, 0);
        cabGroup.add(side);
    });

    const cabTop = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.05, 0.46), oakWoodMat);
    cabTop.position.set(0, 2.83, 0);
    cabGroup.add(cabTop);

    // Interior shelves populated with decorative reagent bottles & flasks
    const bottleColors = [0x0284c7, 0x92400e, 0x7e22ce, 0x0f766e, 0xd97706, 0xe11d48, 0x38bdf8, 0x65a30d];
    [1.36, 1.84, 2.32].forEach((sy, sIdx) => {
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.03, 0.38), oakWoodMat);
        shelf.position.set(0, sy, 0);
        cabGroup.add(shelf);

        for (let b = 0; b < 6; b++) {
            const bx = -0.5 + b * 0.2;
            const col = bottleColors[(b + sIdx * 3) % bottleColors.length];
            const isFlask = (b + sIdx) % 3 === 1;
            const mesh = isFlask
                ? new THREE.Mesh(
                    new THREE.CylinderGeometry(0.016, 0.048, 0.14, 14),
                    new THREE.MeshPhysicalMaterial({ color: col, transparent: true, opacity: 0.68, roughness: 0.14 })
                )
                : new THREE.Mesh(
                    new THREE.CylinderGeometry(0.032, 0.032, 0.14, 14),
                    new THREE.MeshStandardMaterial({ color: col, roughness: 0.22, metalness: 0.05 })
                );
            mesh.position.set(bx, sy + 0.085, -0.02);
            cabGroup.add(mesh);

            const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.025, 10), slateTrimMat);
            cap.position.set(bx, sy + 0.165, -0.02);
            cabGroup.add(cap);
        }
    });

    // Glass doors + vertical mullion + chrome handles
    const cabGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.32, 1.82), cabinetGlassMat);
    cabGlass.position.set(0, 1.89, 0.21);
    cabGroup.add(cabGlass);

    const cabCenterMullion = new THREE.Mesh(new THREE.BoxGeometry(0.035, 1.82, 0.035), oakWoodMat);
    cabCenterMullion.position.set(0, 1.89, 0.21);
    cabGroup.add(cabCenterMullion);

    [-0.08, 0.08].forEach((hx) => {
        const handleUpper = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.14, 0.024), chromeMat);
        handleUpper.position.set(hx, 1.72, 0.235);
        cabGroup.add(handleUpper);

        const handleLower = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.14, 0.024), chromeMat);
        handleLower.position.set(hx, 0.62, 0.27);
        cabGroup.add(handleLower);
    });

    roomGroup.add(cabGroup);

    // 3E. Laboratory Fume Hood / Extraction Cupboard (Far Right of Back Wall)
    const hoodGroup = new THREE.Group();
    hoodGroup.position.set(3.68, FLOOR_Y, BACK_Z + 0.42);

    const hoodSteelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.36, metalness: 0.22 });
    const hoodBase = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.92, 0.78), hoodSteelMat);
    hoodBase.position.set(0, 0.46, 0);
    hoodBase.castShadow = true;
    hoodBase.receiveShadow = true;
    hoodGroup.add(hoodBase);

    const hoodBed = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.05, 0.8), darkEpoxyMat);
    hoodBed.position.set(0, 0.945, 0);
    hoodGroup.add(hoodBed);

    // Fume hood chamber back, sides & top canopy
    const hoodBack = new THREE.Mesh(new THREE.BoxGeometry(1.36, 1.46, 0.05), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 }));
    hoodBack.position.set(0, 1.7, -0.35);
    hoodGroup.add(hoodBack);

    [-0.68, 0.68].forEach((sx) => {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.46, 0.76), hoodSteelMat);
        wall.position.set(sx, 1.7, 0);
        hoodGroup.add(wall);
    });

    const hoodCanopy = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.34, 0.8), new THREE.MeshStandardMaterial({ color: 0x0f5257, roughness: 0.45 }));
    hoodCanopy.position.set(0, 2.58, 0);
    hoodGroup.add(hoodCanopy);

    // Interior LED strip light inside fume hood
    const hoodLightBar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.025, 0.08), trofferDiffuserMat);
    hoodLightBar.position.set(0, 2.39, -0.05);
    hoodGroup.add(hoodLightBar);

    // Glass sliding sash + brushed aluminum grip
    const sashGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.26, 0.96), cabinetGlassMat);
    sashGlass.position.set(0, 1.92, 0.35);
    hoodGroup.add(sashGlass);

    const sashBar = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.04, 0.04), brushedSteelMat);
    sashBar.position.set(0, 1.44, 0.36);
    hoodGroup.add(sashBar);

    // Control switches on right pillar
    [0x22c55e, 0x3b82f6, 0xf59e0b].forEach((hex, idx) => {
        const sw = new THREE.Mesh(
            new THREE.BoxGeometry(0.032, 0.022, 0.015),
            new THREE.MeshBasicMaterial({ color: hex })
        );
        sw.position.set(0.68, 1.15 + idx * 0.06, 0.39);
        hoodGroup.add(sw);
    });

    // Exhaust chimney running vertically up into main ceiling duct
    const hoodChimney = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.42, 20), brushedSteelMat);
    hoodChimney.position.set(0, 3.45, -0.04);
    hoodGroup.add(hoodChimney);

    roomGroup.add(hoodGroup);

    // ==========================================================================
    // 4. LEFT WINDOW WALL (X = -4.8): 3 SUNLIT WINDOWS, PREP COUNTER & STOOLS
    // ==========================================================================
    const courtyardTex = createWindowCourtyardTexture();
    const windowGlassMat = new THREE.MeshBasicMaterial({ map: courtyardTex });
    const mullionMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.32, metalness: 0.55 });

    [-1.45, 0.65, 2.75].forEach((wz) => {
        const winGroup = new THREE.Group();
        winGroup.position.set(LEFT_X + 0.04, 2.18, wz);
        winGroup.rotation.y = Math.PI / 2;

        // Outer aluminum frame
        const frameOuter = new THREE.Mesh(new THREE.BoxGeometry(1.72, 1.92, 0.07), mullionMat);
        winGroup.add(frameOuter);

        // Sunlit courtyard view plane
        const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.58, 1.78), windowGlassMat);
        pane.position.z = 0.038;
        winGroup.add(pane);

        // Cross mullions
        const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.045, 1.8, 0.05), mullionMat);
        vBar.position.z = 0.045;
        winGroup.add(vBar);

        const hBar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.045, 0.05), mullionMat);
        hBar.position.set(0, 0.22, 0.045);
        winGroup.add(hBar);

        // Deep tiled sill
        const sill = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.055, 0.16), new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.4 }));
        sill.position.set(0, -0.98, 0.06);
        winGroup.add(sill);

        // Top blind pelmet box
        const pelmet = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.1, 0.11), oakWoodMat);
        pelmet.position.set(0, 0.99, 0.05);
        winGroup.add(pelmet);

        roomGroup.add(winGroup);
    });

    // Side Perimeter Prep Counter beneath the windows
    const sideCounterTop = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.05, 7.2), darkEpoxyMat);
    sideCounterTop.position.set(LEFT_X + 0.39, 0.475, 0.75);
    sideCounterTop.receiveShadow = true;
    roomGroup.add(sideCounterTop);

    // Under-counter cabinets (leaving knee spaces for stools)
    [-1.95, 0.65, 3.35].forEach((cz) => {
        const baseCab = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.8, 1.4), oakWoodMat);
        baseCab.position.set(LEFT_X + 0.35, FLOOR_Y + 0.4, cz);
        baseCab.castShadow = true;
        roomGroup.add(baseCab);
    });

    // Secondary Prep Sink & Swan-Neck Tap on Left Counter
    const prepSink = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.02, 0.5), brushedSteelMat);
    prepSink.position.set(LEFT_X + 0.4, 0.503, -1.55);
    roomGroup.add(prepSink);

    const prepFaucet = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 0.26, 12), chromeMat);
    prepFaucet.position.set(LEFT_X + 0.16, 0.62, -1.55);
    roomGroup.add(prepFaucet);

    // Wall-mounted Glassware Drying Pegboard on Pier between Window 1 & Window 2
    const pegBoard = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.78, 0.56), slateTrimMat);
    pegBoard.position.set(LEFT_X + 0.05, 1.56, -0.4);
    roomGroup.add(pegBoard);

    for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
            const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.09, 8), brushedSteelMat);
            peg.rotation.z = -Math.PI / 3;
            peg.position.set(LEFT_X + 0.1, 1.3 + r * 0.16, -0.58 + c * 0.12);
            roomGroup.add(peg);
        }
    }

    // Two Neat Lab Stools Tucked Beside Side Counter (well clear of central orbit)
    const buildLabStool = (sx, sz) => {
        const stool = new THREE.Group();
        stool.position.set(sx, FLOOR_Y, sz);
        const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.038, 22), slateTrimMat);
        seat.position.y = 0.62;
        seat.castShadow = true;
        stool.add(seat);

        for (let i = 0; i < 4; i++) {
            const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
            const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.63, 10), brushedSteelMat);
            leg.position.set(Math.cos(a) * 0.13, 0.31, Math.sin(a) * 0.13);
            leg.rotation.z = Math.cos(a) * 0.08;
            leg.rotation.x = -Math.sin(a) * 0.08;
            stool.add(leg);
        }
        const footRing = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.008, 8, 22), brushedSteelMat);
        footRing.rotation.x = Math.PI / 2;
        footRing.position.y = 0.2;
        stool.add(footRing);

        roomGroup.add(stool);
    };
    buildLabStool(LEFT_X + 0.92, -0.65);
    buildLabStool(LEFT_X + 0.92, 1.95);

    // ==========================================================================
    // 5. RIGHT WALL (X = +4.8): EQUIPMENT RACK, SCIENCE CHART & SAFETY STATION
    // ==========================================================================

    // 5A. Tall Open Science Apparatus Shelving Rack
    const rackGroup = new THREE.Group();
    rackGroup.position.set(RIGHT_X - 0.34, FLOOR_Y, -1.25);

    [
        [-0.24, -1.0],
        [0.24, -1.0],
        [-0.24, 1.0],
        [0.24, 1.0],
    ].forEach(([px, pz]) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.45, 0.04), slateTrimMat);
        post.position.set(px, 1.225, pz);
        rackGroup.add(post);
    });

    const trayColors = [0x0f5257, 0x1d4ed8, 0x15803d, 0xb45309];
    [0.14, 0.72, 1.3, 1.88, 2.42].forEach((sy, idx) => {
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.035, 2.04), oakWoodMat);
        shelf.position.set(0, sy, 0);
        shelf.receiveShadow = true;
        rackGroup.add(shelf);

        if (idx < 4) {
            // Labelled Equipment Storage Trays on lower shelves
            if (idx < 2) {
                for (let t = 0; t < 3; t++) {
                    const tray = new THREE.Mesh(
                        new THREE.BoxGeometry(0.42, 0.2, 0.52),
                        new THREE.MeshStandardMaterial({ color: trayColors[(t + idx) % trayColors.length], roughness: 0.55 })
                    );
                    tray.position.set(0, sy + 0.12, -0.62 + t * 0.62);
                    rackGroup.add(tray);
                }
            } else {
                // Organized reagent jars & glassware boxes on upper shelves
                for (let j = 0; j < 7; j++) {
                    const jar = new THREE.Mesh(
                        new THREE.CylinderGeometry(0.045, 0.045, 0.17, 14),
                        new THREE.MeshStandardMaterial({
                            color: j % 2 === 0 ? 0x92400e : 0xf8fafc,
                            roughness: 0.25,
                        })
                    );
                    jar.position.set(0.02, sy + 0.105, -0.82 + j * 0.27);
                    rackGroup.add(jar);
                }
            }
        }
    });
    roomGroup.add(rackGroup);

    // 5B. Framed Science Reference Wall Chart (Optics / Cells / Accuracy)
    const chartFrame = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.94, 1.24), darkWoodMat);
    chartFrame.position.set(RIGHT_X - 0.04, 1.98, 0.68);
    roomGroup.add(chartFrame);

    const chartFace = new THREE.Mesh(
        new THREE.PlaneGeometry(1.16, 0.86),
        new THREE.MeshStandardMaterial({ map: createScienceChartTexture(), roughness: 0.42 })
    );
    chartFace.rotation.y = -Math.PI / 2;
    chartFace.position.set(RIGHT_X - 0.06, 1.98, 0.68);
    roomGroup.add(chartFace);

    // 5C. KCSE Laboratory Safety Rules Poster
    const safetyFrame = new THREE.Mesh(new THREE.BoxGeometry(0.035, 1.24, 0.98), darkWoodMat);
    safetyFrame.position.set(RIGHT_X - 0.04, 1.98, 2.08);
    roomGroup.add(safetyFrame);

    const safetyPoster = new THREE.Mesh(
        new THREE.PlaneGeometry(0.92, 1.16),
        new THREE.MeshStandardMaterial({ map: createSafetyPosterTexture(), roughness: 0.42 })
    );
    safetyPoster.rotation.y = -Math.PI / 2;
    safetyPoster.position.set(RIGHT_X - 0.06, 1.98, 2.08);
    roomGroup.add(safetyPoster);

    // 5D. Mounted First Aid Box & Red Fire Extinguisher
    const firstAidBox = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.42, 0.36),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 })
    );
    firstAidBox.position.set(RIGHT_X - 0.1, 1.66, 3.12);
    roomGroup.add(firstAidBox);

    const crossMat = new THREE.MeshBasicMaterial({ color: 0x16a34a });
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.2, 0.06), crossMat);
    crossV.position.set(RIGHT_X - 0.184, 1.66, 3.12);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.06, 0.2), crossMat);
    crossH.position.set(RIGHT_X - 0.184, 1.66, 3.12);
    roomGroup.add(crossV, crossH);

    // Fire Extinguisher Cylinder
    const extGroup = new THREE.Group();
    extGroup.position.set(RIGHT_X - 0.18, FLOOR_Y + 0.92, 3.68);
    const extBody = new THREE.Mesh(
        new THREE.CylinderGeometry(0.075, 0.075, 0.48, 20),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.3, metalness: 0.25 })
    );
    extGroup.add(extBody);
    const extDome = new THREE.Mesh(
        new THREE.SphereGeometry(0.075, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.3, metalness: 0.25 })
    );
    extDome.position.y = 0.24;
    extGroup.add(extDome);
    const extValve = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.09, 12), slateTrimMat);
    extValve.position.y = 0.34;
    extGroup.add(extValve);
    roomGroup.add(extGroup);

    // 5E. Corner Emergency Safety Shower Pipe Assembly
    const showerX = RIGHT_X - 0.48;
    const showerZ = FRONT_Z - 0.48;
    const showerPipe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.022, 3.2, 14),
        new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.35, metalness: 0.4 })
    );
    showerPipe.position.set(showerX, FLOOR_Y + 1.6, showerZ);
    roomGroup.add(showerPipe);

    const showerHead = new THREE.Mesh(
        new THREE.ConeGeometry(0.11, 0.1, 18),
        new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.35 })
    );
    showerHead.position.set(showerX - 0.28, 2.38, showerZ);
    roomGroup.add(showerHead);

    const showerArm = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.32, 12), brushedSteelMat);
    showerArm.rotation.z = Math.PI / 2;
    showerArm.position.set(showerX - 0.15, 2.48, showerZ);
    roomGroup.add(showerArm);

    // ==========================================================================
    // 6. FRONT WALL (Z = +5.0, BEHIND CAMERA): DOUBLE OAK DOORS, EXIT & NOTICEBOARD
    // ==========================================================================
    const doorGroup = new THREE.Group();
    doorGroup.position.set(-0.45, FLOOR_Y, FRONT_Z - 0.06);

    // Outer Door Frame
    const doorFrameTop = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.09, 0.12), darkWoodMat);
    doorFrameTop.position.set(0, 2.36, 0);
    doorGroup.add(doorFrameTop);

    [-0.92, 0.92].forEach((dx) => {
        const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.38, 0.12), darkWoodMat);
        jamb.position.set(dx, 1.19, 0);
        doorGroup.add(jamb);
    });

    // Left & Right Double Door Leaves
    [-0.44, 0.44].forEach((leafX, idx) => {
        const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.84, 2.3, 0.055), oakWoodMat);
        leaf.position.set(leafX, 1.15, 0);
        doorGroup.add(leaf);

        // Tall vertical safety-glass vision panel
        const visionGlass = new THREE.Mesh(
            new THREE.BoxGeometry(0.2, 1.05, 0.062),
            new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.2, metalness: 0.1 })
        );
        visionGlass.position.set(leafX + (idx === 0 ? 0.14 : -0.14), 1.48, 0);
        doorGroup.add(visionGlass);

        // Stainless Kickplate
        const kick = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.26, 0.06), brushedSteelMat);
        kick.position.set(leafX, 0.16, 0);
        doorGroup.add(kick);

        // Push Handle
        const pushBar = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.28, 0.05), chromeMat);
        pushBar.position.set(leafX + (idx === 0 ? 0.3 : -0.3), 1.05, -0.05);
        doorGroup.add(pushBar);
    });

    // Glowing Green EXIT Sign above door
    const exitBox = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.16, 0.06),
        new THREE.MeshBasicMaterial({ color: 0x16a34a })
    );
    exitBox.position.set(0, 2.6, -0.02);
    doorGroup.add(exitBox);

    roomGroup.add(doorGroup);

    // Framed Cork Noticeboard beside Entrance Doors
    const noticeFrame = new THREE.Mesh(new THREE.BoxGeometry(1.68, 1.08, 0.04), darkWoodMat);
    noticeFrame.position.set(1.92, 1.66, FRONT_Z - 0.045);
    roomGroup.add(noticeFrame);

    const noticeFace = new THREE.Mesh(
        new THREE.PlaneGeometry(1.58, 0.98),
        new THREE.MeshStandardMaterial({ map: createNoticeboardTexture(), roughness: 0.85 })
    );
    noticeFace.rotation.y = Math.PI;
    noticeFace.position.set(1.92, 1.66, FRONT_Z - 0.068);
    roomGroup.add(noticeFace);

    // ==========================================================================
    // 7. SOLID ISLAND LABORATORY WORKBENCH (EXACT TOP SURFACE AT Y = 0.50!)
    //    Preserves exact 2.6 × 1.3 tabletop and right-end sink for all 12 labs
    // ==========================================================================
    const tableGroup = new THREE.Group();
    tableGroup.name = 'lab-main-workbench';

    // Chemical-resistant Epoxy-Resin Tabletop (Top exactly at Y = 0.500)
    const topSlab = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 0.056, 1.3),
        new THREE.MeshStandardMaterial({
            color: 0xd8d4cc,
            roughness: 0.34,
            metalness: 0.05,
        })
    );
    topSlab.position.set(0, 0.472, 0);
    topSlab.receiveShadow = true;
    topSlab.castShadow = true;
    tableGroup.add(topSlab);

    // Subtle dark slate underside apron trim
    const apron = new THREE.Mesh(new THREE.BoxGeometry(2.54, 0.032, 1.24), slateTrimMat);
    apron.position.set(0, 0.43, 0);
    tableGroup.add(apron);

    // Solid Warm Oak Under-Bench Cabinetry
    const cabinet = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.48, 1.1), oakWoodMat);
    cabinet.position.set(0, 0.19, 0);
    cabinet.castShadow = true;
    cabinet.receiveShadow = true;
    tableGroup.add(cabinet);

    // Recessed Drawer & Cabinet Pulls on Front & Back of Workbench
    [-0.72, 0, 0.72].forEach((dx) => {
        [0.555, -0.555].forEach((dz) => {
            const pull = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.018, 0.02), brushedSteelMat);
            pull.position.set(dx, 0.32, dz);
            tableGroup.add(pull);
        });
    });

    // 4 Heavy-Duty Steel Workbench Legs resting cleanly on Floor (Y = -0.35 -> Y = 0.44)
    const legMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.36 });
    [
        [-1.18, 0.5],
        [1.18, 0.5],
        [-1.18, -0.5],
        [1.18, -0.5],
    ].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.79, 0.06), legMat);
        leg.position.set(lx, 0.045, lz);
        leg.castShadow = true;
        tableGroup.add(leg);

        const footPad = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.02, 0.085), darkEpoxyMat);
        footPad.position.set(lx, FLOOR_Y + 0.01, lz);
        tableGroup.add(footPad);
    });

    // Built-in Laboratory Sink on Right End (Exact original footprint: x = 0.98, z = -0.12)
    const sinkRim = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.012, 0.44),
        new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.68, roughness: 0.28 })
    );
    sinkRim.position.set(0.98, 0.498, -0.12);
    tableGroup.add(sinkRim);

    const sinkBasin = new THREE.Mesh(
        new THREE.BoxGeometry(0.31, 0.014, 0.38),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.32 })
    );
    sinkBasin.position.set(0.98, 0.501, -0.12);
    tableGroup.add(sinkBasin);

    // Curved Gooseneck Chrome Cold-Water Tap (at x = 0.98, z = -0.34)
    const tapStem = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.014, 0.19, 16), chromeMat);
    tapStem.position.set(0.98, 0.595, -0.34);
    tableGroup.add(tapStem);

    const tapArc = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.01, 10, 20, Math.PI), chromeMat);
    tapArc.rotation.y = Math.PI / 2;
    tapArc.position.set(0.98, 0.69, -0.285);
    tableGroup.add(tapArc);

    const tapNozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.01, 0.045, 12), chromeMat);
    tapNozzle.position.set(0.98, 0.67, -0.23);
    tableGroup.add(tapNozzle);

    roomGroup.add(tableGroup);
    scene.add(roomGroup);

    return roomGroup;
}

// ============================================================================
// UNIVERSAL LIGHTING & IBL POLISH (SAFE FOR ALL 12 EXPERIMENTS)
// Called once by LabShell.js right after createLabScene()
// ============================================================================

export function applyLabLightingPolish(scene, renderer) {
    if (!scene || !renderer) return () => { };

    // 1. Consistent Filmic Color Pipeline (never breaks experiment-specific shaders)
    if ('outputColorSpace' in renderer) {
        renderer.outputColorSpace = THREE.SRGBColorSpace;
    }
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    if (!renderer.toneMappingExposure || renderer.toneMappingExposure > 1.12 || renderer.toneMappingExposure < 0.95) {
        renderer.toneMappingExposure = 1.05;
    }

    // 2. Procedural Studio-Lab PMREM Environment Map (gives glassware & metals real reflections!)
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();

    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0xc8d2dc);

    // Soft overhead fluorescent ceiling strips
    const ceilPanelMat = new THREE.MeshBasicMaterial({ color: 0xf6f8fa });
    [-3, 0, 3].forEach((x) => {
        const strip = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 6.0), ceilPanelMat);
        strip.rotation.x = Math.PI / 2;
        strip.position.set(x, 4.5, 0);
        envScene.add(strip);
    });

    // Warm sunlit left window light card (-X)
    const windowCard = new THREE.Mesh(
        new THREE.PlaneGeometry(7.0, 3.2),
        new THREE.MeshBasicMaterial({ color: 0xfff5e0 })
    );
    windowCard.rotation.y = Math.PI / 2;
    windowCard.position.set(-5.5, 1.8, 0);
    envScene.add(windowCard);

    // Subtle cool fill wall (+X) & warm terrazzo floor bounce (-Y)
    const rightBounce = new THREE.Mesh(
        new THREE.PlaneGeometry(8.0, 4.5),
        new THREE.MeshBasicMaterial({ color: 0xdbe7f0 })
    );
    rightBounce.rotation.y = -Math.PI / 2;
    rightBounce.position.set(5.5, 1.5, 0);
    envScene.add(rightBounce);

    const floorBounce = new THREE.Mesh(
        new THREE.PlaneGeometry(12, 12),
        new THREE.MeshBasicMaterial({ color: 0xb9b1a3 })
    );
    floorBounce.rotation.x = -Math.PI / 2;
    floorBounce.position.y = -2.0;
    envScene.add(floorBounce);

    const envRT = pmrem.fromScene(envScene, 0.045);
    scene.environment = envRT.texture;
    if ('environmentIntensity' in scene) {
        scene.environmentIntensity = 0.52;
    }

    // Dispose temporary envScene resources immediately
    envScene.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) obj.material.dispose();
    });
    pmrem.dispose();

    // 3. Upgrade Existing Experiment Shadows (eliminates shadow acne, softens edges)
    scene.traverse((obj) => {
        if (obj.isDirectionalLight && obj.castShadow) {
            obj.shadow.bias = -0.0004;
            obj.shadow.normalBias = 0.015;
            obj.shadow.radius = 2.5;
            if (obj.shadow.camera) {
                obj.shadow.camera.left = Math.min(obj.shadow.camera.left, -2.4);
                obj.shadow.camera.right = Math.max(obj.shadow.camera.right, 2.4);
                obj.shadow.camera.top = Math.max(obj.shadow.camera.top, 2.4);
                obj.shadow.camera.bottom = Math.min(obj.shadow.camera.bottom, -2.4);
                obj.shadow.camera.updateProjectionMatrix();
            }
        }
    });

    // 4. Gentle Architectural Room Fill Lights (illuminates surrounding lab without overexposing bench)
    const roomLightsGroup = new THREE.Group();
    roomLightsGroup.name = 'virtulab-room-lighting-polish';

    // Warm daylight bounce entering from left windows
    const windowBounceLight = new THREE.PointLight(0xfff1d6, 0.65, 11, 1.6);
    windowBounceLight.position.set(-3.4, 2.45, 0.4);
    roomLightsGroup.add(windowBounceLight);

    // Cool architectural fill on back wall (chalkboard, periodic table, fume hood)
    const backWallWash = new THREE.PointLight(0xe0f2fe, 0.45, 11, 1.6);
    backWallWash.position.set(1.2, 2.85, -2.1);
    roomLightsGroup.add(backWallWash);

    // Soft overhead room depth light behind camera (illuminates front wall when orbiting 360°)
    const rearFill = new THREE.PointLight(0xf8fafc, 0.35, 10, 1.6);
    rearFill.position.set(0.0, 2.9, 3.2);
    roomLightsGroup.add(rearFill);

    scene.add(roomLightsGroup);

    // Return cleanup function for LabShell unmount
    return () => {
        if (scene.environment === envRT.texture) {
            scene.environment = null;
        }
        envRT.dispose();
        scene.remove(roomLightsGroup);
    };
}