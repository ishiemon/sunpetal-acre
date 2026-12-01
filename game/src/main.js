// Boot, fixed-timestep loop, audio/ARIA integration, and screen state machine for Sunpetal Acre.

import { SCREENS, STEP, PHASES } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENTS } from './world.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '1', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 1;

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');

const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function announce(message) {
  if (statusEl) statusEl.textContent = message;
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, { muted: false });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function playEventAudio(events) {
  if (!events) return;
  if (events & EVENTS.BLOOM) audio.play('bloom');
  else if (events & EVENTS.GOAL) audio.play('goal');
  else if (events & EVENTS.BONK) audio.play('bonk');
  else if (events & EVENTS.HARVEST) audio.play('harvest');
  else if (events & EVENTS.WATER) audio.play('water');
  else if (events & EVENTS.PLANT) audio.play('plant');
  else if (events & EVENTS.BUY) audio.play('buy');
  else if (events & EVENTS.TROWEL) audio.play('trowel');
  else if (events & EVENTS.REFILL) audio.play('refill');
  else if (events & EVENTS.CROW) audio.play('crow');
  else if (events & (EVENTS.DAY_END | EVENTS.SEASON_END)) audio.play('dayEnd');
}

function runGame() {
  let screen = SCREENS.TITLE;
  // Seed the title backdrop with a lush mid-season showcase garden before pressing Play.
  stageShot('cover', world);

  const input = createInput(canvas, () => ({ screen, state: world.state }));
  let accumulator = 0;
  let last = performance.now();
  let lastNarration = '';

  function syncScreenFromPhase() {
    if (screen === SCREENS.TITLE || screen === SCREENS.ALMANAC) return;
    if (world.state.phase === PHASES.SEASON_END) screen = SCREENS.SEASON_END;
    else if (world.state.phase === PHASES.DAY_SUMMARY) screen = SCREENS.DAY_SUMMARY;
    else screen = SCREENS.PLAYING;
  }

  function startFreshSeason() {
    world.reset();
    accumulator = 0;
    screen = SCREENS.PLAYING;
    announce('Spring Day 1 started at Sunpetal Acre.');
  }

  function handleUiEvents() {
    const uiEvents = input.takeUiEvents();
    for (const evt of uiEvents) {
      if (evt === 'startGame' || evt === 'restartGame') {
        startFreshSeason();
      } else if (evt === 'toggleAlmanac') {
        if (screen === SCREENS.PLAYING) {
          screen = SCREENS.ALMANAC;
          announce('Garden Almanac opened.');
        } else if (screen === SCREENS.ALMANAC) {
          screen = SCREENS.PLAYING;
          announce('Garden Almanac closed.');
        }
      } else if (evt === 'toggleMute') {
        const muted = audio.toggleMute();
        announce(muted ? 'Sound muted.' : 'Sound enabled.');
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;

    handleUiEvents();
    const pendingActions = input.takeActions();

    if (screen === SCREENS.PLAYING || screen === SCREENS.DAY_SUMMARY) {
      let actionsApplied = false;
      while (accumulator >= STEP) {
        const actions = actionsApplied ? [] : pendingActions;
        actionsApplied = true;
        const events = world.step(STEP, actions);
        playEventAudio(events);
        syncScreenFromPhase();
        accumulator -= STEP;
      }
      if (!actionsApplied && pendingActions.length > 0) {
        const events = world.step(0, pendingActions);
        playEventAudio(events);
        syncScreenFromPhase();
      }
    } else {
      accumulator = 0;
    }

    const latest = world.state.eventLog[world.state.eventLog.length - 1] ?? '';
    if (latest !== lastNarration) {
      lastNarration = latest;
      if (screen !== SCREENS.TITLE) announce(latest);
    }

    renderer.draw(world.state, screen, {
      hover: input.getHover(),
      muted: audio.isMuted(),
    });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREENS.PLAYING) {
      screen = SCREENS.ALMANAC;
      announce('Paused in Garden Almanac.');
    }
  });

  announce('Sunpetal Acre. Click Play Season or press Space to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
