import './menu.css';

const el = id => document.getElementById(id);
export function trackLoading(scene) {
  scene.load.image('title', '/assets/title.svg');
  scene.load.on('progress', fraction => {
    const progress = Math.floor(fraction * 100);
    el('meter').value = progress;
    el('percent').textContent = 'Loading ' + progress + '%';
  });
  scene.load.on('loaderror', () => {
    el('retry').hidden = false;
    el('retry').onclick = () => location.reload();
    scene.load.off('progress');
    el('percent').textContent = 'Could not load the game';
  });
}

function illustrate(scene) {
  const image = key => scene.textures.get(key).getSourceImage();
  document.querySelectorAll('.lessons canvas').forEach((canvas,i) => {
    const c = canvas.getContext('2d');
    c.scale(2,2);
    const x = i === 1 ? 63 : i === 2 ? 263 : 937;
    const y = i === 1 ? 149 : i === 2 ? 500 : 143;
    c.drawImage(image('map'), -x, -y, 1280,720);
    const cx = i === 1 ? 130 : i === 2 ? 120 : 93;
    const cy = [40,60,65][i];
    if (i) {
      c.strokeStyle = '#ffd052';
      c.lineWidth = 3;
      if (i === 2) c.strokeRect(cx-56,cy-63,112,126);
      else c.strokeRect(cx-55,cy-22,110,44);
    }
    c.save();
    c.translate(cx,cy);
    c.rotate(i === 2 ? Math.PI : -Math.PI/2);
    c.shadowBlur = 8;
    c.shadowOffsetY = 5;
    c.shadowColor = '#241306aa';
    c.drawImage(image('sport-body'),-21,-37,42,74);
    c.restore();
    c.font = '18px "Luckiest Guy"';
    if (!i) {
      c.drawImage(image('valet'),720,0,180,218,62,67,34,41);
      c.drawImage(image('customer-1'),720,0,180,218,143,51,31,38);
      c.fillStyle = '#fff4d5';
      c.beginPath();
      c.roundRect(138,21,42,26,8);
      c.fill();
      c.fillStyle = '#412610';
      c.fillText('2!',151,41);
    } else if (i === 2) {
      c.fillStyle = '#412610';
      c.fillRect(167,74,73,29);
      c.fillStyle = '#ffdb83';
      c.fillText('RETURN',171,96);
      c.fillText('↓',226,95);
    }
  });
}

export function setupMenu(scene) {
  const front = el('front');
  let started = false;
  function show(page) {
    for (const id of ['loading','home','manual','controls']) el(id).hidden = id !== page;
  }
  function open() {
    if (!el('retry').hidden) return;
    scene.showOverlay('Paused');
    el('overlay').hidden = true;
    front.hidden = false;
    el('play').textContent = scene.finished ? (scene.levelComplete ? 'Next level' : 'Retry') : started ? 'Resume' : 'Play';
    el('play').dataset.action = scene.finished ? (scene.levelComplete ? 'next' : 'retry') : 'play';
    show('home');
  }
  function beginShift() {
    started = true;
    front.hidden = true;
    if (scene.finished && !scene.levelComplete) el('restart').click();
    else el('resume').click();
  };
  el('begin-shift').onclick = beginShift;
  el('play').onclick = () => {
    if (started) beginShift();
    else {
      show('controls');
      el('begin-shift').focus();
    }
  };
  window.addEventListener('keydown', event => {
    if (event.code !== 'Space' || event.ctrlKey || event.altKey || event.metaKey) return;
    let action;
    if (!front.hidden) {
      action = ['begin-shift', 'play', 'back', 'retry'].map(el)
        .find(button => !button.hidden && !button.closest('[hidden]'));
    } else if (!el('overlay').hidden) {
      action = el('resume').hidden ? el('restart') : el('resume');
    } else return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!event.repeat) action?.click();
  }, true);
  el('guide').onclick = () => show('manual');
  el('back').onclick = () => show('home');
  el('home-button').onclick = open;
  illustrate(scene);
  return { open, handleEscape() {
    if (front.hidden) return false;
    if (!el('manual').hidden || !el('controls').hidden) show('home');
    else if (started && !scene.finished) el('play').click();
    return true;
  }};
}
