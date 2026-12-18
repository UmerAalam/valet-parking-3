// Keep visual motion separate from the world coordinates used for collisions.
const poses = new WeakMap();

export function idleMotion(sprite, idle, dt) {
  let pose = poses.get(sprite);
  if (!pose) {
    pose = {
      width: sprite.displayWidth, height: sprite.displayHeight,
      phase: Math.random() * Math.PI * 2, rate: 1.65 + Math.random() * .45,
      blend: 0,
    };
    poses.set(sprite, pose);
  }
  pose.phase += dt * pose.rate;
  pose.blend += (Number(idle) - pose.blend) * (1 - Math.exp(-dt * (idle ? 6 : 16)));
  const breath = Math.sin(pose.phase) * pose.blend;
  const sway = Math.sin(pose.phase * .64) * pose.blend;
  // Offset the pivot toward the shoes as the shoulders rise.
  const stretch = 1 + .027 * breath;
  sprite.setDisplaySize(pose.width * (1 + .014 * breath), pose.height * stretch);
  sprite.setOrigin(.5 - sway * .025, .5 + .29 * (1 - 1 / stretch));
}
