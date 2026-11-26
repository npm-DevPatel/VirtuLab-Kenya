import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildLabRoomAndBench } from '../shared/labEnvironment.js';

const BENCH_Y = 0.5; // Top surface of shared labEnvironment.js workbench

// High-Resolution Procedural Analogue Meter Dial Face (Ammeter or Voltmeter)
function createMeterDialTexture({ symbol, unit, maxVal, majorSteps, minorPerMajor, accentColor }) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 384;
    const ctx = canvas.getContext('2d');

    // Off-white vintage instrument dial background
    ctx.fillStyle = '#fdfcf7';
    ctx.fillRect(0, 0, 512, 384);

    // Subtle recessed inner frame
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 496, 368);

    const cx = 256;
    const cy = 325;
    const rOuter = 232;
    const rMirror = 192;
    const startDeg = -52;
    const endDeg = 52;
    const totalSpanDeg = endDeg - startDeg;

    // Anti-parallax silver mirror arc
    ctx.beginPath();
    ctx.arc(
        cx,
        cy,
        rMirror,
        ((-90 + startDeg) * Math.PI) / 180,
        ((-90 + endDeg) * Math.PI) / 180
    );
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 14;
    ctx.stroke();

    // Main black graduated arc
    ctx.beginPath();
    ctx.arc(
        cx,
        cy,
        rOuter,
        ((-90 + startDeg) * Math.PI) / 180,
        ((-90 + endDeg) * Math.PI) / 180
    );
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // Minor and Major Tick Marks
    const totalMinor = majorSteps * minorPerMajor;
    for (let i = 0; i <= totalMinor; i++) {
        const frac = i / totalMinor;
        const angle = ((-90 + startDeg + frac * totalSpanDeg) * Math.PI) / 180;
        const isMajor = i % minorPerMajor === 0;
        const isMid = !isMajor && minorPerMajor % 2 === 0 && i % (minorPerMajor / 2) === 0;

        const r1 = rOuter;
        const r2 = isMajor ? rOuter - 26 : isMid ? rOuter - 18 : rOuter - 11;

        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(angle) * r1, cy + Math.sin(angle) * r1);
        ctx.lineTo(cx + Math.cos(angle) * r2, cy + Math.sin(angle) * r2);
        ctx.strokeStyle = isMajor ? '#0f172a' : '#475569';
        ctx.lineWidth = isMajor ? 4 : 2;
        ctx.stroke();

        if (isMajor) {
            const val = (frac * maxVal).toFixed(maxVal <= 2 ? 1 : 0);
            const rText = rOuter + 28;
            ctx.fillStyle = '#0f172a';
            ctx.font = 'bold 26px "IBM Plex Mono", monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(val, cx + Math.cos(angle) * rText, cy + Math.sin(angle) * rText);
        }
    }

    // Center Symbol ("A" or "V")
    ctx.fillStyle = accentColor;
    ctx.font = 'bold 64px "IBM Plex Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(symbol, cx, 215);

    // Sub-label (DC Range)
    ctx.fillStyle = '#475569';
    ctx.font = '600 18px "IBM Plex Mono", monospace';
    ctx.fillText(`DC ${unit}  •  CLASS 1.5`, cx, 260);

    // DC Symbol line (solid over dashed)
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(cx - 28, 276, 56, 3);
    for (let d = 0; d < 4; d++) {
        ctx.fillRect(cx - 28 + d * 16, 283, 10, 3);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 4;
    return tex;
}

// Dry Cell Jacket Label ("1.5V SIZE D DRY CELL")
function createDryCellTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    // Metallic dark charcoal & crimson battery sleeve
    ctx.fillStyle = '#18181b';
    ctx.fillRect(0, 0, 512, 256);

    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(0, 0, 170, 256);

    // Gold accent bands
    ctx.fillStyle = '#eab308';
    ctx.fillRect(166, 0, 12, 256);
    ctx.fillRect(0, 18, 512, 6);
    ctx.fillRect(0, 232, 512, 6);

    // Polarity & specs
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 46px "IBM Plex Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('+', 82, 144);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 34px "IBM Plex Sans", sans-serif';
    ctx.fillText('1.5 V DRY CELL', 340, 114);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 22px "IBM Plex Mono", monospace';
    ctx.fillText('HEAVY DUTY  •  r ≈ 0.5 Ω', 340, 158);

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 4;
    return tex;
}

// Coiled Nichrome Resistance Wire Texture for Rheostat Barrel
function createNichromeCoilTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#475569';
    ctx.fillRect(0, 0, 512, 128);

    for (let x = 0; x < 512; x += 6) {
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(x, 0, 2.5, 128);
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(x + 3.5, 0, 2.0, 128);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 1);
    return tex;
}

// Live 3D V-I Characteristic Plotter Screen Renderer
function drawPlotterCanvas(ctx, w, h, snap) {
    // Deep instrument panel background
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);

    // Top Header Strip
    ctx.fillStyle = '#0f5257';
    ctx.fillRect(0, 0, w, 58);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px "IBM Plex Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('V–I CHARACTERISTIC LOGGER', 18, 36);

    // Switch Status Pill
    const swText = !snap?.circuitWired
        ? 'UNWIRED'
        : snap.switchClosed
            ? 'SWITCH: CLOSED'
            : 'SWITCH: OPEN';
    ctx.fillStyle = snap?.switchClosed ? '#10b981' : '#f59e0b';
    ctx.fillRect(w - 178, 13, 162, 32);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 16px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(swText, w - 97, 35);

    // Live Digital Readouts Strip
    const V = snap?.voltageV ?? 0;
    const I = snap?.currentA ?? 0;
    const R = snap?.externalR ?? 14.0;

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(14, 68, w - 28, 58);

    ctx.textAlign = 'left';
    ctx.font = '600 14px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('VOLTMETER (V)', 28, 88);
    ctx.fillText('AMMETER (I)', 210, 88);
    ctx.fillText('RHEOSTAT (R)', 375, 88);

    ctx.font = 'bold 26px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(`${V.toFixed(2)} V`, 28, 117);
    ctx.fillStyle = '#fbbf24';
    ctx.fillText(`${I.toFixed(2)} A`, 210, 117);
    ctx.fillStyle = '#a7f3d0';
    ctx.fillText(`${R.toFixed(2)} Ω`, 375, 117);

    // Graph Plot Area: V (1.6 V .. 3.2 V) vs I (0.0 A .. 1.2 A)
    const gx = 74;
    const gy = 148;
    const gw = w - 102;
    const gh = 224;

    ctx.fillStyle = '#111827';
    ctx.fillRect(gx, gy, gw, gh);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.strokeRect(gx, gy, gw, gh);

    const mapX = (iVal) => gx + (iVal / 1.2) * gw;
    const mapY = (vVal) => gy + gh - ((vVal - 1.6) / 1.6) * gh;

    // Gridlines & Axis Labels
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1;
    ctx.font = '500 13px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#94a3b8';

    [1.6, 2.0, 2.4, 2.8, 3.2].forEach((vTick) => {
        const py = mapY(vTick);
        ctx.beginPath();
        ctx.moveTo(gx, py);
        ctx.lineTo(gx + gw, py);
        ctx.stroke();

        ctx.textAlign = 'right';
        ctx.fillText(vTick.toFixed(1), gx - 10, py + 4);
    });

    [0.0, 0.2, 0.4, 0.6, 0.8, 1.0, 1.2].forEach((iTick) => {
        const px = mapX(iTick);
        ctx.beginPath();
        ctx.moveTo(px, gy);
        ctx.lineTo(px, gy + gh);
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.fillText(iTick.toFixed(1), px, gy + gh + 18);
    });

    // Axis Titles
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 14px "IBM Plex Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Current I (A)', gx + gw / 2, gy + gh + 38);

    ctx.save();
    ctx.translate(22, gy + gh / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText('Voltage V (V)', 0, 0);
    ctx.restore();

    // Open-Circuit EMF Marker at (0.0, 3.00)
    if (snap?.openCircuitMeasured) {
        const ex = mapX(0.0);
        const ey = mapY(3.0);
        ctx.beginPath();
        ctx.arc(ex, ey, 6, 0, Math.PI * 2);
        ctx.fillStyle = '#f43f5e';
        ctx.fill();
        ctx.fillStyle = '#fda4af';
        ctx.font = 'bold 13px "IBM Plex Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText('E = 3.00 V', ex + 10, ey - 4);
    }

    // Animated Best-Fit Line & Gradient Triangle (Step 5 -> 6)
    const prog = snap?.analysisProgress ?? 0;
    if (prog > 0) {
        const lineProg = Math.min(1, prog / 0.55);
        const xStart = mapX(0.0);
        const yStart = mapY(3.0);
        const xEnd = mapX(1.1 * lineProg);
        const yEnd = mapY(3.0 - 1.1 * lineProg);

        ctx.beginPath();
        ctx.moveTo(xStart, yStart);
        ctx.lineTo(xEnd, yEnd);
        ctx.strokeStyle = '#14b8a6';
        ctx.lineWidth = 3.5;
        ctx.stroke();

        if (prog > 0.55) {
            const triAlpha = Math.min(1, (prog - 0.55) / 0.45);
            ctx.save();
            ctx.globalAlpha = triAlpha;
            const x1 = mapX(0.2);
            const y1 = mapY(2.8);
            const x2 = mapX(1.0);
            const y2 = mapY(2.0);

            ctx.setLineDash([6, 5]);
            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x1, y2);
            ctx.lineTo(x2, y2);
            ctx.stroke();
            ctx.setLineDash([]);

            ctx.fillStyle = '#fde047';
            ctx.font = 'bold 14px "IBM Plex Mono", monospace';
            ctx.textAlign = 'left';
            ctx.fillText('ΔV = −0.80 V', x1 + 8, (y1 + y2) / 2);
            ctx.fillText('ΔI = 0.80 A', (x1 + x2) / 2 - 42, y2 + 18);

            // Final Result Banner inside graph
            ctx.fillStyle = 'rgba(15, 82, 87, 0.92)';
            ctx.fillRect(gx + gw - 196, gy + 12, 184, 54);
            ctx.strokeStyle = '#2dd4bf';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(gx + gw - 196, gy + 12, 184, 54);

            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 15px "IBM Plex Mono", monospace';
            ctx.fillText('E = 3.00 V', gx + gw - 184, gy + 34);
            ctx.fillStyle = '#5eead4';
            ctx.fillText('r = −slope = 1.00 Ω', gx + gw - 184, gy + 56);
            ctx.restore();
        }
    }

    // Logged (I, V) Scatter Points
    const pts = snap?.readings || [];
    pts.forEach((pt) => {
        const px = mapX(pt.I);
        const py = mapY(pt.V);

        ctx.beginPath();
        ctx.arc(px, py, 6.5, 0, Math.PI * 2);
        ctx.fillStyle = '#38bdf8';
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = '#e0f2fe';
        ctx.font = '600 12px "IBM Plex Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`(${pt.I.toFixed(1)}, ${pt.V.toFixed(1)})`, px + 8, py - 8);
    });
}

export function createLabScene(container) {
    // 1. Scene, Camera & Renderer
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xe8eef3);

    const width = container.clientWidth || window.innerWidth - 360;
    const height = container.clientHeight || window.innerHeight - 54;

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.05, 50);
    camera.position.set(0.02, 1.36, 1.82);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.target.set(0.02, BENCH_Y + 0.14, 0.02);
    controls.minDistance = 0.42;
    controls.maxDistance = 3.2;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.update();

    // 2. Lighting & Shared 4-Walled Kenyan School Laboratory Room
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.86);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xfffdf8, 1.15);
    dirLight.position.set(2.0, 3.6, 2.2);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(2048, 2048);
    dirLight.shadow.camera.near = 0.5;
    dirLight.shadow.camera.far = 12;
    scene.add(dirLight);

    const fillLight = new THREE.DirectionalLight(0xdbeafe, 0.45);
    fillLight.position.set(-2.2, 2.4, -1.6);
    scene.add(fillLight);

    buildLabRoomAndBench(scene);

    // Shared Materials
    const bakeliteMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.36,
        metalness: 0.12,
    });
    const woodMat = new THREE.MeshStandardMaterial({
        color: 0x8b5a2b,
        roughness: 0.58,
        metalness: 0.04,
    });
    const brassMat = new THREE.MeshStandardMaterial({
        color: 0xd4af37,
        roughness: 0.25,
        metalness: 0.88,
    });
    const copperMat = new THREE.MeshStandardMaterial({
        color: 0xb87333,
        roughness: 0.28,
        metalness: 0.86,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.18,
        metalness: 0.92,
    });
    const ceramicMat = new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.48,
        metalness: 0.04,
    });
    const redTermMat = new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        roughness: 0.35,
    });
    const blackTermMat = new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.35,
    });
    const acrylicGlassMat = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        transmission: 0.92,
        transparent: true,
        opacity: 0.32,
        roughness: 0.06,
        ior: 1.49,
        depthWrite: false,
    });

    // Helper: Binding Post Terminal (returns exact world position of wire lug top)
    function createBindingPost(parent, localX, localY, localZ, isPositive) {
        const g = new THREE.Group();
        g.position.set(localX, localY, localZ);
        parent.add(g);

        const washer = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.012, 0.004, 18), brassMat);
        washer.position.y = 0.002;
        g.add(washer);

        const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.022, 14), brassMat);
        stud.position.y = 0.013;
        g.add(stud);

        const knob = new THREE.Mesh(
            new THREE.CylinderGeometry(0.0095, 0.0095, 0.015, 18),
            isPositive ? redTermMat : blackTermMat
        );
        knob.position.y = 0.022;
        knob.castShadow = true;
        g.add(knob);

        parent.updateMatrixWorld(true);
        const tipWorld = new THREE.Vector3(0, 0.026, 0);
        g.localToWorld(tipWorld);
        return tipWorld;
    }

    // ============================================================================
    // 3. DUAL 1.5 V DRY-CELL BATTERY PACK & WOODEN HOLDER (X = -0.48, Z = -0.14)
    // ============================================================================
    const cellGroup = new THREE.Group();
    cellGroup.position.set(-0.48, BENCH_Y, -0.14);
    scene.add(cellGroup);

    const cellHolderBase = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.022, 0.14), woodMat);
    cellHolderBase.position.y = 0.011;
    cellHolderBase.castShadow = true;
    cellHolderBase.receiveShadow = true;
    cellGroup.add(cellHolderBase);

    [-0.088, 0.088].forEach((ex) => {
        const endPlate = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.068, 0.115), brassMat);
        endPlate.position.set(ex, 0.048, 0);
        endPlate.castShadow = true;
        cellGroup.add(endPlate);
    });

    const cellTex = createDryCellTexture();
    const cellJacketMat = new THREE.MeshStandardMaterial({
        map: cellTex,
        roughness: 0.35,
        metalness: 0.25,
    });

    [-0.028, 0.028].forEach((cz) => {
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.023, 0.156, 28), cellJacketMat);
        cyl.rotation.z = Math.PI / 2;
        cyl.position.set(0, 0.046, cz);
        cyl.castShadow = true;
        cellGroup.add(cyl);

        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.008, 16), brassMat);
        cap.rotation.z = Math.PI / 2;
        cap.position.set(0.081, 0.046, cz);
        cellGroup.add(cap);
    });

    // Series bridge strap between Cell 1 and Cell 2
    const seriesStrap = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.004, 0.072), brassMat);
    seriesStrap.position.set(0.088, 0.082, 0);
    cellGroup.add(seriesStrap);

    const cellPosTerm = createBindingPost(cellGroup, 0.095, 0.022, -0.048, true);
    const cellPosTermVolt = createBindingPost(cellGroup, 0.095, 0.022, 0.048, true);
    const cellNegTerm = createBindingPost(cellGroup, -0.095, 0.022, 0.048, false);
    const cellNegTermVolt = createBindingPost(cellGroup, -0.095, 0.022, -0.048, false);

    // ============================================================================
    // 4. SINGLE-POLE KNIFE SWITCH K (X = -0.46, Z = +0.18)
    // ============================================================================
    const switchGroup = new THREE.Group();
    switchGroup.position.set(-0.46, BENCH_Y, 0.18);
    scene.add(switchGroup);

    const switchBase = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.02, 0.095), bakeliteMat);
    switchBase.position.y = 0.01;
    switchBase.castShadow = true;
    switchBase.receiveShadow = true;
    switchGroup.add(switchBase);

    const hingePost = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.032, 0.024), brassMat);
    hingePost.position.set(-0.042, 0.036, 0);
    switchGroup.add(hingePost);

    const jawLeft = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.034, 0.005), brassMat);
    jawLeft.position.set(0.042, 0.037, 0.007);
    switchGroup.add(jawLeft);

    const jawRight = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.034, 0.005), brassMat);
    jawRight.position.set(0.042, 0.037, -0.007);
    switchGroup.add(jawRight);

    const switchBladePivot = new THREE.Group();
    switchBladePivot.position.set(-0.042, 0.044, 0);
    switchBladePivot.rotation.z = 0.92; // Starts open
    switchGroup.add(switchBladePivot);

    const copperBlade = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.012, 0.005), copperMat);
    copperBlade.position.set(0.048, 0, 0);
    copperBlade.castShadow = true;
    switchBladePivot.add(copperBlade);

    const switchHandle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.009, 0.011, 0.044, 16),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3 })
    );
    switchHandle.rotation.z = Math.PI / 2;
    switchHandle.position.set(0.112, 0.003, 0);
    switchHandle.castShadow = true;
    switchBladePivot.add(switchHandle);

    // Subtle Electrical Contact Spark Flash (triggered on closure)
    const sparkMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.014, 12, 10),
        new THREE.MeshBasicMaterial({
            color: 0xfef08a,
            transparent: true,
            opacity: 0.0,
        })
    );
    sparkMesh.position.set(0.042, 0.046, 0);
    switchGroup.add(sparkMesh);

    const sparkLight = new THREE.PointLight(0xfde047, 0, 0.45);
    sparkLight.position.set(0.042, 0.052, 0);
    switchGroup.add(sparkLight);

    const switchLeftTerm = createBindingPost(switchGroup, -0.068, 0.02, 0, false);
    const switchRightTerm = createBindingPost(switchGroup, 0.068, 0.02, 0, false);

    // ============================================================================
    // 5. ANALOGUE BENCH METERS: AMMETER (0–1.5 A) & VOLTMETER (0–5.0 V)
    // ============================================================================
    function createAnalogueMeter({ x, z, symbol, unit, maxVal, majorSteps, minorPerMajor, accentColor }) {
        const meterGroup = new THREE.Group();
        meterGroup.position.set(x, BENCH_Y, z);
        scene.add(meterGroup);

        const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.046, 0.16), bakeliteMat);
        chassis.position.y = 0.023;
        chassis.castShadow = true;
        chassis.receiveShadow = true;
        meterGroup.add(chassis);

        const headGroup = new THREE.Group();
        headGroup.position.set(0, 0.082, -0.018);
        headGroup.rotation.x = -0.45;
        meterGroup.add(headGroup);

        const headBox = new THREE.Mesh(new THREE.BoxGeometry(0.174, 0.132, 0.072), bakeliteMat);
        headBox.castShadow = true;
        headGroup.add(headBox);

        const dialTex = createMeterDialTexture({
            symbol,
            unit,
            maxVal,
            majorSteps,
            minorPerMajor,
            accentColor,
        });
        const dialFace = new THREE.Mesh(
            new THREE.PlaneGeometry(0.15, 0.112),
            new THREE.MeshBasicMaterial({ map: dialTex })
        );
        dialFace.position.z = 0.0372;
        headGroup.add(dialFace);

        // Calibrated 3D Red Pointer Needle (pivot aligns with canvas cx=256, cy=325)
        const needlePivot = new THREE.Group();
        needlePivot.position.set(0, -0.0388, 0.0405);
        needlePivot.rotation.z = THREE.MathUtils.degToRad(52); // 0.00 reading
        headGroup.add(needlePivot);

        const needleShaft = new THREE.Mesh(
            new THREE.BoxGeometry(0.0022, 0.072, 0.0014),
            new THREE.MeshBasicMaterial({ color: 0xdc2626 })
        );
        needleShaft.position.y = 0.036;
        needlePivot.add(needleShaft);

        const pivotCap = new THREE.Mesh(
            new THREE.CylinderGeometry(0.006, 0.006, 0.004, 16),
            bakeliteMat
        );
        pivotCap.rotation.x = Math.PI / 2;
        needlePivot.add(pivotCap);

        const glassPane = new THREE.Mesh(new THREE.PlaneGeometry(0.154, 0.116), acrylicGlassMat);
        glassPane.position.z = 0.0435;
        headGroup.add(glassPane);

        const posTerm = createBindingPost(meterGroup, -0.052, 0.046, 0.058, true);
        const negTerm = createBindingPost(meterGroup, 0.052, 0.046, 0.058, false);

        return { meterGroup, needlePivot, posTerm, negTerm, maxVal };
    }

    const ammeter = createAnalogueMeter({
        x: -0.14,
        z: -0.15,
        symbol: 'A',
        unit: 'AMPERES',
        maxVal: 1.5,
        majorSteps: 5,
        minorPerMajor: 6,
        accentColor: '#d97706',
    });

    const voltmeter = createAnalogueMeter({
        x: 0.16,
        z: -0.15,
        symbol: 'V',
        unit: 'VOLTS',
        maxVal: 5.0,
        majorSteps: 5,
        minorPerMajor: 5,
        accentColor: '#0284c7',
    });

    // ============================================================================
    // 6. TUBULAR SLIDING WIRE-WOUND RHEOSTAT (X = +0.02, Z = +0.18)
    // ============================================================================
    const rheostatGroup = new THREE.Group();
    rheostatGroup.position.set(0.02, BENCH_Y, 0.18);
    scene.add(rheostatGroup);

    // Cast-iron end A-frame feet
    [-0.175, 0.175].forEach((fx) => {
        const foot = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.016, 0.105), bakeliteMat);
        foot.position.set(fx, 0.008, 0);
        foot.castShadow = true;
        foot.receiveShadow = true;
        rheostatGroup.add(foot);

        const upright = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.125, 0.068), bakeliteMat);
        upright.position.set(fx, 0.072, 0);
        upright.castShadow = true;
        rheostatGroup.add(upright);
    });

    // Ceramic inner core end-collars
    [-0.155, 0.155].forEach((cx) => {
        const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.016, 28), ceramicMat);
        collar.rotation.z = Math.PI / 2;
        collar.position.set(cx, 0.066, 0);
        rheostatGroup.add(collar);
    });

    // Coiled Nichrome Resistance Barrel (supports subtle warm emissive glow under load)
    const nichromeTex = createNichromeCoilTexture();
    const rheostatCoilMat = new THREE.MeshStandardMaterial({
        map: nichromeTex,
        roughness: 0.36,
        metalness: 0.72,
        emissive: new THREE.Color(0x9a3412),
        emissiveIntensity: 0.0,
    });

    const coilBarrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.034, 0.034, 0.30, 32),
        rheostatCoilMat
    );
    coilBarrel.rotation.z = Math.PI / 2;
    coilBarrel.position.set(0, 0.066, 0);
    coilBarrel.castShadow = true;
    rheostatGroup.add(coilBarrel);

    // Upper Chrome Sliding Guide Rod
    const sliderRod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0065, 0.0065, 0.37, 18),
        chromeMat
    );
    sliderRod.rotation.z = Math.PI / 2;
    sliderRod.position.set(0, 0.124, 0);
    sliderRod.castShadow = true;
    rheostatGroup.add(sliderRod);

    // Sliding Wiper Carriage + Insulated Bakelite Grip Knob
    // Current enters lower-left coil terminal (-0.175) and exits via wiper -> upper-right slider terminal (+0.175).
    // Wiper local X maps rheostatFrac in [0.06..1.0] -> [-0.125..+0.135] (right = max resistance, left = min resistance)
    const RHEO_X_MIN = -0.135;
    const RHEO_X_MAX = 0.135;

    const rheostatWiperGroup = new THREE.Group();
    rheostatWiperGroup.position.set(RHEO_X_MAX, 0.124, 0);
    rheostatGroup.add(rheostatWiperGroup);

    const wiperSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.024, 0.032), brassMat);
    wiperSleeve.castShadow = true;
    rheostatWiperGroup.add(wiperSleeve);

    // Copper contact brush pressing down onto the nichrome windings
    const wiperBrush = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.032, 0.016), copperMat);
    wiperBrush.position.set(0, -0.02, 0);
    rheostatWiperGroup.add(wiperBrush);

    const wiperKnob = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.021, 0.03, 20),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.32 })
    );
    wiperKnob.position.set(0, 0.026, 0);
    wiperKnob.castShadow = true;
    rheostatWiperGroup.add(wiperKnob);

    // Rheostat Terminals: Lower-Left Coil Input & Upper-Right Slider Rod Output
    const rheostatCoilTerm = createBindingPost(rheostatGroup, -0.175, 0.016, -0.042, false);
    const rheostatSliderTerm = createBindingPost(rheostatGroup, 0.175, 0.135, 0, false);

    // ============================================================================
    // 7. 3D BENCH V–I CHARACTERISTIC GRAPH PLOTTER (X = +0.52, Z = +0.02)
    // ============================================================================
    const plotterGroup = new THREE.Group();
    plotterGroup.position.set(0.52, BENCH_Y, 0.02);
    plotterGroup.rotation.y = -0.34;
    scene.add(plotterGroup);

    const plotterBase = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.024, 0.22), bakeliteMat);
    plotterBase.position.y = 0.012;
    plotterBase.castShadow = true;
    plotterBase.receiveShadow = true;
    plotterGroup.add(plotterBase);

    const plotterScreenGroup = new THREE.Group();
    plotterScreenGroup.position.set(0, 0.145, -0.02);
    plotterScreenGroup.rotation.x = -0.24;
    plotterGroup.add(plotterScreenGroup);

    const plotterHousing = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.245, 0.032), bakeliteMat);
    plotterHousing.castShadow = true;
    plotterScreenGroup.add(plotterHousing);

    const plotterCanvas = document.createElement('canvas');
    plotterCanvas.width = 560;
    plotterCanvas.height = 420;
    const plotterCtx = plotterCanvas.getContext('2d');
    drawPlotterCanvas(plotterCtx, 560, 420, null);

    const plotterTex = new THREE.CanvasTexture(plotterCanvas);
    plotterTex.anisotropy = 4;

    const plotterDisplay = new THREE.Mesh(
        new THREE.PlaneGeometry(0.285, 0.214),
        new THREE.MeshBasicMaterial({ map: plotterTex })
    );
    plotterDisplay.position.z = 0.0172;
    plotterScreenGroup.add(plotterDisplay);

    // ============================================================================
    // 8. PROGRESSIVE 3D CONNECTING LEADS (5 CIRCUIT PATHS) & CURRENT FLOW BEADS
    // ============================================================================
    const WIRE_SEGMENTS = 56;
    const WIRE_RADIAL = 10;

    function createConnectingLead(points, colorHex) {
        const curve = new THREE.CatmullRomCurve3(points);
        const geo = new THREE.TubeGeometry(curve, WIRE_SEGMENTS, 0.0042, WIRE_RADIAL, false);
        const totalIndices = geo.index ? geo.index.count : 0;
        geo.setDrawRange(0, 0);

        const mat = new THREE.MeshStandardMaterial({
            color: colorHex,
            roughness: 0.42,
            metalness: 0.08,
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.castShadow = true;
        scene.add(mesh);

        return { mesh, geo, curve, totalIndices };
    }

    // Lead 0 (Red): Dry Cells (+) -> Ammeter (+)
    const wire0 = createConnectingLead(
        [
            cellPosTerm.clone(),
            new THREE.Vector3(-0.34, BENCH_Y + 0.09, -0.17),
            new THREE.Vector3(-0.27, BENCH_Y + 0.055, -0.12),
            ammeter.posTerm.clone(),
        ],
        0xdc2626
    );

    // Lead 1 (Amber): Ammeter (−) -> Rheostat Lower-Left Coil Terminal
    const wire1 = createConnectingLead(
        [
            ammeter.negTerm.clone(),
            new THREE.Vector3(-0.08, BENCH_Y + 0.08, -0.02),
            new THREE.Vector3(-0.14, BENCH_Y + 0.045, 0.06),
            rheostatCoilTerm.clone(),
        ],
        0xd97706
    );

    // Lead 2 (Teal): Rheostat Upper Slider Rod -> Switch K Right Terminal
    const wire2 = createConnectingLead(
        [
            rheostatSliderTerm.clone(),
            new THREE.Vector3(0.24, BENCH_Y + 0.14, 0.28),
            new THREE.Vector3(0.02, BENCH_Y + 0.022, 0.305),
            new THREE.Vector3(-0.24, BENCH_Y + 0.024, 0.28),
            switchRightTerm.clone(),
        ],
        0x0d9488
    );

    // Lead 3 (Black): Switch K Left Terminal -> Dry Cells (−)
    const wire3 = createConnectingLead(
        [
            switchLeftTerm.clone(),
            new THREE.Vector3(-0.59, BENCH_Y + 0.05, 0.15),
            new THREE.Vector3(-0.61, BENCH_Y + 0.045, 0.02),
            cellNegTerm.clone(),
        ],
        0x1e293b
    );

    // Lead 4A (Red Parallel): Dry Cells (+) -> Voltmeter (+)
    const wire4Pos = createConnectingLead(
        [
            cellPosTermVolt.clone(),
            new THREE.Vector3(-0.28, BENCH_Y + 0.025, 0.015),
            new THREE.Vector3(-0.02, BENCH_Y + 0.025, 0.02),
            new THREE.Vector3(0.09, BENCH_Y + 0.05, -0.02),
            voltmeter.posTerm.clone(),
        ],
        0xef4444
    );

    // Lead 4B (Black Parallel, routed neatly behind meters): Dry Cells (−) -> Voltmeter (−)
    const wire4Neg = createConnectingLead(
        [
            cellNegTermVolt.clone(),
            new THREE.Vector3(-0.56, BENCH_Y + 0.035, -0.265),
            new THREE.Vector3(-0.14, BENCH_Y + 0.022, -0.285),
            new THREE.Vector3(0.26, BENCH_Y + 0.035, -0.265),
            new THREE.Vector3(0.28, BENCH_Y + 0.05, -0.14),
            voltmeter.negTerm.clone(),
        ],
        0x0f172a
    );

    const seriesWires = [wire0, wire1, wire2, wire3];

    function setLeadReveal(lead, frac) {
        const clamped = Math.max(0, Math.min(1, frac));
        const segs = Math.round(clamped * WIRE_SEGMENTS);
        const count = segs * WIRE_RADIAL * 6;
        lead.geo.setDrawRange(0, Math.min(lead.totalIndices, count));
        lead.mesh.visible = segs > 0;
    }

    // Conventional Current Flow Beads (visible only when circuit is wired & switch closed)
    const flowBeadMat = new THREE.MeshBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0.92,
    });
    const flowBeadGeo = new THREE.SphereGeometry(0.0068, 10, 8);
    const flowBeads = [];

    seriesWires.forEach((wire, wireIndex) => {
        const count = wireIndex === 2 ? 4 : 3;
        for (let i = 0; i < count; i++) {
            const bead = new THREE.Mesh(flowBeadGeo, flowBeadMat);
            bead.visible = false;
            scene.add(bead);
            flowBeads.push({
                mesh: bead,
                curve: wire.curve,
                offset: i / count,
            });
        }
    });

    // ============================================================================
    // 9. 3D FLOATING APPARATUS LABEL ANCHORS
    // ============================================================================
    const labelAnchors = [
        {
            id: 'cells',
            title: '2 × 1.5 V Dry Cells',
            sub: 'Series Pack (E = 3.00 V, r = 1.00 Ω)',
            pos: new THREE.Vector3(-0.48, BENCH_Y + 0.13, -0.14),
        },
        {
            id: 'switch',
            title: 'Knife Switch (K)',
            sub: 'Opens / Closes Main Circuit',
            pos: new THREE.Vector3(-0.46, BENCH_Y + 0.12, 0.18),
        },
        {
            id: 'ammeter',
            title: 'Analogue Ammeter (0–1.5 A)',
            sub: 'Connected in Series',
            pos: new THREE.Vector3(-0.14, BENCH_Y + 0.19, -0.15),
        },
        {
            id: 'voltmeter',
            title: 'Analogue Voltmeter (0–5.0 V)',
            sub: 'Connected in Parallel',
            pos: new THREE.Vector3(0.16, BENCH_Y + 0.19, -0.15),
        },
        {
            id: 'rheostat',
            title: 'Sliding Wire Rheostat',
            sub: 'Variable Resistance (2.0 – 14.0 Ω)',
            pos: new THREE.Vector3(0.02, BENCH_Y + 0.18, 0.18),
        },
        {
            id: 'plotter',
            title: 'V–I Graph Data Plotter',
            sub: 'Live Plot: V = E − Ir',
            pos: new THREE.Vector3(0.52, BENCH_Y + 0.29, 0.02),
        },
    ];

    // ============================================================================
    // 10. STATE SYNCHRONIZATION & CAMERA PRESETS
    // ============================================================================
    let latestSnapshot = null;
    let cameraTransition = null;

    function setMeterNeedle(meterObj, value) {
        const frac = Math.max(0, Math.min(1, value / meterObj.maxVal));
        meterObj.needlePivot.rotation.z = THREE.MathUtils.degToRad(52 - frac * 104);
    }

    function syncWithState(snapshot) {
        if (!snapshot) return;
        latestSnapshot = snapshot;

        // 1. Progressive 5-Lead Wiring
        const wp = snapshot.wireProgress || [0, 0, 0, 0, 0];
        setLeadReveal(wire0, wp[0] ?? 0);
        setLeadReveal(wire1, wp[1] ?? 0);
        setLeadReveal(wire2, wp[2] ?? 0);
        setLeadReveal(wire3, wp[3] ?? 0);

        // Wire 4 smoothly animates both parallel voltmeter leads (+ red, then − black)
        const p4 = wp[4] ?? 0;
        setLeadReveal(wire4Pos, Math.min(1, p4 * 1.65));
        setLeadReveal(wire4Neg, Math.max(0, Math.min(1, (p4 - 0.35) / 0.65)));

        // 2. Knife Switch Blade Angle
        switchBladePivot.rotation.z = snapshot.switchAngle ?? 0.92;

        // 3. Rheostat Sliding Wiper Position & Subtle Resistive Coil Glow
        const frac = snapshot.rheostatFrac ?? 1.0;
        rheostatWiperGroup.position.x = RHEO_X_MIN + frac * (RHEO_X_MAX - RHEO_X_MIN);
        rheostatCoilMat.emissiveIntensity = (snapshot.coilHeat ?? 0) * 0.48;

        // 4. Calibrated Analogue Meter Needles
        setMeterNeedle(ammeter, snapshot.currentA ?? 0);
        setMeterNeedle(voltmeter, snapshot.voltageV ?? 0);

        // 5. Redraw Live 3D V–I Graph Plotter Screen
        drawPlotterCanvas(plotterCtx, plotterCanvas.width, plotterCanvas.height, snapshot);
        plotterTex.needsUpdate = true;
    }

    function setCameraPreset(presetName) {
        const presets = {
            bench: {
                pos: new THREE.Vector3(0.02, 1.36, 1.82),
                look: new THREE.Vector3(0.02, BENCH_Y + 0.14, 0.02),
            },
            meters: {
                pos: new THREE.Vector3(0.01, 0.92, 0.44),
                look: new THREE.Vector3(0.01, BENCH_Y + 0.1, -0.15),
            },
            rheostat: {
                pos: new THREE.Vector3(0.04, 0.94, 0.82),
                look: new THREE.Vector3(0.02, BENCH_Y + 0.09, 0.18),
            },
            switch: {
                pos: new THREE.Vector3(-0.46, 0.96, 0.68),
                look: new THREE.Vector3(-0.47, BENCH_Y + 0.06, 0.04),
            },
            plotter: {
                pos: new THREE.Vector3(0.32, 0.82, 0.56),
                look: new THREE.Vector3(0.52, BENCH_Y + 0.14, 0.02),
            },
        };

        const p = presets[presetName] || presets.bench;
        cameraTransition = {
            targetPos: p.pos.clone(),
            targetLook: p.look.clone(),
            startTime: performance.now(),
            duration: 750,
            fromPos: camera.position.clone(),
            fromLook: controls.target.clone(),
        };
    }

    function updateCamera() {
        if (cameraTransition) {
            const elapsed = performance.now() - cameraTransition.startTime;
            const t = Math.min(1, elapsed / cameraTransition.duration);
            const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

            camera.position.lerpVectors(cameraTransition.fromPos, cameraTransition.targetPos, ease);
            controls.target.lerpVectors(cameraTransition.fromLook, cameraTransition.targetLook, ease);

            if (t >= 1) cameraTransition = null;
        }
        controls.update();
    }

    function handleResize() {
        const w = container.clientWidth || window.innerWidth - 360;
        const h = container.clientHeight || window.innerHeight - 54;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
    }
    window.addEventListener('resize', handleResize);

    function dispose() {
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
        ammeter,
        voltmeter,
        switchBladePivot,
        sparkMesh,
        sparkLight,
        rheostatWiperGroup,
        rheostatCoilMat,
        flowBeads,
        getLatestSnapshot: () => latestSnapshot,
        labelAnchors,
        syncWithState,
        setCameraPreset,
        updateCamera,
        dispose,
    };
}

export default createLabScene;