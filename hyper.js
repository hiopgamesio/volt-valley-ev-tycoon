(() => {
  'use strict';
  const V = window.__VV; if (!V) return;
  const S = V.state, $ = V.$, M = V.formatMoney, KEY = 'voltValleyHyperV2', CYCLE = 30;
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const pick = (a) => a[Math.floor(Math.random() * a.length)];

  const BASE = [
    { id: 'mall', name: 'Grand Mall', icon: '🏬', zone: 'Retail core', foot: 920, inc: 185, price: 4200, rent: 520, lv: 1, col: '#6bb9b2' },
    { id: 'office', name: 'Business Park', icon: '🏙️', zone: 'Business district', foot: 680, inc: 142, price: 3100, rent: 420, lchoco install gh.v: 1, col: '#547d83' },
    { id: 'homes', name: 'Greenview Homes', icon: '🏡', zone: 'Residential', foot: 430, inc: 105, price: 2300, rent: 300, lv: 1, col: '#c98269' },
    { id: 'hotel', name: 'Skyline Hotels', icon: '🏨', zone: 'Hospitality', foot: 590, inc: 155, pgit config --global user.name "hiren14"rice: 3900, rent: 460, lv: 2, col: '#8a79b8' },
    { id: 'university', name: 'University Quarter', icon: '🎓', zone: 'Education', foot: 510, inc: 128, price: 3400, rent: 390, lv: 2, col: '#b9893f' },
    { id: 'station', name: 'Metro Square', icon: '🚉', zone: 'Transit', foot: 780, inc: 195, price: 5100, rent: 610, lv: 3, col: '#4f8fc2' },
    { id: 'waterfront', name: 'Waterfront', icon: '🌆', zone: 'Leisure', foot: 720, inc: 178, price: 4700, rent: 550, lv: 3, col: '#3fa7a0' },
    { id: 'stadium', name: 'Metro Stadium', icon: '🏟️', zone: 'Entertainment', foot: 860, inc: 210, price: 5900, rent: 690, lv: 4, col: '#c0564f' },
    { id: 'airport', name: 'Airport Link', icon: '✈️', zone: 'Transport hub', foot: 1100, inc: 240, price: 6800, rent: 780, lv: 5, col: '#6f8fb0' }
  ];
  let PLOTS = BASE, PL = {};
  const BOSSES = {
    dana: { n: 'Dana Ortiz', co: 'CityCab Fleet', ic: '🚕', line: 'My cabs run dry fast. Keep them moving.' },
    marco: { n: 'Marco Silva', co: 'SwiftParcel', ic: '📦', line: 'Vans on a clock. Every minute costs me.' },
    chen: { n: 'Ms. Chen', co: 'Grand Mall Mgmt', ic: '🛍️', loc: 'mall', line: 'Shoppers expect a flawless experience.' },
    reyes: { n: 'Mayor Reyes', co: 'City Hall', ic: '🏛️', lvl: 3, line: 'Show the city a clean, reliable network.' },
    lena: { n: 'Lena Park', co: 'Campus Mobility', ic: '🎓', loc: 'university', line: 'Students need cheap, constant charging.' },
    rex: { n: 'Rex Dunn', co: 'Stadium Events', ic: '🏟️', loc: 'stadium', line: 'Game night means thousands of cars.' },
    sky: { n: 'Capt. Okafor', co: 'SkyLink Airport', ic: '✈️', loc: 'airport', line: 'Travelers do not wait. Neither do I.' }
  };
  const RANKS = [[0, 'Local Startup'], [60, 'City Operator'], [200, 'Regional Player'], [500, 'National Network'], [1100, 'Global Tycoon']];
  const LOANS = [
    { id: 's', name: 'Starter loan', amt: 1000, rate: .08, n: 12, cr: 0 },
    { id: 'm', name: 'Growth loan', amt: 5000, rate: .11, n: 24, cr: 560 },
    { id: 'l', name: 'Expansion loan', amt: 20000, rate: .14, n: 36, cr: 640 },
    { id: 'x', name: 'Empire facility', amt: 75000, rate: .17, n: 48, cr: 720 }
  ];
  const COLORS = ['#ec6a57', '#68b9e8', '#e4c36e', '#d99cc6', '#dce6e2', '#8ca5a0'];

  const fresh = () => ({ locs: {}, bank: { loans: [], credit: 640, missed: 0 }, trust: {}, city: 0, openCities: [0], cities: {}, daily: { last: '', streak: 0 }, dm: null, boostT: 0, adCashT: 0, dblLevel: 0, xp: 0, done: 0, active: [], board: [], boardT: 0, earned: 0, cycleT: CYCLE, ev: 1, hist: [], nid: 1 });
  let H = fresh(), view = null, tab = 'map', sel = 'mall', lastCash = S.cash, lastT = performance.now(), pointerHeld = false, popups = [], uiT = 0;

  // ---------- helpers ----------
  const allCities = () => Object.assign({}, H.cities, { [H.city]: H.locs });
  const locTotal = () => Object.values(allCities()).reduce((a, o) => a + Object.keys(o).length, 0);
  const locCount = locTotal;
  const owns = (id) => Object.values(allCities()).some((o) => o[id]);
  const pm = (c) => Math.pow(1.6, c), im = (c) => Math.pow(1.5, c);
  const plotAt = (c, b) => Object.assign({}, b, { price: Math.round(b.price * pm(c)), rent: Math.round(b.rent * pm(c)), inc: Math.round(b.inc * im(c)), lv: c ? 1 : b.lv });
  const applyCity = () => { PLOTS = BASE.map((b) => plotAt(H.city, b)); PL = Object.fromEntries(PLOTS.map((p) => [p.id, p])); };
  const CN = ['Volt Valley', 'Harbor Bay', 'Sunset Desert', 'Alpine Heights', 'Neo Osaka', 'Nordic Fjord', 'Rio Verde', 'Metro Prime', 'Sahara Gate'];
  const CT = ['rgba(0,0,0,0)', 'rgba(40,110,190,.18)', 'rgba(230,150,60,.22)', 'rgba(190,225,255,.22)', 'rgba(255,120,170,.16)', 'rgba(120,190,255,.2)', 'rgba(60,200,120,.16)', 'rgba(120,90,200,.2)', 'rgba(235,190,90,.24)'];
  const CI = ['🏞️', '⚓', '🏜️', '🏔️', '🗼', '❄️', '🌴', '🌃', '🐪'];
  const cityName = (i = H.city) => CN[i] || `Megacity ${i - CN.length + 2}`;
  const cityCost = (i) => Math.round(12000 * Math.pow(1.7, i - 1)), cityLv = (i) => 5 + i;
  const debt = () => H.bank.loans.reduce((a, l) => a + l.left, 0);
  const limit = () => Math.max(0, Math.round((H.bank.credit - 300) * 70));
  const rateOf = (b) => clamp(b + (650 - H.bank.credit) * .0003, .05, .3);
  const rankIdx = () => RANKS.reduce((a, r, i) => (H.xp >= r[0] ? i : a), 0);
  const bossOn = (k) => { const b = BOSSES[k]; return b.loc ? owns(b.loc) : b.lvl ? S.level >= b.lvl : true; };
  const bossRank = (k) => Math.min(5, 1 + Math.floor((H.trust[k] || 0) / 25));
  const fareMult = () => (1 + .03 * locCount() + .02 * Object.keys(BOSSES).reduce((a, k) => a + (bossRank(k) - 1), 0) + .02 * rankIdx()) * (H.boostT > 0 ? 2 : 1);
  const gross = (p, l) => Math.round(p.inc * .8 * (.6 + .4 * l.lvl) * (.7 + S.reputation / 200) * (1 + .04 * locCount()) * (l.mgr ? 1.1 : 1));
  const rentOf = (p) => Math.round(p.rent * .18);
  const upkeep = (p, l) => Math.round(p.price * .004 * l.lvl);
  const net = (p, l) => gross(p, l) - upkeep(p, l) - (l.mode === 'rent' ? rentOf(p) : 0) - (l.mgr ? 10 : 0);
  const bayCost = (p, l) => Math.round(p.price * .3 * Math.pow(1.6, l.lvl - 1));
  const mgrCost = (p) => Math.round(250 + p.price * .05);
  const pending = () => Object.values(allCities()).reduce((a, o) => a + Object.values(o).reduce((b, l) => b + l.pending, 0), 0);
  const worth = () => Math.round(S.cash + pending() + Object.entries(allCities()).reduce((a, [c, o]) => a + Object.keys(o).reduce((b, k) => b + (o[k].mode === 'rent' ? 0 : BASE.find((x) => x.id === k).price * pm(+c)), 0), 0) - debt());
  const gain = (n) => { S.cash += n; lastCash = S.cash; };
  const spend = (n) => { S.cash -= n; lastCash = S.cash; };
  const need = (n) => V.showToast(`Need ${M(n - S.cash)} more`, '#ffd48a');
  const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  function save() { H.cities[H.city] = H.locs; H.ts = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(H)); } catch (_) { /* storage may be blocked */ } }
  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (d && typeof d === 'object') { H = Object.assign(fresh(), d); H.bank = Object.assign(fresh().bank, d.bank || {}); if (!Array.isArray(H.openCities)) H.openCities = [0]; H.cities = H.cities || {}; H.locs = H.cities[H.city] = H.cities[H.city] || H.locs || {}; }
    } catch (_) { H = fresh(); }
    applyCity(); lastCash = S.cash; offline();
  }

  // Locations keep earning at quarter speed while the game is closed (max 1 hour).
  function offline() {
    const away = Math.min(3600, (Date.now() - (H.ts || Date.now())) / 1000);
    if (away < 60) return;
    const cyc = Math.floor(away / CYCLE * .25); let tot = 0;
    for (const [c, o] of Object.entries(allCities())) for (const [k, l] of Object.entries(o)) {
      const p = plotAt(+c, BASE.find((x) => x.id === k)), n = Math.max(0, net(p, l)) * cyc; l.pending += n; tot += n;
    }
    if (tot >= 1) setTimeout(() => V.showToast(`Welcome back! Locations earned ${M(tot)} while you were away`, '#9be7ff'), 1600);
  }
  function saveAll(flash) {
    V.saveGame(); save();
    if (flash) { const b = $('saveBtn'); b.textContent = '✓'; setTimeout(() => { b.textContent = '💾'; }, 1200); }
  }
  setInterval(() => { if (S.started) saveAll(false); }, 15000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveAll(false); });
  window.addEventListener('beforeunload', () => saveAll(false));

  // ---------- locations ----------
  function acquire(id, kind) {
    const p = PL[id]; if (!p || H.locs[id]) return;
    if (S.level < p.lv) { V.showToast(`Unlocks at company level ${p.lv}`, '#ffd48a'); return; }
    startG();
    let cost = kind === 'rent' ? p.rent : kind === 'buy' ? p.price : Math.round(p.price * .2);
    if (S.cash < cost) return need(cost);
    if (kind === 'bank') {
      const fin = p.price - cost;
      if (H.bank.credit < 560) { V.showToast('Credit score too low for a mortgage (need 560)', '#ffb38f'); return; }
      if (debt() + fin > limit()) { V.showToast(`Bank limit reached (${M(limit())} total debt)`, '#ffb38f'); return; }
      const r = rateOf(.09), n = 36, tot = Math.ceil(fin * (1 + r));
      H.bank.loans.push({ id: H.nid++, name: `${p.name} mortgage`, left: tot, pay: Math.ceil(tot / n), n, plot: id });
    }
    spend(cost);
    H.locs[id] = { mode: kind === 'rent' ? 'rent' : kind === 'buy' ? 'own' : 'bank', lvl: 1, pending: 0, mgr: false };
    V.showToast(kind === 'bank' ? `${p.name} financed! Bank deducts installments each cycle.` : `${p.name} is yours!`, '#d7ff8e');
    done();
  }
  function act(a, id) {
    const p = PL[id], l = H.locs[id];
    if (a === 'visit') return setView(id);
    if (a === 'rent' || a === 'buy' || a === 'bank') return acquire(id, a);
    if (!l) return;
    if (a === 'collect') { if (l.pending < 1) return V.showToast('Nothing to collect yet', '#b6d5c8'); const n = Math.floor(l.pending); gain(n); l.pending = 0; V.showToast(`+${M(n)} collected`, '#d7ff8e'); }
    if (a === 'bays') { if (l.lvl >= 5) return; const c = bayCost(p, l); if (S.cash < c) return need(c); spend(c); l.lvl++; V.showToast(`${p.name} expanded to ${l.lvl + 1} bays!`, '#d7ff8e'); }
    if (a === 'mgr') { if (l.mgr) return; const c = mgrCost(p); if (S.cash < c) return need(c); spend(c); l.mgr = true; V.showToast('Manager hired. Earnings auto-collect!', '#d7ff8e'); }
    done();
  }
  function collectAll() { let n = 0; for (const o of Object.values(allCities())) for (const l of Object.values(o)) { n += Math.floor(l.pending); l.pending = 0; } if (n < 1) return V.showToast('Nothing to collect yet', '#b6d5c8'); gain(n); V.showToast(`+${M(n)} collected from all locations`, '#d7ff8e'); done(); }
  function done() { V.updateUI(); V.saveGame(); save(); renderAll(true); }

  // ---------- bank ----------
  function takeLoan(id) {
    const o = LOANS.find((x) => x.id === id); if (!o) return;
    if (H.bank.credit < o.cr) return V.showToast(`Credit score ${o.cr}+ required`, '#ffb38f');
    if (debt() + o.amt > limit()) return V.showToast(`Bank limit reached (${M(limit())} total debt)`, '#ffb38f');
    startG();
    const r = rateOf(o.rate), tot = Math.ceil(o.amt * (1 + r));
    H.bank.loans.push({ id: H.nid++, name: o.name, left: tot, pay: Math.ceil(tot / o.n), n: o.n });
    gain(o.amt); V.showToast(`${M(o.amt)} deposited. Installments are automatic.`, '#d7ff8e'); done();
  }
  function payoff(id) {
    const i = H.bank.loans.findIndex((l) => l.id === id); if (i < 0) return;
    const l = H.bank.loans[i]; if (S.cash < l.left) return need(l.left);
    spend(l.left); H.bank.loans.splice(i, 1); H.bank.credit = Math.min(850, H.bank.credit + 12);
    V.showToast('Loan cleared! Credit score up.', '#d7ff8e'); done();
  }

  // ---------- billing cycle ----------
  function cycle() {
    const evm = H.ev; H.ev = 1; let inc = 0, bills = 0;
    for (const [cc, locs] of Object.entries(allCities())) for (const [k, l] of Object.entries(locs)) {
      const p = plotAt(+cc, BASE.find((x) => x.id === k)), g = Math.round(gross(p, l) * evm * (H.boostT > 0 ? 2 : 1)), c = upkeep(p, l) + (l.mode === 'rent' ? rentOf(p) : 0) + (l.mgr ? 10 : 0);
      l.pending = Math.max(0, l.pending + g - c); inc += g; bills += c;
      popups.push({ id: k, c: +cc, txt: `+${M(Math.max(0, g - c))}`, t: 0 });
      if (l.mgr && l.pending >= 1) { gain(Math.floor(l.pending)); l.pending = 0; }
    }
    const power = Math.round(V.cap() * 6 * (1 - Math.min(.6, S.upgrades.solar * .2))); spend(Math.min(S.cash, power)); bills += power;
    let missed = false;
    for (const l of [...H.bank.loans]) {
      const due = Math.min(l.pay, l.left);
      if (S.cash >= due) { spend(due); l.left -= due; bills += due; if (l.left <= .5) { H.bank.loans.splice(H.bank.loans.indexOf(l), 1); H.bank.credit = Math.min(850, H.bank.credit + 15); V.showToast(`${l.name} fully repaid!`, '#d7ff8e'); } }
      else { missed = true; l.left += Math.round(due * .05); H.bank.missed++; H.bank.credit = Math.max(300, H.bank.credit - 25); S.reputation = Math.max(20, S.reputation - 2); }
    }
    if (missed) V.showToast('Missed loan payment! Late fee added, credit score down.', '#ffb38f');
    else if (H.bank.loans.length) H.bank.credit = Math.min(850, H.bank.credit + 2);
    H.hist.push(Math.round(inc - bills)); H.hist = H.hist.slice(-12);
    if (!missed && locCount()) V.showToast(`Billing: +${M(inc)} income, -${M(bills)} bills`, inc >= bills ? '#d7ff8e' : '#ffd48a');
    if (Math.random() < .14) {
      const e = pick([[1.4, '🎉 City festival! Location income +40% next cycle'], [.75, '⛈ Storm outages: location income -25% next cycle'], [1.25, '📣 Viral post! Location income +25% next cycle']]);
      H.ev = e[0]; setTimeout(() => V.showToast(e[1], e[0] > 1 ? '#9be7ff' : '#ffb38f'), 2300);
    }
    H.cycleT = CYCLE; V.updateUI(); save();
  }

  // ---------- jobs ----------
  function mkJob(bk) {
    const r = bossRank(bk), sc = 1 + (S.level - 1) * .35 + r * .25, cap = V.cap();
    const t = pick(['serve', 'earn', 'rep', 'clear']);
    const j = { id: H.nid++, boss: bk, type: t, exp: 75 };
    if (t === 'serve') { j.goal = Math.round(6 * sc + cap); j.time = Math.round(j.goal * 6.5 + 15); j.cash = Math.round(j.goal * (70 + r * 8)); j.title = `Charge ${j.goal} cars`; }
    if (t === 'earn') { j.goal = Math.round(500 * Math.pow(sc, 1.3)); j.time = clamp(Math.round(j.goal / Math.max(1, V.ipm() / 60) * .9 + 20), 60, 300); j.cash = Math.round(j.goal * .35); j.title = `Earn ${M(j.goal)}`; }
    if (t === 'rep') { j.goal = Math.min(98, Math.max(Math.round(S.reputation) + 5, 78) + r); j.time = 70 + r * 15; j.cash = 250 + r * 120 + S.level * 80; j.title = `Reach ${j.goal}% reputation`; }
    if (t === 'clear') { j.goal = 40 + r * 10; j.time = Math.round(j.goal * 2.3); j.cash = 300 + r * 100 + S.level * 60; j.title = `Keep the queue clear for ${j.goal}s`; }
    j.trust = 8 + r * 2; j.xp = Math.round(10 * sc); return j;
  }
  function accept(id) {
    if (H.active.length >= 3 + (rankIdx() >= 2) + (rankIdx() >= 4)) return V.showToast('Too many active jobs. Finish one first.', '#ffd48a');
    const i = H.board.findIndex((j) => j.id === id); if (i < 0) return;
    const j = H.board.splice(i, 1)[0]; startG();
    j.left = j.time; j.acc = 0; j.prog = 0; j.b = { s: S.totalServed, e: H.earned }; H.active.push(j);
    V.showToast(`Job accepted: ${j.title}`, '#d7ff8e'); renderAll(true); save();
  }
  function finish(j, ok) {
    H.active.splice(H.active.indexOf(j), 1);
    const b = BOSSES[j.boss], before = bossRank(j.boss);
    if (ok) {
      gain(j.cash); H.trust[j.boss] = Math.min(100, (H.trust[j.boss] || 0) + j.trust); H.xp += j.xp; H.done++;
      V.showToast(`${b.n}: +${M(j.cash)} · trust up`, '#d7ff8e');
      if (bossRank(j.boss) > before) setTimeout(() => V.showToast(`${b.n} now rates you tier ${bossRank(j.boss)}! Bigger jobs, bonus income.`, '#9be7ff'), 2300);
    } else {
      S.reputation = Math.max(20, S.reputation - 3); H.trust[j.boss] = Math.max(0, (H.trust[j.boss] || 0) - 4);
      V.showToast(`Job failed for ${b.n}. Reputation -3`, '#ffb38f');
    }
    V.updateUI(); V.saveGame(); save(); renderAll(true);
  }
  function jobTick(dt) {
    for (const j of [...H.active]) {
      j.left -= dt;
      if (j.type === 'serve') j.prog = S.totalServed - j.b.s;
      else if (j.type === 'earn') j.prog = Math.floor(H.earned - j.b.e);
      else if (j.type === 'rep') j.prog = Math.floor(S.reputation);
      else { if (S.waiting <= 1) j.acc += dt; j.prog = Math.floor(j.acc); }
      if (j.prog >= j.goal) finish(j, true); else if (j.left <= 0) finish(j, false);
    }
    H.board = H.board.filter((j) => (j.exp -= dt) > 0);
    if (H.board.length < 5 && (H.boardT -= dt) <= 0) {
      const ks = Object.keys(BOSSES).filter(bossOn), k = pick(ks);
      if (!H.board.some((x) => x.boss === k)) H.board.push(mkJob(k));
      H.boardT = 7;
    }
  }

  // ---------- main tick ----------
  function step(dt) {
    if (S.cash > lastCash) H.earned += S.cash - lastCash; lastCash = S.cash;
    if ((H.cycleT -= dt) <= 0) cycle();
    jobTick(dt); ensureDM();
    H.boostT = Math.max(0, H.boostT - dt); H.adCashT = Math.max(0, H.adCashT - dt);
    for (const p of popups) p.t += dt; popups = popups.filter((p) => p.t < 2.2);
    if ((uiT -= dt) <= 0) { uiT = .5; renderAll(false); }
  }
  setInterval(() => {
    const now = performance.now(), dt = Math.min(.5, (now - lastT) / 1000); lastT = now;
    if (!S.paused && !S.levelComplete && S.started) step(dt);
  }, 250);

  // ---------- views ----------
  function setView(id) {
    view = id || null; $('gameRoot').classList.toggle('visiting', !!view);
    closeHub(); renderAll(true);
    if (view) { startG(); hudTick(); } else V.updateUI();
  }
  const actions = (id) => {
    const p = PL[id], l = H.locs[id], d = (a, t, c) => `<button data-do="${a}" data-id="${id}" class="${c || ''}">${t}</button>`;
    if (!l) {
      if (S.level < p.lv) return `<div class="lp-lock">🔒 Reach company level ${p.lv} to open this district (you are level ${S.level}). Complete milestones to level up.</div>`;
      const dn = Math.round(p.price * .2);
      return `<div class="lp-a">${d('rent', `RENT<small>${M(p.rent)} deposit · ${M(rentOf(p))}/cycle</small>`, S.cash < p.rent ? 'poor' : '')}${d('buy', `BUY CASH<small>${M(p.price)}</small>`, S.cash < p.price ? 'poor' : '')}${d('bank', `🏦 FINANCE<small>${M(dn)} down · bank pays the rest</small>`, S.cash < dn ? 'poor' : '')}</div>`;
    }
    const bc = bayCost(p, l);
    return `<div class="lp-a">${d('collect', `COLLECT<small>${M(l.pending)}</small>`, l.pending < 1 ? 'poor' : '')}${l.lvl < 5 ? d('bays', `ADD BAYS<small>${M(bc)} · lvl ${l.lvl}/5</small>`, S.cash < bc ? 'poor' : '') : '<button disabled>MAX BAYS</button>'}${l.mgr ? '<button disabled>MANAGER ✓</button>' : d('mgr', `HIRE MANAGER<small>${M(mgrCost(p))} · auto-collect</small>`, S.cash < mgrCost(p) ? 'poor' : '')}</div>`;
  };
  const modeTxt = (l) => !l ? 'FOR SALE' : l.mode === 'rent' ? 'LEASED' : l.mode === 'bank' ? 'FINANCED' : 'OWNED';
  const sig = {};
  const put = (id, html) => { const el = $(id); if (el && sig[id] !== html) { sig[id] = html; const sc = el.scrollTop; el.innerHTML = html; el.scrollTop = sc; } };

  function goalHTML() {
    const m = V.level(), served = Math.min(S.totalServed, m.goal), ok1 = S.totalServed >= m.goal, ok2 = m.needs(S);
    const aj = H.active[0], b = aj && BOSSES[aj.boss];
    return `<div class="mission-top"><span class="eyebrow">LEVEL ${S.level} GOAL</span><span class="tiny-count">+${M(m.reward)}</span></div><h1>${m.title}</h1>
<ul class="goal-list"><li class="${ok1 ? 'ok' : ''}"><i>${ok1 ? '✓' : '○'}</i>Serve ${m.goal} drivers <b>${served}/${m.goal}</b></li><li class="${ok2 ? 'ok' : ''}"><i>${ok2 ? '✓' : '○'}</i>${m.req}</li></ul>
${aj ? `<div class="goal-job">${b.ic} <span>${aj.title}</span><b>${mmss(Math.max(0, aj.left))}</b></div><div class="progress-track"><span style="width:${clamp(aj.prog / aj.goal * 100, 0, 100)}%"></span></div>` : `<div class="goal-job idle">💼 Open <b>JOBS</b> for paid contracts</div>`}`;
  }
  function locBarHTML() {
    return `<button data-nav="world">📍 ${cityName()}</button><button data-view="" class="${!view ? 'on' : ''}">⚡ Main</button>` + PLOTS.map((p) => { const l = H.locs[p.id]; return `<button data-view="${p.id}" class="${view === p.id ? 'on' : ''} ${l ? 'own' : S.level < p.lv ? 'lock' : ''}">${p.icon} ${l ? '' : S.level < p.lv ? '🔒' : '＋'}</button>`; }).join('');
  }
  function locPanelHTML() {
    if (!view) return '';
    const p = PL[view], l = H.locs[view];
    const info = l ? `<div class="lp-s"><span>Net <b>${M(net(p, l))}</b>/cycle</span><span>📍 <b>${cityName()}</b></span><span>Bays <b>${l.lvl + 1}</b></span><span>Pending <b>${M(l.pending)}</b></span></div>` : `<div class="lp-s"><span>Est. <b>+${M(Math.round(p.inc * .8))}</b>/cycle</span><span><b>${p.foot}</b> drivers/day</span></div>`;
    return `<div class="lp-h"><b>${p.icon} ${p.name}</b><span class="tag ${l ? 'g' : 'a'}">${modeTxt(l)}</span><button data-view="" class="lp-back">← MAIN</button></div>${info}${actions(view)}`;
  }

  function hubHTML() {
    if (tab === 'world') return worldHTML();
    if (tab === 'daily') return dailyHTML();
    if (tab === 'map') {
      const p = PL[sel], l = H.locs[sel];
      const tiles = PLOTS.map((q) => { const o = H.locs[q.id]; return `<button class="plot-tile ${sel === q.id ? 'selected' : ''} ${o ? 'owned' : ''} ${S.level < q.lv ? 'locked' : ''}" data-sel="${q.id}"><span class="plot-icon">${q.icon}</span><span class="plot-name">${q.name}</span><span class="plot-meta">${o ? '⚡ ' + modeTxt(o) : S.level < q.lv ? '🔒 Level ' + q.lv : 'Available'}</span></button>`; }).join('');
      return `<div class="city-layout"><div class="city-grid">${tiles}</div><aside class="plot-details"><span class="eyebrow">${modeTxt(l)} · ${p.zone}</span><h3>${p.icon} ${p.name}</h3><div class="plot-metrics"><div><small>FOOTFALL / DAY</small><strong>${p.foot}</strong></div><div><small>${l ? 'NET / CYCLE' : 'EST. / CYCLE'}</small><strong>${M(l ? net(p, l) : Math.round(p.inc * .8))}</strong></div><div><small>LAND PRICE</small><strong>${M(p.price)}</strong></div><div><small>OPENS AT</small><strong>LEVEL ${p.lv}</strong></div></div><button class="primary-button compact-button wide" data-do="visit" data-id="${sel}">👁 VISIT LOCATION</button>${actions(sel)}</aside></div><div class="management-foot"><span>Network bonus: <b>+${Math.round((fareMult() - 1) * 100)}%</b> fares from ${locCount()} locations, boss ranks &amp; network rank. Billing every 30s.</span><button class="primary-button compact-button" data-do="all">COLLECT ALL <b>${M(pending())}</b></button></div>`;
    }
    if (tab === 'jobs') {
      const ri = rankIdx(), nxt = RANKS[ri + 1], base = RANKS[ri][0], pct = nxt ? (H.xp - base) / (nxt[0] - base) * 100 : 100, maxA = 3 + (ri >= 2) + (ri >= 4);
      const bosses = Object.keys(BOSSES).map((k) => { const b = BOSSES[k], on = bossOn(k); return `<div class="boss ${on ? '' : 'off'}"><span class="bi">${b.ic}</span><div><b>${b.n}</b><small>${on ? `${b.co} · tier ${bossRank(k)}/5` : b.loc ? '🔒 Own ' + PL[b.loc].name : '🔒 Company level ' + b.lvl}</small><div class="mini"><span style="width:${(H.trust[k] || 0)}%"></span></div></div></div>`; }).join('');
      const act = H.active.map((j) => `<div class="job act"><div class="jh"><b>${BOSSES[j.boss].ic} ${j.title}</b><span>${mmss(Math.max(0, j.left))}</span></div><div class="mini big"><span style="width:${clamp(j.prog / j.goal * 100, 0, 100)}%"></span></div><small>${j.prog}/${j.goal} · reward ${M(j.cash)} · fail = -3 rep</small></div>`).join('') || '<p class="empty">No active jobs. Accept one below.</p>';
      const off = H.board.map((j) => `<div class="job"><div class="jh"><b>${BOSSES[j.boss].ic} ${j.title}</b><span>${mmss(j.time)} limit</span></div><small>"${BOSSES[j.boss].line}" · ${BOSSES[j.boss].n}</small><div class="jr"><span>💰 ${M(j.cash)} · ⭐ trust +${j.trust} · XP ${j.xp}</span><button data-job="${j.id}">ACCEPT</button></div></div>`).join('') || '<p class="empty">New offers arriving...</p>';
      return `<div class="rankbar"><div><small>NETWORK RANK</small><strong>${RANKS[ri][1]}</strong></div><div class="mini big grow"><span style="width:${pct}%"></span></div><small>${H.xp} XP${nxt ? ' / ' + nxt[0] : ' MAX'} · ${H.done} jobs done</small></div><h4>Your bosses</h4><div class="bosses">${bosses}</div><h4>Active jobs (${H.active.length}/${maxA})</h4>${act}<h4>Offers</h4>${off}`;
    }
    const bk = H.bank, cr = bk.credit, due = bk.loans.reduce((a, l) => a + Math.min(l.pay, l.left), 0);
    const offers = LOANS.map((o) => { const r = rateOf(o.rate), tot = Math.ceil(o.amt * (1 + r)), lock = cr < o.cr; return `<div class="job"><div class="jh"><b>${o.name}</b><span>${M(o.amt)}</span></div><small>${(r * 100).toFixed(1)}% interest · ${o.n} cycles · ${M(Math.ceil(tot / o.n))} auto-deducted per cycle</small><div class="jr"><span>${lock ? '🔒 Credit ' + o.cr + '+' : 'Total repay ' + M(tot)}</span><button data-loan="${o.id}" ${lock ? 'disabled' : ''}>BORROW</button></div></div>`; }).join('');
    const mine = bk.loans.map((l) => `<div class="job act"><div class="jh"><b>${l.name}</b><span>${M(l.left)} left</span></div><small>${M(l.pay)} per cycle · ${Math.ceil(l.left / l.pay)} payments left</small><div class="jr"><span></span><button data-pay="${l.id}" class="${S.cash < l.left ? 'poor' : ''}">PAY OFF ${M(l.left)}</button></div></div>`).join('') || '<p class="empty">No loans. Borrowing early speeds up growth, but interest is real.</p>';
    return `<div class="plot-metrics four"><div><small>CASH</small><strong>${M(S.cash)}</strong></div><div><small>DEBT</small><strong>${M(debt())}</strong></div><div><small>NET WORTH</small><strong>${M(worth())}</strong></div><div><small>CREDIT SCORE</small><strong class="${cr < 560 ? 'bad' : ''}">${cr}</strong></div></div><div class="bill">⏱ Next billing in <b>${mmss(H.cycleT)}</b> · loans due <b>${M(due)}</b> · limit ${M(limit())}${bk.missed ? ` · missed ${bk.missed}` : ''}</div>${adBtn('cash', `🎬 WATCH AD · +${M(adCash())} CASH`, H.adCashT > 0 ? `Ready in ${mmss(H.adCashT)}` : 'One free bonus every 5 minutes')}<h4>Your loans &amp; mortgages</h4>${mine}<h4>Borrow</h4>${offers}`;
  }

  function renderAll(force) {
    if (force) Object.keys(sig).forEach((k) => delete sig[k]);
    put('goalCard', goalHTML()); put('locBar', locBarHTML());
    const lp = $('locPanel'); lp.hidden = !view; put('locPanel', locPanelHTML());
    if (!$('hubOverlay').hidden && !pointerHeld) {
      document.querySelectorAll('.hub-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.nav === tab));
      const T = { map: ['REAL ESTATE PORTFOLIO', 'Hyper City map', 'Tap a district, visit it, then rent, buy or finance it with the bank.'], jobs: ['CONTRACTS & RELATIONSHIPS', 'Jobs & bosses', 'Finish jobs to earn cash, trust and a bigger network.'], bank: ['FINANCE', 'City Bank', 'Loans and mortgages are deducted automatically every 30s.'], world: ['GLOBAL EXPANSION', 'World map', 'Every city is a fresh market with higher prices and bigger income. There is always a next one.'], daily: ['COME BACK DAILY', 'Rewards & missions', 'Claim your streak, finish missions and power up with boosts.'] }[tab];
      $('hubEye').textContent = T[0]; $('hubTitle').textContent = T[1]; $('hubSub').textContent = T[2];
      put('hubBody', hubHTML());
    }
    const gb = $('giftBtn'), bb = $('boostBtn'); gb.classList.toggle('ready', !dClaimed()); bb.textContent = H.boostT > 0 ? `⚡ ${mmss(H.boostT)}` : '⚡ x2'; bb.classList.toggle('ready', H.boostT > 0);
    const ov = !$('levelOverlay').hidden, ab = $('adDouble'); ab.hidden = !ov || H.dblLevel === S.level; if (ov) ab.textContent = `🎬 WATCH AD · +${M(V.level().reward)} MORE`;
    const free = H.board.length && H.active.length < 3 + (rankIdx() >= 2) + (rankIdx() >= 4);
    $('jobDot').hidden = !free; $('bankDot').hidden = !(H.bank.loans.length && H.cycleT < 8 && S.cash < H.bank.loans.reduce((a, l) => a + Math.min(l.pay, l.left), 0));
  }

  // ---------- bottom HUD follows the visited location ----------
  const phase = (t, i) => (t * .07 + i * .31) % 1;
  function hudTick() {
    if (!view) return;
    const l = H.locs[view], n = l ? Math.min(7, l.lvl + 1) : 2, t = performance.now() / 1000;
    let act = 0, wait = 0;
    if (l) for (let i = 0; i < n; i++) { const ph = phase(t, i); if (ph < .78) act++; else if (ph < .9) wait++; }
    $('capacityValue').textContent = `${act} / ${n}`; $('queueValue').textContent = String(wait);
  }
  setInterval(hudTick, 200);
  // Visible play area on portrait phones = space above the bottom UI cluster, so bays never hide behind panels.
  let safe = 0;
  function measure() {
    const W = innerWidth, Hh = innerHeight, land = W > Hh && Hh <= 600 && W <= 1100;
    if (!land && !(W < 740 && Hh > W)) { safe = Hh; return; }
    const els = land ? [document.querySelector('.build-dock'), document.querySelector('.bottom-hud')] : [$('locBar'), $('locPanel'), document.querySelector('.build-dock')];
    let top = Hh;
    for (const el of els) {
      if (!el || el.hidden) continue; const cs = getComputedStyle(el); if (cs.display === 'none') continue;
      const r = el.getBoundingClientRect(); if (r.height > 0) top = Math.min(top, r.top);
    }
    safe = clamp(top - 6, Hh * .5, Hh);
  }
  setInterval(measure, 300); window.addEventListener('resize', measure);

  // ---------- 3D-ish location scene ----------
  function drawLocation(w, h) {
    if (!view) return false;
    const c = V.ctx, p = PL[view], l = H.locs[view], t = performance.now() / 1000, m = w < 740;
    V.drawBackground(w, h); c.fillStyle = CT[H.city % CT.length]; c.fillRect(0, 0, w, h);
    const land = innerWidth > innerHeight && innerHeight <= 600 && innerWidth <= 1100, s = Math.min((land ? w - 270 : w) / (m ? 430 : 780), h / 560, 1.2), cx = land ? (w - 270) / 2 : w * (m ? .5 : .46), by = h * (m ? .41 : .43);
    V.polygon(c, [[cx - 310 * s, h * .55], [cx + 310 * s, h * .55], [cx + 350 * s, h * .87], [cx - 350 * s, h * .87]], '#a9b89a', 'rgba(38,72,57,.35)');
    V.polygon(c, [[cx - 290 * s, h * .57], [cx + 290 * s, h * .57], [cx + 325 * s, h * .85], [cx - 325 * s, h * .85]], '#6d8a76');
    const bw = 300 * s, bh = 150 * s;
    c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.ellipse(cx, by + bh / 2 + 8 * s, bw * .6, 14 * s, 0, 0, 7); c.fill();
    V.roundedRect(c, cx - bw / 2, by - bh / 2, bw, bh, 10 * s, '#e3e9da', '#6f8f84');
    V.roundedRect(c, cx - bw / 2 - 10 * s, by - bh / 2 - 16 * s, bw + 20 * s, 22 * s, 6 * s, p.col);
    for (let i = 0; i < 5; i++) V.roundedRect(c, cx - bw / 2 + 14 * s + i * 56 * s, by + 28 * s, 40 * s, 30 * s, 4 * s, '#9cd5d0');
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `${58 * s}px system-ui`; c.fillText(p.icon, cx, by - 14 * s); c.textBaseline = 'alphabetic';
    V.roundedRect(c, cx - 120 * s, by - bh / 2 - 56 * s, 240 * s, 30 * s, 9 * s, 'rgba(14,42,38,.9)');
    c.fillStyle = '#e9f7dc'; c.font = `bold ${Math.max(9, 14 * s)}px system-ui`; c.fillText(p.name.toUpperCase(), cx, by - bh / 2 - 36 * s);
    const n = l ? Math.min(7, l.lvl + 1) : 2, gap = Math.min(100 * s, 560 * s / n), x0 = cx - (n - 1) * gap / 2, y = h * (m ? .57 : .68);
    for (let i = 0; i < n; i++) {
      const x = x0 + i * gap, ph = phase(t, i), on = l && ph < .78, arr = Math.min(1, ph * 8);
      c.globalAlpha = l ? 1 : .35; c.strokeStyle = 'rgba(230,242,210,.58)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(x - 28 * s, y + 35 * s); c.lineTo(x - 20 * s, y + 88 * s); c.moveTo(x + 29 * s, y + 35 * s); c.lineTo(x + 37 * s, y + 88 * s); c.stroke();
      V.drawCharger(x + 27 * s, y + 2 * s, s * .85, i >= 2, !!on);
      if (on) { V.drawCar(x - 4 * s, y + 46 * s + (1 - arr) * 14, s * .78, COLORS[(i + view.length) % 6], i % 3 === 0, 0, arr); V.roundedRect(c, x - 24 * s, y + 18 * s, 47 * s, 5 * s, 3 * s, 'rgba(12,35,35,.55)'); V.roundedRect(c, x - 24 * s, y + 18 * s, 47 * s * (ph / .78), 5 * s, 3 * s, '#c6f17c'); }
    }
    c.globalAlpha = 1;
    if (l && l.mgr) V.drawWorker(cx + Math.sin(t * 1.2) * 130 * s, y + 80 * s, s * .9, 0, '#e6bd70');
    const col = l ? '#c7f36a' : '#ffcf7c', lab = modeTxt(l);
    const ly = by + bh / 2 + 22 * s; V.roundedRect(c, cx - 62 * s, ly - 2 * s, 124 * s, 24 * s, 8 * s, 'rgba(14,42,38,.88)'); c.fillStyle = col; c.font = `bold ${Math.max(9, 12 * s)}px system-ui`; c.fillText(lab, cx, ly + 15 * s);
    for (const pp of popups) if (pp.id === view && pp.c === H.city) { c.globalAlpha = 1 - pp.t / 2.2; c.fillStyle = '#d7ff8e'; c.font = `bold ${Math.max(12, 18 * s)}px system-ui`; c.fillText(pp.txt, cx + 150 * s, by - pp.t * 28 * s); c.globalAlpha = 1; }
    return true;
  }


  // ---------- menus freeze the game + Poki SDK-safe ads ----------
  let adBusy = false, locks = 0, pausedByMe = false, wantStart = false, sheetFn = null;
  const sdk = () => window.PokiSDK;
  const DEV = ['', 'localhost', '127.0.0.1'].includes(location.hostname);
  const startG = () => { if (locks) wantStart = true; else startG(); };
  function lock() { if (++locks === 1 && !S.paused) { pausedByMe = true; S.paused = true; V.stop(); } }
  async function unlock(skipAd) {
    if (--locks > 0) return; locks = 0;
    if (!pausedByMe) return; pausedByMe = false; S.paused = false; lastT = performance.now(); V.lastFrame();
    if (wantStart) { wantStart = false; if (!S.started) startG(); }
    if (!skipAd) await commercial();
    if (!S.paused && S.started && !S.levelComplete && !locks && !adBusy) V.play();
  }
  function openHub() { if (adBusy || !$('hubOverlay').hidden) return; $('hubOverlay').hidden = false; lock(); }
  function closeHub() { if ($('hubOverlay').hidden) return; $('hubOverlay').hidden = true; unlock(false); }
  // Poki: no SDK events may fire during an ad; gameplayStop before, gameplayStart after.
  async function withAd(run) {
    if (adBusy) return false; adBusy = true;
    const wasPlaying = V.playing(), was = S.paused; S.paused = true; if (wasPlaying) V.stop();
    let ok = false; try { ok = await run(); } catch (_) { ok = false; }
    S.paused = was; adBusy = false; lastT = performance.now(); V.lastFrame(); if (wasPlaying) V.play();
    return ok;
  }
  // Commercial break: only when leaving a menu/pause back into gameplay. Poki decides how often it really shows.
  async function commercial() {
    const s = sdk(); if (!S.started || adBusy || !s || typeof s.commercialBreak !== 'function') return;
    await withAd(() => s.commercialBreak());
  }
  // Rewarded break: only from a player tap. No reward unless the ad finished (also when blocked).
  async function rewarded(grant) {
    const s = sdk();
    if (!s || typeof s.rewardedBreak !== 'function') { if (DEV) { grant(); return true; } V.showToast('Ads are not available right now', '#ffd48a'); return false; }
    const ok = await withAd(() => s.rewardedBreak());
    if (ok) grant(); else V.showToast('No reward: the ad was not completed', '#ffd48a');
    return ok;
  }
  // Reward prompt with a bigger green standard button above the amber 🎬 reward button.
  function askAd(title, text, fn) {
    if (adBusy || !$('adSheet').hidden) return;
    $('adTitle').textContent = title; $('adText').textContent = text; sheetFn = fn; $('adSheet').hidden = false; lock();
  }
  function closeSheet(skip) { if ($('adSheet').hidden) return; $('adSheet').hidden = true; sheetFn = null; unlock(skip); }
  const adCash = () => Math.round(400 + S.level * 300);
  const adBtn = (k, label, sub) => `<div class="adrow"><button class="ad-btn ${k === 'cash' && H.adCashT > 0 ? 'poor' : ''}" data-ad="${k}">${label}</button><small>${sub}</small></div>`;
  const boost = (s) => { H.boostT = Math.min(900, H.boostT + s); };
  function doAd(k) {
    if (k === 'boost') return askAd('2x income', 'Double fares and location income for 2 minutes.', () => { boost(120); V.showToast('2x income for 2 minutes!', '#9be7ff'); done(); });
    if (k === 'cash') { if (H.adCashT > 0) return V.showToast(`Bonus ready in ${mmss(H.adCashT)}`, '#ffd48a'); return askAd('Bonus cash', `Get ${M(adCash())} cash right now.`, () => { gain(adCash()); H.adCashT = 300; V.showToast(`+${M(adCash())} bonus cash!`, '#d7ff8e'); done(); }); }
    if (k === 'lvl') { if (H.dblLevel === S.level) return; return rewarded(() => { H.dblLevel = S.level; gain(V.level().reward); V.showToast(`Bonus doubled! +${M(V.level().reward)}`, '#d7ff8e'); done(); }); }
  }

  // ---------- daily reward & missions ----------
  const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const yday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return day(d); };
  const DM = [1, 1.3, 1.6, 2, 2.5, 3, 5];
  const dayAmt = (i) => Math.round(300 * (1 + (S.level - 1) * .5 + locTotal() * .1) * DM[i]);
  const dClaimed = () => H.daily.last === day();
  const dCur = () => dClaimed() ? (H.daily.streak - 1) % 7 : (H.daily.last === yday() ? H.daily.streak % 7 : 0);
  function claimDaily(dbl) {
    if (dClaimed()) return;
    const ns = H.daily.last === yday() ? H.daily.streak + 1 : 1, i = (ns - 1) % 7, amt = dayAmt(i) * (dbl ? 2 : 1);
    H.daily = { last: day(), streak: ns }; gain(amt); startG();
    if (i === 2) boost(120); if (i === 6) boost(300);
    V.showToast(`Day ${ns} reward: +${M(amt)}${i === 2 || i === 6 ? ' + income boost' : ''}`, '#d7ff8e'); done();
  }
  function ensureDM() {
    const t = day(); if (H.dm && H.dm.day === t) return; const L = S.level;
    H.dm = { day: t, list: [
      { k: 'serve', txt: 'Charge cars', goal: 12 + L * 4, b: S.totalServed, rew: 250 + L * 120, claimed: false },
      { k: 'jobs', txt: 'Finish jobs', goal: 2, b: H.done, rew: 350 + L * 150, claimed: false },
      { k: 'earn', txt: 'Earn cash', goal: Math.round(500 * Math.pow(1.3, L)), b: H.earned, rew: 300 + L * 130, claimed: false }] };
  }
  const dmProg = (m) => m.k === 'serve' ? S.totalServed - m.b : m.k === 'jobs' ? H.done - m.b : Math.floor(H.earned - m.b);
  function dailyHTML() {
    ensureDM(); const cur = dCur(), cl = dClaimed();
    const days = DM.map((_, i) => `<div class="day ${i < cur || (cl && i === cur) ? 'got' : i === cur ? 'now' : ''}"><small>DAY ${i + 1}</small><b>${M(dayAmt(i))}</b>${i === 2 || i === 6 ? '<em>⚡ boost</em>' : ''}</div>`).join('');
    const ms = H.dm.list.map((m, i) => { const p = Math.min(m.goal, dmProg(m)), ok = p >= m.goal; return `<div class="job ${ok ? 'act' : ''}"><div class="jh"><b>${m.txt} · ${m.goal}</b><span>${M(m.rew)}</span></div><div class="mini big"><span style="width:${p / m.goal * 100}%"></span></div><div class="jr"><span>${p}/${m.goal}</span><button data-dm="${i}" ${ok && !m.claimed ? '' : 'disabled'}>${m.claimed ? 'CLAIMED' : 'CLAIM'}</button></div></div>`; }).join('');
    const amt = dayAmt(cur);
    return `<div class="daily7">${days}</div>${cl ? `<p class="empty">Reward claimed. Come back tomorrow to keep your streak (day ${H.daily.streak}).</p>` : `<div class="lp-a"><button data-claim="1">CLAIM DAY ${cur + 1}<small>${M(amt)}</small></button></div>${adBtn('x2', `🎬 WATCH AD · CLAIM ${M(amt * 2)}`, 'Double today’s reward')}`}<h4>Daily missions</h4>${ms}<h4>Boost</h4>${adBtn('boost', '🎬 WATCH AD · 2X INCOME', H.boostT > 0 ? `Active: ${mmss(H.boostT)} left` : 'Doubles fares and location income for 2 minutes')}`;
  }

  // ---------- world map (endless cities) ----------
  function travel(i) {
    H.cities[H.city] = H.locs; H.city = i; H.locs = H.cities[i] = H.cities[i] || {}; applyCity();
    view = null; sel = 'mall'; $('gameRoot').classList.remove('visiting'); tab = 'map';
    V.showToast(`Welcome to ${cityName()}!`, '#9be7ff'); V.updateUI(); V.saveGame(); save(); renderAll(true); 
  }
  function openCity(i) {
    if (S.level < cityLv(i)) return V.showToast(`Reach company level ${cityLv(i)} first`, '#ffd48a');
    if (S.cash < cityCost(i)) return need(cityCost(i));
    spend(cityCost(i)); H.openCities.push(i); startG(); travel(i);
  }
  function worldHTML() {
    const hi = Math.max(...H.openCities), tot = allCities();
    return `<div class="worldgrid">${Array.from({ length: hi + 3 }, (_, i) => {
      const open = H.openCities.includes(i), here = i === H.city, n = Object.keys(tot[i] || {}).length;
      const btn = here ? '<button disabled>YOU ARE HERE</button>' : open ? `<button data-travel="${i}">✈ TRAVEL</button>` : S.level < cityLv(i) ? `<button disabled>🔒 LEVEL ${cityLv(i)}</button>` : `<button data-open="${i}" class="${S.cash < cityCost(i) ? 'poor' : ''}">OPEN CITY · ${M(cityCost(i))}</button>`;
      return `<div class="city-card ${here ? 'here' : ''} ${open ? '' : 'off'}"><span class="ci">${CI[i % CI.length]}</span><b>${cityName(i)}</b><small>Income x${im(i).toFixed(1)} · Land x${pm(i).toFixed(1)}</small><small>${open ? n + ' / 9 locations' : 'New market'}</small>${btn}</div>`; }).join('')}</div><p class="empty">Each new city multiplies location income. Own more locations to meet the endless network goals.</p>`;
  }

  // ---------- events ----------
  document.addEventListener('pointerdown', () => { pointerHeld = true; }, true);
  document.addEventListener('pointerup', () => { pointerHeld = false; }, true);
  document.addEventListener('pointercancel', () => { pointerHeld = false; }, true);
  window.addEventListener('keydown', (e) => {
    if (locks > 0 && (e.key === 'Escape' || e.key === 'p' || e.key === 'P')) { e.stopPropagation(); e.preventDefault(); if (!$('adSheet').hidden) closeSheet(false); else closeHub(); }
  }, true);
  document.addEventListener('click', (e) => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.id === 'saveBtn') { saveAll(true); V.showToast('Game saved', '#d7ff8e'); return; }
    if (t.dataset.nav) { tab = t.dataset.nav; openHub(); renderAll(true); return; }
    if (t.id === 'hubClose') { closeHub(); return; }
    if (t.id === 'adNo') { closeSheet(false); return; }
    if (t.id === 'adYes') { const f = sheetFn; (async () => { const ok = await rewarded(() => f && f()); closeSheet(ok); })(); return; }
    if ('view' in t.dataset) { setView(t.dataset.view); return; }
    if (t.dataset.sel) { sel = t.dataset.sel; renderAll(true); return; }
    if (t.dataset.do) { if (t.dataset.do === 'all') collectAll(); else act(t.dataset.do, t.dataset.id); return; }
    if (t.dataset.claim) { claimDaily(false); return; }
    if (t.dataset.ad) { if (t.dataset.ad === 'x2') rewarded(() => claimDaily(true)); else doAd(t.dataset.ad); return; }
    if (t.dataset.dm) { const m = H.dm.list[+t.dataset.dm]; if (m && !m.claimed && dmProg(m) >= m.goal) { m.claimed = true; gain(m.rew); V.showToast(`Mission reward +${M(m.rew)}`, '#d7ff8e'); done(); } return; }
    if (t.dataset.travel) { travel(+t.dataset.travel); return; }
    if (t.dataset.open) { openCity(+t.dataset.open); return; }
    if (t.dataset.job) accept(+t.dataset.job);
    if (t.dataset.loan) takeLoan(t.dataset.loan);
    if (t.dataset.pay) payoff(+t.dataset.pay);
  });

  window.VVX = { safeH: () => safe || innerHeight, drawLocation, fareMult, locTotal, cityName, reset() { H = fresh(); applyCity(); ensureDM(); view = null; popups = []; try { localStorage.removeItem(KEY); } catch (_) { /* ignore */ } $('gameRoot').classList.remove('visiting'); lastCash = S.cash; renderAll(true); }, get view() { return view; } };

  load(); ensureDM();
  $('continueButton').addEventListener('click', () => setTimeout(commercial, 500));
  if (!H.board.length) for (let i = 0; i < 3; i++) { const k = pick(Object.keys(BOSSES).filter(bossOn)); if (!H.board.some((x) => x.boss === k)) H.board.push(mkJob(k)); }
  document.querySelectorAll('.property-divider,.property-card').forEach((n) => n.remove());
  renderAll(true);
  window.addEventListener('pagehide', () => saveAll(false));
})();
