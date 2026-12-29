// Percorre o aplicativo num Quest 3 simulado (IWER, da Meta): node teste/quest.mjs <iwer.min.js> <pasta das capturas>
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
const [, , iwer, out] = process.argv, root = new URL('..', import.meta.url).pathname;
await mkdir(out, { recursive: true });
const types = { html: 'text/html', js: 'text/javascript' };
const srv = createServer(async (q, r) => {
  const f = q.url.split('?')[0].slice(1) || 'index.html';
  try { const b = await readFile(join(root, f)); r.setHeader('content-type', types[f.split('.').pop()] || 'text/plain'); r.end(b); } catch { r.statusCode = 404; r.end(); }
}).listen(0);
const url = `http://localhost:${srv.address().port}/?teste`;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 1000, height: 1000 } })).newPage();
const errors = []; let fails = 0;
page.setDefaultTimeout(6000);
page.on('pageerror', e => { console.log('  erro:', e.message); errors.push(e.message); });
page.on('console', m => process.env.V && console.log('  >', m.text()));
page.on('console', m => m.type() === 'error' && !/vivo|favicon|404/.test(m.text()) && errors.push(m.text()));
await page.addInitScript({ path: iwer });
await page.addInitScript(() => {
  const d = window.dev = new IWER.XRDevice(IWER.metaQuest3), T = IWER.XRRigidTransform, h = Math.SQRT1_2;
  d.installRuntime({ forceInstall: true });
  const wall = (p, q, a, b) => new IWER.NativePlane(new T(p, q), [[-a, -b], [a, -b], [a, b], [-a, b]].map(([x, z]) => new DOMPointReadOnly(x, 0, z)), 'wall');
  const planes = window.walls = new Set([wall({ x: 0, y: 1.3, z: -2.5 }, { x: h, y: 0, z: 0, w: h }, 2.5, 1.3), wall({ x: 2.5, y: 1.3, z: 0 }, { x: 0, y: 0, z: h, w: h }, 1.3, 2.5)]);
  d.installSEM(class { constructor() { this.environmentCanvas = document.createElement('canvas'); } render() {} deleteAll() {} computeHitTestResults() { return []; } get trackedPlanes() { return planes; } get trackedMeshes() { return new Set(); } });
  d.stereoEnabled = false;
  d.position.set(0, 1.6, 0);
  // aponta a mão ou o controle de 'from' para 'to'
  window.aim = (dev, to, from) => {
    const V = quadros.THREE.Vector3, f = new V(...from), m = new quadros.THREE.Matrix4().lookAt(f, new V(...to), new V(0, 1, 0)), q = new quadros.THREE.Quaternion().setFromRotationMatrix(m);
    dev.position.set(f.x, f.y, f.z); dev.quaternion.set(q.x, q.y, q.z, q.w);
  };
  window.zone = (p, name) => { const z = p.zones.find(z => z.name === name); if (!z) throw new Error('sem botão ' + name + ': ' + p.zones.map(z => z.name)); return p.mesh.localToWorld(new quadros.THREE.Vector3(((z.x + z.w / 2) / p.W - .5) * p.w, (.5 - (z.y + z.h / 2) / p.H) * p.h, 0)).toArray(); };
  window.where = i => { const it = [...quadros.placed.values()][i]; it.g.updateWorldMatrix(true, false); return new quadros.THREE.Vector3().setFromMatrixPosition(it.g.matrixWorld).toArray(); };
});
const js = (f, a) => page.evaluate(f, a), wait = ms => page.waitForTimeout(ms);
const ok = (name, v, extra = '') => { if (!v) fails++; console.log(v ? 'ok  ' : 'FALHA', name, extra); };
const shot = n => page.screenshot({ path: join(out, n + '.png') });
const until = async (f, ms = 8000) => { try { await page.waitForFunction(f, null, { timeout: ms }); return true; } catch { return false; } };
const R = [0.2, 1.3, -0.15], L = [-0.2, 1.3, -0.15];
const hand = async (side, to, from) => { await js(([s, t, f]) => aim(dev.hands[s], t, f), [side, to, from]); await wait(120); };
const pinch = async (side, v) => { await js(([s, v]) => dev.hands[s].setPinchValueImmediate(v), [side, v]); await wait(150); };
const ctrl = async (side, to, from) => { await js(([s, t, f]) => aim(dev.controllers[s], t, f), [side, to, from]); await wait(120); };
const trig = async (side, v) => { await js(([s, v]) => dev.controllers[s].updateButtonValue('trigger', v), [side, v]); await wait(150); };
const near = (a, b, d = 0.05) => Math.hypot(...a.map((x, i) => x - b[i])) < d;
const enter = async () => { await page.click('#enter'); await until(() => quadros.session); await wait(1000); };

await page.goto(url);
await page.addStyleTag({ content: 'canvas{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;z-index:99;background:#8a8f98!important}' });
await js(async () => {
  const files = [];
  for (let i = 0; i < 60; i++) {
    const c = document.createElement('canvas'); c.width = i % 3 ? 900 : 600; c.height = i % 3 ? 600 : 900;
    const g = c.getContext('2d'); g.fillStyle = `hsl(${i * 37},60%,50%)`; g.fillRect(0, 0, 900, 900); g.fillStyle = '#fff'; g.font = '300px sans-serif'; g.fillText(i + 1, 90, 450);
    files.push(new File([await new Promise(r => c.toBlob(r, 'image/jpeg'))], `foto ${i + 1}.jpg`, { type: 'image/jpeg' }));
  }
  await quadros.importFiles(files);
});
await js(() => { dev.primaryInputMode = 'hand'; });
await enter();
ok('ajuda abre na primeira vez', await js(() => quadros.help.mesh.visible));
await shot('1-ajuda-maos');
const poke = async (panel, name) => {   // dedo de verdade: atravessa o botão de frente
  for (const d of [0.08, 0.04, 0.015, -0.015, 0.08]) {
    await js(([p, n, d]) => { const V = quadros.THREE.Vector3, m = quadros[p].mesh, z = window.pk && d < 0.08 ? window.pk : (window.pk = new V(...zone(quadros[p], n))); const n3 = new V(0, 0, 1).transformDirection(m.matrixWorld), t = z.clone().addScaledVector(n3, d); dev.hands.right.setPin({ anchor: 'index-tip', target: [t.x, t.y, t.z] }); }, [panel, name, d]);
    await wait(120);
  }
  await js(() => { window.pk = null; dev.hands.right.setPin(null); }); await wait(500);
};
await poke('help', 'sheet:ctrl'); await wait(200); await shot('2-ajuda-controle');
await poke('help', 'helpClose');
ok('fechar a ajuda com o dedo abre as fotos ao redor', await js(() => !quadros.help.mesh.visible && quadros.picker?.frames.length === 45));
await wait(1500); await shot('3-fotos-ao-redor');
await poke('dock', 'next'); ok('próximas fotos', await js(() => quadros.picker?.page === 1 && quadros.picker.frames.length === 15));
await poke('dock', 'prev');
const pickPos = i => js(i => { const v = new quadros.THREE.Vector3(); quadros.picker.frames[i].getWorldPosition(v); return v.toArray(); }, i);
await hand('right', await pickPos(7), R); await pinch('right', 1); await pinch('right', 0);
ok('pinça escolhe a foto', await js(() => !quadros.picker && quadros.chosen?.name === 'foto 8.jpg'), await js(() => quadros.chosen?.name));
await hand('right', [0.5, 1.5, -2.5], R); await wait(200); await shot('4-foto-escolhida');
await pinch('right', 1); await pinch('right', 0); await wait(200);
let p = await js(() => where(0));
ok('pendurada onde apontou', near(p, [0.5, 1.5, -2.48]), p.map(x => x.toFixed(2)).join(' '));
ok('âncora salva', await js(() => !!JSON.parse(localStorage['quadros.layout.v1']).anchor));
await hand('right', p, R); await pinch('right', 1); await hand('right', [-0.6, 1.4, -2.5], R); await wait(500); await pinch('right', 0);
p = await js(() => where(0)); ok('arrastada na parede', near(p, [-0.6, 1.4, -2.48]), p.map(x => x.toFixed(2)).join(' '));
await hand('right', p, R); await pinch('right', 1); await hand('right', [0, 1.5, -2.5], [0.1, 1.45, 0.0]).catch(() => {});
await js(() => aim(dev.hands.right, [0, 1.5, -2.5], [0.1, 1.45, -0.3])); await wait(100);
await pinch('right', 0); await wait(200);
await js(() => { window.p0 = where(0); });
p = await js(() => where(0)); await hand('right', p, [0.2, 1.3, -0.5]); await pinch('right', 1);
await js(() => aim(dev.hands.right, where(0), [0.12, 1.45, -0.12])); await wait(700);
const inHand = await js(() => where(0)); await shot('5-foto-na-mao');
ok('puxar traz a foto para a mão', Math.hypot(inHand[0], inHand[1] - 1.6, inHand[2]) < 0.6, inHand.map(x => x.toFixed(2)).join(' '));
await pinch('right', 0); await wait(200);
ok('ao soltar, volta para o lugar', near(await js(() => where(0)), await js(() => p0)));
p = await js(() => where(0)); await hand('right', p, R); await pinch('right', 1); await pinch('right', 0); await wait(900);
ok('pinça rápida amplia', await js(() => !!quadros.big && quadros.big.k === 1)); await shot('6-ampliada');
await hand('right', [0, 1.6, -1], [0.2, 1.3, -0.5]); await pinch('right', 1); await js(() => aim(dev.hands.right, [0, 1.6, -1], [0.2, 1.4, -0.3])); await wait(700);
ok('puxar amplia mais', await js(() => quadros.big?.zoom > 1.5), await js(() => quadros.big?.zoom)); await pinch('right', 0);
ok('e continua aberta', await js(() => !!quadros.big && !quadros.big.closing));
await pinch('right', 1); await pinch('right', 0); await wait(900);
ok('pinça rápida devolve', await js(() => !quadros.big)); ok('a da parede não mudou', near(await js(() => where(0)), await js(() => p0)));
// duas mãos
await hand('right', await js(() => where(0)), R); await pinch('right', 1); await hand('left', [-1, 1.2, -2], L); await pinch('left', 1);
const s0 = await js(() => [...quadros.placed.values()][0].s); await js(() => aim(dev.hands.left, [-1.2, 1.2, -2], [-0.45, 1.3, -0.15])); await wait(300);
const s1 = await js(() => [...quadros.placed.values()][0].s); await pinch('left', 0); await pinch('right', 0);
ok('afastar as mãos aumenta', s1 > s0 * 1.3, `${s0.toFixed(2)} -> ${s1.toFixed(2)}`);
// de perto: anda até a parede, pega com a mão e deixa no ar, no meio da sala
p = await js(() => where(0));
await js(p => dev.position.set(p[0], 1.6, p[2] + 0.6), p); await wait(600);
const grasp = async t => { await js(t => dev.hands.right.setPin({ anchor: 'grasp', target: t }), t); await wait(150); };
await grasp([p[0], p[1], p[2] + 0.02]); await pinch('right', 1); await grasp([p[0], 1.3, p[2] + 0.9]); await wait(600); await pinch('right', 0); await js(() => dev.hands.right.setPin(null));
let q = await js(() => where(0)); ok('de perto: fica solta onde deixou', Math.abs(q[2] - p[2] - 0.88) < 0.08, q.map(x => x.toFixed(2)).join(' '));
await js(() => dev.position.set(0, 1.6, 0)); await wait(1500);
// a mão some no meio do arrasto
await wait(500); await hand('right', q, R); await pinch('right', 1); await hand('right', [1, 1.5, -2.5], R); await wait(400); await js(() => { dev.hands.right.connected = false; }); await wait(300);
p = await js(() => where(0)); ok('mão sumiu: a foto fica salva', near(p, [1, 1.5, -2.48], 0.08), p.map(x => x.toFixed(2)).join(' ')); await js(() => { dev.hands.right.connected = true; dev.hands.right.setPinchValueImmediate(0); }); await wait(300);
// controle
await js(() => { dev.primaryInputMode = 'controller'; }); await wait(400);
await ctrl('right', await js(() => zone(quadros.dock, 'pick')), R); await trig('right', 1); await trig('right', 0); await wait(500);
await ctrl('right', await pickPos(3), R); await wait(300); await shot('7-controle-escolhendo'); await trig('right', 1); await trig('right', 0);
await ctrl('right', [2.5, 1.5, -0.4], R); await trig('right', 1); await trig('right', 0); await wait(200);
ok('controle pendura na outra parede', near(await js(() => where(1)), [2.48, 1.5, -0.4], 0.06), (await js(() => where(1))).map(x => x.toFixed(2)).join(' '));
await ctrl('right', await js(() => where(1)), R); await js(() => dev.controllers.right.updateButtonValue('b-button', 1)); await wait(200); await js(() => dev.controllers.right.updateButtonValue('b-button', 0));
ok('B tira da parede', await js(() => quadros.placed.size === 1));
await js(() => { dev.controllers.right.updateButtonValue('a-button', 1); }); await wait(300); await js(() => dev.controllers.right.updateButtonValue('a-button', 0));
const n = await js(() => quadros.placed.size); ok('A espalha', n > 5, n); await wait(800); await shot('8-espalhadas');
// sair e voltar
const before = await js(() => localStorage['quadros.layout.v1']), w0 = await js(() => where(0));
await js(() => quadros.session.end()); await wait(500); await enter(); await until(() => !quadros.lost);
ok('voltam no mesmo lugar', near(await js(() => where(0)), w0) && await js(n => quadros.placed.size === n, n));
await js(() => quadros.session.end()); await wait(400);
// o ambiente não é reconhecido: nada pode ser apagado
await js(() => { window.real = XRSession.prototype.restorePersistentAnchor; XRSession.prototype.restorePersistentAnchor = () => Promise.reject(new Error('x')); });
await enter(); await wait(500); await shot('9-nao-reconhecido');
ok('sem reconhecer: posições continuam guardadas', await js(b => quadros.lost && localStorage['quadros.layout.v1'] === b, before));
await js(() => { XRSession.prototype.restorePersistentAnchor = window.real; });
ok('reconhece sozinho depois', await until(() => !quadros.lost, 9000) && near(await js(() => where(0)), w0));
await js(() => quadros.session.end()); await wait(400);
await js(() => { XRSession.prototype.restorePersistentAnchor = () => Promise.reject(new Error('x')); });
await enter();
for (let i = 0; i < 2; i++) { await ctrl('right', await js(() => zone(quadros.dock, 'reset')), R); await trig('right', 1); await trig('right', 0); await wait(400); if (!i) ok('um toque só não apaga', await js(() => quadros.lost)); }
ok('dois toques começam de novo', await js(() => !quadros.lost && quadros.placed.size === 0 && !!quadros.picker));
ok('sem erros na página', !errors.length, errors.slice(0, 5).join(' | '));
console.log(fails ? `${fails} falharam` : 'tudo certo');
await browser.close(); srv.close(); process.exit(fails ? 1 : 0);
