const BASE = 'http://127.0.0.1:9222';
const TMP = 'C:/Users/LADYBE~1/AppData/Local/Temp/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const t = await (await fetch(BASE + '/json/new?http://127.0.0.1:3000/', { method: 'PUT' })).json();
const ws = new WebSocket(t.webSocketDebuggerUrl);
let seq = 0;
const waiting = new Map();
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && waiting.has(m.id)) { const w = waiting.get(m.id); waiting.delete(m.id); w.resolve(m.error ? { __error: m.error } : m.result); }
});
await new Promise((res, rej) => { ws.addEventListener('open', res); ws.addEventListener('error', rej); });
const send = (method, params = {}) => new Promise((resolve) => { const id = ++seq; waiting.set(id, { resolve }); ws.send(JSON.stringify({ id, method, params })); });
const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.__error) return 'CDPERR';
  return r.exceptionDetails ? 'ERR ' + (r.exceptionDetails.exception?.description || '').slice(0, 300) : r.result.value;
};
const shot = async (name) => { const sh = await send('Page.captureScreenshot', { format: 'jpeg', quality: 92 }); if (sh && sh.data) await Bun.write(TMP + name, Buffer.from(sh.data, 'base64')); };
await send('Runtime.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 720, height: 1280, deviceScaleFactor: 1, mobile: true });
await send('Page.navigate', { url: 'http://127.0.0.1:3000/' });
for (let i = 0; i < 40; i += 1) { await sleep(1500); if (await evaluate('!!(window.__sprite && window.__sprite.game)') === true) break; }
await sleep(3000);

console.log('start', await evaluate(`(async () => {
  const h = await import('/src/hollow.js');
  const s = window.__sprite;
  s.save.d.unlockedRealms = h.BIOMES.map((b, i) => i);
  s.save.d.startRealm = h.BIOMES.findIndex((b) => b.id === 'candy');
  s.save.d.courseMode = 'biomes';
  s.game.start();
  return s.game.state;
})()`));
await sleep(2200);

console.log('aim', await evaluate(`(async () => {
  const s = window.__sprite;
  for (let i = 0; i < 40 && !(s.world.treeSlides && s.world.treeSlides.length); i += 1) s.world.grow();
  const slide = s.world.treeSlides[0];
  s.game.update = () => {};
  const p = s.game.player;
  p.s = slide.s;
  s.world.update(slide.s);
  const g = slide.group;
  const V = s.camera.position.constructor;
  g.updateMatrixWorld(true);
  const shells = [];
  g.traverse((o) => { if (o.isMesh && o.geometry && o.geometry.index && o.geometry.index.count === 84 && o.material && o.material.map) shells.push(o); });
  const m = shells[0];
  const eyeLocal = new V();
  const lookLocal = new V();
  const eye = new V();
  const look = new V();
  window.__aim = (x, y, z, tx, ty, tz) => {
    eyeLocal.set(x, y, z); lookLocal.set(tx, ty, tz);
    eye.copy(eyeLocal);
    look.copy(lookLocal);
    g.localToWorld(eye);
    g.localToWorld(look);
    s.camera.position.copy(eye);
    s.camera.lookAt(look);
    s.game.updateCamera = () => { s.camera.position.copy(eye); s.camera.lookAt(look); };
  };
  const wp = m.getWorldPosition(new V());
  return JSON.stringify({ s: Math.round(slide.s), shellWorld: [wp.x.toFixed(1), wp.y.toFixed(1), wp.z.toFixed(1)] });
})()`));

await evaluate('window.__aim(0, 3.6, -6.0, 0, 2.3, 4.0)');
await sleep(1200);
await shot('t-front.jpg');
await evaluate('window.__aim(1.9, 2.25, 1.2, 1.9, 2.25, 7.2)');
await sleep(1200);
await shot('t-inside.jpg');
await evaluate('window.__aim(6.0, 4.4, 3.0, 0, 2.3, 4.0)');
await sleep(1200);
await shot('t-side.jpg');

console.log('cave', await evaluate(`(async () => {
  const s = window.__sprite;
  const V = s.camera.position.constructor;
  const at = s.world.total;
  s.world.addStraight(46, false, 'cave');
  const mid = at + 20;
  s.world.update(mid);
  const g = s.world.root;
  const a = s.world.pointAt(mid, 0, 0);
  const b = s.world.pointAt(mid + 9, 0, 0);
  const eye = new V(a.x, s.world.groundHeight(mid, 0) + 1.4, a.z);
  const look = new V(b.x, 1.3, b.z);
  s.camera.position.copy(eye);
  s.camera.lookAt(look);
  s.game.updateCamera = () => { s.camera.position.copy(eye); s.camera.lookAt(look); };
  return JSON.stringify({ mid: Math.round(mid), eye: [eye.x.toFixed(1), eye.z.toFixed(1)] });
})()`));
await sleep(1200);
await shot('cave-close.jpg');

ws.close();
process.exit(0);
