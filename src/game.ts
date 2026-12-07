import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { InputManager } from './input';
import { AudioMixer } from './audio';
import { ComedyDirector, type ComedyEvent } from './comedy';
import { ReplayBuffer } from './replay';
import type { Settings } from './settings';

type Player = {
  index: number;
  group: THREE.Group;
  label: THREE.Sprite;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  onGround: boolean;
  grabbed: boolean;
  lift: number;
  bot: boolean;
  face: number;
  walk: number;
  limbs: THREE.Object3D[];
};

type Breakable = {
  name: string;
  cost: number;
  group: THREE.Group;
  body: RAPIER.RigidBody;
  broken: boolean;
};

type GameCallbacks = {
  feed: (text: string) => void;
  subtitle: (text: string) => void;
  finish: (data: ResultData) => void;
  hud: (data: HudData) => void;
  slowmo: (active: boolean) => void;
  flash: () => void;
};

export type HudData = { nerves: number; damage: number; combo: number; timer: number; fps: number; director: string; levelNumber: number; levelName: string }; 
export type ResultData = { time: number; damage: number; nerves: number; grade: string; items: { name: string; cost: number }[] };

const FIXED = 1 / 60;
const SOFA_HALF = 2.15;

type LevelConfig = {
  name: string; subtitle: string; goal: number; music: number; wall: number; floor: number;
  obstacles: { x: number; w: number; h: number }[];
  breakables: { name: string; cost: number; x: number; y: number; z: number; w: number; h: number; d: number; color: number }[];
};

export const LEVELS: LevelConfig[] = [
  { name:'ПРИХОЖАЯ', subtitle:'Телевизор уже написал завещание', goal:42, music:0, wall:0x34233c, floor:0x503956,
    obstacles:[{x:14,w:3,h:.8},{x:22,w:2.2,h:1.3},{x:30,w:3.2,h:.9}],
    breakables:[{name:'телевизор «Рубин»',cost:18000,x:13,y:2,z:-1.45,w:1.5,h:1.1,d:.45,color:0x29242f},{name:'сервиз на восемь персон',cost:7200,x:19,y:2.1,z:-1.4,w:1.8,h:.45,d:.7,color:0xf1dfb8},{name:'люстра из Чехословакии',cost:9500,x:27,y:6.3,z:0,w:1.4,h:.65,d:1.4,color:0xe1aa50},{name:'дверь соседа',cost:14500,x:34,y:1.65,z:-1.35,w:1.7,h:3.3,d:.28,color:0x9e6847}]},
  { name:'КУХНЯ', subtitle:'Сервиз против дивана', goal:44, music:1, wall:0x24343a, floor:0x4b3b35,
    obstacles:[{x:11,w:3.4,h:.65},{x:18,w:2.4,h:1.15},{x:27,w:3,h:.75},{x:35,w:2,h:1.35}],
    breakables:[{name:'бабушкин сервиз',cost:12500,x:12,y:2,z:-1.4,w:2.1,h:.5,d:.7,color:0xf0dfbf},{name:'чайник со свистком',cost:3800,x:20,y:2.4,z:-1.2,w:.7,h:.7,d:.7,color:0xc7d2d5},{name:'холодильник',cost:28000,x:31,y:1.55,z:-1.25,w:1.7,h:3.1,d:1.4,color:0xdbe5e7}]},
  { name:'КЛАДОВКА', subtitle:'Весь хлам ещё пригодится', goal:46, music:2, wall:0x38293f, floor:0x43364c,
    obstacles:[{x:10,w:2.2,h:1.65},{x:16,w:3.1,h:.85},{x:24,w:1.8,h:2.05},{x:32,w:3.4,h:1.05},{x:39,w:1.6,h:1.55}],
    breakables:[{name:'телевизор, который берегли',cost:22000,x:14,y:2.6,z:-1.4,w:1.6,h:1.1,d:.5,color:0x29242f},{name:'коробка с проводами',cost:6400,x:27,y:2.7,z:-1.2,w:1.4,h:1.2,d:1.1,color:0x806043},{name:'торшер 1978 года',cost:9000,x:37,y:4.7,z:-1.2,w:.8,h:2.8,d:.8,color:0xd2a654}]},
  { name:'ЛЕСТНИЦА', subtitle:'Лифт умер ещё при Брежневе', goal:47, music:3, wall:0x2b3038, floor:0x39363f,
    obstacles:[{x:10,w:3,h:.55},{x:13,w:3,h:1.1},{x:16,w:3,h:1.65},{x:27,w:3,h:1.4},{x:30,w:3,h:.85},{x:38,w:2.2,h:1.3}],
    breakables:[{name:'подъездная люстра',cost:8500,x:18,y:6.2,z:0,w:1.3,h:.7,d:1.3,color:0xd4a24e},{name:'дверь соседа',cost:14500,x:29,y:2.1,z:-1.35,w:1.8,h:3.5,d:.28,color:0x96603f},{name:'почтовые ящики',cost:11000,x:41,y:2,z:-1.35,w:2.4,h:1.5,d:.4,color:0x546068}]},
  { name:'ДВОР И ГАЗЕЛЬ', subtitle:'Финальный дачный рывок', goal:48, music:4, wall:0x293743, floor:0x3e4545,
    obstacles:[{x:12,w:2.5,h:.75},{x:21,w:2.2,h:1.1},{x:30,w:3.2,h:.65},{x:38,w:2,h:1.35}],
    breakables:[{name:'детский мяч',cost:900,x:15,y:.5,z:1,w:.8,h:.8,d:.8,color:0xff7658},{name:'знак парковки',cost:5200,x:31,y:3.2,z:-1.3,w:1.3,h:2.7,d:.25,color:0x57807b},{name:'зеркало газели',cost:18000,x:45,y:2.1,z:.8,w:.6,h:.5,d:.5,color:0xd7dde3}]}
];

function material(color: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.82, metalness: 0.03, flatShading: true });
}
function box(w: number, h: number, d: number, color: number): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material(color));
  mesh.castShadow = true; mesh.receiveShadow = true; return mesh;
}
function sphere(radius: number, color: number, segments = 8): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, segments, Math.max(5, segments / 2)), material(color));
  mesh.castShadow = true; mesh.receiveShadow = true; return mesh;
}
function cylinder(r1: number, r2: number, h: number, color: number, segments = 8): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, segments), material(color));
  mesh.castShadow = true; mesh.receiveShadow = true; return mesh;
}
function clamp(v: number, a: number, b: number): number { return Math.max(a, Math.min(b, v)); }
function money(v: number): string { return `${Math.round(v).toLocaleString('ru-RU')} ₽`; }

export class Game {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.1, 120);
  readonly renderer: THREE.WebGLRenderer;
  readonly input = new InputManager();
  readonly director = new ComedyDirector();
  readonly replay = new ReplayBuffer();

  private world!: RAPIER.World;
  private sofaBody!: RAPIER.RigidBody;
  private sofa = new THREE.Group();
  private grandma = new THREE.Group();
  private players: [Player, Player];
  private breakables: Breakable[] = [];
  private settings: Settings;
  private audio: AudioMixer;
  private callbacks: GameCallbacks;
  private running = false;
  private solo = false;
  private accumulator = 0;
  private elapsed = 0;
  private nerves = 100;
  private damage = 0;
  private combo = 1;
  private comboTimer = 0;
  private calmSeconds = 0;
  private grandmaT = 0.5;
  private grandmaVelocity = 0;
  private dangerTimer = 0;
  private nearMiss = false;
  private timeScale = 1;
  private cameraX = 7;
  private cameraShake = 0;
  private damageLog: { name: string; cost: number }[] = [];
  private fps = 60;
  private fpsTime = 0;
  private fpsFrames = 0;
  private potCooldown = 0;
  private cat?: THREE.Group;
  private catActive = false;
  private neighborDoor?: THREE.Group;
  private directorLabel = 'РЕЖИССЁР НАБЛЮДАЕТ';
  private hasBeenGrabbed = false;
  private carryingActive = false;
  private levelIndex = 0;
  private environment = new THREE.Group();

  constructor(container: HTMLElement, settings: Settings, audio: AudioMixer, callbacks: GameCallbacks) {
    this.settings = settings;
    this.audio = audio;
    this.callbacks = callbacks;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
    this.renderer.setSize(innerWidth, innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);
    this.players = [this.createPlayer(0, 4, 0x4fc3f7, 'МАРК'), this.createPlayer(1, 8, 0xff9f43, 'СЕРЁГА')];
    window.addEventListener('resize', () => this.resize());
  }

  async init(): Promise<void> {
    await RAPIER.init();
    this.world = new RAPIER.World({ x: 0, y: -18, z: 0 });
    this.buildScene();
    this.resetPhysics();
    this.resize();
  }

  updateSettings(settings: Settings): void {
    this.settings = settings;
    this.renderer.shadowMap.enabled = settings.highQuality;
    this.audio.updateSettings(settings);
  }

  start(solo: boolean, levelIndex = this.levelIndex): void {
    this.levelIndex = clamp(Math.round(levelIndex), 0, LEVELS.length - 1);
    this.solo = solo;
    this.players[1].bot = solo;
    this.reset();
    this.running = true;
    this.audio.playMusic(this.level.music);
  }

  stop(): void { this.running = false; this.audio.stopMusic(); }
  restart(): void { this.reset(); this.running = true; this.audio.playMusic(this.level.music); }
  isRunning(): boolean { return this.running; }
  get currentLevel(): number { return this.levelIndex; }
  private get level(): LevelConfig { return LEVELS[this.levelIndex]!; }

  frame(realDt: number): void {
    const dt = Math.min(realDt, 0.05);
    this.fpsTime += dt; this.fpsFrames++;
    if (this.fpsTime > 0.5) { this.fps = Math.round(this.fpsFrames / this.fpsTime); this.fpsTime = 0; this.fpsFrames = 0; }

    if (this.replay.active) this.updateReplay();
    else if (this.running) {
      this.accumulator += dt * this.timeScale;
      while (this.accumulator >= FIXED) { this.fixedUpdate(FIXED); this.accumulator -= FIXED; }
    }
    this.syncVisuals(dt);
    this.renderer.render(this.scene, this.camera);
    this.input.endFrame();
  }

  playReplay(): void { if (this.replay.start()) this.callbacks.feed('МОМЕНТ ПОЗОРА · ПОВТОР'); }

  debugSnapshot() {
    const sofa = this.sofaBody.translation();
    return { sofa: { x: sofa.x, y: sofa.y, angle: this.sofaAngle() }, grandma: { t: this.grandmaT, velocity: this.grandmaVelocity }, players: this.players.map(p => ({ x: p.position.x, y: p.position.y, grabbed: p.grabbed, bot: p.bot })), carrying: this.carryingActive, nerves: this.nerves, damage: this.damage, running: this.running };
  }

  debugGrab(index: number): void { const player = this.players[index]; if (player) this.toggleGrab(player); }
  debugMove(index: number, velocity: number): void { const player = this.players[index]; if (player) player.velocity.x = velocity; }
  debugLift(index: number, value: number): void { const player = this.players[index]; if (player) player.lift = clamp(value, -0.48, 0.62); }

  private reset(): void {
    this.resetPhysics();
    this.elapsed = 0; this.nerves = 100; this.damage = 0; this.combo = 1; this.comboTimer = 0;
    this.calmSeconds = 0; this.grandmaT = 0.5; this.grandmaVelocity = 0; this.dangerTimer = 0;
    this.nearMiss = false; this.timeScale = 1; this.damageLog.length = 0; this.cameraX = 7; this.hasBeenGrabbed = false; this.carryingActive = false;
    this.director.reset(); this.replay.clear(); this.catActive = false; this.potCooldown = 0;
    this.callbacks.slowmo(false);
    for (const item of this.breakables) { item.broken = false; item.group.visible = true; }
  }

  private resetPhysics(): void {
    if (!this.world) return;
    for (const item of this.breakables) this.scene.remove(item.group);
    this.breakables = [];
    this.world.free();
    this.world = new RAPIER.World({ x: 0, y: -18, z: 0 });
    this.rebuildEnvironment();
    this.createStaticCollider(this.level.goal / 2 + 2, -0.45, 0, this.level.goal + 6, 0.9, 7.5);
    for (const obstacle of this.level.obstacles) this.createStaticCollider(obstacle.x, obstacle.h / 2, 0, obstacle.w, obstacle.h, 3.8);

    const desc = RAPIER.RigidBodyDesc.dynamic().setTranslation(7, 0.56, 0).setLinearDamping(1.35).setAngularDamping(4.5);
    this.sofaBody = this.world.createRigidBody(desc);
    this.sofaBody.setEnabledTranslations(true, true, false, true);
    this.sofaBody.setEnabledRotations(false, false, true, true);
    const collider = RAPIER.ColliderDesc.cuboid(2.15, 0.52, 0.72).setDensity(3.4).setFriction(0.9).setRestitution(0.03);
    this.world.createCollider(collider, this.sofaBody);

    this.players[0].position.set(4.85, 0, 0); this.players[1].position.set(9.15, 0, 0);
    for (const p of this.players) { p.velocity.set(0, 0, 0); p.grabbed = false; p.lift = 0; p.onGround = true; }

    for (const item of this.level.breakables) this.spawnBreakable(item.name, item.cost, item.x, item.y, item.z, item.w, item.h, item.d, item.color);
  }

  private createStaticCollider(x: number, y: number, z: number, w: number, h: number, d: number): void {
    const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, z));
    this.world.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setFriction(0.95), body);
  }

  private fixedUpdate(dt: number): void {
    this.elapsed += dt;
    this.updatePlayers(dt);
    this.updateSofaForces(dt);
    this.world.timestep = dt;
    this.world.step();
    this.updateGrandma(dt);
    this.updateBreakables(dt);
    this.updateComedy(dt);
    this.comboTimer -= dt;
    if (this.comboTimer <= 0 && this.combo > 1) { this.combo--; this.comboTimer = 0.7; }

    const translation = this.sofaBody.translation();
    const rotation = this.sofaBody.rotation();
    const speed = this.sofaBody.linvel();
    this.carryingActive = this.players.every(player => player.grabbed);
    if (this.carryingActive) this.hasBeenGrabbed = true;
    if (this.hasBeenGrabbed && this.carryingActive && (translation.y < -5 || this.grandmaT < -0.08 || this.grandmaT > 1.08)) this.fail();
    if (this.carryingActive && translation.x > this.level.goal && translation.y > 0.2) this.finish();
    this.replay.record({
      sofaPosition: new THREE.Vector3(translation.x, translation.y, translation.z),
      sofaRotation: new THREE.Quaternion(rotation.x, rotation.y, rotation.z, rotation.w),
      grandmaOffset: this.grandmaT,
      playerPositions: [this.players[0].position, this.players[1].position],
    });
    this.audio.setDanger(this.dangerAmount());
    this.callbacks.hud({ nerves: this.nerves, damage: this.damage, combo: this.combo, timer: this.elapsed, fps: this.fps, director: this.directorLabel, levelNumber: this.levelIndex + 1, levelName: this.level.name });
    if (Math.hypot(speed.x, speed.y) < 1.4 && this.dangerAmount() < 0.18) this.calmSeconds += dt; else this.calmSeconds = Math.max(0, this.calmSeconds - dt * 2);
  }

  private updatePlayers(dt: number): void {
    for (const player of this.players) {
      const intent = player.bot ? this.botIntent(player) : this.input.intent(player.index);
      const carryingSpeed = player.grabbed ? 0.95 : 1;
      player.velocity.x += intent.move * 68 * carryingSpeed * dt;
      player.velocity.x *= Math.exp(-5.2 * dt);
      const maxWalkSpeed = player.grabbed ? 8.8 : 11.5;
      player.velocity.x = clamp(player.velocity.x, -maxWalkSpeed, maxWalkSpeed);
      if (Math.abs(intent.move) > 0.05) player.face = Math.sign(intent.move);
      if (intent.jumpPressed && player.onGround) { player.velocity.y = player.grabbed ? 6.1 : 7.8; player.onGround = false; this.audio.blip(320, 680, 0.12); }
      player.velocity.y -= 18 * dt;
      player.position.addScaledVector(player.velocity, dt);
      const ground = this.groundHeight(player.position.x);
      if (player.position.y <= ground) { player.position.y = ground; player.velocity.y = Math.max(0, player.velocity.y); player.onGround = true; }
      player.position.x = clamp(player.position.x, 0.5, this.level.goal + 2.5);
      player.lift += intent.lift * 1.25 * dt;
      player.lift *= Math.exp(-4.2 * dt);
      player.lift = clamp(player.lift, -0.48, 0.62);
      if (intent.grabPressed) this.toggleGrab(player);
      player.walk += Math.abs(player.velocity.x) * dt * 2.5;
    }
    const gap = this.players[1].position.x - this.players[0].position.x;
    const desiredGap = this.players.every(player => player.grabbed) ? 4.15 : 1.05;
    if (gap < desiredGap) {
      const correction = (desiredGap - gap) * 0.5;
      this.players[0].position.x -= correction;
      this.players[1].position.x += correction;
      this.players[0].velocity.x = Math.min(this.players[0].velocity.x, 0);
      this.players[1].velocity.x = Math.max(this.players[1].velocity.x, 0);
    }
  }

  private botIntent(player: Player) {
    const sofa = this.sofaBody.translation();
    const target = sofa.x + SOFA_HALF;
    const human = this.players[0];
    const move = player.grabbed ? (human.grabbed ? clamp(human.velocity.x / 7.2, -1, 1) : 0) : (human.grabbed ? Math.sign(target - player.position.x) : 0);
    const close = Math.abs(target - player.position.x) < 1.3;
    const supportLift = human.grabbed ? human.lift - this.sofaAngle() * 0.42 : 0;
    return { move: close && !player.grabbed ? 0 : move, lift: supportLift, jumpPressed: false, grabPressed: human.grabbed && close && !player.grabbed };
  }

  private toggleGrab(player: Player): void {
    if (player.grabbed) { player.grabbed = false; this.audio.say('release'); return; }
    const position = this.sofaBody.translation();
    const rotation = this.sofaBody.rotation();
    const q = new THREE.Quaternion(rotation.x, rotation.y, rotation.z, rotation.w);
    const side = player.index === 0 ? -1 : 1;
    const end = new THREE.Vector3(side * SOFA_HALF, 0, 0).applyQuaternion(q).add(new THREE.Vector3(position.x, position.y, position.z));
    if (end.distanceTo(player.position.clone().add(new THREE.Vector3(0, 1.2, 0))) < 2.3) {
      player.grabbed = true; this.hasBeenGrabbed = true; this.audio.say('grab'); this.feed(`${player.index ? 'СЕРЁГА' : 'МАРК'} ВЦЕПИЛСЯ В ДИВАН`);
    } else this.feed('ДО ДИВАНА НЕ ДОТЯНУТЬСЯ');
  }

  private updateSofaForces(_dt: number): void {
    const position = this.sofaBody.translation();
    const rotation = this.sofaBody.rotation();
    const q = new THREE.Quaternion(rotation.x, rotation.y, rotation.z, rotation.w);
    for (const player of this.players) {
      if (!player.grabbed) continue;
      const side = player.index === 0 ? -1 : 1;
      const localEnd = new THREE.Vector3(side * SOFA_HALF, 0, 0);
      const worldEnd = localEnd.clone().applyQuaternion(q).add(new THREE.Vector3(position.x, position.y, position.z));
      const target = player.position.clone().add(new THREE.Vector3(player.face * 0.55, 1.18 + player.lift, 0));
      const delta = target.sub(worldEnd);
      const velocity = this.sofaBody.velocityAtPoint({ x: worldEnd.x, y: worldEnd.y, z: worldEnd.z });
      const force = delta.multiplyScalar(108).sub(new THREE.Vector3(velocity.x, velocity.y, velocity.z).multiplyScalar(20));
      force.x *= 1.65;
      const length = force.length(); if (length > 285) force.multiplyScalar(285 / length);
      this.sofaBody.addForceAtPoint({ x: force.x, y: force.y, z: force.z }, { x: worldEnd.x, y: worldEnd.y, z: worldEnd.z }, true);
      const recoil = force.clone().multiplyScalar(-0.00045);
      player.velocity.x += recoil.x; player.velocity.y += recoil.y;
    }
    const holders = this.players.filter(p => p.grabbed).length;
    const angle = this.sofaAngle();
    const angularVelocity = this.sofaBody.angvel();
    if (holders === 2) {
      const centerX = (this.players[0].position.x + this.players[1].position.x) / 2;
      this.sofaBody.addForce({ x: (centerX - position.x) * 30, y: 0, z: -position.z * 40 }, true);
      this.sofaBody.addTorque({ x: 0, y: 0, z: -angle * 28 - angularVelocity.z * 13 }, true);
    } else if (holders === 1) {
      this.sofaBody.addTorque({ x: 0, y: 0, z: -angle * 16 - angularVelocity.z * 9 }, true);
    }
    const linear = this.sofaBody.linvel();
    const maxX = holders === 2 ? 11.5 : 6.2, maxY = holders === 2 ? 5.2 : 3.6;
    this.sofaBody.setLinvel({ x: clamp(linear.x, -maxX, maxX), y: clamp(linear.y, -maxY, maxY), z: 0 }, true);
    this.sofaBody.setAngvel({ x: 0, y: 0, z: clamp(angularVelocity.z, -1.25, 1.25) }, true);
  }

  private updateGrandma(dt: number): void {
    const tilt = this.sofaAngle();
    if (!this.carryingActive) {
      this.grandmaT += (0.5 - this.grandmaT) * (1 - Math.exp(-6 * dt));
      this.grandmaVelocity *= Math.exp(-8 * dt); this.dangerTimer = 0; this.nerves = clamp(this.nerves + 5 * dt, 0, 100); return;
    }
    const tiltDeadZone = 0.18;
    const effectiveTilt = Math.sign(tilt) * Math.max(0, Math.abs(tilt) - tiltDeadZone);
    const offset = this.grandmaT - 0.5;
    const centerForce = -offset * (Math.abs(offset) > 0.25 ? 10.5 : 7.2);
    this.grandmaVelocity += (effectiveTilt * 0.46 + centerForce) * dt;
    this.grandmaVelocity *= Math.exp(-6.4 * dt);
    this.grandmaVelocity = clamp(this.grandmaVelocity, -0.24, 0.24);
    this.grandmaT += this.grandmaVelocity * dt;
    const danger = this.dangerAmount();
    this.nerves = clamp(this.nerves + (danger > 0.58 ? -4.2 : 5.5) * dt, 0, 100);
    if (danger > 0.82) this.dangerTimer += dt; else this.dangerTimer = Math.max(0, this.dangerTimer - dt * 3.4);

    if (this.carryingActive && this.hasBeenGrabbed && this.elapsed > 3.5 && !this.nearMiss && this.dangerTimer > 0.65) {
      this.nearMiss = true; this.timeScale = 0.58; this.callbacks.slowmo(true); this.audio.say('warning_03');
    }
    if (this.nearMiss && danger < 0.52) {
      this.nearMiss = false; this.timeScale = 1; this.dangerTimer = 0; this.callbacks.slowmo(false);
      this.nerves = clamp(this.nerves + 10, 0, 100); this.combo = clamp(this.combo + 2, 1, 9); this.comboTimer = 5;
      this.feed('СЕМЕЙНЫЕ ОТНОШЕНИЯ СОХРАНЕНЫ'); this.audio.say('perfect');
    }
  }

  private sofaAngle(): number {
    const rotation = this.sofaBody?.rotation();
    if (!rotation) return 0;
    return new THREE.Euler().setFromQuaternion(new THREE.Quaternion(rotation.x, rotation.y, rotation.z, rotation.w), 'XYZ').z;
  }

  private dangerAmount(): number {
    if (!this.carryingActive) return 0;
    const angleDanger = Math.max(0, Math.abs(this.sofaAngle()) - 0.2) / 0.62;
    const slideDanger = Math.max(0, Math.abs(this.grandmaT - 0.5) - 0.22) / 0.34;
    return clamp(Math.max(angleDanger, slideDanger), 0, 1);
  }

  private updateBreakables(_dt: number): void {
    const sofaPosition = this.sofaBody.translation();
    const sofaSpeed = this.sofaBody.linvel();
    for (const item of this.breakables) {
      const p = item.body.translation();
      if (!item.broken && this.hasBeenGrabbed && Math.abs(p.x - sofaPosition.x) < 2.7 && Math.abs(p.y - sofaPosition.y) < 2.3 && Math.hypot(sofaSpeed.x, sofaSpeed.y) > 1.65) {
        this.break(item);
      }
    }
  }

  private break(item: Breakable): void {
    item.broken = true;
    const value = item.cost * this.combo;
    this.damage += value; this.damageLog.push({ name: item.name, cost: value });
    this.combo = clamp(this.combo + 1, 1, 9); this.comboTimer = 4;
    this.cameraShake = 0.15; this.callbacks.flash(); this.input.vibrate(0, 0.38, 0.22, 110); this.input.vibrate(1, 0.38, 0.22, 110);
    item.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
    item.body.applyImpulse({ x: (Math.random() - 0.5) * 6, y: 5, z: (Math.random() - 0.5) * 3 }, true);
    item.body.applyTorqueImpulse({ x: 1, y: 1, z: (Math.random() - 0.5) * 8 }, true);
    this.feed(`− ${item.name.toUpperCase()} · ${money(value)}`);
    this.audio.blip(180 + this.combo * 20, 70, 0.2);
  }

  private updateComedy(dt: number): void {
    const event = this.director.update(dt, {
      elapsed: this.elapsed, calmSeconds: this.calmSeconds, danger: this.dangerAmount(), damage: this.damage,
      combo: this.combo, progress: this.sofaBody.translation().x / this.level.goal,
    });
    if (event) this.triggerComedy(event);
    if (!this.hasBeenGrabbed && this.elapsed > 1 && Math.floor(this.elapsed * 2) % 4 === 0) this.directorLabel = 'S / ↓ — ВЗЯТЬ ДИВАН';
  }

  private triggerComedy(event: ComedyEvent): void {
    this.directorLabel = `РЕЖИССЁР: ${event.toUpperCase()}`;
    window.setTimeout(() => { this.directorLabel = 'РЕЖИССЁР НАБЛЮДАЕТ'; }, 2200);
    const sofa = this.sofaBody.translation();
    if (event === 'cat') {
      this.catActive = true; if (this.cat) this.cat.position.set(sofa.x + 6, 0.7, 1.5);
      this.sofaBody.applyImpulse({ x: -0.8, y: 0.3, z: 0 }, true); this.audio.say('cat'); this.feed('КОТ ВЫШЕЛ НА ПЕРЕХВАТ');
    } else if (event === 'pot' && this.potCooldown <= 0) {
      this.potCooldown = 8; const pot = this.spawnBreakable('любимый фикус', 3800, sofa.x + 3, 7, 0, 0.6, 0.8, 0.6, 0xb87043);
      pot.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true); this.audio.say('pot'); this.feed('ФИКУС ПРИНЯЛ РЕШЕНИЕ');
    } else if (event === 'neighbor') {
      if (this.neighborDoor) this.neighborDoor.rotation.y = -1.2; this.feed('СОСЕД: «КТО ТАМ ДОЛБИТ?!»'); this.sofaBody.applyImpulse({ x: -0.55, y: 0, z: 0 }, true);
    } else if (event === 'perfect') { this.audio.say('perfect'); this.feed('БАБУШКА ОДОБРИЛА БРИГАДУ'); }
    else if (event === 'quiet') { this.feed('СЕКУНДА ПОДОЗРИТЕЛЬНОЙ ТИШИНЫ'); }
    else if (event === 'insurance') { this.feed(`СТРАХОВЩИК ПЕРЕСТАЛ БРАТЬ ТРУБКУ · ${money(this.damage)}`); }
    else if (event === 'pigeons') { this.feed('ГОЛУБИНЫЙ СПЕЦНАЗ НА ПОДЛЁТЕ'); this.sofaBody.applyTorqueImpulse({ x: 0, y: 0, z: 0.28 }, true); }
  }

  private fail(): void {
    if (!this.running) return;
    this.running = false; this.timeScale = 1; this.callbacks.slowmo(false); this.audio.say(Math.random() < 0.5 ? 'fall_01' : 'fall_02');
    this.feed('БАБУШКА ПОКИНУЛА ДИВАН'); this.playReplay();
    window.setTimeout(() => this.restart(), 4200);
  }

  private finish(): void {
    if (!this.running) return;
    this.running = false; this.audio.stopMusic(); this.audio.say('level_win');
    const grade = this.nerves >= 88 ? 'S' : this.nerves >= 68 ? 'A' : this.nerves >= 42 ? 'B' : 'C';
    this.callbacks.finish({ time: this.elapsed, damage: this.damage, nerves: this.nerves, grade, items: this.damageLog.slice(-8) });
  }

  private updateReplay(): void {
    const frame = this.replay.update();
    if (!frame) return;
    this.sofa.position.copy(frame.sofaPosition); this.sofa.quaternion.copy(frame.sofaRotation);
    this.grandma.position.x = (frame.grandmaOffset - 0.5) * 3.1;
    this.players[0].group.position.copy(frame.playerPositions[0]); this.players[1].group.position.copy(frame.playerPositions[1]);
  }

  private syncVisuals(dt: number): void {
    if (!this.replay.active) {
      const p = this.sofaBody.translation(), r = this.sofaBody.rotation();
      this.sofa.position.set(p.x, p.y, p.z); this.sofa.quaternion.set(r.x, r.y, r.z, r.w);
      this.grandma.position.x = (this.grandmaT - 0.5) * 3.1;
      this.animateGrandma(dt);
      for (const player of this.players) this.animatePlayer(player, dt);
      for (const item of this.breakables) {
        const t = item.body.translation(), q = item.body.rotation();
        item.group.position.set(t.x, t.y, t.z); item.group.quaternion.set(q.x, q.y, q.z, q.w);
      }
    }
    this.updateCamera(dt);
  }

  private updateCamera(dt: number): void {
    const targetX = this.replay.active ? this.sofa.position.x : this.sofaBody.translation().x;
    this.cameraX += (targetX - this.cameraX) * (1 - Math.exp(-3.5 * dt));
    const dangerZoom = this.dangerAmount() * 0.9;
    const shake = this.cameraShake * this.settings.cameraShake;
    this.cameraShake = Math.max(0, this.cameraShake - dt * 1.8);
    this.camera.position.set(this.cameraX + (Math.random() - 0.5) * shake, 7.1 + (Math.random() - 0.5) * shake, 17 - dangerZoom);
    this.camera.lookAt(this.cameraX, 2.1, 0);
  }

  private groundHeight(x: number): number {
    for (const obstacle of this.level.obstacles) if (x > obstacle.x - obstacle.w / 2 && x < obstacle.x + obstacle.w / 2) return obstacle.h;
    return 0;
  }

  private spawnBreakable(name: string, cost: number, x: number, y: number, z: number, w: number, h: number, d: number, color: number): Breakable {
    const group = new THREE.Group(); group.add(box(w, h, d, color)); this.scene.add(group);
    const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, z));
    this.world.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setDensity(0.8), body);
    const item = { name, cost, group, body, broken: false }; this.breakables.push(item); return item;
  }

  private buildScene(): void {
    this.scene.background = new THREE.Color(0x110c17);
    this.scene.fog = new THREE.Fog(0x110c17, 28, 72);
    this.scene.add(new THREE.HemisphereLight(0xbda8ff, 0x25131d, 1.4));
    const sun = new THREE.DirectionalLight(0xffdfa8, 1.7); sun.position.set(-8, 14, 10); sun.castShadow = true;
    sun.shadow.mapSize.set(this.settings.highQuality ? 2048 : 1024, this.settings.highQuality ? 2048 : 1024); this.scene.add(sun);
    this.scene.add(this.environment);
    this.sofa = this.createSofa(); this.scene.add(this.sofa);
    this.scene.add(this.players[0].group, this.players[1].group, this.players[0].label, this.players[1].label);
    this.cat = this.createCat(); this.cat.position.set(-10, 0.7, 1.5); this.scene.add(this.cat);
    this.neighborDoor = new THREE.Group(); const door = box(1.8, 3.5, .25, 0xa46b48); door.position.y = 1.75; this.neighborDoor.add(door); this.neighborDoor.position.set(34, 0, -1.45); this.scene.add(this.neighborDoor);
  }

  private rebuildEnvironment(): void {
    this.environment.clear();
    const length = this.level.goal + 7;
    const wall = box(length, 11, 1, this.level.wall); wall.position.set(length / 2, 5, -2.2); this.environment.add(wall);
    const floor = box(length, .9, 7.5, this.level.floor); floor.position.set(length / 2, -.45, 0); this.environment.add(floor);
    for (let x = 1; x < length; x += 2) { const plank = box(1.86, .04, 7.2, x % 4 ? this.level.floor + 0x101010 : this.level.floor); plank.position.set(x, .02, 0); this.environment.add(plank); }
    this.level.obstacles.forEach((obstacle, index) => { const mesh = box(obstacle.w, obstacle.h, 3.8, index % 2 ? 0x7c573b : 0x68472f); mesh.position.set(obstacle.x, obstacle.h / 2, 0); this.environment.add(mesh); });
    for (let x = 6; x < this.level.goal; x += 8) { const frame = box(2, 1.45, .18, 0x604335); frame.position.set(x, 5, -1.56); this.environment.add(frame); const art = box(1.65, 1.1, .08, 0x6c5878); art.position.set(x, 5, -1.43); this.environment.add(art); }
    const exit = box(2.2, 3.8, .3, 0xffd15a); exit.position.set(this.level.goal + 1.5, 1.9, -1.5); this.environment.add(exit);
    if (this.neighborDoor) this.neighborDoor.position.set(Math.min(34, this.level.goal - 8), 0, -1.45);
  }

  private createSofa(): THREE.Group {
    const group = new THREE.Group();
    const base = box(4.3, .62, 1.45, 0x9b6544); base.position.y = .35; group.add(base);
    const back = box(4.15, 1.15, .4, 0xaf7650); back.position.set(0, 1.05, -.52); group.add(back);
    for (let i = -1; i <= 1; i++) { const cushion = box(1.28, .34, 1.12, i ? 0xd99a63 : 0xe4ab73); cushion.position.set(i * 1.35, .75, .05); group.add(cushion); }
    for (const side of [-1, 1]) { const arm = box(.42, .95, 1.55, 0x78472f); arm.position.set(side * 2.05, .68, 0); group.add(arm); }
    this.grandma = this.createGrandma(); this.grandma.position.set(0, .92, .05); group.add(this.grandma);
    return group;
  }

  private createGrandma(): THREE.Group {
    const group = new THREE.Group();
    const skirt = cylinder(.58, .34, .9, 0x864768, 10); skirt.position.y = .48; group.add(skirt);
    const torso = box(.72, .72, .6, 0xd77f9f); torso.position.y = 1.18; group.add(torso);
    const apron = box(.52, .58, .06, 0xf0c5d4); apron.position.set(0, .82, .34); group.add(apron);
    const head = sphere(.38, 0xf0b99d, 10); head.scale.set(.9, 1.08, .95); head.position.y = 1.9; group.add(head);
    const nose = sphere(.1, 0xe3a183, 7); nose.position.set(0, 1.9, .36); group.add(nose);
    const scarf = sphere(.42, 0xffd15a, 10); scarf.scale.y = .55; scarf.position.set(0, 2.08, -.02); group.add(scarf);
    const bun = sphere(.17, 0xeee2f1, 8); bun.position.set(0, 2.32, -.08); group.add(bun);
    for (const side of [-1, 1]) {
      const glass = new THREE.Mesh(new THREE.TorusGeometry(.12, .025, 6, 10), material(0x25182a)); glass.position.set(side * .13, 1.96, .34); group.add(glass);
      const arm = cylinder(.1, .13, .8, 0xf0b99d, 8); arm.position.set(side * .48, 1.15, 0); arm.rotation.z = side * .25; arm.name = `arm-${side}`; group.add(arm);
      const leg = cylinder(.11, .13, .52, 0xd8c8da, 8); leg.position.set(side * .22, .08, 0); leg.name = `leg-${side}`; group.add(leg);
      const slipper = box(.34, .14, .55, 0xff9848); slipper.position.set(side * .24, -.2, .14); group.add(slipper);
    }
    return group;
  }

  private createPlayer(index: number, x: number, color: number, name: string): Player {
    const group = new THREE.Group(); const limbs: THREE.Object3D[] = [];
    const body = box(.74, 1.05, .64, color); body.position.y = 1.22; group.add(body);
    const head = sphere(.4, 0xf1bd98, 8); head.position.y = 2.1; group.add(head);
    const cap = sphere(.42, index ? 0xb25518 : 0x176187, 8); cap.scale.y = .42; cap.position.y = 2.33; group.add(cap);
    for (const side of [-1, 1]) {
      const leg = cylinder(.13, .15, .78, 0x21182b, 7); leg.position.set(side * .2, .42, 0); group.add(leg); limbs.push(leg);
      const arm = cylinder(.1, .12, .82, 0xf1bd98, 7); arm.position.set(side * .48, 1.38, 0); group.add(arm); limbs.push(arm);
    }
    group.position.set(x, 0, 0);
    const label = this.textSprite(name, color); label.position.set(x, 3.05, .4); this.scene.add(label);
    return { index, group, label, position: new THREE.Vector3(x, 0, 0), velocity: new THREE.Vector3(), onGround: true, grabbed: false, lift: 0, bot: false, face: index ? -1 : 1, walk: 0, limbs };
  }

  private createCat(): THREE.Group {
    const group = new THREE.Group(); const body = sphere(.42, 0xc5a8e7, 7); body.scale.set(1.3, .75, .75); group.add(body);
    const head = sphere(.3, 0xd2b5ef, 7); head.position.set(.48, .3, 0); group.add(head); return group;
  }

  private textSprite(text: string, color: number): THREE.Sprite {
    const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 128; const ctx = canvas.getContext('2d')!;
    ctx.font = '900 48px Arial'; ctx.textAlign = 'center'; ctx.fillStyle = `#${color.toString(16).padStart(6, '0')}`; ctx.fillText(text, 256, 78);
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false })); sprite.scale.set(2.2, .55, 1); return sprite;
  }

  private animatePlayer(player: Player, _dt: number): void {
    player.group.position.copy(player.position); player.group.rotation.y = player.face < 0 ? Math.PI : 0;
    player.label.position.set(player.position.x, player.position.y + 3.05, .5);
    const stride = Math.sin(player.walk) * .55;
    player.limbs.forEach((limb, index) => limb.rotation.z = (index % 2 ? -1 : 1) * stride * (player.grabbed && index > 1 ? .15 : 1));
  }

  private animateGrandma(dt: number): void {
    const danger = this.dangerAmount();
    const visualLean = clamp(-this.sofaAngle() * 0.58 - this.sofaBody.angvel().z * 0.08, -0.42, 0.42);
    this.grandma.rotation.z += (visualLean - this.grandma.rotation.z) * (1 - Math.exp(-7 * dt));
    this.grandma.rotation.y = Math.sin(this.elapsed * 2.4) * 0.035;
    this.grandma.position.y = 0.92 + Math.abs(Math.sin(this.elapsed * 5.5)) * Math.min(0.045, Math.abs(this.sofaBody.linvel().y) * 0.012);
    const panic = clamp(danger * 1.3 + Math.abs(visualLean) * 0.8, 0, 1);
    this.grandma.children.filter(child => child.name.startsWith('arm')).forEach((arm, index) => {
      arm.rotation.z = (index ? -1 : 1) * (.25 + panic * 1.05) + Math.sin(this.elapsed * 11 + index) * panic * .14;
    });
  }

  private feed(text: string): void { this.callbacks.feed(text); }
  private resize(): void { this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix(); this.renderer.setSize(innerWidth, innerHeight); }
}
