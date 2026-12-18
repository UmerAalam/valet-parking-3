// Shirt, hair, trousers and complexion. Retain the source sprite's lighting.
const palettes = [
  [0x277d76, 0x302422, 0x42404a, .82],
  [0x3967ac, 0x78432c, 0x544739, 1],
  [0xa54b69, 0x281f24, 0x303648, .66],
  [0x83579e, 0x513425, 0x414045, .94],
  [0x3b704e, 0x211f20, 0x645344, .73],
  [0xc56742, 0x994e33, 0x374055, 1.04],
  [0x345269, 0xa79d96, 0x504339, .9],
  [0x318fa5, 0x241c18, 0x37363a, .6],
  [0x78394f, 0xb98c5e, 0x364456, 1],
  [0x625292, 0x422720, 0x544940, .78],
  [0xb9b7ae, 0x663728, 0x343d50, .89],
  [0x303944, 0x77777b, 0x58504d, 1.03],
];

export function buildGuests(scene) {
  const source = scene.textures.get('valet').canvas;
  const original = source.getContext('2d').getImageData(0, 0, 900, 436).data;
  return palettes.map(([shirt, hair, pants, skin], id) => {
    const key = 'customer-' + id;
    const atlas = scene.textures.createCanvas(key, 900, 436);
    const ctx = atlas.getContext();
    const frame = ctx.createImageData(900, 436);
    const pixels = frame.data;
    pixels.set(original);
    for (let i = 0; i < pixels.length; i += 4) {
      if (!pixels[i + 3]) continue;
      const x = (i / 4) % 180 - 90;
      const y = Math.floor(i / 3600) % 218;
      const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
      if (r + g + b < 65) continue;
      let color, light;
      if (Math.abs(x) < 28 && y < 72 && r < 155 && r < g * 2) {
        color = hair;
        light = (r + g + b) / 160;
      } else if (r > g * 1.75 && g < b * 1.45 && r > 48) {
        color = shirt;
        light = r / 190;
      } else if (y > 111 && Math.abs(x) < 44 && b >= r) {
        color = pants;
        light = (r + g + b) / 160;
      } else {
        if (r > 120 && g > b && r > g) {
          for (let j = 0; j < 3; j++) pixels[i + j] *= skin;
        }
        continue;
      }
      pixels[i] = (color >> 16) * light;
      pixels[i + 1] = ((color >> 8) & 255) * light;
      pixels[i + 2] = (color & 255) * light;
    }
    ctx.putImageData(frame, 0, 0);
    for (let n = 0; n < 8; n++) atlas.add(n, 0, n % 4 * 180, Math.floor(n / 4) * 218, 180, 218);
    atlas.add('idle', 0, 720, 0, 180, 218);
    atlas.refresh();
    return key;
  });
}

export function createGuest(scene, key) {
  return scene.add.sprite(0, 0, key, 'idle').setDisplaySize(31, 38).setDepth(5).setVisible(false);
}

const steps = [1, 0, 2, 5, 4, 6];
export function stepGuest(car, travel) {
  car.step = (car.step + travel / 8) % steps.length;
  car.customer.setFrame(steps[Math.floor(car.step)]);
}
