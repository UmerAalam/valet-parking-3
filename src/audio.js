// World units are approximately 16 pixels per metre.
export function spatial(dx, dy, vx, vy) {
  const distance = Math.hypot(dx, dy);
  const radial = (dx * vx + dy * vy) / Math.max(distance, 1);
  return {
    pitch: 5488 / (5488 + Math.max(-650, Math.min(650, radial))),
    volume: 1 / (1 + (distance / 155) ** 2),
    pan: Math.tanh(dx / 240) * .78,
  };
}

export class GameAudio {
  constructor() {
    this.voices = new Map();
    this.enabled = true;
    const unlock = () => {
      if (!this.enabled || !window.AudioContext) return;
      if (!this.ctx) {
        this.ctx = new AudioContext();
        this.master = this.ctx.createGain();
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    };
    window.addEventListener('pointerdown', unlock, true);
    window.addEventListener('keydown', unlock, true);
    document.addEventListener('click', event => {
      if (!event.isTrusted || !event.target.closest('button') || !this.enabled) return;
      unlock();
      this.tone(980, 430, .055, .055, 'triangle');
    }, true);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.stopAll();
    });
  }

  setEnabled(value) {
    this.enabled = value;
    if (!value) this.stopAll();
    if (this.ctx) this.master.gain.setTargetAtTime(+value, this.ctx.currentTime, .008);
  }

  tone(from, to, duration, level, type = 'sine', delay = 0, output = this.master) {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from,t);
    osc.frequency.exponentialRampToValueAtTime(to,t+duration);
    gain.gain.setValueAtTime(0,t);
    gain.gain.linearRampToValueAtTime(level,t+.006);
    gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
    osc.connect(gain).connect(output);
    osc.start(t);
    osc.stop(t+duration+.01);
  }

  start(car) {
    if (!this.ctx || !this.enabled) return;
    const voice = this.engine(car);
    for (let i=0; i<4; i++) this.tone(105,42,.095,.8,'sawtooth',i*.075,voice.filter);
    this.tone(52,155,.56,.85,'sawtooth',.25,voice.filter);
    voice.ignition = this.ctx.currentTime;
  }

  engine(car) {
    if (this.voices.has(car)) return this.voices.get(car);
    const ctx = this.ctx;
    const filter = ctx.createBiquadFilter();
    filter.frequency.value = 350;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const pan = ctx.createStereoPanner();
    filter.connect(gain).connect(pan).connect(this.master);
    const oscillators = ['sawtooth','triangle','sine'].map(type => {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.connect(filter);
      osc.start();
      return osc;
    });
    const voice = {filter,gain,pan,oscillators,ignition:-10,beep:0};
    this.voices.set(car,voice);
    return voice;
  }

  stop(car) {
    const voice = this.voices.get(car);
    if (!voice) return;
    const t = this.ctx.currentTime;
    voice.gain.gain.setTargetAtTime(0,t,.015);
    for (const osc of voice.oscillators) osc.stop(t+.09);
    this.voices.delete(car);
  }

  stopAll() {
    for (const car of this.voices.keys()) this.stop(car);
  }

  update(scene,dt) {
    if (!this.ctx || !this.enabled || document.hidden || !dt) return;
    const listener = scene.driving || scene.player;
    const t = this.ctx.currentTime;
    for (const car of this.voices.keys()) {
      if (!scene.cars.includes(car) || !['arriving','waiting','driving','departing'].includes(car.state)) this.stop(car);
    }
    for (const car of scene.cars) {
      if (!['arriving','waiting','driving','departing'].includes(car.state)) continue;
      const v = this.engine(car);
      const dx = car.x-listener.x, dy = car.y-listener.y;
      const same = v.listener === listener;
      const space = spatial(dx,dy,same ? (dx-v.dx)/dt : 0,same ? (dy-v.dy)/dt : 0);
      const speed = scene.driving === car ? Math.abs(scene.speed) :
        car.state === 'departing' ? car.exitSpeed : v.x === undefined ? 0 : Math.abs(car.x-v.x)/dt;
      Object.assign(v,{dx,dy,listener,x:car.x});
      const load = Math.min(1,speed/250);
      const base = car.model === 'bus' ? 36 : car.model === 'sport' ? 63 : 47;
      const elapsed = t-v.ignition;
      const rpm = elapsed < .25 ? .48 : 1+Math.max(0,1.1-elapsed)*1.4;
      const hz = base * (rpm + load*2.45 + .018*Math.sin(t*13)) * space.pitch;
      const ratios = [1,2.014,.5];
      v.oscillators.forEach((osc,i)=>osc.frequency.setTargetAtTime(hz*ratios[i],t,.06));
      v.pan.pan.setTargetAtTime(space.pan,t,.035);
      v.filter.frequency.setTargetAtTime(260+load*550,t,.075);
      v.gain.gain.setTargetAtTime(space.volume*(.046+.045*load),t,.04);
      if (car === scene.driving && scene.speed < -3) {
        if (t >= v.beep) {
          this.tone(820,820,.22,.065,'sine',0,v.pan);
          v.beep = t+.63;
        }
      } else v.beep = 0;
    }
  }
}
