import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildLabRoomAndBench } from '../shared/labEnvironment.js';

const BENCH_Y = 0.50; // Shared labEnvironment workbench tabletop surface

export function createLabScene(container) {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xeef2f6);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.05, 45);
    camera.position.set(0.0, 1.38, 2.02);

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
    controls.dampingFactor = 0.06;
    controls.target.set(0.0, 0.72, 0.02);
    controls.minDistance = 0.42;
    controls.maxDistance = 3.5;
    controls.maxPolarAngle = Math.PI * 0.485;

    // Lighting
    const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0xcbd5e1, 0.95);
    hemiLight.position.set(0, 4, 0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.15);
    keyLight.position.set(1.6, 3.2, 2.0);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 9;
    keyLight.shadow.camera.left = -2.0;
    keyLight.shadow.camera.right = 2.0;
    keyLight.shadow.camera.top = 2.0;
    keyLight.shadow.camera.bottom = -2.0;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xdbeafe, 0.45);
    fillLight.position.set(-2.0, 1.8, -1.2);
    scene.add(fillLight);

    // Shared 4-Wall Kenyan School Lab Room + Workbench (Top at Y = 0.50)
    buildLabRoomAndBench(scene);

    // Reusable Materials
    const glassMat = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.28,
        roughness: 0.08,
        metalness: 0.05,
        transmission: 0.15,
        depthWrite: false,
        side: THREE.DoubleSide,
    });

    const thickGlassMat = new THREE.MeshPhysicalMaterial({
        color: 0xeff6ff,
        transparent: true,
        opacity: 0.34,
        roughness: 0.06,
        metalness: 0.05,
        depthWrite: false,
        side: THREE.DoubleSide,
    });

    const steelMat = new THREE.MeshStandardMaterial({
        color: 0xd1d5db,
        metalness: 0.85,
        roughness: 0.24,
    });

    const darkCastIronMat = new THREE.MeshStandardMaterial({
        color: 0x1f2937,
        metalness: 0.45,
        roughness: 0.65,
    });

    const corkMat = new THREE.MeshStandardMaterial({
        color: 0xb08968,
        roughness: 0.92,
        metalness: 0.02,
    });

    // Helper: Label Texture for Reagent Bottles / Cylinders
    function makeLabelTexture(title, subtitle, accentColor = '#0f5257', bgColor = '#fbfaf6') {
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 256;
        const ctx = canvas.getContext('2d');

        ctx.fillStyle = bgColor;
        ctx.fillRect(0, 0, 512, 256);

        ctx.fillStyle = accentColor;
        ctx.fillRect(0, 0, 512, 34);
        ctx.fillRect(0, 232, 512, 24);

        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 6;
        ctx.strokeRect(10, 44, 492, 178);

        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 54px "IBM Plex Sans", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(title, 256, 128);

        ctx.fillStyle = '#475569';
        ctx.font = '600 32px "IBM Plex Mono", monospace';
        ctx.fillText(subtitle, 256, 184);

        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        return tex;
    }

    // ============================================================================
    // 1. CENTER STATION: INSULATED POLYSTYRENE CALORIMETER IN 250 cm³ BEAKER
    // ============================================================================
    const caloX = 0.0;
    const caloZ = 0.02;
    const calorimeterGroup = new THREE.Group();
    calorimeterGroup.position.set(caloX, BENCH_Y, caloZ);
    scene.add(calorimeterGroup);

    // Heat-insulating cork coaster pad
    const corkPad = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.098, 0.012, 36), corkMat);
    corkPad.position.y = 0.006;
    corkPad.receiveShadow = true;
    corkPad.castShadow = true;
    calorimeterGroup.add(corkPad);

    // Outer 250 cm³ Glass Support Beaker (prevents tipping & adds air insulation)
    const outerBeakerH = 0.145;
    const outerBeakerR = 0.072;
    const outerBeakerWall = new THREE.Mesh(
        new THREE.CylinderGeometry(outerBeakerR, outerBeakerR * 0.96, outerBeakerH, 36, 1, true),
        glassMat
    );
    outerBeakerWall.position.y = 0.012 + outerBeakerH / 2;
    outerBeakerWall.renderOrder = 6;
    calorimeterGroup.add(outerBeakerWall);

    const outerBeakerBase = new THREE.Mesh(
        new THREE.CylinderGeometry(outerBeakerR * 0.96, outerBeakerR * 0.96, 0.005, 36),
        thickGlassMat
    );
    outerBeakerBase.position.y = 0.0145;
    calorimeterGroup.add(outerBeakerBase);

    const outerBeakerRim = new THREE.Mesh(
        new THREE.TorusGeometry(outerBeakerR, 0.003, 12, 36),
        thickGlassMat
    );
    outerBeakerRim.rotation.x = Math.PI / 2;
    outerBeakerRim.position.y = 0.012 + outerBeakerH;
    calorimeterGroup.add(outerBeakerRim);

    // Inner Polystyrene Insulated Cup (240° wrap leaving a clean front viewing window so color & Cu(s) are clearly visible)
    const styroMat = new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.88,
        metalness: 0.0,
        side: THREE.DoubleSide,
    });

    const cupH = 0.132;
    const cupTopR = 0.058;
    const cupBotR = 0.048;

    // Polystyrene outer jacket with front inspection window (thetaStart=0.55, thetaLength=5.18 rad)
    const styroJacket = new THREE.Mesh(
        new THREE.CylinderGeometry(cupTopR, cupBotR, cupH, 36, 1, true, 0.58, Math.PI * 2 - 1.16),
        styroMat
    );
    styroJacket.position.y = 0.018 + cupH / 2;
    styroJacket.castShadow = true;
    styroJacket.receiveShadow = true;
    calorimeterGroup.add(styroJacket);

    // Front clear acrylic viewing insert on the cup cutaway
    const cupWindow = new THREE.Mesh(
        new THREE.CylinderGeometry(cupTopR - 0.001, cupBotR - 0.001, cupH, 24, 1, true, -0.58, 1.16),
        glassMat
    );
    cupWindow.position.y = 0.018 + cupH / 2;
    cupWindow.renderOrder = 5;
    calorimeterGroup.add(cupWindow);

    // Polystyrene Cup Base & Rolled Top Lip
    const cupBase = new THREE.Mesh(
        new THREE.CylinderGeometry(cupBotR, cupBotR, 0.008, 32),
        styroMat
    );
    cupBase.position.y = 0.022;
    calorimeterGroup.add(cupBase);

    const cupLip = new THREE.Mesh(
        new THREE.TorusGeometry(cupTopR, 0.0045, 14, 36),
        styroMat
    );
    cupLip.rotation.x = Math.PI / 2;
    cupLip.position.y = 0.018 + cupH;
    calorimeterGroup.add(cupLip);

    // Semi-translucent Insulated Slotted Lid (sits cleanly over rim during calorimetry)
    const lidGroup = new THREE.Group();
    const lidDisk = new THREE.Mesh(
        new THREE.CylinderGeometry(cupTopR + 0.008, cupTopR + 0.008, 0.006, 36),
        new THREE.MeshStandardMaterial({
            color: 0xf1f5f9,
            transparent: true,
            opacity: 0.42,
            roughness: 0.7,
        })
    );
    lidGroup.add(lidDisk);

    const lidRim = new THREE.Mesh(
        new THREE.TorusGeometry(cupTopR + 0.008, 0.0028, 10, 36),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.5 })
    );
    lidRim.rotation.x = Math.PI / 2;
    lidGroup.add(lidRim);

    // Lid rests at top of cup (initially parked neatly beside cup on bench, moves onto cup in Step 2)
    const lidRestPos = new THREE.Vector3(0.115, 0.006, -0.11);
    const lidClosedPos = new THREE.Vector3(0, 0.018 + cupH + 0.005, 0);
    lidGroup.position.copy(lidRestPos);
    calorimeterGroup.add(lidGroup);

    // Dynamic Solution Inside Calorimeter (50.0 cm³ CuSO4 -> ZnSO4)
    const maxLiquidH = 0.088;
    const solutionMat = new THREE.MeshPhysicalMaterial({
        color: 0x0284c7,
        transparent: true,
        opacity: 0.78,
        roughness: 0.14,
        metalness: 0.02,
        depthWrite: true,
    });

    const solutionGeo = new THREE.CylinderGeometry(0.052, 0.045, maxLiquidH, 32);
    solutionGeo.translate(0, maxLiquidH / 2, 0); // Anchor bottom at local Y = 0
    const solutionMesh = new THREE.Mesh(solutionGeo, solutionMat);
    solutionMesh.position.y = 0.027;
    solutionMesh.scale.y = 0.001;
    solutionMesh.visible = false;
    solutionMesh.renderOrder = 2;
    calorimeterGroup.add(solutionMesh);

    // Meniscus / Surface Shimmer Ring
    const meniscusMat = new THREE.MeshBasicMaterial({
        color: 0xbae6fd,
        transparent: true,
        opacity: 0.6,
        side: THREE.DoubleSide,
    });
    const meniscusRing = new THREE.Mesh(new THREE.RingGeometry(0.042, 0.052, 32), meniscusMat);
    meniscusRing.rotation.x = -Math.PI / 2;
    meniscusRing.position.y = 0.027;
    meniscusRing.visible = false;
    meniscusRing.renderOrder = 3;
    calorimeterGroup.add(meniscusRing);

    // Reddish-Brown Copper Precipitate Layer at Bottom of Cup (Cu(s))
    const copperMat = new THREE.MeshStandardMaterial({
        color: 0x9a3412, // Rich metallic reddish-brown copper
        roughness: 0.62,
        metalness: 0.35,
    });
    const copperGeo = new THREE.CylinderGeometry(0.044, 0.045, 0.014, 32);
    copperGeo.translate(0, 0.007, 0);
    const copperMesh = new THREE.Mesh(copperGeo, copperMat);
    copperMesh.position.y = 0.0265;
    copperMesh.scale.y = 0.001;
    copperMesh.visible = false;
    copperMesh.renderOrder = 3;
    calorimeterGroup.add(copperMesh);

    // Copper Granule Clusters on Top of Precipitate for Extra 3D Texture
    const copperCrumbsGroup = new THREE.Group();
    for (let i = 0; i < 24; i++) {
        const angle = (i / 24) * Math.PI * 2 + (i % 3) * 0.4;
        const rad = 0.006 + ((i * 17) % 100) * 0.00033;
        const crumb = new THREE.Mesh(
            new THREE.DodecahedronGeometry(0.0028 + (i % 3) * 0.0009, 0),
            copperMat
        );
        crumb.position.set(Math.cos(angle) * rad, 0.003, Math.sin(angle) * rad);
        crumb.rotation.set(i * 0.7, i * 1.1, 0);
        copperCrumbsGroup.add(crumb);
    }
    copperCrumbsGroup.position.y = 0.028;
    copperCrumbsGroup.visible = false;
    calorimeterGroup.add(copperCrumbsGroup);

    // ============================================================================
    // 2. RETORT STAND & PRECISION 0–60 °C THERMOMETER (Back-Left of Calorimeter)
    // ============================================================================
    const standX = -0.22;
    const standZ = -0.18;
    const retortGroup = new THREE.Group();
    retortGroup.position.set(standX, BENCH_Y, standZ);
    scene.add(retortGroup);

    const standBase = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.016, 0.13), darkCastIronMat);
    standBase.position.y = 0.008;
    standBase.castShadow = true;
    standBase.receiveShadow = true;
    retortGroup.add(standBase);

    const standRod = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.0065, 0.56, 16), steelMat);
    standRod.position.set(-0.04, 0.28 + 0.016, -0.02);
    standRod.castShadow = true;
    retortGroup.add(standRod);

    // Sliding Clamp + Thermometer Assembly (moves smoothly up/down along the rod)
    const thermHolderGroup = new THREE.Group();
    const thermRaisedY = BENCH_Y + 0.36;
    const thermImmersedY = BENCH_Y + 0.21;
    thermHolderGroup.position.set(0, thermRaisedY, 0);
    scene.add(thermHolderGroup);

    // Bosshead at rod position (-0.26, 0, -0.20)
    const rodWorldX = standX - 0.04;
    const rodWorldZ = standZ - 0.02;
    const thermWorldX = caloX - 0.018;
    const thermWorldZ = caloZ - 0.006;

    const bosshead = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.028, 0.028), darkCastIronMat);
    bosshead.position.set(rodWorldX, 0, rodWorldZ);
    thermHolderGroup.add(bosshead);

    // Horizontal Clamp Arm connecting Bosshead -> Thermometer
    const armVec = new THREE.Vector3(thermWorldX - rodWorldX, 0, thermWorldZ - rodWorldZ);
    const armLen = armVec.length();
    const clampArm = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, armLen, 12), steelMat);
    clampArm.position.set((rodWorldX + thermWorldX) / 2, 0, (rodWorldZ + thermWorldZ) / 2);
    clampArm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), armVec.clone().normalize());
    clampArm.castShadow = true;
    thermHolderGroup.add(clampArm);

    // Rubber-lined Thermometer Collar Grip
    const thermGrip = new THREE.Mesh(
        new THREE.TorusGeometry(0.011, 0.0035, 10, 20),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 })
    );
    thermGrip.rotation.x = Math.PI / 2;
    thermGrip.position.set(thermWorldX, 0, thermWorldZ);
    thermHolderGroup.add(thermGrip);

    // Detailed Glass Thermometer Stem (0.31 m tall, centered around local Y = -0.02)
    const thermometerGroup = new THREE.Group();
    thermometerGroup.position.set(thermWorldX, -0.02, thermWorldZ);
    thermHolderGroup.add(thermometerGroup);

    const thermStemLen = 0.30;
    const thermOuter = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0065, 0.0065, thermStemLen, 18),
        thickGlassMat
    );
    thermOuter.renderOrder = 7;
    thermometerGroup.add(thermOuter);

    // White Enamel Scale Backing Strip Inside Stem with 0–60 °C CanvasTexture
    const scaleCanvas = document.createElement('canvas');
    scaleCanvas.width = 128;
    scaleCanvas.height = 512;
    const sCtx = scaleCanvas.getContext('2d');
    sCtx.fillStyle = '#ffffff';
    sCtx.fillRect(0, 0, 128, 512);
    sCtx.strokeStyle = '#0f172a';
    sCtx.fillStyle = '#0f172a';
    sCtx.font = 'bold 20px "IBM Plex Mono", monospace';
    sCtx.textAlign = 'right';

    // Map 0 °C at bottom (y=470) to 60 °C at top (y=42)
    for (let deg = 0; deg <= 60; deg += 2) {
        const y = 470 - (deg / 60) * 428;
        const isMajor = deg % 10 === 0;
        const isMid = deg % 5 === 0;
        sCtx.lineWidth = isMajor ? 3 : 1.5;
        sCtx.beginPath();
        sCtx.moveTo(12, y);
        sCtx.lineTo(isMajor ? 58 : isMid ? 42 : 30, y);
        sCtx.stroke();
        if (isMajor) {
            sCtx.fillText(`${deg}°`, 118, y + 7);
        }
    }
    const scaleTex = new THREE.CanvasTexture(scaleCanvas);
    scaleTex.colorSpace = THREE.SRGBColorSpace;

    const scalePlate = new THREE.Mesh(
        new THREE.PlaneGeometry(0.011, 0.25),
        new THREE.MeshBasicMaterial({ map: scaleTex, side: THREE.DoubleSide })
    );
    scalePlate.position.set(0, 0.01, -0.0015);
    thermometerGroup.add(scalePlate);

    // Red Alcohol/Mercury Bulb at Bottom
    const redMercuryMat = new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        emissive: 0x7f1d1d,
        emissiveIntensity: 0.25,
        roughness: 0.2,
    });

    const thermBulb = new THREE.Mesh(new THREE.SphereGeometry(0.0082, 16, 16), redMercuryMat);
    thermBulb.position.y = -thermStemLen / 2 - 0.004;
    thermometerGroup.add(thermBulb);

    // Dynamic Rising Red Mercury Column (0 °C to 60 °C)
    const maxColHeight = 0.23;
    const colGeo = new THREE.CylinderGeometry(0.0022, 0.0022, maxColHeight, 12);
    colGeo.translate(0, maxColHeight / 2, 0);
    const mercuryColumn = new THREE.Mesh(colGeo, redMercuryMat);
    mercuryColumn.position.set(0, -thermStemLen / 2 + 0.015, 0.0018);
    mercuryColumn.scale.y = 22.0 / 60.0;
    thermometerGroup.add(mercuryColumn);

    // Yellow Safety Top Cap on Thermometer
    const thermCap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.007, 0.007, 0.014, 16),
        new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.4 })
    );
    thermCap.position.y = thermStemLen / 2 + 0.006;
    thermometerGroup.add(thermCap);

    // ============================================================================
    // 3. LEFT-REAR STATION: 50 cm³ GRADUATED MEASURING CYLINDER (0.5M CuSO4)
    // ============================================================================
    const cylHomePos = new THREE.Vector3(-0.42, BENCH_Y, -0.12);
    const cylinderGroup = new THREE.Group();
    cylinderGroup.position.copy(cylHomePos);
    scene.add(cylinderGroup);

    // Hexagonal Plastic Stabilizer Base
    const cylBase = new THREE.Mesh(
        new THREE.CylinderGeometry(0.044, 0.048, 0.012, 6),
        new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.5 })
    );
    cylBase.position.y = 0.006;
    cylBase.castShadow = true;
    cylinderGroup.add(cylBase);

    // Tall Borosilicate Graduated Tube
    const cylH = 0.24;
    const cylR = 0.023;
    const cylWall = new THREE.Mesh(
        new THREE.CylinderGeometry(cylR, cylR, cylH, 28, 1, true),
        glassMat
    );
    cylWall.position.y = 0.012 + cylH / 2;
    cylWall.renderOrder = 6;
    cylinderGroup.add(cylWall);

    // Painted Graduation Markings on Cylinder
    const gradCanvas = document.createElement('canvas');
    gradCanvas.width = 256;
    gradCanvas.height = 512;
    const gCtx = gradCanvas.getContext('2d');
    gCtx.clearRect(0, 0, 256, 512);
    gCtx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
    gCtx.fillStyle = '#0f172a';
    gCtx.font = 'bold 24px "IBM Plex Mono", monospace';
    for (let ml = 10; ml <= 50; ml += 5) {
        const y = 460 - ((ml - 5) / 50) * 380;
        const isMajor = ml % 10 === 0;
        gCtx.lineWidth = isMajor ? 4 : 2;
        gCtx.beginPath();
        gCtx.moveTo(95, y);
        gCtx.lineTo(isMajor ? 155 : 132, y);
        gCtx.stroke();
        if (isMajor) gCtx.fillText(`${ml}`, 162, y + 8);
    }
    const gradTex = new THREE.CanvasTexture(gradCanvas);
    const cylScaleOverlay = new THREE.Mesh(
        new THREE.CylinderGeometry(cylR + 0.0007, cylR + 0.0007, cylH * 0.92, 28, 1, true),
        new THREE.MeshBasicMaterial({ map: gradTex, transparent: true, depthWrite: false })
    );
    cylScaleOverlay.position.y = 0.012 + cylH / 2;
    cylScaleOverlay.rotation.y = -Math.PI / 2;
    cylScaleOverlay.renderOrder = 7;
    cylinderGroup.add(cylScaleOverlay);

    const cylRim = new THREE.Mesh(new THREE.TorusGeometry(cylR, 0.0024, 10, 28), thickGlassMat);
    cylRim.rotation.x = Math.PI / 2;
    cylRim.position.y = 0.012 + cylH;
    cylinderGroup.add(cylRim);

    // Vibrant Blue 0.5M CuSO4 Liquid Inside Measuring Cylinder
    const cylLiquidMaxH = 0.185;
    const cylLiquidGeo = new THREE.CylinderGeometry(cylR - 0.0025, cylR - 0.0025, cylLiquidMaxH, 24);
    cylLiquidGeo.translate(0, cylLiquidMaxH / 2, 0);
    const cylLiquidMat = new THREE.MeshPhysicalMaterial({
        color: 0x0284c7,
        transparent: true,
        opacity: 0.82,
        roughness: 0.12,
        depthWrite: true,
    });
    const cylLiquidMesh = new THREE.Mesh(cylLiquidGeo, cylLiquidMat);
    cylLiquidMesh.position.y = 0.015;
    cylLiquidMesh.renderOrder = 3;
    cylinderGroup.add(cylLiquidMesh);

    // ============================================================================
    // 4. FRONT-LEFT STATION: 3D DIGITAL TEMPERATURE & RATE DATA LOGGER (LIVE GRAPH!)
    // ============================================================================
    const loggerGroup = new THREE.Group();
    loggerGroup.position.set(-0.46, BENCH_Y, 0.18);
    loggerGroup.rotation.y = 0.36;
    scene.add(loggerGroup);

    // Angled Laboratory Console Housing
    const consoleBase = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.036, 0.15),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.2 })
    );
    consoleBase.position.y = 0.018;
    consoleBase.castShadow = true;
    consoleBase.receiveShadow = true;
    loggerGroup.add(consoleBase);

    const consoleScreenStand = new THREE.Mesh(
        new THREE.BoxGeometry(0.23, 0.165, 0.022),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.42, metalness: 0.25 })
    );
    consoleScreenStand.position.set(0, 0.102, -0.028);
    consoleScreenStand.rotation.x = -0.26;
    consoleScreenStand.castShadow = true;
    loggerGroup.add(consoleScreenStand);

    // Live CanvasTexture LCD Display (Temperature, Stopwatch & Real-Time T-vs-t Graph)
    const loggerCanvas = document.createElement('canvas');
    loggerCanvas.width = 512;
    loggerCanvas.height = 360;
    const loggerCtx = loggerCanvas.getContext('2d');
    const loggerTex = new THREE.CanvasTexture(loggerCanvas);
    loggerTex.colorSpace = THREE.SRGBColorSpace;

    const loggerScreen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.205, 0.142),
        new THREE.MeshBasicMaterial({ map: loggerTex })
    );
    loggerScreen.position.set(0, 0.104, -0.0155);
    loggerScreen.rotation.x = -0.26;
    loggerGroup.add(loggerScreen);

    function updateLoggerDisplay(tempC, timeSec, readings, deltaT, molarEnthalpy) {
        const ctx = loggerCtx;
        // Deep laboratory OLED screen
        ctx.fillStyle = '#071520';
        ctx.fillRect(0, 0, 512, 360);

        // Header Bar
        ctx.fillStyle = '#0f5257';
        ctx.fillRect(0, 0, 512, 46);
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 20px "IBM Plex Sans", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('CALORIMETRY DATA LOGGER', 18, 30);

        ctx.fillStyle = '#7dd3fc';
        ctx.font = '600 18px "IBM Plex Mono", monospace';
        ctx.textAlign = 'right';
        const mins = Math.floor(timeSec / 60);
        const secs = String(Math.floor(timeSec % 60)).padStart(2, '0');
        ctx.fillText(`t = ${mins}:${secs} (${Math.round(timeSec)}s)`, 494, 30);

        // Large Live Temperature Readout
        ctx.fillStyle = tempC >= 38 ? '#fb923c' : tempC > 24 ? '#38bdf8' : '#34d399';
        ctx.font = 'bold 48px "IBM Plex Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`${tempC.toFixed(1)} °C`, 20, 102);

        // Right-side ΔT / ΔH Pill
        ctx.fillStyle = '#132a3a';
        ctx.fillRect(268, 60, 226, 52);
        ctx.strokeStyle = '#1e4e63';
        ctx.lineWidth = 2;
        ctx.strokeRect(268, 60, 226, 52);

        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 15px "IBM Plex Mono", monospace';
        ctx.fillText(molarEnthalpy !== null ? 'MOLAR ΔH' : 'TEMP CHANGE ΔT', 280, 80);
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 22px "IBM Plex Mono", monospace';
        const metricTxt =
            molarEnthalpy !== null
                ? `${molarEnthalpy.toFixed(1)} kJ/mol`
                : deltaT !== null
                    ? `+${deltaT.toFixed(1)} °C`
                    : `+${Math.max(0, tempC - 22.0).toFixed(1)} °C`;
        ctx.fillText(metricTxt, 280, 105);

        // Plot Area: Temp (20°C–50°C) vs Time (0s–210s)
        const gx = 58;
        const gy = 132;
        const gw = 432;
        const gh = 186;

        ctx.fillStyle = '#0b1e2d';
        ctx.fillRect(gx, gy, gw, gh);
        ctx.strokeStyle = '#1e3a52';
        ctx.lineWidth = 1.5;

        // Horizontal grid lines (20, 30, 40, 50 °C)
        ctx.font = '14px "IBM Plex Mono", monospace';
        ctx.fillStyle = '#94a3b8';
        ctx.textAlign = 'right';
        [20, 30, 40, 50].forEach((deg) => {
            const y = gy + gh - ((deg - 20) / 30) * gh;
            ctx.beginPath();
            ctx.moveTo(gx, y);
            ctx.lineTo(gx + gw, y);
            ctx.stroke();
            ctx.fillText(`${deg}°`, gx - 8, y + 5);
        });

        // Vertical grid lines (0 to 210 s every 30 s)
        ctx.textAlign = 'center';
        for (let t = 0; t <= 210; t += 30) {
            const x = gx + (t / 210) * gw;
            ctx.beginPath();
            ctx.moveTo(x, gy);
            ctx.lineTo(x, gy + gh);
            ctx.stroke();
            ctx.fillText(`${t}s`, x, gy + gh + 22);
        }

        // Plot Recorded Curve + Current Live Point
        const pts = [...(readings || [])];
        if (pts.length > 0 && timeSec > pts[pts.length - 1].t) {
            pts.push({ t: timeSec, T: tempC });
        }

        if (pts.length > 0) {
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 4;
            ctx.beginPath();
            pts.forEach((pt, idx) => {
                const px = gx + (Math.min(210, pt.t) / 210) * gw;
                const py = gy + gh - ((Math.min(50, Math.max(20, pt.T)) - 20) / 30) * gh;
                if (idx === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
            });
            ctx.stroke();

            // Data Dots
            pts.forEach((pt) => {
                const px = gx + (Math.min(210, pt.t) / 210) * gw;
                const py = gy + gh - ((Math.min(50, Math.max(20, pt.T)) - 20) / 30) * gh;
                ctx.fillStyle = pt.T >= 46.0 ? '#fb923c' : '#e0f2fe';
                ctx.beginPath();
                ctx.arc(px, py, 5.5, 0, Math.PI * 2);
                ctx.fill();
            });
        } else {
            ctx.fillStyle = '#64748b';
            ctx.font = '16px "IBM Plex Sans", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('Awaiting T₁ baseline reading...', gx + gw / 2, gy + gh / 2 + 6);
        }

        loggerTex.needsUpdate = true;
    }

    updateLoggerDisplay(22.0, 0, [], null, null);

    // ============================================================================
    // 5. GLASS STIRRING ROD & PORCELAIN REST (Front-Right of Calorimeter)
    // ============================================================================
    const stirrerRest = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, 0.012, 0.024),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 })
    );
    stirrerRest.position.set(0.15, BENCH_Y + 0.006, 0.19);
    stirrerRest.castShadow = true;
    scene.add(stirrerRest);

    const stirrerHomePos = new THREE.Vector3(0.15, BENCH_Y + 0.018, 0.19);
    const stirrerHomeRot = new THREE.Euler(0, 0.25, Math.PI / 2);

    const stirrerGroup = new THREE.Group();
    const stirrerRod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0032, 0.0032, 0.21, 14),
        new THREE.MeshPhysicalMaterial({
            color: 0xe0f2fe,
            transparent: true,
            opacity: 0.65,
            roughness: 0.08,
        })
    );
    stirrerGroup.add(stirrerRod);

    const stirrerTip = new THREE.Mesh(
        new THREE.SphereGeometry(0.0042, 12, 12),
        new THREE.MeshPhysicalMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.72 })
    );
    stirrerTip.position.y = -0.105;
    stirrerGroup.add(stirrerTip);

    stirrerGroup.position.copy(stirrerHomePos);
    stirrerGroup.rotation.copy(stirrerHomeRot);
    scene.add(stirrerGroup);

    // ============================================================================
    // 6. RIGHT STATION: ELECTRONIC TOP-PAN BALANCE (0.01 g) + WATCH GLASS + Zn(s)
    // ============================================================================
    const balX = 0.39;
    const balZ = 0.08;
    const balanceGroup = new THREE.Group();
    balanceGroup.position.set(balX, BENCH_Y, balZ);
    balanceGroup.rotation.y = -0.22;
    scene.add(balanceGroup);

    const balBody = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.044, 0.20),
        new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.42, metalness: 0.08 })
    );
    balBody.position.y = 0.022;
    balBody.castShadow = true;
    balBody.receiveShadow = true;
    balanceGroup.add(balBody);

    const balBezel = new THREE.Mesh(
        new THREE.BoxGeometry(0.165, 0.024, 0.042),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45 })
    );
    balBezel.position.set(0, 0.024, 0.088);
    balBezel.rotation.x = -0.35;
    balanceGroup.add(balBezel);

    // Live Balance Digital LCD (CanvasTexture)
    const balCanvas = document.createElement('canvas');
    balCanvas.width = 256;
    balCanvas.height = 64;
    const balCtx = balCanvas.getContext('2d');
    const balTex = new THREE.CanvasTexture(balCanvas);
    balTex.colorSpace = THREE.SRGBColorSpace;

    const balScreen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.135, 0.022),
        new THREE.MeshBasicMaterial({ map: balTex })
    );
    balScreen.position.set(0, 0.0285, 0.1075);
    balScreen.rotation.x = -0.35;
    balanceGroup.add(balScreen);

    function updateBalanceDisplay(massGrams) {
        balCtx.fillStyle = '#0f291e';
        balCtx.fillRect(0, 0, 256, 64);
        balCtx.fillStyle = '#4ade80';
        balCtx.font = 'bold 40px "IBM Plex Mono", monospace';
        balCtx.textAlign = 'right';
        balCtx.fillText(`${massGrams.toFixed(2)} g`, 240, 46);
        balCtx.fillStyle = '#86efac';
        balCtx.font = 'bold 16px "IBM Plex Sans", sans-serif';
        balCtx.textAlign = 'left';
        balCtx.fillText('TARE', 14, 24);
        balTex.needsUpdate = true;
    }
    updateBalanceDisplay(0.0);

    // Stainless Weighing Pan
    const weighPan = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.058, 0.008, 32), steelMat);
    weighPan.position.set(0, 0.048, -0.015);
    weighPan.castShadow = true;
    weighPan.receiveShadow = true;
    balanceGroup.add(weighPan);

    // Movable Watch Glass + Zinc Powder Mound (sits on weighing pan, lifts to pour Zn into Calorimeter)
    const panWorldOffset = new THREE.Vector3(0, 0.054, -0.015).applyAxisAngle(
        new THREE.Vector3(0, 1, 0),
        -0.22
    );
    const watchGlassHomePos = new THREE.Vector3(
        balX + panWorldOffset.x,
        BENCH_Y + panWorldOffset.y,
        balZ + panWorldOffset.z
    );

    const watchGlassGroup = new THREE.Group();
    watchGlassGroup.position.copy(watchGlassHomePos);
    scene.add(watchGlassGroup);

    // Concave Glass Dish (Lathe)
    const dishPoints = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.022, 0.002),
        new THREE.Vector2(0.042, 0.008),
        new THREE.Vector2(0.048, 0.013),
    ];
    const watchDish = new THREE.Mesh(new THREE.LatheGeometry(dishPoints, 28), thickGlassMat);
    watchDish.renderOrder = 5;
    watchGlassGroup.add(watchDish);

    // Shimmering Metallic Grey Zinc Powder Mound on Watch Glass
    const zincMat = new THREE.MeshStandardMaterial({
        color: 0x71717a,
        metalness: 0.65,
        roughness: 0.48,
    });
    const zincHeapGeo = new THREE.ConeGeometry(0.028, 0.016, 20);
    zincHeapGeo.translate(0, 0.008, 0);
    const zincHeapMesh = new THREE.Mesh(zincHeapGeo, zincMat);
    zincHeapMesh.position.y = 0.002;
    zincHeapMesh.scale.set(0.001, 0.001, 0.001);
    zincHeapMesh.visible = false;
    watchGlassGroup.add(zincHeapMesh);

    // ============================================================================
    // 7. BACK-RIGHT STATION: ZINC POWDER REAGENT JAR & METALLIC SPATULA
    // ============================================================================
    const jarX = 0.44;
    const jarZ = -0.20;
    const znJarGroup = new THREE.Group();
    znJarGroup.position.set(jarX, BENCH_Y, jarZ);
    scene.add(znJarGroup);

    const jarGlass = new THREE.Mesh(
        new THREE.CylinderGeometry(0.042, 0.042, 0.105, 28),
        new THREE.MeshPhysicalMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.42,
            roughness: 0.12,
            depthWrite: false,
        })
    );
    jarGlass.position.y = 0.0525;
    jarGlass.renderOrder = 5;
    znJarGroup.add(jarGlass);

    const jarPowder = new THREE.Mesh(
        new THREE.CylinderGeometry(0.038, 0.038, 0.068, 24),
        zincMat
    );
    jarPowder.position.y = 0.036;
    znJarGroup.add(jarPowder);

    const jarLabel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.043, 0.043, 0.054, 28, 1, true, -0.95, 1.9),
        new THREE.MeshBasicMaterial({
            map: makeLabelTexture('Zn(s)', 'Zinc Powder', '#475569'),
        })
    );
    jarLabel.position.y = 0.054;
    jarLabel.rotation.y = -0.35;
    znJarGroup.add(jarLabel);

    // Metallic Spatula (scoops Zn from jar onto watch glass)
    const spatulaHomePos = new THREE.Vector3(jarX - 0.075, BENCH_Y + 0.008, jarZ + 0.04);
    const spatulaHomeRot = new THREE.Euler(0, 0.45, 0);

    const spatulaGroup = new THREE.Group();
    const spatulaHandle = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.003, 0.145), steelMat);
    spatulaHandle.castShadow = true;
    spatulaGroup.add(spatulaHandle);

    const spatulaScoop = new THREE.Mesh(
        new THREE.CylinderGeometry(0.008, 0.006, 0.026, 12, 1, true, 0, Math.PI),
        steelMat
    );
    spatulaScoop.rotation.x = Math.PI / 2;
    spatulaScoop.rotation.z = Math.PI;
    spatulaScoop.position.set(0, 0.002, 0.082);
    spatulaGroup.add(spatulaScoop);

    // Small Zinc Heap Carried on Spatula Tip
    const spatulaZincMesh = new THREE.Mesh(new THREE.SphereGeometry(0.0075, 12, 12), zincMat);
    spatulaZincMesh.scale.set(1.0, 0.65, 1.35);
    spatulaZincMesh.position.set(0, 0.006, 0.082);
    spatulaZincMesh.visible = false;
    spatulaGroup.add(spatulaZincMesh);

    spatulaGroup.position.copy(spatulaHomePos);
    spatulaGroup.rotation.copy(spatulaHomeRot);
    scene.add(spatulaGroup);

    // ============================================================================
    // 8. 3D FLOATING LABELS & SMOOTH CAMERA PRESETS
    // ============================================================================
    const labelAnchors = [
        {
            title: 'Polystyrene Calorimeter',
            sub: 'In 250 cm³ Support Beaker',
            pos: new THREE.Vector3(caloX, BENCH_Y + 0.21, caloZ),
        },
        {
            title: 'Thermometer (0–60 °C)',
            sub: 'Clamped on Retort Stand',
            pos: new THREE.Vector3(thermWorldX - 0.04, BENCH_Y + 0.46, thermWorldZ),
        },
        {
            title: '50 cm³ Measuring Cylinder',
            sub: '0.5M CuSO₄(aq)',
            pos: new THREE.Vector3(cylHomePos.x, BENCH_Y + 0.29, cylHomePos.z),
        },
        {
            title: 'Calorimetry Data Logger',
            sub: 'Live Temp vs. Time Curve',
            pos: new THREE.Vector3(-0.46, BENCH_Y + 0.23, 0.18),
        },
        {
            title: 'Electronic Balance (0.01 g)',
            sub: 'Watch Glass + 2.00 g Zn(s)',
            pos: new THREE.Vector3(balX, BENCH_Y + 0.14, balZ),
        },
        {
            title: 'Zinc Powder Jar',
            sub: 'Excess Zn(s) Solid',
            pos: new THREE.Vector3(jarX, BENCH_Y + 0.15, jarZ),
        },
    ];

    const cameraPresets = {
        bench: {
            pos: new THREE.Vector3(0.0, 1.38, 2.02),
            target: new THREE.Vector3(0.0, 0.72, 0.02),
        },
        calorimeter: {
            pos: new THREE.Vector3(0.08, 0.96, 0.86),
            target: new THREE.Vector3(0.0, 0.64, 0.02),
        },
        thermometer: {
            pos: new THREE.Vector3(-0.14, 1.02, 0.76),
            target: new THREE.Vector3(-0.02, 0.74, 0.02),
        },
        balance: {
            pos: new THREE.Vector3(0.32, 0.96, 0.78),
            target: new THREE.Vector3(0.40, 0.60, -0.02),
        },
        logger: {
            pos: new THREE.Vector3(-0.26, 0.88, 0.84),
            target: new THREE.Vector3(-0.44, 0.62, 0.14),
        },
    };

    let activeCamTarget = null;
    let lastFrameTime = performance.now();

    controls.addEventListener('start', () => {
        // Release auto-glide immediately if the user manually orbits
        activeCamTarget = null;
    });

    function setCameraPreset(presetName) {
        if (cameraPresets[presetName]) {
            activeCamTarget = {
                pos: cameraPresets[presetName].pos.clone(),
                target: cameraPresets[presetName].target.clone(),
            };
        }
    }

    function updateCamera() {
        const now = performance.now();
        const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
        lastFrameTime = now;

        if (activeCamTarget) {
            // Smooth, unhurried camera glide (independent of monitor refresh rate)
            const alpha = 1 - Math.exp(-3.2 * dt);
            camera.position.lerp(activeCamTarget.pos, alpha);
            controls.target.lerp(activeCamTarget.target, alpha);
            if (
                camera.position.distanceTo(activeCamTarget.pos) < 0.004 &&
                controls.target.distanceTo(activeCamTarget.target) < 0.004
            ) {
                activeCamTarget = null;
            }
        }
        controls.update();
    }

    // Synchronize 3D Apparatus with State Snapshot
    function syncWithState(snapshot) {
        if (!snapshot) return;

        // 1. Measuring Cylinder Liquid Level
        const cylFrac = Math.max(0, Math.min(1, (snapshot.cylinderVolume ?? 50) / 50));
        cylLiquidMesh.visible = cylFrac > 0.01;
        cylLiquidMesh.scale.y = Math.max(0.001, cylFrac);

        // 2. Calorimeter Liquid Level, Color & Meniscus
        const caloFrac = Math.max(0, Math.min(1, (snapshot.calorimeterVolume ?? 0) / 50));
        solutionMesh.visible = caloFrac > 0.01;
        meniscusRing.visible = caloFrac > 0.01;
        solutionMesh.scale.y = Math.max(0.001, caloFrac);
        meniscusRing.position.y = 0.027 + maxLiquidH * caloFrac;

        if (snapshot.solutionColorHex !== undefined) {
            solutionMat.color.setHex(snapshot.solutionColorHex);
        }
        if (snapshot.solutionOpacity !== undefined) {
            solutionMat.opacity = snapshot.solutionOpacity;
        }

        // 3. Reddish-Brown Copper Precipitate Deposit
        const cuAmt = Math.max(0, Math.min(1, snapshot.copperDeposit ?? 0));
        copperMesh.visible = cuAmt > 0.02;
        copperCrumbsGroup.visible = cuAmt > 0.08;
        copperMesh.scale.y = Math.max(0.001, cuAmt);
        copperCrumbsGroup.position.y = 0.027 + 0.012 * cuAmt;
        copperCrumbsGroup.scale.setScalar(0.35 + 0.65 * cuAmt);

        // 4. Mercury Column Height (0 °C to 60 °C)
        const temp = snapshot.currentTemp ?? 22.0;
        mercuryColumn.scale.y = Math.max(0.03, Math.min(1.0, temp / 60.0));

        // 5. Watch Glass Zinc Heap & Electronic Balance LCD
        const znFrac = Math.max(0, Math.min(1, snapshot.zincOnWatchGlass ?? 0));
        zincHeapMesh.visible = znFrac > 0.02;
        const heapScale = 0.25 + 0.75 * znFrac;
        zincHeapMesh.scale.set(heapScale, znFrac, heapScale);
        updateBalanceDisplay(snapshot.balanceMass ?? 0.0);

        // 6. Live 3D Data Logger Screen
        updateLoggerDisplay(
            temp,
            snapshot.elapsedTimeSec ?? 0,
            snapshot.readings || [],
            snapshot.deltaT,
            snapshot.molarEnthalpy
        );

        // 7. Reset All Movable Props Cleanly when Returning to Step 1 Fresh State
        if (snapshot.currentStep === 1 && !snapshot.isAnimating && caloFrac < 0.01) {
            cylinderGroup.position.copy(cylHomePos);
            cylinderGroup.rotation.set(0, 0, 0);
            thermHolderGroup.position.y = thermRaisedY;
            lidGroup.position.copy(lidRestPos);
            stirrerGroup.position.copy(stirrerHomePos);
            stirrerGroup.rotation.copy(stirrerHomeRot);
            watchGlassGroup.position.copy(watchGlassHomePos);
            watchGlassGroup.rotation.set(0, 0, 0);
            spatulaGroup.position.copy(spatulaHomePos);
            spatulaGroup.rotation.copy(spatulaHomeRot);
            spatulaZincMesh.visible = false;
        }
    }

    function onResize() {
        if (!container) return;
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
    }
    window.addEventListener('resize', onResize);

    function cleanup() {
        window.removeEventListener('resize', onResize);
        controls.dispose();
        scaleTex.dispose();
        gradTex.dispose();
        loggerTex.dispose();
        balTex.dispose();
        renderer.dispose();
        if (renderer.domElement && renderer.domElement.parentNode === container) {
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
        refs: {
            BENCH_Y,
            caloX,
            caloZ,
            calorimeterGroup,
            lidGroup,
            lidRestPos,
            lidClosedPos,
            thermHolderGroup,
            thermRaisedY,
            thermImmersedY,
            cylinderGroup,
            cylHomePos,
            stirrerGroup,
            stirrerHomePos,
            stirrerHomeRot,
            watchGlassGroup,
            watchGlassHomePos,
            spatulaGroup,
            spatulaHomePos,
            spatulaHomeRot,
            spatulaZincMesh,
            jarX,
            jarZ,
        },
    };
}