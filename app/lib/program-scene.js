import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function createProgramScene(host, { scrollDriven = true } = {}) {
  const section = host.closest('section');
  const play = section.querySelector('#program-play');
  const replay = section.querySelector('#program-replay');
  const listeners = [];
  const on = (element, name, callback) => { element.addEventListener(name, callback); listeners.push(() => element.removeEventListener(name, callback)); };
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  } catch {
    host.querySelector('[role="status"]').textContent = 'The 3D view is unavailable on this device. Explore our four values below.';
    section.dataset.scrollDriven = 'false';
    play.disabled = replay.disabled = true;
    return () => listeners.forEach(remove => remove());
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.35;
  host.appendChild(renderer.domElement);
  host.querySelector('[role="status"]').hidden = true;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  renderer.domElement.tabIndex = -1;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, .1, 150);
  camera.position.set(15, 18, 24);
  camera.lookAt(0, 0, 0);
  // Fixed presentation: scrolling and browser gestures pass through the scene.
  renderer.domElement.style.pointerEvents = 'none';
  let dirty = true;
  scene.add(new THREE.HemisphereLight(0xd8eaff, 0x142019, 2.2));
  const key = new THREE.DirectionalLight(0xffe6c2, 4);
  key.position.set(-8, 17, 10);
  key.castShadow = true;
  key.shadow.mapSize.set(512, 512);
  Object.assign(key.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: .5, far: 50 });
  key.shadow.bias = -.001;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x92ff66, 2.5);
  rim.position.set(7, 8, -10);
  scene.add(rim);
  const fill = new THREE.DirectionalLight(0x9abfff, 1.5);
  fill.position.set(12, 6, 12);
  scene.add(fill);

  const mat = (color, options = {}) => new THREE.MeshStandardMaterial({ color, roughness: .65, ...options });
  const turf = mat(0x153b2a);
  const dirt = mat(0x9b6b46, { roughness: .95 });
  const chalk = mat(0xf7f4e6);
  const dark = mat(0x10201b, { metalness: .35, roughness: .4 });
  const lime = mat(0x80ff19, { emissive: 0x4ff701, emissiveIntensity: .6 });
  function mesh(geometry, material, parent = scene) {
    const object = new THREE.Mesh(geometry, material);
    object.castShadow = true; object.receiveShadow = true;
    parent.add(object); return object;
  }
  function cylinder(radius, height, material, x, y, z, parent = scene) {
    const object = mesh(new THREE.CylinderGeometry(radius, radius, height, 80), material, parent);
    object.position.set(x, y, z); return object;
  }
  function line(points, material, radius = .025, parent = scene) {
    return mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), Math.max(12, points.length * 2), radius, 6, false), material, parent);
  }
  function segment(a, b, radius, material, parent = scene) {
    const direction = new THREE.Vector3().subVectors(b, a);
    const object = mesh(new THREE.CylinderGeometry(radius, radius, direction.length(), 10), material, parent);
    object.position.copy(a).add(b).multiplyScalar(.5);
    object.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    return object;
  }

  // A miniature field, cut from a solid sculptural plinth.
  cylinder(10.2, .65, dark, 0, -.65, 0);
  cylinder(10.25, .045, lime, 0, -.37, 0);
  cylinder(10.1, .22, turf, 0, -.22, 0);
  for (let i = 0; i < 5; i++) {
    const stripe = mesh(new THREE.RingGeometry(i * 2 + .15, i * 2 + 1, 100), mat(0x1c4833));
    stripe.rotation.x = -Math.PI / 2; stripe.position.y = -.099;
  }
  const infield = mesh(new THREE.BoxGeometry(7.1, .07, 7.1), dirt);
  infield.rotation.y = Math.PI / 4; infield.position.y = -.04;
  const inner = mesh(new THREE.BoxGeometry(4.6, .075, 4.6), turf);
  inner.rotation.y = Math.PI / 4;
  cylinder(.8, .08, dirt, 0, .04, 0);
  const rubber = mesh(new THREE.BoxGeometry(.6, .04, .18), chalk); rubber.position.set(0, .1, 0);
  const bases = [new THREE.Vector3(0, .12, 5), new THREE.Vector3(5, .12, 0), new THREE.Vector3(0, .12, -5), new THREE.Vector3(-5, .12, 0)];
  const baseMeshes = [];
  for (let i = 0; i < 4; i++) {
    const base = mesh(new THREE.BoxGeometry(.55, .12, .55), chalk.clone());
    base.position.copy(bases[i]); base.rotation.y = Math.PI / 4; baseMeshes.push(base);
    const next = bases[(i + 1) % 4];
    segment(bases[i].clone().setY(.065), next.clone().setY(.065), .022, chalk);
  }
  for (const side of [-1, 1]) {
    segment(new THREE.Vector3(0, .02, 5), new THREE.Vector3(side * 9, .02, -4), .026, chalk);
  }
  const fencePoints = [];
  for (let i = 0; i <= 80; i++) {
    const angle = Math.PI * (1.05 + .9 * i / 80);
    fencePoints.push(new THREE.Vector3(Math.cos(angle) * 9.3, .6, Math.sin(angle) * 9.3));
    if (i % 5 === 0) cylinder(.045, 1.15, dark, Math.cos(angle) * 9.3, .48, Math.sin(angle) * 9.3);
  }
  line(fencePoints, lime, .035);
  const fenceBottom = fencePoints.map(p => p.clone().setY(.1));
  line(fenceBottom, dark, .025);

  // A two-post scoreboard just beyond right-center, clear of the ball's arc.
  const scoreboard = new THREE.Group();
  scoreboard.position.set(3.8, 0, -9.5);
  scoreboard.rotation.y = Math.atan2(-3.8, 14.5);
  scene.add(scoreboard);
  for (const x of [-2.1, 2.1]) cylinder(.09, 3.2, dark, x, 1.1, 0, scoreboard);
  const boardFrame = mesh(new THREE.BoxGeometry(6, 2.55, .3), dark, scoreboard);
  boardFrame.position.y = 2.8;
  const boardTrim = mesh(new THREE.BoxGeometry(6.04, .065, .34), lime, scoreboard);
  boardTrim.position.y = 4.08;
  const boardCanvas = document.createElement('canvas');
  boardCanvas.width = 1024; boardCanvas.height = 400;
  const boardContext = boardCanvas.getContext('2d');
  const scoreboardTexture = new THREE.CanvasTexture(boardCanvas);
  scoreboardTexture.colorSpace = THREE.SRGBColorSpace;
  const boardFace = mesh(new THREE.PlaneGeometry(5.75, 2.3), new THREE.MeshBasicMaterial({
    map: scoreboardTexture, toneMapped: false
  }), scoreboard);
  boardFace.position.set(0, 2.8, .16);
  boardFace.castShadow = false;
  let boardState = '';
  function updateScoreboard(homeRun, scored) {
    const next = `${homeRun}-${scored}`;
    if (next === boardState) return;
    boardState = next;
    const ctx = boardContext;
    ctx.fillStyle = '#07140c'; ctx.fillRect(0, 0, 1024, 400);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#88ff35'; ctx.font = '800 56px Manrope, sans-serif';
    ctx.fillText(homeRun ? 'HOME RUN' : 'T-WOLVES', 512, 62);
    ctx.strokeStyle = '#38533e'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(40, 112); ctx.lineTo(984, 112); ctx.stroke();
    ctx.font = '700 31px Manrope, sans-serif'; ctx.fillStyle = '#d3e3d6';
    ['GUEST', 'HOME', 'INNING'].forEach((label, i) => ctx.fillText(label, 190 + i * 322, 160));
    ctx.font = '700 106px Manrope, sans-serif'; ctx.fillStyle = '#c5ff77';
    ['0', scored ? '1' : '0', '1'].forEach((number, i) => ctx.fillText(number, 190 + i * 322, 259));
    ctx.font = '600 24px Manrope, sans-serif'; ctx.fillStyle = '#b2c8b9';
    ctx.fillText('TIMPANOGOS BASEBALL', 512, 365);
    scoreboardTexture.needsUpdate = true;
  }
  updateScoreboard(false, false);

  // Turned maple bat with a wood-grain material and wrapped handle.
  const woodCanvas = document.createElement('canvas'); woodCanvas.width = 128; woodCanvas.height = 512;
  const woodContext = woodCanvas.getContext('2d');
  woodContext.fillStyle = '#c18b4f'; woodContext.fillRect(0, 0, 128, 512);
  for (let i = 0; i < 85; i++) {
    woodContext.strokeStyle = `rgba(92,49,20,${.08 + (i % 5) * .025})`;
    woodContext.beginPath();
    for (let y = 0; y <= 512; y += 8) {
      const x = i * 1.6 + Math.sin(y / 100 + i) * 1.8;
      if (y === 0) woodContext.moveTo(x, y); else woodContext.lineTo(x, y);
    }
    woodContext.stroke();
  }
  const woodTexture = new THREE.CanvasTexture(woodCanvas); woodTexture.colorSpace = THREE.SRGBColorSpace;
  const wood = mat(0xf0d3a3, { map: woodTexture, roughness: .32 });
  const bat = new THREE.Group(); scene.add(bat);
  const profile = [[.19,0],[.24,.05],[.24,.13],[.12,.22],[.115,1.4],[.15,1.9],[.24,2.7],[.33,3.5],[.35,4.4],[.32,4.65],[.23,4.78],[0,4.84]];
  mesh(new THREE.LatheGeometry(profile.map(([x,y]) => new THREE.Vector2(x,y)), 48), wood, bat);
  const grip = cylinder(.127, 1.15, mat(0x152b25), 0, .85, 0, bat);
  for (let i = 0; i < 14; i++) {
    const wrap = mesh(new THREE.TorusGeometry(.129, .012, 4, 24), dark, bat);
    wrap.rotation.x = Math.PI / 2; wrap.position.y = .3 + i * .082;
  }
  grip.castShadow = true;
  // The barrel crosses the incoming ball just in front of home plate.
  const batScale = .4;
  bat.scale.setScalar(batScale);
  bat.position.set(.6 - 4 * batScale, .65, 5);
  bat.rotation.set(0, -1.15, -Math.PI / 2);

  function baseball(radius) {
    const group = new THREE.Group();
    mesh(new THREE.SphereGeometry(radius, 48, 32), mat(0xf4ead7, { roughness: .8 }), group);
    const red = mat(0xc53332);
    // Two inset leather seams with individual herringbone stitches.
    for (const side of [-1, 1]) {
      const seam = [];
      const r = radius * 1.007;
      for (let i = 0; i <= 80; i++) {
        const t = i / 80 * Math.PI * 2;
        const x = side * r * (.42 + .15 * Math.cos(2 * t));
        const circle = Math.sqrt(r * r - x * x);
        seam.push(new THREE.Vector3(x, Math.cos(t) * circle, Math.sin(t) * circle));
      }
      line(seam, red, radius * .012, group);
      for (let i = 0; i < 32; i++) {
        const t = i / 32 * Math.PI * 2;
        const points = [-1, 1].map(sign => {
          const x = side * r * (.42 + .15 * Math.cos(2 * t)) + sign * radius * .06;
          const angle = t + sign * .025;
          const circle = Math.sqrt(r * r - x * x);
          return new THREE.Vector3(x, Math.cos(angle) * circle, Math.sin(angle) * circle);
        });
        segment(points[0], points[1], radius * .012, red, group);
      }
    }
    // Stitching is one draw call per ball, rather than one per stitch.
    const seams = group.children.filter(child => child.material === red);
    const parts = seams.map(child => {
      child.updateMatrix();
      return child.geometry.clone().applyMatrix4(child.matrix);
    });
    const merged = mergeGeometries(parts);
    parts.forEach(part => part.dispose());
    seams.forEach(child => { group.remove(child); child.geometry.dispose(); });
    const stitching = mesh(merged, red, group);
    stitching.castShadow = false;
    return group;
  }
  const ballRadius = .14;
  const hitBall = baseball(ballRadius); scene.add(hitBall);
  const contactTime = 1.2;
  const flightDuration = 3.2;
  const pathStart = contactTime + flightDuration;
  const pathDuration = 3;
  const contact = new THREE.Vector3(.6, .65, 5 - (.35 * batScale + ballRadius));
  // This arc crosses the center-field fence well above its top rail.
  const flightPoints = Array.from({ length: 81 }, (_, i) => {
    const t = i / 80;
    return new THREE.Vector3(
      THREE.MathUtils.lerp(contact.x, -1.5, t),
      THREE.MathUtils.lerp(contact.y, ballRadius, t) + Math.sin(t * Math.PI) * 5,
      THREE.MathUtils.lerp(contact.z, -12.5, t)
    );
  });
  const flightCurve = new THREE.CatmullRomCurve3(flightPoints);
  const flightTrail = line(flightPoints, new THREE.MeshBasicMaterial({
    color: 0xf5ffe8, transparent: true, opacity: .45, toneMapped: false
  }), .018);
  flightTrail.castShadow = false;
  const flightIndexCount = flightTrail.geometry.index.count;
  // Each straight base path reveals from its starting base, then stays lit.
  const pathLights = bases.map((base, i) => {
    const start = base.clone().setY(.14);
    const end = bases[(i + 1) % 4].clone().setY(.14);
    const core = segment(start, end, .065, new THREE.MeshBasicMaterial({ color: 0x8cff35, toneMapped: false }));
    const halo = segment(start, end, .19, new THREE.MeshBasicMaterial({
      color: 0x66ff22, transparent: true, opacity: .18, depthWrite: false, toneMapped: false
    }));
    core.castShadow = halo.castShadow = false;
    return { start, end, core, halo };
  });
  // One lightweight point cloud: celebratory bursts beyond the outfield fence.
  const fireworkCount = 210;
  const fireworkPositions = new Float32Array(fireworkCount * 3);
  const fireworkColors = new Float32Array(fireworkCount * 3);
  const sparks = Array.from({ length: fireworkCount }, (_, i) => {
    const burst = Math.floor(i / 70);
    const j = i % 70;
    const azimuth = j * 2.399963;
    const vertical = 1 - 2 * (j + .5) / 70;
    const radial = Math.sqrt(1 - vertical * vertical);
    const speed = 1.8 + (j % 7) * .13;
    const color = new THREE.Color([0x8cff35, 0xffd680, 0xe8fff2][burst]);
    color.toArray(fireworkColors, i * 3);
    return {
      origin: new THREE.Vector3([-4, .2, 4.5][burst], [4, 5.2, 4.4][burst], [-9, -11, -8.8][burst]),
      velocity: new THREE.Vector3(Math.cos(azimuth) * radial * speed, vertical * speed, Math.sin(azimuth) * radial * speed),
      delay: burst * .28
    };
  });
  const fireworkGeometry = new THREE.BufferGeometry();
  fireworkGeometry.setAttribute('position', new THREE.BufferAttribute(fireworkPositions, 3).setUsage(THREE.DynamicDrawUsage));
  fireworkGeometry.setAttribute('color', new THREE.BufferAttribute(fireworkColors, 3));
  const sparkColor = new THREE.Color();
  const fireworkMaterial = new THREE.PointsMaterial({
    size: .16, vertexColors: true, transparent: true, opacity: 1,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false
  });
  const fireworks = new THREE.Points(fireworkGeometry, fireworkMaterial);
  fireworks.frustumCulled = false;
  fireworks.visible = false;
  scene.add(fireworks);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let playing = false;
  let elapsed = 0;
  let visible = false;
  let last = performance.now();
  let frame;
  let destroyed = false;
  const duration = pathStart + pathDuration;
  let cachedScrollMetrics = null;
  let lastShadowTime = -1;
  function requestRender() {
    if (!frame && !destroyed && visible && !document.hidden) frame = requestAnimationFrame(tick);
  }
  function invalidate() {
    dirty = true;
    requestRender();
  }
  const sticky = section.querySelector('.program-3d-sticky');
  function scrollMetrics() {
    if (cachedScrollMetrics) return cachedScrollMetrics;
    const top = Number.parseFloat(getComputedStyle(sticky).top) || 0;
    cachedScrollMetrics = {
      start: section.getBoundingClientRect().top + window.scrollY - top,
      distance: Math.max(1, section.offsetHeight - sticky.offsetHeight)
    };
    return cachedScrollMetrics;
  }
  function syncScroll() {
    if (!scrollDriven || reducedMotion.matches) return;
    const { start, distance } = scrollMetrics();
    const next = THREE.MathUtils.clamp((window.scrollY - start) / distance, 0, 1) * duration;
    if (Math.abs(next - elapsed) > .00001) { elapsed = next; invalidate(); }
  }
  on(window, 'scroll', syncScroll);
  on(window, 'resize', () => { cachedScrollMetrics = null; syncScroll(); invalidate(); });
  function syncPlay() {
    invalidate();
    play.textContent = playing ? 'Pause simulation' : (elapsed >= duration ? 'Play again' : 'Play simulation');
    play.setAttribute('aria-pressed', String(playing));
  }
  on(play, 'click', () => { if (elapsed >= duration) elapsed = 0; playing = !playing; syncPlay(); });
  on(replay, 'click', () => { elapsed = 0; playing = true; syncPlay(); });
  const onMotion = () => {
    scrollDriven = !reducedMotion.matches;
    section.dataset.scrollDriven = String(scrollDriven);
    cachedScrollMetrics = null;
    playing = false;
    if (scrollDriven) syncScroll();
    else elapsed = duration;
    syncPlay();
  };
  reducedMotion.addEventListener('change', onMotion);
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    last = performance.now();
    if (visible) { syncScroll(); invalidate(); }
    else { cancelAnimationFrame(frame); frame = 0; }
  }); observer.observe(host);
  on(document, 'visibilitychange', () => {
    if (document.hidden) { cancelAnimationFrame(frame); frame = 0; }
    else { last = performance.now(); syncScroll(); invalidate(); }
  });
  const layoutObserver = new ResizeObserver(() => {
    cachedScrollMetrics = null;
    syncScroll();
  });
  layoutObserver.observe(section);
  if (section.closest('main')) layoutObserver.observe(section.closest('main'));
  document.fonts?.ready.then(() => {
    if (destroyed) return;
    cachedScrollMetrics = null;
    syncScroll();
  });
  function fitMobileCamera(width, height) {
    camera.clearViewOffset();
    camera.updateMatrixWorld();
    const points = [];
    for (let i = 0; i < 48; i++) {
      const angle = i / 48 * Math.PI * 2;
      points.push(new THREE.Vector3(Math.cos(angle) * 10.3, -.95, Math.sin(angle) * 10.3));
    }
    scoreboard.updateWorldMatrix(true, true);
    for (const x of [-3.05, 3.05]) for (const y of [1.5, 4.15]) {
      points.push(scoreboard.localToWorld(new THREE.Vector3(x, y, .2)));
    }
    // Keep the ball's arc and the highest fireworks inside the enlarged frame.
    points.push(new THREE.Vector3(0, 7.2, -11));
    let left = Infinity, right = -Infinity, bottom = Infinity, top = -Infinity;
    points.forEach(point => {
      point.applyMatrix4(camera.matrixWorldInverse);
      const x = point.x / -point.z, y = point.y / -point.z;
      left = Math.min(left, x); right = Math.max(right, x);
      bottom = Math.min(bottom, y); top = Math.max(top, y);
    });
    const tangent = Math.max((right - left) / (2 * camera.aspect * .96), (top - bottom) / (2 * .94));
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(tangent));
    // Center the actual field bounds instead of wasting space above the scene.
    camera.setViewOffset(width, height,
      (left + right) / (2 * tangent * camera.aspect) * width / 2,
      -(bottom + top) / (2 * tangent) * height / 2,
      width, height);
  }
  const resize = new ResizeObserver(() => {
    const { width, height } = host.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setSize(width, height, false); camera.aspect = width / height;
    if (window.matchMedia('(max-width: 700px)').matches) fitMobileCamera(width, height);
    else {
      camera.clearViewOffset();
      camera.fov = scrollDriven ? 32 : 36;
      camera.updateProjectionMatrix();
    }
    cachedScrollMetrics = null;
    syncScroll();
    invalidate();
  }); resize.observe(host);
  function renderPose() {
    const progress = elapsed >= duration ? 1 : THREE.MathUtils.clamp((elapsed - pathStart) / pathDuration, 0, 1);
    updateScoreboard(elapsed >= pathStart, progress >= 1);
    pathLights.forEach(({ start, end, core, halo }, i) => {
      const fill = THREE.MathUtils.clamp(progress * 4 - i, 0, 1);
      for (const light of [core, halo]) {
        light.visible = fill > 0;
        light.scale.y = Math.max(fill, .0001);
        light.position.copy(start).lerp(end, fill / 2);
      }
    });
    baseMeshes.forEach((base, i) => {
      const reached = progress >= ((i === 0 ? 4 : i) / 4);
      base.material.color.set(reached ? 0x91ff2e : 0xf7f4e6);
      base.material.emissive.set(reached ? 0x4b9b0b : 0x000000);
    });

    // The ball crosses the fence at roughly 81% of its flight.
    const celebrationTime = elapsed - (contactTime + flightDuration * .84);
    fireworks.visible = !reducedMotion.matches && celebrationTime >= 0 && celebrationTime < 2.5;
    if (fireworks.visible) {
      sparks.forEach(({ origin, velocity, delay }, i) => {
        const age = celebrationTime - delay;
        const visible = age >= 0 && age < 1.85;
        const offset = i * 3;
        fireworkPositions[offset] = visible ? origin.x + velocity.x * age : 0;
        fireworkPositions[offset + 1] = visible ? origin.y + velocity.y * age - .95 * age * age : -100;
        fireworkPositions[offset + 2] = visible ? origin.z + velocity.z * age : 0;
        const brightness = visible ? Math.max(0, 1 - age / 2.2) ** .6 : 0;
        const color = [0x8cff35, 0xffd680, 0xe8fff2][Math.floor(i / 70)];
        // Reuse the existing color object rather than allocate during playback.
        sparkColor.setHex(color).multiplyScalar(brightness).toArray(fireworkColors, offset);
      });
      fireworkGeometry.attributes.position.needsUpdate = true;
      fireworkGeometry.attributes.color.needsUpdate = true;
    }

    const windup = THREE.MathUtils.clamp((elapsed - .5) / (contactTime - .5), 0, 1);
    const followThrough = THREE.MathUtils.clamp((elapsed - contactTime) / .7, 0, 1);
    bat.rotation.y = elapsed <= contactTime
      ? -1.15 + 1.15 * windup * windup
      : 1.4 * (1 - (1 - followThrough) ** 2);
    const flight = THREE.MathUtils.clamp((elapsed - contactTime) / flightDuration, 0, 1);
    hitBall.visible = elapsed < pathStart;
    if (elapsed < contactTime) {
      // The incoming pitch reaches the barrel at exactly contactTime.
      hitBall.position.set(contact.x, contact.y, THREE.MathUtils.lerp(-.8, contact.z, elapsed / contactTime));
    } else {
      hitBall.position.copy(flightCurve.getPoint(flight));
    }
    hitBall.rotation.set(elapsed * 4, elapsed * 2, .3);
    flightTrail.visible = elapsed >= contactTime;
    // Reveal complete tube triangles; no per-frame geometry allocations.
    flightTrail.geometry.setDrawRange(0, Math.floor(flightIndexCount * flight / 6) * 6);

  }
  onMotion();
  function tick(now) {
    if (destroyed) return;
    frame = 0;
    const delta = Math.min((now - last) / 1000, .05); last = now;
    if (!visible || document.hidden) return;
    if (playing) {
      elapsed = Math.min(duration, elapsed + delta);
      if (elapsed === duration) { playing = false; syncPlay(); }
    }
    if (playing || dirty) {
      renderPose();
      // Only the bat and ball move shadows. Base lights/fireworks need no shadow pass.
      if (elapsed < pathStart || lastShadowTime < pathStart) {
        renderer.shadowMap.needsUpdate = true;
        lastShadowTime = elapsed;
      }
      renderer.render(scene, camera);
      dirty = false;
    }
    if (playing) requestRender();
  }
  requestRender();
  // Handle context loss without leaving visitors with a blank stage.
  on(renderer.domElement, 'webglcontextlost', event => {
    event.preventDefault(); playing = false; syncPlay();
    const message = host.querySelector('[role="status"]'); message.hidden = false;
    message.textContent = 'The 3D view was interrupted. Reload the page to try again, or explore our values below.';
  });
  return () => {
    destroyed = true; cancelAnimationFrame(frame); observer.disconnect(); resize.disconnect(); layoutObserver.disconnect();
    reducedMotion.removeEventListener('change', onMotion); listeners.forEach(remove => remove());
    const geometries = new Set(); const materials = new Set();
    scene.traverse(object => {
      if (object.geometry) geometries.add(object.geometry);
      if (object.material) (Array.isArray(object.material) ? object.material : [object.material]).forEach(material => materials.add(material));
    });
    geometries.forEach(geometry => geometry.dispose()); materials.forEach(material => material.dispose());
    woodTexture.dispose(); scoreboardTexture.dispose(); renderer.dispose(); renderer.domElement.remove();
  };
}
