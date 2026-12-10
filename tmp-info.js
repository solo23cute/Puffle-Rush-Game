const BASE = 'http://127.0.0.1:9222';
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
  return r.exceptionDetails ? 'ERR ' + (r.exceptionDetails.exception?.description || '').slice(0, 400) : r.result.value;
};
await send('Runtime.enable');
await send('Page.enable');
await send('Page.navigate', { url: 'http://127.0.0.1:3000/' });
for (let i = 0; i < 40; i += 1) { await sleep(1500); if (await evaluate('!!(window.__sprite && window.__sprite.game)') === true) break; }
await sleep(3000);

await evaluate(`(async () => {
  const h = await import('/src/hollow.js');
  const s = window.__sprite;
  s.save.d.unlockedRealms = h.BIOMES.map((b, i) => i);
  s.save.d.startRealm = h.BIOMES.findIndex((b) => b.id === 'candy');
  s.save.d.courseMode = 'biomes';
  s.game.start();
})()`);
await sleep(2200);

console.log('info', await evaluate(`(() => {
  const s = window.__sprite;
  const w = s.world;
  const sAt = w.treeSlides && w.treeSlides[0] ? w.treeSlides[0].s : 105.5;
  const piece = w.pieceAt(sAt);
  const f = w.frameAt(sAt);
  const p = w.pointAt(sAt, 0, 0);
  const g = w.addTreehouseSlide(sAt + 40);
  return JSON.stringify({
    sAt,
    pieceType: piece && piece.type,
    pieceKeys: piece ? Object.keys(piece).join(',') : null,
    yaw0: piece ? piece.yaw0 : null,
    f: { x: Number(f.x.toFixed(2)), z: Number(f.z.toFixed(2)), yaw: f.yaw, fwd: f.fwd.map((v) => Number(v.toFixed(2))) },
    p: [p.x.toFixed(2), p.z.toFixed(2)],
    fresh: { rot: g.rotation.y, pos: [g.position.x.toFixed(1), g.position.z.toFixed(1)] },
  });
})()`));

ws.close();
process.exit(0);
