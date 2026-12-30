import {
  ISLANDS,
  attack,
  buyUpgrade,
  createInitialState,
  getCoinsPerSecond,
  getPower,
  getUpgradeCost,
  loadGame,
  saveGame,
  tick,
} from './game-logic.js';

const SAVE_KEY = 'mares-e-lendas-save';
const numberFormat = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => document.querySelectorAll(selector);
let state = createInitialState();
let activeTab = 'voyage';
let toastTimer;

function showToast(message) {
  const toast = $('#toast');
  toast.textContent = message;
  toast.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('visible'), 3200);
}

function persist() {
  try {
    localStorage.setItem(SAVE_KEY, saveGame(state));
  } catch {
    showToast('Não foi possível salvar neste navegador.');
  }
}

function renderMap() {
  $('#map-list').innerHTML = ISLANDS.map((island, index) => {
    const reached = index <= state.islandIndex;
    const current = index === state.islandIndex;
    const completed = index < state.islandIndex || state.complete;
    const status = completed ? 'Concluída' : current ? 'Em exploração' : 'Ainda distante';
    const icon = completed ? '✓' : current ? '⚓' : '✦';
    return `<article class="map-stop ${current ? 'current' : ''} ${reached ? '' : 'locked'}">
      <span class="map-stop-icon" aria-hidden="true">${icon}</span>
      <div><span class="map-stop-chapter">${island.chapter} · FASE ${String(index + 1).padStart(2, '0')}</span>
      <h3>${island.name}</h3><p>${island.enemy}</p></div>
      <span class="map-stop-status">${status}</span>
    </article>`;
  }).join('');
}

function render() {
  const island = ISLANDS[state.islandIndex];
  const progress = Math.floor(state.progress);
  $('#coins').textContent = numberFormat.format(state.coins);
  $('#chapter-name').textContent = island.chapter.toLocaleUpperCase('pt-BR');
  $('#stage-number').textContent = `FASE ${String(state.islandIndex + 1).padStart(2, '0')} / ${ISLANDS.length}`;
  $('#island-name').textContent = island.name;
  $('#enemy-name').textContent = state.complete ? 'Guardião derrotado' : island.enemy;
  $('#progress-value').textContent = `${progress}%`;
  $('#progress-fill').style.width = `${progress}%`;
  $('#progress-bar').setAttribute('aria-valuenow', progress);
  $('#power-value').textContent = numberFormat.format(getPower(state));
  $('#rate-value').textContent = numberFormat.format(getCoinsPerSecond(state));
  $('#crew-level').textContent = `NÍVEL ${state.crewLevel}`;
  $('#ship-level').textContent = `NÍVEL ${state.shipLevel}`;
  const crewCost = getUpgradeCost(state, 'crew');
  const shipCost = getUpgradeCost(state, 'ship');
  $('#crew-cost').textContent = numberFormat.format(crewCost);
  $('#ship-cost').textContent = numberFormat.format(shipCost);
  $('#buy-crew').setAttribute('aria-label', `Treinar o bando por ${numberFormat.format(crewCost)} moedas`);
  $('#buy-ship').setAttribute('aria-label', `Reforçar o navio por ${numberFormat.format(shipCost)} moedas`);
  $('#buy-crew').disabled = state.coins < crewCost;
  $('#buy-ship').disabled = state.coins < shipCost;
  $('#attack-button').disabled = state.complete;
  $('#attack-button').querySelector('strong').textContent = state.complete ? 'A lenda está completa!' : 'Dar uma mão ao bando';
  $$('.tab').forEach((tab) => tab.classList.toggle('active', tab.dataset.tab === activeTab));
  $$('.screen').forEach((screen) => screen.classList.toggle('hidden', screen.dataset.screen !== activeTab));
  if (activeTab === 'map') renderMap();
}

$$('.tab').forEach((tab) => tab.addEventListener('click', () => {
  activeTab = tab.dataset.tab;
  render();
}));

$('#buy-crew').addEventListener('click', () => {
  const previous = state;
  state = buyUpgrade(state, 'crew');
  if (state.crewLevel > previous.crewLevel) showToast('O bando ficou mais forte!');
  render();
  persist();
});

$('#buy-ship').addEventListener('click', () => {
  const previous = state;
  state = buyUpgrade(state, 'ship');
  if (state.shipLevel > previous.shipLevel) showToast('Seu navio está mais resistente!');
  render();
  persist();
});

$('#attack-button').addEventListener('click', () => {
  state = attack(state);
  render();
  persist();
});

try {
  const saved = localStorage.getItem(SAVE_KEY);
  if (saved) {
    const result = loadGame(saved);
    state = result.state;
    if (result.offlineSeconds > 0) {
      const hours = Math.floor(result.offlineSeconds / 3600);
      const minutes = Math.floor((result.offlineSeconds % 3600) / 60);
      showToast(`Enquanto você esteve fora, o bando trouxe ${numberFormat.format(result.coinsEarned)} moedas${hours ? ` e navegou por ${hours}h` : minutes ? ` e navegou por ${minutes} min` : ''}.`);
    }
  }
} catch {
  state = createInitialState();
}

render();
setInterval(() => {
  state = tick(state);
  render();
  persist();
}, 1000);
window.addEventListener('pagehide', persist);
