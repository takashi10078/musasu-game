import * as THREE from 'three';
import './style.css';

const titleBgm = new Audio(`${import.meta.env.BASE_URL}audio/title-bgm.mp3`);
titleBgm.loop = true;
titleBgm.volume = .38;
titleBgm.preload = 'auto';
const damageSound = new Audio(`${import.meta.env.BASE_URL}audio/damage.mp3`);
damageSound.volume = .62;
damageSound.preload = 'auto';

function playDamageSound() {
  damageSound.currentTime = 0;
  damageSound.play().catch(() => {});
}

const characters = [
  { id: 'shuuzu', name: 'しゅうず', type: 'バランス', role: '攻撃とHPのバランス型', maxHp: 100, attackDamage: 1, attackMotionSpeed: 1.35, npcAttackCooldown: 2.6, imagePath: 'models/しゅうず/Gemini_Generated_Image_y9d50dy9d50dy9d5.jpeg', emoji: '🐻', color: 0xe99258, accent: '#e99258', walkPath: 'models/しゅうず/しゅうず歩く.glb', attackPath: 'models/しゅうず/しゅうずパンチ.glb' },
  { id: 'reni', name: 'れに', type: '攻撃', role: '攻撃力が高い', maxHp: 80, attackDamage: 1.6, attackMotionSpeed: 1.8, npcAttackCooldown: 2.5, imagePath: 'models/れに/Gemini_Generated_Image_o6n64do6n64do6n6.jpeg', emoji: '🐰', color: 0xe987aa, accent: '#e987aa', walkPath: 'models/れに/れに歩く.glb', attackPath: 'models/れに/れにパンチ.glb' },
  { id: 'mayo', name: 'まよ', type: 'HP', role: 'HPが高い', maxHp: 150, attackDamage: .75, attackMotionSpeed: 1.25, npcAttackCooldown: 2.8, imagePath: 'models/まよ/Gemini_Generated_Image_i1ba18i1ba18i1ba.jpeg', emoji: '🐸', color: 0x72b982, accent: '#72b982', walkPath: 'models/まよ/まよ歩く.glb', attackPath: 'models/まよ/まよ蹴る.glb' },
];
// Shared game settings for enemy spawning and later combat implementation.
const gameSettings = {
  enemyName: 'むさす',
  enemyCount: 20,
  waves: 4,
  enemiesPerWave: 5,
  enemyWalkPath: 'models/むさす/むさす歩く.glb',
  enemyAttackPath: 'models/むさす/むさすパンチ.glb',
  enemyAttackMotionSpeed: 1.5,
};
let modelLoaderPromise;
let skeletonClonePromise;
const gltfCache = new Map();
const motionSetCache = new Map();

const canvas = document.querySelector('#game-canvas');
const ui = document.querySelector('#ui-layer');
const scene = new THREE.Scene();
scene.background = new THREE.Color('#a8e3e8');
scene.fog = new THREE.Fog('#a8e3e8', 14, 31);
const camera = new THREE.PerspectiveCamera(42, 1, .1, 80);
camera.position.set(9, 13, 16);
camera.lookAt(0, 0, 0);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'low-power' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;
scene.add(new THREE.HemisphereLight(0xffffff, 0x689b79, 2));
const sun = new THREE.DirectionalLight(0xfff1cf, 3.4);
sun.position.set(-5, 12, 7);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
scene.add(sun);

const arena = new THREE.Group();
scene.add(arena);
let selected = 0;
let currentScreen = 'title';
let buddyModels = [];
let previewGroup = null;
let previewModels = [];
let leader = null;
let enemies = [];
let wave = 0;
let defeated = 0;
let playerHp = 100;
let playerMaxHp = 100;
let nextWaveAt = 0;
let attackReady = 0;
let specialReady = 0;
let damageFlashAt = 0;
const movement = new THREE.Vector2();
const keysDown = new Set();
const clock = new THREE.Clock();

function mat(color, roughness = .82) { return new THREE.MeshStandardMaterial({ color, roughness }); }
function addMesh(parent, geometry, material, position, scale) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  if (scale) mesh.scale.set(...scale);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
function makeBuddy(character, position) {
  const root = new THREE.Group();
  root.position.set(...position);
  root.userData.character = character;
  const visual = new THREE.Group();
  root.add(visual);
  const body = mat(character.color);
  const cream = mat(0xffedcf);
  const dark = mat(0x554540);
  const eye = mat(0x302c32);
  addMesh(visual, new THREE.SphereGeometry(.5, 14, 12), body, [0, .67, 0], [1, 1.06, .82]);
  addMesh(visual, new THREE.SphereGeometry(.34, 14, 12), cream, [0, .59, .32], [1, .72, .16]);
  addMesh(visual, new THREE.SphereGeometry(.34, 14, 12), body, [-.31, 1.13, 0], [.56, .72, .5]);
  addMesh(visual, new THREE.SphereGeometry(.34, 14, 12), body, [.31, 1.13, 0], [.56, .72, .5]);
  addMesh(visual, new THREE.SphereGeometry(.052, 8, 8), eye, [-.16, .77, .443]);
  addMesh(visual, new THREE.SphereGeometry(.052, 8, 8), eye, [.16, .77, .443]);
  addMesh(visual, new THREE.SphereGeometry(.07, 8, 8), dark, [0, .65, .49], [1.1, .72, .5]);
  const nameTag = makeLabel(character.name);
  root.add(nameTag);
  root.userData.nameTag = nameTag;
  for (const side of [-1, 1]) {
    addMesh(visual, new THREE.SphereGeometry(.19, 10, 8), body, [side * .39, .28, .01], [.7, .65, .9]);
    addMesh(visual, new THREE.SphereGeometry(.18, 10, 8), body, [side * .51, .52, .12], [.9, .6, .65]);
  }
  loadCharacterAnimations(root, visual, character);
  root.userData.phase = Math.random() * Math.PI * 2;
  return root;
}
function loadGltf(path) {
  if (!gltfCache.has(path)) {
    const url = new URL(`${import.meta.env.BASE_URL}${path}`, window.location.href).href;
    modelLoaderPromise ||= import('three/addons/loaders/GLTFLoader.js').then(({ GLTFLoader }) => new GLTFLoader());
    const promise = modelLoaderPromise.then(loader => new Promise((resolve, reject) => loader.load(url, resolve, undefined, reject)));
    gltfCache.set(path, promise);
    promise.catch(() => gltfCache.delete(path));
  }
  return gltfCache.get(path);
}
function getMotionSet(walkPath, attackPath) {
  const key = `${walkPath}|${attackPath}`;
  if (!motionSetCache.has(key)) {
    const promise = Promise.all([loadGltf(walkPath), loadGltf(attackPath)]).then(([walkGltf, attackGltf]) => {
      const clips = {
        walk: walkGltf.animations.find(clip => /walk/i.test(clip.name)) || walkGltf.animations[0],
        attack: attackGltf.animations[0],
        scene: walkGltf.scene,
      };
      attackGltf.scene.traverse(object => {
        if (!object.isMesh) return;
        object.geometry?.dispose();
        (Array.isArray(object.material) ? object.material : [object.material]).forEach(material => material?.dispose());
      });
      gltfCache.delete(attackPath);
      return clips;
    });
    motionSetCache.set(key, promise);
    promise.catch(() => motionSetCache.delete(key));
  }
  return motionSetCache.get(key);
}
async function loadCharacterAnimations(actor, container, character) {
  try {
    const clips = await getMotionSet(character.walkPath, character.attackPath);
    const { clone } = await (skeletonClonePromise ||= import('three/addons/utils/SkeletonUtils.js'));
    const model = clone(clips.scene);
    const bounds = new THREE.Box3().setFromObject(model);
    const size = bounds.getSize(new THREE.Vector3());
    if (size.y <= 0) return;
    model.scale.setScalar(1.5 / size.y);
    model.position.set(-((bounds.min.x + bounds.max.x) / 2) * model.scale.x, -bounds.min.y * model.scale.y, -((bounds.min.z + bounds.max.z) / 2) * model.scale.z);
    model.traverse(object => { if (object.isMesh) { object.castShadow = true; object.receiveShadow = true; } });
    container.children.forEach(child => {
      child.traverse(object => {
        if (!object.isMesh) return;
        object.geometry?.dispose();
        (Array.isArray(object.material) ? object.material : [object.material]).forEach(material => material?.dispose());
      });
    });
    container.clear();
    container.add(model);
    const mixer = new THREE.AnimationMixer(model);
    actor.userData.sharesModelAssets = true;
    actor.userData.motionActions = {
      mixer,
      walk: clips.walk ? mixer.clipAction(clips.walk) : null,
      attack: clips.attack ? mixer.clipAction(clips.attack) : null,
      current: null,
    };
    if (actor.userData.previewAttack) playMotion(actor, 'attack', true);
    else playMotion(actor, 'walk');
  } catch (error) {
    console.warn(`${character.name}のアニメーションモデルを読み込めませんでした。仮モデルを表示します。`, error);
  }
}
function playMotion(actor, name, repeatAttack = false) {
  const actions = actor?.userData.motionActions;
  if (name === 'idle') {
    name = 'walk'; // Play the walk cycle in place instead of returning to the bind/T-pose.
  }
  const next = actions?.[name];
  if (!next) {
    actor.userData.motionName = name;
    if (name === 'attack') actor.userData.attackLockUntil = clock.elapsedTime + .65;
    return;
  }
  if (actions.current === next && (next.isRunning() || next.paused)) {
    actor.userData.motionName = name;
    next.timeScale = actor.userData.isMoving ? 1 : .62;
    return;
  }
  const previous = actions.current;
  next.reset();
  const attackSpeed = actor.userData.character?.attackMotionSpeed || actor.userData.attackMotionSpeed || 1;
  if (name === 'attack' && !repeatAttack) {
    next.setLoop(THREE.LoopOnce, 1);
    next.clampWhenFinished = true;
  } else {
    next.paused = false;
    next.setLoop(THREE.LoopRepeat, Infinity);
    next.clampWhenFinished = false;
    next.timeScale = name === 'walk' && !actor.userData.isMoving ? .62 : 1;
  }
  if (name === 'attack') next.timeScale = repeatAttack ? 1 : attackSpeed;
  next.play();
  if (name === 'attack' && !repeatAttack) actor.userData.attackLockUntil = clock.elapsedTime + Math.max(.65, next.getClip().duration / attackSpeed);
  if (previous && previous !== next) previous.crossFadeTo(next, .12, false);
  actions.current = next;
  actor.userData.motionName = name;
}
function updateActorAnimation(actor, delta) {
  actor.userData.motionActions?.mixer.update(delta);
  const actions = actor.userData.motionActions;
  if (actor.userData.motionName === 'attack' && clock.elapsedTime >= (actor.userData.attackLockUntil || 0)) {
    if (actor.userData.previewAttack) {
      playMotion(actor, 'attack', true);
    } else {
      playMotion(actor, actor.userData.isMoving ? 'walk' : 'idle');
      if (actor !== leader && buddyModels.includes(actor)) {
        actor.userData.nextAttack = clock.elapsedTime + actor.userData.character.npcAttackCooldown;
      }
    }
  }
}
function makeLabel(text, fill = '#fff7df', ink = '#426f62') {
  const labelCanvas = document.createElement('canvas');
  labelCanvas.width = 256; labelCanvas.height = 64;
  const ctx = labelCanvas.getContext('2d');
  ctx.fillStyle = fill; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.roundRect(14, 8, 228, 48, 22); ctx.fill(); ctx.stroke();
  ctx.fillStyle = ink; ctx.font = 'bold 30px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 128, 33);
  const texture = new THREE.CanvasTexture(labelCanvas);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false }));
  sprite.scale.set(1.7, .43, 1); sprite.position.y = 2.05;
  return sprite;
}
function makeEnemyHealthBar() {
  const barCanvas = document.createElement('canvas');
  barCanvas.width = 160; barCanvas.height = 28;
  const ctx = barCanvas.getContext('2d');
  const texture = new THREE.CanvasTexture(barCanvas);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false }));
  sprite.scale.set(1.05, .18, 1);
  sprite.position.y = 1.76;
  sprite.userData.ctx = ctx;
  sprite.userData.canvas = barCanvas;
  sprite.userData.texture = texture;
  return sprite;
}
function updateEnemyHealthBar(enemy) {
  const bar = enemy.userData.healthBar;
  if (!bar) return;
  const { ctx, canvas, texture } = bar.userData;
  const ratio = THREE.MathUtils.clamp(enemy.userData.hp / enemy.userData.maxHp, 0, 1);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#5d424e'; ctx.beginPath(); ctx.roundRect(1, 2, 158, 24, 12); ctx.fill();
  ctx.fillStyle = '#e66c76'; ctx.beginPath(); ctx.roundRect(5, 6, 150, 16, 8); ctx.fill();
  if (ratio > 0) { ctx.fillStyle = '#8bd172'; ctx.beginPath(); ctx.roundRect(5, 6, Math.max(8, 150 * ratio), 16, 8); ctx.fill(); }
  texture.needsUpdate = true;
}
function makeEnemy(position) {
  const root = new THREE.Group();
  root.position.set(...position);
  const visual = new THREE.Group();
  root.add(visual);
  const red = mat(0x9a5b82), light = mat(0xf7d4be), dark = mat(0x443548);
  addMesh(visual, new THREE.SphereGeometry(.5, 12, 10), red, [0, .62, 0], [1, .95, .82]);
  addMesh(visual, new THREE.SphereGeometry(.27, 12, 10), light, [0, .56, .37], [1, .72, .18]);
  addMesh(visual, new THREE.ConeGeometry(.18, .42, 7), red, [-.28, 1.17, 0], [1, 1, .8]).rotation.z = .28;
  addMesh(visual, new THREE.ConeGeometry(.18, .42, 7), red, [.28, 1.17, 0], [1, 1, .8]).rotation.z = -.28;
  for (const side of [-1, 1]) addMesh(visual, new THREE.SphereGeometry(.052, 8, 8), dark, [side * .15, .72, .48]);
  addMesh(visual, new THREE.SphereGeometry(.18, 8, 8), mat(0xffd76a), [0, .35, .49], [.8, .55, .45]);
  loadCharacterAnimations(root, visual, { name: gameSettings.enemyName, walkPath: gameSettings.enemyWalkPath, attackPath: gameSettings.enemyAttackPath });
  root.userData.attackMotionSpeed = gameSettings.enemyAttackMotionSpeed;
  root.add(makeLabel(gameSettings.enemyName, '#fff1f2', '#985676'));
  root.userData.hp = 2;
  root.userData.maxHp = 2;
  root.userData.healthBar = makeEnemyHealthBar();
  root.add(root.userData.healthBar);
  updateEnemyHealthBar(root);
  root.userData.nextHit = 0;
  root.userData.phase = Math.random() * Math.PI * 2;
  return root;
}
function updateHud() {
  const hpFill = document.querySelector('#hp-fill');
  const progress = document.querySelector('#progress-label');
  const waveLabel = document.querySelector('#wave-label');
  const leftLabel = document.querySelector('#remaining-label');
  const specialButton = document.querySelector('#special-button');
  const targetHp = document.querySelector('#target-hp');
  const playerHpText = document.querySelector('#player-hp-text');
  if (!hpFill || !progress || !waveLabel || !leftLabel) return;
  hpFill.style.width = `${playerHp / playerMaxHp * 100}%`;
  if (playerHpText) playerHpText.textContent = `${Math.ceil(playerHp)} / ${playerMaxHp}`;
  progress.textContent = `${defeated} / ${gameSettings.enemyCount}`;
  waveLabel.textContent = `WAVE ${Math.max(1, wave)} / ${gameSettings.waves}`;
  leftLabel.textContent = `のこり ${gameSettings.enemyCount - defeated}体`;
  const target = leader ? findNearestEnemy(leader) : null;
  if (targetHp) targetHp.textContent = target ? `${gameSettings.enemyName} HP ${Math.max(0, target.userData.hp).toFixed(1)} / ${target.userData.maxHp}` : `${gameSettings.enemyName} HP -- / 2`;
  if (specialButton) {
    const left = Math.max(0, specialReady - clock.elapsedTime);
    specialButton.disabled = left > 0;
    specialButton.querySelector('small').textContent = left > 0 ? `${left.toFixed(1)}秒` : 'タップ！';
  }
}
function findNearestEnemy(origin, radius = Infinity) {
  let nearest = null, distance = radius;
  for (const enemy of enemies) {
    if (!enemy.userData.alive) continue;
    const d = origin.position.distanceTo(enemy.position);
    if (d < distance) { nearest = enemy; distance = d; }
  }
  return nearest;
}
function disposeModel(model) {
  // SkeletonUtils clones share geometry/materials with the cached source model.
  if (model.userData.sharesModelAssets) return;
  model.traverse(object => {
    if (!object.isMesh && !object.isSprite) return;
    object.geometry?.dispose();
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    materials.forEach(material => { material?.map?.dispose(); material?.dispose(); });
  });
}
function hitEnemy(enemy, damage) {
  if (!enemy?.userData.alive) return;
  enemy.userData.hp -= damage;
  updateEnemyHealthBar(enemy);
  updateHud();
  enemy.scale.setScalar(1.18);
  setTimeout(() => { if (enemy.userData.alive) enemy.scale.setScalar(1); }, 110);
  if (enemy.userData.hp <= 0) {
    enemy.userData.alive = false;
    arena.remove(enemy);
    disposeModel(enemy);
    enemies = enemies.filter(item => item !== enemy);
    defeated += 1;
    updateHud();
    if (defeated === gameSettings.enemyCount) finishBattle(true);
    else if (enemies.length === 0) nextWaveAt = clock.elapsedTime + 1.4;
  }
}
function normalAttack(actor = leader, radius = 2.25) {
  if (currentScreen !== 'battle') return;
  if (actor.userData.motionName === 'attack' && clock.elapsedTime < (actor.userData.attackLockUntil || 0)) return;
  if (actor === leader) {
    if (clock.elapsedTime < attackReady) return;
    attackReady = clock.elapsedTime + .48;
  } else {
    if (clock.elapsedTime < (actor.userData.nextAttack || 0)) return;
    actor.userData.nextAttack = Infinity;
  }
  const target = findNearestEnemy(actor, radius);
  if (target) hitEnemy(target, actor === leader ? actor.userData.character.attackDamage : actor.userData.character.attackDamage * .4);
  playMotion(actor, 'attack');
  actor.userData.attackUntil = clock.elapsedTime + .2;
}
function specialAttack() {
  if (currentScreen !== 'battle' || clock.elapsedTime < specialReady) return;
  specialReady = clock.elapsedTime + 9;
  playMotion(leader, 'attack');
  for (const enemy of [...enemies]) {
    if (leader.position.distanceTo(enemy.position) < 5.2) hitEnemy(enemy, leader.userData.character.attackDamage * 2);
  }
  const toast = document.querySelector('.toast');
  if (toast) { toast.textContent = '✨ とくぎ！ まわりのむさすに大ダメージ！'; toast.classList.remove('toast'); void toast.offsetWidth; toast.classList.add('toast'); }
  updateHud();
}
function beginWave() {
  wave += 1;
  const toast = document.querySelector('.toast');
  if (toast) toast.textContent = `WAVE ${wave}！ むさすが 5体あらわれた！`;
  for (let i = 0; i < gameSettings.enemiesPerWave; i++) {
    const angle = Math.PI * 2 * (i / gameSettings.enemiesPerWave) + wave * .35;
    const enemy = makeEnemy([Math.cos(angle) * 5.4, 0, Math.sin(angle) * 5.4]);
    enemy.userData.alive = true;
    arena.add(enemy); enemies.push(enemy);
  }
  updateHud();
}
function finishBattle(won) {
  currentScreen = won ? 'clear' : 'gameover';
  ui.innerHTML = `<section class="screen end-screen"><div class="panel"><div class="end-emoji">${won ? '🏆' : '💫'}</div><h2>${won ? 'クリア！' : 'たいへん！'}</h2><p class="sub">${won ? '20体のむさすを ぜんぶ倒した！' : `${characters[selected].name}の HP がなくなった…`}<br>${characters[selected].name}たち、よくがんばったね！</p><button class="primary-button" id="retry-button">もう一度あそぶ</button></div></section>`;
  document.querySelector('#retry-button').addEventListener('click', () => { arena.clear(); buildArena(); playerMaxHp = characters[selected].maxHp; playerHp = playerMaxHp; defeated = 0; wave = 0; enemies = []; renderSelect(); });
}
function bindBattleControls() {
  document.querySelector('#attack-button').addEventListener('pointerdown', event => { event.preventDefault(); normalAttack(); });
  document.querySelector('#special-button').addEventListener('pointerdown', event => { event.preventDefault(); specialAttack(); });
  const stick = document.querySelector('#stick');
  const knob = document.querySelector('#stick-knob');
  const moveStick = event => {
    const rect = stick.getBoundingClientRect();
    const dx = event.clientX - (rect.left + rect.width / 2), dy = event.clientY - (rect.top + rect.height / 2);
    const length = Math.hypot(dx, dy), max = rect.width * .34, scale = Math.min(1, max / Math.max(1, length));
    movement.set(dx * scale / max, -dy * scale / max);
    knob.style.transform = `translate(${dx * scale}px, ${dy * scale}px)`;
  };
  stick.addEventListener('pointerdown', event => { stick.setPointerCapture(event.pointerId); moveStick(event); });
  stick.addEventListener('pointermove', event => { if (stick.hasPointerCapture(event.pointerId)) moveStick(event); });
  const releaseStick = () => { movement.set(0, 0); knob.style.transform = ''; };
  stick.addEventListener('pointerup', releaseStick); stick.addEventListener('pointercancel', releaseStick);
}
function handleKeyDown(event) {
  if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(event.key)) event.preventDefault();
  keysDown.add(event.key.toLowerCase());
  if (event.repeat) return;
  if (event.key === ' ' || event.key.toLowerCase() === 'j') normalAttack();
  if (event.key.toLowerCase() === 'k') specialAttack();
}
function handleKeyUp(event) { keysDown.delete(event.key.toLowerCase()); }
function buildArena() {
  arena.clear();
  buddyModels = [];
  previewGroup = null;
  previewModels = [];
  const ground = new THREE.Mesh(new THREE.CircleGeometry(10.5, 40), mat(0x85c97f));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -.12;
  ground.receiveShadow = true;
  arena.add(ground);
  const center = new THREE.Mesh(new THREE.CircleGeometry(7.7, 40), mat(0xa6d981));
  center.rotation.x = -Math.PI / 2;
  center.position.y = -.1;
  center.receiveShadow = true;
  arena.add(center);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(7.8, .12, 6, 48), mat(0xf3d586));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = .02;
  arena.add(ring);
  const path = new THREE.Mesh(new THREE.CircleGeometry(2.1, 24), mat(0xc4dfa0));
  path.rotation.x = -Math.PI / 2;
  path.position.set(0, -.07, -4.7);
  path.scale.set(1.5, .8, 1);
  arena.add(path);
  // A few low-poly trees decorate the small arena without adding heavy assets.
  const trunkMat = mat(0x996749), leafMat = mat(0x57aa77), leafLight = mat(0x79c77c);
  for (const [x, z, size] of [[-8,-5,1],[-7,3,.85],[7,-4,.95],[8,3,1.05],[-3,-8,.8],[4,-8,.9],[5,7,.75],[-5,7,.7]]) {
    const tree = new THREE.Group(); tree.position.set(x, 0, z); tree.scale.setScalar(size);
    addMesh(tree, new THREE.CylinderGeometry(.13,.19,.65,7), trunkMat, [0,.3,0]);
    addMesh(tree, new THREE.IcosahedronGeometry(.58,1), (x + z) % 2 ? leafMat : leafLight, [0,.85,0]);
    arena.add(tree);
  }
  const rocks = mat(0xd2c6a0);
  for (const [x,z] of [[-6,-1],[6,1],[-2,7]]) addMesh(arena,new THREE.DodecahedronGeometry(.38,0),rocks,[x,.2,z],[1.3,.7,.85]);
}
buildArena();

function renderTitle() {
  currentScreen = 'title';
  ui.innerHTML = `<section class="screen title-screen"><div class="title-content"><div class="eyebrow">なかまと ぼうけん！</div><h1>むさすを<br>倒せ！</h1><p class="title-note">3人のなかまと へいわをまもろう</p><button class="primary-button" id="start-button">ゲームスタート</button></div><div class="rotate-hint">スマホは縦持ちで遊べます</div></section>`;
  document.querySelector('#start-button').addEventListener('click', () => {
    // Browsers allow audio playback after a direct user gesture.
    titleBgm.play().catch(() => {});
    renderSelect();
  });
}
function renderSelect() {
  currentScreen = 'select';
  ui.innerHTML = `<section class="screen select-screen"><div class="panel"><h2>いっしょに戦うキャラをえらぼう！</h2><p class="sub">画像とタイプを見て選ぼう！</p><div class="character-grid">${characters.map((c, i) => `<button class="character-card ${selected === i ? 'selected' : ''}" data-index="${i}" style="--accent:${c.accent}" aria-pressed="${selected === i}"><span class="avatar"><img src="${import.meta.env.BASE_URL}${c.imagePath}" alt="${c.name}" loading="eager"></span><strong>${c.name}</strong><small>${c.type}タイプ · ${c.role}</small><span class="character-stats"><span>❤️ HP <b>${c.maxHp}</b></span><span>👊 攻撃 <b>×${c.attackDamage}</b></span></span></button>`).join('')}</div><div class="select-footer"><span class="helper">のこりの2人も なかまとして登場！</span><button class="primary-button" id="battle-button">このメンバーで出発</button></div></div><div class="rotate-hint">スマホは縦持ちで遊べます</div></section>`;
  resize();
  showCharacterPreviews();
  ui.querySelectorAll('.character-card').forEach(button => button.addEventListener('click', () => { selected = Number(button.dataset.index); renderSelect(); }));
  document.querySelector('#battle-button').addEventListener('click', startBattle);
}
function showCharacterPreviews() {
  if (previewGroup) return;
  previewGroup = new THREE.Group();
  arena.add(previewGroup);
  const cameraDistance = camera.position.distanceTo(new THREE.Vector3(0, 0, 0));
  const visibleHalfWidth = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * cameraDistance * camera.aspect;
  const spacing = visibleHalfWidth * .30;
  previewModels = characters.map((character, i) => {
    const model = makeBuddy(character, [(i - 1) * spacing, .55, 3]);
    model.scale.setScalar(1.35);
    model.userData.nameTag.visible = false;
    model.userData.previewAttack = true;
    previewGroup.add(model);
    return model;
  });
}
function startBattle() {
  currentScreen = 'battle';
  titleBgm.pause();
  titleBgm.currentTime = 0;
  if (!previewGroup) showCharacterPreviews();
  const order = [selected, ...characters.map((_, i) => i).filter(i => i !== selected)];
  const places = [[0,0,1],[-1.5,0,2],[1.5,0,2]];
  buddyModels = order.map(index => previewModels[index]);
  buddyModels.forEach((model, slot) => { model.userData.previewAttack = false; model.userData.nameTag.visible = true; model.scale.setScalar(1); model.position.set(...places[slot]); playMotion(model, 'walk'); });
  const allyNames = order.map(index => characters[index].name).join('・');
  wave = 0; defeated = 0; playerMaxHp = characters[selected].maxHp; playerHp = playerMaxHp; enemies = []; nextWaveAt = 0; attackReady = 0; specialReady = 0;
  ui.innerHTML = `<section class="screen battle-screen"><div class="battle-hud"><div class="hud-stack"><div class="hud-chip" id="wave-label">WAVE 1 / 4</div><div class="hud-chip" id="remaining-label">のこり 20体</div><div class="hud-chip" id="progress-label">0 / 20</div><div class="health-wrap"><span>❤️ 自分</span><div class="health-track"><i id="hp-fill"></i></div><b id="player-hp-text">${playerMaxHp} / ${playerMaxHp}</b></div><div class="hud-chip" id="target-hp">むさす HP -- / 2</div></div><div class="hud-chip ally-chip">なかま <span>${allyNames}</span></div></div><div class="toast">${characters[selected].name}が リーダーになった！</div><div class="touch-controls"><div class="stick" id="stick" aria-label="移動スティック"><i id="stick-knob"></i></div><div class="action-buttons"><button class="action-button special" id="special-button"><b>✨ 必殺技</b><small>タップ！</small></button><button class="action-button attack" id="attack-button"><b>👊 攻撃</b><small>タップ！</small></button></div></div><div class="keyboard-hint">移動：WASD / ←↑↓→　攻撃：Space・J　必殺技：K</div><div class="rotate-hint">スマホは縦持ちで遊べます</div></section>`;
  resize();
  leader = buddyModels[0];
  bindBattleControls();
  updateHud();
  beginWave();
}
function resize() {
  const width = Math.round(window.visualViewport?.width || document.documentElement.clientWidth || window.innerWidth);
  const height = Math.round(window.visualViewport?.height || document.documentElement.clientHeight || window.innerHeight);
  camera.aspect = width / height;
  if (currentScreen === 'select') camera.position.set(0, 8, 18);
  else if (currentScreen === 'battle' && height > width) camera.position.set(0, 12, 14);
  else if (currentScreen === 'battle') camera.position.set(7.5, 10.5, 13);
  else camera.position.set(9, 13, 16);
  camera.fov = currentScreen === 'battle' && height > width
    ? THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2 * Math.atan(11.5 / (camera.position.length() * camera.aspect))), 42, 74)
    : 42;
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
}
function animate() {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), .04);
  const time = clock.elapsedTime;
  arena.rotation.y = Math.sin(time * .11) * .025;
  if (currentScreen === 'battle' && leader) {
    const inputX = movement.x + (keysDown.has('d') || keysDown.has('arrowright') ? 1 : 0) - (keysDown.has('a') || keysDown.has('arrowleft') ? 1 : 0);
    const inputZ = -movement.y + (keysDown.has('s') || keysDown.has('arrowdown') ? 1 : 0) - (keysDown.has('w') || keysDown.has('arrowup') ? 1 : 0);
    const direction = new THREE.Vector2(inputX, inputZ);
    const leaderAttackLocked = leader.userData.motionName === 'attack' && time < (leader.userData.attackLockUntil || 0);
    if (leaderAttackLocked) {
      leader.userData.isMoving = false;
    } else if (direction.lengthSq() > 0) {
      direction.normalize();
      leader.userData.isMoving = true;
      if (leader.userData.motionName !== 'attack') playMotion(leader, 'walk');
      leader.position.x = THREE.MathUtils.clamp(leader.position.x + direction.x * delta * 4.1, -7, 7);
      leader.position.z = THREE.MathUtils.clamp(leader.position.z + direction.y * delta * 4.1, -7, 7);
      leader.rotation.y = Math.atan2(direction.x, direction.y);
    } else {
      leader.userData.isMoving = false;
      if (leader.userData.motionName !== 'attack') playMotion(leader, 'idle');
    }
    buddyModels.slice(1).forEach(buddy => {
      const target = findNearestEnemy(buddy, 5.2);
      let dx, dz, dist, stopDistance;
      if (target) {
        dx = target.position.x - buddy.position.x;
        dz = target.position.z - buddy.position.z;
        dist = Math.hypot(dx, dz);
        if (dist <= 2.4 && time < (buddy.userData.nextAttack || 0)) {
          buddy.userData.roamPhase ??= Math.random() * Math.PI * 2;
          const angle = time * .9 + buddy.userData.roamPhase;
          dx = target.position.x + Math.cos(angle) * 2.8 - buddy.position.x;
          dz = target.position.z + Math.sin(angle) * 2.8 - buddy.position.z;
          dist = Math.hypot(dx, dz);
          stopDistance = .25;
        } else stopDistance = 1.9;
      } else {
        if (!buddy.userData.wanderTarget || time >= (buddy.userData.nextWanderAt || 0) || Math.hypot(buddy.userData.wanderTarget.x - buddy.position.x, buddy.userData.wanderTarget.z - buddy.position.z) < .5) {
          buddy.userData.wanderTarget = { x: Math.random() * 10 - 5, z: Math.random() * 10 - 5 };
          buddy.userData.nextWanderAt = time + 2.5 + Math.random() * 2;
        }
        dx = buddy.userData.wanderTarget.x - buddy.position.x;
        dz = buddy.userData.wanderTarget.z - buddy.position.z;
        dist = Math.hypot(dx, dz);
        stopDistance = .5;
      }
      const attackLocked = buddy.userData.motionName === 'attack' && time < (buddy.userData.attackLockUntil || 0);
      buddy.userData.isMoving = !attackLocked && dist > stopDistance;
      if (buddy.userData.isMoving && dist > 0) {
        const speed = target ? 2.5 : 1.25;
        const step = Math.min(Math.max(0, dist - stopDistance), delta * speed);
        buddy.position.x = THREE.MathUtils.clamp(buddy.position.x + dx / dist * step, -7, 7);
        buddy.position.z = THREE.MathUtils.clamp(buddy.position.z + dz / dist * step, -7, 7);
        buddy.rotation.y = Math.atan2(dx, dz);
      }
      // Let updateActorAnimation finish the attack first; it also starts the NPC cooldown.
      // Switching to walk here used to interrupt the attack and leave nextAttack at Infinity.
      if (!attackLocked && buddy.userData.motionName !== 'attack') {
        if (buddy.userData.isMoving) playMotion(buddy, 'walk');
        else playMotion(buddy, 'idle');
      }
      if (target && dist <= 2.4) normalAttack(buddy, 2.4);
    });
    enemies.forEach(enemy => {
      if (currentScreen !== 'battle') return;
      const dx = leader.position.x - enemy.position.x, dz = leader.position.z - enemy.position.z, dist = Math.hypot(dx, dz);
      enemy.userData.isMoving = dist > 1.05;
      const enemyAttackLocked = enemy.userData.motionName === 'attack' && time < (enemy.userData.attackLockUntil || 0);
      if (dist > 1.05 && !enemyAttackLocked) {
        enemy.userData.isMoving = true;
        if (enemy.userData.motionName !== 'attack') playMotion(enemy, 'walk');
        enemy.position.x += dx / dist * delta * .85; enemy.position.z += dz / dist * delta * .85;
      }
      else if (dist <= 1.05 && !enemyAttackLocked && time > enemy.userData.nextHit) {
        enemy.userData.nextHit = time + 3.0;
        playMotion(enemy, 'attack');
        playerHp = Math.max(0, playerHp - 2);
        playDamageSound();
        damageFlashAt = time;
        updateHud();
        if (playerHp <= 0) finishBattle(false);
      }
      enemy.rotation.y = Math.atan2(dx, dz);
    });
    if (nextWaveAt && time >= nextWaveAt) { nextWaveAt = 0; beginWave(); }
    updateHud();
  }
  (currentScreen === 'select' ? previewModels : buddyModels).forEach(actor => updateActorAnimation(actor, delta));
  enemies.forEach(enemy => updateActorAnimation(enemy, delta));
  buddyModels.forEach((buddy, i) => { buddy.position.y = Math.abs(Math.sin(time * 2.2 + buddy.userData.phase)) * .08; if (time > (buddy.userData.attackUntil || 0)) buddy.scale.set(1,1,1); });
  enemies.forEach((enemy, i) => { enemy.position.y = Math.abs(Math.sin(time * 3 + enemy.userData.phase)) * .06; if (enemy.scale.x > 1 && time - (enemy.userData.lastFlash || 0) > .1) enemy.scale.setScalar(1); });
  renderer.render(scene, camera);
}
window.addEventListener('resize', resize);
window.visualViewport?.addEventListener('resize', resize);
window.addEventListener('orientationchange', resize);
window.addEventListener('keydown', handleKeyDown);
window.addEventListener('keyup', handleKeyUp);
resize();
renderTitle();
animate();
