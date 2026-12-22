import { daylight } from './daylight';
import { CourtyardEffects, courtyardSurface } from './courtyard-effects';
import { idleMotion } from './idle';
import { GameAudio } from './audio';
import { aligned, parkingMarker, TireTracks } from './parking';
import { setupMenu, trackLoading } from './menu';
import { fleet, prepareFleet, vehicleArt, updateLights, updateWheels } from './vehicles';
import { buildGuests, createGuest, stepGuest } from './guests';
import { loadValet, createValet, GAIT_FRAMES, STRIDE_LEVELS } from './valet';
import Phaser from 'phaser';
import './style.css';

// Reveal the game only after its styles have been loaded.
document.documentElement.classList.add('styles-ready');

const RENDER_SCALE = 2.1;
const WIDTH = 1280;
const HEIGHT = 720;
// Coordinates follow the supplied 16:9 courtyard artwork.
const SLOTS = [
  { x: 190, y: 115 }, { x: 190, y: 216 },
  { x: 190, y: 317 }, { x: 190, y: 423 },
  { x: 635, y: 346 }, { x: 635, y: 448 }, { x: 635, y: 549 },
  { x: 1090, y: 445 }, { x: 1090, y: 548 }, { x: 1090, y: 656 },
];
const START = { x: 952, y: 224 };
const ARRIVAL_Y = 207;
const DROP_OFFS = [
  { x: 993, angle: -Math.PI / 2 },
  { x: 1072, angle: -Math.PI / 2 },
  { x: 1022, angle: -Math.PI / 2 },
  { x: 1100, angle: -Math.PI / 2 },
];
const RETURN = { x: 383, y: 565, width: 112, length: 126 };
const STARTING_BALANCE = 10;
const RUSH_RETURN_BONUS = 15;
const OBSTACLES = [
  { x: 0, y: 0, w: 1280, h: 78 },
  { x: 0, y: 78, w: 93, h: 642 },
  { x: 880, y: 0, w: 400, h: 160 },
  // The terrace has inset corners at both ends of the stone wall.
  { x: 951, y: 255, w: 329, h: 149 },
  { x: 944, y: 265, w: 7, h: 129 },
  // The roof starts above the patio, which has a rounded upper-right corner.
  { x: 0, y: 445, w: 140, h: 32 },
  { x: 0, y: 477, w: 290, h: 4 },
  { x: 0, y: 481, w: 300, h: 5 },
  { x: 0, y: 486, w: 305, h: 234 },
  { x: 465, y: 480, w: 65, h: 240 },
  { x: 530, y: 610, w: 220, h: 110 },
  { x: 750, y: 679, w: 52, h: 41 },
  { x: 1084, y: 686, w: 109, h: 34 },
  { x: 1193, y: 405, w: 87, h: 315 },
  { x: 0, y: 700, w: 1280, h: 20 },
  ...[153, 255, 355].map(y => ({ x: 70, y, w: 232, h: 24 })),
  { x: 583, y: 282, w: 114, h: 25 },
  // Planters beside the short divider and projecting number plates.
  { x: 557, y: 282, w: 21, h: 27 },
  { x: 703, y: 282, w: 21, h: 27 },
  ...[379, 480, 580].map(y => ({ x: 738, y, w: 35, h: 29 })),
  ...[384, 486, 587].map(y => ({ x: 524, y, w: 220, h: 26 })),
  ...[484, 586].map(y => ({ x: 978, y, w: 230, h: 26 })),
];
const CAREER_KEY = 'valet-parking-3-career';
const TUTORIAL_KEY = 'valet-parking-3-tutorial-complete';
const keys = new Set();
const touch = new Set();
let useRequested = false;

const ui = Object.fromEntries([
  'menu', 'sound', 'pause', 'money', 'time',
  'status-title', 'status', 'overlay', 'overlay-title', 'overlay-message',
  'resume', 'restart', 'touch-use', 'level', 'deliveries', 'happiness', 'notice',
].map((id) => [id, document.getElementById(id)]));

const keyActions = {
  KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  KeyX: 'brake', ShiftLeft: 'run', ShiftRight: 'run',
};
window.addEventListener('keydown', (event) => {
  if (event.code === 'Space' && ui.overlay.hidden) {
    event.preventDefault();
    if (!event.repeat) useRequested = true;
    return;
  }
  if (event.code === 'KeyE' && !event.repeat) useRequested = true;
  if (!keyActions[event.code]) return;
  event.preventDefault();
  keys.add(event.code);
});
window.addEventListener('keyup', (event) => keys.delete(event.code));
window.addEventListener('blur', () => {
  keys.clear();
  touch.clear();
  useRequested = false;
});
document.querySelectorAll('[data-key]').forEach((button) => {
  const action = button.dataset.key;
  button.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    touch.add(action);
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    button.addEventListener(name, () => touch.delete(action));
  }
});
ui['touch-use'].addEventListener('click', () => { useRequested = true; });

function pressed(action) {
  return touch.has(action) || [...keys].some((key) => keyActions[key] === action);
}

function overlaps(a, b) {
  const ac = Math.cos(a.angle || 0);
  const as = Math.sin(a.angle || 0);
  const bc = Math.cos(b.angle || 0);
  const bs = Math.sin(b.angle || 0);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  for (const [x, y] of [[ac, as], [-as, ac], [bc, bs], [-bs, bc]]) {
    const ra = a.w / 2 * Math.abs(x * ac + y * as) + a.h / 2 * Math.abs(-x * as + y * ac);
    const rb = b.w / 2 * Math.abs(x * bc + y * bs) + b.h / 2 * Math.abs(-x * bs + y * bc);
    if (Math.abs(dx * x + dy * y) >= ra + rb) return false;
  }
  return true;
}

// Use the widest section for the cabin and narrower bumper sections.
function bodySections(box) {
  if (!box.taper) return [box];
  const angle = box.angle || 0;
  const sin = Math.sin(angle);
  const cos = Math.cos(angle);
  const bumperDepth = box.h * .18;
  const offset = (box.h - bumperDepth) / 2;
  return [
    { ...box, h: box.h - 2 * bumperDepth },
    ...[-offset, offset].map(end => ({
      x: box.x - sin * end, y: box.y + cos * end,
      w: box.w * box.taper, h: bumperDepth, angle,
    })),
  ];
}

function bodiesOverlap(a, b) {
  return overlaps(a, b) &&
    bodySections(a).some(section => bodySections(b).some(other => overlaps(section, other)));
}

function obstacleBox(rect) {
  return { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2, w: rect.w, h: rect.h };
}

const WALLS = OBSTACLES.map(obstacleBox);
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function personShadow(scene, person) {
  return scene.add.image(0, 0, person.texture.key, 'idle').setTint(0x23180e).setTintMode(Phaser.TintModes.FILL)
    .setDisplaySize(person.displayWidth, person.displayHeight).setAlpha(.33)
    .setDepth(3.9).setVisible(false);
}

function followPerson(shadow, person) {
  shadow.setVisible(person.visible);
  if (person.visible) shadow.setFrame(person.frame.name).setRotation(person.rotation)
    .setDisplaySize(person.displayWidth, person.displayHeight)
    .setOrigin(person.originX, person.originY)
    .setPosition(person.x + 4, person.y + 7);
}

class ValetScene extends Phaser.Scene {
  constructor() {
    super('ValetScene');
    this.effects = new GameAudio();
    this.soundEnabled = true;
    this.paused = false;
    this.mode = 'career';
  }

  preload() {
    trackLoading(this);
    this.load.image('map', '/assets/courtyard-remastered.webp');
    this.load.image('navy-car', '/assets/navy-car-hd.webp');
    this.load.image('red-car', '/assets/red-car-hd.webp');
    this.load.image('teal-car', '/assets/teal-car-sprite.webp');
    for (const key of ['wagon','sport','bus']) this.load.image(key, '/assets/'+key+'.webp');
    loadValet(this);
  }

  create() {
    this.cameras.main.setOrigin(0, 0).setZoom(RENDER_SCALE);
    this.add.image(WIDTH / 2, HEIGHT / 2, 'map').setDisplaySize(WIDTH, HEIGHT);
    // Continue the gravel lane over the baked-in lettering, below all sprites.
    const lane = this.textures.get('map').getSourceImage();
    this.add.image(0, 49, 'map').setOrigin(0).setDisplaySize(WIDTH, HEIGHT)
      .setCrop(407, 812, 158, lane.height - 812);
    const exit = this.add.text(383, 692, 'EXIT', {
      fontFamily: 'Luckiest Guy, sans-serif', fontSize: '33px', color: '#ffffff',
      padding: { y: 4 }, resolution: RENDER_SCALE,
      shadow: { offsetY: 1, color: '#463421', blur: 3, fill: true },
    }).setOrigin(.5).setDepth(.5);
    const arrow = this.add.graphics().setPosition(383, 651).setDepth(.5);
    arrow.fillStyle(0xffffff).fillRect(-5,-14,10,17).fillTriangle(-15,1,15,1,0,15);
    this.tweens.add({ targets: [exit, arrow], alpha: { from: .62, to: .95 }, duration: 850, yoyo: true, repeat: -1 });
    this.tweens.add({ targets: arrow, y: 658, duration: 850, yoyo: true, repeat: -1 });
    this.marker = parkingMarker(this);
    this.tracks = new TireTracks(this);
    this.courtyard = new CourtyardEffects(this);
    this.night = this.add.rectangle(WIDTH/2, HEIGHT/2, WIDTH, HEIGHT, 0x101c48, 0).setDepth(.7);
    this.ambientShade = this.add.rectangle(WIDTH/2, HEIGHT/2, WIDTH, HEIGHT, 0x101c48, 0).setDepth(5.5);
    this.highlights = this.add.graphics().setDepth(1);
    this.tutorialArrow = this.add.graphics().setDepth(7);
    prepareFleet(this);
    this.vehicleQueue = [];
    this.playerArt = createValet(this);
    this.playerShadow = personShadow(this, this.playerArt);
    this.returnMarker = this.add.graphics().setDepth(1);
    this.returnMarker.lineStyle(3, 0xffca65, .95).strokeRoundedRect(RETURN.x - RETURN.width / 2, RETURN.y - RETURN.length / 2, RETURN.width, RETURN.length, 6);

    this.returnLabel = this.add.text(RETURN.x, RETURN.y - RETURN.length / 2 - 13, 'RETURN', {
      fontFamily: 'Luckiest Guy, Arial', fontSize: '13px', fontStyle: 'normal', color: '#fff0c5',
      backgroundColor: '#513018',
    }).setOrigin(.5).setDepth(3);
    this.guestIds = Phaser.Utils.Array.Shuffle(buildGuests(this));
    this.nextGuest = 0;
    const menu = setupMenu(this);
    ui.menu.onclick = menu.open;
    ui.pause.onclick = () => this.showOverlay('Paused');
    document.getElementById('tutorial-continue').onclick = () => this.closeTutorialGuide();
    window.addEventListener('keydown', event => {
      if (event.code !== 'Space' || event.repeat || document.getElementById('tutorial-guide').hidden) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      this.closeTutorialGuide();
    }, true);
    ui.resume.onclick = () => {
      if (this.finished) this.startLevel(this.level + 1, this.money, this.totalDelivered);
      this.resumeGame();
    };
    ui.restart.onclick = () => {
      this.startLevel(this.level, this.levelStartMoney, this.levelStartTotal);
      this.resumeGame();
    };
    ui.sound.onclick = () => {
      this.soundEnabled = !this.soundEnabled;
      this.effects.setEnabled(this.soundEnabled);
      ui.sound.setAttribute('aria-pressed', String(this.soundEnabled));
      if (this.soundEnabled) this.chime();
    };
    window.addEventListener('keydown', (event) => {
      if (event.code === 'KeyH' && !event.repeat && !event.ctrlKey && !event.altKey && !event.metaKey) {
        if (this.driving && !this.paused) this.driving.headlights = this.driving.headlights === false;
        return;
      }
      if (event.code !== 'Escape' || event.repeat || this.tutorialGuideOpen) return;
      if (menu.handleEscape()) return;
      if (this.paused && !this.finished) this.resumeGame();
      else if (!this.paused) this.showOverlay('Paused');
    });
    this.cars = [];
    this.loadCareer();
    menu.open();
  }

  chime() {
    this.effects.tone(620,880,.2,.04);
  }

  hasCompletedTutorial() {
    try { return localStorage.getItem(TUTORIAL_KEY) === '1'; } catch { return this.tutorialCompleted === true; }
  }

  updateCareerProgress() {
    let career;
    try { career = JSON.parse(localStorage.getItem(CAREER_KEY)); } catch {}
    const level = Number.isSafeInteger(career?.level) && career.level > 0 ? career.level : 1;
    const delivered = Number.isSafeInteger(career?.totalDelivered) && career.totalDelivered >= 0 ? career.totalDelivered : 0;
    document.getElementById('career-progress').textContent = `Level ${level} · ${delivered} cars returned`;
  }

  selectMode(mode) {
    this.mode = mode;
    if (mode === 'career') this.loadCareer();
    else this.startLevel(1, STARTING_BALANCE, 0);
  }

  loadCareer() {
    let career;
    try {
      career = JSON.parse(localStorage.getItem(CAREER_KEY));
    } catch {
      career = null;
    }
    if (career && Number.isSafeInteger(career.level) && career.level > 0 &&
        Number.isSafeInteger(career.money) && Number.isSafeInteger(career.totalDelivered) &&
        career.totalDelivered >= 0) {
      const balance = career.money;
      this.startLevel(career.level, balance, career.totalDelivered);
    } else {
      this.startLevel(1, STARTING_BALANCE, 0);
    }
  }

  saveCareer(level, money, totalDelivered) {
    try {
      localStorage.setItem(CAREER_KEY, JSON.stringify({ level, money, totalDelivered }));
    } catch {
      // The current session remains playable when storage is unavailable.
    }
  }

  updateDaylight(dt) {
    this.dayTime = (this.dayTime + dt / 180) % 1;
    const { color, alpha } = daylight(this.dayTime);
    this.night.setFillStyle(color, alpha);
    this.ambientShade.setFillStyle(color, alpha * .34);
  }

  startLevel(level, money, totalDelivered) {
    this.effects.stopAll();
    this.tracks.clear();
    this.courtyard.clear();
    this.streak = 0;
    this.earnings = 0;
    this.damageCosts = 0;
    this.onTime = 0;
    this.blastDelay = 0;
    this.arrivalDelay = 0;
    this.parkFlash = 0;
    for (const car of this.cars) this.destroyCar(car);
    this.cars = [];
    this.player = { ...START, angle: Math.PI };
    this.facingTurn = null;
    this.playerArt.setRotation(0);
    this.driving = null;
    this.near = null;
    this.level = level;
    // Each level has a consistent starting time, beginning with daylight.
    const startTimes = [.5, .72, .85, .26, .4];
    this.dayTime = startTimes[(level - 1) % startTimes.length];
    this.updateDaylight(0);
    this.levelStartMoney = money;
    this.levelStartTotal = totalDelivered;
    this.money = money;
    this.totalDelivered = totalDelivered;
    this.delivered = 0;
    this.tutorialStage = this.mode === 'tutorial' ? 'take' : null;
    this.tutorialSeen = new Set();
    this.tutorialGuideOpen = false;
    document.getElementById('tutorial-guide').hidden = true;
    this.tutorialArrow.clear();
    this.goal = this.mode === 'career' ? Math.min(10, 2 + level * 2) : Infinity;
    this.remaining = this.mode === 'rush' ? 60 : this.mode === 'career' ? Math.max(180, 315 - level * 15) : Infinity;
    this.noticeTime = 0;
    this.impactActive = false;

    this.finished = false;
    this.levelComplete = false;
    this.speed = 0;
    this.gaitPhase = this.gaitEffort = 0;
    this.gaitCadence = undefined;
    this.playerArt.stop().setFrame('idle');
    this.slotQueue = this.mode === 'tutorial' ? [1] : Phaser.Utils.Array.Shuffle(SLOTS.map((_, i) => i)).slice(0, this.goal);
    if (this.mode === 'career') this.saveCareer(level, money, totalDelivered);
    ui.money.textContent = this.money;
    ui.level.textContent = this.level;
    ui.deliveries.textContent = this.mode === 'career' ? `0/${this.goal}` : '0';
    ui.time.textContent = Number.isFinite(this.remaining) ? String(this.remaining) : '∞';
    document.getElementById('level-label').textContent = this.mode === 'career' ? 'Level ' : '';
    ui.level.textContent = this.mode === 'career' ? this.level : ({ practice: 'Practice', rush: 'Rush Hour', endless: 'Endless', tutorial: 'Tutorial' })[this.mode];
    ui.happiness.textContent = '100';
    ui.notice.hidden = true;
    this.spawnCar();
    this.updatePlayerArt();
    this.updateStatus();
  }

  destroyCar(car) {
    car.door?.destroy();
    car.shadow.destroy();
    car.art.destroy();
    car.customer?.destroy();
    car.claim?.destroy();
    car.bubble?.destroy();
    car.returnBubble?.destroy();
  }

  carBox(car, x = car.x, y = car.y, angle = car.angle) {
    const taper = car.model === 'bus' ? .93 : car.model === 'sport' ? .77 : .86;
    // Allow a small visual overhang without passing through solid obstacles.
    return { x, y, angle, w: car.width - 6, h: car.length - 8, taper };
  }

  clearBox(box, ignored = null) {
    const cos = Math.cos(box.angle || 0);
    const sin = Math.sin(box.angle || 0);
    const ex = Math.abs(cos) * box.w / 2 + Math.abs(sin) * box.h / 2;
    const ey = Math.abs(sin) * box.w / 2 + Math.abs(cos) * box.h / 2;
    if (box.x - ex < 0 || box.x + ex > WIDTH || box.y - ey < 0 || box.y + ey > HEIGHT) return false;
    if (WALLS.some((wall) => bodiesOverlap(box, wall))) return false;
    return !this.cars.some((car) => car !== ignored && bodiesOverlap(box, this.carBox(car)));
  }

  clearFoot(x, y, ignored = null) {
    const box = { x, y, w: 18, h: 18 };
    return this.clearBox(box, ignored);
  }

  makeBubble(x, y, text) {
    const bubble = this.add.container(x, y).setDepth(6);
    const shape = this.add.graphics();
    shape.fillStyle(0x4c301b).fillRoundedRect(-24, -13, 48, 23, 7);
    shape.fillTriangle(-5, 8, 5, 8, 0, 15);
    shape.fillStyle(0xfff1d3).fillRoundedRect(-22, -11, 44, 19, 5);
    const label = this.add.text(0, -2, text, {
      fontFamily: 'Luckiest Guy, Arial', fontSize: '14px', fontStyle: 'normal', color: '#422811',
    }).setOrigin(.5);
    bubble.add([shape, label]);
    return bubble;
  }

  drawDoor(car, openness) {
    if (!car.door) return;
    const door = car.door;
    door.clear();
    if (openness <= 0) return;
    const hingeX = -car.width * .42;
    const hingeY = -17;
    const length = 24;
    const angle = openness * 1.05;
    const endX = hingeX - Math.sin(angle) * length;
    const endY = hingeY + Math.cos(angle) * length;
    door.fillStyle(0x263640).lineStyle(2, 0x17252b);
    door.fillPoints([
      { x: hingeX, y: hingeY },
      { x: endX, y: endY },
      { x: endX - 3, y: endY + 3 },
      { x: hingeX - 3, y: hingeY + 3 },
    ], true);
    door.lineBetween(hingeX, hingeY, endX, endY);
    door.setPosition(car.x, car.y).setRotation(car.angle);
  }

  spawnCar() {
    if (this.arrivalDelay > 0) return;
    if (!this.slotQueue.length || this.cars.some((car) => ['waiting', 'arriving'].includes(car.state))) return;
    if (!this.vehicleQueue.length) {
      if (this.cars.length) return;
      this.vehicleQueue = Phaser.Utils.Array.Shuffle([...fleet]);
    }
    const busIndex = this.level % 3 === 2 && !this.cars.some(car => car.model === 'bus')
      ? this.vehicleQueue.findIndex(entry => (entry[5] || entry[0]) === 'bus' && entry[0] !== this.lastVehicleKey) : -1;
    const differentIndex = this.vehicleQueue.findLastIndex(entry => entry[0] !== this.lastVehicleKey);
    const modelIndex = busIndex >= 0 ? busIndex : differentIndex >= 0 ? differentIndex : 0;
    const model = this.vehicleQueue[modelIndex];
    const [, width, length] = model;
    const position = { x: WIDTH - length / 2 - 2, y: ARRIVAL_Y, angle: -Math.PI / 2 };
    const dropOffs = Phaser.Utils.Array.Shuffle([...DROP_OFFS]).filter(dropOff => {
      const lane = { x: (dropOff.x + WIDTH) / 2, y: ARRIVAL_Y, w: WIDTH - dropOff.x, h: width };
      const turningRoom = { x: dropOff.x, y: ARRIVAL_Y, w: 92, h: width };
      return this.clearBox(lane) && !this.playerBlocks(lane) &&
        this.clearBox(turningRoom) && !this.playerBlocks(turningRoom);
    });
    const dropOff = dropOffs.find(candidate => candidate !== this.lastDropOff) || dropOffs[0];
    if (!dropOff) return;
    this.lastDropOff = dropOff;
    this.vehicleQueue.splice(modelIndex, 1);
    this.lastVehicleKey = model[0];
    this.arrivalDelay = this.mode === 'rush' ? .5 : this.level % 3 === 2 ? 1 : 5;
    const slot = this.slotQueue.pop();
    const art = vehicleArt(this, model, position.angle);
    const door = this.add.graphics().setDepth(4.5);
    const customer = createGuest(this, this.guestIds[this.nextGuest]);
    this.nextGuest = (this.nextGuest + 1) % this.guestIds.length;
    const bubble = this.makeBubble(dropOff.x + 29, ARRIVAL_Y + 8, `${slot + 1}!`);
    bubble.setVisible(false);
    const car = {
      ...position, model: model[5] || model[0], width, length, dropOff, opening: 0, slot, art, door, customer, bubble,
      health: 3, state: 'arriving', trip: 'parking', waitingFor: 0, happiness: 100,
    };
    updateWheels(car, 0);
    car.shadow = personShadow(this, customer);
    this.cars.push(car);
    art.setPosition(car.x, car.y);
  }

  playerBlocks(box) {
    return !this.driving && bodiesOverlap(box, { ...this.player, angle: 0, w: 18, h: 18 });
  }

  advanceArrival(car, dt) {
    if (car.x > car.dropOff.x) {
      const x = Math.max(car.dropOff.x, car.x - 145 * dt);
      const next = this.carBox(car, x);
      if (!this.clearBox(next, car) || this.playerBlocks(next)) return;
      car.x = x;
      car.art.setPosition(x, car.y);
      return;
    }
    car.opening = Math.min(1, car.opening + dt / .36);
    this.drawDoor(car, car.opening);
    const guest = car.customer;
    guest.setVisible(car.opening > .1).setPosition(car.x + 29, car.y + 22 + car.opening * 9);
    if (car.opening === 1) {
      car.state = 'waiting';
      car.bubble.setVisible(true);
    }
  }

  nearestCar() {
    let nearest = null;
    let closest = 26;
    for (const car of this.cars) {
      if (!['waiting', 'abandoned', 'ready', 'parked'].includes(car.state)) continue;
      // Measure from the vehicle body so the front of a bus is as reachable as its side.
      const dx = this.player.x - car.x, dy = this.player.y - car.y;
      const cos = Math.cos(car.angle), sin = Math.sin(car.angle);
      const localX = dx * cos + dy * sin;
      const localY = -dx * sin + dy * cos;
      const d = Math.hypot(Math.max(0, Math.abs(localX) - car.width / 2),
        Math.max(0, Math.abs(localY) - car.length / 2));
      if (d < closest) { nearest = car; closest = d; }
    }
    return nearest;
  }

  handoffReady(car) {
    if (car.trip === 'delivery') {
      return Math.abs(car.x - RETURN.x) <= RETURN.width / 2 &&
        Math.abs(car.y - RETURN.y) <= RETURN.length / 2 &&
        Math.cos(car.angle) <= -Math.cos(Math.PI / 5);
    }
    const slot = SLOTS[car.slot];
    return aligned(car, slot) && this.clearBox(this.carBox(car, slot.x, slot.y, Math.PI / 2), car);
  }

  interact() {
    if (this.paused) return;
    if (this.driving) {
      if (this.handoffReady(this.driving)) {
        if (this.driving.trip === 'delivery') this.deliverCar();
        else this.parkCar();
        this.chime();
        return;
      }
      if (Math.abs(this.speed) > 15) return;
      const car = this.driving;
      const spot = this.exitSpot(car);
      if (!spot) return;
      this.player = { ...spot, angle: car.angle };
      car.state = 'abandoned';
      this.driving = null;
      this.speed = 0;
      this.updatePlayerArt();
      this.chime();
    } else if (this.near) {
      this.gaitPhase = this.gaitEffort = 0;
      this.gaitCadence = undefined;
      this.playerArt.stop().setFrame('idle');
      this.driving = this.near;
      if (this.mode === 'tutorial') this.tutorialStage = this.driving.trip === 'delivery' ? 'return' : 'park';
      if (this.driving.state === 'ready') this.driving.trip = 'delivery';
      this.driving.state = 'driving';
      this.drawDoor(this.driving, 0);
      if (!this.driving.guestPhase) this.startCustomerWalk(this.driving);
      this.driving.bubble?.destroy();
      this.driving.returnBubble?.destroy();

      this.driving.bubble = null;
      this.driving.returnBubble = null;
      this.updatePlayerArt();
      this.speed = 0;
      this.impactActive = false;

      this.near = null;
      this.effects.start(this.driving);
    }
    this.updateStatus();
  }

  exitSpot(car) {
    const cos = Math.cos(car.angle);
    const sin = Math.sin(car.angle);
    for (const [side, end] of [[33, 0], [-33, 0], [0, car.length/2+12], [0, -car.length/2-12], [33, 25], [-33, 25]]) {
      const x = car.x + side * cos - end * sin;
      const y = car.y + side * sin + end * cos;
      const steps = Math.ceil(Math.hypot(x - car.x, y - car.y) / 5);
      const clearPath = Array.from({ length: steps }, (_, index) => (index + 1) / steps)
        .every(t => this.clearFoot(car.x + (x - car.x) * t, car.y + (y - car.y) * t, car));
      if (clearPath && this.clearFoot(x, y)) return { x, y };
    }
    return null;
  }

  parkCar() {
    const car = this.driving;
    const slot = SLOTS[car.slot];
    car.x = slot.x;
    car.y = slot.y;
    car.angle = Math.sin(car.angle) < 0 ? -Math.PI / 2 : Math.PI / 2;
    updateWheels(car, 0);
    this.parkFlash = .85;
    this.parkedSlot = slot;
    car.state = 'parked';
    car.returnIn ??= this.mode === 'tutorial' ? 1 : this.mode === 'rush' ? Phaser.Math.Between(1, 2) : Phaser.Math.Between(12, 22);
    if (this.mode === 'tutorial') this.tutorialStage = 'wait';
    car.waitingFor = 0;
    car.art.setPosition(car.x, car.y).setRotation(car.angle);
    this.driving = null;
    this.speed = 0;
    const spot = this.exitSpot(car);
    this.player = { ...(spot || START), angle: car.angle };
    const reward = car.parkingPaid ? 0 : 5;
    car.parkingPaid = true;
    this.money += reward;
    this.earnings += reward;
    ui.money.textContent = this.money;
    this.updatePlayerArt();
    if (reward) this.courtyard.payout(car.x, car.y, reward, false);
    this.notify(reward ? `Slot ${car.slot + 1} parked · +$5` : `Slot ${car.slot + 1} parked`);
  }

  deliverCar() {
    const car = this.driving;
    const spot = this.exitSpot(car) || START;
    if (car.health === 3) this.streak++;
    const bonus = car.health === 3 ? Math.min(15, Math.max(0, this.streak - 1) * 3) : 0;
    const reward = (car.happiness >= 80 ? 20 : 15) + bonus;
    this.earnings += reward;
    if (car.waitingFor <= 20) this.onTime++;
    this.money += reward;
    this.delivered++;
    this.totalDelivered++;
    if (this.mode === 'tutorial') this.tutorialStage = 'done';
    if (this.mode === 'rush') {
      this.remaining += RUSH_RETURN_BONUS;
      ui.time.textContent = String(Math.ceil(this.remaining));
    }
    this.driving = null;
    this.speed = 0;
    this.player = { ...spot, angle: car.angle };
    car.state = 'departing';
    car.exitSpeed = 0;
    car.customer.setVisible(false);
    car.claim?.destroy();
    car.claim = null;
    updateWheels(car, 0);
    ui.money.textContent = this.money;
    ui.deliveries.textContent = this.mode === 'career' ? `${this.delivered}/${this.goal}` : String(this.delivered);
    this.updatePlayerArt();
    this.courtyard.payout(car.x, car.y, reward, true);
    const timeBonus = this.mode === 'rush' ? ` · +${RUSH_RETURN_BONUS}s` : '';
    this.notify((bonus ? `Clean streak ${this.streak} · +${reward} (${bonus} tip)` : `Delivery complete · +${reward}`) + timeBonus);
  }

  advanceDepartures(dt) {
    for (let i = this.cars.length - 1; i >= 0; i--) {
      const car = this.cars[i];
      if (car.state !== 'departing') continue;
      car.angle += Phaser.Math.Angle.Wrap(Math.PI - car.angle) * (1 - Math.exp(-dt * 9));
      car.exitSpeed = Math.min(225, car.exitSpeed + 240 * dt);
      car.y += car.exitSpeed * dt;
      car.art.setPosition(car.x, car.y).setRotation(car.angle);
      if (car.y < HEIGHT + car.length / 2 + 16) continue;
      this.cars.splice(i, 1);
      if (this.mode !== 'career' && this.mode !== 'tutorial') this.slotQueue.push(car.slot);
      this.destroyCar(car);
    }
    if (this.mode === 'tutorial' && this.tutorialStage === 'done' && !this.cars.length) {
      this.tutorialCompleted = true;
      try { localStorage.setItem(TUTORIAL_KEY, '1'); } catch {}
      this.finished = true;
      this.showOverlay('Tutorial complete');
    }
    if (this.mode === 'career' && this.delivered >= this.goal && !this.cars.length) {
      this.finished = true;
      this.levelComplete = true;
      this.saveCareer(this.level + 1, this.money, this.totalDelivered);
      this.showOverlay('Level complete');
    }
  }

  notify(message, penalty = false) {
    ui.notice.textContent = message;
    ui.notice.classList.toggle('penalty', penalty);
    ui.notice.hidden = false;
    this.noticeTime = 2.2;
  }

  startCustomerWalk(car) {
    car.guestPhase = 'leaving';
    car.route = [{ x: 1100, y: 246 }, { x: WIDTH + 30, y: 246 }];
    car.step = 0;
    car.strideLength = 48;
    car.waypoint = 0;
  }

  returnCustomer(car) {
    const x = car.slot < 5 ? 272 : 214;
    car.guestPhase = 'returning';
    car.customer.setPosition(x, HEIGHT + 30).setVisible(true);
    car.route = [{ x, y: 512 + (car.slot % 5) * 29 }];
    const length = distance(car.customer, car.route[0]);
    car.strideLength = length / Math.max(1, Math.round(length / 48));
    car.step = 0;
    car.customer.setRotation(-Math.PI);
    car.waypoint = 0;
  }

  walkCustomer(car, dt) {
    const guest = car.customer;
    const target = car.route[car.waypoint];
    const angle = Math.atan2(target.y - guest.y, target.x - guest.x);
    const remaining = distance(guest, target);
    const travel = Math.min(remaining, dt * (this.mode === 'rush' || this.mode === 'tutorial' ? 110 : 47));
    guest.x += Math.cos(angle) * travel;
    guest.y += Math.sin(angle) * travel;
    car.facing = angle - Math.PI / 2;
    const side = stepGuest(car, travel);
    if (side) this.courtyard.footfall(guest.x, guest.y, angle + Math.PI / 2, side, false);
    if (remaining > travel || ++car.waypoint < car.route.length) return;
    car.route = null;
    guest.setFrame('idle');
    if (car.guestPhase === 'leaving') {
      car.guestPhase = 'away';
      guest.setVisible(false);
      return;
    }
    car.guestPhase = 'collecting';
    car.facing = -Math.PI / 2;
    car.state = 'ready';
    car.trip = 'delivery';
    if (this.mode === 'tutorial') this.tutorialStage = 'retrieve';
    car.waitingFor = 0;
    const label = 'R ' + (car.slot + 1);
    car.claim = this.makeBubble(guest.x - 17, guest.y - 14, label);
    car.returnBubble = this.makeBubble(car.x + 34, car.y - 20, label);
    this.notify('Slot ' + (car.slot + 1) + ' requested at the exit');
    this.chime();
  }

  updateCustomers(dt) {
    let happiness = 0, count = 0;
    for (const car of this.cars) {
      if (car.state === 'departing') continue;
      count++;
      if (car.state === 'arriving') this.advanceArrival(car, dt);
      if (car.route) this.walkCustomer(car, dt);
      if (car.state === 'parked' && car.guestPhase === 'away') {
        car.returnIn -= dt;
        if (car.returnIn <= 0) this.returnCustomer(car);
      }
      if (car.state === 'waiting' || car.state === 'ready' ||
          car.state === 'abandoned' || car.state === 'driving') {
        car.waitingFor += dt;
        if (car.waitingFor > 20) car.happiness = Math.max(0, car.happiness - dt * .8);
      }
      happiness += car.happiness;
    }
    const percent = String(count ? Math.round(happiness / count) : 100);
    if (ui.happiness.textContent !== percent) ui.happiness.textContent = percent;
  }

  updatePlayerArt() {
    this.playerArt.setVisible(!this.driving).setPosition(this.player.x, this.player.y);
  }

  updatePlayerFacing(dt) {
    const target = this.player.angle - Math.PI;
    if (!this.facingTurn || this.facingTurn.target !== target) {
      const start = this.playerArt.rotation;
      this.facingTurn = {
        start, target, elapsed: 0,
        delta: Phaser.Math.Angle.Wrap(target - start),
      };
    }
    const turn = this.facingTurn;
    turn.elapsed = Math.min(.2, turn.elapsed + dt);
    const t = turn.elapsed / .2;
    const eased = t * t * (3 - 2 * t);
    // Rotate the unit facing vector along the shortest arc, including U-turns.
    const angle = turn.start + turn.delta * eased;
    this.playerArt.setRotation(Math.atan2(Math.sin(angle), Math.cos(angle)));
  }

  updateStatus() {
    let title = 'Valet Parking 3';
    let message = 'Walk to a customer and press Space to take their car.';
    if (this.driving) {
      if (this.driving.trip === 'delivery') {
        title = `Return slot ${this.driving.slot + 1}`;
        message = 'Face down in RETURN. Press Space when green to hand over the car.';
      } else {
        title = `Parking slot ${this.driving.slot + 1}`;
        message = 'Press Space when the bay turns green to park and step out.';
      }
    } else if (this.near) {
      title = this.near.trip === 'delivery' ? `Return · Slot ${this.near.slot + 1}` : `Customer · Slot ${this.near.slot + 1}`;
      message = this.near.trip === 'delivery' ? 'Press Space to retrieve this car.' : 'Press Space to take this car.';
    } else {
      const ready = this.cars.find((car) => car.state === 'ready');
      if (ready) message = `Customer requests slot ${ready.slot + 1}. Retrieve it for return.`;
    }
    if (this.mode === 'tutorial') {
      const lesson = {
        take: ['1 / 4 · Take the car', 'Walk to the customer using WASD. Hold Shift to run. Press Space near the car.'],
        park: ['2 / 4 · Park the car', 'Drive with W/S and steer with A/D. Brake with X. Press Space in the green slot.'],
        wait: ['3 / 4 · Wait for the call', 'The customer will request their car shortly. Walk back to the parked car.'],
        retrieve: ['3 / 4 · Retrieve the car', 'The customer wants their car back. Walk to the marked car and press Space.'],
        return: ['4 / 4 · Return the car', 'Drive to RETURN, face the exit, and press Space when the bay turns green.'],
        done: ['Tutorial complete', 'The customer is driving away. Great work!'],
      }[this.tutorialStage];
      if (lesson) [title, message] = lesson;
    }
    if (ui['status-title'].textContent !== title) ui['status-title'].textContent = title;
    if (ui.status.textContent !== message) ui.status.textContent = message;
  }

  shiftScore() {
    const key = CAREER_KEY + '-best-' + this.mode + '-' + this.level;
    const score = this.earnings - this.damageCosts;
    let best = score;
    try {
      const saved = localStorage.getItem(key);
      if (saved !== null) best = Math.max(score, Number(saved) || 0);
      localStorage.setItem(key, String(best));
    } catch {}
    return `Earned ${this.earnings} · Damage ${this.damageCosts} · On time ${this.onTime}/${this.delivered} · Best net ${best}`;
  }

  showOverlay(title) {
    this.effects.stopAll();
    this.paused = true;
    this.playerArt.anims.pause();
    this.tweens.pauseAll();
    keys.clear();
    touch.clear();
    useRequested = false;
    ui['overlay-title'].textContent = title;
    ui['overlay-message'].textContent = this.finished
      ? this.shiftScore()
      : 'Your shift is on hold.';
    ui.resume.hidden = this.finished && !this.levelComplete;
    ui.resume.dataset.action = this.levelComplete ? 'next' : 'play';
    ui.resume.textContent = this.levelComplete ? 'Next level' : 'Resume';
    ui.overlay.hidden = false;
  }

  resumeGame() {
    keys.clear();
    touch.clear();
    useRequested = false;
    this.tweens.resumeAll();
    this.playerArt.anims.resume();
    this.paused = false;
    ui.overlay.hidden = true;
  }

  surfaceSound(x,y,driving,dt) {
    this.surfaceDelay = Math.max(0,(this.surfaceDelay || 0) - dt);
    if (this.surfaceDelay) return;
    const tiled = courtyardSurface(x,y) !== 'gravel';
    this.surfaceDelay = driving ? .14 : pressed('run') ? .16 : .24;
    this.effects.tone(tiled ? 205 : 126, tiled ? 119 : 65, .045, driving ? .012 : .024, 'triangle');
  }

  walk(dt) {
    const dx = Number(pressed('right')) - Number(pressed('left'));
    const dy = Number(pressed('down')) - Number(pressed('up'));
    this.playerMoving = false;
    const { x, y } = this.player;
    if (!dx && !dy) return;
    const speed = pressed('run') ? 230 : 135;
    const step = speed * dt / Math.hypot(dx, dy);
    if (this.clearFoot(this.player.x + dx * step, this.player.y)) this.player.x += dx * step;
    if (this.clearFoot(this.player.x, this.player.y + dy * step)) this.player.y += dy * step;
    this.playerMoving = x !== this.player.x || y !== this.player.y;
    this.player.angle = Math.atan2(dx, -dy);
    this.updatePlayerArt();
  }

  animateValet(dt) {
    idleMotion(this.playerArt, !this.playerMoving, dt);
    const running = pressed('run');
    const target = this.playerMoving ? (running ? 1 : .625) : 0;
    this.gaitEffort += (target - this.gaitEffort) * (1 - Math.exp(-dt * 18));
    const level = Math.round(this.gaitEffort * STRIDE_LEVELS);
    if (level) {
      const cadence = running ? 2.65 : 1.6;
      this.gaitCadence ??= cadence;
      this.gaitCadence += (cadence - this.gaitCadence) * (1 - Math.exp(-dt * 12));
      const phase = this.gaitPhase ?? 0;
      const nextPhase = phase + dt * this.gaitCadence;
      if (this.playerMoving && Math.floor(phase * 2) !== Math.floor(nextPhase * 2)) {
        const side = Math.floor(nextPhase * 2) % 2 ? -1 : 1;
        const {x,y,angle} = this.player;
        this.courtyard.footfall(x,y,angle,side,running);
        this.surfaceDelay = 0;
        this.surfaceSound(x,y,false,dt);
      }
      this.gaitPhase = nextPhase % 1;
      const frame = Math.floor(this.gaitPhase * GAIT_FRAMES);
      this.playerArt.setFrame(String((level - 1) * GAIT_FRAMES + frame));
    } else if (this.playerArt.frame.name !== 'idle') {
      this.gaitPhase = this.gaitEffort = 0;
      this.gaitCadence = undefined;
      this.playerArt.stop().setFrame('idle');
    }
  }

  drive(dt) {
    const car = this.driving;
    const initialSpeed = Math.abs(this.speed);
    const throttle = Number(pressed('up')) - Number(pressed('down'));
    const bus = car.model === 'bus';
    const sport = car.model === 'sport';
    const steeringRadius = bus ? 104 : sport ? 63 : 78;
    const steer = Number(pressed('right')) - Number(pressed('left'));
    if (pressed('brake')) this.speed *= Math.max(0, 1 - (bus ? 8 : sport ? 15 : 12) * dt);
    else if (throttle) this.speed = Phaser.Math.Clamp(this.speed + throttle * (bus ? 180 : sport ? 320 : 260) * dt, -140, bus ? 195 : sport ? 275 : 250);
    else this.speed *= Math.max(0, 1 - 2.1 * dt);
    if (Math.abs(this.speed) < 1) this.speed = 0;
    // Resolve motion in short arcs, including rotation of the bumper corners.
    const travel = this.speed * dt;
    const count = Math.ceil(Math.abs(travel));
    const step = travel / (count || 1);
    for (let i = 0; i < count; i++) {
      const angle = car.angle + steer * step / steeringRadius;
      const dx = Math.sin(angle) * step;
      const dy = -Math.cos(angle) * step;
      const x = car.x + dx, y = car.y + dy;
      if (this.clearBox(this.carBox(car, x, y, angle), car)) {
        Object.assign(car, { x, y, angle });
        continue;
      }
      if (steer && Math.abs(this.speed) < 55) {
        const straightX = car.x + Math.sin(car.angle) * step;
        const straightY = car.y - Math.cos(car.angle) * step;
        if (this.clearBox(this.carBox(car, straightX, straightY), car)) {
          car.x = straightX;
          car.y = straightY;
          continue;
        }
      }
      if (this.mode !== 'practice' && this.mode !== 'tutorial' && Math.abs(this.speed) >= 18 && !this.impactActive) {
        const cost = Math.min(15, 4 + this.level);
        this.money -= cost;
        this.damageCosts += cost;
        this.streak = 0;
        car.health--;
        car.happiness = Math.max(0, car.happiness - 8);
        ui.money.textContent = this.money;
        this.courtyard.impact(car, dx, dy, Math.min(1, Math.abs(this.speed) / 230));
        this.notify(`Collision · -$${cost}`, true);
        this.impactActive = true;
        if (car.health === 0) {
          const spot = this.exitSpot(car) || START;
          this.courtyard.blast(car);
          this.player = { ...spot, angle: car.angle };
          this.driving = null;
          this.speed = 0;
          this.cars.splice(this.cars.indexOf(car), 1);
          this.destroyCar(car);
          this.updatePlayerArt();
          this.notify('Vehicle destroyed', true);
          this.blastDelay = .85;
          return;
        }
        if (this.money < 0) {
          this.speed = 0;
          car.art.setPosition(car.x, car.y).setRotation(car.angle);
          this.finished = true;
          this.showOverlay('Game over');
          return;
        }
      }
      // Allow a shallow scrape along the wall, never a sideways push
      // through a head-on obstruction. Keep the last safe heading.
      const alongX = Math.abs(dx) > Math.abs(dy);
      const slide = this.carBox(car, alongX ? x : car.x, alongX ? car.y : y);
      if (Math.max(Math.abs(dx), Math.abs(dy)) > Math.abs(step) * .85 &&
          this.clearBox(slide, car)) {
        car.x = slide.x;
        car.y = slide.y;
        this.speed *= .75;
      } else {
        this.speed = 0;
      }
      break;
    }
    car.art.setPosition(car.x, car.y).setRotation(car.angle);
    updateWheels(car, steer);
    if (Math.abs(this.speed) > 30) this.surfaceSound(car.x,car.y,true,dt);
    const braking = pressed('brake') || throttle * this.speed < 0;
    this.tracks.record(car, initialSpeed, braking, steer);
    this.courtyard.drive(car, Math.sign(travel) * (braking ? initialSpeed : Math.abs(this.speed)), braking, steer, dt);
    if (this.impactActive) {
      const clearance = this.carBox(car);
      clearance.w += 6;
      clearance.h += 6;
      if (this.clearBox(clearance, car)) this.impactActive = false;
    }
  }

  tutorialTarget() {
    const car = this.cars.find(item => item.state !== 'departing');
    if (!car) return null;
    if (this.tutorialStage === 'take') return car.state === 'waiting' ? car : null;
    if (this.tutorialStage === 'park') return SLOTS[car.slot];
    if (this.tutorialStage === 'retrieve') return car;
    if (this.tutorialStage === 'return') return RETURN;
    return null;
  }

  closeTutorialGuide() {
    if (!this.tutorialGuideOpen) return;
    this.tutorialGuideOpen = false;
    document.getElementById('tutorial-guide').hidden = true;
    keys.clear();
    touch.clear();
    useRequested = false;
    this.tweens.resumeAll();
    this.playerArt.anims.resume();
  }

  updateTutorialGuide() {
    this.tutorialArrow.clear();
    if (this.mode !== 'tutorial' || this.finished) return;
    const target = this.tutorialTarget();
    if (!target) return;
    const lessons = {
      take: ['1 of 4', 'Meet your customer', 'Follow the arrow to the car. Walk with WASD, hold Shift to run, then press Space beside the car.'],
      park: ['2 of 4', 'Park the car', 'Follow the arrow to the numbered slot. Drive with W and S, steer with A and D, and brake with X. Press Space when the slot turns green.'],
      retrieve: ['3 of 4', 'Collect the car', 'Your customer is ready to leave. Follow the arrow back to the marked car and press Space to enter.'],
      return: ['4 of 4', 'Return the car', 'Follow the arrow to RETURN. Face the exit and press Space when the bay turns green.'],
    };
    const lesson = lessons[this.tutorialStage];
    if (!lesson) return;
    const actor = this.driving || this.player;
    const angle = Math.atan2(target.y - actor.y, target.x - actor.x);
    const x = actor.x + Math.cos(angle) * 42;
    const y = actor.y + Math.sin(angle) * 42;
    const pulse = 1 + .1 * Math.sin(this.time.now / 230);
    this.tutorialArrow.fillStyle(0x392211, .8).fillCircle(x, y, 15 * pulse);
    this.tutorialArrow.fillStyle(0xffd56a, 1);
    const tipX = x + Math.cos(angle) * 10 * pulse, tipY = y + Math.sin(angle) * 10 * pulse;
    const baseX = x - Math.cos(angle) * 7 * pulse, baseY = y - Math.sin(angle) * 7 * pulse;
    const sideX = -Math.sin(angle) * 7 * pulse, sideY = Math.cos(angle) * 7 * pulse;
    this.tutorialArrow.fillTriangle(tipX, tipY, baseX + sideX, baseY + sideY, baseX - sideX, baseY - sideY);
    if (this.tutorialSeen.has(this.tutorialStage)) return;
    this.tutorialSeen.add(this.tutorialStage);
    const guide = document.getElementById('tutorial-guide');
    guide.style.setProperty('--target-x', `${Math.max(4, Math.min(96, target.x / WIDTH * 100))}%`);
    guide.style.setProperty('--target-y', `${Math.max(6, Math.min(94, target.y / HEIGHT * 100))}%`);
    document.getElementById('tutorial-step').textContent = lesson[0];
    document.getElementById('tutorial-heading').textContent = lesson[1];
    document.getElementById('tutorial-description').textContent = lesson[2];
    guide.hidden = false;
    this.tutorialGuideOpen = true;
    keys.clear();
    touch.clear();
    useRequested = false;
    this.tweens.pauseAll();
    this.playerArt.anims.pause();
    document.getElementById('tutorial-continue').focus();
  }

  update(_time, delta) {
    if (this.paused || this.tutorialGuideOpen) return;
    const dt = Math.min(delta / 1000, .04);
    if (this.blastDelay > 0) {
      this.courtyard.update(dt);
      this.blastDelay -= dt;
      if (this.blastDelay <= 0) {
        this.finished = true;
        this.showOverlay('Game over');
      }
      return;
    }
    this.updateDaylight(dt);
    this.advanceDepartures(dt);
    if (this.finished) return;
    this.arrivalDelay = Math.max(0, this.arrivalDelay - dt);
    if (this.noticeTime > 0) {
      this.noticeTime -= dt;
      if (this.noticeTime <= 0) ui.notice.hidden = true;
    }
    if (this.delivered < this.goal) this.remaining = Math.max(0, this.remaining - dt);
    const seconds = Number.isFinite(this.remaining) ? String(Math.ceil(this.remaining)) : '∞';
    if (ui.time.textContent !== seconds) ui.time.textContent = seconds;
    if (!this.remaining) {
      this.finished = true;
      this.showOverlay(this.mode === 'rush' ? 'Rush complete' : 'Time up');
      return;
    }
    this.tracks.age(dt);
    this.courtyard.update(dt);
    this.parkFlash -= dt;
    if (!this.driving) this.tracks.previous = null;
    this.updateCustomers(dt);
    this.spawnCar();
    if (this.driving) {
      // Honor the green marker the player saw before the next physics step.
      if (useRequested && this.handoffReady(this.driving)) {
        useRequested = false;
        this.interact();
      } else this.drive(dt);
      if (this.finished) return;
    }
    else {
      this.walk(dt);
      this.animateValet(dt);
      this.updatePlayerFacing(dt);
      this.near = this.nearestCar();
    }
    if (useRequested) {
      useRequested = false;
      this.interact();
    }
    if (!this.paused) this.effects.update(this, dt);
    followPerson(this.playerShadow, this.playerArt);
    const braking = pressed('brake') || (this.speed > 0 && pressed('down')) ||
      (this.speed < 0 && pressed('up'));
    for (const car of this.cars) {
      if (car.customer.visible) {
        const guest = car.customer;
        if (car.facing !== undefined) {
          const turn = Phaser.Math.Angle.Wrap(car.facing - guest.rotation);
          guest.setRotation(guest.rotation + turn * (1 - Math.exp(-dt * 18)));
        }
        idleMotion(guest, !car.route, dt);
      }
      followPerson(car.shadow, car.customer);
      updateLights(car, this.speed, braking);
      if (car.health === 1) this.courtyard.smoke(car, dt);
    }
    this.highlights.clear();
    this.marker.setVisible(this.parkFlash > 0);
    this.marker.setScale(1 / 3).setAlpha(1);
    if (this.parkFlash > 0) {
      const pulse = Math.sin(Math.PI * this.parkFlash / .85);
      this.marker.setTexture('ready').setPosition(this.parkedSlot.x, this.parkedSlot.y)
        .setScale((1 + .12 * pulse) / 3).setAlpha(Math.min(1, this.parkFlash * 5));
    }
    const target = this.driving || this.near;
    const ready = this.driving && this.handoffReady(this.driving);
    const returning = ready && this.driving.trip === 'delivery';
    this.returnMarker.setVisible(!returning);
    this.returnLabel.setColor(returning ? '#4bea83' : '#fff0c5');
    if (target) {
      const slot = target.trip === 'delivery' && this.driving ? RETURN : SLOTS[target.slot];
      if (slot === RETURN) {
        this.highlights.lineStyle(3, returning ? 0x4bea83 : 0xffcc55).strokeRoundedRect(slot.x - slot.width / 2, slot.y - slot.length / 2, slot.width, slot.length,5);
      } else if (target.trip === 'parking') {
        this.marker.setVisible(true).setScale(1 / 3).setAlpha(1).setPosition(slot.x,slot.y).setTexture(ready ? 'ready' : 'target');
      }
      if (this.near && !this.driving) {
        this.highlights.lineStyle(2, 0xffcc55, .95)
          .strokeCircle(this.near.x, this.near.y, this.near.length / 2 + 4);
      }
    }
    this.updateStatus();
    this.updateTutorialGuide();
  }
}

document.fonts.load('16px "Luckiest Guy"').catch(() => {}).then(() => new Phaser.Game({
  type: Phaser.AUTO,
  fps: { target: 60, smoothStep: true },
  parent: 'game',
  width: WIDTH * RENDER_SCALE,
  height: HEIGHT * RENDER_SCALE,
  backgroundColor: '#a6815b',
  render: { antialias: true, roundPixels: false },
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [ValetScene],
}));
