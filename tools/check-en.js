// 日本語版と英語版に同じ入力を入れて数値が一致すること、英語版に日本語が残らないことをブラウザで確かめる
// NODE_PATH に playwright を入れたフォルダを指して node tools/check-en.js
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { JA } = require('./make-en');
const { EXAMPLES } = require('../js/clamp.js');

const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const KEY = 'clamp-calc-inputs';

function serve() {
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const f = path.join(ROOT, p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
    res.end(fs.readFileSync(f));
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv)));
}

const stateOf = (type, over = {}, P = {}) => {
  const ex = EXAMPLES[type];
  const pts = {};
  for (const k of Object.keys(ex.P)) pts[k] = (P[k] || ex.P[k]).map(String);
  return { type, P: pts, k: String(ex.k), e: String(ex.e), op: String(ex.op), rf: String(ex.rated.F), rr: String(ex.rated.r), openCat: String(ex.openCat), hand: String(ex.hand), turns: '', pitch: '', zoom: 'near', ...over };
};
const B = EXAMPLES.base.P;
const CASES = [
  stateOf('arm'),
  stateOf('base'),
  stateOf('arm', { zoom: 'all', hand: '20', rf: '200', openCat: '40' }),
  stateOf('base', { hand: '', rf: '', rr: '', openCat: '' }),
  stateOf('arm', { e: '5', hand: '1000' }),
  stateOf('arm', { k: '', e: '-1', op: '200', hand: 'x', rf: '0', openCat: '400' }),
  stateOf('arm', { op: '20' }, { C: [-20, 90] }),
  stateOf('arm', {}, { C: EXAMPLES.arm.P.B }),
  stateOf('arm', {}, { A: ['', '1'] }),
  stateOf('base', {}, { C: [B.B[0] + 0.45 * (B.D[0] - B.B[0]), B.B[1] + 0.45 * (B.D[1] - B.B[1])] }),
  stateOf('arm', { e: '0' }),
  stateOf('base', { op: '180' }),
];

async function numbers(page) {
  return page.evaluate(() => {
    const nums = el => (el.textContent.match(/[−-]?\d[\d,]*(\.\d+)?/g) || []).map(s => s.replace(/,/g, ''));
    return {
      res: [...document.querySelectorAll('#res td')].map(nums),
      judges: [...document.querySelectorAll('#res .judge')].map(j => j.className),
      readout: [...document.querySelectorAll('#readout b')].map(b => b.textContent.replace(/,/g, '')),
      msgs: [...document.querySelectorAll('#msgs .msg')].map(m => m.className + ':' + nums(m).join(' ')),
      bad: [...document.querySelectorAll('input.bad')].map(i => i.id),
      plot: !!document.querySelector('#plot svg'), mech: !!document.querySelector('#mech svg'),
    };
  });
}

async function leftovers(page) {
  return page.evaluate(re => {
    const ja = new RegExp(re);
    const out = [];
    document.body.innerText.replace('日本語', '').split('\n').forEach(l => { if (ja.test(l)) out.push(l); });
    document.querySelectorAll('[aria-label],[title],[placeholder],[alt]').forEach(el => {
      for (const a of ['aria-label', 'title', 'placeholder', 'alt']) { const v = el.getAttribute(a); if (v && ja.test(v)) out.push(`${a}=${v}`); }
    });
    document.querySelectorAll('svg text, svg title').forEach(el => { if (ja.test(el.textContent)) out.push('svg: ' + el.textContent); });
    if (ja.test(document.title)) out.push(document.title);
    return out;
  }, JA.source);
}

(async () => {
  const srv = await serve();
  const base = `http://127.0.0.1:${srv.address().port}/`;
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ serviceWorkers: 'block' });
  const errors = [];
  const problems = [];
  const open = async (url, st) => {
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(`${url}: ${e.message}`));
    page.on('console', m => { if (m.type() === 'error' && !/fonts\.g/.test(m.text() + (m.location().url || ''))) errors.push(`${url}: ${m.text()}`); });
    await page.goto(base);
    await page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [KEY, st]);
    await page.goto(base + url);
    return page;
  };
  const leftCheck = async (page, where) => {
    const left = await leftovers(page);
    if (left.length) problems.push(`英語版に日本語が残る（${where}）: ${left.join(' | ')}`);
  };

  let compared = 0;
  for (const st of CASES) {
    const ja = await open('', st), en = await open('en/', st);
    const a = await numbers(ja), b = await numbers(en);
    if (JSON.stringify(a) !== JSON.stringify(b)) problems.push(`数値が違う ${JSON.stringify(st)}\n  ja ${JSON.stringify(a)}\n  en ${JSON.stringify(b)}`);
    compared++;
    await leftCheck(en, JSON.stringify(st));
    // ハンドル角を途中に動かしたとき（当たる前・死点の付近）
    for (const v of [-40, -1]) {
      for (const pg of [ja, en]) await pg.evaluate(x => { const s = document.getElementById('ang'); if (!s.disabled) { s.value = x; s.dispatchEvent(new Event('input')); } }, v);
      const a2 = await numbers(ja), b2 = await numbers(en);
      if (JSON.stringify(a2.readout) !== JSON.stringify(b2.readout)) problems.push(`ハンドル角 ${v} の読み値が違う ${JSON.stringify(st)}: ${a2.readout} / ${b2.readout}`);
      await leftCheck(en, `${JSON.stringify(st)}・ハンドル角 ${v}`);
    }
    await ja.close(); await en.close();
  }

  const en = await open('en/', CASES[0]);
  const steps = [
    ['#type button[data-v="base"]'], ['#type button[data-v="arm"]'], ['#example'],
    ['#toE'], ['fill', '#turns', '2'], ['fill', '#pitch', '0.25'], ['#toE'],
    ['#zoom button[data-v="all"]'], ['#zoom button[data-v="near"]'],
    ['#play'], ['#play'], ['#toLock'], ['#copy'],
    ['fill', '#hand', '10'], ['fill', '#openCat', '10'], ['fill', '#rf', '50'], ['fill', '#e', '3'],
    ['fill', '#k', ''], ['#copy'], ['#example'],
    ['#themeBtn'], ['#themeBtn'], ['#themeBtn'],
  ];
  for (const s of steps) {
    if (s[0] === 'fill') await en.fill(s[1], s[2]); else await en.click(s[0]);
    await en.waitForTimeout(80);
    await leftCheck(en, s.join(' ') + ' の後');
  }
  const ex = await en.evaluate(() => document.getElementById('e').value);
  const link = await en.evaluate(() => { const a = document.querySelector('a.lang'); return [a.getAttribute('href'), a.textContent, document.querySelector('a.home').getAttribute('href')]; });
  if (link[0] !== '../' || link[1] !== '日本語' || !link[2].endsWith('/qc-workbench/en/')) problems.push('言語のリンクが違う: ' + link);
  await browser.close();
  srv.close();
  errors.forEach(e => problems.push('コンソールのエラー ' + e));
  console.log(`日英の数値の比較 ${compared} 組（それぞれハンドル角 3 か所）、英語版の操作 ${steps.length} 回のあとの表示を確認（例の調整量 ${ex}）`);
  if (problems.length) { problems.forEach(p => console.log('✕ ' + p)); process.exit(1); }
  console.log('問題なし');
})();
