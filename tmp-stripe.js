const BASE = 'http://127.0.0.1:9222';
const TMP = 'C:/Users/LADYBE~1/AppData/Local/Temp/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const t = await (await fetch(BASE + '/json/new?http://127.0.0.1:3000/', { method: 'PUT' })).json();
const ws = new WebSocket(t.webSocketDebuggerUrl);
let seq = 0;
const waiting = new Map();
const logs = [];
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && waiting.has(m.id)) { const w = waiting.get(m.id); waiting.delete(m.id); w.resolve(m.error ? { __error: m.error } : m.result); return; }
  if (m.method === 'Runtime.exceptionThrown') logs.push((m.params.exceptionDetails.exception?.description || '').slice(0, 300));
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
for (let i = 0; i < 40; i += 1) { await sleep(1500); if (await evaluate('!!(window.__sprite && window.__sprite.game && window.__sprite.save)') === true) break; }
await sleep(3500);
console.log('ready', await evaluate('!!window.__sprite'));

console.log('start', await evaluate(`(async () => {
  const h = await import('/src/hollow.js');
  const s = window.__sprite;
  s.save.d.unlockedRealms = h.BIOMES.map((b, i) => i);
  s.save.d.startRealm = h.BIOMES.findIndex((b) => b.id === 'candy');
  s.save.d.courseMode = 'biomes';
  s.save.d.timeOfDay = 'day';
  s.game.start();
  return s.game.state;
})()`));
for (let i = 0; i < 10; i += 1) {
  if (await evaluate('!!(window.__sprite && window.__sprite.game && window.__sprite.world)') === true) break;
  await sleep(800);
}
await sleep(2400);
console.log('state', await evaluate('window.__sprite.game.state'));

console.log('slide', await evaluate(`(async () => {
  const s = window.__sprite;
  for (let i = 0; i < 40 && !(s.world.treeSlides && s.world.treeSlides.length); i += 1) s.world.grow();
  const slide = s.world.treeSlides && s.world.treeSlides[0];
  if (!slide) return 'noslide';
  s.game.update = () => {};
  const p = s.game.player;
  p.s = slide.s;
  s.world.update(slide.s);
  const g = slide.group;
  const V = s.camera.position.constructor;
  const shells = [];
  g.traverse((o) => { if (o.isMesh && o.geometry && o.geometry.index && o.geometry.index.count === 84 && o.material && o.material.map) shells.push(o); });
  window.__g = g;
  window.__shotA = (x, y, z, tx, ty, tz) => {
    const eye = g.localToWorld(new V(x, y, z));
    const look = g.localToWorld(new V(tx, ty, tz));
    s.camera.position.copy(eye);
    s.camera.lookAt(look);
  };
  window.__shotA(4.6, 4.6, -2.8, 0, 2.4, 4.0);
  await new Promise((r) => setTimeout(r, 400));
  return JSON.stringify({ s: Math.round(slide.s), shells: shells.length, hasMap: shells[0] ? !!shells[0].material.map : false, mapRepeat: shells[0] ? shells[0].material.map.repeat.toArray() : null });
})()`));
await sleep(700);
await shot('tube-stripe.jpg');

console.log('inside', await evaluate(`(async () => {
  window.__shotA(0, 2.25, 0.2, 0, 2.25, 7.4);
  await new Promise((r) => setTimeout(r, 400));
  return 'ok';
})()`));
await sleep(700);
await shot('tube-inside.jpg');

console.log('cave', await evaluate(`(async () => {
  const s = window.__sprite;
  const V = s.camera.position.constructor;
  const p = s.game.player;
  const at = s.world.total;
  s.world.addStraight(46, false, 'cave');
  const mid = at + 22;
  p.s = mid;
  s.world.update(mid);
  const a = s.world.pointAt(mid, 0, 0);
  const b = s.world.pointAt(mid + 8, 0, 0);
  s.camera.position.set(a.x, s.world.groundHeight(mid, 0) + 1.6, a.z);
  s.camera.lookAt(new V(b.x, 1.5, b.z));
  await new Promise((r) => setTimeout(r, 400));
  return JSON.stringify({ mid: Math.round(mid) });
})()`));
await sleep(700);
await shot('cave-close.jpg');

console.log('mouth', await evaluate(`(async () => {
  const s = window.__sprite;
  const V = s.camera.position.constructor;
  const mid = s.world.total - 24;
  const a = s.world.pointAt(mid - 6, 0, 0);
  const b = s.world.pointAt(mid + 4, 0, 0);
  s.camera.position.set(a.x, s.world.groundHeight(mid - 6, 0) + 2.2, a.z);
  s.camera.lookAt(new V(b.x, 1.9, b.z));
  await new Promise((r) => setTimeout(r, 400));
  return 'ok';
})()`));
await sleep(700);
await shot('cave-mouth.jpg');

console.log(logs.length ? 'console:\n' + logs.join('\n') : 'console clean');
ws.close();
process.exit(0);
