// Mouse and keyboard input mapper for Sunpetal Acre.
// Maps pointer coordinates and keyboard keys into world actions and UI screen events.

import {
  CANVAS,
  GRID,
  LAYOUT,
  SCREENS,
  TOOLS,
  TOOL_LIST,
  getBedRect,
  getPanelRowRect,
  getSummaryStallRect,
  getToolRect,
  getViewportTransform,
} from './config.js';
import { CROPS } from './crops.js';

function pointInRect(px, py, rect) {
  return (
    px >= rect.x &&
    px <= rect.x + rect.w &&
    py >= rect.y &&
    py <= rect.y + rect.h
  );
}

export function createInput(canvas, getContextState) {
  const actionQueue = [];
  const uiQueue = [];
  let hover = { kind: null, index: -1, x: -1, y: -1 };

  function toCanvasCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return { x: -1, y: -1 };
    const { scale, offsetX, offsetY } = getViewportTransform(canvas);
    const px = ((clientX - rect.left) * canvas.width) / rect.width;
    const py = ((clientY - rect.top) * canvas.height) / rect.height;
    return {
      x: (px - offsetX) / scale,
      y: (py - offsetY) / scale,
    };
  }

  function updateHover(x, y) {
    hover = { kind: null, index: -1, x, y };
    if (x < 0 || x > CANVAS.width || y < 0 || y > CANVAS.height) return;
    if (pointInRect(x, y, LAYOUT.well)) {
      hover.kind = 'well';
      return;
    }
    for (let i = 0; i < GRID.count; i += 1) {
      if (pointInRect(x, y, getBedRect(i))) {
        hover.kind = 'bed';
        hover.index = i;
        return;
      }
    }
    for (let i = 0; i < TOOL_LIST.length; i += 1) {
      if (pointInRect(x, y, getToolRect(i))) {
        hover.kind = 'tool';
        hover.index = i;
        return;
      }
    }
    for (let i = 0; i < CROPS.length; i += 1) {
      const row = getPanelRowRect(i);
      if (pointInRect(x, y, row.buyRect)) {
        hover.kind = 'buy';
        hover.index = i;
        return;
      }
      if (pointInRect(x, y, row)) {
        hover.kind = 'crop';
        hover.index = i;
        return;
      }
    }
  }

  function triggerBedClick(bedIndex, state) {
    actionQueue.push({ type: 'selectBed', bedIndex });
    if (state.mole.active && state.mole.bedIndex === bedIndex) {
      actionQueue.push({ type: 'bonk', bedIndex });
      return;
    }
    const bed = state.beds[bedIndex];
    const tool = state.pippa.tool;
    if (tool === TOOLS.SEED) {
      if (!bed.cropId) {
        actionQueue.push({ type: 'plant', bedIndex, cropId: state.pippa.selectedCropId });
      } else if (bed.stage === 4) {
        actionQueue.push({ type: 'harvest', bedIndex });
      } else {
        actionQueue.push({ type: 'water', bedIndex });
      }
    } else if (tool === TOOLS.WATER) {
      actionQueue.push({ type: 'water', bedIndex });
    } else if (tool === TOOLS.HARVEST) {
      actionQueue.push({ type: 'harvest', bedIndex });
    } else if (tool === TOOLS.TROWEL) {
      actionQueue.push({ type: 'trowel', bedIndex });
    }
  }

  function handlePointerDown(event) {
    const { x, y } = toCanvasCoords(event.clientX, event.clientY);
    updateHover(x, y);
    const { screen, state } = getContextState();

    if (pointInRect(x, y, LAYOUT.muteBtn)) {
      uiQueue.push('toggleMute');
      return;
    }

    if (screen === SCREENS.TITLE) {
      if (pointInRect(x, y, LAYOUT.titlePlayBtn) || pointInRect(x, y, LAYOUT.field)) {
        uiQueue.push('startGame');
      }
      return;
    }

    if (screen === SCREENS.ALMANAC) {
      if (pointInRect(x, y, LAYOUT.almanacCloseBtn) || pointInRect(x, y, LAYOUT.almanacBtn)) {
        uiQueue.push('toggleAlmanac');
      }
      return;
    }

    if (screen === SCREENS.SEASON_END) {
      if (pointInRect(x, y, LAYOUT.reportPlayBtn)) {
        uiQueue.push('restartGame');
      }
      return;
    }

    if (screen === SCREENS.DAY_SUMMARY) {
      if (pointInRect(x, y, LAYOUT.summaryNextBtn)) {
        actionQueue.push({ type: 'nextDay' });
        return;
      }
      for (let i = 0; i < CROPS.length; i += 1) {
        if (pointInRect(x, y, getSummaryStallRect(i))) {
          actionQueue.push({ type: 'buy', cropId: CROPS[i].id });
          return;
        }
      }
      return;
    }

    // Playing screen hits.
    if (pointInRect(x, y, LAYOUT.almanacBtn)) {
      uiQueue.push('toggleAlmanac');
      return;
    }
    if (pointInRect(x, y, LAYOUT.endDayBtn)) {
      actionQueue.push({ type: 'endDay' });
      return;
    }
    if (pointInRect(x, y, LAYOUT.well)) {
      actionQueue.push({ type: 'refill' });
      return;
    }

    for (let i = 0; i < TOOL_LIST.length; i += 1) {
      if (pointInRect(x, y, getToolRect(i))) {
        actionQueue.push({ type: 'selectTool', tool: TOOL_LIST[i].id });
        return;
      }
    }

    for (let i = 0; i < CROPS.length; i += 1) {
      const row = getPanelRowRect(i);
      if (pointInRect(x, y, row.buyRect)) {
        actionQueue.push({ type: 'buy', cropId: CROPS[i].id });
        return;
      }
      if (pointInRect(x, y, row)) {
        actionQueue.push({ type: 'selectCrop', cropId: CROPS[i].id });
        actionQueue.push({ type: 'selectTool', tool: TOOLS.SEED });
        return;
      }
    }

    for (let i = 0; i < GRID.count; i += 1) {
      if (pointInRect(x, y, getBedRect(i))) {
        triggerBedClick(i, state);
        return;
      }
    }
  }

  function handlePointerMove(event) {
    const { x, y } = toCanvasCoords(event.clientX, event.clientY);
    updateHover(x, y);
  }

  function moveCursor(dCol, dRow, state) {
    const cur = state.pippa.bedIndex ?? 0;
    let col = cur % GRID.cols;
    let row = Math.floor(cur / GRID.cols);
    col = Math.max(0, Math.min(GRID.cols - 1, col + dCol));
    row = Math.max(0, Math.min(GRID.rows - 1, row + dRow));
    actionQueue.push({ type: 'selectBed', bedIndex: row * GRID.cols + col });
  }

  function cycleCrop(delta, state) {
    const idx = CROPS.findIndex((c) => c.id === state.pippa.selectedCropId);
    const nextIdx = (Math.max(0, idx) + delta + CROPS.length) % CROPS.length;
    actionQueue.push({ type: 'selectCrop', cropId: CROPS[nextIdx].id });
  }

  function handleKeyDown(event) {
    const { screen, state } = getContextState();
    const key = event.key;

    if (key === 'm' || key === 'M') {
      uiQueue.push('toggleMute');
      return;
    }

    if (key === 'a' || key === 'A' || key === 'p' || key === 'P' || key === 'Escape') {
      if (screen === SCREENS.PLAYING || screen === SCREENS.ALMANAC) {
        event.preventDefault();
        uiQueue.push('toggleAlmanac');
      }
      return;
    }

    if (screen === SCREENS.TITLE) {
      if (key === ' ' || key === 'Enter') {
        event.preventDefault();
        uiQueue.push('startGame');
      }
      return;
    }

    if (screen === SCREENS.SEASON_END) {
      if (key === ' ' || key === 'Enter') {
        event.preventDefault();
        uiQueue.push('restartGame');
      }
      return;
    }

    if (screen === SCREENS.DAY_SUMMARY) {
      if (key === 'Enter' || key === ' ') {
        event.preventDefault();
        actionQueue.push({ type: 'nextDay' });
      }
      return;
    }

    if (screen !== SCREENS.PLAYING) return;

    if (key === '1') actionQueue.push({ type: 'selectTool', tool: TOOLS.SEED });
    else if (key === '2') actionQueue.push({ type: 'selectTool', tool: TOOLS.WATER });
    else if (key === '3') actionQueue.push({ type: 'selectTool', tool: TOOLS.HARVEST });
    else if (key === '4') actionQueue.push({ type: 'selectTool', tool: TOOLS.TROWEL });
    else if (key === 'ArrowLeft') {
      event.preventDefault();
      moveCursor(-1, 0, state);
    } else if (key === 'ArrowRight' || key === 'd' || key === 'D') {
      event.preventDefault();
      moveCursor(1, 0, state);
    } else if (key === 'ArrowUp' || key === 'w' || key === 'W') {
      event.preventDefault();
      moveCursor(0, -1, state);
    } else if (key === 'ArrowDown' || key === 's' || key === 'S') {
      event.preventDefault();
      moveCursor(0, 1, state);
    } else if (key === 'q' || key === 'Q') {
      cycleCrop(-1, state);
    } else if (key === 'e' || key === 'E') {
      cycleCrop(1, state);
    } else if (key === 'b' || key === 'B') {
      actionQueue.push({ type: 'buy', cropId: state.pippa.selectedCropId });
    } else if (key === 'r' || key === 'R') {
      actionQueue.push({ type: 'refill' });
    } else if (key === 'Enter') {
      event.preventDefault();
      actionQueue.push({ type: 'endDay' });
    } else if (key === ' ') {
      event.preventDefault();
      if (state.mole.active) {
        actionQueue.push({ type: 'bonk', bedIndex: state.mole.bedIndex });
      } else if (state.pippa.atWell) {
        actionQueue.push({ type: 'refill' });
      } else {
        triggerBedClick(state.pippa.bedIndex, state);
      }
    }
  }

  canvas.addEventListener('pointerdown', handlePointerDown);
  canvas.addEventListener('pointermove', handlePointerMove);
  window.addEventListener('keydown', handleKeyDown);

  return {
    takeActions() {
      return actionQueue.splice(0, actionQueue.length);
    },
    takeUiEvents() {
      return uiQueue.splice(0, uiQueue.length);
    },
    getHover() {
      return hover;
    },
    destroy() {
      canvas.removeEventListener('pointerdown', handlePointerDown);
      canvas.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('keydown', handleKeyDown);
    },
  };
}
