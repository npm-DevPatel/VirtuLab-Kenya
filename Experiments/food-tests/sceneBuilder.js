import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildLabRoomAndBench } from '../shared/labEnvironment.js';

const BENCH_Y = 0.5;

// =========================================================================
// PROCEDURAL CANVAS TEXTURES (Bottle Labels, LCD Timer, Filter Paper, Board)
// =========================================================================

function createBottleLabelTexture(title, subtitle, bandHex, textHex = '#0f172a') {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    // Cream lab label paper
    ctx.fillStyle = '#fbfaf5';
    ctx.fillRect(0, 0, 512, 256);

    // Colored top and bottom reagent hazard/category stripes
    ctx.fillStyle = bandHex;
    ctx.fillRect(0, 0, 512, 42);
    ctx.fillRect(0, 224, 512, 32);

    // Border frame
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, 492, 236);

    // Header tag
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('KCSE BIOLOGY 231/3 REAGENT', 256, 23);

    // Main reagent name
    ctx.fillStyle = textHex;
    ctx.font = 'bold 46px "IBM Plex Sans", sans-serif';
    ctx.fillText(title, 256, 118);

    // Chemical formula / concentration subtitle
    ctx.fillStyle = '#475569';
    ctx.font = '600 28px "IBM Plex Mono", monospace';
    ctx.fillText(subtitle, 256, 174);

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 4;
    return tex;
}

function createRackPlateTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#5c3416';
    ctx.fillRect(0, 0, 1024, 128);

    const labels = ['1: STARCH', '2: SUGARS', '3: PROTEINS', '4: LIPIDS'];
    const xs = [156, 390, 634, 868];

    labels.forEach((lbl, i) => {
        const cx = xs[i];
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(cx - 102, 24, 204, 80);
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 4;
        ctx.strokeRect(cx - 102, 24, 204, 80);

        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 28px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(lbl, cx, 65);
    });

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 4;
    return tex;
}

function createBathMeterCanvas() {
    const canvas = document.createElement('canvas');
    canvas.width = 384;
    canvas.height = 224;
    const ctx = canvas.getContext('2d');
    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 4;

    function draw(tempC, timerSec, burnerLit) {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, 384, 224);

        // LCD inner glow screen
        ctx.fillStyle = burnerLit ? '#122620' : '#111c24';
        ctx.fillRect(14, 14, 356, 196);
        ctx.strokeStyle = burnerLit ? '#f97316' : '#334155';
        ctx.lineWidth = 4;
        ctx.strokeRect(14, 14, 356, 196);

        ctx.fillStyle = '#94a3b8';
        ctx.font = 'bold 18px "IBM Plex Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText('WATER BATH MONITOR', 28, 42);

        // Status pill
        ctx.fillStyle = burnerLit ? (tempC >= 98 ? '#dc2626' : '#f59e0b') : '#334155';
        ctx.fillRect(256, 24, 100, 26);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 15px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(burnerLit ? (tempC >= 98 ? 'BOILING' : 'HEATING') : 'STANDBY', 306, 42);

        // Temperature readout
        ctx.fillStyle = tempC >= 95 ? '#fb923c' : '#38bdf8';
        ctx.font = 'bold 58px "IBM Plex Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`${tempC.toFixed(0)}°C`, 28, 118);

        // Boiling Timer MM:SS
        const mins = Math.floor(timerSec / 60);
        const secs = Math.floor(timerSec % 60);
        const timeStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
        ctx.fillStyle = '#4ade80';
        ctx.font = 'bold 44px "IBM Plex Mono", monospace';
        ctx.textAlign = 'right';
        ctx.fillText(timeStr, 354, 114);

        // Bottom progress bar for 3-min boil
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(28, 154, 328, 22);
        const pct = Math.min(1, timerSec / 180);
        const grad = ctx.createLinearGradient(28, 0, 356, 0);
        grad.addColorStop(0, '#0284c7');
        grad.addColorStop(0.35, '#22c55e');
        grad.addColorStop(0.65, '#eab308');
        grad.addColorStop(1, '#dc2626');
        ctx.fillStyle = grad;
        ctx.fillRect(28, 154, 328 * pct, 22);

        ctx.fillStyle = '#cbd5e1';
        ctx.font = '16px "IBM Plex Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText("Target: 100 °C × 3 min (Benedict's)", 192, 196);

        tex.needsUpdate = true;
    }

    draw(25, 0, false);
    return { tex, draw };
}

function createFilterPaperCanvas() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 352;
    const ctx = canvas.getContext('2d');
    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 4;

    function draw(sampleWet, sampleDry, waterWet) {
        // Textured absorbent white filter paper background
        ctx.fillStyle = '#f8f7f2';
        ctx.fillRect(0, 0, 512, 352);

        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 4;
        ctx.strokeRect(10, 10, 492, 332);

        // Title header
        ctx.fillStyle = '#1e293b';
        ctx.font = 'bold 22px "IBM Plex Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('LIPID GREASE-SPOT FILTER PAPER', 256, 42);

        // Pencil guide circles
        ctx.setLineDash([7, 6]);
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 2.5;

        // Left circle: Sample X
        ctx.beginPath();
        ctx.arc(146, 178, 72, 0, Math.PI * 2);
        ctx.stroke();

        // Right circle: Water Control
        ctx.beginPath();
        ctx.arc(366, 178, 72, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Left Spot: Permanent Translucent Grease Spot (Amber-Oily Sheen)
        const greaseAlpha = Math.max(sampleWet * 0.72, sampleDry * 0.88);
        if (greaseAlpha > 0.01) {
            const r = 46 + sampleDry * 16;
            const gGrad = ctx.createRadialGradient(146, 178, 8, 146, 178, r);
            gGrad.addColorStop(0, `rgba(217, 165, 72, ${greaseAlpha * 0.85})`);
            gGrad.addColorStop(0.68, `rgba(234, 198, 120, ${greaseAlpha * 0.65})`);
            gGrad.addColorStop(1, 'rgba(248, 247, 242, 0)');
            ctx.fillStyle = gGrad;
            ctx.beginPath();
            ctx.arc(146, 178, r, 0, Math.PI * 2);
            ctx.fill();

            // Translucent highlight halo
            ctx.strokeStyle = `rgba(180, 122, 34, ${greaseAlpha * 0.6})`;
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(146, 178, r * 0.82, 0, Math.PI * 2);
            ctx.stroke();
        }

        // Right Spot: Distilled Water Control (wet pale-blue ring that dries completely clear)
        if (waterWet > 0.01) {
            const wr = 38 + waterWet * 14;
            const wGrad = ctx.createRadialGradient(366, 178, 6, 366, 178, wr);
            wGrad.addColorStop(0, `rgba(148, 197, 232, ${waterWet * 0.55})`);
            wGrad.addColorStop(0.75, `rgba(186, 218, 242, ${waterWet * 0.35})`);
            wGrad.addColorStop(1, 'rgba(248, 247, 242, 0)');
            ctx.fillStyle = wGrad;
            ctx.beginPath();
            ctx.arc(366, 178, wr, 0, Math.PI * 2);
            ctx.fill();
        }

        // Labels under circles
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 21px "IBM Plex Mono", monospace';
        ctx.fillText('SAMPLE X', 146, 286);
        ctx.fillText('WATER CTRL', 366, 286);

        ctx.font = '600 17px "IBM Plex Sans", sans-serif';
        ctx.fillStyle = sampleDry > 0.6 ? '#b45309' : '#64748b';
        ctx.fillText(
            sampleDry > 0.6 ? 'Translucent Spot ✓' : sampleWet > 0.1 ? 'Drying...' : 'Untested',
            146,
            316
        );

        ctx.fillStyle = sampleDry > 0.6 ? '#15803d' : '#64748b';
        ctx.fillText(
            sampleDry > 0.6 ? 'Dried Clear (No Oil)' : waterWet > 0.1 ? 'Evaporating...' : 'Control',
            366,
            316
        );

        tex.needsUpdate = true;
    }

    draw(0, 0, 0);
    return { tex, draw };
}

function createResultsBoardCanvas() {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 680;
    const ctx = canvas.getContext('2d');
    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 4;

    function draw(snapshot) {
        // Clean warm-white laboratory data board
        ctx.fillStyle = '#fcfbf7';
        ctx.fillRect(0, 0, 1024, 680);

        // Dark emerald biology header banner
        ctx.fillStyle = '#065f46';
        ctx.fillRect(0, 0, 1024, 92);

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 30px "IBM Plex Sans", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('KCSE BIOLOGY 231/3 — FOOD TESTS ANALYSIS', 32, 42);

        ctx.fillStyle = '#a7f3d0';
        ctx.font = '600 20px "IBM Plex Mono", monospace';
        ctx.fillText('UNKNOWN SAMPLE X: BIOCHEMICAL OBSERVATION & DEDUCTION LOG', 32, 74);

        // Table Header Bar
        const colX = [28, 224, 304, 718];
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(20, 110, 984, 48);

        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 20px "IBM Plex Mono", monospace';
        ctx.fillText('FOOD SUBSTANCE', colX[0], 141);
        ctx.fillText('COLOR', colX[1], 141);
        ctx.fillText('OBSERVATION', colX[2], 141);
        ctx.fillText('CONCLUSION', colX[3], 141);

        const rows = [
            snapshot?.observations?.starch,
            snapshot?.observations?.sugars,
            snapshot?.observations?.proteins,
            snapshot?.observations?.lipids,
        ];

        rows.forEach((row, idx) => {
            const y = 166 + idx * 92;
            ctx.fillStyle = idx % 2 === 0 ? '#ffffff' : '#f8fafc';
            ctx.fillRect(20, y, 984, 84);
            ctx.strokeStyle = '#cbd5e1';
            ctx.lineWidth = 2;
            ctx.strokeRect(20, y, 984, 84);

            if (!row) return;

            // Food Name
            ctx.fillStyle = '#0f172a';
            ctx.font = 'bold 22px "IBM Plex Sans", sans-serif';
            ctx.fillText(`${idx + 1}. ${row.food}`, colX[0], y + 38);
            ctx.fillStyle = '#64748b';
            ctx.font = '15px "IBM Plex Mono", monospace';
            ctx.fillText(`Tube ${idx + 1}`, colX[0], y + 66);

            // Live Color Swatch Circle
            ctx.beginPath();
            ctx.arc(colX[1] + 28, y + 42, 24, 0, Math.PI * 2);
            ctx.fillStyle = row.swatchHex || '#cbd5e1';
            ctx.fill();
            ctx.strokeStyle = '#334155';
            ctx.lineWidth = 3;
            ctx.stroke();

            // Observation Text (wrapped cleanly if long)
            ctx.fillStyle = row.done ? '#0f172a' : '#64748b';
            ctx.font = row.done
                ? '600 19px "IBM Plex Sans", sans-serif'
                : 'italic 18px "IBM Plex Sans", sans-serif';
            const obsText = row.obs || 'Pending...';
            if (obsText.length > 38) {
                const splitAt = obsText.lastIndexOf(' ', 36);
                const line1 = splitAt > 0 ? obsText.slice(0, splitAt) : obsText.slice(0, 36);
                const line2 = splitAt > 0 ? obsText.slice(splitAt + 1) : obsText.slice(36);
                ctx.fillText(line1, colX[2], y + 36);
                ctx.fillText(line2, colX[2], y + 62);
            } else {
                ctx.fillText(obsText, colX[2], y + 48);
            }

            // Conclusion Pill
            const pillColor = row.done ? '#dcfce7' : '#f1f5f9';
            const pillText = row.done ? '#166534' : '#64748b';
            ctx.fillStyle = pillColor;
            ctx.fillRect(colX[3], y + 20, 272, 44);
            ctx.strokeStyle = row.done ? '#22c55e' : '#cbd5e1';
            ctx.lineWidth = 2;
            ctx.strokeRect(colX[3], y + 20, 272, 44);

            ctx.fillStyle = pillText;
            ctx.font = 'bold 19px "IBM Plex Sans", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(row.conclusion || 'Pending', colX[3] + 136, y + 48);
            ctx.textAlign = 'left';
        });

        // Benedict's Color Scale Key Bar
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 18px "IBM Plex Mono", monospace';
        ctx.fillText("BENEDICT'S REDUCING SUGAR COLOR CASCADE (100 °C WATER BATH):", 28, 566);

        const stages = [
            { label: 'Blue (None)', hex: '#0284c7' },
            { label: 'Green (Trace)', hex: '#16a34a' },
            { label: 'Yellow (Low)', hex: '#eab308' },
            { label: 'Orange (Mod)', hex: '#ea580c' },
            { label: 'Brick-Red (High)', hex: '#b91c1c' },
        ];
        const activeStage = snapshot?.benedictsStage || 0;

        stages.forEach((st, i) => {
            const sx = 28 + i * 194;
            const isReached = activeStage >= i + 1;
            ctx.fillStyle = st.hex;
            ctx.globalAlpha = isReached ? 1.0 : 0.32;
            ctx.fillRect(sx, 580, 184, 38);
            ctx.globalAlpha = 1.0;

            if (activeStage === i + 1) {
                ctx.strokeStyle = '#0f172a';
                ctx.lineWidth = 4;
                ctx.strokeRect(sx, 580, 184, 38);
            }

            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 16px "IBM Plex Sans", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(st.label, sx + 92, 605);
        });
        ctx.textAlign = 'left';

        // Final Verdict Footer Bar
        const doneCount = rows.filter((r) => r?.done).length;
        ctx.fillStyle = doneCount === 4 ? '#065f46' : '#1e293b';
        ctx.fillRect(20, 632, 984, 36);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 18px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(
            doneCount === 4
                ? 'VERDICT: SAMPLE X CONTAINS STARCH, REDUCING SUGARS, PROTEINS & LIPIDS ✓'
                : `BIOLOGICAL ANALYSIS IN PROGRESS — ${doneCount} OF 4 FOOD TESTS COMPLETED`,
            512,
            656
        );
        ctx.textAlign = 'left';

        tex.needsUpdate = true;
    }

    draw(null);
    return { tex, draw };
}

// =========================================================================
// MAIN 3D SCENE BUILDER
// =========================================================================

export function createLabScene(container) {
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight - 54;

    // 1. Scene + Shared 4-Wall Kenyan Laboratory Room & Workbench (Y = 0.50)
    const scene = new THREE.Scene();
    buildLabRoomAndBench(scene);

    // 2. Camera & Free-Roam OrbitControls
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.05, 80);
    camera.position.set(0.04, 1.32, 1.98);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0.04, 0.72, 0.02);
    controls.enableDamping = true;
    controls.dampingFactor = 0.075;
    controls.minDistance = 0.32;
    controls.maxDistance = 3.8;
    controls.maxPolarAngle = Math.PI / 2 + 0.04;
    controls.update();

    let cameraTransition = null;
    let latestSnapshot = null;

    // 3. Natural Bright Classroom Biology Lab Lighting
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xd6d3cd, 1.12);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffef8, 1.22);
    keyLight.position.set(2.0, 4.0, 2.8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xe0f2fe, 0.52);
    fillLight.position.set(-2.8, 2.1, 1.2);
    scene.add(fillLight);

    // 4. Shared Realistic Lab Materials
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

    const amberGlassMat = new THREE.MeshPhysicalMaterial({
        color: 0x92400e,
        transparent: true,
        opacity: 0.78,
        roughness: 0.14,
        depthWrite: false,
        side: THREE.DoubleSide,
    });

    const glassRimMat = new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        transparent: true,
        opacity: 0.65,
        roughness: 0.2,
    });

    const darkIronMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.42,
        metalness: 0.82,
    });

    const brassMat = new THREE.MeshStandardMaterial({
        color: 0xd97706,
        roughness: 0.28,
        metalness: 0.85,
    });

    const hardwoodMat = new THREE.MeshStandardMaterial({
        color: 0x7c4a21,
        roughness: 0.58,
        metalness: 0.04,
    });

    const ceramicMat = new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.18,
        metalness: 0.02,
    });

    const darkSlateMat = new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.55,
        metalness: 0.15,
    });

    // =========================================================================
    // STATION 1 (LEFT): BOILING WATER BATH, BUNSEN BURNER & DIGITAL MONITOR
    // =========================================================================
    const bathX = -0.58;
    const bathZ = -0.04;

    // Heatproof Ceramic Mat
    const heatMat = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.012, 0.32),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.85 })
    );
    heatMat.position.set(bathX, BENCH_Y + 0.006, bathZ);
    heatMat.receiveShadow = true;
    scene.add(heatMat);

    // Bunsen Burner
    const burnerGroup = new THREE.Group();
    burnerGroup.position.set(bathX, BENCH_Y + 0.012, bathZ);

    const burnerBase = new THREE.Mesh(
        new THREE.CylinderGeometry(0.036, 0.052, 0.018, 28),
        darkIronMat
    );
    burnerBase.position.y = 0.009;
    burnerBase.castShadow = true;
    burnerGroup.add(burnerBase);

    const gasNozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.045, 12), brassMat);
    gasNozzle.rotation.z = Math.PI / 2;
    gasNozzle.position.set(-0.048, 0.018, 0);
    burnerGroup.add(gasNozzle);

    const burnerCollar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.014, 0.014, 0.024, 18),
        brassMat
    );
    burnerCollar.position.y = 0.032;
    burnerGroup.add(burnerCollar);

    const burnerBarrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.011, 0.011, 0.125, 20),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.24, metalness: 0.88 })
    );
    burnerBarrel.position.y = 0.095;
    burnerBarrel.castShadow = true;
    burnerGroup.add(burnerBarrel);

    // Multi-Layered Roaring Blue Bunsen Flame
    const flameGroup = new THREE.Group();
    flameGroup.position.set(0, 0.16, 0);
    flameGroup.visible = false;

    const outerFlameMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
    });
    const outerFlame = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.085, 20), outerFlameMat);
    outerFlame.position.y = 0.04;
    flameGroup.add(outerFlame);

    const innerFlameMat = new THREE.MeshBasicMaterial({
        color: 0x0284c7,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
    });
    const innerFlame = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.042, 16), innerFlameMat);
    innerFlame.position.y = 0.02;
    flameGroup.add(innerFlame);

    const flameTipGlow = new THREE.Mesh(
        new THREE.ConeGeometry(0.013, 0.032, 16),
        new THREE.MeshBasicMaterial({
            color: 0xf97316,
            transparent: true,
            opacity: 0.45,
            depthWrite: false,
        })
    );
    flameTipGlow.position.y = 0.068;
    flameGroup.add(flameTipGlow);

    const flameLight = new THREE.PointLight(0x38bdf8, 0, 0.9, 1.8);
    flameLight.position.set(0, 0.06, 0);
    flameGroup.add(flameLight);

    burnerGroup.add(flameGroup);
    scene.add(burnerGroup);

    // Iron Tripod Stand & Wire Gauze Mat
    const tripodGroup = new THREE.Group();
    tripodGroup.position.set(bathX, BENCH_Y + 0.012, bathZ);

    const tripodRingY = 0.22;
    const tripodRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.082, 0.006, 12, 32),
        darkIronMat
    );
    tripodRing.rotation.x = Math.PI / 2;
    tripodRing.position.y = tripodRingY;
    tripodRing.castShadow = true;
    tripodGroup.add(tripodRing);

    for (let i = 0; i < 3; i++) {
        const ang = (i * Math.PI * 2) / 3 + Math.PI / 6;
        const topR = 0.082;
        const botR = 0.116;
        const pTop = new THREE.Vector3(Math.cos(ang) * topR, tripodRingY, Math.sin(ang) * topR);
        const pBot = new THREE.Vector3(Math.cos(ang) * botR, 0, Math.sin(ang) * botR);
        const legVec = new THREE.Vector3().subVectors(pTop, pBot);
        const legLen = legVec.length();
        const leg = new THREE.Mesh(
            new THREE.CylinderGeometry(0.0055, 0.0055, legLen, 12),
            darkIronMat
        );
        leg.position.copy(pBot).addScaledVector(legVec, 0.5);
        leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), legVec.clone().normalize());
        leg.castShadow = true;
        tripodGroup.add(leg);
    }

    // Wire Gauze with Ceramic Center Disc
    const wireGauze = new THREE.Mesh(
        new THREE.BoxGeometry(0.178, 0.005, 0.178),
        new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.7, metalness: 0.65 })
    );
    wireGauze.position.y = tripodRingY + 0.006;
    wireGauze.castShadow = true;
    tripodGroup.add(wireGauze);

    const gauzeCeramic = new THREE.Mesh(
        new THREE.CylinderGeometry(0.048, 0.048, 0.006, 24),
        new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.9 })
    );
    gauzeCeramic.position.y = tripodRingY + 0.0065;
    tripodGroup.add(gauzeCeramic);

    scene.add(tripodGroup);

    // 250 cm³ Water Bath Beaker on Wire Gauze
    const bathBeakerBaseY = BENCH_Y + 0.012 + tripodRingY + 0.009; // ~0.741
    const bathBeakerGroup = new THREE.Group();
    bathBeakerGroup.position.set(bathX, bathBeakerBaseY, bathZ);

    const bathGlassWall = new THREE.Mesh(
        new THREE.CylinderGeometry(0.068, 0.068, 0.165, 32, 1, true),
        glassMat
    );
    bathGlassWall.position.y = 0.0825;
    bathGlassWall.renderOrder = 3;
    bathBeakerGroup.add(bathGlassWall);

    const bathGlassBottom = new THREE.Mesh(new THREE.CircleGeometry(0.068, 32), glassMat);
    bathGlassBottom.rotation.x = -Math.PI / 2;
    bathGlassBottom.position.y = 0.002;
    bathBeakerGroup.add(bathGlassBottom);

    const bathRim = new THREE.Mesh(new THREE.TorusGeometry(0.069, 0.0035, 12, 32), glassRimMat);
    bathRim.rotation.x = Math.PI / 2;
    bathRim.position.y = 0.165;
    bathBeakerGroup.add(bathRim);

    const bathWaterMat = new THREE.MeshStandardMaterial({
        color: 0xbae6fd,
        transparent: true,
        opacity: 0.56,
        roughness: 0.12,
        depthWrite: false,
    });
    const bathWater = new THREE.Mesh(
        new THREE.CylinderGeometry(0.064, 0.064, 0.115, 28),
        bathWaterMat
    );
    bathWater.position.y = 0.059;
    bathWater.renderOrder = 1;
    bathBeakerGroup.add(bathWater);

    // Submerged Glass Lab Thermometer Probe resting inside Water Bath edge
    const bathThermStem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0032, 0.0032, 0.19, 12),
        glassMat
    );
    bathThermStem.position.set(-0.044, 0.105, -0.025);
    bathThermStem.rotation.z = 0.16;
    bathBeakerGroup.add(bathThermStem);

    const bathThermBulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.0055, 12, 12),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.25 })
    );
    bathThermBulb.position.set(-0.03, 0.015, -0.025);
    bathBeakerGroup.add(bathThermBulb);

    scene.add(bathBeakerGroup);

    // Digital Water Bath Temperature & Timer Console (Front-Left Edge)
    const bathMeterCanvas = createBathMeterCanvas();
    const meterGroup = new THREE.Group();
    meterGroup.position.set(-0.8, BENCH_Y, 0.16);
    meterGroup.rotation.y = 0.38;

    const meterBody = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.095, 0.07), darkSlateMat);
    meterBody.position.y = 0.048;
    meterBody.castShadow = true;
    meterGroup.add(meterBody);

    const meterScreen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.132, 0.077),
        new THREE.MeshBasicMaterial({ map: bathMeterCanvas.tex })
    );
    meterScreen.position.set(0, 0.05, 0.036);
    meterGroup.add(meterScreen);
    scene.add(meterGroup);

    // =========================================================================
    // STATION 2 (FRONT-LEFT): PORCELAIN MORTAR, PESTLE, WASH BOTTLE & PIPETTE
    // =========================================================================
    const mortarPos = new THREE.Vector3(-0.35, BENCH_Y, 0.24);
    const mortarGroup = new THREE.Group();
    mortarGroup.position.copy(mortarPos);

    // Lathe-contoured Thick Porcelain Mortar Bowl
    const mortarPoints = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.044, 0.0),
        new THREE.Vector2(0.052, 0.014),
        new THREE.Vector2(0.068, 0.046),
        new THREE.Vector2(0.072, 0.068),
        new THREE.Vector2(0.061, 0.068),
        new THREE.Vector2(0.055, 0.042),
        new THREE.Vector2(0.034, 0.016),
        new THREE.Vector2(0.0, 0.014),
    ];
    const mortarBowl = new THREE.Mesh(new THREE.LatheGeometry(mortarPoints, 32), ceramicMat);
    mortarBowl.castShadow = true;
    mortarBowl.receiveShadow = true;
    mortarGroup.add(mortarBowl);

    // Solid Food Sample X Chunks (Groundnut / Germinating Maize Bits)
    const foodChunksGroup = new THREE.Group();
    const chunkMat = new THREE.MeshStandardMaterial({ color: 0xd9a05b, roughness: 0.78 });
    const chunkOffsets = [
        [-0.018, 0.024, 0.008, 0.011],
        [0.015, 0.023, -0.012, 0.012],
        [0.002, 0.026, 0.016, 0.01],
        [-0.012, 0.022, -0.016, 0.01],
        [0.018, 0.024, 0.01, 0.009],
        [0.0, 0.022, 0.0, 0.013],
    ];
    chunkOffsets.forEach(([cx, cy, cz, cr]) => {
        const chunk = new THREE.Mesh(new THREE.DodecahedronGeometry(cr, 0), chunkMat);
        chunk.position.set(cx, cy, cz);
        chunk.rotation.set(cx * 30, cz * 25, 0.4);
        foodChunksGroup.add(chunk);
    });
    mortarGroup.add(foodChunksGroup);

    // Smooth Creamy Food Extract Suspension inside Mortar
    const mortarExtractMat = new THREE.MeshStandardMaterial({
        color: 0xf4ebd0,
        transparent: true,
        opacity: 0.92,
        roughness: 0.25,
    });
    const mortarExtractMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.053, 0.034, 0.026, 28),
        mortarExtractMat
    );
    mortarExtractMesh.position.y = 0.026;
    mortarExtractMesh.visible = false;
    mortarGroup.add(mortarExtractMesh);

    scene.add(mortarGroup);

    // Porcelain Pestle (animated independently in world space)
    const pestleHomePos = new THREE.Vector3(mortarPos.x + 0.014, BENCH_Y + 0.03, mortarPos.z - 0.006);
    const pestleGroup = new THREE.Group();
    pestleGroup.position.copy(pestleHomePos);
    pestleGroup.rotation.set(0.18, 0, -0.44);

    const pestleProfile = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.014, 0.008),
        new THREE.Vector2(0.015, 0.028),
        new THREE.Vector2(0.0085, 0.068),
        new THREE.Vector2(0.011, 0.118),
        new THREE.Vector2(0.007, 0.132),
        new THREE.Vector2(0.0, 0.135),
    ];
    const pestleMesh = new THREE.Mesh(new THREE.LatheGeometry(pestleProfile, 22), ceramicMat);
    pestleMesh.castShadow = true;
    pestleGroup.add(pestleMesh);
    scene.add(pestleGroup);

    // Distilled Water Wash Bottle (Squeeze Bottle with Angled Spout)
    const washBottleHomePos = new THREE.Vector3(-0.58, BENCH_Y, 0.26);
    const washBottleGroup = new THREE.Group();
    washBottleGroup.position.copy(washBottleHomePos);

    const ldpeMat = new THREE.MeshPhysicalMaterial({
        color: 0xf8fafc,
        transparent: true,
        opacity: 0.72,
        roughness: 0.35,
    });
    const wbBody = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.13, 24), ldpeMat);
    wbBody.position.y = 0.065;
    wbBody.castShadow = true;
    washBottleGroup.add(wbBody);

    const wbWater = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.032, 0.088, 20),
        new THREE.MeshStandardMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.65 })
    );
    wbWater.position.y = 0.046;
    washBottleGroup.add(wbWater);

    const wbCap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.022, 0.022, 18),
        new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35 })
    );
    wbCap.position.y = 0.14;
    washBottleGroup.add(wbCap);

    // Curved Squeeze Nozzle Tube
    const spoutCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.15, 0),
        new THREE.Vector3(0.012, 0.185, 0),
        new THREE.Vector3(0.052, 0.192, 0),
        new THREE.Vector3(0.072, 0.168, 0),
    ]);
    const wbSpout = new THREE.Mesh(
        new THREE.TubeGeometry(spoutCurve, 18, 0.0032, 10, false),
        ceramicMat
    );
    washBottleGroup.add(wbSpout);

    const wbLabelTex = createBottleLabelTexture('DISTILLED H₂O', 'Wash Bottle', '#0284c7');
    const wbLabel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.037, 0.037, 0.058, 24, 1, true, -Math.PI * 0.42, Math.PI * 0.84),
        new THREE.MeshStandardMaterial({ map: wbLabelTex, roughness: 0.5 })
    );
    wbLabel.position.y = 0.068;
    washBottleGroup.add(wbLabel);

    scene.add(washBottleGroup);

    // Transfer Glass Pipette (resting horizontally on small glass rest near mortar)
    const transferPipetteHomePos = new THREE.Vector3(-0.21, BENCH_Y + 0.014, 0.27);
    const transferPipetteGroup = new THREE.Group();
    transferPipetteGroup.position.copy(transferPipetteHomePos);
    transferPipetteGroup.rotation.set(0, 0.25, Math.PI / 2);

    const tpBulb = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.011, 0.02, 10, 14),
        new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.45 })
    );
    tpBulb.position.y = 0.072;
    transferPipetteGroup.add(tpBulb);

    const tpTube = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0048, 0.0022, 0.12, 14),
        glassMat
    );
    tpTube.position.y = 0.0;
    transferPipetteGroup.add(tpTube);

    const tpLiquid = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0036, 0.0018, 0.065, 12),
        new THREE.MeshStandardMaterial({ color: 0xf4ebd0, transparent: true, opacity: 0.92 })
    );
    tpLiquid.position.y = -0.022;
    tpLiquid.visible = false;
    transferPipetteGroup.add(tpLiquid);

    scene.add(transferPipetteGroup);

    // =========================================================================
    // STATION 3 (CENTER): 4-SLOT HARDWOOD TEST TUBE RACK & 4 BOROSILICATE TUBES
    // =========================================================================
    const rackX = 0.02;
    const rackZ = 0.0;
    const rackGroup = new THREE.Group();
    rackGroup.position.set(rackX, BENCH_Y, rackZ);

    // Rack Base Slab
    const rackBase = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.018, 0.115), hardwoodMat);
    rackBase.position.y = 0.009;
    rackBase.castShadow = true;
    rackBase.receiveShadow = true;
    rackGroup.add(rackBase);

    // Side Pillars
    [-0.222, 0.222].forEach((px) => {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.135, 0.095), hardwoodMat);
        pillar.position.set(px, 0.076, 0);
        pillar.castShadow = true;
        rackGroup.add(pillar);
    });

    // Top & Mid Rails with Dark Collar Rings for 4 Slots
    const rackTopRail = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.014, 0.092), hardwoodMat);
    rackTopRail.position.y = 0.136;
    rackTopRail.castShadow = true;
    rackGroup.add(rackTopRail);

    const rackMidRail = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.01, 0.088), hardwoodMat);
    rackMidRail.position.y = 0.072;
    rackGroup.add(rackMidRail);

    // Crisp Front Nameplate Strip ("1: STARCH | 2: SUGARS | 3: PROTEINS | 4: LIPIDS")
    const rackPlateTex = createRackPlateTexture();
    const rackFrontPlate = new THREE.Mesh(
        new THREE.PlaneGeometry(0.44, 0.044),
        new THREE.MeshStandardMaterial({ map: rackPlateTex, roughness: 0.4 })
    );
    rackFrontPlate.position.set(0, 0.036, 0.058);
    rackGroup.add(rackFrontPlate);

    scene.add(rackGroup);

    // Build 4 Detailed Borosilicate Test Tubes
    const tubeLocalXs = [-0.165, -0.055, 0.055, 0.165];
    const tubesMap = {};
    const emulsionMicroDrops = []; // Floating lipid emulsion micro-droplets inside Tube 4

    tubeLocalXs.forEach((lx, idx) => {
        const tubeId = idx + 1;
        const homePos = new THREE.Vector3(rackX + lx, BENCH_Y + 0.022, rackZ);

        // Subtle dark rubber slot grommet on rack top rail
        const grommet = new THREE.Mesh(
            new THREE.TorusGeometry(0.02, 0.003, 10, 22),
            darkSlateMat
        );
        grommet.rotation.x = Math.PI / 2;
        grommet.position.set(lx, 0.144, 0);
        rackGroup.add(grommet);

        const tGroup = new THREE.Group();
        tGroup.position.copy(homePos);

        const tubeRadius = 0.0175;
        const tubeHeight = 0.195;

        // Glass Body Cylinder
        const glassBody = new THREE.Mesh(
            new THREE.CylinderGeometry(tubeRadius, tubeRadius, tubeHeight, 26, 1, true),
            glassMat
        );
        glassBody.position.y = tubeRadius + tubeHeight / 2;
        glassBody.renderOrder = 3;
        tGroup.add(glassBody);

        // Hemispherical Rounded Bottom
        const glassBottom = new THREE.Mesh(
            new THREE.SphereGeometry(tubeRadius, 24, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
            glassMat
        );
        glassBottom.position.y = tubeRadius;
        glassBottom.renderOrder = 3;
        tGroup.add(glassBottom);

        // Flared Rim
        const rim = new THREE.Mesh(new THREE.TorusGeometry(tubeRadius + 0.001, 0.0022, 10, 24), glassRimMat);
        rim.rotation.x = Math.PI / 2;
        rim.position.y = tubeRadius + tubeHeight;
        tGroup.add(rim);

        // Internal Liquid Column + Hemispherical Base Cap
        const liquidMat = new THREE.MeshStandardMaterial({
            color: 0xf5eedc,
            transparent: true,
            opacity: 0.75,
            roughness: 0.16,
            depthWrite: true,
        });

        const liquidGroup = new THREE.Group();
        liquidGroup.visible = false;

        const liqBaseCap = new THREE.Mesh(
            new THREE.SphereGeometry(tubeRadius - 0.002, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
            liquidMat
        );
        liqBaseCap.position.y = tubeRadius;
        liqBaseCap.renderOrder = 1;
        liquidGroup.add(liqBaseCap);

        const liqCyl = new THREE.Mesh(
            new THREE.CylinderGeometry(tubeRadius - 0.002, tubeRadius - 0.002, 1.0, 22),
            liquidMat
        );
        liqCyl.renderOrder = 1;
        liquidGroup.add(liqCyl);

        const meniscusRing = new THREE.Mesh(
            new THREE.RingGeometry(tubeRadius - 0.0045, tubeRadius - 0.0018, 24),
            new THREE.MeshBasicMaterial({
                color: 0xffffff,
                transparent: true,
                opacity: 0.45,
                side: THREE.DoubleSide,
            })
        );
        meniscusRing.rotation.x = -Math.PI / 2;
        meniscusRing.renderOrder = 2;
        liquidGroup.add(meniscusRing);

        tGroup.add(liquidGroup);

        // Settled Precipitate Layer (especially vivid for Tube 2 Brick-Red Cu2O!)
        const pptMat = new THREE.MeshStandardMaterial({
            color: 0x9a2112,
            roughness: 0.85,
            transparent: true,
            opacity: 0.96,
        });
        const pptMesh = new THREE.Mesh(
            new THREE.SphereGeometry(tubeRadius - 0.0025, 18, 12),
            pptMat
        );
        pptMesh.position.y = tubeRadius + 0.002;
        pptMesh.scale.set(1, 0.72, 1);
        pptMesh.visible = false;
        pptMesh.renderOrder = 2;
        tGroup.add(pptMesh);

        // Tube 4 Extra Detail: Suspended Milky-White Lipid Emulsion Micro-Droplets
        if (tubeId === 4) {
            const dropGeo = new THREE.SphereGeometry(0.0022, 8, 8);
            const dropMat = new THREE.MeshBasicMaterial({
                color: 0xffffff,
                transparent: true,
                opacity: 0.85,
            });
            for (let d = 0; d < 26; d++) {
                const m = new THREE.Mesh(dropGeo, dropMat);
                const ang = Math.random() * Math.PI * 2;
                const rad = Math.random() * (tubeRadius - 0.0045);
                const baseY = 0.025 + Math.random() * 0.078;
                m.position.set(Math.cos(ang) * rad, baseY, Math.sin(ang) * rad);
                m.visible = false;
                m.renderOrder = 2;
                tGroup.add(m);
                emulsionMicroDrops.push({
                    mesh: m,
                    baseX: m.position.x,
                    baseY,
                    baseZ: m.position.z,
                    phase: Math.random() * Math.PI * 2,
                    speed: 1.2 + Math.random() * 1.4,
                });
            }
        }

        scene.add(tGroup);

        tubesMap[tubeId] = {
            group: tGroup,
            homePos,
            liquidGroup,
            liqCyl,
            liquidMat,
            meniscusRing,
            pptMesh,
            pptMat,
            tubeRadius,
        };
    });

    // Wooden Test-Tube Tongs (Holder) resting cleanly behind-left of rack
    const tongsHomePos = new THREE.Vector3(-0.28, BENCH_Y + 0.012, -0.2);
    const tongsGroup = new THREE.Group();
    tongsGroup.position.copy(tongsHomePos);
    tongsGroup.rotation.set(0, 0.35, 0);

    const tongWoodMat = new THREE.MeshStandardMaterial({ color: 0xb47b44, roughness: 0.65 });
    const tongArm1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.012, 0.012), tongWoodMat);
    tongArm1.position.set(-0.08, 0, 0.012);
    tongArm1.rotation.y = 0.06;
    tongArm1.castShadow = true;
    tongsGroup.add(tongArm1);

    const tongArm2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.012, 0.012), tongWoodMat);
    tongArm2.position.set(-0.08, 0, -0.012);
    tongArm2.rotation.y = -0.06;
    tongArm2.castShadow = true;
    tongsGroup.add(tongArm2);

    // Brass Spring Clip & Curved Jaws at Local Origin (0,0,0) so it grips tube cleanly
    const tongSpring = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.016, 14), brassMat);
    tongSpring.position.set(-0.055, 0, 0);
    tongsGroup.add(tongSpring);

    const tongJawRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.02, 0.004, 10, 22, Math.PI * 1.55),
        tongWoodMat
    );
    tongJawRing.rotation.x = Math.PI / 2;
    tongJawRing.rotation.z = -Math.PI * 0.78;
    tongJawRing.position.set(0.016, 0, 0);
    tongsGroup.add(tongJawRing);

    scene.add(tongsGroup);

    // =========================================================================
    // STATION 4 (FRONT-CENTER): CERAMIC TILE & FILTER PAPER GREASE-SPOT CARD
    // =========================================================================
    const tilePos = new THREE.Vector3(0.11, BENCH_Y + 0.006, 0.24);
    const ceramicTile = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.012, 0.155), ceramicMat);
    ceramicTile.position.copy(tilePos);
    ceramicTile.castShadow = true;
    ceramicTile.receiveShadow = true;
    scene.add(ceramicTile);

    const filterPaperCanvas = createFilterPaperCanvas();
    const filterPaperMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(0.195, 0.134),
        new THREE.MeshStandardMaterial({
            map: filterPaperCanvas.tex,
            roughness: 0.92,
            metalness: 0.0,
        })
    );
    filterPaperMesh.rotation.x = -Math.PI / 2;
    filterPaperMesh.position.set(tilePos.x, BENCH_Y + 0.013, tilePos.z);
    filterPaperMesh.receiveShadow = true;
    scene.add(filterPaperMesh);

    // =========================================================================
    // STATION 5 (RIGHT TRAY): 5 LABELLED REAGENT DROPPER BOTTLES
    // =========================================================================
    const trayMesh = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.01, 0.28), darkSlateMat);
    trayMesh.position.set(0.57, BENCH_Y + 0.005, 0.16);
    trayMesh.receiveShadow = true;
    trayMesh.castShadow = true;
    scene.add(trayMesh);

    const reagentSpecs = [
        {
            key: 'iodine',
            title: 'IODINE',
            subtitle: 'I₂ / KI (Starch)',
            bandHex: '#92400e',
            liquidHex: 0x9a3412,
            bulbHex: 0x78350f,
            isAmber: true,
            x: 0.44,
            z: 0.08,
        },
        {
            key: 'benedicts',
            title: "BENEDICT'S",
            subtitle: 'Reducing Sugars',
            bandHex: '#0284c7',
            liquidHex: 0x0ea5e9,
            bulbHex: 0x0369a1,
            isAmber: false,
            x: 0.57,
            z: 0.08,
        },
        {
            key: 'naoh',
            title: '10% NaOH',
            subtitle: 'Biuret Alkali',
            bandHex: '#475569',
            liquidHex: 0xe2e8f0,
            bulbHex: 0x334155,
            isAmber: false,
            x: 0.7,
            z: 0.08,
        },
        {
            key: 'cuso4',
            title: '1% CuSO₄',
            subtitle: 'Biuret Reagent',
            bandHex: '#2563eb',
            liquidHex: 0x60a5fa,
            bulbHex: 0x1d4ed8,
            isAmber: false,
            x: 0.5,
            z: 0.23,
        },
        {
            key: 'ethanol',
            title: 'ETHANOL',
            subtitle: 'C₂H₅OH (Lipids)',
            bandHex: '#0d9488',
            liquidHex: 0xf1f5f9,
            bulbHex: 0x0f766e,
            isAmber: false,
            x: 0.64,
            z: 0.23,
        },
    ];

    const reagentsMap = {};

    reagentSpecs.forEach((spec) => {
        const bottleBaseY = BENCH_Y + 0.01;
        const bGroup = new THREE.Group();
        bGroup.position.set(spec.x, bottleBaseY, spec.z);

        const bGlass = spec.isAmber ? amberGlassMat : glassMat;

        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.095, 24), bGlass);
        body.position.y = 0.0475;
        body.castShadow = true;
        body.renderOrder = 3;
        bGroup.add(body);

        const shoulder = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.036, 0.022, 24), bGlass);
        shoulder.position.y = 0.106;
        shoulder.renderOrder = 3;
        bGroup.add(shoulder);

        const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.018, 20), bGlass);
        neck.position.y = 0.126;
        bGroup.add(neck);

        const innerLiq = new THREE.Mesh(
            new THREE.CylinderGeometry(0.032, 0.032, 0.068, 20),
            new THREE.MeshStandardMaterial({
                color: spec.liquidHex,
                transparent: true,
                opacity: spec.isAmber ? 0.92 : 0.78,
                roughness: 0.15,
            })
        );
        innerLiq.position.y = 0.036;
        innerLiq.renderOrder = 1;
        bGroup.add(innerLiq);

        // Front-Facing Reagent Label Wrap
        const labelTex = createBottleLabelTexture(spec.title, spec.subtitle, spec.bandHex);
        const labelMesh = new THREE.Mesh(
            new THREE.CylinderGeometry(0.0372, 0.0372, 0.054, 24, 1, true, -Math.PI * 0.45, Math.PI * 0.9),
            new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.45 })
        );
        labelMesh.position.y = 0.048;
        bGroup.add(labelMesh);

        scene.add(bGroup);

        // Independent Animated Dropper Pipette seated in bottle neck
        const dropperHomePos = new THREE.Vector3(spec.x, bottleBaseY + 0.138, spec.z);
        const dropperGroup = new THREE.Group();
        dropperGroup.position.copy(dropperHomePos);

        const cap = new THREE.Mesh(
            new THREE.CylinderGeometry(0.017, 0.017, 0.018, 18),
            darkIronMat
        );
        dropperGroup.add(cap);

        const bulb = new THREE.Mesh(
            new THREE.CapsuleGeometry(0.011, 0.022, 10, 14),
            new THREE.MeshStandardMaterial({ color: spec.bulbHex, roughness: 0.4 })
        );
        bulb.position.y = 0.024;
        dropperGroup.add(bulb);

        const stem = new THREE.Mesh(
            new THREE.CylinderGeometry(0.0042, 0.002, 0.098, 12),
            glassMat
        );
        stem.position.y = -0.056;
        dropperGroup.add(stem);

        const tipFluid = new THREE.Mesh(
            new THREE.CylinderGeometry(0.0032, 0.0016, 0.036, 10),
            new THREE.MeshStandardMaterial({
                color: spec.liquidHex,
                transparent: true,
                opacity: 0.9,
            })
        );
        tipFluid.position.y = -0.082;
        dropperGroup.add(tipFluid);

        scene.add(dropperGroup);

        reagentsMap[spec.key] = {
            bottleGroup: bGroup,
            dropperGroup,
            dropperHomePos,
            bulb,
            liquidHex: spec.liquidHex,
        };
    });

    // =========================================================================
    // STATION 6 (BACK-RIGHT): 3D HARDWOOD KCSE RESULTS & COLOR-KEY EASEL BOARD
    // =========================================================================
    const boardCanvas = createResultsBoardCanvas();
    const boardGroup = new THREE.Group();
    boardGroup.position.set(0.46, BENCH_Y, -0.25);
    boardGroup.rotation.y = -0.26;

    // Hardwood Easel A-Frame Feet & Backing
    const easelStandBase = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.016, 0.14), hardwoodMat);
    easelStandBase.position.set(0, 0.008, 0);
    easelStandBase.castShadow = true;
    easelStandBase.receiveShadow = true;
    boardGroup.add(easelStandBase);

    const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.39, 0.022), hardwoodMat);
    boardFrame.position.set(0, 0.225, 0);
    boardFrame.rotation.x = -0.11;
    boardFrame.castShadow = true;
    boardGroup.add(boardFrame);

    const boardFace = new THREE.Mesh(
        new THREE.PlaneGeometry(0.545, 0.362),
        new THREE.MeshStandardMaterial({ map: boardCanvas.tex, roughness: 0.45 })
    );
    boardFace.position.set(0, 0.225, 0.012);
    boardFace.rotation.x = -0.11;
    boardGroup.add(boardFace);

    scene.add(boardGroup);

    // =========================================================================
    // 3D FLOATING APPARATUS LABELS & CAMERA PRESETS
    // =========================================================================
    const labelAnchors = [
        {
            id: 'waterBath',
            title: 'Boiling Water Bath (100 °C)',
            sub: "Bunsen Burner + Benedict's Bath",
            pos: new THREE.Vector3(bathX, 0.94, bathZ),
        },
        {
            id: 'mortar',
            title: 'Mortar & Pestle (Sample X)',
            sub: 'Crush & Prepare Food Extract',
            pos: new THREE.Vector3(mortarPos.x, 0.67, mortarPos.z),
        },
        {
            id: 'tube1',
            title: 'Tube 1: Starch',
            sub: '+ Iodine → Blue-Black',
            pos: new THREE.Vector3(rackX + tubeLocalXs[0], 0.78, rackZ),
        },
        {
            id: 'tube2',
            title: 'Tube 2: Reducing Sugars',
            sub: "+ Benedict's + Boil → Brick-Red",
            pos: new THREE.Vector3(rackX + tubeLocalXs[1], 0.82, rackZ),
        },
        {
            id: 'tube3',
            title: 'Tube 3: Proteins',
            sub: '+ NaOH & CuSO₄ → Violet',
            pos: new THREE.Vector3(rackX + tubeLocalXs[2], 0.78, rackZ),
        },
        {
            id: 'tube4',
            title: 'Tube 4: Lipids',
            sub: '+ Ethanol & H₂O → Emulsion',
            pos: new THREE.Vector3(rackX + tubeLocalXs[3], 0.82, rackZ),
        },
        {
            id: 'filterPaper',
            title: 'Grease-Spot Filter Paper',
            sub: 'Sample X vs. Water Control',
            pos: new THREE.Vector3(tilePos.x, 0.59, tilePos.z),
        },
        {
            id: 'reagents',
            title: 'Biology Reagent Tray',
            sub: "I₂, Benedict's, NaOH, CuSO₄, Ethanol",
            pos: new THREE.Vector3(0.57, 0.72, 0.15),
        },
        {
            id: 'board',
            title: 'KCSE 231/3 Results Board',
            sub: 'Live Color Key & Deductions',
            pos: new THREE.Vector3(0.46, 0.93, -0.24),
        },
    ];

    const cameraPresets = {
        bench: {
            pos: new THREE.Vector3(0.04, 1.32, 1.98),
            target: new THREE.Vector3(0.04, 0.72, 0.02),
        },
        mortar: {
            pos: new THREE.Vector3(-0.28, 1.0, 0.84),
            target: new THREE.Vector3(-0.37, 0.57, 0.23),
        },
        rack: {
            pos: new THREE.Vector3(0.02, 0.96, 0.82),
            target: new THREE.Vector3(0.02, 0.65, 0.01),
        },
        waterBath: {
            pos: new THREE.Vector3(-0.36, 1.12, 0.72),
            target: new THREE.Vector3(bathX, 0.77, bathZ),
        },
        lipidCard: {
            pos: new THREE.Vector3(0.14, 0.95, 0.72),
            target: new THREE.Vector3(0.14, 0.59, 0.14),
        },
        board: {
            pos: new THREE.Vector3(0.32, 0.98, 0.54),
            target: new THREE.Vector3(0.46, 0.72, -0.25),
        },
    };

    // Dirty-check keys so procedural CanvasTextures only redraw when values actually change
    let lastMeterSig = '';
    let lastPaperSig = '';
    let lastBoardSig = '';

    function syncWithState(snapshot) {
        if (!snapshot) return;
        latestSnapshot = snapshot;

        // 1. Mortar & Food Sample Chunks
        const crush = snapshot.mortarCrushProgress ?? 0;
        foodChunksGroup.scale.set(1, Math.max(0.15, 1 - crush * 0.85), 1);
        foodChunksGroup.visible = (snapshot.mortarLiquidLevel ?? 0) < 0.85;

        const liqLvl = snapshot.mortarLiquidLevel ?? 0;
        mortarExtractMesh.visible = liqLvl > 0.02;
        if (mortarExtractMesh.visible) {
            mortarExtractMesh.scale.set(1, 0.35 + liqLvl * 0.85, 1);
            mortarExtractMesh.position.y = 0.02 + liqLvl * 0.014;
        }

        // 2. Bunsen Burner Flame & Bath Monitor LCD
        flameGroup.visible = Boolean(snapshot.burnerLit);
        flameLight.intensity = snapshot.burnerLit ? 1.35 : 0;

        const meterSig = `${Math.round(snapshot.waterTempC)}_${Math.round(snapshot.bathTimerSec)}_${snapshot.burnerLit}`;
        if (meterSig !== lastMeterSig) {
            lastMeterSig = meterSig;
            bathMeterCanvas.draw(snapshot.waterTempC ?? 25, snapshot.bathTimerSec ?? 0, Boolean(snapshot.burnerLit));
        }

        // 3. Test Tubes 1–4 Liquid Volumes, Colors, Precipitates & Emulsion
        [1, 2, 3, 4].forEach((id) => {
            const tState = snapshot.tubes?.[id];
            const tObj = tubesMap[id];
            if (!tState || !tObj) return;

            const vol = tState.volume ?? 0;
            if (vol <= 0.05) {
                tObj.liquidGroup.visible = false;
                tObj.pptMesh.visible = false;
            } else {
                tObj.liquidGroup.visible = true;
                tObj.liquidMat.color.setHex(tState.color ?? 0xf5eedc);
                tObj.liquidMat.opacity = tState.opacity ?? 0.78;

                // Volume 0..5.5 cm3 maps to cylinder height 0.015..0.115 m
                const colH = Math.min(0.118, 0.015 + (vol / 5.0) * 0.095);
                tObj.liqCyl.scale.set(1, colH, 1);
                tObj.liqCyl.position.y = tObj.tubeRadius + colH / 2;
                tObj.meniscusRing.position.y = tObj.tubeRadius + colH + 0.0008;

                // Precipitate layer visibility & buildup
                const ppt = tState.precipitate ?? 0;
                tObj.pptMesh.visible = ppt > 0.04;
                if (tObj.pptMesh.visible) {
                    tObj.pptMat.color.setHex(tState.precipitateColor ?? 0x9a2112);
                    tObj.pptMesh.scale.set(1, 0.25 + ppt * 0.95, 1);
                    tObj.pptMesh.position.y = tObj.tubeRadius + ppt * 0.008;
                }
            }

            // Tube 4 Lipid Emulsion Micro-Droplets
            if (id === 4) {
                const cloud = tState.emulsionCloudiness ?? 0;
                emulsionMicroDrops.forEach((d) => {
                    d.mesh.visible = cloud > 0.15;
                    d.mesh.material.opacity = cloud * 0.88;
                });
            }
        });

        // 4. Filter Paper Grease-Spot Canvas
        const paperSig = `${(snapshot.sampleSpotWet ?? 0).toFixed(2)}_${(snapshot.sampleSpotDry ?? 0).toFixed(2)}_${(snapshot.waterSpotWet ?? 0).toFixed(2)}`;
        if (paperSig !== lastPaperSig) {
            lastPaperSig = paperSig;
            filterPaperCanvas.draw(
                snapshot.sampleSpotWet ?? 0,
                snapshot.sampleSpotDry ?? 0,
                snapshot.waterSpotWet ?? 0
            );
        }

        // 5. 3D KCSE Results Easel Board
        const boardSig = JSON.stringify({
            obs: snapshot.observations,
            stage: snapshot.benedictsStage,
        });
        if (boardSig !== lastBoardSig) {
            lastBoardSig = boardSig;
            boardCanvas.draw(snapshot);
        }
    }

    function setCameraPreset(presetName) {
        const preset = cameraPresets[presetName] || cameraPresets.bench;
        cameraTransition = {
            targetPos: preset.pos.clone(),
            targetLook: preset.target.clone(),
            framesLeft: 42,
        };
    }

    function updateCamera() {
        if (cameraTransition) {
            camera.position.lerp(cameraTransition.targetPos, 0.11);
            controls.target.lerp(cameraTransition.targetLook, 0.11);
            cameraTransition.framesLeft -= 1;
            if (cameraTransition.framesLeft <= 0) {
                cameraTransition = null;
            }
        }
        controls.update();
    }

    function handleResize() {
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight - 54;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
    }
    window.addEventListener('resize', handleResize);

    function cleanup() {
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

    return {
        scene,
        camera,
        renderer,
        controls,
        labelAnchors,
        syncWithState,
        setCameraPreset,
        updateCamera,
        cleanup,
        getLatestSnapshot: () => latestSnapshot,

        // Apparatus references for fx.js choreography
        BENCH_Y,
        bathPos: new THREE.Vector3(bathX, bathBeakerBaseY, bathZ),
        mortarPos,
        tilePos,
        pestleGroup,
        pestleHomePos,
        washBottleGroup,
        washBottleHomePos,
        transferPipetteGroup,
        transferPipetteHomePos,
        tpLiquid,
        tubesMap,
        tongsGroup,
        tongsHomePos,
        reagentsMap,
        flameGroup,
        outerFlame,
        innerFlame,
        flameTipGlow,
        flameLight,
        emulsionMicroDrops,
    };
}

export default createLabScene;