// Deterministic screenshot scenes (?shot=cover|bloom|almanac|harvest) and scripted season driver.
// Plays the real rules forward from a fresh world using a deterministic gardener.

import { DAY_DURATION, PHASES, SCREENS, SEASON_DAYS, STEP, TOOLS } from './config.js';
import { CROPS, CROPS_BY_ID } from './crops.js';

const SHOP_GOALS = {
  beet: 3,
  strawberry: 3,
  tomato: 4,
  corn: 3,
  cauliflower: 2,
  eggplant: 2,
  melon: 2,
  pumpkin: 2,
};

function pickBestSeedToPlant(state) {
  const daysLeft = SEASON_DAYS - state.day + 1;
  // Prefer varieties not yet harvested and not currently planted, so we hit >= 6 varieties.
  const plantedSet = new Set(state.beds.filter((b) => b.cropId).map((b) => b.cropId));
  let best = null;
  let bestScore = -1;
  for (const crop of CROPS) {
    if ((state.seeds[crop.id] ?? 0) <= 0) continue;
    const unharvestedBonus = state.harvested[crop.id] === 0 && !plantedSet.has(crop.id) ? 1000 : 0;
    const canFinish = crop.daysToRipe <= daysLeft + 0.6 ? 500 : 0;
    const valueScore = crop.sellPrice;
    const score = unharvestedBonus + canFinish + valueScore;
    if (score > bestScore) {
      bestScore = score;
      best = crop.id;
    }
  }
  return best;
}

function nextBuyAction(state, boughtCounts) {
  const daysLeft = SEASON_DAYS - state.day + 1;
  // First ensure at least 6 different varieties get acquired before mid-season.
  const priorityOrder = [
    'cauliflower',
    'eggplant',
    'melon',
    'pumpkin',
    'tomato',
    'strawberry',
    'beet',
    'corn',
  ];
  for (const cropId of priorityOrder) {
    const crop = CROPS_BY_ID[cropId];
    if (crop.daysToRipe > daysLeft + 0.4) continue;
    const target = SHOP_GOALS[cropId] ?? 1;
    if ((boughtCounts[cropId] ?? 0) < target && state.coins >= crop.seedPrice) {
      boughtCounts[cropId] = (boughtCounts[cropId] ?? 0) + 1;
      return { type: 'buy', cropId };
    }
  }

  // Reinvest surplus coins into profitable fast-ripening crops.
  const totalSeeds = Object.values(state.seeds).reduce((a, b) => a + b, 0);
  if (totalSeeds < 14) {
    const cashOrder = daysLeft >= 3 ? ['tomato', 'corn', 'strawberry', 'beet'] : ['beet', 'strawberry'];
    for (const cropId of cashOrder) {
      const crop = CROPS_BY_ID[cropId];
      if (crop.daysToRipe <= daysLeft + 0.4 && state.coins >= crop.seedPrice + 4) {
        return { type: 'buy', cropId };
      }
    }
  }
  return null;
}

function decideActions(state, boughtCounts, opts = {}) {
  const actions = [];

  if (state.phase === PHASES.DAY_SUMMARY) {
    for (let k = 0; k < 4; k += 1) {
      const buy = nextBuyAction(state, boughtCounts);
      if (!buy) break;
      // Only push one per tick or let world handle sequential buys.
      return [buy];
    }
    return [{ type: 'nextDay' }];
  }

  if (state.phase !== PHASES.PLAYING) return actions;

  // 1. Bonk Bramble immediately unless holding him in frame for the bloom shot.
  if (state.mole.active && !opts.holdMoleForBloom) {
    return [{ type: 'bonk', bedIndex: state.mole.bedIndex }];
  }

  // 2. Harvest any ripe Stage-4 bed (unless holding some ripe beds for cover showcase).
  for (const bed of state.beds) {
    if (bed.cropId && bed.stage === 4 && !(opts.holdRipe && bed.index < 4)) {
      return [{ type: 'harvest', bedIndex: bed.index }];
    }
  }

  // 3. Refill watering can if empty and any planted bed needs water.
  const needsWater = state.beds.find(
    (b) =>
      b.cropId &&
      b.index !== opts.reserveBloomBed &&
      b.stage < 4 &&
      !(opts.holdStage2Others && b.stage >= 2) &&
      (b.wilted || !b.waterBoostedToday || b.moisture < 0.4)
  );
  if (needsWater && state.pippa.canWater === 0) {
    return [{ type: 'refill' }];
  }

  // 4. Water planted beds that haven't had today's watering boost or are dry.
  if (needsWater && state.pippa.canWater > 0) {
    return [{ type: 'water', bedIndex: needsWater.index }];
  }

  // 5. Plant empty beds.
  const emptyBed = state.beds.find((b) => !b.cropId);
  if (emptyBed) {
    const cropId = pickBestSeedToPlant(state);
    if (cropId) {
      return [{ type: 'plant', bedIndex: emptyBed.index, cropId }];
    }
    const buy = nextBuyAction(state, boughtCounts);
    if (buy) return [buy];
  }

  return actions;
}

export function runScriptedSeason(world) {
  world.reset();
  const boughtCounts = {};
  const maxTicks = Math.ceil((SEASON_DAYS * (DAY_DURATION + 2)) / STEP);
  let decisionTick = 0;

  for (let tick = 0; tick < maxTicks; tick += 1) {
    if (world.state.phase === PHASES.SEASON_END) break;
    let actions = [];
    if (tick >= decisionTick) {
      actions = decideActions(world.state, boughtCounts);
      decisionTick = tick + (world.state.phase === PHASES.DAY_SUMMARY ? 2 : 18);
    }
    world.step(STEP, actions);
  }

  if (world.state.phase !== PHASES.SEASON_END) {
    while (world.state.phase !== PHASES.SEASON_END) {
      if (world.state.phase === PHASES.DAY_SUMMARY) world.advanceDay();
      else world.endDay();
    }
  }
  return world.state;
}

function stageBloomShot(world) {
  world.reset();
  const bought = {};
  const maxTicks = Math.ceil((4 * DAY_DURATION) / STEP);

  // Bed #6 (index 5) is our hero Sun-Gold Tomato reserved to pop into FIRST BLOOM!
  // All 12 beds are filled and at least Stage 1 (no empty or seed-only beds),
  // with >= 3 ripe (Stage 4), >= 2 flowering (Stage 3), >= 2 sprout (Stage 1),
  // Pippa standing right at Bed #6, and Bramble peeking from a different ripe bed.
  const heroBedIndex = 5;

  for (let tick = 0; tick < maxTicks; tick += 1) {
    const s = world.state;
    if (s.phase === PHASES.SEASON_END) break;

    const hero = s.beds[heroBedIndex];
    const allPastSeed = s.beds.every((b) => b.cropId !== null && b.stage >= 1);
    const ripeCount = s.beds.filter((b) => b.cropId && b.stage === 4).length;
    const floweringCount = s.beds.filter((b) => b.cropId && b.stage === 3).length;
    const sproutCount = s.beds.filter((b) => b.cropId && b.stage === 1).length;
    const pippaAtHero =
      s.pippa.bedIndex === heroBedIndex &&
      Math.hypot(s.pippa.x - s.pippa.targetX, s.pippa.y - s.pippa.targetY) < 2;

    const bloomReady =
      s.phase === PHASES.PLAYING &&
      allPastSeed &&
      hero &&
      hero.cropId === 'tomato' &&
      hero.stage === 2 &&
      hero.growth >= 2.48 &&
      !hero.waterBoostedToday &&
      !s.firstBloomSeen &&
      s.pippa.canWater > 0 &&
      pippaAtHero &&
      s.mole.active &&
      s.mole.bedIndex !== heroBedIndex &&
      !s.crow.active &&
      ripeCount >= 3 &&
      floweringCount >= 1 &&
      sproutCount >= 2;

    if (bloomReady) {
      world.step(STEP, [{ type: 'water', bedIndex: heroBedIndex }]);
      // Step 8 frames so water droplets are mid-arc while headline & mole remain active.
      for (let f = 0; f < 8; f += 1) {
        world.step(STEP, []);
      }
      return { screen: SCREENS.PLAYING };
    }

    let actions = [];
    if (tick % 12 === 0) {
      if (s.phase === PHASES.DAY_SUMMARY) {
        if (!bought.cauliflower && s.coins >= 10) {
          bought.cauliflower = true;
          actions = [{ type: 'buy', cropId: 'cauliflower' }];
        } else if (!bought.eggplant && s.coins >= 11) {
          bought.eggplant = true;
          actions = [{ type: 'buy', cropId: 'eggplant' }];
        } else if (!bought.melon && s.coins >= 14) {
          bought.melon = true;
          actions = [{ type: 'buy', cropId: 'melon' }];
        } else if (!bought.pumpkin && s.coins >= 16) {
          bought.pumpkin = true;
          actions = [{ type: 'buy', cropId: 'pumpkin' }];
        } else {
          actions = [{ type: 'nextDay' }];
        }
      } else if (s.phase === PHASES.PLAYING) {
        const holdMole =
          s.day === 3 &&
          allPastSeed &&
          ripeCount >= 3 &&
          floweringCount >= 1 &&
          sproutCount >= 2 &&
          hero &&
          hero.cropId === 'tomato' &&
          hero.growth >= 2.4;

        if (s.mole.active && !holdMole) {
          actions = [{ type: 'bonk', bedIndex: s.mole.bedIndex }];
        } else if (s.day === 1) {
          // Plant 3 ripe-bound beds (#1 tomato, #2 strawberry, #9 beet) and 1 flowering-bound bed (#4 corn)
          // late Day 1 so overnight Day 2->3 carries them to Stage 3 without claiming FIRST BLOOM!.
          if (!s.beds[3].cropId && s.dayTime >= 48) {
            actions = [{ type: 'plant', bedIndex: 3, cropId: 'corn' }];
          } else if (!s.beds[1].cropId && s.dayTime >= 54) {
            actions = [{ type: 'plant', bedIndex: 1, cropId: 'strawberry' }];
          } else if (!s.beds[8].cropId && s.dayTime >= 56) {
            actions = [{ type: 'plant', bedIndex: 8, cropId: 'beet' }];
          } else if (!s.beds[0].cropId && s.dayTime >= 63) {
            actions = [{ type: 'plant', bedIndex: 0, cropId: 'tomato' }];
          } else if (s.beds[3].cropId && !s.beds[3].waterBoostedToday && s.dayTime >= 62) {
            actions = [{ type: 'water', bedIndex: 3 }];
          } else if (s.beds[0].cropId && !s.beds[0].waterBoostedToday && s.dayTime >= 67) {
            actions = [{ type: 'water', bedIndex: 0 }];
          }
        } else if (s.day === 2) {
          if (!s.beds[5].cropId) {
            actions = [{ type: 'plant', bedIndex: 5, cropId: 'tomato' }];
          } else if (!s.beds[4].cropId && s.seeds.cauliflower > 0) {
            actions = [{ type: 'plant', bedIndex: 4, cropId: 'cauliflower' }];
          } else if (!s.beds[6].cropId && s.seeds.eggplant > 0) {
            actions = [{ type: 'plant', bedIndex: 6, cropId: 'eggplant' }];
          } else if (!s.beds[10].cropId && s.seeds.melon > 0) {
            actions = [{ type: 'plant', bedIndex: 10, cropId: 'melon' }];
          } else if (!s.beds[2].cropId && s.seeds.pumpkin > 0) {
            actions = [{ type: 'plant', bedIndex: 2, cropId: 'pumpkin' }];
          } else if (!s.beds[2].cropId && s.seeds.strawberry > 0) {
            actions = [{ type: 'plant', bedIndex: 2, cropId: 'strawberry' }];
          } else if (s.dayTime >= 42 && !s.beds[11].cropId && s.seeds.strawberry > 0) {
            actions = [{ type: 'plant', bedIndex: 11, cropId: 'strawberry' }];
          } else if (s.dayTime >= 46 && !s.beds[7].cropId && s.seeds.beet > 0) {
            actions = [{ type: 'plant', bedIndex: 7, cropId: 'beet' }];
          } else if (s.dayTime >= 48 && !s.beds[9].cropId && s.seeds.corn > 0) {
            actions = [{ type: 'plant', bedIndex: 9, cropId: 'corn' }];
          } else {
            const needW = s.beds.find((b) => {
              if (!b.cropId) return false;
              if ([7, 9, 11].includes(b.index)) return false;
              if ([0, 1, 3, 8].includes(b.index)) {
                return !b.waterBoostedToday || (s.dayTime >= 56 && b.moisture < 0.55);
              }
              return !b.waterBoostedToday || (s.dayTime >= 55 && b.moisture < 0.55);
            });
            if (needW) {
              actions =
                s.pippa.canWater === 0 ? [{ type: 'refill' }] : [{ type: 'water', bedIndex: needW.index }];
            }
          }
        } else if (s.day === 3) {
          const empty = s.beds.find((b) => !b.cropId);
          if (empty) {
            const fallbackCrop = CROPS.find((c) => (s.seeds[c.id] ?? 0) > 0)?.id;
            if (fallbackCrop) actions = [{ type: 'plant', bedIndex: empty.index, cropId: fallbackCrop }];
          } else {
            const needW = s.beds.find((b) => {
              if (!b.cropId || b.index === heroBedIndex) return false;
              // Push the 3 ripe-bound beds (#1, #2, #9) from Stage 3 -> Stage 4 RIPE.
              if ([0, 1, 8].includes(b.index) && b.stage === 3 && !b.waterBoostedToday) return true;
              // Ensure no bed stays at Stage 0 (seed-only) and sprout-bound beds reach Stage 1.
              if (b.stage === 0 && !b.waterBoostedToday) return true;
              if ([2, 4, 6, 10].includes(b.index) && b.stage === 1 && !b.waterBoostedToday) return true;
              return false;
            });
            if (needW) {
              actions =
                s.pippa.canWater === 0 ? [{ type: 'refill' }] : [{ type: 'water', bedIndex: needW.index }];
            } else if (s.pippa.canWater === 0) {
              actions = [{ type: 'refill' }];
            } else if (s.pippa.bedIndex !== heroBedIndex) {
              actions = [{ type: 'selectBed', bedIndex: heroBedIndex }];
            }
          }
        }
      }
    }
    world.step(STEP, actions);
  }

  return { screen: SCREENS.PLAYING };
}

export function stageShot(name, world) {
  if (name === 'bloom') {
    return stageBloomShot(world);
  }

  if (name === 'harvest') {
    runScriptedSeason(world);
    return { screen: SCREENS.SEASON_END };
  }

  world.reset();
  const boughtCounts = {};
  const targetDay = name === 'almanac' ? 5 : 4;
  const targetDayTime = name === 'almanac' ? 24 : 72;
  const maxTicks = Math.ceil((targetDay * DAY_DURATION) / STEP);
  let decisionTick = 0;

  for (let tick = 0; tick < maxTicks; tick += 1) {
    const s = world.state;
    if (s.day === targetDay && s.dayTime >= targetDayTime && s.phase === PHASES.PLAYING) {
      break;
    }
    let actions = [];
    if (tick >= decisionTick) {
      const holdRipe = name === 'cover' && s.day >= 3;
      actions = decideActions(s, boughtCounts, { holdRipe });
      decisionTick = tick + (s.phase === PHASES.DAY_SUMMARY ? 2 : 18);
    }
    world.step(STEP, actions);
  }

  if (name === 'almanac') {
    return { screen: SCREENS.ALMANAC };
  }

  // Cover: equip Watering Can so Pippa visibly holds it in front of the lush mixed-stage beds.
  world.selectTool(TOOLS.WATER);
  return { screen: SCREENS.TITLE };
}
