// Geometry is normalized to a 100 by 200 body, facing up.
const baseFleet = [
  ['wagon', 39, 80, 41, 'M16 49 Q50 37 84 49 L79 79 Q50 72 21 79Z M26 86H74V145H26Z M22 158Q50 163 78 158L82 178Q50 185 18 178Z'],
  ['sport', 42, 73, 35, 'M22 52 Q50 25 78 52 L69 88 Q50 80 31 88Z M22 56L28 89V111L22 126Z M78 56L72 89V111L78 126Z'],
  ['bus', 41, 100, 37, 'M16 15 Q18 7 50 8 Q82 7 84 15L82 33Q50 25 18 33Z M14 25H17V180H14Z M83 25H86V180H83Z'],
  ['navy-car', 36, 73, 42, 'M16 54 Q50 35 84 54 L77 75Q50 70 23 75Z M24 138Q50 142 76 138L79 163Q50 171 21 163Z'],
  ['red-car', 36, 72, 44, 'M15 57Q50 34 85 57L77 91Q50 85 23 91Z M25 133Q50 130 75 133L78 159Q50 174 22 159Z'],
  ['teal-car', 36, 72, 42, 'M16 53Q50 31 84 53L76 81Q50 74 24 81Z M25 133Q50 138 75 133L80 159Q50 171 20 159Z'],
];

const paintVariants = [
  ['teal-car', 'violet-compact', 'hue-rotate(90deg)'],
  ['red-car', 'lime-sedan', 'hue-rotate(102deg)'],
  ['sport', 'blue-sport', 'hue-rotate(170deg)'],
  ['bus', 'green-shuttle', 'hue-rotate(-95deg)'],
];

export const fleet = [
  ...baseFleet,
  ...paintVariants.map(([base, key, filter]) => {
    const [, width, length, axle, glass] = baseFleet.find(entry => entry[0] === base);
    return [key, width, length, axle, glass, base, filter];
  }),
];

export function prepareFleet(scene) {
  lampTexture(scene, 'head-glow', '#fff1b0');
  lampTexture(scene, 'tail-glow', '#ff2510');
  for (const [key,,,,glass,base = key,filter = 'none'] of fleet) {
    const texture = scene.textures.createCanvas(key+'-body',300,600);
    const c = texture.getContext();
    c.scale(3,3);
    c.save();
    if (base === 'sport') {
      c.clip(new Path2D('M17 43Q17 0 50 1Q83 0 83 43L83 68L90 74L90 80L83 77L86 153Q86 199 67 199H33Q14 199 14 153L17 77L10 80L10 74L17 68Z'));
    }
    c.filter = filter;
    c.drawImage(scene.textures.get(base).getSourceImage(),0,0,100,200);
    c.restore();
    const tint=c.createLinearGradient(0,0,100,24);
    tint.addColorStop(0,'#030506');
    tint.addColorStop(.36,'#151c21');
    tint.addColorStop(.55,'#080b0e');
    tint.addColorStop(1,'#020304');
    c.fillStyle=tint;
    c.fill(new Path2D(glass));
    texture.refresh();
    const shade=scene.textures.createCanvas(key+'-shadow',360,660);
    const ctx=shade.getContext();
    ctx.filter='blur(12px)';
    ctx.drawImage(texture.canvas,30,30);
    ctx.globalCompositeOperation='source-in';
    ctx.fillStyle='#201713';
    ctx.fillRect(0,0,360,660);
    shade.refresh();
  }
}

export function vehicleArt(scene, [key,w,h,axle,,base = key], angle) {
  const shadow = scene.add.image(0,0,key+'-shadow').setDisplaySize(w*1.2,h*1.1).setAlpha(.52);
  const parts=[shadow];
  for(const side of [-1,1]) {
    for(const end of [-1,1]) {
      const tire=scene.add.graphics();
      const inset = base === 'sport' ? 5.8 : 3;
      tire.setPosition(side * (w * axle / 100 - inset), end * h * .298);
      tire.fillStyle(0x101011).fillRoundedRect(-2.2,-7,4.4,14,1.4);
      tire.fillStyle(0x393839).fillRoundedRect(-1.6,-6,3.2,12,1);
      tire.lineStyle(.5,0x111113);
      for(let y=-5;y<=5;y+=2) tire.lineBetween(-1.6,y,1.6,y+.7);
      parts.push(tire);
    }
  }
  parts.push(scene.add.image(0,0,key+'-body').setDisplaySize(w,h));
  const art = scene.add.container(0,0,parts).setRotation(angle).setDepth(4);
  addLights(scene, art, base, w, h);
  return art;
}

export function updateWheels(car, steer) {
  const [shadow,left,,right]=car.art.list;
  const a=car.angle;
  shadow.setPosition(4*Math.cos(a)+6*Math.sin(a),6*Math.cos(a)-4*Math.sin(a));
  left.rotation=right.rotation=steer*.38;
}

// Lamp positions are fractions of each vehicle's full sprite dimensions.
const lights = {
  wagon: [.29,.445,.31,.445], sport: [.235,.405,.25,.455],
  bus: [.29,.48,.27,.46], 'red-car': [.30,.41,.31,.43],
  'navy-car': [.28,.44,.30,.42], 'teal-car': [.28,.42,.31,.39],
};

function lampTexture(scene, key, color) {
  const tex = scene.textures.createCanvas(key,96,96);
  const ctx = tex.getContext();
  const glow = ctx.createRadialGradient(48,48,0,48,48,48);
  glow.addColorStop(0,color);
  glow.addColorStop(.24,color+'aa');
  glow.addColorStop(1,color+'00');
  ctx.fillStyle = glow;
  ctx.fillRect(0,0,96,96);
  tex.refresh();
}

function addLights(scene, art, key, w, h) {
  const [fx,fy,rx,ry] = lights[key];
  const beams = scene.add.container();
  const head = scene.add.container();
  const tail = scene.add.container();
  const reverse = scene.add.container();
  for (const side of [-1,1]) {
    const x = side*w*fx, y = -h*fy;
    beams.add(scene.add.image(x+side*3,-h/2-13,'head-glow')
      .setDisplaySize(28,54).setRotation(side*.14).setAlpha(.31).setBlendMode('ADD'));
    head.add([
      scene.add.image(x,y,'head-glow').setDisplaySize(17,15).setBlendMode('ADD'),
      scene.add.ellipse(x,y,6,2.6,0xfffce1).setRotation(side*.42),
    ]);
    tail.add([
      scene.add.image(side*w*rx,h*ry,'tail-glow').setDisplaySize(18,16),
      scene.add.ellipse(side*w*rx,h*ry,6,2.8,0xff3926).setRotation(-side*.25),
    ]);
    reverse.add(scene.add.ellipse(side*w*rx*.54,h*ry+1,3.5,2.5,0xfffef1));
  }
  art.addAt(beams,5);
  art.add([head,tail,reverse]);
  art.lamps = {beams,head,tail,reverse};
}

export function updateLights(car, speed, brake) {
  const {beams,head,tail,reverse} = car.art.lamps;
  const driving = car.state === 'driving';
  const active = driving || car.state === 'departing' || car.state === 'arriving' || car.state === 'waiting';
  const stopped = !driving || Math.abs(speed) < 1;
  const headlights = active && car.headlights !== false;
  beams.setVisible(headlights);
  head.setVisible(headlights);
  tail.setVisible(active).setAlpha((driving && (brake || stopped)) ||
    car.state === 'waiting' || car.opening > 0 && !driving ? 1 : .48);
  reverse.setVisible(driving && speed < -1);
}
