export function aligned(car, slot) {
  // Allow a small overhang on the painted marker before auto-centering.
  const margin = 7;
  return Math.abs(car.x - slot.x) + car.length / 2 <= 72 + margin &&
    Math.abs(car.y - slot.y) + car.width / 2 <= 32 + margin &&
    Math.abs(Math.cos(car.angle)) <= Math.sin(Math.PI / 9);
}

export function parkingMarker(scene) {
  for (const [name, color] of [['target','#ffcc38'], ['ready','#4bea83']]) {
    const texture = scene.textures.createCanvas(name, 432, 192);
    const c = texture.getContext();
    c.scale(3,3);
    c.beginPath();
    c.roundRect(3,3,138,58,7);
    c.fillStyle = color;
    c.globalAlpha = .10;
    c.fill();
    c.strokeStyle = '#372818';
    c.globalAlpha = .22;
    c.lineWidth = 5;
    c.stroke();
    c.strokeStyle = color;
    c.lineWidth = 3.5;
    c.globalAlpha = .48;
    c.stroke();
    c.clip();
    c.globalAlpha = .22;
    c.lineWidth = 6;
    c.beginPath();
    for (let x = -48; x < 144; x += 15) {
      c.moveTo(x,64);
      c.lineTo(x+48,0);
    }
    c.stroke();
    c.globalAlpha = 1;
    c.beginPath();
    c.arc(72,32,22,0,Math.PI*2);
    c.fillStyle = '#392a20';
    c.fill();
    c.lineWidth = 2;
    c.stroke();
    c.font = 'bold 36px Arial';
    c.textAlign = 'center';
    c.fillStyle = color;
    c.fillText('P',72,45);
    texture.refresh();
  }
  return scene.add.image(0,0,'target').setScale(1/3).setDepth(.9).setVisible(false);
}

// Store short sections so fading and cleanup remain independent of frame rate.
export class TireTracks {
  constructor(scene) {
    this.scene = scene;
    this.sections = [];
  }

  clear() {
    for (const section of this.sections) section.art.destroy();
    this.sections = [];
    this.previous = null;
  }

  age(dt) {
    for (const section of this.sections) {
      section.age += dt;
      section.art.alpha = Math.min(1, Math.max(0,(24-section.age)/8));
    }
    while (this.sections[0]?.age >= 24) this.sections.shift().art.destroy();
  }

  record(car, speed, braking, steer) {
    const last = this.previous;
    if (last?.car === car && Math.hypot(last.x-car.x,last.y-car.y) < 2) return;
    const cos = Math.cos(car.angle), sin = Math.sin(car.angle);
    const points = car.art.list.slice(1,5).map(({x,y}) => ({
      x: car.x + x*cos - y*sin,
      y: car.y + x*sin + y*cos,
    }));
    this.previous = {car, points, x: car.x, y: car.y};
    if (last?.car !== car || Math.hypot(last.x-car.x,last.y-car.y) > 14) return;
    let section = this.sections.at(-1);
    if (!section || section.age > 1) {
      section = {art: this.scene.add.graphics().setDepth(.65), age: 0};
      this.sections.push(section);
    }
    const slip = Math.min(1, speed/180);
    const opacity = .055 + slip * (braking ? .44 : Math.abs(steer)*.17 + .025);
    const width = car.width * .105;
    points.forEach((p,i) => {
      const q = last.points[i];
      const dx = p.x-q.x, dy = p.y-q.y;
      const scale = width*.32 / (Math.hypot(dx,dy) || 1);
      section.art.lineStyle(width,0x382b21,opacity*.55).lineBetween(q.x,q.y,p.x,p.y);
      for (const sign of [-1,1]) {
        const x = -dy*scale*sign, y = dx*scale*sign;
        section.art.lineStyle(width*.25,0x251e18,opacity).lineBetween(q.x+x,q.y+y,p.x+x,p.y+y);
      }
    });
  }
}
