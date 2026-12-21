// A full in-game day lasts three minutes. Times are fractions of a day.
const stops = [
  [0, 0x121b43, .48], [0.20, 0x172247, .42],
  [0.27, 0xc76d48, .23], [0.34, 0xf8c98c, .06],
  [0.50, 0xffffff, 0], [0.70, 0xffb46d, .12],
  [0.77, 0x9e5366, .27], [0.84, 0x152143, .44],
  [1, 0x121b43, .48],
];
export function daylight(time) {
  const t = ((time % 1) + 1) % 1;
  const index = stops.findIndex((stop, i) => i > 0 && t < stop[0]);
  const [start, color1, alpha1] = stops[index - 1];
  const [end, color2, alpha2] = stops[index];
  let f = (t - start) / (end - start);
  f = f * f * (3 - 2 * f);
  const channel = shift => Math.round(((color1 >> shift) & 255) * (1 - f) + ((color2 >> shift) & 255) * f);
  return { color: (channel(16) << 16) | (channel(8) << 8) | channel(0), alpha: alpha1 + (alpha2 - alpha1) * f };
}
