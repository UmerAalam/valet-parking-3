const leafOrigins = [[115,105], [660,100], [1020,425], [552,655], [1155,669]];
const dustColors = [0xc2a17b, 0xd2b78e, 0xebd3a7];
const random = (min, max) => min + Math.random() * (max - min);

export function courtyardSurface(x, y) {
  const entrance = x >= 952 && x <= 1180 && y >= 160 && y < 255;
  const terrace = x >= 945 && y >= 255 && y <= 405;
  const exitPatio = x <= 305 && y >= 486;
  if (entrance || terrace || exitPatio) return 'tile';
  if (x > 1180 && y >= 160 && y < 255) return 'asphalt';
  return 'gravel';
}

export class CourtyardEffects {
  constructor(scene) {
    this.scene = scene;
    this.ground = scene.add.graphics().setDepth(.8);
    this.air = scene.add.graphics().setDepth(4.75);
    this.clear();
  }

  clear() {
    this.particles = [];
    this.footprints = [];
    this.dustDelay = 0;
    this.leafDelay = .6;
    this.moteDelay = .3;
    this.ground.clear();
    this.air.clear();
  }

  particle(kind, x, y, vx, vy, life, size, color) {
    if (this.particles.length >= 150) return;
    this.particles.push({ kind, x, y, vx, vy, life, size, color, age: 0, phase: random(0,6) });
  }

  drive(car, speed, braking, steer, dt) {
    this.dustDelay = Math.max(0, this.dustDelay - dt);
    const intensity = Math.min(1, Math.abs(speed) / 230);
    if (intensity < .14 || this.dustDelay > 0) return;
    const slip = braking ? 1 : Math.abs(steer) * intensity;
    this.dustDelay = .12 - slip * .055;
    const cos = Math.cos(car.angle), sin = Math.sin(car.angle);
    for (const wheel of car.art.list.slice(1,5)) {
      const trailingWheel = wheel.y * speed >= 0;
      if (!trailingWheel && slip < .65) continue;
      const x = car.x + wheel.x * cos - wheel.y * sin;
      const y = car.y + wheel.x * sin + wheel.y * cos;
      if (courtyardSurface(x,y) !== 'gravel') continue;
      this.particle('dust', x, y, -sin * speed * .1 + random(-10,10),
        cos * speed * .1 + random(-10,10), random(.38,.78),
        3 + intensity * 2 + slip * 2, dustColors[Math.floor(random(0,3))]);
      if (intensity > .48 && Math.random() < .25 + slip * .4) {
        this.particle('grit', x, y, -sin * speed * .18 + random(-16,16),
          cos * speed * .18 + random(-16,16), random(.13,.36), random(.65,1.4), 0x80684d);
      }
    }
  }

  footfall(x, y, heading, side, running) {
    if (x < 0 || x > 1280 || y < 0 || y > 720) return;
    const sin = Math.sin(heading), cos = Math.cos(heading);
    x += cos * side * 4 + sin * 4;
    y += sin * side * 4 - cos * 4;
    if (courtyardSurface(x,y) !== 'gravel') return;
    if (this.footprints.length >= 64) this.footprints.shift();
    this.footprints.push({x,y,sin,cos,age:0});
    const kick = running ? 21 : 9;
    for (let i = 0; i < (running ? 3 : 1); i++) {
      this.particle('dust',x,y,-sin*kick+random(-5,5),cos*kick+random(-5,5),
        random(.19,.39),random(1.3,2.6),0xdac19e);
    }
    if (running && Math.random() < .5)
      this.particle('grit',x,y,-sin*kick,cos*kick,.22,1,0x917657);
  }

  impact(car, dx, dy, strength) {
    const magnitude = Math.hypot(dx,dy) || 1;
    const nx = dx / magnitude, ny = dy / magnitude;
    const cos = Math.cos(car.angle), sin = Math.sin(car.angle);
    const side = Math.sign(nx * cos + ny * sin) * car.width * .41;
    const end = Math.sign(-nx * sin + ny * cos) * car.length * .43;
    const x = car.x + side * cos - end * sin;
    const y = car.y + side * sin + end * cos;
    for (let i = 0; i < 5 + strength * 8; i++) {
      const kind = car.health < 2 && i % 2 ? 'spark' : 'dust';
      this.particle(kind,x,y,random(-75,75)-nx*42,random(-75,75)-ny*42,
        kind === 'spark' ? random(.12,.28) : random(.3,.55), 3,
        kind === 'spark' ? 0xffcd71 : 0xccac86);
    }
    this.scene.cameras.main.shake(65 + strength * 55, .0002 + strength * .00085);
    this.scene.effects.tone(135 + strength * 100, 40, .12, .055 + strength * .09, 'triangle');
  }

  smoke(car, dt) {
    car.smokeDelay = (car.smokeDelay || 0) - dt;
    if (car.smokeDelay > 0) return;
    car.smokeDelay = .11;
    const x = car.x + Math.sin(car.angle) * car.length * .33;
    const y = car.y - Math.cos(car.angle) * car.length * .33;
    this.particle('smoke', x, y, random(4,17), random(-24,-10), random(.65,1.1), 5, 0x27252a);
  }

  blast(car) {
    this.particle('flash', car.x, car.y, 0, 0, .24, 45, 0xff9b34);
    for (let i = 0; i < 30; i++) {
      const kind = i < 18 ? 'spark' : 'smoke';
      const angle = random(0, Math.PI * 2);
      const speed = random(28,155);
      this.particle(kind,car.x,car.y,Math.cos(angle)*speed,Math.sin(angle)*speed,
        random(.42,1.2),kind === 'spark' ? 4 : 11,kind === 'spark' ? 0xff9b34 : 0x26212a);
    }
    this.scene.effects.tone(90, 32, .32, .13, 'triangle');
  }

  payout(x, y, amount, delivered) {
    for (let i = 0; i < (delivered ? 16 : 10); i++) {
      const angle = random(0, Math.PI * 2);
      this.particle('spark',x,y,Math.cos(angle)*random(23,80),Math.sin(angle)*random(23,80),
        random(.3,.6),2,delivered ? 0xffcc60 : 0xa7ffbe);
    }
    const label = this.scene.add.text(x, y - 28, '+$' + amount, {
      fontFamily: 'Luckiest Guy', fontSize: '25px', color: '#fff4bd',
      stroke: '#472c16', strokeThickness: 5,
    }).setOrigin(.5).setDepth(7);
    this.scene.tweens.add({
      targets: label, y: y - 67, alpha: 0, duration: 1050, ease: 'Cubic.Out',
      onComplete: () => label.destroy(),
    });
    this.scene.effects.tone(660, 880, .16, .055, 'sine');
    if (delivered) this.scene.effects.tone(880, 1320, .23, .05, 'sine', .12);
  }

  update(dt) {
    // A sparse layer of drifting dust adds depth without obscuring the cars.
    this.moteDelay -= dt;
    if (this.moteDelay <= 0) {
      this.moteDelay = random(.28, .6);
      const x = random(110, 1180), y = random(90, 690);
      if (courtyardSurface(x, y) === 'gravel')
        this.particle('mote', x, y, random(2, 8), random(-3, 2), random(2.5, 4.5), random(.7, 1.5), 0xf6dba9);
    }
    this.leafDelay -= dt;
    if (this.leafDelay <= 0) {
      this.leafDelay = random(.8,2.3);
      const [x,y] = leafOrigins[Math.floor(random(0,leafOrigins.length))];
      this.particle('leaf',x+random(-20,20),y,random(10,24),random(-5,9),random(3,5),3,0x969746);
    }
    this.ground.clear();
    this.air.clear();
    this.footprints = this.footprints.filter(print => {
      print.age += dt;
      if (print.age >= 3) return false;
      const alpha = (1 - print.age / 3) * .16;
      this.ground.lineStyle(2.2,0x60462d,alpha)
        .lineBetween(print.x - print.sin * 2,print.y + print.cos * 2,
          print.x + print.sin * 2,print.y - print.cos * 2);
      this.ground.fillStyle(0x90745a,alpha)
        .fillCircle(print.x+print.sin*2,print.y-print.cos*2,1.4);
      return true;
    });
    this.particles = this.particles.filter(p => {
      p.age += dt;
      if (p.age >= p.life) return false;
      const fade = 1 - p.age / p.life;
      p.x += (p.vx + (p.kind === 'leaf' ? Math.sin(p.age * 5 + p.phase) * 13 : 0)) * dt;
      p.y += p.vy * dt;
      if (p.kind === 'dust') {
        const radius = p.size * (1.7 - fade);
        this.ground.fillStyle(p.color, fade * .17).fillCircle(p.x,p.y,radius);
        this.ground.fillStyle(p.color, fade * .12).fillCircle(p.x,p.y,radius*.65);
      } else if (p.kind === 'mote') {
        const opacity = Math.min(1, p.age * 2) * fade * .25;
        this.air.fillStyle(p.color, opacity).fillCircle(p.x, p.y, p.size);
      } else if (p.kind === 'grit') {
        const lift = Math.sin(fade * Math.PI) * 4;
        this.ground.fillStyle(0x31281d,fade*.18).fillCircle(p.x,p.y,p.size);
        this.air.fillStyle(p.color,fade*.75).fillCircle(p.x,p.y-lift,p.size);
      } else if (p.kind === 'smoke' || p.kind === 'flash') {
        this.air.fillStyle(p.color, fade * (p.kind === 'flash' ? .8 : .39))
          .fillCircle(p.x,p.y,p.size*(1.7-fade));
      } else if (p.kind === 'leaf') {
        this.air.fillStyle(p.color, Math.min(1,p.age * 2) * fade * .7)
          .fillEllipse(p.x,p.y,2+Math.abs(Math.cos(p.age*6))*5,2.5);
      } else {
        this.air.lineStyle(1.7,p.color,fade).lineBetween(p.x,p.y,p.x-p.vx*.035,p.y-p.vy*.035);
      }
      return true;
    });
  }
}
