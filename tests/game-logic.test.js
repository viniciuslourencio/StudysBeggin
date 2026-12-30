import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ISLANDS,
  MAX_OFFLINE_SECONDS,
  attack,
  advanceExpedition,
  buyUpgrade,
  createInitialState,
  getCoinsPerSecond,
  getPower,
  getUpgradeCost,
  loadGame,
  saveGame,
  tick,
} from '../src/game-logic.js';

test('an idle tick earns coins and advances the current expedition', () => {
  const initial = createInitialState();
  const next = tick(initial, 10);

  assert.equal(next.coins, initial.coins + getCoinsPerSecond(initial) * 10);
  assert.equal(next.progress, getPower(initial) * 10);
  assert.equal(initial.progress, 0);
});

test('crossing a stage boundary grants a reward and starts the next stage', () => {
  const initial = { ...createInitialState(), progress: 95 };
  const next = advanceExpedition(initial, 10);

  assert.equal(next.islandIndex, 1);
  assert.equal(next.progress, 5);
  assert.equal(next.coins, initial.coins + 35);
});

test('the final stage can be completed only once', () => {
  const finalStage = { ...createInitialState(), islandIndex: ISLANDS.length - 1, progress: 99 };
  const completed = advanceExpedition(finalStage, 5);
  const after = tick(completed, 60);

  assert.equal(completed.complete, true);
  assert.equal(completed.progress, 100);
  assert.deepEqual(after, completed);
});

test('upgrades charge their cost and increase the expected stat', () => {
  const initial = createInitialState();
  const trained = buyUpgrade(initial, 'crew');
  const upgradedShip = buyUpgrade(initial, 'ship');

  assert.equal(trained.coins, initial.coins - getUpgradeCost(initial, 'crew'));
  assert.equal(getPower(trained), getPower(initial) + 2);
  assert.equal(getCoinsPerSecond(upgradedShip), getCoinsPerSecond(initial) + 2);
  assert.deepEqual(buyUpgrade({ ...initial, coins: 0 }, 'crew'), { ...initial, coins: 0 });
});

test('manual attack advances the expedition and adds a coin', () => {
  const initial = createInitialState();
  const next = attack(initial);

  assert.equal(next.progress, getPower(initial));
  assert.equal(next.coins, initial.coins + 1);
});

test('saving and loading grants capped offline progress', () => {
  const initial = createInitialState();
  const savedAt = 1_000_000;
  const restored = loadGame(saveGame(initial, savedAt), savedAt + (MAX_OFFLINE_SECONDS + 100) * 1000);

  assert.equal(restored.offlineSeconds, MAX_OFFLINE_SECONDS);
  const stageRewards = ISLANDS.reduce((total, _, index) => total + 35 + index * 12, 0);
  assert.equal(restored.state.coins, initial.coins + getCoinsPerSecond(initial) * MAX_OFFLINE_SECONDS + stageRewards);
  assert.equal(restored.state.islandIndex, ISLANDS.length - 1);
});

test('invalid saved data safely starts a new game', () => {
  assert.deepEqual(loadGame('{bad').state, createInitialState());
  assert.deepEqual(loadGame('null').state, createInitialState());
});
