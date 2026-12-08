(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ClampCalc = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const RAD = Math.PI / 180;
  const OPEN_TOL = 10;
  const sub = (p, q) => [p[0] - q[0], p[1] - q[1]];
  const add = (p, q) => [p[0] + q[0], p[1] + q[1]];
  const len = v => Math.hypot(v[0], v[1]);
  const ang = v => Math.atan2(v[1], v[0]);
  const cross = (u, v) => u[0] * v[1] - u[1] * v[0];
  // 画面の文は js/i18n.js の I18N.t() で訳す（Node では訳さずに値だけ差し込む）
  const t = (s, ...a) => (typeof I18N !== 'undefined' ? I18N.t(s, ...a) : s.replace(/\{(\d+)\}/g, (m, i) => String(a[i])));
  const rot = (v, t) => [v[0] * Math.cos(t) - v[1] * Math.sin(t), v[0] * Math.sin(t) + v[1] * Math.cos(t)];
  const wrap = t => { while (t > Math.PI) t -= 2 * Math.PI; while (t < -Math.PI) t += 2 * Math.PI; return t; };

  function circles(p0, r0, p1, r1) {
    const dv = sub(p1, p0), dd = len(dv);
    if (dd < 1e-12 || dd > r0 + r1 + 1e-9 || dd < Math.abs(r0 - r1) - 1e-9) return null;
    const a = (r0 * r0 - r1 * r1 + dd * dd) / (2 * dd);
    const h = Math.sqrt(Math.max(0, r0 * r0 - a * a));
    const m = [p0[0] + a * dv[0] / dd, p0[1] + a * dv[1] / dd];
    const n = [-dv[1] / dd, dv[0] / dd];
    return [[m[0] + h * n[0], m[1] + h * n[1]], [m[0] - h * n[0], m[1] - h * n[1]]];
  }

  function checkPoints(P) {
    const names = ['A', 'B', 'C', 'D', 'S', 'H'];
    for (const k of names) {
      const p = P[k];
      if (!p || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) return t('点{0}の座標を入れてください。', k);
    }
    const pairs = [['A', 'B', '押えアーム（A–B）'], ['B', 'C', 'カップラ（B–C）'], ['C', 'D', 'ロッカ（C–D）'], ['A', 'D', '台座（A–D）']];
    for (const [p, q, name] of pairs) if (len(sub(P[p], P[q])) < 1e-6) return t('{0}の長さが0です。点を離してください。', t(name));
    return null;
  }

  function makePoser(P, type) {
    const a = len(sub(P.B, P.A)), c = len(sub(P.C, P.B)), d = len(sub(P.C, P.D));
    const th0 = ang(sub(P.B, P.A));
    const cp0 = ang(sub(P.C, P.B));
    const ps0 = ang(sub(P.C, P.D));
    const vS = sub(P.S, P.A);
    const vH = type === 'arm' ? sub(P.H, P.B) : sub(P.H, P.D);
    return {
      psi0: ps0,
      at(psi, prevB) {
        const C = add(P.D, [d * Math.cos(psi), d * Math.sin(psi)]);
        const xs = circles(P.A, a, C, c);
        if (!xs) return null;
        const B = len(sub(xs[0], prevB)) <= len(sub(xs[1], prevB)) ? xs[0] : xs[1];
        const dth = wrap(ang(sub(B, P.A)) - th0);
        const dcp = wrap(ang(sub(C, B)) - cp0);
        const S = add(P.A, rot(vS, dth));
        const H = type === 'arm' ? add(B, rot(vH, dcp)) : add(P.D, rot(vH, psi - ps0));
        const pivot = type === 'arm' ? B : P.D;
        const hAng = type === 'arm' ? ang(sub(C, B)) : psi;
        return { psi, A: P.A, B, C, D: P.D, S, H, pivot, th: dth, hAng };
      }
    };
  }

  function forces(seq, yDC, k, e) {
    const n = seq.length, yc = yDC + e, F = [], Fh = [], delta = [];
    for (const q of seq) { const dl = Math.max(0, yc - q.S[1]); delta.push(dl); F.push(k * dl); }
    for (let i = 0; i < n; i++) {
      const i0 = Math.max(0, i - 1), i1 = Math.min(n - 1, i + 1);
      const dH = sub(seq[i1].H, seq[i0].H);
      const ax = sub(seq[i].H, seq[i].pivot), al = len(ax);
      let nv = al > 1e-9 ? [-ax[1] / al, ax[0] / al] : [0, 0];
      let proj = nv[0] * dH[0] + nv[1] * dH[1];
      if (proj < 0) { nv = [-nv[0], -nv[1]]; proj = -proj; }
      const dDelta = delta[i1] - delta[i0];
      Fh.push(proj > 1e-12 && F[i] > 0 ? k * delta[i] * dDelta / proj : 0);
    }
    return { F, Fh, delta };
  }

  function maxOf(a) { let m = a[0]; for (let i = 1; i < a.length; i++) if (a[i] > m) m = a[i]; return m; }

  function handLimit(seq, yDC, k, hand, eCap) {
    const fh = e => maxOf(forces(seq, yDC, k, e).Fh);
    if (fh(eCap) <= hand) return null;
    let lo = 0, hi = eCap;
    for (let i = 0; i < 60 && hi - lo > 1e-9 * eCap; i++) { const m = (lo + hi) / 2; if (fh(m) <= hand) lo = m; else hi = m; }
    return (lo + hi) / 2;
  }

  function analyze(o) {
    const P = o.P, type = o.type === 'base' ? 'base' : 'arm';
    const bad = checkPoints(P);
    if (bad) return { error: bad };
    if (!(o.k > 0)) return { error: '等価剛性は0より大きい値を入れてください。' };
    if (!(o.e >= 0)) return { error: '調整量は0以上の値を入れてください。' };
    if (!(o.op > 0 && o.op <= 180)) return { error: 'ハンドル操作角度は0より大きく180° 以下で入れてください。' };

    const poser = makePoser(P, type);
    const ref = poser.at(poser.psi0, P.B);
    if (!ref || len(sub(ref.B, P.B)) > 1e-6) return { error: 'この点の組み合わせではリンクが組み立てられません。' };

    const h = 0.02 * RAD;
    const yP = poser.at(poser.psi0 + h, P.B), yM = poser.at(poser.psi0 - h, P.B);
    let dir;
    if (yP && yM) dir = yP.S[1] <= yM.S[1] ? 1 : -1;
    else if (yP) dir = 1; else if (yM) dir = -1;
    else return { error: 'この点の組み合わせではリンクが動きません。' };

    const poses = [ref];
    let prev = ref, hTot = 0, end = 'op', hSign = 0;
    const maxN = Math.ceil(360 * RAD / h);
    for (let i = 1; i <= maxN; i++) {
      const q = poser.at(poser.psi0 + dir * i * h, prev.B);
      if (!q) { end = 'limit'; break; }
      q.hUn = (prev.hUn ?? prev.hAng) + wrap(q.hAng - prev.hAng);
      const st = q.hUn - (prev.hUn ?? prev.hAng);
      if (hSign === 0 && Math.abs(st) > 1e-9) hSign = Math.sign(st);
      else if (hSign !== 0 && st * hSign < -1e-12) { end = 'reverse'; break; }
      hTot = Math.abs(q.hUn - ref.hAng);
      poses.push(q); prev = q;
      if (hTot >= o.op * RAD) break;
      if (i === maxN) end = 'turn';
    }
    ref.hUn = ref.hAng;

    let iDC = -1;
    for (let i = 1; i < poses.length - 1; i++) {
      if (poses[i].S[1] <= poses[i - 1].S[1] && poses[i].S[1] < poses[i + 1].S[1]) { iDC = i; break; }
    }
    if (iDC < 0 && poses.length > 1 && poses[1].S[1] > ref.S[1]) iDC = 0;
    if (iDC < 0) {
      return { error: end === 'limit'
        ? 'ハンドルを開く途中でリンクが動かなくなり、死点が見つかりません。点の位置を見直してください。'
        : end === 'reverse'
          ? 'ハンドルを開く途中でハンドルの回る向きが逆になり、死点が見つかりません。点の位置を見直してください。'
          : 'ハンドル操作角度の範囲に死点がありません。点の位置か操作角度を見直してください。' };
    }

    const seq = poses.slice().reverse();
    const n = seq.length, iD = n - 1 - iDC;
    const hDC = seq[iD].hUn;
    const sgn = Math.sign(seq[n - 1].hUn - seq[0].hUn) || 1;
    const yDC = seq[iD].S[1];

    const phi = seq.map(q => sgn * (q.hUn - hDC) / RAD);
    const { F, Fh, delta } = forces(seq, yDC, o.k, o.e);
    const lock = seq[n - 1], dc = seq[iD], open = seq[0];
    let iC = F.findIndex(v => v > 0);
    const contactAtOpen = iC === 0;
    let iMax = 0; for (let i = 1; i < n; i++) if (Fh[i] > Fh[iMax]) iMax = i;

    const Fdc = o.k * o.e;
    const u = (() => { const v = sub(dc.B, dc.C), l = len(v); return [v[0] / l, v[1] / l]; })();
    const rS = sub(dc.S, dc.A), rB = sub(dc.B, dc.A);
    const tauS = rS[0] * Fdc;
    const arm = cross(rB, u);
    const FL = Math.abs(arm) > 1e-12 ? -tauS / arm : NaN;
    const RA = Number.isFinite(FL) ? len([-(FL * u[0]), -(Fdc + FL * u[1])]) : NaN;

    const rLock = Math.abs(lock.S[0] - lock.A[0]);
    let allow = null;
    if (o.rated && o.rated.F > 0 && o.rated.r > 0 && rLock > 1e-9) {
      allow = { F: o.rated.F * o.rated.r / rLock, r: rLock, ok: Fdc <= o.rated.F * o.rated.r / rLock + 1e-9 };
    }

    let openCheck = null;
    const armOpen = Math.abs(wrap(open.th - lock.th)) / RAD;
    if (o.openCat > 0 && end === 'op') {
      const diff = armOpen - o.openCat;
      openCheck = { cat: o.openCat, calc: armOpen, diff, ok: Math.abs(diff) <= OPEN_TOL };
    }
    let hand = null;
    if (o.hand > 0) {
      const eCap = Math.max(open.S[1] - yDC, 1e-9);
      const eMax = handLimit(seq, yDC, o.k, o.hand, eCap);
      hand = { F: o.hand, ok: Fh[iMax] <= o.hand, eMax, eCap, Fmax: eMax == null ? null : o.k * eMax };
    }

    return {
      type, poses: seq, phi, F, Fh, delta, iDC: iD, iContact: iC, iMaxFh: iMax, end, contactAtOpen,
      beta: phi[n - 1],
      opReached: Math.abs(seq[n - 1].hUn - seq[0].hUn) / RAD,
      Fpeak: Fdc,
      Flock: F[n - 1],
      deltaLock: delta[n - 1],
      dropLock: lock.S[1] - yDC,
      FhMax: Fh[iMax], phiFhMax: phi[iMax],
      phiContact: iC >= 0 ? phi[iC] : null,
      armOpen, openCheck, hand,
      liftOpen: open.S[1] - lock.S[1],
      FLink: FL, RA, rLock, allow
    };
  }

  function sampleAt(res, phi) {
    const p = res.phi, n = p.length;
    if (phi <= p[0]) return { i: 0, t: 0 };
    if (phi >= p[n - 1]) return { i: n - 2, t: 1 };
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (p[m] <= phi) lo = m; else hi = m; }
    return { i: lo, t: (phi - p[lo]) / ((p[hi] - p[lo]) || 1) };
  }

  const EXAMPLES = {
    arm: { type: 'arm', P: { A: [0, 30], B: [1.6, 76.9], C: [-26.6, 41.1], D: [-41.6, 17.3], S: [70, 30], H: [-5.3, 216.8] }, k: 3000, e: 0.4, op: 80, rated: { F: 3000, r: 40 }, openCat: 75, hand: 100 },
    base: { type: 'base', P: { A: [0, 30], B: [-3.3, 41.4], C: [-23.4, 37.1], D: [-39.5, 32.3], S: [70, 30], H: [-160.1, 37.8] }, k: 2000, e: 0.3, op: 65, rated: { F: 1500, r: 40 }, openCat: 65, hand: 100 }
  };

  return { RAD, OPEN_TOL, analyze, sampleAt, circles, EXAMPLES };
});
