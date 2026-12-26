(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const canvas = $('world');
  const ctx = canvas.getContext('2d', { alpha: false });
  const root = $('gameRoot');

  const PRICES = {
    charger: 250,
    fast: 480,
    solar: 360,
    battery: 520,
    cafe: 420,
    mechanic: 600
  };
  const ONE_TIME_UPGRADES = new Set(['battery', 'mechanic']);

  const UPGRADE_INFO = {
    charger: { name: 'Extra charger', short: 'Extra charging bay' },
    fast: { name: 'Ultra-fast unit', short: 'Ultra-fast charging' },
    solar: { name: 'Solar canopy', short: 'Solar-powered canopy' },
    battery: { name: 'Backup battery', short: 'Grid backup battery' },
    cafe: { name: 'Green café', short: 'Green café' },
    mechanic: { name: 'Service crew', short: 'Service crew' }
  };

  const LEVELS = [
    { title: 'Welcome to Volt Valley', text: 'Serve 4 drivers and build one extra charger.', goal: 4, reward: 350, needs: (s) => s.upgrades.charger >= 1, req: 'Build 1 extra charger' },
    { title: 'Highway hub unlocked', text: 'Serve 12 drivers and add a solar canopy.', goal: 12, reward: 650, needs: (s) => s.upgrades.solar >= 1, req: 'Install a solar canopy' },
    { title: 'City charging plaza', text: 'Serve 22 drivers. Add fast charging and a café.', goal: 22, reward: 1100, needs: (s) => s.upgrades.fast >= 1 && s.upgrades.cafe >= 1, req: 'Build fast charging + café' },
    { title: 'The green superhub', text: 'Serve 36 drivers and secure your power supply.', goal: 36, reward: 1800, needs: (s) => s.upgrades.battery >= 1 && s.upgrades.mechanic >= 1, req: 'Add battery + service crew' },
    { title: 'National network', text: 'Keep expanding your clean-energy empire.', goal: 54, reward: 2800, needs: (s) => s.upgrades.charger >= 3, req: 'Own 3 extra chargers' },
    { title: 'Global charge leader', text: 'Serve 75 drivers and keep your reputation high.', goal: 75, reward: 4200, needs: (s) => s.reputation >= 80, req: 'Reach 80% reputation' }
  ];

  const state = {
    cash: 850,
    level: 1,
    reputation: 72,
    totalServed: 0,
    co2Saved: 0,
    upgrades: { charger: 0, fast: 0, solar: 0, battery: 0, cafe: 0, mechanic: 0 },
    cars: [],
    waiting: 0,
    spawnTimer: 2.2,
    elapsed: 0,
    challengeTimer: 22,
    challenge: null,
    challengeCooldown: 0,
    challengePenaltyTimer: 0,
    paused: false,
    resuming: false,
    levelComplete: false,
    started: false,
    sdkLoaded: false,
    sdkPlaying: false,
    savedGame: false,
    toastTimer: 0,
    weather: 'CLEAR',
    lastSave: 0,
    introHint: true,
    gameSpeed: 1,
    properties: {},
    propertyPayoutTimer: 30,
    pendingEarnings: 0,
    revenueHistory: [],
    mainWorker: false,
    selectedPlot: "mall"
  };

  let viewW = window.innerWidth;
  let viewH = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  let lastFrame = 0;
  let toastText = '';
  let toastColor = '#e9fff2';
  let cloudShift = 0;
  let gameLoadedSent = false;
  let pointerDown = false;
  let touchLike = false;

  const safeSDK = (method, ...args) => {
    try {
      if (window.PokiSDK && typeof window.PokiSDK[method] === 'function') {
        return window.PokiSDK[method](...args);
      }
    } catch (_) { /* SDK failures must never block the game. */ }
    return undefined;
  };

  function startGameplay() {
    if (state.sdkPlaying) return;
    state.sdkPlaying = true;
    safeSDK('gameplayStart');
  }

  function stopGameplay() {
    if (!state.sdkPlaying) return;
    state.sdkPlaying = false;
    safeSDK('gameplayStop');
  }

  function markGameLoaded() {
    if (gameLoadedSent) return;
    gameLoadedSent = true;
    safeSDK('gameLoadingFinished');
  }

  function startGameFromInput() {
    if (state.started) return;
    state.started = true;
    state.introHint = false;
    startGameplay();
    updateUI();
    showToast('Your first drivers are on the way!', '#d8ff8b');
    saveGame();
  }

  const REPEAT = new Set(['charger','fast','solar','cafe']);
  function priceOf(key) { const n = state.upgrades[key] || 0; return Math.round(PRICES[key] * (REPEAT.has(key) ? Math.pow(1.3, n) : 1) / 5) * 5; }

  function getCapacity() {
    return Math.min(7, 2 + state.upgrades.charger + state.upgrades.fast);
  }

  function getActiveCars() {
    return state.cars.filter((car) => !car.leaving).length;
  }

  function getSessionLength() {
    const speed = Math.max(0.58, 1 - state.upgrades.fast * 0.12);
    const reputationBonus = Math.max(0, state.reputation - 70) * 0.002;
    return 15.5 * speed * (1 - reputationBonus);
  }

  function getCustomerValue(car) {
    let value = car.premium ? 84 : 58;
    value += state.upgrades.cafe * 12;
    value += state.upgrades.solar * 8;
    if (state.upgrades.fast > 0 && car.premium) value += 16;
    return Math.round(value * (0.88 + state.reputation / 600) * (window.VVX ? VVX.fareMult() : 1));
  }

  function getIncomePerMinute() {
    const avgValue = 58 + (state.upgrades.cafe ? 18 : 0) + (state.upgrades.fast ? 8 : 0);
    return Math.round((getCapacity() * avgValue * 60) / getSessionLength() + getPropertyIncome() * 2);
  }

  function getLevelData() {
    if (state.level <= LEVELS.length) return LEVELS[state.level - 1];
    // Endless: every level after the scripted ones is generated and gets harder.
    const n = state.level - LEVELS.length;
    const want = Math.min(60, 3 + n * 2);
    return { title: `Network era ${n}`, text: `Grow across cities. Serve ${75 + n * 35} drivers in total.`, goal: 75 + n * 35, reward: Math.round(4200 * Math.pow(1.22, n)),
      needs: () => !window.VVX || VVX.locTotal() >= want, req: `Own ${want} locations across all cities` };
  }

  function saveGame() {
    const snapshot = {
      cash: Math.floor(state.cash),
      level: state.level,
      reputation: state.reputation,
      totalServed: state.totalServed,
      co2Saved: state.co2Saved,
      levelComplete: state.levelComplete,
      upgrades: state.upgrades,
      properties: state.properties,
      pendingEarnings: state.pendingEarnings,
      revenueHistory: state.revenueHistory.slice(-12),
      mainWorker: state.mainWorker
    };
    try {
      localStorage.setItem('voltValleySaveV1', JSON.stringify(snapshot));
      state.savedGame = true;
    } catch (_) {
      state.savedGame = false;
    }
  }

  function loadGame() {
    try {
      const raw = localStorage.getItem('voltValleySaveV1');
      if (!raw) return;
      const data = JSON.parse(raw);
      if (!data || typeof data !== 'object') return;
      state.cash = clampNumber(data.cash, 0, 99999999, 850);
      state.level = Math.round(clampNumber(data.level, 1, 999, 1));
      state.reputation = Math.round(clampNumber(data.reputation, 0, 100, 72));
      state.totalServed = Math.round(clampNumber(data.totalServed, 0, 999999, 0));
      state.co2Saved = Math.round(clampNumber(data.co2Saved, 0, 9999999, 0));
      state.levelComplete = data.levelComplete === true;
      if (state.totalServed > 0) state.introHint = false;
      if (data.upgrades && typeof data.upgrades === 'object') {
        for (const key of Object.keys(state.upgrades)) {
          state.upgrades[key] = Math.round(clampNumber(data.upgrades[key], 0, 50, 0));
        }
      }
      if (data.properties && typeof data.properties === 'object') state.properties = data.properties;
      state.pendingEarnings = clampNumber(data.pendingEarnings, 0, 99999999, 0);
      state.revenueHistory = Array.isArray(data.revenueHistory) ? data.revenueHistory.slice(-12).map(v => clampNumber(v,0,9999999,0)) : [];
      state.mainWorker = data.mainWorker === true;
      state.savedGame = true;
    } catch (_) {
      state.savedGame = false;
    }
  }

  function clampNumber(value, min, max, fallback) {
    const n = Number(value);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
  }

  function showToast(message, color = '#e9fff2') {
    toastText = message;
    toastColor = color;
    state.toastTimer = 2.1;
    const el = $('toast');
    el.textContent = message;
    el.style.color = color;
    el.classList.add('show');
  }

  function hideToast() {
    $('toast').classList.remove('show');
  }

  function formatMoney(value) {
    const n = Math.floor(value);
    if (n >= 1000000) return '$' + (n / 1000000).toFixed(1) + 'm';
    if (n >= 10000) return '$' + (n / 1000).toFixed(1) + 'k';
    return '$' + n.toLocaleString('en-US');
  }

  function addCar() {
    const capacity = getCapacity();
    if (getActiveCars() >= capacity) {
      state.waiting = Math.min(8, state.waiting + 1);
      if (state.waiting >= 3) state.reputation = Math.max(25, state.reputation - 0.25);
      return;
    }
    const occupiedSlots = new Set(state.cars.filter((entry) => !entry.leaving).map((entry) => entry.slot));
    let nextSlot = 0;
    while (occupiedSlots.has(nextSlot)) nextSlot += 1;
    const car = {
      id: Math.random().toString(36).slice(2),
      premium: Math.random() < (state.upgrades.fast ? 0.48 : 0.22),
      color: ['#ec6a57', '#68b9e8', '#e4c36e', '#d99cc6', '#dce6e2', '#8ca5a0'][Math.floor(Math.random() * 6)],
      progress: 0,
      duration: getSessionLength() * (0.84 + Math.random() * 0.32),
      arrival: 0,
      leaving: false,
      slot: nextSlot
    };
    state.cars.push(car);
  }

  function completeCar(car) {
    if (car._x) { burst(car._x, car._y, '⚡ Full!'); beep(660, 990); }
    const reward = getCustomerValue(car);
    state.cash += reward;
    state.totalServed += 1;
    state.co2Saved += 24;
    state.reputation = Math.min(100, state.reputation + 0.65);
    car.leaving = true;
    car.leaveTimer = 1.3;
    showToast(`+$${reward} · driver charged`, '#d7ff8e');
    if (state.waiting > 0) {
      state.waiting -= 1;
      window.setTimeout(() => {
        if (!state.paused && !state.levelComplete && state.cars.filter((c) => !c.leaving).length < getCapacity()) addCar();
      }, 350);
    }
    checkMilestone();
    saveGame();
  }

  function checkMilestone() {
    const mission = getLevelData();
    if (state.totalServed >= mission.goal && mission.needs(state) && !state.levelComplete) {
      state.levelComplete = true;
      stopGameplay();
      state.cash += mission.reward;
      $('levelOverlayTitle').textContent = state.level === 1 ? 'Your first hub is thriving!' : mission.title;
      $('levelOverlayText').textContent = `You served ${state.totalServed} drivers and earned the road's trust. A bigger network is ready.`;
      $('levelOverlayReward').textContent = `+$${mission.reward.toLocaleString('en-US')} BONUS`;
      $('levelOverlay').hidden = false;
      updateUI();
      showToast('Milestone complete!', '#d7ff8e');
      saveGame();
    }
  }

  function nextLevel() {
    $('levelOverlay').hidden = true;
    state.level += 1;
    state.levelComplete = false;
    state.reputation = Math.min(100, state.reputation + 4);
    state.challengeTimer = 14;
    state.started = true;
    $('stationName').textContent = getStationName();
    showToast(`Area expanded · ${getRegionName()}`, '#d7ff8e');
    startGameplay();
    saveGame();
    updateUI();
  }

  function getRegionName() {
    if (window.VVX && VVX.cityName) return VVX.cityName().toUpperCase();
    const names = ['VALLEY ROAD', 'SUNRISE HIGHWAY', 'CITY GREENWAY', 'ECO MEGAPARK', 'COASTAL NETWORK', 'NATIONAL GRID'];
    return names[Math.min(state.level - 1, names.length - 1)];
  }

  function getStationName() {
    return `${getRegionName()} · STATION ${String(state.level).padStart(2, '0')}`;
  }

  function buyUpgrade(key) {
    startGameFromInput();
    if (state.paused || state.levelComplete || state.challenge) return;
    const price = priceOf(key);
    if (!price || !Object.prototype.hasOwnProperty.call(state.upgrades, key)) return;
    if (ONE_TIME_UPGRADES.has(key) && state.upgrades[key] >= 1) {
      showToast(`${UPGRADE_INFO[key].name} already installed`, '#b6d5c8');
      return;
    }
    if ((key === 'charger' || key === 'fast') && getCapacity() >= 7) {
      showToast('All charging bays are full', '#b6d5c8');
      return;
    }
    if (state.cash < price) {
      showToast(`Need ${formatMoney(price - state.cash)} more`, '#ffd48a');
      return;
    }
    state.cash -= price;
    state.upgrades[key] += 1;
    if (key === 'charger') showToast('New charging bay built!', '#d7ff8e');
    else if (key === 'fast') showToast('Ultra-fast charging online!', '#9be7ff');
    else if (key === 'solar') showToast('Solar power is flowing!', '#ffe49b');
    else if (key === 'battery') showToast('Backup power secured!', '#9be7ff');
    else if (key === 'cafe') showToast('The Green Café is open!', '#ffd2a1');
    else if (key === 'mechanic') showToast('Your service crew is ready!', '#d8d0ff');
    updateUI();
    checkMilestone();
    saveGame();
  }

  const PROPERTY_SITES = {
    mall: { name: 'Shopping mall', buy: 4200, deposit: 520, rent: 95, income: 185, footfall: 'Very high footfall', icon: '🏬' },
    office: { name: 'Business district', buy: 3100, deposit: 420, rent: 72, income: 142, footfall: 'Weekday commuters', icon: '🏙' },
    homes: { name: 'Residential avenue', buy: 2300, deposit: 300, rent: 48, income: 105, footfall: 'Daily local drivers', icon: '🏡' }
  };

  function investProperty(key, mode) {
    startGameFromInput();
    if (state.paused || state.levelComplete || state.challenge) return;
    const site = PROPERTY_SITES[key];
    if (!site || state.properties[key]) { showToast('You already operate at this location.', '#b6d5c8'); return; }
    const cost = mode === 'buy' ? site.buy : site.deposit;
    if (state.cash < cost) { showToast(`Need ${formatMoney(cost - state.cash)} more`, '#ffd48a'); return; }
    state.cash -= cost;
    state.properties[key] = { mode, days: 0 };
    showToast(mode === 'buy' ? `${site.name} plot purchased!` : `${site.name} lease signed!`, '#d7ff8e');
    updateUI(); saveGame();
  }

  function getPropertyIncome() {
    return Object.entries(state.properties).reduce((sum, [key, property]) => {
      const site = PROPERTY_SITES[key];
      if (!site) return sum;
      return sum + (site.income - (property.mode === 'rent' ? site.rent : 0));
    }, 0);
  }

  const CHALLENGES = [
    { type: 'grid', icon: '⚡', title: 'Grid overload!', text: 'A power spike is slowing every charger.', action: 'STABILIZE · $110', cost: 110, fix: 'Grid stabilized. Back to full power.' },
    { type: 'fault', icon: '🔧', title: 'Charger fault!', text: 'One charging unit has stopped responding.', action: 'REPAIR · $90', cost: 90, fix: 'Charger repaired. Customers are moving again.' },
    { type: 'heat', icon: '☀', title: 'Heatwave alert!', text: 'Cooling demand is pushing energy costs up.', action: 'COOL HUB · $80', cost: 80, fix: 'Cooling system online. Crisis avoided.' },
    { type: 'rush', icon: '🚗', title: 'Rush-hour rush!', text: 'A convoy of EVs is pulling in at once.', action: 'OPEN FAST LANE · $95', cost: 95, fix: 'Fast lane opened. Queue moving smoothly.' }
  ];

  function createChallenge() {
    if (state.challenge || state.paused || state.levelComplete || !state.started) return;
    const available = CHALLENGES.filter((item) => {
      if (item.type === 'grid' && state.upgrades.battery > 0) return false;
      if (item.type === 'fault' && state.upgrades.mechanic > 0) return false;
      if (item.type === 'heat' && state.upgrades.solar > 0) return false;
      return true;
    });
    const item = available[Math.floor(Math.random() * available.length)] || CHALLENGES[3];
    if (item.type === 'rush' && state.upgrades.fast > 0) {
      state.waiting = Math.max(0, state.waiting - 2);
      state.reputation = Math.min(100, state.reputation + 1);
      state.challengeCooldown = 22;
      showToast('Fast lane opened automatically. Queue cleared!', '#9be7ff');
      return;
    }
    state.challenge = { ...item, time: 13.5 };
    state.challengePenaltyTimer = 13.5;
    $('challengeIcon').textContent = item.icon;
    $('challengeTitle').textContent = item.title;
    $('challengeText').textContent = item.text;
    $('challengeAction').textContent = item.action;
    $('challengeBanner').hidden = false;
    showToast('A station issue needs your attention!', '#ffd48a');
  }

  function solveChallenge() {
    startGameFromInput();
    if (!state.challenge || state.paused || state.levelComplete) return;
    const challenge = state.challenge;
    if (state.cash < challenge.cost) {
      showToast(`Need ${formatMoney(challenge.cost - state.cash)} more to fix it`, '#ffd48a');
      return;
    }
    state.cash -= challenge.cost;
    if (challenge.type === 'rush') {
      state.waiting = Math.max(0, state.waiting - 2);
      state.reputation = Math.min(100, state.reputation + 1.5);
    } else if (challenge.type === 'fault') {
      const active = state.cars.find((car) => !car.leaving);
      if (active) active.duration = Math.max(5, active.duration - 4);
    }
    showToast(challenge.fix, '#d7ff8e');
    state.challenge = null;
    state.challengeCooldown = 22;
    $('challengeBanner').hidden = true;
    updateUI();
    saveGame();
  }

  function failChallenge() {
    if (!state.challenge) return;
    state.cash = Math.max(0, state.cash - 65);
    state.reputation = Math.max(20, state.reputation - 7);
    if (state.challenge.type === 'rush') state.waiting = Math.min(8, state.waiting + 2);
    state.challenge = null;
    $('challengeBanner').hidden = true;
    showToast('Service slowed · reputation -7', '#ffb38f');
    state.challengeCooldown = 22;
    updateUI();
    saveGame();
  }

  function dismissChallenge() {
    if (!state.challenge) return;
    state.challenge.time = Math.min(state.challenge.time, 4.5);
    showToast('Issue will be unresolved soon', '#ffd48a');
  }

  function togglePause() {
    if (state.levelComplete) return;
    startGameFromInput();
    if (!state.paused) {
      state.paused = true;
      stopGameplay();
      $('pauseOverlay').hidden = false;
      saveGame();
    }
  }

  async function resumeGame() {
    if (!state.paused || state.resuming) return;
    state.resuming = true;
    $('pauseOverlay').hidden = true;
    const sdk = window.PokiSDK;
    if (sdk && typeof sdk.commercialBreak === 'function') {
      try { await sdk.commercialBreak(); }
      catch (_) { /* Continue even when an ad cannot be shown. */ }
    }
    state.paused = false;
    state.resuming = false;
    startGameplay();
    lastFrame = performance.now();
    updateUI();
  }

  function resetSave() {
    try { localStorage.removeItem('voltValleySaveV1'); } catch (_) { /* Private browsing may block storage. */ }
    state.cash = 850;
    state.level = 1;
    state.reputation = 72;
    state.totalServed = 0;
    state.co2Saved = 0;
    state.upgrades = { charger: 0, fast: 0, solar: 0, battery: 0, cafe: 0, mechanic: 0 };
    state.properties = {};
    state.propertyPayoutTimer = 30;
    state.pendingEarnings = 0; state.revenueHistory = []; state.mainWorker = false;
    if (window.VVX) VVX.reset();
    state.cars = [];
    state.waiting = 0;
    state.challenge = null;
    state.challengeTimer = 22;
    state.started = false;
    state.paused = false;
    state.resuming = false;
    state.levelComplete = false;
    state.introHint = true;
    state.spawnTimer = 2.2;
    $('pauseOverlay').hidden = true;
    $('levelOverlay').hidden = true;
    $('challengeBanner').hidden = true;
    stopGameplay();
    hideToast();
    showToast('Fresh start. Build your first charging bay!', '#d7ff8e');
    updateUI();
    saveGame();
  }

  const CITY_PLOTS = [
    { id:'mall', name:'Grand Mall District', type:'mall', icon:'🏬', zone:'Retail core', footfall:920, projected:185, price:4200, rent:520 },
    { id:'office', name:'Central Business Park', type:'office', icon:'🏙️', zone:'Business district', footfall:680, projected:142, price:3100, rent:420 },
    { id:'homes', name:'Greenview Residences', type:'homes', icon:'🏡', zone:'Residential', footfall:430, projected:105, price:2300, rent:300 },
    { id:'airport', name:'Airport Link', icon:'✈️', zone:'Transport hub', footfall:1100, projected:240, price:6800, rent:780, locked:true },
    { id:'stadium', name:'Metro Stadium', icon:'🏟️', zone:'Entertainment', footfall:860, projected:210, price:5900, rent:690, locked:true },
    { id:'hotel', name:'Skyline Hotel Row', icon:'🏨', zone:'Hospitality', footfall:590, projected:155, price:3900, rent:460, locked:true },
    { id:'university', name:'University Quarter', icon:'🎓', zone:'Education', footfall:510, projected:128, price:3400, rent:390, locked:true },
    { id:'station', name:'Metro Station Square', icon:'🚉', zone:'Transit', footfall:780, projected:195, price:5100, rent:610, locked:true },
    { id:'waterfront', name:'Waterfront Promenade', icon:'🌆', zone:'Leisure', footfall:720, projected:178, price:4700, rent:550, locked:true }
  ];

  function selectPlot(id) {
    state.selectedPlot = id;
    renderCityMap();
  }

  function renderCityMap() {
    const grid = $('cityGrid');
    if (!grid) return;
    grid.innerHTML = CITY_PLOTS.map(plot => {
      const property = state.properties[plot.type || plot.id];
      const owned = !!property;
      const selected = state.selectedPlot === plot.id;
      const cls = `plot-tile${selected?' selected':''}${owned?' owned':''}${plot.locked?' locked':''}`;
      return `<button class="${cls}" data-plot="${plot.id}" type="button"><span class="plot-icon">${plot.icon}</span><span class="plot-name">${plot.name}</span><span class="plot-meta">${plot.zone} · ${owned?'⚡ STATION ACTIVE':plot.locked?'Unlock later':'Available'}</span></button>`;
    }).join('');
    grid.querySelectorAll('[data-plot]').forEach(btn => btn.addEventListener('click', () => selectPlot(btn.dataset.plot)));
    renderPlotDetails();
    $('collectValue').textContent = formatMoney(state.pendingEarnings);
    $('collectButton').disabled = state.pendingEarnings <= 0;
  }

  function renderPlotDetails() {
    const plot = CITY_PLOTS.find(p => p.id === state.selectedPlot) || CITY_PLOTS[0];
    const detail = $('plotDetails');
    const property = state.properties[plot.type || plot.id];
    if (plot.locked) {
      detail.innerHTML = `<span class="eyebrow">COMING SOON · CITY EXPANSION</span><h3>${plot.icon} ${plot.name}</h3><p>${plot.zone}. This district unlocks as your charging empire grows.</p><div class="plot-metrics"><div><small>EST. FOOTFALL / DAY</small><strong>${plot.footfall.toLocaleString()}</strong></div><div><small>PROJECTED / CYCLE</small><strong>${formatMoney(plot.projected)}</strong></div></div><p>Unlock more districts by increasing your company level.</p>`;
      return;
    }
    const net = plot.projected - (property?.mode === 'rent' ? (plot.rent * .18) : 0);
    detail.innerHTML = `<span class="eyebrow">${property?'ACTIVE LOCATION':'AVAILABLE INVESTMENT'}</span><h3>${plot.icon} ${plot.name}</h3><p>${plot.zone} · ${property ? (property.mode==='buy'?'You own this land.':'You are leasing this location.') : 'Place a charging station here to reach a new customer base.'}</p><div class="plot-metrics"><div><small>FOOTFALL / DAY</small><strong>${plot.footfall.toLocaleString()}</strong></div><div><small>PROJECTED / CYCLE</small><strong>${formatMoney(net)}</strong></div><div><small>BUY LAND</small><strong>${formatMoney(plot.price)}</strong></div><div><small>RENT DEPOSIT</small><strong>${formatMoney(plot.rent)}</strong></div></div>${property?`<p>Station status: operational. Worker: ${property.worker?'On duty':'Not hired'}.</p>`:`<div class="plot-actions"><button data-invest="rent">RENT LOCATION</button><button data-invest="buy">BUY PLOT</button></div>`}`;
    detail.querySelectorAll('[data-invest]').forEach(btn => btn.addEventListener('click', () => investProperty(plot.type, btn.dataset.invest)));
  }

  function collectEarnings() {
    if (state.pendingEarnings <= 0) { showToast('No earnings ready to collect yet.','#b6d5c8'); return; }
    const amount = Math.floor(state.pendingEarnings);
    state.cash += amount; state.pendingEarnings = 0;
    state.revenueHistory.push(amount); state.revenueHistory = state.revenueHistory.slice(-12);
    showToast(`${formatMoney(amount)} collected from your locations!`,'#d7ff8e');
    updateUI(); renderCityMap(); renderAnalytics(); saveGame();
  }

  function hireWorker(key) {
    const property = key === 'main' ? null : state.properties[key];
    if (key !== 'main' && !property) return;
    const hired = key === 'main' ? state.mainWorker : property.worker;
    if (hired) return;
    const cost = 260;
    if (state.cash < cost) { showToast(`Need ${formatMoney(cost-state.cash)} to hire a technician.`,'#ffd48a'); return; }
    state.cash -= cost;
    if (key === 'main') state.mainWorker = true; else property.worker = true;
    showToast('Technician hired. Station maintenance is covered!','#d7ff8e');
    updateUI(); renderAnalytics(); renderCityMap(); saveGame();
  }

  function renderAnalytics() {
    if (!$('revenueChart')) return;
    $('chartServed').textContent = state.totalServed.toLocaleString();
    $('chartValue').textContent = formatMoney(state.cash + state.pendingEarnings);
    $('chartPending').textContent = formatMoney(state.pendingEarnings);
    const workers = (state.mainWorker?1:0) + Object.values(state.properties).filter(p=>p.worker).length;
    $('chartWorkers').textContent = String(workers);
    const roster = [{key:'main',name:'Valley Road · Main Station',worker:state.mainWorker}, ...Object.entries(state.properties).map(([key,p])=>({key,name:PROPERTY_SITES[key]?.name||key,worker:!!p.worker}))];
    $('stationRoster').innerHTML = roster.map(item => `<div class="station-card"><strong>⚡ ${item.name}</strong><small>${item.worker?'Technician on duty · automatic fault repair':'No technician assigned · repairs require manual action'}</small><button class="worker-button" data-worker="${item.key}" ${item.worker||state.cash<260?'disabled':''}>${item.worker?'WORKER HIRED':'HIRE WORKER · $260'}</button></div>`).join('');
    $('stationRoster').querySelectorAll('[data-worker]').forEach(btn=>btn.addEventListener('click',()=>hireWorker(btn.dataset.worker)));
    drawRevenueChart();
  }

  function drawRevenueChart() {
    const c = $('revenueChart'); if (!c) return;
    const g = c.getContext('2d'), w = c.width, h = c.height;
    g.clearRect(0,0,w,h);
    const vals = state.revenueHistory.length ? state.revenueHistory : [0,0,0,0,0,0];
    const max = Math.max(100,...vals)*1.2;
    g.strokeStyle='rgba(190,230,210,.13)'; g.lineWidth=1;
    for(let i=1;i<=4;i++){const y=h*i/5;g.beginPath();g.moveTo(42,y);g.lineTo(w-12,y);g.stroke();}
    g.fillStyle='#91aa9f';g.font='16px system-ui';
    [0,.5,1].forEach(t=>g.fillText(formatMoney(max*(1-t)),3,18+t*(h-32)));
    const pts=vals.map((v,i)=>({x:48+(w-72)*(vals.length===1?.5:i/(vals.length-1)),y:h-24-(v/max)*(h-48)}));
    const grad=g.createLinearGradient(0,0,0,h);grad.addColorStop(0,'rgba(122,240,194,.35)');grad.addColorStop(1,'rgba(122,240,194,0)');
    g.beginPath();pts.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));g.lineTo(pts[pts.length-1].x,h-24);g.lineTo(pts[0].x,h-24);g.closePath();g.fillStyle=grad;g.fill();
    g.beginPath();pts.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));g.strokeStyle='#7af0c2';g.lineWidth=4;g.stroke();
    pts.forEach(p=>{g.beginPath();g.arc(p.x,p.y,5,0,Math.PI*2);g.fillStyle='#d2f77b';g.fill();});
  }

  function updateUI() {
    $('cashValue').textContent = formatMoney(state.cash);
    $('incomeValue').textContent = formatMoney(getIncomePerMinute());
    $('repValue').textContent = `${Math.round(state.reputation)}%`;
    $('levelValue').textContent = String(state.level).padStart(2, '0');
    $('queueValue').textContent = String(state.waiting);
    $('capacityValue').textContent = `${getActiveCars()} / ${getCapacity()}`;
    $('ecoValue').textContent = state.co2Saved.toLocaleString('en-US');
    $('worldHint').hidden = !state.introHint;
    $('stationName').textContent = getStationName();
    const mission = getLevelData();
    const hasUpgrade = mission.needs(state);
    const progress = Math.min(100, (state.totalServed / mission.goal) * 100);
    $('milestoneTitle').textContent = mission.title;
    $('milestoneText').textContent = mission.text;
    $('milestoneCount').textContent = `${Math.min(state.totalServed, mission.goal)} / ${mission.goal}`;
    $('milestoneProgress').style.width = `${progress}%`;
    $('milestoneReward').textContent = `+$${mission.reward.toLocaleString('en-US')}`;
    $('dockHint').textContent = hasUpgrade ? 'Milestone upgrade complete' : mission.req;
    document.querySelectorAll('[data-property]').forEach((button) => {
      const key = button.dataset.property; const site = PROPERTY_SITES[key];
      const owned = !!state.properties[key];
      const mode = button.dataset.mode; const cost = mode === 'buy' ? site.buy : site.deposit;
      button.disabled = owned || state.cash < cost || state.paused || state.levelComplete || !!state.challenge;
      const detail = button.querySelector('.build-copy small');
      if (detail) { const net = site.income - (mode === 'rent' ? site.rent : 0); detail.textContent = `${site.footfall} · +${formatMoney(net)} net / cycle`; }
      button.querySelector('.build-price').textContent = owned ? (state.properties[key].mode === 'buy' ? 'OWNED' : 'LEASED') : `${mode === 'buy' ? 'BUY' : 'RENT'} ${formatMoney(cost)}`;
    });
    renderCityMap();
    document.querySelectorAll('[data-upgrade]').forEach((button) => {
      const key = button.dataset.upgrade;
      const price = priceOf(key);
      const owned = ONE_TIME_UPGRADES.has(key) && state.upgrades[key] >= 1;
      const atCapacity = (key === 'charger' || key === 'fast') && getCapacity() >= 7;
      const canBuy = state.cash >= price && !state.challenge && !state.paused && !state.levelComplete && !owned && !atCapacity;
      button.disabled = !canBuy;
      button.querySelector('.build-price').textContent = owned ? 'OWNED' : atCapacity ? 'FULL' : state.upgrades[key] > 0 ? `${formatMoney(price)} · x${state.upgrades[key]}` : formatMoney(price);
    });
  }

  function update(dt) {
    if (state.paused || state.levelComplete || !state.started) return;
    state.elapsed += dt;
    state.spawnTimer -= dt;
    state.propertyPayoutTimer -= dt;
    if (state.propertyPayoutTimer <= 0) {
      let cycleTotal = 0;
      for (const [key, property] of Object.entries(state.properties)) {
        const site = PROPERTY_SITES[key]; if (!site) continue;
        const net = site.income - (property.mode === 'rent' ? site.rent : 0);
        state.pendingEarnings += net; cycleTotal += net;
        property.days = (property.days || 0) + 1;
      }
      if (cycleTotal > 0) state.revenueHistory.push(cycleTotal);
      state.revenueHistory = state.revenueHistory.slice(-12);
      state.propertyPayoutTimer = 30; updateUI(); saveGame();
    }
    state.challengeCooldown = Math.max(0, state.challengeCooldown - dt);
    cloudShift = (cloudShift + dt * 2.6) % 1400;

    if (state.spawnTimer <= 0) {
      addCar();
      const tempo = Math.max(5.2, 8.8 - state.level * 0.35 - state.upgrades.charger * 0.25);
      state.spawnTimer = tempo * (0.85 + Math.random() * 0.35);
    }

    for (const car of [...state.cars]) {
      if (car.leaving) {
        car.leaveTimer -= dt;
        if (car.leaveTimer <= 0) state.cars = state.cars.filter((c) => c !== car);
        continue;
      }
      if (car.arrival < 1) car.arrival = Math.min(1, car.arrival + dt * 1.5);
      const isUnpowered = state.challenge && state.challenge.type === 'grid' && state.upgrades.battery === 0;
      const isFault = state.challenge && state.challenge.type === 'fault' && state.upgrades.mechanic === 0;
      const penalty = isUnpowered || isFault ? 0.3 : 1;
      car.progress += (dt / car.duration) * penalty;
      if (car.progress >= 1) completeCar(car);
    }

    if (!state.challenge) {
      state.challengeTimer -= dt;
      if (state.challengeCooldown <= 0 && state.challengeTimer <= 0) {
        createChallenge();
        state.challengeTimer = 35 + Math.random() * 18;
      }
    } else {
      if (state.challenge.type === 'fault' && (state.mainWorker || Object.values(state.properties).some(p=>p.worker))) {
        state.challenge.autoTimer = (state.challenge.autoTimer ?? 3) - dt;
        if (state.challenge.autoTimer <= 0) { state.challenge = null; $('challengeBanner').hidden = true; state.challengeCooldown = 24; showToast('Your station technician repaired the charger!','#d7ff8e'); updateUI(); }
      }
      if (state.challenge) { state.challenge.time -= dt; if (state.challenge.time <= 0) failChallenge(); }
    }

    state.reputation = Math.max(20, Math.min(100, state.reputation - (state.waiting > 4 ? dt * 0.16 : 0)));
    if (state.toastTimer > 0) {
      state.toastTimer -= dt;
      if (state.toastTimer <= 0) hideToast();
    }
    if (state.elapsed - state.lastSave > 10) {
      state.lastSave = state.elapsed;
      saveGame();
    }
  }

  function roundedRect(c, x, y, w, h, r, fill, stroke) {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.stroke(); }
  }

  function polygon(c, points, fill, stroke) {
    c.beginPath();
    c.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) c.lineTo(points[i][0], points[i][1]);
    c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.stroke(); }
  }

  function drawTree(x, y, scale = 1, color = '#397b62') {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = '#604c3b';
    ctx.fillRect(-3, -6, 6, 23);
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(0, -17, 16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(195,255,175,.18)';
    ctx.beginPath(); ctx.arc(-6, -22, 7, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawCar(x, y, scale, color, premium = false, angle = 0, alpha = 1) {
    const kind = premium ? 2 : color.charCodeAt(1) % 3;
    const top = [-21, -25, -17][kind], t = performance.now() / 1000;
    ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y); ctx.rotate(angle); ctx.scale(scale, scale);
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(0, 22, 39, 6, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-35, 15); ctx.quadraticCurveTo(-38, -1, -26, -3);
    ctx.quadraticCurveTo(kind === 1 ? -23 : -15, top, -2, top); ctx.quadraticCurveTo(14, top, 22, -4);
    ctx.quadraticCurveTo(37, -1, 36, 9); ctx.quadraticCurveTo(36, 16, 30, 16); ctx.closePath();
    ctx.fillStyle = color; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#19343a'; ctx.stroke();
    polygon(ctx, [[-20,-3],[-12,top+4],[-1,top+4],[-1,-3]], '#2f5660');
    polygon(ctx, [[2,-3],[2,top+4],[11,top+5],[18,-3]], '#3d6d77');
    roundedRect(ctx, -30, 8, 60, 3, 2, 'rgba(255,255,255,.4)');
    roundedRect(ctx, 31, 2, 6, 5, 2, '#fff6b8'); roundedRect(ctx, -37, 2, 5, 6, 2, '#ff6b5e');
    for (const wx of [-21, 21]) {
      ctx.fillStyle = '#142226'; ctx.beginPath(); ctx.arc(wx, 16, 8.5, 0, 7); ctx.fill();
      ctx.fillStyle = '#cfe0dc'; ctx.beginPath(); ctx.arc(wx, 16, 4, 0, 7); ctx.fill();
      ctx.fillStyle = '#56706d'; ctx.beginPath(); ctx.arc(wx, 16, 1.6, 0, 7); ctx.fill();
    }
    ctx.fillStyle = `rgba(199,243,106,${.6 + Math.sin(t * 5) * .4})`; ctx.beginPath(); ctx.arc(-27, 3, 2.6, 0, 7); ctx.fill();
    if (premium) { ctx.fillStyle = '#10302a'; ctx.font = 'bold 8px system-ui'; ctx.textAlign = 'center'; ctx.fillText('EV+', 2, 7); }
    ctx.restore();
  }

  function drawCharger(x, y, scale = 1, fast = false, active = false) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = 'rgba(0,0,0,.2)';
    ctx.beginPath(); ctx.ellipse(0, 10, 17, 6, 0, 0, Math.PI * 2); ctx.fill();
    roundedRect(ctx, -10, -42, 20, 51, 5, fast ? '#294a58' : '#e9f1df', 'rgba(5,24,29,.35)');
    roundedRect(ctx, -7, -37, 14, 16, 3, fast ? '#82e5f8' : '#163d3c');
    ctx.fillStyle = fast ? '#12323a' : '#aaffcf';
    ctx.font = 'bold 9px system-ui'; ctx.textAlign = 'center'; ctx.fillText(fast ? '⚡' : 'ϟ', 0, -25);
    roundedRect(ctx, -5, -16, 10, 7, 2, active ? '#cbff70' : '#7db5a0');
    ctx.strokeStyle = '#e6eee4'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(9, -12); ctx.bezierCurveTo(22, -10, 21, 3, 13, 3); ctx.stroke();
    ctx.fillStyle = '#e9f1df'; ctx.beginPath(); ctx.arc(12, 3, 3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawSolarCanopy(x, y, w, h) {
    ctx.save();
    ctx.fillStyle = 'rgba(2,18,24,.22)';
    ctx.beginPath(); ctx.ellipse(x, y + h + 16, w * .58, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#b6d8c3'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(x - w * .42, y + h); ctx.lineTo(x - w * .42, y + h + 16); ctx.moveTo(x + w * .42, y + h); ctx.lineTo(x + w * .42, y + h + 16); ctx.stroke();
    polygon(ctx, [[x-w/2,y],[x+w/2,y-4],[x+w*.42,y+15],[x-w*.42,y+19]], '#355f68', '#99cab9');
    ctx.strokeStyle = 'rgba(158,232,237,.6)'; ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) { const px = x - w/2 + w*i/5; ctx.beginPath(); ctx.moveTo(px,y-1); ctx.lineTo(px+2,y+17); ctx.stroke(); }
    ctx.restore();
  }

  function drawBuilding(x, y, scale = 1) {
    ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
    ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(0, 62, 86, 17, 0, 0, Math.PI*2); ctx.fill();
    polygon(ctx, [[-70,-25],[55,-25],[77,-12],[-48,-12]], '#7ba49a');
    polygon(ctx, [[-70,-25],[-48,-12],[-48,53],[-70,40]], '#244c4a');
    roundedRect(ctx, -49, -13, 105, 66, 7, '#e2e8d8', '#4a7771');
    roundedRect(ctx, -39, 1, 32, 36, 4, '#8fd2cf');
    roundedRect(ctx, 1, 1, 35, 36, 4, '#9cdbd0');
    ctx.fillStyle = '#34544e'; ctx.fillRect(-49, 39, 105, 6);
    polygon(ctx, [[-57,-30],[48,-30],[66,-19],[-40,-19]], '#1d4344');
    roundedRect(ctx, -20, -23, 50, 11, 5, '#c8f17a');
    ctx.fillStyle = '#22433c'; ctx.font = 'bold 7px system-ui'; ctx.textAlign = 'center'; ctx.fillText('VOLT CAFE', 5, -15);
    if (state.upgrades.cafe > 0) {
      roundedRect(ctx, 53, 15, 29, 38, 5, '#d7a879', '#6c6652');
      roundedRect(ctx, 58, 20, 19, 14, 3, '#bce5d8');
      ctx.fillStyle = '#f3d49a'; ctx.font = 'bold 6px system-ui'; ctx.fillText('CAFE', 68, 44);
    }
    ctx.restore();
  }

  // skyTop, horizon, ground, ridge, buildings(0-1), water, snow, night
  const THEMES = [
    ['#4f8fd0','#d6e9f2','#56753f','#54708a',.45,0,0,0], ['#3f7fc4','#cfe6ee','#5d7450','#6a86a0',.8,1,0,0],
    ['#5a73b8','#f7c58a','#c29a63','#9a6a5a',.15,0,0,0], ['#3a76c2','#dcecf7','#6d8462','#566a80',.15,0,1,0],
    ['#141c44','#d4718f','#2f3d38','#3a3a66',1,0,0,1], ['#6f9cc4','#e3eef2','#66796a','#475d70',.2,1,1,0],
    ['#2f8fd6','#c8f0e8','#3f8a45','#3f7a68',.5,1,0,0], ['#0c1230','#4b4f8c','#28332f','#252c50',1,0,0,1],
    ['#6f8fc8','#f3d3a0','#cfa66a','#b0805a',.1,0,0,0]];
  const bgC = document.createElement('canvas'); let bgKey = '';
  function paintScene(c, w, h, T, airport) {
    const [top, hor, gnd, ridge, dens, water, snow, night] = T; let s = 7;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const grad = (y0, y1, a, b) => { const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; };
    const box = (x, y, bw, bh, col) => { c.fillStyle = col; c.fillRect(x, y, bw, bh); };
    const dot = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
    const H0 = h * .52;
    box(0, 0, w, h, grad(0, H0, top, hor));
    if (night) for (let i = 0; i < 90; i++) box(rnd() * w, rnd() * h * .3, 1.4, 1.4, 'rgba(255,255,255,.7)');
    const sun = c.createRadialGradient(w * .72, h * .2, 2, w * .72, h * .2, h * .22);
    sun.addColorStop(0, night ? '#f4f6ff' : '#fffbe6'); sun.addColorStop(.09, night ? '#dfe6ff' : '#ffeeb0'); sun.addColorStop(.12, 'rgba(255,230,170,.35)'); sun.addColorStop(1, 'rgba(255,230,170,0)');
    box(0, 0, w, H0, sun);
    [[.3, .17, .55], [.39, .1, .9]].forEach(([base, amp, al]) => {
      c.save(); c.globalAlpha = al; c.beginPath(); c.moveTo(0, H0);
      const p1 = rnd() * 9, p2 = rnd() * 9;
      for (let x = 0; x <= w + 8; x += 8) c.lineTo(x, h * base + (Math.sin(x / 97 + p1) * .55 + Math.sin(x / 41 + p2) * .3 + rnd() * .09) * h * amp * .6);
      c.lineTo(w, H0); c.closePath(); c.fillStyle = grad(h * (base - amp * .5), H0, snow ? '#f4f8fb' : ridge, snow ? ridge : hor); c.fill(); c.restore();
    });
    for (let x = -10; x < w; x += 16 + rnd() * 30) {
      if (rnd() > dens) continue;
      const bw = 18 + rnd() * 26, bh = h * (.04 + rnd() * .15 * dens), y = H0 - bh;
      box(x, y, bw, bh, grad(y, H0, night ? '#1b2142' : '#6f879c', night ? '#2b2f55' : '#a9bdc9'));
      box(x, y, bw * .28, bh, 'rgba(255,255,255,.12)');
      for (let wy = y + 4; wy < H0 - 4; wy += 7) for (let wx = x + 3; wx < x + bw - 4; wx += 6) if (rnd() > .45) box(wx, wy, 2.5, 3.5, night ? (rnd() > .5 ? '#ffd879' : '#7fd8ff') : 'rgba(230,245,255,.55)');
    }
    box(0, H0, w, h - H0, grad(H0, h, gnd, night ? '#111a18' : '#33452c'));
    if (water) { box(0, H0, w, h * .1, grad(H0, h * .62, hor, '#2e6f8f')); for (let i = 0; i < 110; i++) box(rnd() * w, H0 + rnd() * h * .095, 6 + rnd() * 16, 1, 'rgba(255,255,255,.35)'); }
    else if (!airport) for (let x = 0; x < w; x += 9) {
      const r = 5 + rnd() * 9, y = H0 + 4 + rnd() * 8, sandy = gnd[1] === 'c';
      if (sandy && rnd() > .15) continue;
      dot(x, y, r, '#2f4d30'); dot(x - r * .25, y - r * .3, r * .7, '#47693c'); dot(x - r * .35, y - r * .45, r * .35, '#6c8c4c');
    }
    for (let i = 0; i < 900; i++) box(rnd() * w, h * .62 + rnd() * h * .38, 2, 2, rnd() > .5 ? 'rgba(255,255,220,.13)' : 'rgba(0,0,0,.14)');
    if (airport) {
      box(w * .04, h * .44, w * .5, h * .1, grad(h * .44, h * .54, '#eef3f6', '#8fa2b0'));
      for (let x = w * .05; x < w * .52; x += 14) box(x, h * .465, 10, h * .045, '#3d6b86');
      box(w * .84, h * .3, 10, h * .24, '#c3cdd4'); box(w * .84 - 12, h * .28, 34, h * .04, '#2f4c60');
    }
    const r0 = h * .66, rh = h * .14;
    box(0, r0, w, rh, grad(r0, r0 + rh, '#4a5054', '#2c3134'));
    for (let i = 0; i < 700; i++) box(rnd() * w, r0 + rnd() * rh, 1.5, 1.5, 'rgba(255,255,255,.09)');
    box(0, r0, w, 3, '#d8dcd6'); box(0, r0 + rh - 3, w, 3, '#d8dcd6');
    for (let x = 0; x < w; x += 70) box(x, r0 + rh / 2, 36, 3, '#f1d36b');
    box(0, h * .8, w, h * .2, grad(h * .8, h, '#8d9294', '#5d6366'));
    for (let i = 0; i < 700; i++) box(rnd() * w, h * .8 + rnd() * h * .2, 2, 1.5, 'rgba(0,0,0,.16)');
  }
  function drawBackground(w, h) {
    const city = window.VVX && VVX.city ? VVX.city() : 0, airport = !!(window.VVX && VVX.view === 'airport');
    const T = THEMES[city % THEMES.length], key = [city, airport, w, h, dpr].join();
    if (key !== bgKey) {
      bgKey = key; bgC.width = Math.ceil(w * dpr); bgC.height = Math.ceil(h * dpr);
      const c = bgC.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); paintScene(c, w, h, T, airport);
    }
    ctx.drawImage(bgC, 0, 0, w, h);
    for (let i = 0; i < 5; i++) {
      const x = ((i * 260 + cloudShift * (i % 2 ? 1 : .55)) % (w + 240)) - 120, y = h * (.1 + (i % 3) * .06);
      [[0, 0, 46], [34, 6, 34], [-34, 8, 30]].forEach(([dx, dy, r]) => {
        const g = ctx.createRadialGradient(x + dx, y + dy, 1, x + dx, y + dy, r);
        g.addColorStop(0, T[7] ? 'rgba(150,160,210,.3)' : 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g; ctx.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
      });
    }
    if (airport) { ctx.save(); ctx.translate((performance.now() / 22) % (w + 200) - 100, h * .24); ctx.rotate(-.12); roundedRect(ctx, -34, -5, 68, 10, 5, '#f4f7fa'); polygon(ctx, [[-4,0],[-18,20],[-8,20],[14,0]], '#c3ced8'); polygon(ctx, [[-30,-3],[-36,-18],[-28,-18],[-18,-3]], '#d85a4a'); ctx.restore(); }
  }

  let muted = false, ac = null, uiT = 0;
  try { muted = localStorage.getItem('vv-mute') === '1'; } catch (e) {}
  function beep(f1, f2) {
    if (muted || state.paused) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === 'suspended') ac.resume();
      const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
      o.type = 'triangle'; o.frequency.setValueAtTime(f1, t); o.frequency.setValueAtTime(f2, t + .08);
      g.gain.setValueAtTime(.08, t); g.gain.exponentialRampToValueAtTime(.001, t + .22);
      o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + .23);
    } catch (e) {}
  }
  const snd = document.createElement('button'); snd.id = 'sndBtn'; snd.type = 'button';
  const paintSnd = () => { snd.textContent = muted ? '🔇' : '🔊'; snd.setAttribute('aria-label', muted ? 'Turn sound on' : 'Turn sound off'); };
  snd.addEventListener('click', () => { muted = !muted; try { localStorage.setItem('vv-mute', muted ? '1' : '0'); } catch (e) {} paintSnd(); beep(520, 780); });
  paintSnd(); const side = document.getElementById('sideBtns'); if (side) side.appendChild(snd);
  function markAffordable(dt) {
    if ((uiT -= dt) > 0) return; uiT = .25;
    document.querySelectorAll('.build-card[data-upgrade]').forEach((c) => {
      const price = priceOf(c.dataset.upgrade);
      c.classList.toggle('can', state.cash >= price);
      c.style.setProperty('--p', Math.min(100, state.cash / price * 100) + '%');
    });
  }

  const fx = []; let onMain = true;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function burst(x, y, text) { fx.push({ x, y, text, t: 0 }); }
  function drawFx(dt) {
    for (let i = fx.length - 1; i >= 0; i--) {
      const f = fx[i]; f.t += dt;
      if (f.t > 1.1) { fx.splice(i, 1); continue; }
      if (!onMain) continue;
      ctx.save(); ctx.globalAlpha = 1 - f.t / 1.1; ctx.textAlign = 'center';
      if (!calm) { ctx.fillStyle = '#ffe36e'; for (let k = 0; k < 8; k++) { const a = k * .785; ctx.beginPath(); ctx.arc(f.x + Math.cos(a) * f.t * 55, f.y + Math.sin(a) * f.t * 55 + f.t * f.t * 40, 3, 0, 7); ctx.fill(); } }
      ctx.font = '800 17px system-ui'; ctx.lineWidth = 4; ctx.strokeStyle = '#10302a'; ctx.fillStyle = '#d7ff8e';
      const ty = f.y - (calm ? 0 : f.t * 36); ctx.strokeText(f.text, f.x, ty); ctx.fillText(f.text, f.x, ty); ctx.restore();
    }
  }

  function drawWorker(x, y, scale, phase = 0, tint = '#f3c76d') {
    const t = state.elapsed * 5 + phase, step = Math.sin(t) * 2, bob = Math.abs(Math.cos(t)) * .8;
    ctx.save(); ctx.translate(x, y); ctx.scale(scale * 1.25, scale * 1.25); ctx.lineCap = 'round';
    ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(0, 1, 8, 2.5, 0, 0, 7); ctx.fill();
    const line = (a, b, c, d, col, lw) => { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke(); };
    line(-2, -9, -3 + step, 0, '#27404a', 3); line(2, -9, 3 - step, 0, '#27404a', 3);
    ctx.translate(0, -bob);
    line(-5, -18, -9, -12 - step, tint, 2.6); line(5, -18, 9, -12 + step, tint, 2.6);
    roundedRect(ctx, -6, -21, 12, 13, 4, tint, '#24413a');
    roundedRect(ctx, -6, -15, 12, 2, 1, '#f4ffe0');
    ctx.fillStyle = '#e6b98f'; ctx.beginPath(); ctx.arc(0, -27, 6.5, 0, 7); ctx.fill();
    ctx.fillStyle = '#1f3a36'; const blink = (state.elapsed + phase) % 3.2 < .12 ? .5 : 2;
    ctx.fillRect(-3, -27, 1.6, blink); ctx.fillRect(1.6, -27, 1.6, blink);
    line(-1.5, -23.5, 1.5, -23.5, '#8a4f3d', 1);
    ctx.fillStyle = '#c7f36a'; ctx.beginPath(); ctx.arc(0, -29, 7, Math.PI, 0); ctx.fill();
    roundedRect(ctx, -2, -30, 11, 2, 1, '#c7f36a');
    ctx.restore();
  }

  function drawRemoteStations(w, h, scale) {
    const remote = [
      { key:'mall', x:w*.79, y:h*.43, label:'MALL HUB', building:'#d8e4dc', roof:'#6bb9b2', car:'#e7f0df' },
      { key:'office', x:w*.91, y:h*.39, label:'OFFICE', building:'#9bb9b5', roof:'#547d83', car:'#d9e6ec' },
      { key:'homes', x:w*.09, y:h*.43, label:'LOCAL', building:'#e5d7b8', roof:'#c98269', car:'#e9e1cf' }
    ];
    remote.forEach((site, index) => {
      const property = state.properties[site.key];
      if (!property) return;
      const x=site.x, y=site.y, s=Math.max(.48, scale*.68);
      // Dedicated plot and access lane.
      polygon(ctx, [[x-47*s,y+17*s],[x+45*s,y+17*s],[x+56*s,y+52*s],[x-57*s,y+52*s]], '#9aaa8d', 'rgba(38,72,57,.45)');
      polygon(ctx, [[x-38*s,y+23*s],[x+38*s,y+23*s],[x+46*s,y+46*s],[x-46*s,y+46*s]], '#647d73');
      // Location-specific building.
      roundedRect(ctx,x-24*s,y-29*s,48*s,43*s,5*s,site.building,'#718d81');
      roundedRect(ctx,x-28*s,y-34*s,56*s,10*s,3*s,site.roof);
      for(let j=0;j<3;j++) roundedRect(ctx,x-17*s+j*13*s,y-17*s,8*s,9*s,2*s,'#a8d8d0');
      // Charging point and a customer vehicle.
      roundedRect(ctx,x+25*s,y+20*s,7*s,18*s,2*s,'#e8eee0','#526e60');
      ctx.fillStyle='#baf18b'; ctx.fillRect(x+27*s,y+23*s,3*s,4*s);
      drawCar(x-9*s,y+36*s,s*.47,site.car,false,0,.95);
      if (property.worker) drawWorker(x+38*s,y+42*s,s*.62,index*1.7,'#e6bd70');
      // Status badge, visible at a glance.
      roundedRect(ctx,x-36*s,y-49*s,72*s,13*s,6*s,'rgba(20,49,43,.82)');
      ctx.fillStyle='#e7f4d7'; ctx.font=`bold ${Math.max(7,8*s)}px system-ui`; ctx.textAlign='center'; ctx.fillText(site.label,x,y-40*s);
      if (!property.worker) {
        ctx.fillStyle='#ffcf7c'; ctx.beginPath(); ctx.arc(x+40*s,y-28*s,3*s,0,Math.PI*2); ctx.fill();
      }
    });
  }

  function drawWorld() {
    const w = viewW; const h = viewH;
    if (window.VVX && VVX.drawLocation(w, h)) { onMain = false; return; }
    onMain = true;
    drawBackground(w,h);
    const mobile = w < 740;
    const sceneCx = mobile ? w*.5 : w*.48;
    const short = h < 500;
    if (short) ctx.translate(0, -h * .02);
    const scale = short ? .85 : mobile ? Math.min(w / 330, h / 650, 1.2) : Math.min(w / 1100, h / 650, 1.05);
    const buildingY = h * (mobile ? .47 : .48);
    const roadY = h * .69;

    // Trees and landscape dressing.
    drawTree(w*.08, h*.65, scale*.8, '#3d775e');
    drawTree(w*.17, h*.62, scale*.7, '#4a8767');
    drawTree(w*.86, h*.61, scale*.85, '#39755e');
    drawTree(w*.95, h*.66, scale*.65, '#53896a');
    if (state.level >= 2) { drawTree(w*.29,h*.6,scale*.55,'#4b8866'); drawTree(w*.77,h*.62,scale*.62,'#4b8866'); }

    // Station lot.
    const lotX = mobile ? w*.06 : w*.23;
    const lotW = mobile ? w*.88 : w*.55;
    polygon(ctx, [[lotX,h*.55],[lotX+lotW,h*.55],[lotX+lotW+25,h*.82],[lotX-25,h*.82]], '#c4c7c2', 'rgba(20,30,30,.4)');
    polygon(ctx, [[lotX+16,h*.57],[lotX+lotW-15,h*.57],[lotX+lotW+5,h*.79],[lotX-5,h*.79]], '#6c7478');

    // Small solar structure / station building.
    const buildingScale = scale * (mobile ? .77 : .92);
    drawBuilding(sceneCx, buildingY, buildingScale);
    if (state.upgrades.solar > 0) drawSolarCanopy(sceneCx, buildingY + 79*buildingScale, 250*buildingScale, 42*buildingScale);

    // Charger bays and vehicles. Bays grow outward as the player expands.
    const capacity = getCapacity();
    const maxDraw = Math.min(capacity, 7);
    const slotGap = Math.min(87*scale, (lotW - 45) / Math.max(2,maxDraw));
    const slotStart = sceneCx - ((maxDraw-1)*slotGap)/2;
    for(let i=0;i<maxDraw;i++) {
      const x = slotStart + i*slotGap;
      const y = roadY - 14*scale;
      // Parking stall lines.
      ctx.strokeStyle = 'rgba(230,242,210,.58)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x-28*scale,y+35*scale); ctx.lineTo(x-20*scale,y+88*scale); ctx.moveTo(x+29*scale,y+35*scale); ctx.lineTo(x+37*scale,y+88*scale); ctx.stroke();
      drawCharger(x+27*scale, y+2*scale, Math.min(scale, slotGap / 62), i >= 2, state.cars.some((car) => car.slot === i && !car.leaving));
      const car = state.cars.find((entry) => entry.slot === i && !entry.leaving);
      if (car) {
        const reveal = Math.min(1, car.arrival);
        car._x = x; car._y = y;
        const cs = Math.min(scale * 1.15, slotGap / 78);
        drawCar(x-5*scale - (1-reveal)*60, y+47*scale, cs, car.color, car.premium, 0, reveal);
        drawWorker(x-30*scale, y+76*scale, Math.min(scale*.9, slotGap / 70), i*1.7, ['#f3a76d','#8cc9e8','#d9a6e8'][i%3]);
        // Charge progress bar above each car.
        roundedRect(ctx, x-24*scale, y+18*scale, 47*scale, 5*scale, 3*scale, 'rgba(12,35,35,.55)');
        roundedRect(ctx, x-24*scale, y+18*scale, 47*scale*car.progress, 5*scale, 3*scale, '#c6f17c');
      }
    }

    // Café/solar additions make the station visually richer.
    if (state.upgrades.cafe > 0) {
      ctx.fillStyle = '#f4d59b'; ctx.font = `${Math.max(8,10*scale)}px system-ui`; ctx.textAlign='center';
      ctx.fillText('FRESH COFFEE', sceneCx+66*buildingScale, buildingY+84*buildingScale);
    }
    if (state.upgrades.battery > 0) {
      const bx = sceneCx - 110*buildingScale; const by = buildingY + 76*buildingScale;
      roundedRect(ctx,bx-17*buildingScale,by-17*buildingScale,36*buildingScale,34*buildingScale,5*buildingScale,'#3d5e68','#b7ded2');
      roundedRect(ctx,bx-9*buildingScale,by-10*buildingScale,20*buildingScale,17*buildingScale,3*buildingScale,'#9ce9d1');
      ctx.fillStyle='#284d4a'; ctx.font=`bold ${Math.max(7,9*scale)}px system-ui`; ctx.textAlign='center'; ctx.fillText('BATT',bx,by+2*buildingScale);
    }
    if (state.upgrades.mechanic > 0) {
      const mx=sceneCx+130*buildingScale, my=buildingY+91*buildingScale;
      roundedRect(ctx,mx-25*buildingScale,my-12*buildingScale,50*buildingScale,24*buildingScale,7*buildingScale,'#ded7b9','#7b8070');
      ctx.fillStyle='#425d51'; ctx.font=`bold ${Math.max(7,8*scale)}px system-ui`; ctx.textAlign='center'; ctx.fillText('SERVICE',mx,my+3*buildingScale);
    }

    // Cars on the road / visitors approaching.
    if (state.started) {
      const roadCars = Math.min(3, state.waiting);
      for(let i=0;i<roadCars;i++) drawCar(w*.23 + i*47*scale, h*.75, scale*.62, ['#dfe7d8','#87b7c2','#c7a17d'][i], false, 0, .9);
    }

    // Real-estate investments appear in the city skyline.
    if (state.properties.mall) {
      const mx=w*.73, my=h*.34;
      roundedRect(ctx,mx-48*scale,my-18*scale,105*scale,75*scale,7*scale,'#d8e4dc','#78988a');
      roundedRect(ctx,mx-40*scale,my-9*scale,89*scale,20*scale,3*scale,'#7fc5c0');
      ctx.fillStyle='#294e4c'; ctx.font=`bold ${Math.max(8,11*scale)}px system-ui`; ctx.textAlign='center'; ctx.fillText('MALL',mx+4*scale,my+43*scale);
    }
    if (state.properties.office) {
      const ox=w*.84, oy=h*.29; roundedRect(ctx,ox-23*scale,oy,47*scale,95*scale,4*scale,'#719a9a','#c4dfcf');
      ctx.fillStyle='#d7f2d9'; for(let r=0;r<5;r++) for(let c=0;c<2;c++) ctx.fillRect(ox-14*scale+c*18*scale,oy+12*scale+r*15*scale,8*scale,7*scale);
    }
    if (state.properties.homes) {
      const hx=w*.13, hy=h*.40; for(let i=0;i<2;i++){ const x=hx+i*42*scale; polygon(ctx,[[x-18*scale,hy],[x,hy-22*scale],[x+18*scale,hy]],'#c98269'); roundedRect(ctx,x-15*scale,hy,30*scale,34*scale,3*scale,'#e5d7b8','#9a9a78'); }
    }

    // Main-site technician walks between the service shed and charger bays.
    if (state.mainWorker) drawWorker(sceneCx + 168*buildingScale + Math.sin(state.elapsed*1.7)*9*buildingScale, buildingY + 128*buildingScale, buildingScale*.78, .8, '#e6bd70');

    // Every acquired location is rendered as its own live charging outpost.
    drawRemoteStations(w, h, scale);

  }

  function resize() {
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.max(1, Math.floor(viewW*dpr));
    canvas.height = Math.max(1, Math.floor(viewH*dpr));
    ctx.setTransform(dpr,0,0,dpr,0,0);
  }

  function frame(now) {
    if (!lastFrame) lastFrame = now;
    const dt = Math.min(.05, Math.max(0, (now-lastFrame)/1000));
    lastFrame = now;
    update(dt);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    drawWorld();
    drawFx(dt);
    markAffordable(dt);
    requestAnimationFrame(frame);
  }

  function handleFirstInput() {
    if (!state.started && !state.paused && !state.levelComplete) startGameFromInput();
  }

  $('buildList').addEventListener('click', (event) => {
    const propertyButton = event.target.closest('[data-property]');
    if (propertyButton) { investProperty(propertyButton.dataset.property, propertyButton.dataset.mode); return; }
    const button = event.target.closest('[data-upgrade]');
    if (!button) return;
    const before = state.cash;
    buyUpgrade(button.dataset.upgrade);
    if (state.cash < before) { if (navigator.vibrate) navigator.vibrate(20); burst(viewW / 2, viewH * .5, 'Upgraded!'); beep(440, 880); }
  });
  $('cityButton').addEventListener('click', () => { $('cityOverlay').hidden = false; renderCityMap(); });
  $('chartsButton').addEventListener('click', () => { $('analyticsOverlay').hidden = false; renderAnalytics(); });
  document.querySelectorAll('[data-close]').forEach(btn => btn.addEventListener('click', () => { $(btn.dataset.close).hidden = true; }));
  $('collectButton').addEventListener('click', collectEarnings);
  $('pauseButton').addEventListener('click', togglePause);
  $('resumeButton').addEventListener('click', resumeGame);
  $('continueButton').addEventListener('click', nextLevel);
  $('resetButton').addEventListener('click', resetSave);
  $('challengeAction').addEventListener('click', solveChallenge);
  $('challengeDismiss').addEventListener('click', dismissChallenge);

  root.addEventListener('pointerdown', (event) => {
    pointerDown = true;
    touchLike = event.pointerType === 'touch';
    if (!event.target.closest('button')) handleFirstInput();
  }, { passive: true });
  root.addEventListener('pointerup', () => { pointerDown = false; }, { passive: true });

  window.addEventListener('keydown', (event) => {
    if (['ArrowDown','ArrowUp','ArrowLeft','ArrowRight',' ','Spacebar'].includes(event.key)) event.preventDefault();
    if (event.key === 'Escape' || event.key.toLowerCase() === 'p') {
      if (state.paused) resumeGame(); else togglePause();
    }
    if (event.key === ' ' && state.paused) resumeGame();
  });
  window.addEventListener('resize', resize, { passive: true });
  if (window.visualViewport) visualViewport.addEventListener('resize', resize, { passive: true });
  window.addEventListener('wheel', (event) => {
    if (!event.target || !event.target.closest || !event.target.closest('.build-list')) event.preventDefault();
  }, { passive: false });
  window.addEventListener('contextmenu', (event) => event.preventDefault());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.started && !state.paused && !state.levelComplete) {
      state.paused = true;
      stopGameplay();
      $('pauseOverlay').hidden = false;
    }
  });
  window.addEventListener('pagehide', stopGameplay);

  // Local development works without PokiSDK. In Poki, initialization failures are non-fatal.
  async function initialize() {
    loadGame();
    resize();
    updateUI();
    const sdk = window.PokiSDK;
    if (sdk && typeof sdk.init === 'function') {
      try { await sdk.init(); state.sdkLoaded = true; }
      catch (_) { state.sdkLoaded = false; }
    }
    markGameLoaded();
    updateUI();
    if (state.levelComplete) {
      const mission = getLevelData();
      $('levelOverlayTitle').textContent = state.level === 1 ? 'Your first hub is thriving!' : mission.title;
      $('levelOverlayText').textContent = `You served ${state.totalServed} drivers and earned the road's trust. A bigger network is ready.`;
      $('levelOverlayReward').textContent = `+$${mission.reward.toLocaleString('en-US')} BONUS`;
      $('levelOverlay').hidden = false;
    }
    requestAnimationFrame(frame);
    if (state.savedGame && state.totalServed > 0 && !state.levelComplete) showToast('Welcome back, your network is saved!', '#d7ff8e');
  }

  window.__VV = { state, $, showToast, updateUI, saveGame, formatMoney, ctx, drawBackground, drawCar, drawCharger, drawWorker, roundedRect, polygon, start: startGameFromInput, stop: stopGameplay, play: startGameplay, lastFrame: () => { lastFrame = performance.now(); }, cap: getCapacity, ipm: getIncomePerMinute, level: getLevelData, priceOf };
  initialize();
})();
