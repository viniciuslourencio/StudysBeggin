export const MAX_OFFLINE_SECONDS = 8 * 60 * 60;

export const ISLANDS = [
  { chapter: 'Mar de Âmbar', name: 'Porto das Brumas', enemy: 'Caranguejo de Coral' },
  { chapter: 'Mar de Âmbar', name: 'Farol das Conchas', enemy: 'Gaivota Ladina' },
  { chapter: 'Mar de Âmbar', name: 'Jardins de Sal', enemy: 'Guardião das Marés' },
  { chapter: 'Mar de Âmbar', name: 'Enseada Dourada', enemy: 'Capitã Víbora' },
  { chapter: 'Corrente Esmeralda', name: 'Vila das Copas', enemy: 'Javali Musgoso' },
  { chapter: 'Corrente Esmeralda', name: 'Cachoeira Celeste', enemy: 'Serpente de Nuvem' },
  { chapter: 'Corrente Esmeralda', name: 'Ruínas do Vendaval', enemy: 'Sentinela Antiga' },
  { chapter: 'Corrente Esmeralda', name: 'Baía dos Sussurros', enemy: 'Corsário Nebuloso' },
  { chapter: 'Oceano do Crepúsculo', name: 'Arquipélago Rubro', enemy: 'Tubarão de Cinzas' },
  { chapter: 'Oceano do Crepúsculo', name: 'Jardim Submerso', enemy: 'Rainha das Águas' },
  { chapter: 'Oceano do Crepúsculo', name: 'Penhasco do Fim', enemy: 'Colosso de Pedra' },
  { chapter: 'Oceano do Crepúsculo', name: 'Ilha da Aurora', enemy: 'Lorde do Horizonte' },
];

export function createInitialState() {
  return {
    coins: 120,
    islandIndex: 0,
    progress: 0,
    crewLevel: 1,
    shipLevel: 1,
    complete: false,
  };
}

export function getPower(state) {
  return state.crewLevel * 2 + state.shipLevel;
}

export function getCoinsPerSecond(state) {
  return 1 + state.shipLevel * 2 + Math.floor((state.crewLevel - 1) / 2);
}

export function getUpgradeCost(state, upgrade) {
  if (upgrade === 'crew') return 45 * state.crewLevel;
  if (upgrade === 'ship') return 55 * state.shipLevel;
  return Infinity;
}

export function advanceExpedition(state, points) {
  const next = { ...state };
  let remaining = Math.max(0, Number.isFinite(points) ? points : 0);

  while (remaining > 0 && !next.complete) {
    const needed = 100 - next.progress;
    if (remaining < needed) {
      next.progress += remaining;
      break;
    }

    remaining -= needed;
    next.coins += 35 + next.islandIndex * 12;
    if (next.islandIndex === ISLANDS.length - 1) {
      next.progress = 100;
      next.complete = true;
    } else {
      next.islandIndex += 1;
      next.progress = 0;
    }
  }

  return next;
}

export function tick(state, seconds = 1) {
  const duration = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  if (duration === 0 || state.complete) return { ...state };

  const funded = {
    ...state,
    coins: state.coins + getCoinsPerSecond(state) * duration,
  };
  return advanceExpedition(funded, getPower(state) * duration);
}

export function buyUpgrade(state, upgrade) {
  const cost = getUpgradeCost(state, upgrade);
  if (!Number.isFinite(cost) || state.coins < cost) return { ...state };
  if (upgrade === 'crew') return { ...state, coins: state.coins - cost, crewLevel: state.crewLevel + 1 };
  if (upgrade === 'ship') return { ...state, coins: state.coins - cost, shipLevel: state.shipLevel + 1 };
  return { ...state };
}

export function attack(state) {
  if (state.complete) return { ...state };
  return advanceExpedition({ ...state, coins: state.coins + 1 }, getPower(state));
}

export function loadGame(serialized, now = Date.now()) {
  let saved;
  try {
    saved = JSON.parse(serialized);
  } catch {
    return { state: createInitialState(), offlineSeconds: 0, coinsEarned: 0 };
  }
  if (!saved || typeof saved !== 'object' || !saved.state) {
    return { state: createInitialState(), offlineSeconds: 0, coinsEarned: 0 };
  }

  const base = createInitialState();
  const raw = saved.state;
  const safeNumber = (value, fallback, min, max = Number.MAX_SAFE_INTEGER) =>
    Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
  const state = {
    coins: safeNumber(raw.coins, base.coins, 0),
    islandIndex: Math.floor(safeNumber(raw.islandIndex, 0, 0, ISLANDS.length - 1)),
    progress: safeNumber(raw.progress, 0, 0, 100),
    crewLevel: Math.floor(safeNumber(raw.crewLevel, 1, 1)),
    shipLevel: Math.floor(safeNumber(raw.shipLevel, 1, 1)),
    complete: raw.complete === true,
  };
  const elapsed = Math.max(0, now - safeNumber(saved.savedAt, now, 0, now));
  const offlineSeconds = Math.min(MAX_OFFLINE_SECONDS, Math.floor(elapsed / 1000));
  const updated = tick(state, offlineSeconds);
  return {
    state: updated,
    offlineSeconds,
    coinsEarned: Math.max(0, updated.coins - state.coins),
  };
}

export function saveGame(state, now = Date.now()) {
  return JSON.stringify({ state, savedAt: now });
}
