const G = require('../js/clamp.js');
const RAD = Math.PI / 180;
let n = 0; const fails = [];
function check(name, got, exp, tol = 1e-9) {
  n++;
  const ok = got === exp || (typeof got === 'number' && typeof exp === 'number' && Math.abs(got - exp) <= tol * Math.max(1, Math.abs(exp)));
  if (!ok) fails.push(`${name}: 計算 ${got} / 期待 ${exp}`);
}
const truthy = (name, v) => check(name, !!v, true);
const sub = (p, q) => [p[0] - q[0], p[1] - q[1]];
const len = v => Math.hypot(v[0], v[1]);
const cross = (u, v) => u[0] * v[1] - u[1] * v[0];
const unit = v => { const l = len(v); return [v[0] / l, v[1] / l]; };
const clone = o => JSON.parse(JSON.stringify(o));

const INDEP = {
  arm: { beta: 2.182, Flock: 433.932644, FhMax: 47.399630, armOpen: 74.509980, eMax: [[20, 0.221162], [100, 0.670779], [1000, 3.427707]] },
  base: { beta: 2.489, Flock: 259.613465, FhMax: 19.867933, armOpen: 64.976776, eMax: [[20, 0.301329], [100, 0.881744], [1000, 4.107224]] }
};

function solve2(a, b, c, d, e, f) { const D = a * d - b * c; return [(e * d - b * f) / D, (a * f - e * c) / D]; }

function staticFh(type, q, F, nv) {
  const tauS = (q.S[0] - q.A[0]) * F;
  if (type === 'base') {
    const u = unit(sub(q.B, q.C));
    const T = -tauS / cross(sub(q.B, q.A), u);
    return -cross(sub(q.C, q.D), [-T * u[0], -T * u[1]]) / cross(sub(q.H, q.D), nv);
  }
  const u = unit(sub(q.C, q.D));
  const rB = sub(q.B, q.A);
  const [, Fh] = solve2(cross(sub(q.C, q.B), u), cross(sub(q.H, q.B), nv), cross(rB, u), cross(rB, nv), 0, -tauS);
  return Fh;
}

for (const key of ['arm', 'base']) {
  const ex = G.EXAMPLES[key];
  const r = G.analyze(clone(ex));
  truthy(`${key} 解析できる`, !r.error);
  if (r.error) continue;
  const P = ex.P;
  const L = { a: len(sub(P.B, P.A)), c: len(sub(P.C, P.B)), d: len(sub(P.C, P.D)), s: len(sub(P.S, P.A)), h: len(sub(P.H, key === 'arm' ? P.B : P.D)) };

  let worst = 0;
  for (const q of r.poses) {
    worst = Math.max(worst,
      Math.abs(len(sub(q.B, q.A)) - L.a), Math.abs(len(sub(q.C, q.B)) - L.c), Math.abs(len(sub(q.C, q.D)) - L.d),
      Math.abs(len(sub(q.S, q.A)) - L.s), Math.abs(len(sub(q.H, key === 'arm' ? q.B : q.D)) - L.h));
  }
  check(`${key} 部材の長さが一定`, worst, 0, 1e-9);

  check(`${key} 末尾 = ロック位置 B.x`, r.poses[r.poses.length - 1].B[0], P.B[0], 1e-9);
  check(`${key} ハンドル操作角度（刻み 1 つ分まで超える）`, r.opReached, ex.op, 0.2 / ex.op);
  truthy(`${key} ハンドル角が単調`, r.phi.every((v, i) => i === 0 || v > r.phi[i - 1]));

  const q0 = r.poses[r.iDC];
  const sinBCD = cross(unit(sub(q0.C, q0.B)), unit(sub(q0.D, q0.C)));
  truthy(`${key} 死点で B・C・D が一直線（sin ${sinBCD.toExponential(2)}）`, Math.abs(sinBCD) < 0.02 * RAD * 5);
  check(`${key} 死点のハンドル角 = 0`, r.phi[r.iDC], 0);
  truthy(`${key} 死点でスピンドルが最も低い`, r.poses.every(q => q.S[1] >= q0.S[1] - 1e-12));

  check(`${key} 最大締圧力 = k·e`, r.Fpeak, ex.k * ex.e);
  check(`${key} 死点の締圧力`, r.F[r.iDC], ex.k * ex.e, 1e-12);
  truthy(`${key} ロック時の締圧力 < 最大`, r.Flock < r.Fpeak && r.Flock > 0);
  truthy(`${key} 死点越え角 > 0`, r.beta > 0);
  check(`${key} ロック時の締圧力 = k·(e − 戻り)`, r.Flock, ex.k * (ex.e - r.dropLock), 1e-9);

  const r2 = G.analyze({ ...clone(ex), k: ex.k * 2 });
  check(`${key} 剛性 2 倍で締圧力 2 倍`, r2.Flock, r.Flock * 2, 1e-9);
  check(`${key} 剛性 2 倍で操作力 2 倍`, r2.FhMax, r.FhMax * 2, 1e-9);

  const nC = r.F.findIndex(v => v > 0);
  const pick = [nC + 5, Math.round((nC + r.iDC) / 2), r.iDC - 5, r.iDC + 5, r.poses.length - 3].filter(i => i > 0 && i < r.poses.length - 1);
  for (const i of pick) {
    const q = r.poses[i];
    const ax = unit(sub(q.H, q.pivot)); let nv = [-ax[1], ax[0]];
    const dH = sub(r.poses[i + 1].H, r.poses[i - 1].H);
    if (nv[0] * dH[0] + nv[1] * dH[1] < 0) nv = [-nv[0], -nv[1]];
    const fs = staticFh(key, q, r.F[i], nv);
    check(`${key} 操作力のつり合い検算 φ=${r.phi[i].toFixed(2)}°`, r.Fh[i], fs, 2e-3);
  }
  truthy(`${key} 死点の手前は正`, r.Fh[r.iDC - 10] > 0);
  truthy(`${key} 死点を越えると負`, r.Fh[r.iDC + 10] < 0);
  truthy(`${key} 死点の操作力はほぼ 0`, Math.abs(r.Fh[r.iDC]) < r.FhMax * 0.05);

  const u = unit(sub(q0.B, q0.C));
  check(`${key} 死点のリンク力のつり合い`, (q0.S[0] - q0.A[0]) * r.Fpeak + cross(sub(q0.B, q0.A), [r.FLink * u[0], r.FLink * u[1]]), 0, 1e-9);

  check(`${key} 許容締圧力`, r.allow.F, ex.rated.F * ex.rated.r / Math.abs(P.S[0] - P.A[0]));

  const r0 = G.analyze({ ...clone(ex), e: 0 });
  check(`${key} 調整量 0 で締圧力 0`, r0.Fpeak + r0.Flock, 0);

  truthy(`${key} 例のアームの開きはハンドル操作角度の 0.6〜1.2 倍（ミスミで売っているスーパーツールの比率）`, r.armOpen >= ex.op * 0.6 && r.armOpen <= ex.op * 1.2);
  truthy(`${key} 例の死点越え角は 1〜3°`, r.beta >= 1 && r.beta <= 3);

  check(`${key} 開き角の照合 計算値`, r.openCheck.calc, r.armOpen);
  check(`${key} 開き角の照合 差`, r.openCheck.diff, r.armOpen - ex.openCat);
  check(`${key} 開き角の照合 判定`, r.openCheck.ok, Math.abs(r.armOpen - ex.openCat) <= 5);
  const rw = G.analyze({ ...clone(ex), openCat: r.armOpen + 11 });
  check(`${key} 開き角が 11° 違えば要確認`, rw.openCheck.ok, false);
  check(`${key} 開き角が 9° 違うだけなら合う`, G.analyze({ ...clone(ex), openCat: r.armOpen - 9 }).openCheck.ok, true);
  check(`${key} 開き角を入れなければ照合しない`, G.analyze({ ...clone(ex), openCat: null }).openCheck, null);

  const hd = r.hand;
  truthy(`${key} 手の力の判定がある`, hd && hd.F === ex.hand);
  check(`${key} 手の力の判定 = 最大操作力 ≦ 手の力`, hd.ok, r.FhMax <= ex.hand);
  truthy(`${key} 調整量の上限が出る`, hd.eMax > 0);
  const fAt = e => G.analyze({ ...clone(ex), e }).FhMax;
  check(`${key} 上限の調整量で操作力 = 手の力`, fAt(hd.eMax), ex.hand, 1e-3);
  truthy(`${key} 上限より 2% 多くねじ込むと越えられない`, fAt(hd.eMax * 1.02) > ex.hand);
  truthy(`${key} 上限より 2% 少なければ越えられる`, fAt(hd.eMax * 0.98) < ex.hand);
  check(`${key} 上限のときの最大締圧力 = k·e`, hd.Fmax, ex.k * hd.eMax);
  check(`${key} 判定と上限が食い違わない`, hd.ok, ex.e <= hd.eMax + 1e-9);
  const hHalf = G.analyze({ ...clone(ex), hand: r.FhMax / 2 }).hand;
  check(`${key} 最大操作力の半分の力では越えられない`, hHalf.ok, false);
  check(`${key} 手の力を入れなければ判定しない`, G.analyze({ ...clone(ex), hand: null }).hand, null);
  check(`${key} 手の力が十分大きければ上限なし`, G.analyze({ ...clone(ex), hand: 1e9 }).hand.eMax, null);

  const ref = INDEP[key];
  check(`${key} 独立実装 死点越え角`, r.beta, ref.beta, 0.01 / ref.beta);
  check(`${key} 独立実装 ロック時の締圧力`, r.Flock, ref.Flock, 1e-4);
  check(`${key} 独立実装 最大ハンドル操作力`, r.FhMax, ref.FhMax, 1e-4);
  check(`${key} 独立実装 押えアームの開き角`, r.armOpen, ref.armOpen, 0.05 / ref.armOpen);
  for (const [F, e] of ref.eMax) check(`${key} 独立実装 手の力 ${F} N の調整量の上限`, G.analyze({ ...clone(ex), hand: F }).hand.eMax, e, 1e-4);
}

{
  const ex = clone(G.EXAMPLES.arm);
  ex.P.S = [ex.P.A[0] + 80.5, ex.P.S[1]];
  ex.rated = { F: 4450, r: 49.5 };
  check('DESTACO の換算例（49.5 mm で 4450 N → 80.5 mm で 2736 N）', G.analyze(ex).allow.F, 2736, 0.5 / 2736);
}

{
  const ex = clone(G.EXAMPLES.base);
  const P = ex.P, t = 0.45;
  P.C = [P.B[0] + t * (P.D[0] - P.B[0]), P.B[1] + t * (P.D[1] - P.B[1])];
  const r = G.analyze(ex);
  truthy('死点ちょうど 解析できる', !r.error);
  if (!r.error) { check('死点ちょうど 死点越え角', r.beta, 0, 1e-6); check('死点ちょうど 締圧力', r.Flock, r.Fpeak, 1e-6); }
}

{
  const ex = clone(G.EXAMPLES.arm);
  truthy('剛性 0 は誤り', G.analyze({ ...ex, k: 0 }).error);
  truthy('調整量が負は誤り', G.analyze({ ...ex, e: -1 }).error);
  truthy('操作角度 0 は誤り', G.analyze({ ...ex, op: 0 }).error);
  const z = clone(ex); z.P.C = z.P.B.slice();
  truthy('長さ 0 の部材は誤り', G.analyze(z).error);
  const m = clone(ex); m.P.A = [NaN, 0];
  truthy('座標が空は誤り', G.analyze(m).error);
  const nd = clone(ex); nd.P.C = [-20, 90]; nd.op = 20;
  truthy('死点がなければ誤り', G.analyze(nd).error);
}

{
  const x = G.circles([0, 0], 5, [8, 0], 5);
  check('2円の交点 x', x[0][0], 4); check('2円の交点 y', Math.abs(x[0][1]), 3);
  check('離れた2円は交わらない', G.circles([0, 0], 1, [5, 0], 1), null);
}

{
  const fs = require('fs');
  const path = require('path');
  const EN = require('../tools/make-en.js');
  const { scan } = require('../tools/i18n-scan.js');
  const DICT = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'i18n', 'en.json'), 'utf8'));
  const built = EN.build();
  const onDisk = f => { try { return fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n'); } catch (e) { return null; } };
  const visible = html => html.replace(/<!--[\s\S]*?-->|<style[\s\S]*?<\/style>|<script(?! type="application\/ld\+json")[\s\S]*?<\/script>/g, '');
  const same = (name, got, exp) => check(name, JSON.stringify(got), JSON.stringify(exp));
  same('英語版：index.html の文に全部訳がある', built.missing, []);
  truthy('英語版：en/index.html が作り直されている', onDisk('en/index.html') === built.html);
  truthy('英語版：js/i18n-en.js が作り直されている', onDisk('js/i18n-en.js') === built.js);
  {
    let m = {};
    try { m = JSON.parse(built.manifest); } catch (e) { /* 作られていない */ }
    truthy('英語版：en/manifest.webmanifest が作り直されている', typeof built.manifest === 'string' && onDisk('en/manifest.webmanifest') === built.manifest);
    check('英語版：en/manifest.webmanifest の lang', m.lang, 'en');
    truthy('英語版：en/manifest.webmanifest の名前と説明に日本語が無い', m.name && !EN.JA.test(m.name + m.short_name + m.description));
    truthy('英語版：en/index.html が en/manifest.webmanifest を指す', built.html.includes('<link rel="manifest" href="manifest.webmanifest">'));
  }
  same('英語版：en/index.html に日本語が残っていない（言語のリンクを除く）',
    visible(built.html).replace('>日本語</a>', '></a>').split('\n').filter(l => EN.JA.test(l)), []);
  const lits = scan();
  same('英語版：JS のテンプレート文字列に日本語を直接書かない', lits.templates.map(t => t.text), []);
  same('英語版：JS の日本語の文に全部訳がある', [...new Set(lits.strings.filter(s => EN.JA.test(s.text) && !(s.text in DICT)).map(s => s.text))], []);
  const used = new Set([...built.used, ...lits.strings.map(s => s.text)]);
  same('英語版：使っていない訳が無い', Object.keys(DICT).filter(k => !used.has(k)), []);
  const ph = s => (s.match(/\{\d+\}/g) || []).sort().join();
  same('英語版：訳に日本語が混ざらず、{0} などの差し込みが原文と同じ',
    Object.entries(DICT).filter(([k, v]) => EN.JA.test(v) || ph(k) !== ph(v)).map(([k]) => k), []);
  global.I18N_EN = DICT;
  global.document = { documentElement: { lang: 'en' } };
  delete require.cache[require.resolve('../js/i18n.js')];
  require('../js/i18n.js');
  const en = [global.I18N.t('最大{0} N', '47.4'), global.I18N.t('F')];
  global.document.documentElement.lang = 'ja';
  delete require.cache[require.resolve('../js/i18n.js')];
  require('../js/i18n.js');
  same('英語版：t() が訳と差し込みを返す', [...en, global.I18N.t('最大{0} N', '47.4')], ['Max 47.4 N', 'F', '最大47.4 N']);
  delete global.document; delete global.I18N; delete global.I18N_EN;
}

console.log(`検算 ${n} 件中 不一致 ${fails.length} 件`);
if (fails.length) { fails.forEach(s => console.log('  ✕ ' + s)); process.exit(1); }
