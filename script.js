const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2('#071032', 0.017);

const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.25, 900);
camera.position.set(0, 22, 42);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

document.getElementById('game-root').appendChild(renderer.domElement);

const ambientLight = new THREE.HemisphereLight(0xb3d3ff, 0x081b38, 0.55);
scene.add(ambientLight);

const keyLight = new THREE.DirectionalLight(0xffffff, 1.05);
keyLight.position.set(24, 40, 16);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.near = 1;
keyLight.shadow.camera.far = 120;
keyLight.shadow.camera.left = -38;
keyLight.shadow.camera.right = 38;
keyLight.shadow.camera.top = 38;
keyLight.shadow.camera.bottom = -38;
scene.add(keyLight);

const fillLight = new THREE.PointLight(0x6ab8ff, 0.75, 86);
fillLight.position.set(-20, 12, -22);
scene.add(fillLight);

const floorGeo = new THREE.CircleGeometry(80, 128);
const floorMat = new THREE.MeshStandardMaterial({ color: 0x091a3d, metalness: 0.05, roughness: 0.5 });
const floor = new THREE.Mesh(floorGeo, floorMat);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

const grid = new THREE.GridHelper(160, 64, 0x3a6ab5, 0x132b5a);
grid.position.y = 0.04;
grid.material.opacity = 0.22;
grid.material.transparent = true;
scene.add(grid);

const boundary = new THREE.Mesh(
  new THREE.CylinderGeometry(80, 80, 6, 90, 1, true),
  new THREE.MeshStandardMaterial({ color: 0x0b2349, roughness: 0.6, side: THREE.BackSide, transparent: true, opacity: 0.75 })
);
boundary.position.y = 3;
scene.add(boundary);

const starGeo = new THREE.BufferGeometry();
const starCount = 900;
const starPositions = new Float32Array(starCount * 3);
for (let i = 0; i < starCount * 3; i += 3) {
  starPositions[i] = (Math.random() - 0.5) * 260;
  starPositions[i + 1] = Math.random() * 120 + 8;
  starPositions[i + 2] = (Math.random() - 0.5) * 260;
}
starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
const starMaterial = new THREE.PointsMaterial({ color: 0xa0d8ff, size: 0.22, transparent: true, opacity: 0.68 });
const starField = new THREE.Points(starGeo, starMaterial);
scene.add(starField);

const player = new THREE.Mesh(
  new THREE.SphereGeometry(2.4, 42, 42),
  new THREE.MeshPhysicalMaterial({ color: 0x89c4ff, metalness: 0.2, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.12 })
);
player.castShadow = true;
player.position.set(0, 2.4, 0);
scene.add(player);

const glow = new THREE.Mesh(
  new THREE.SphereGeometry(2.9, 32, 32),
  new THREE.MeshBasicMaterial({ color: 0x88ccff, transparent: true, opacity: 0.14 })
);
glow.position.copy(player.position);
scene.add(glow);

const collectibleGroup = new THREE.Group();
scene.add(collectibleGroup);

const collectibleColors = [0xff8c69, 0xffdd6b, 0x7cf7a3, 0x8c9bff, 0xc88cff, 0x5ee0ff];

function createCollectible() {
  const geometry = new THREE.SphereGeometry(1.2, 32, 32);
  const color = collectibleColors[Math.floor(Math.random() * collectibleColors.length)];
  const material = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.35, roughness: 0.2, metalness: 0.2 });
  const mesh = new THREE.Mesh(geometry, material);
  const radius = 72;
  const angle = Math.random() * Math.PI * 2;
  mesh.position.set(Math.cos(angle) * (radius * 0.68 + Math.random() * 12), 1.2, Math.sin(angle) * (radius * 0.68 + Math.random() * 12));
  mesh.userData.points = 10 + Math.floor(Math.random() * 16);
  mesh.userData.speed = 0.003 + Math.random() * 0.004;
  mesh.castShadow = true;
  collectibleGroup.add(mesh);
}

for (let i = 0; i < 24; i++) {
  createCollectible();
}

const particleGeo = new THREE.SphereGeometry(0.26, 10, 10);
const particleMat = new THREE.MeshBasicMaterial({ color: 0xd8f5ff, transparent: true, opacity: 0.72 });
const particles = Array.from({ length: 24 }, () => {
  const mesh = new THREE.Mesh(particleGeo, particleMat);
  mesh.position.set((Math.random() - 0.5) * 96, Math.random() * 8 + 2, (Math.random() - 0.5) * 96);
  scene.add(mesh);
  return mesh;
});

const state = {
  score: 0,
  collected: 0,
  timeLeft: 90,
  active: false,
  elapsed: 0,
  velocity: new THREE.Vector3(0, 0, 0),
  targetVelocity: new THREE.Vector3(0, 0, 0),
  canMove: true,
};

const keys = { ArrowUp: false, ArrowDown: false, ArrowLeft: false, ArrowRight: false, KeyW: false, KeyS: false, KeyA: false, KeyD: false };

const hud = {
  score: document.getElementById('score-value'),
  collected: document.getElementById('collected-value'),
  timer: document.getElementById('timer-value'),
  status: document.getElementById('status-text'),
};

function updateUI() {
  hud.score.textContent = state.score.toString().padStart(3, '0');
  hud.collected.textContent = state.collected;
  hud.timer.textContent = `${state.timeLeft}s`;
}

function setStatus(message) {
  hud.status.textContent = message;
}

function resetGame() {
  state.score = 0;
  state.collected = 0;
  state.timeLeft = 90;
  state.elapsed = 0;
  player.position.set(0, 2.4, 0);
  player.material.color.setHex(0x89c4ff);
  state.velocity.set(0, 0, 0);
  state.targetVelocity.set(0, 0, 0);
  collectibleGroup.clear();
  for (let i = 0; i < 24; i++) createCollectible();
  updateUI();
  setStatus('הקש על התחלה כדי לצאת לדרך');
  document.getElementById('retry-btn').textContent = 'התחל';
}

function startGame() {
  state.active = true;
  state.timeLeft = 90;
  state.elapsed = 0;
  updateUI();
  document.getElementById('game-overlay').classList.remove('visible');
  setStatus('לכוד את כל הכדורים לפני שהזמן נגמר!');
}

function endGame(won = false) {
  state.active = false;
  document.getElementById('game-overlay').classList.add('visible');
  const scoreText = document.getElementById('final-score');
  const overlayTitle = document.getElementById('overlay-title');
  overlayTitle.textContent = won ? 'ניצחון של עיגול!' : 'המשחק נגמר';
  scoreText.textContent = `${state.score} נקודות`;
}

function clampPosition(vector, radius = 2.4) {
  const max = 76 - radius;
  vector.x = Math.max(Math.min(vector.x, max), -max);
  vector.z = Math.max(Math.min(vector.z, max), -max);
}

function updateMovement(delta) {
  const speed = 19.5;
  const inputX = (keys.ArrowLeft || keys.KeyA ? -1 : 0) + (keys.ArrowRight || keys.KeyD ? 1 : 0);
  const inputZ = (keys.ArrowUp || keys.KeyW ? -1 : 0) + (keys.ArrowDown || keys.KeyS ? 1 : 0);
  state.targetVelocity.set(inputX, 0, inputZ).normalize().multiplyScalar(speed);
  state.velocity.lerp(state.targetVelocity, 0.12);
  player.position.addScaledVector(state.velocity, delta);
  clampPosition(player.position);
  glow.position.copy(player.position);
}

function collectIfClose(item) {
  const distance = item.position.distanceTo(player.position);
  if (distance < 3.4) {
    state.score += item.userData.points;
    state.collected += 1;
    if (state.collected % 6 === 0) {
      player.material.color.offsetHSL(0.03, 0.04, 0.02);
      glow.material.opacity = Math.min(0.34, glow.material.opacity + 0.01);
    }
    collectibleGroup.remove(item);
    if (Math.random() < 0.8) createCollectible();
    updateUI();
  }
}

function animateCollectible(object, elapsed) {
  object.position.y = 1.2 + Math.sin(elapsed * 2 + object.id) * 0.18;
  const x = object.position.x;
  const z = object.position.z;
  const angle = Math.atan2(z, x) + object.userData.speed * 60;
  const radius = Math.sqrt(x * x + z * z);
  object.position.x = Math.cos(angle) * radius;
  object.position.z = Math.sin(angle) * radius;
}

let lastTime = performance.now();
function loop(now) {
  const delta = Math.min(0.048, (now - lastTime) / 1000);
  lastTime = now;
  if (state.active) {
    updateMovement(delta);
    state.elapsed += delta;
    if (state.elapsed >= 1) {
      state.elapsed -= 1;
      state.timeLeft -= 1;
      updateUI();
      if (state.timeLeft <= 0) {
        endGame(false);
      }
    }
    collectibleGroup.children.forEach((collectible) => {
      animateCollectible(collectible, now * 0.001);
      collectIfClose(collectible);
    });
    if (state.collected >= 48) {
      endGame(true);
    }
  }

  starField.rotation.y += delta * 0.01;
  camera.position.lerp(new THREE.Vector3(player.position.x * 0.18, 24, player.position.z * 0.18 + 42), 0.04);
  camera.lookAt(player.position.x, 3.2, player.position.z);
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

window.addEventListener('keydown', (event) => {
  if (event.code in keys) keys[event.code] = true;
});
window.addEventListener('keyup', (event) => {
  if (event.code in keys) keys[event.code] = false;
});

document.getElementById('start-btn').addEventListener('click', () => {
  if (!state.active) startGame();
});

document.getElementById('retry-btn').addEventListener('click', () => {
  resetGame();
  startGame();
});

resetGame();
loop(lastTime);
