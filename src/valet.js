import source from '../scripts/valet-source.webp';

// Trace complete poses in the original sheet. A shared shoulder pivot keeps
// the torso steady while the leading foot changes.
const head = 'M-26 52 Q-25 29 0 30 Q25 29 26 52';
const shortArm = 'L47 58 Q62 62 73 97 L74 128 L69 139 L57 138 L55 128 L59 121 L51 100 L43 119';
const longArm = 'L47 59 Q64 65 74 111 L70 164 L63 184 L52 191 L46 188 L51 169 L52 125 L45 104 L42 125';
const legs = 'L39 147 L33 178 L27 202 L27 220 Q18 241 7 224 L6 204 L1 188 L-2 150 L-9 173 Q-19 186 -26 173 L-27 160 Q-41 152 -42 120';
const poses = [
  [0, head + shortArm + legs + 'L-51 100 L-58 120 L-56 137 L-67 139 L-75 128 L-73 96 Q-61 60 -47 58 Z'],
  [2, head + shortArm + legs + 'L-49 102 L-53 145 L-49 156 L-50 177 L-62 174 L-71 155 L-78 116 Q-66 64 -46 58 Z'],
  [6, head + longArm + 'L37 153 L26 190 L24 219 Q13 239 6 219 L4 193 L-1 152 L-9 185 Q-22 209 -30 188 L-40 148 L-42 120 L-50 104 L-58 130 L-55 150 L-67 151 L-75 138 L-72 95 Q-62 61 -47 58 Z'],
  [1, head + shortArm.replace('128 L69 139 L57 138 L55 128 L59 121','139 L68 152 L56 151 L55 140 L58 130') +
    'L39 155 L29 190 Q20 209 11 194 L0 151 L-5 191 L-7 219 Q-16 242 -27 223 L-27 204 L-39 162 L-42 120 L-49 102 L-53 150 L-47 186 L-55 191 L-66 182 L-76 123 Q-64 61 -46 58 Z'],
];

export function loadValet(scene) {
  scene.load.image('valet-source', source);
}

export function createValet(scene) {
  const sheet = scene.textures.get('valet-source').getSourceImage();
  const texture = scene.textures.createCanvas('valet', 900, 436);
  const ctx = texture.getContext();
  for (let i = 0; i < 8; i++) {
    const [cell, outline] = poses[i % 4];
    ctx.save();
    ctx.translate(90 + i % 4 * 180, Math.floor(i / 4) * 218 - 20);
    if (i >= 4) ctx.scale(-1, 1);
    ctx.clip(new Path2D(outline));
    ctx.drawImage(sheet, -(168 + cell % 4 * 336), -Math.floor(cell / 4) * 252);
    ctx.restore();
    texture.add(i, 0, i % 4 * 180, Math.floor(i / 4) * 218, 180, 218);
  }
  // Keep the relaxed arms and torso from pose zero. Mirror its planted
  // leg below the waistband so both shoes rest at the same height.
  ctx.drawImage(texture.canvas, 0, 0, 180, 125, 720, 0, 180, 125);
  ctx.drawImage(texture.canvas, 0, 125, 90, 93, 720, 125, 90, 93);
  ctx.save();
  ctx.translate(900, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(texture.canvas, 0, 125, 90, 93, 0, 125, 90, 93);
  ctx.restore();
  texture.add('idle', 0, 720, 0, 180, 218);
  texture.refresh();
  buildStrideAtlas(scene, texture.canvas);
  return scene.add.sprite(0, 0, 'stride', 'idle').setDisplaySize(34, 41).setDepth(5);
}

export const GAIT_FRAMES = 48;
export const STRIDE_LEVELS = 8;

// Bake two steps per cycle. Keep the original guest poses on their own atlas.
export function buildStrideAtlas(scene, sheet, key = 'stride', frames = GAIT_FRAMES, levels = STRIDE_LEVELS, strength = 1) {
  const width = 96, height = 116, columns = Math.ceil(Math.sqrt(frames * levels + 1));
  const count = levels * frames;
  const atlas = scene.textures.createCanvas(key, columns * width, Math.ceil((count + 1) / columns) * height);
  const ctx = atlas.getContext();
  ctx.imageSmoothingQuality = 'high';
  const torso = new Path2D('M-48 42 Q-54 68 -42 102 L-41 125 L41 125 L42 102 Q54 68 48 42 L28 28 L0 0 L-28 28 Z');
  const arm = new Path2D('M38 37 L85 37 L85 160 L49 160 L49 80 L38 55 Z');
  for (let i = 0; i <= count; i++) {
    const x = i % columns * width, y = Math.floor(i / columns) * height;
    const phase = i % frames * Math.PI * 2 / frames;
    const level = i === count ? 0 : 1 + Math.floor(i / frames);
    const effort = strength * level / levels;
    const swing = Math.sin(phase) * effort;
    const lift = Math.cos(phase) ** 2 * effort;
    ctx.save();
    ctx.translate(x + width / 2, y);
    ctx.scale(.5, .5);
    ctx.translate(3 * swing, 5 - lift * 5);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      // Foreshorten the thigh as the foot passes underneath the body.
      // Keep the shoe at its natural length throughout the stride.
      const reach = 39 * Math.max(0, side * swing) + 9 * lift;
      ctx.drawImage(sheet, 90, 119, 43, 62, 0, 119, 43, 35 + reach);
      ctx.drawImage(sheet, 90, 181, 43, 37, 0, 153 + reach, 43, 37);
      ctx.restore();
    }
    ctx.translate(0, 70);
    ctx.rotate(.065 * swing);
    ctx.translate(0, -70);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      const extension = -side * swing * 26 + effort * 9;
      ctx.translate(48, 46);
      ctx.rotate(.11 * side * swing);
      ctx.translate(-48, -46);
      ctx.clip(arm);
      ctx.drawImage(sheet, 90, 35, 90, 62, 0, 35, 90, 62 + extension);
      ctx.drawImage(sheet, 142, 97, 38, 26, 52, 96 + extension, 38, 26);
      ctx.restore();
    }
    ctx.clip(torso);
    ctx.drawImage(sheet, 0, 0, 180, 125, -90, 0, 180, 125);
    ctx.restore();
    atlas.add(i === count ? 'idle' : String(i), 0, x, y, width, height);
  }
  atlas.refresh();
}
