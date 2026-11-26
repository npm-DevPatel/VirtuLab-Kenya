import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildLabRoomAndBench } from '../shared/labEnvironment.js';

const BENCH_Y = 0.5;

// Procedural crisp paper/bottle label texture
function createLabelTexture(title, subtitle = '', accent = '#0f5257', bg = '#fcfaf4') {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, 256, 20);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 252, 124);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 30px "IBM Plex Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 128, 62);

    if (subtitle) {
        ctx.fillStyle = '#475569';
        ctx.font = '600 18px "IBM Plex Mono", monospace';
        ctx.fillText(subtitle, 128, 98);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

// Porcelain spotting tile top texture with crisp printed KCSE row/column headers
function createSpottingTileTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 1024, 512);

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, 1004, 492);

    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(648, 28);
    ctx.lineTo(648, 484);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#0f5257';
    ctx.font = 'bold 26px "IBM Plex Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TEMPERATURE ASSAY (IODINE WELLS)', 340, 44);
    ctx.fillText('pH ASSAY (37 °C)', 830, 44);

    const tempCols = ['1 min', '2 min', '4 min', '8 min'];
    ctx.fillStyle = '#334155';
    ctx.font = 'bold 20px "IBM Plex Mono", monospace';
    tempCols.forEach((lbl, c) => {
        ctx.fillText(lbl, 195 + c * 120, 84);
    });

    const tempRows = ['0 °C', '37 °C', '60 °C', '100 °C'];
    ctx.textAlign = 'right';
    tempRows.forEach((lbl, r) => {
        const cy = 148 + r * 96;
        ctx.fillStyle = r === 1 ? '#0f766e' : '#1e293b';
        ctx.fillText(lbl, 126, cy + 7);
    });

    ctx.textAlign = 'center';
    ctx.fillStyle = '#334155';
    ['1 min', '3 min'].forEach((lbl, c) => {
        ctx.fillText(lbl, 795 + c * 135, 84);
    });

    const phRows = [
        { txt: 'pH 2', col: '#dc2626' },
        { txt: 'pH 7', col: '#15803d' },
        { txt: 'pH 10', col: '#7e22ce' },
    ];
    ctx.textAlign = 'right';
    phRows.forEach((row, r) => {
        const cy = 170 + r * 116;
        ctx.fillStyle = row.col;
        ctx.fillText(row.txt, 732, cy + 7);
    });

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

// Live 3D Digital Lab Stopwatch CanvasTexture
function createStopwatchScreen() {
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 200;
    const ctx = canvas.getContext('2d');
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;

    function draw(state) {
        ctx.fillStyle = '#c8d7c0';
        ctx.fillRect(0, 0, 320, 200);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 8;
        ctx.strokeRect(4, 4, 312, 192);

        ctx.fillStyle = '#1e293b';
        ctx.font = 'bold 18px "IBM Plex Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText('KCSE LAB TIMER', 22, 36);

        ctx.textAlign = 'right';
        ctx.fillStyle = state?.timerRunning ? '#047857' : '#475569';
        ctx.fillText(state?.timerModeLabel || 'STANDBY', 298, 36);

        const mins = Math.floor(state?.timerMinutes || 0);
        const secs = Math.floor(((state?.timerMinutes || 0) - mins) * 60);
        const timeStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 74px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(timeStr, 160, 122);

        ctx.fillStyle = '#334155';
        ctx.font = '600 18px "IBM Plex Sans", sans-serif';
        ctx.fillText('MIN : SEC (SIMULATED)', 160, 170);

        tex.needsUpdate = true;
    }

    draw({ timerMinutes: 0, timerModeLabel: 'STANDBY', timerRunning: false });
    return { texture: tex, draw };
}

// Live 3D Enzyme Kinetics Graph & Table Board CanvasTexture
function createKineticsBoardCanvas() {
    const canvas = document.createElement('canvas');
    canvas.width = 768;
    canvas.height = 540;
    const ctx = canvas.getContext('2d');
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;

    function drawGridBox(g, title, xLabel, yLabel) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(g.x, g.y, g.w, g.h);

        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1;
        for (let i = 1; i < 6; i++) {
            const gx = g.x + (i / 6) * g.w;
            ctx.beginPath();
            ctx.moveTo(gx, g.y);
            ctx.lineTo(gx, g.y + g.h);
            ctx.stroke();
        }
        for (let j = 1; j < 4; j++) {
            const gy = g.y + (j / 4) * g.h;
            ctx.beginPath();
            ctx.moveTo(g.x, gy);
            ctx.lineTo(g.x + g.w, gy);
            ctx.stroke();
        }

        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(g.x, g.y);
        ctx.lineTo(g.x, g.y + g.h);
        ctx.lineTo(g.x + g.w, g.y + g.h);
        ctx.stroke();

        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 15px "IBM Plex Sans", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(title, g.x, g.y - 10);

        ctx.fillStyle = '#475569';
        ctx.font = '600 13px "IBM Plex Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(xLabel, g.x + g.w / 2, g.y + g.h + 36);

        ctx.save();
        ctx.translate(g.x - 42, g.y + g.h / 2);
        ctx.rotate(-Math.PI / 2);
        ctx.fillText(yLabel, 0, 0);
        ctx.restore();
    }

    function draw(state) {
        ctx.fillStyle = '#fbfaf5';
        ctx.fillRect(0, 0, 768, 540);

        ctx.fillStyle = '#0f5257';
        ctx.fillRect(0, 0, 768, 56);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 23px "IBM Plex Sans", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('KCSE 231/3 — AMYLASE ENZYME KINETICS', 22, 35);

        ctx.font = '600 16px "IBM Plex Mono", monospace';
        ctx.textAlign = 'right';
        ctx.fillStyle = '#99f6e4';
        ctx.fillText('Rate = 1 / t (min⁻¹)', 746, 35);

        // ---- LEFT GRAPH: Temperature (°C) vs Reaction Rate ----
        const g1 = { x: 64, y: 92, w: 310, h: 205 };
        drawGridBox(g1, 'A. Effect of Temperature', 'Temperature (°C)', 'Rate (min⁻¹)');

        ctx.fillStyle = '#475569';
        ctx.font = '600 13px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        [0, 20, 40, 60, 80, 100].forEach((tVal) => {
            const px = g1.x + (tVal / 100) * g1.w;
            ctx.fillText(String(tVal), px, g1.y + g1.h + 18);
        });
        ctx.textAlign = 'right';
        [0, 0.25, 0.5].forEach((rVal) => {
            const py = g1.y + g1.h - (rVal / 0.55) * g1.h;
            ctx.fillText(rVal.toFixed(2), g1.x - 8, py + 4);
        });

        const tCurveProg = state?.tempCurveProgress || 0;
        if (tCurveProg > 0.01) {
            ctx.strokeStyle = '#0f5257';
            ctx.lineWidth = 4;
            ctx.beginPath();
            const maxT = 100 * tCurveProg;
            for (let t = 0; t <= maxT; t += 1) {
                let rate = 0;
                if (t <= 37) {
                    rate = 0.5 * Math.pow(t / 37, 1.55);
                } else if (t <= 72) {
                    const u = (t - 37) / 35;
                    rate = 0.5 * Math.pow(Math.max(0, 1 - u * u * 1.15), 1.4);
                } else {
                    rate = 0;
                }
                const px = g1.x + (t / 100) * g1.w;
                const py = g1.y + g1.h - (rate / 0.55) * g1.h;
                if (t === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
            }
            ctx.stroke();

            if (tCurveProg >= 0.45) {
                const optX = g1.x + (37 / 100) * g1.w;
                const optY = g1.y + g1.h - (0.5 / 0.55) * g1.h;
                ctx.save();
                ctx.strokeStyle = '#d97706';
                ctx.lineWidth = 2;
                ctx.setLineDash([5, 4]);
                ctx.beginPath();
                ctx.moveTo(optX, optY);
                ctx.lineTo(optX, g1.y + g1.h);
                ctx.stroke();
                ctx.restore();

                ctx.fillStyle = '#b45309';
                ctx.font = 'bold 13px "IBM Plex Sans", sans-serif';
                ctx.textAlign = 'left';
                ctx.fillText('Opt 37°C', optX + 6, optY + 4);
            }
        }

        const tempPts = [
            { show: state?.testedTempExtremes, t: 0, r: 0.0, col: '#1e1b4b' },
            { show: state?.testedTemp37, t: 37, r: 0.5, col: '#d97706' },
            { show: state?.testedTemp60, t: 60, r: 0.17, col: '#92400e' },
            { show: state?.testedTempExtremes, t: 100, r: 0.0, col: '#dc2626' },
        ];
        tempPts.forEach((p) => {
            if (!p.show) return;
            const px = g1.x + (p.t / 100) * g1.w;
            const py = g1.y + g1.h - (p.r / 0.55) * g1.h;
            ctx.fillStyle = p.col;
            ctx.beginPath();
            ctx.arc(px, py, 6, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2;
            ctx.stroke();
        });

        // ---- RIGHT GRAPH: pH vs Reaction Rate ----
        const g2 = { x: 432, y: 92, w: 310, h: 205 };
        drawGridBox(g2, 'B. Effect of pH (at 37 °C)', 'Solution pH', 'Rate (min⁻¹)');

        ctx.fillStyle = '#475569';
        ctx.font = '600 13px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        [0, 2, 4, 7, 10, 12].forEach((phVal) => {
            const px = g2.x + (phVal / 12) * g2.w;
            ctx.fillText(String(phVal), px, g2.y + g2.h + 18);
        });
        ctx.textAlign = 'right';
        [0, 0.25, 0.5].forEach((rVal) => {
            const py = g2.y + g2.h - (rVal / 0.55) * g2.h;
            ctx.fillText(rVal.toFixed(2), g2.x - 8, py + 4);
        });

        const phCurveProg = state?.phCurveProgress || 0;
        if (phCurveProg > 0.01) {
            ctx.strokeStyle = '#be185d';
            ctx.lineWidth = 4;
            ctx.beginPath();
            const maxPh = 12 * phCurveProg;
            for (let ph = 0; ph <= maxPh; ph += 0.15) {
                const rate = 0.5 * Math.exp(-Math.pow((ph - 7.0) / 1.55, 2));
                const px = g2.x + (ph / 12) * g2.w;
                const py = g2.y + g2.h - (rate / 0.55) * g2.h;
                if (ph === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
            }
            ctx.stroke();

            if (phCurveProg >= 0.65) {
                const optX = g2.x + (7 / 12) * g2.w;
                const optY = g2.y + g2.h - (0.5 / 0.55) * g2.h;
                ctx.fillStyle = '#9d174d';
                ctx.font = 'bold 13px "IBM Plex Sans", sans-serif';
                ctx.textAlign = 'left';
                ctx.fillText('Opt pH 7.0', optX + 7, optY + 4);
            }
        }

        const phPts = [
            { show: state?.testedPhExtremes, ph: 2, r: 0.0, col: '#dc2626' },
            { show: state?.testedPhNeutral, ph: 7, r: 0.5, col: '#15803d' },
            { show: state?.testedPhExtremes, ph: 10, r: 0.0, col: '#7e22ce' },
        ];
        phPts.forEach((p) => {
            if (!p.show) return;
            const px = g2.x + (p.ph / 12) * g2.w;
            const py = g2.y + g2.h - (p.r / 0.55) * g2.h;
            ctx.fillStyle = p.col;
            ctx.beginPath();
            ctx.arc(px, py, 6, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2;
            ctx.stroke();
        });

        // ---- BOTTOM OBSERVATION SUMMARY TABLE ----
        const ty = 342;
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(24, ty, 720, 30);
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 14px "IBM Plex Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText('CONDITION', 36, ty + 20);
        ctx.fillText('IODINE RESULT', 180, ty + 20);
        ctx.fillText('RATE (1/t)', 410, ty + 20);
        ctx.fillText('BIOLOGICAL INTERPRETATION', 520, ty + 20);

        const summaryRows = [
            {
                cond: '0 °C (Ice)',
                done: state?.testedTempExtremes,
                obs: 'Blue-black (>8m)',
                rate: '0.00 min⁻¹',
                note: 'Inactive (low kinetic energy)',
                swatch: '#1e1b4b',
            },
            {
                cond: '37 °C / pH 7',
                done: state?.testedTemp37 || state?.testedPhNeutral,
                obs: 'Golden-brown (2m)',
                rate: '0.50 min⁻¹',
                note: 'Optimum — rapid hydrolysis',
                swatch: '#d97706',
            },
            {
                cond: '60 °C (Hot)',
                done: state?.testedTemp60,
                obs: 'Fades slowly (6m)',
                rate: '0.17 min⁻¹',
                note: 'Partial thermal denaturation',
                swatch: '#92400e',
            },
            {
                cond: '100 °C / pH 2,10',
                done: state?.testedTempExtremes && state?.testedPhExtremes,
                obs: 'Blue-black (>8m)',
                rate: '0.00 min⁻¹',
                note: 'Active site denatured',
                swatch: '#1e1b4b',
            },
        ];

        summaryRows.forEach((r, idx) => {
            const ry = ty + 32 + idx * 38;
            ctx.fillStyle = idx % 2 === 0 ? '#ffffff' : '#f8fafc';
            ctx.fillRect(24, ry, 720, 38);
            ctx.strokeStyle = '#e2e8f0';
            ctx.lineWidth = 1;
            ctx.strokeRect(24, ry, 720, 38);

            ctx.fillStyle = '#0f172a';
            ctx.font = 'bold 14px "IBM Plex Sans", sans-serif';
            ctx.fillText(r.cond, 36, ry + 24);

            if (r.done) {
                ctx.fillStyle = r.swatch;
                ctx.beginPath();
                ctx.arc(188, ry + 19, 6, 0, Math.PI * 2);
                ctx.fill();

                ctx.fillStyle = '#1e293b';
                ctx.font = '600 14px "IBM Plex Sans", sans-serif';
                ctx.fillText(r.obs, 202, ry + 24);
                ctx.font = 'bold 14px "IBM Plex Mono", monospace';
                ctx.fillText(r.rate, 410, ry + 24);
                ctx.fillStyle = '#0f5257';
                ctx.font = '600 13.5px "IBM Plex Sans", sans-serif';
                ctx.fillText(r.note, 520, ry + 24);
            } else {
                ctx.fillStyle = '#94a3b8';
                ctx.font = 'italic 14px "IBM Plex Sans", sans-serif';
                ctx.fillText('Awaiting assay...', 180, ry + 24);
            }
        });

        tex.needsUpdate = true;
    }

    draw({});
    return { texture: tex, draw };
}

export function createLabScene(container) {
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight - 60;

    // 1. Scene & Shared 4-Wall Kenyan School Lab Room + Bench (Y = 0.50)
    const scene = new THREE.Scene();
    buildLabRoomAndBench(scene);

    // 2. Camera & OrbitControls
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.04, 80);
    camera.position.set(0.02, 1.32, 1.72);

    const renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0.02, 0.66, -0.02);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 0.35;
    controls.maxDistance = 3.2;
    controls.maxPolarAngle = Math.PI / 2 + 0.03;
    controls.update();

    // 3. Studio Classroom Lighting
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xdbe2ea, 0.92);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffcf5, 1.15);
    keyLight.position.set(2.4, 4.2, 2.6);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 12;
    keyLight.shadow.camera.left = -2.2;
    keyLight.shadow.camera.right = 2.2;
    keyLight.shadow.camera.top = 2.2;
    keyLight.shadow.camera.bottom = -2.2;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xe0f2fe, 0.45);
    fillLight.position.set(-2.5, 2.2, 1.5);
    scene.add(fillLight);

    // Shared Reusable Materials
    const glassMat = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.28,
        roughness: 0.06,
        metalness: 0.02,
        transmission: 0.65,
        depthWrite: false,
    });

    const amberGlassMat = new THREE.MeshPhysicalMaterial({
        color: 0x78350f,
        transparent: true,
        opacity: 0.8,
        roughness: 0.14,
        metalness: 0.04,
    });

    const woodMat = new THREE.MeshStandardMaterial({
        color: 0x8b5a2b,
        roughness: 0.65,
        metalness: 0.05,
    });

    const darkMetalMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.42,
        metalness: 0.72,
    });

    const chromeMat = new THREE.MeshStandardMaterial({
        color: 0xd1d5db,
        roughness: 0.22,
        metalness: 0.88,
    });

    // Helper: Build a borosilicate test tube with dynamic liquid level & meniscus
    function createTestTube(bandColorHex, radius = 0.013, height = 0.155) {
        const group = new THREE.Group();

        const body = new THREE.Mesh(
            new THREE.CylinderGeometry(radius, radius, height, 24, 1, true),
            glassMat
        );
        body.position.y = height / 2 + radius;
        group.add(body);

        const bottom = new THREE.Mesh(
            new THREE.SphereGeometry(radius, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
            glassMat
        );
        bottom.position.y = radius;
        group.add(bottom);

        const rim = new THREE.Mesh(
            new THREE.TorusGeometry(radius * 1.04, 0.0016, 10, 24),
            glassMat
        );
        rim.rotation.x = Math.PI / 2;
        rim.position.y = height + radius;
        group.add(rim);

        const band = new THREE.Mesh(
            new THREE.CylinderGeometry(radius * 1.05, radius * 1.05, 0.01, 20),
            new THREE.MeshStandardMaterial({ color: bandColorHex, roughness: 0.4 })
        );
        band.position.y = height - 0.012;
        group.add(band);

        const maxLiqH = height * 0.62;
        const liquidMat = new THREE.MeshPhysicalMaterial({
            color: 0xf4f1e6,
            transparent: true,
            opacity: 0.82,
            roughness: 0.12,
        });
        const liquidGeo = new THREE.CylinderGeometry(radius * 0.86, radius * 0.86, 1, 20);
        liquidGeo.translate(0, 0.5, 0);
        const liquidMesh = new THREE.Mesh(liquidGeo, liquidMat);
        liquidMesh.position.y = radius * 0.85;
        liquidMesh.scale.y = 0.0001;
        liquidMesh.visible = false;
        group.add(liquidMesh);

        const meniscusMesh = new THREE.Mesh(
            new THREE.CircleGeometry(radius * 0.85, 20),
            new THREE.MeshBasicMaterial({
                color: 0xffffff,
                transparent: true,
                opacity: 0.45,
                side: THREE.DoubleSide,
            })
        );
        meniscusMesh.rotation.x = -Math.PI / 2;
        meniscusMesh.visible = false;
        group.add(meniscusMesh);

        return { group, liquidMesh, liquidMat, meniscusMesh, maxLiqH, radius, height };
    }

    // Helper: Build a laboratory mercury thermometer
    function createThermometer(height = 0.19) {
        const group = new THREE.Group();
        const stem = new THREE.Mesh(
            new THREE.CylinderGeometry(0.0032, 0.0032, height, 12),
            new THREE.MeshPhysicalMaterial({
                color: 0xf8fafc,
                transparent: true,
                opacity: 0.72,
                roughness: 0.1,
            })
        );
        stem.position.y = height / 2 + 0.006;
        group.add(stem);

        const bulb = new THREE.Mesh(
            new THREE.SphereGeometry(0.0052, 14, 14),
            new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.2 })
        );
        bulb.position.y = 0.0052;
        group.add(bulb);

        const mercuryGeo = new THREE.CylinderGeometry(0.0014, 0.0014, 1, 8);
        mercuryGeo.translate(0, 0.5, 0);
        const mercuryMesh = new THREE.Mesh(
            mercuryGeo,
            new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x450a0a })
        );
        mercuryMesh.position.y = 0.01;
        mercuryMesh.scale.y = 0.04;
        group.add(mercuryMesh);

        return { group, mercuryMesh, maxMercuryH: height - 0.025 };
    }

    // Helper: Build a stock reagent bottle or buffer vial
    function createReagentBottle({
        x,
        z,
        radius = 0.036,
        height = 0.11,
        liquidHex = 0xf4f1e6,
        liquidOpacity = 0.85,
        amber = false,
        capHex = 0x1e293b,
        title = '',
        subtitle = '',
        accent = '#0f5257',
    }) {
        const group = new THREE.Group();
        group.position.set(x, BENCH_Y, z);
        scene.add(group);

        const mat = amber ? amberGlassMat : glassMat;
        const body = new THREE.Mesh(
            new THREE.CylinderGeometry(radius, radius * 0.98, height, 24),
            mat
        );
        body.position.y = height / 2;
        body.castShadow = true;
        group.add(body);

        const shoulder = new THREE.Mesh(
            new THREE.CylinderGeometry(radius * 0.45, radius, height * 0.18, 24),
            mat
        );
        shoulder.position.y = height + height * 0.09;
        group.add(shoulder);

        const neck = new THREE.Mesh(
            new THREE.CylinderGeometry(radius * 0.42, radius * 0.42, height * 0.16, 20),
            mat
        );
        neck.position.y = height + height * 0.25;
        group.add(neck);

        const cap = new THREE.Mesh(
            new THREE.CylinderGeometry(radius * 0.48, radius * 0.48, height * 0.16, 20),
            new THREE.MeshStandardMaterial({ color: capHex, roughness: 0.45 })
        );
        cap.position.y = height + height * 0.34;
        group.add(cap);

        const liq = new THREE.Mesh(
            new THREE.CylinderGeometry(radius * 0.88, radius * 0.86, height * 0.68, 20),
            new THREE.MeshPhysicalMaterial({
                color: liquidHex,
                transparent: true,
                opacity: liquidOpacity,
                roughness: 0.15,
            })
        );
        liq.position.y = height * 0.36;
        group.add(liq);

        // Front paper label
        const lblTex = createLabelTexture(title, subtitle, accent);
        const lbl = new THREE.Mesh(
            new THREE.CylinderGeometry(
                radius * 1.015,
                radius * 1.015,
                height * 0.56,
                24,
                1,
                true,
                -Math.PI * 0.38,
                Math.PI * 0.76
            ),
            new THREE.MeshStandardMaterial({ map: lblTex, roughness: 0.75 })
        );
        lbl.position.y = height * 0.52;
        group.add(lbl);

        const mouthWorldPos = new THREE.Vector3(x, BENCH_Y + height + height * 0.38, z);
        return { group, mouthWorldPos, cap, liquidHex };
    }

    // =========================================================================
    // ZONE 1: FOUR THERMAL WATER BATHS (Back-Left to Back-Center, Z = -0.18)
    // =========================================================================
    const allTubes = {};
    const baths = {};

    const bathConfigs = [
        {
            key: 'T0',
            x: -0.6,
            z: -0.18,
            title: '0 °C',
            sub: 'ICE BATH',
            accent: '#0284c7',
            bandHex: 0x38bdf8,
            waterHex: 0xbae6fd,
            hasIce: true,
            hasPad: false,
            hasTripod: false,
            hasVapour: false,
            hasBoil: false,
        },
        {
            key: 'T37',
            x: -0.38,
            z: -0.18,
            title: '37 °C',
            sub: 'OPTIMUM',
            accent: '#0d9488',
            bandHex: 0x10b981,
            waterHex: 0x99f6e4,
            hasIce: false,
            hasPad: true,
            ledHex: 0x10b981,
            hasTripod: false,
            hasVapour: false,
            hasBoil: false,
        },
        {
            key: 'T60',
            x: -0.16,
            z: -0.18,
            title: '60 °C',
            sub: 'HOT BATH',
            accent: '#d97706',
            bandHex: 0xf59e0b,
            waterHex: 0xfde68a,
            hasIce: false,
            hasPad: true,
            ledHex: 0xf59e0b,
            hasTripod: false,
            hasVapour: true,
            hasBoil: false,
        },
        {
            key: 'T100',
            x: 0.08,
            z: -0.18,
            title: '100 °C',
            sub: 'BOILING',
            accent: '#dc2626',
            bandHex: 0xef4444,
            waterHex: 0xfecaca,
            hasIce: false,
            hasPad: false,
            hasTripod: true,
            hasVapour: true,
            hasBoil: true,
        },
    ];

    bathConfigs.forEach((cfg) => {
        const bathGroup = new THREE.Group();
        bathGroup.position.set(cfg.x, BENCH_Y, cfg.z);
        scene.add(bathGroup);

        let beakerBaseY = 0;
        let ledMat = null;
        let burnerFlame = null;
        let burnerLight = null;

        if (cfg.hasPad) {
            const pad = new THREE.Mesh(
                new THREE.CylinderGeometry(0.072, 0.076, 0.024, 28),
                darkMetalMat
            );
            pad.position.y = 0.012;
            pad.castShadow = true;
            pad.receiveShadow = true;
            bathGroup.add(pad);

            const topPlate = new THREE.Mesh(
                new THREE.CylinderGeometry(0.064, 0.064, 0.004, 28),
                chromeMat
            );
            topPlate.position.y = 0.025;
            bathGroup.add(topPlate);

            ledMat = new THREE.MeshStandardMaterial({
                color: cfg.ledHex,
                emissive: cfg.ledHex,
                emissiveIntensity: 0.25,
            });
            const led = new THREE.Mesh(new THREE.SphereGeometry(0.0045, 10, 10), ledMat);
            led.position.set(0, 0.013, 0.074);
            bathGroup.add(led);

            beakerBaseY = 0.027;
        }

        if (cfg.hasTripod) {
            const tripodH = 0.115;
            const ring = new THREE.Mesh(
                new THREE.TorusGeometry(0.064, 0.004, 10, 28),
                darkMetalMat
            );
            ring.rotation.x = Math.PI / 2;
            ring.position.y = tripodH;
            bathGroup.add(ring);

            for (let i = 0; i < 3; i++) {
                const ang = (i * Math.PI * 2) / 3 + Math.PI / 6;
                const leg = new THREE.Mesh(
                    new THREE.CylinderGeometry(0.0038, 0.0038, tripodH + 0.006, 10),
                    darkMetalMat
                );
                leg.position.set(Math.cos(ang) * 0.067, tripodH / 2, Math.sin(ang) * 0.067);
                leg.rotation.z = Math.cos(ang) * 0.08;
                leg.rotation.x = -Math.sin(ang) * 0.08;
                leg.castShadow = true;
                bathGroup.add(leg);
            }

            const gauze = new THREE.Mesh(
                new THREE.BoxGeometry(0.135, 0.003, 0.135),
                new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.7, metalness: 0.5 })
            );
            gauze.position.y = tripodH + 0.004;
            bathGroup.add(gauze);

            const ceramicCenter = new THREE.Mesh(
                new THREE.CylinderGeometry(0.044, 0.044, 0.004, 20),
                new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.9 })
            );
            ceramicCenter.position.y = tripodH + 0.005;
            bathGroup.add(ceramicCenter);

            const burnerBase = new THREE.Mesh(
                new THREE.CylinderGeometry(0.028, 0.036, 0.012, 20),
                darkMetalMat
            );
            burnerBase.position.y = 0.006;
            bathGroup.add(burnerBase);

            const chimney = new THREE.Mesh(
                new THREE.CylinderGeometry(0.0075, 0.0085, 0.065, 16),
                chromeMat
            );
            chimney.position.y = 0.044;
            bathGroup.add(chimney);

            burnerFlame = new THREE.Group();
            burnerFlame.position.set(0, 0.078, 0);
            const outerFlame = new THREE.Mesh(
                new THREE.ConeGeometry(0.014, 0.044, 16),
                new THREE.MeshBasicMaterial({
                    color: 0x3b82f6,
                    transparent: true,
                    opacity: 0.72,
                })
            );
            outerFlame.position.y = 0.02;
            burnerFlame.add(outerFlame);

            const innerFlame = new THREE.Mesh(
                new THREE.ConeGeometry(0.0075, 0.024, 14),
                new THREE.MeshBasicMaterial({
                    color: 0x93c5fd,
                    transparent: true,
                    opacity: 0.92,
                })
            );
            innerFlame.position.y = 0.012;
            burnerFlame.add(innerFlame);

            burnerFlame.visible = false;
            bathGroup.add(burnerFlame);

            burnerLight = new THREE.PointLight(0x60a5fa, 0, 0.55);
            burnerLight.position.set(0, 0.1, 0);
            bathGroup.add(burnerLight);

            beakerBaseY = tripodH + 0.008;
        }

        // 250 mL Water Bath Beaker
        const bRad = 0.058;
        const bH = 0.125;
        const beakerBody = new THREE.Mesh(
            new THREE.CylinderGeometry(bRad, bRad * 0.97, bH, 28, 1, true),
            glassMat
        );
        beakerBody.position.y = beakerBaseY + bH / 2;
        bathGroup.add(beakerBody);

        const beakerBottom = new THREE.Mesh(
            new THREE.CylinderGeometry(bRad * 0.97, bRad * 0.97, 0.004, 28),
            glassMat
        );
        beakerBottom.position.y = beakerBaseY + 0.002;
        bathGroup.add(beakerBottom);

        const beakerRim = new THREE.Mesh(
            new THREE.TorusGeometry(bRad, 0.0022, 10, 28),
            glassMat
        );
        beakerRim.rotation.x = Math.PI / 2;
        beakerRim.position.y = beakerBaseY + bH;
        bathGroup.add(beakerRim);

        const waterH = 0.088;
        const waterMesh = new THREE.Mesh(
            new THREE.CylinderGeometry(bRad * 0.93, bRad * 0.91, waterH, 24),
            new THREE.MeshPhysicalMaterial({
                color: cfg.waterHex,
                transparent: true,
                opacity: 0.36,
                roughness: 0.08,
                depthWrite: false,
            })
        );
        waterMesh.position.y = beakerBaseY + waterH / 2 + 0.004;
        bathGroup.add(waterMesh);

        // Floating translucent ice cubes in 0 °C bath
        const iceCubes = [];
        if (cfg.hasIce) {
            const iceMat = new THREE.MeshPhysicalMaterial({
                color: 0xe0f2fe,
                transparent: true,
                opacity: 0.72,
                roughness: 0.15,
            });
            for (let i = 0; i < 6; i++) {
                const ang = (i / 6) * Math.PI * 2;
                const cube = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.015, 0.018), iceMat);
                const rad = 0.033;
                const baseY = beakerBaseY + waterH - 0.003;
                cube.position.set(Math.cos(ang) * rad, baseY, Math.sin(ang) * rad);
                cube.rotation.set(0.3 * i, 0.6 * i, 0.25 * i);
                cube.userData = { baseY, phase: i * 1.1 };
                bathGroup.add(cube);
                iceCubes.push(cube);
            }
        }

        // Rising boiling bubbles (100 °C)
        const bubbles = [];
        if (cfg.hasBoil) {
            const bubMat = new THREE.MeshBasicMaterial({
                color: 0xffffff,
                transparent: true,
                opacity: 0.65,
            });
            for (let i = 0; i < 16; i++) {
                const b = new THREE.Mesh(new THREE.SphereGeometry(0.0028, 8, 8), bubMat);
                const ang = Math.random() * Math.PI * 2;
                const r = 0.012 + Math.random() * 0.034;
                b.position.set(
                    Math.cos(ang) * r,
                    beakerBaseY + 0.008 + Math.random() * (waterH - 0.012),
                    Math.sin(ang) * r
                );
                b.userData = {
                    speed: 0.065 + Math.random() * 0.07,
                    minY: beakerBaseY + 0.008,
                    maxY: beakerBaseY + waterH,
                };
                b.visible = false;
                bathGroup.add(b);
                bubbles.push(b);
            }
        }

        // Rising steam/vapour wisps (60 °C & 100 °C)
        const steamPuffs = [];
        if (cfg.hasVapour) {
            const puffCount = cfg.hasBoil ? 10 : 6;
            for (let i = 0; i < puffCount; i++) {
                const puffMat = new THREE.MeshBasicMaterial({
                    color: 0xffffff,
                    transparent: true,
                    opacity: 0.0,
                    depthWrite: false,
                });
                const puff = new THREE.Mesh(
                    new THREE.SphereGeometry(cfg.hasBoil ? 0.018 : 0.013, 10, 10),
                    puffMat
                );
                const ang = (i / puffCount) * Math.PI * 2;
                puff.position.set(
                    Math.cos(ang) * 0.02,
                    beakerBaseY + bH + i * 0.014,
                    Math.sin(ang) * 0.02
                );
                puff.userData = {
                    phase: i / puffCount,
                    baseY: beakerBaseY + bH,
                    maxRise: cfg.hasBoil ? 0.14 : 0.09,
                    radius: 0.014 + (i % 3) * 0.007,
                    ang,
                    maxOpacity: cfg.hasBoil ? 0.34 : 0.2,
                };
                bathGroup.add(puff);
                steamPuffs.push(puff);
            }
        }

        // Test tube immersed in water bath
        const tube = createTestTube(cfg.bandHex, 0.013, 0.155);
        tube.group.position.set(-0.012, beakerBaseY + 0.018, 0.0);
        tube.group.rotation.z = 0.07;
        bathGroup.add(tube.group);

        // Compute world-space mouth coordinates for pipette targeting
        const mouthWorldPos = new THREE.Vector3(
            cfg.x - 0.024,
            BENCH_Y + beakerBaseY + 0.018 + 0.168,
            cfg.z
        );
        allTubes[cfg.key] = { ...tube, mouthWorldPos, key: cfg.key };

        // Animated Mercury Thermometer immersed on opposite side of beaker
        const thermo = createThermometer(0.185);
        thermo.group.position.set(0.024, beakerBaseY + 0.016, -0.008);
        thermo.group.rotation.z = -0.14;
        bathGroup.add(thermo.group);

        // Front Bench Label Plaque
        const plaqueTex = createLabelTexture(cfg.title, cfg.sub, cfg.accent);
        const plaque = new THREE.Mesh(
            new THREE.PlaneGeometry(0.115, 0.056),
            new THREE.MeshStandardMaterial({ map: plaqueTex, roughness: 0.6 })
        );
        plaque.position.set(0, 0.028, 0.095);
        plaque.rotation.x = -0.35;
        bathGroup.add(plaque);

        baths[cfg.key] = {
            group: bathGroup,
            thermo,
            iceCubes,
            bubbles,
            steamPuffs,
            ledMat,
            burnerFlame,
            burnerLight,
            cfg,
        };
    });

    // =========================================================================
    // ZONE 2: 3-SLOT WOODEN pH TEST-TUBE RACK & BUFFER VIALS (Right-Back)
    // =========================================================================
    const rackX = 0.42;
    const rackZ = -0.14;
    const rackGroup = new THREE.Group();
    rackGroup.position.set(rackX, BENCH_Y, rackZ);
    scene.add(rackGroup);

    const rackBase = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.014, 0.076), woodMat);
    rackBase.position.y = 0.007;
    rackBase.castShadow = true;
    rackBase.receiveShadow = true;
    rackGroup.add(rackBase);

    const rackTop = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.012, 0.072), woodMat);
    rackTop.position.y = 0.092;
    rackTop.castShadow = true;
    rackGroup.add(rackTop);

    [-0.105, 0.105].forEach((px) => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.092, 12), woodMat);
        post.position.set(px, 0.048, 0);
        post.castShadow = true;
        rackGroup.add(post);
    });

    const rackPlaqueTex = createLabelTexture('pH SERIES (37 °C)', 'HCl • H₂O • Na₂CO₃', '#7e22ce');
    const rackPlaque = new THREE.Mesh(
        new THREE.PlaneGeometry(0.16, 0.046),
        new THREE.MeshStandardMaterial({ map: rackPlaqueTex, roughness: 0.65 })
    );
    rackPlaque.position.set(0, 0.026, 0.044);
    rackPlaque.rotation.x = -0.25;
    rackGroup.add(rackPlaque);

    const phTubeDefs = [
        { key: 'P2', localX: -0.068, bandHex: 0xdc2626, stripHex: 0xef4444 },
        { key: 'P7', localX: 0.0, bandHex: 0x15803d, stripHex: 0x22c55e },
        { key: 'P10', localX: 0.068, bandHex: 0x7e22ce, stripHex: 0x9333ea },
    ];

    phTubeDefs.forEach((def) => {
        const tube = createTestTube(def.bandHex, 0.013, 0.155);
        tube.group.position.set(def.localX, 0.016, 0);
        rackGroup.add(tube.group);

        // Colour-coded pH indicator strip on the rack rail
        const strip = new THREE.Mesh(
            new THREE.BoxGeometry(0.014, 0.028, 0.003),
            new THREE.MeshStandardMaterial({ color: def.stripHex, roughness: 0.7 })
        );
        strip.position.set(def.localX, 0.088, 0.038);
        rackGroup.add(strip);

        const mouthWorldPos = new THREE.Vector3(
            rackX + def.localX,
            BENCH_Y + 0.016 + 0.168,
            rackZ
        );
        allTubes[def.key] = { ...tube, mouthWorldPos, key: def.key };
    });

    // Matching Buffer Vials directly behind the pH rack
    const reagentBottles = {
        HCl: createReagentBottle({
            x: 0.34,
            z: -0.29,
            radius: 0.024,
            height: 0.075,
            liquidHex: 0xfee2e2,
            liquidOpacity: 0.5,
            capHex: 0xdc2626,
            title: 'pH 2',
            subtitle: '0.1M HCl',
            accent: '#dc2626',
        }),
        H2O: createReagentBottle({
            x: 0.42,
            z: -0.29,
            radius: 0.024,
            height: 0.075,
            liquidHex: 0xe0f2fe,
            liquidOpacity: 0.45,
            capHex: 0x15803d,
            title: 'pH 7',
            subtitle: 'H₂O',
            accent: '#15803d',
        }),
        Na2CO3: createReagentBottle({
            x: 0.5,
            z: -0.29,
            radius: 0.024,
            height: 0.075,
            liquidHex: 0xf3e8ff,
            liquidOpacity: 0.5,
            capHex: 0x7e22ce,
            title: 'pH 10',
            subtitle: 'Na₂CO₃',
            accent: '#7e22ce',
        }),
        // Main stock bottles on Front-Left
        STARCH: createReagentBottle({
            x: -0.62,
            z: 0.14,
            radius: 0.036,
            height: 0.108,
            liquidHex: 0xf6f3e8,
            liquidOpacity: 0.88,
            capHex: 0x0f5257,
            title: '1% STARCH',
            subtitle: 'SUBSTRATE',
            accent: '#0f5257',
        }),
        AMYLASE: createReagentBottle({
            x: -0.49,
            z: 0.14,
            radius: 0.034,
            height: 0.102,
            liquidHex: 0xfef3c7,
            liquidOpacity: 0.72,
            amber: true,
            capHex: 0xbe185d,
            title: 'AMYLASE',
            subtitle: '1% ENZYME',
            accent: '#be185d',
        }),
        IODINE: createReagentBottle({
            x: -0.36,
            z: 0.16,
            radius: 0.026,
            height: 0.082,
            liquidHex: 0xb45309,
            liquidOpacity: 0.9,
            amber: true,
            capHex: 0x78350f,
            title: 'IODINE',
            subtitle: 'IKI REAGENT',
            accent: '#b45309',
        }),
    };

    // =========================================================================
    // ZONE 3: 22-WELL GLAZED PORCELAIN SPOTTING TILE (Front-Center)
    // =========================================================================
    const tileX = 0.03;
    const tileZ = 0.17;
    const tileW = 0.48;
    const tileH = 0.016;
    const tileD = 0.24;

    const tileGroup = new THREE.Group();
    tileGroup.position.set(tileX, BENCH_Y, tileZ);
    scene.add(tileGroup);

    const tileTopTex = createSpottingTileTexture();
    const ceramicSideMat = new THREE.MeshStandardMaterial({
        color: 0xf1f5f9,
        roughness: 0.18,
        metalness: 0.04,
    });
    const tileMaterials = [
        ceramicSideMat,
        ceramicSideMat,
        new THREE.MeshStandardMaterial({ map: tileTopTex, roughness: 0.15, metalness: 0.02 }),
        ceramicSideMat,
        ceramicSideMat,
        ceramicSideMat,
    ];
    const tileSlab = new THREE.Mesh(new THREE.BoxGeometry(tileW, tileH, tileD), tileMaterials);
    tileSlab.position.y = tileH / 2;
    tileSlab.castShadow = true;
    tileSlab.receiveShadow = true;
    tileGroup.add(tileSlab);

    // Build all 22 wells aligned pixel-perfectly with createSpottingTileTexture()
    const wellsMap = {};
    const activeRipples = [];

    function createWellAtPixel(key, idx, px, py) {
        const lx = (px / 1024 - 0.5) * tileW;
        const lz = (py / 512 - 0.5) * tileD;

        const rim = new THREE.Mesh(
            new THREE.TorusGeometry(0.0155, 0.0018, 10, 24),
            new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2 })
        );
        rim.rotation.x = Math.PI / 2;
        rim.position.set(lx, tileH + 0.0005, lz);
        tileGroup.add(rim);

        const liquidMat = new THREE.MeshPhysicalMaterial({
            color: 0xc97b18,
            roughness: 0.12,
            metalness: 0.04,
            clearcoat: 0.8,
        });
        const liquidMesh = new THREE.Mesh(new THREE.CircleGeometry(0.0145, 24), liquidMat);
        liquidMesh.rotation.x = -Math.PI / 2;
        liquidMesh.position.set(lx, tileH + 0.0012, lz);
        tileGroup.add(liquidMesh);

        const rippleMat = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0,
            side: THREE.DoubleSide,
        });
        const rippleRing = new THREE.Mesh(new THREE.RingGeometry(0.003, 0.0052, 24), rippleMat);
        rippleRing.rotation.x = -Math.PI / 2;
        rippleRing.position.set(lx, tileH + 0.002, lz);
        tileGroup.add(rippleRing);

        const worldPos = new THREE.Vector3(tileX + lx, BENCH_Y + tileH + 0.002, tileZ + lz);

        if (!wellsMap[key]) wellsMap[key] = [];
        wellsMap[key][idx] = {
            liquidMesh,
            liquidMat,
            rippleRing,
            rippleMat,
            worldPos,
            targetColor: new THREE.Color(0xc97b18),
        };
    }

    // 4x4 Temperature Grid
    const tempKeys = ['T0', 'T37', 'T60', 'T100'];
    tempKeys.forEach((key, r) => {
        const py = 148 + r * 96;
        for (let c = 0; c < 4; c++) {
            createWellAtPixel(key, c, 195 + c * 120, py);
        }
    });

    // 3x2 pH Grid
    const phKeys = ['P2', 'P7', 'P10'];
    phKeys.forEach((key, r) => {
        const py = 170 + r * 116;
        for (let c = 0; c < 2; c++) {
            createWellAtPixel(key, c, 795 + c * 135, py);
        }
    });

    function triggerWellRipple(key, idx) {
        const well = wellsMap[key]?.[idx];
        if (!well) return;
        activeRipples.push({ well, age: 0, duration: 0.65 });
    }

    // =========================================================================
    // ZONE 4: 3D BENCH DIGITAL STOPWATCH (Front-Right)
    // =========================================================================
    const stopwatchScreen = createStopwatchScreen();
    const swGroup = new THREE.Group();
    swGroup.position.set(0.45, BENCH_Y, 0.19);
    swGroup.rotation.y = -0.32;
    scene.add(swGroup);

    const swBody = new THREE.Mesh(
        new THREE.BoxGeometry(0.115, 0.075, 0.068),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.2 })
    );
    swBody.position.y = 0.0375;
    swBody.castShadow = true;
    swGroup.add(swBody);

    const swFace = new THREE.Mesh(
        new THREE.PlaneGeometry(0.098, 0.06),
        new THREE.MeshBasicMaterial({ map: stopwatchScreen.texture })
    );
    swFace.position.set(0, 0.044, 0.035);
    swFace.rotation.x = -0.22;
    swGroup.add(swFace);

    [
        { x: -0.025, col: 0x10b981 },
        { x: 0.025, col: 0xef4444 },
    ].forEach((b) => {
        const btn = new THREE.Mesh(
            new THREE.CylinderGeometry(0.008, 0.008, 0.008, 16),
            new THREE.MeshStandardMaterial({ color: b.col, roughness: 0.35 })
        );
        btn.position.set(b.x, 0.078, 0.008);
        swGroup.add(btn);
    });

    // =========================================================================
    // ZONE 5: HARDWOOD ENZYME KINETICS EASEL BOARD (Back-Right)
    // =========================================================================
    const kineticsBoard = createKineticsBoardCanvas();
    const easelGroup = new THREE.Group();
    easelGroup.position.set(0.76, BENCH_Y, 0.02);
    easelGroup.rotation.y = -0.52;
    scene.add(easelGroup);

    // Wooden A-frame stand
    [-0.17, 0.17].forEach((lx) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.42, 0.016), woodMat);
        leg.position.set(lx, 0.2, 0.02);
        leg.rotation.x = -0.14;
        leg.castShadow = true;
        easelGroup.add(leg);
    });
    const backLeg = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.4, 0.016), woodMat);
    backLeg.position.set(0, 0.19, -0.09);
    backLeg.rotation.x = 0.32;
    easelGroup.add(backLeg);

    const ledge = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.014, 0.032), woodMat);
    ledge.position.set(0, 0.075, 0.032);
    easelGroup.add(ledge);

    const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.35, 0.014), woodMat);
    boardFrame.position.set(0, 0.25, 0.014);
    boardFrame.rotation.x = -0.14;
    boardFrame.castShadow = true;
    easelGroup.add(boardFrame);

    const boardCanvasMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(0.465, 0.325),
        new THREE.MeshBasicMaterial({ map: kineticsBoard.texture })
    );
    boardCanvasMesh.position.set(0, 0.25, 0.022);
    boardCanvasMesh.rotation.x = -0.14;
    easelGroup.add(boardCanvasMesh);

    // =========================================================================
    // ZONE 6: ANIMATED TRANSFER PIPETTE & DROPLET MESH (Used by fx.js)
    // =========================================================================
    const pipetteGroup = new THREE.Group();
    const pipetteHomePos = new THREE.Vector3(-0.32, BENCH_Y + 0.16, 0.02);
    pipetteGroup.position.copy(pipetteHomePos);
    scene.add(pipetteGroup);

    // Origin of pipetteGroup is the tip (y = 0) so positioning over wells/tubes is exact
    const tipMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0032, 0.0011, 0.032, 14),
        glassMat
    );
    tipMesh.position.y = 0.016;
    pipetteGroup.add(tipMesh);

    const barrelMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0046, 0.0032, 0.085, 16),
        glassMat
    );
    barrelMesh.position.y = 0.074;
    pipetteGroup.add(barrelMesh);

    const pipetteLiqMat = new THREE.MeshPhysicalMaterial({
        color: 0xf4f1e6,
        transparent: true,
        opacity: 0.88,
        roughness: 0.12,
    });
    const pipetteLiqGeo = new THREE.CylinderGeometry(0.0036, 0.0022, 1, 14);
    pipetteLiqGeo.translate(0, 0.5, 0);
    const pipetteLiquid = new THREE.Mesh(pipetteLiqGeo, pipetteLiqMat);
    pipetteLiquid.position.y = 0.006;
    pipetteLiquid.scale.y = 0.0001;
    pipetteLiquid.visible = false;
    pipetteGroup.add(pipetteLiquid);

    const bulbMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.011, 16, 16),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.65 })
    );
    bulbMesh.scale.set(0.85, 1.45, 0.85);
    bulbMesh.position.y = 0.132;
    pipetteGroup.add(bulbMesh);

    // Reusable falling droplet mesh
    const dropMat = new THREE.MeshPhysicalMaterial({
        color: 0xf4f1e6,
        transparent: true,
        opacity: 0.9,
        roughness: 0.08,
    });
    const dropMesh = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 12, 12), dropMat);
    dropMesh.scale.set(0.85, 1.35, 0.85);
    dropMesh.visible = false;
    scene.add(dropMesh);

    // =========================================================================
    // CAMERA PRESETS & SMOOTH TRANSITIONS
    // =========================================================================
    const cameraPresets = {
        bench: {
            pos: new THREE.Vector3(0.02, 1.32, 1.72),
            target: new THREE.Vector3(0.02, 0.66, -0.02),
        },
        baths: {
            pos: new THREE.Vector3(-0.26, 1.08, 0.66),
            target: new THREE.Vector3(-0.26, 0.66, -0.18),
        },
        tile: {
            pos: new THREE.Vector3(0.03, 1.06, 0.68),
            target: new THREE.Vector3(0.03, 0.52, 0.17),
        },
        phRack: {
            pos: new THREE.Vector3(0.42, 0.98, 0.42),
            target: new THREE.Vector3(0.42, 0.63, -0.16),
        },
        board: {
            pos: new THREE.Vector3(0.46, 0.96, 0.64),
            target: new THREE.Vector3(0.76, 0.74, 0.02),
        },
    };

    let camTween = null;
    function setCameraPreset(presetId) {
        const preset = cameraPresets[presetId] || cameraPresets.bench;
        camTween = {
            startPos: camera.position.clone(),
            endPos: preset.pos.clone(),
            startTarget: controls.target.clone(),
            endTarget: preset.target.clone(),
            startTime: performance.now(),
            duration: 750,
        };
    }

    // Cancel camera preset lerp if the student grabs orbit controls
    controls.addEventListener('start', () => {
        camTween = null;
    });

    // =========================================================================
    // 3D FLOATING APPARATUS LABELS
    // =========================================================================
    const labelAnchors = [
        { title: '0 °C Ice Bath', sub: 'Inactive Enzyme', pos: new THREE.Vector3(-0.6, 0.78, -0.18) },
        { title: '37 °C Optimum Bath', sub: 'Peak Rate (2 min)', pos: new THREE.Vector3(-0.38, 0.8, -0.18) },
        { title: '60 °C Hot Bath', sub: 'Partial Denaturation', pos: new THREE.Vector3(-0.16, 0.8, -0.18) },
        { title: '100 °C Boiling Bath', sub: 'Bunsen Burner', pos: new THREE.Vector3(0.08, 0.88, -0.18) },
        { title: 'pH Test-Tube Rack', sub: 'pH 2 • pH 7 • pH 10', pos: new THREE.Vector3(0.42, 0.79, -0.14) },
        { title: '22-Well Spotting Tile', sub: 'Iodine (IKI) Assay', pos: new THREE.Vector3(0.03, 0.58, 0.17) },
        { title: '1% Starch & Amylase', sub: 'Substrate & Enzyme', pos: new THREE.Vector3(-0.55, 0.72, 0.14) },
        { title: 'Kinetics Easel Board', sub: 'Rate (1/t) Curves', pos: new THREE.Vector3(0.76, 0.96, 0.02) },
    ];

    let labelsLayer = null;
    let labelsVisible = true;
    let labelEls = [];

    function attachLabelsContainer(el) {
        labelsLayer = el;
        if (!labelsLayer) return;
        labelsLayer.innerHTML = '';
        labelEls = labelAnchors.map((a) => {
            const div = document.createElement('div');
            div.className = 'lab-3d-label';
            div.innerHTML = `<strong>${a.title}</strong><span>${a.sub}</span>`;
            labelsLayer.appendChild(div);
            return { div, pos: a.pos };
        });
    }

    function setLabelsVisible(visible) {
        labelsVisible = Boolean(visible);
        if (labelsLayer) labelsLayer.style.display = labelsVisible ? 'block' : 'none';
    }

    const projVec = new THREE.Vector3();
    function updateLabels() {
        if (!labelsLayer || !labelsVisible || !labelEls.length) return;
        const w = renderer.domElement.clientWidth;
        const h = renderer.domElement.clientHeight;
        for (const item of labelEls) {
            projVec.copy(item.pos).project(camera);
            if (projVec.z > 1) {
                item.div.style.opacity = '0';
                continue;
            }
            const sx = (projVec.x * 0.5 + 0.5) * w;
            const sy = (-projVec.y * 0.5 + 0.5) * h;
            item.div.style.opacity = '1';
            item.div.style.transform = `translate(-50%, -100%) translate(${sx}px, ${sy}px)`;
        }
    }

    // =========================================================================
    // STATE SYNCHRONIZATION (Called by LabShell / ExperimentState)
    // =========================================================================
    let latestSnapshot = null;

    function syncWithState(snap) {
        if (!snap) return;
        latestSnapshot = snap;

        // 1. Update all 7 test tube liquid levels & starch clarity
        const milkyCol = new THREE.Color(0xf6f3e6);
        const clearCol = new THREE.Color(0xeef6fb);
        Object.keys(allTubes).forEach((key) => {
            const tube = allTubes[key];
            const vol = snap.tubeVolumes?.[key] || 0;
            const hydro = snap.tubeHydrolysis?.[key] || 0;
            if (vol <= 0.05) {
                tube.liquidMesh.visible = false;
                tube.meniscusMesh.visible = false;
            } else {
                const frac = Math.min(1, vol / 8.5);
                const liqH = Math.max(0.008, frac * tube.maxLiqH);
                tube.liquidMesh.visible = true;
                tube.liquidMesh.scale.y = liqH;
                tube.liquidMat.color.copy(milkyCol).lerp(clearCol, hydro);
                tube.liquidMat.opacity = 0.84 - hydro * 0.36;

                tube.meniscusMesh.visible = true;
                tube.meniscusMesh.position.y = tube.radius * 0.85 + liqH;
            }
        });

        // 2. Update 4 thermal water baths (thermometers, burner flame, LEDs)
        Object.keys(baths).forEach((key) => {
            const bath = baths[key];
            const temp = snap.bathTemps?.[key] ?? 24.0;
            const norm = THREE.MathUtils.clamp((temp + 5) / 115, 0.05, 0.98);
            bath.thermo.mercuryMesh.scale.y = norm * bath.thermo.maxMercuryH;

            if (bath.ledMat) {
                bath.ledMat.emissiveIntensity = snap.bathsEquilibrated ? 1.4 : 0.25;
            }
            if (bath.burnerFlame) {
                bath.burnerFlame.visible = Boolean(snap.burnerLit);
            }
            if (bath.burnerLight) {
                bath.burnerLight.intensity = snap.burnerLit ? 0.95 : 0;
            }
        });

        // 3. Update 22 spotting tile well target colours
        if (snap.wells) {
            Object.keys(snap.wells).forEach((key) => {
                const list = snap.wells[key];
                list.forEach((wState, idx) => {
                    const well = wellsMap[key]?.[idx];
                    if (well) well.targetColor.setHex(wState.color);
                });
            });
        }

        // 4. Redraw 3D Bench Stopwatch & Kinetics Graph Board
        stopwatchScreen.draw(snap);
        kineticsBoard.draw(snap);
    }

    // =========================================================================
    // MAIN RENDER LOOP (Continuous Ambient & Physics Micro-Animations)
    // =========================================================================
    let rafId = null;
    let lastNow = performance.now();

    function animate(now) {
        rafId = requestAnimationFrame(animate);
        const dt = Math.min(0.05, (now - lastNow) / 1000);
        lastNow = now;
        const tSec = now * 0.001;

        // Smooth camera preset transitions
        if (camTween) {
            const u = Math.min(1, (now - camTween.startTime) / camTween.duration);
            const ease = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
            camera.position.lerpVectors(camTween.startPos, camTween.endPos, ease);
            controls.target.lerpVectors(camTween.startTarget, camTween.endTarget, ease);
            if (u >= 1) camTween = null;
        }

        // Bobbing ice cubes in 0 °C bath
        baths.T0.iceCubes.forEach((cube) => {
            cube.position.y = cube.userData.baseY + Math.sin(tSec * 1.8 + cube.userData.phase) * 0.0022;
            cube.rotation.y += dt * 0.14;
        });

        // Bunsen burner flame flicker & boiling bubbles in 100 °C bath
        const t100 = latestSnapshot?.bathTemps?.T100 ?? 24;
        if (baths.T100.burnerFlame?.visible) {
            const flick = 1 + Math.sin(tSec * 28) * 0.08 + Math.cos(tSec * 41) * 0.05;
            baths.T100.burnerFlame.scale.set(1 + (flick - 1) * 0.4, flick, 1 + (flick - 1) * 0.4);
            if (baths.T100.burnerLight) {
                baths.T100.burnerLight.intensity = 0.85 + Math.sin(tSec * 24) * 0.18;
            }
        }

        const boilIntensity = THREE.MathUtils.clamp((t100 - 78) / 22, 0, 1);
        baths.T100.bubbles.forEach((b) => {
            b.visible = boilIntensity > 0.08;
            if (!b.visible) return;
            b.position.y += b.userData.speed * (0.4 + boilIntensity * 0.9) * dt;
            if (b.position.y > b.userData.maxY) {
                b.position.y = b.userData.minY;
            }
        });

        // Gentle rising steam/vapour over 60 °C & 100 °C baths
        [
            { bath: baths.T60, temp: latestSnapshot?.bathTemps?.T60 ?? 24, thresh: 42 },
            { bath: baths.T100, temp: t100, thresh: 55 },
        ].forEach(({ bath, temp, thresh }) => {
            const vFactor = THREE.MathUtils.clamp((temp - thresh) / 40, 0, 1);
            bath.steamPuffs.forEach((p) => {
                const cycle = (tSec * 0.35 + p.userData.phase) % 1;
                p.position.y = p.userData.baseY + cycle * p.userData.maxRise;
                p.position.x = Math.cos(p.userData.ang + cycle * 2.1) * p.userData.radius * (1 + cycle);
                p.position.z = Math.sin(p.userData.ang + cycle * 2.1) * p.userData.radius * (1 + cycle);
                const s = 0.7 + cycle * 1.1;
                p.scale.setScalar(s);
                p.material.opacity = Math.sin(cycle * Math.PI) * p.userData.maxOpacity * vFactor;
            });
        });

        // Smooth spotting tile well colour transitions
        Object.values(wellsMap).forEach((row) => {
            row.forEach((well) => {
                well.liquidMat.color.lerp(well.targetColor, Math.min(1, dt * 6.5));
            });
        });

        // Expanding well splash ripples
        for (let i = activeRipples.length - 1; i >= 0; i--) {
            const r = activeRipples[i];
            r.age += dt;
            const u = r.age / r.duration;
            if (u >= 1) {
                r.well.rippleMat.opacity = 0;
                r.well.rippleRing.scale.setScalar(1);
                activeRipples.splice(i, 1);
            } else {
                r.well.rippleRing.scale.setScalar(1 + u * 2.6);
                r.well.rippleMat.opacity = (1 - u) * 0.65;
            }
        }

        controls.update();
        updateLabels();
        renderer.render(scene, camera);
    }

    rafId = requestAnimationFrame(animate);

    function handleResize() {
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight - 60;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
    }
    window.addEventListener('resize', handleResize);

    function dispose() {
        if (rafId) cancelAnimationFrame(rafId);
        window.removeEventListener('resize', handleResize);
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
        setCameraPreset,
        syncWithState,
        attachLabelsContainer,
        setLabelsVisible,
        handleResize,
        resize: handleResize,
        dispose,
        triggerWellRipple,
        apparatus: {
            allTubes,
            baths,
            wellsMap,
            reagentBottles,
            pipetteGroup,
            pipetteHomePos,
            pipetteLiquid,
            pipetteLiqMat,
            bulbMesh,
            dropMesh,
            dropMat,
            stopwatchScreen,
            kineticsBoard,
        },
    };
}

export default createLabScene;