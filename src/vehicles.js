// Geometry is normalized to a 100 by 200 body, facing up.
export const fleet = [
  ['wagon', 39, 80, 41, 'M16 49 Q50 37 84 49 L79 79 Q50 72 21 79Z M26 86H74V145H26Z M22 158Q50 163 78 158L82 178Q50 185 18 178Z'],
  ['sport', 42, 73, 35, 'M22 52 Q50 25 78 52 L69 88 Q50 80 31 88Z M22 56L28 89V111L22 126Z M78 56L72 89V111L78 126Z'],
  ['bus', 41, 100, 37, 'M16 15 Q18 7 50 8 Q82 7 84 15L82 33Q50 25 18 33Z M14 25H17V180H14Z M83 25H86V180H83Z'],
  ['navy-car', 36, 73, 42, 'M16 54 Q50 35 84 54 L77 75Q50 70 23 75Z M24 138Q50 142 76 138L79 163Q50 171 21 163Z'],
  ['red-car', 36, 72, 44, 'M15 57Q50 34 85 57L77 91Q50 85 23 91Z M25 133Q50 130 75 133L78 159Q50 174 22 159Z'],
  ['teal-car', 36, 72, 42, 'M16 53Q50 31 84 53L76 81Q50 74 24 81Z M25 133Q50 138 75 133L80 159Q50 171 20 159Z'],
];

export function prepareFleet(scene) {
  for (const [key,,,axle,glass] of fleet) {
    const texture = scene.textures.createCanvas(key+'-body',300,600);
    const c = texture.getContext();
    c.scale(3,3);
    c.save();
    if (key === 'sport') {
      c.clip(new Path2D('M17 43Q17 0 50 1Q83 0 83 43L83 68L90 74L90 80L83 77L86 153Q86 199 67 199H33Q14 199 14 153L17 77L10 80L10 74L17 68Z'));
    }
    c.drawImage(scene.textures.get(key).getSourceImage(),0,0,100,200);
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

export function vehicleArt(scene, [key,w,h,axle], angle) {
  const shadow = scene.add.image(0,0,key+'-shadow').setDisplaySize(w*1.2,h*1.1).setAlpha(.52);
  const parts=[shadow];
  for(const side of [-1,1]) {
    for(const end of [-1,1]) {
      const tire=scene.add.graphics();
      const inset = key === 'sport' ? 5.8 : 3;
      tire.setPosition(side * (w * axle / 100 - inset), end * h * .298);
      tire.fillStyle(0x101011).fillRoundedRect(-2.2,-7,4.4,14,1.4);
      tire.fillStyle(0x393839).fillRoundedRect(-1.6,-6,3.2,12,1);
      tire.lineStyle(.5,0x111113);
      for(let y=-5;y<=5;y+=2) tire.lineBetween(-1.6,y,1.6,y+.7);
      parts.push(tire);
    }
  }
  parts.push(scene.add.image(0,0,key+'-body').setDisplaySize(w,h));
  return scene.add.container(0,0,parts).setRotation(angle).setDepth(4);
}

export function updateWheels(car, steer) {
  const [shadow,left,,right]=car.art.list;
  const a=car.angle;
  shadow.setPosition(4*Math.cos(a)+6*Math.sin(a),6*Math.cos(a)-4*Math.sin(a));
  left.rotation=right.rotation=steer*.38;
}
