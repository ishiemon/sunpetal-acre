// Pure DOM-free simulation state and rules for Sunpetal Acre.
// Runs identically in browser and Node.js tests.

import {
  BONK_REWARD,
  CAN_CAPACITY,
  DAY_DURATION,
  GOAL_DEFS,
  GRID,
  LAYOUT,
  PHASES,
  SEASON_DAYS,
  STARTING_COINS,
  TOOLS,
  WEATHER,
  WEATHER_INFO,
  getBedCenter,
} from './config.js';
import { CROPS, CROPS_BY_ID, GROWTH_STAGES, STARTER_SEEDS } from './crops.js';

export const EVENTS = {
  NONE: 0,
  PLANT: 1 << 0,
  WATER: 1 << 1,
  HARVEST: 1 << 2,
  BONK: 1 << 3,
  BLOOM: 1 << 4,
  CROW: 1 << 5,
  BUY: 1 << 6,
  TROWEL: 1 << 7,
  REFILL: 1 << 8,
  DAY_END: 1 << 9,
  SEASON_END: 1 << 10,
  GOAL: 1 << 11,
  MOLE_EAT: 1 << 12,
};

function createEmptyCounts() {
  const counts = {};
  for (const crop of CROPS) counts[crop.id] = 0;
  return counts;
}

function createInitialSeeds() {
  const seeds = {};
  for (const crop of CROPS) seeds[crop.id] = STARTER_SEEDS[crop.id] ?? 0;
  return seeds;
}

function buildCalendar(rng) {
  const rest = [
    WEATHER.RAIN,
    WEATHER.SUN,
    WEATHER.CLOUD,
    WEATHER.RAIN,
    WEATHER.SUN,
    WEATHER.CLOUD,
    WEATHER.RAIN,
    WEATHER.SUN,
    WEATHER.CLOUD,
  ];
  const shuffled = rng.shuffle(rest);
  const days = [{ day: 1, weather: WEATHER.SUN, completed: false }];
  for (let i = 0; i < shuffled.length; i += 1) {
    days.push({ day: i + 2, weather: shuffled[i], completed: false });
  }
  return days;
}

function createBeds() {
  const beds = [];
  for (let index = 0; index < GRID.count; index += 1) {
    beds.push({
      index,
      id: index + 1,
      cropId: null,
      growth: 0,
      stage: 0,
      moisture: 0.55,
      wilted: false,
      waterBoostedToday: false,
      compostBonus: 0,
      splashTimer: 0,
      popTimer: 0,
    });
  }
  return beds;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function isValidBedIndex(index) {
  return Number.isInteger(index) && index >= 0 && index < GRID.count;
}

function movePippaToBed(state, bedIndex) {
  const center = getBedCenter(bedIndex);
  state.pippa.bedIndex = bedIndex;
  state.pippa.atWell = false;
  state.pippa.targetX = center.x - 42;
  state.pippa.targetY = center.y + 8;
  state.pippa.facing = state.pippa.targetX >= state.pippa.x ? 1 : -1;
}

function movePippaToWell(state) {
  state.pippa.atWell = true;
  state.pippa.targetX = LAYOUT.well.cx + 38;
  state.pippa.targetY = LAYOUT.well.cy + 14;
  state.pippa.facing = -1;
}

export function serializeState(state) {
  return JSON.stringify(state);
}

export function createWorld(rng) {
  const state = {};

  function pushNarration(line) {
    state.eventLog.push(line);
    if (state.eventLog.length > 40) state.eventLog.shift();
  }

  function setHeadline(text, subtext, color = '#C9653B', timer = 4.5) {
    state.headline = { text, subtext, color, timer };
  }

  function setScarecrowSpeech(speech, timer = 4.0) {
    state.scarecrow.speech = speech;
    state.scarecrow.speechTimer = timer;
  }

  function countVarietiesHarvested() {
    let count = 0;
    for (const crop of CROPS) {
      if (state.harvested[crop.id] > 0) count += 1;
    }
    return count;
  }

  function computeGardenValue() {
    let value = 0;
    for (const bed of state.beds) {
      if (!bed.cropId) continue;
      const crop = CROPS_BY_ID[bed.cropId];
      if (crop) value += Math.round((bed.stage / 4) * crop.sellPrice);
    }
    for (const crop of CROPS) {
      value += (state.seeds[crop.id] ?? 0) * crop.seedPrice;
    }
    return value;
  }

  function updateGoalsAndScore() {
    const prevCompleted = new Set(state.goals.filter((g) => g.done).map((g) => g.id));
    const varieties = countVarietiesHarvested();
    const values = {
      coins_300: state.coinsEarned,
      harvest_25: state.totalHarvested,
      variety_6: varieties,
      bonk_3: state.moleBonks,
    };
    let newlyDone = false;
    state.goals = GOAL_DEFS.map((def) => {
      const current = values[def.id] ?? 0;
      const done = current >= def.target;
      if (done && !prevCompleted.has(def.id)) newlyDone = true;
      return {
        id: def.id,
        label: def.label,
        current,
        target: def.target,
        done,
      };
    });
    state.gardenValue = computeGardenValue();
    state.score = state.coinsEarned + state.gardenValue;
    return newlyDone;
  }

  function computeReport() {
    updateGoalsAndScore();
    let bestCrop = CROPS[0];
    let bestCoins = -1;
    let bestCount = -1;
    for (const crop of CROPS) {
      const earned = state.earnedByCrop[crop.id] ?? 0;
      const count = state.harvested[crop.id] ?? 0;
      if (earned > bestCoins || (earned === bestCoins && count > bestCount)) {
        bestCrop = crop;
        bestCoins = earned;
        bestCount = count;
      }
    }
    const plural =
      bestCount === 1
        ? bestCrop.name
        : bestCrop.id === 'tomato'
          ? 'Sun-Gold Tomatoes'
          : `${bestCrop.name}s`;
    const decidingHarvest = {
      cropId: bestCrop.id,
      name: bestCrop.name,
      count: bestCount,
      coins: bestCoins,
      label: `DECIDING HARVEST: ${bestCount} ${plural} = ${bestCoins} coins`,
    };
    const goalsCompleted = state.goals.filter((g) => g.done).length;
    let grade = 'C';
    if (goalsCompleted === 4 && state.score >= 700) grade = 'S';
    else if (goalsCompleted === 4) grade = 'A+';
    else if (goalsCompleted === 3) grade = 'A';
    else if (goalsCompleted === 2) grade = 'B';

    let verdict;
    if (goalsCompleted === 4) {
      verdict = `Captain Straw salutes Pippa: ${state.totalHarvested} crops harvested, ${state.moleBonks} moles bonked, and ${state.coinsEarned} coins earned!`;
    } else if (goalsCompleted >= 2) {
      verdict = `Captain Straw tips his hat: ${state.totalHarvested} crisp harvests and ${state.crowsScared} crows chased from Sunpetal Acre!`;
    } else {
      verdict = `Captain Straw says keep watering: ${state.totalHarvested} harvests tallied — plant early and watch for Bramble!`;
    }

    return {
      coinsEarned: state.coinsEarned,
      gardenValue: state.gardenValue,
      score: state.score,
      totalHarvested: state.totalHarvested,
      varietiesHarvested: countVarietiesHarvested(),
      moleBonks: state.moleBonks,
      crowsScared: state.crowsScared,
      goalsCompleted,
      grade,
      decidingHarvest,
      verdict,
      dailyCoins: state.dailyCoins.slice(),
      dailyHarvests: state.dailyHarvests.slice(),
      goals: state.goals.map((g) => ({ ...g })),
    };
  }

  function reset() {
    const startCenter = getBedCenter(0);
    Object.assign(state, {
      phase: PHASES.PLAYING,
      day: 1,
      dayTime: 0,
      seasonTime: 0,
      calendar: buildCalendar(rng),
      beds: createBeds(),
      pippa: {
        x: startCenter.x - 42,
        y: startCenter.y + 8,
        targetX: startCenter.x - 42,
        targetY: startCenter.y + 8,
        bedIndex: 0,
        atWell: false,
        facing: 1,
        tool: TOOLS.SEED,
        selectedCropId: 'tomato',
        canWater: CAN_CAPACITY,
        maxWater: CAN_CAPACITY,
        pourTimer: 0,
        pourBedIndex: -1,
        bonkTimer: 0,
        walkPhase: 0,
      },
      scarecrow: {
        waveTimer: 0,
        speech: 'Welcome to Sunpetal Acre!',
        speechTimer: 4.5,
      },
      mole: {
        active: false,
        bedIndex: -1,
        timer: 0,
        maxTimer: 9.0,
        bonkedTimer: 0,
        bonkedBed: -1,
        cooldown: 14.0,
      },
      crow: {
        active: false,
        x: 980,
        y: 120,
        targetBed: -1,
        scared: false,
        timer: 0,
        cooldown: 18.0,
      },
      coins: STARTING_COINS,
      coinsEarned: 0,
      gardenValue: 0,
      score: 0,
      dailyCoins: Array(SEASON_DAYS).fill(0),
      dailyHarvests: Array(SEASON_DAYS).fill(0),
      todayStats: {
        coinsEarned: 0,
        harvests: 0,
        stagesAdvanced: 0,
        moleBonks: 0,
      },
      seeds: createInitialSeeds(),
      harvested: createEmptyCounts(),
      earnedByCrop: createEmptyCounts(),
      totalHarvested: 0,
      moleBonks: 0,
      moleEats: 0,
      crowsScared: 0,
      firstBloomSeen: false,
      hadRainYesterday: false,
      headline: {
        text: 'SPRING DAY 1!',
        subtext: 'Plant your starter seeds in the 12 terracotta beds',
        color: '#C9653B',
        timer: 5.5,
      },
      eventLog: [
        'PIPPA MARIGOLD opened Sunpetal Acre on Spring Day 1 with 40 coins and 12 starter seeds.',
      ],
      goals: [],
      daySummary: null,
      report: null,
    });
    updateGoalsAndScore();
  }

  function todayWeather() {
    const entry = state.calendar[state.day - 1];
    return entry ? entry.weather : WEATHER.SUN;
  }

  function plantSeed(bedIndex, cropId = state.pippa.selectedCropId) {
    if (state.phase !== PHASES.PLAYING) return EVENTS.NONE;
    if (!isValidBedIndex(bedIndex)) return EVENTS.NONE;
    const crop = CROPS_BY_ID[cropId];
    if (!crop) return EVENTS.NONE;
    const bed = state.beds[bedIndex];
    if (bed.cropId !== null) return EVENTS.NONE;
    if ((state.seeds[cropId] ?? 0) <= 0) return EVENTS.NONE;

    state.seeds[cropId] -= 1;
    bed.cropId = cropId;
    bed.growth = clamp(bed.compostBonus, 0, 4);
    bed.stage = Math.floor(bed.growth);
    bed.compostBonus = 0;
    bed.wilted = false;
    bed.waterBoostedToday = false;
    bed.popTimer = 0.35;

    state.pippa.selectedCropId = cropId;
    state.pippa.tool = TOOLS.SEED;
    movePippaToBed(state, bedIndex);

    pushNarration(
      `PIPPA planted ${crop.name} in Bed #${bed.id} — ${state.seeds[cropId]} ${crop.shortName} seeds left in her pouch.`
    );
    updateGoalsAndScore();
    return EVENTS.PLANT;
  }

  function bonkMole(bedIndex) {
    if (state.phase !== PHASES.PLAYING) return EVENTS.NONE;
    if (!state.mole.active) return EVENTS.NONE;
    if (isValidBedIndex(bedIndex) && state.mole.bedIndex !== bedIndex) return EVENTS.NONE;

    const targetBed = state.beds[state.mole.bedIndex];
    state.mole.active = false;
    state.mole.bonkedBed = state.mole.bedIndex;
    state.mole.bedIndex = -1;
    state.mole.timer = 0;
    state.mole.bonkedTimer = 1.6;
    state.mole.cooldown = rng.range(14, 21);

    state.moleBonks += 1;
    state.todayStats.moleBonks += 1;
    state.coins += BONK_REWARD;
    state.coinsEarned += BONK_REWARD;
    state.dailyCoins[state.day - 1] += BONK_REWARD;

    state.pippa.tool = TOOLS.WATER;
    state.pippa.bonkTimer = 0.55;
    movePippaToBed(state, targetBed.index);

    setHeadline('BRAMBLE BONKED!', `Saved Bed #${targetBed.id} · +${BONK_REWARD} coins`, '#D97B29', 4.5);
    setScarecrowSpeech('Take that, Bramble!', 3.5);
    pushNarration(
      `PIPPA bonked Bramble the Mole at Bed #${targetBed.id} with her Watering Can — +${BONK_REWARD} coins and ${state.moleBonks} bonks total!`
    );

    let events = EVENTS.BONK;
    if (updateGoalsAndScore()) events |= EVENTS.GOAL;
    return events;
  }

  function refillCan() {
    if (state.phase !== PHASES.PLAYING) return EVENTS.NONE;
    state.pippa.canWater = state.pippa.maxWater;
    state.pippa.tool = TOOLS.WATER;
    movePippaToWell(state);
    pushNarration(
      `PIPPA refilled her Watering Can at the Stone Well — ${state.pippa.canWater} fresh pours ready!`
    );
    return EVENTS.REFILL;
  }

  function pourWater(bedIndex) {
    if (state.phase !== PHASES.PLAYING) return EVENTS.NONE;
    if (!isValidBedIndex(bedIndex)) return EVENTS.NONE;

    if (state.mole.active && state.mole.bedIndex === bedIndex) {
      return bonkMole(bedIndex);
    }

    state.pippa.tool = TOOLS.WATER;
    movePippaToBed(state, bedIndex);

    if (state.pippa.canWater <= 0) {
      pushNarration(
        `PIPPA's Watering Can has 0 pours left — click the Stone Well to refill to ${CAN_CAPACITY}!`
      );
      return EVENTS.NONE;
    }

    const bed = state.beds[bedIndex];
    state.pippa.canWater -= 1;
    state.pippa.pourTimer = 0.8;
    state.pippa.pourBedIndex = bedIndex;
    bed.splashTimer = 0.8;

    const wasWilted = bed.wilted;
    bed.moisture = 1.0;
    bed.wilted = false;

    let events = EVENTS.WATER;

    if (bed.cropId) {
      const crop = CROPS_BY_ID[bed.cropId];
      const prevStage = bed.stage;
      if (!bed.waterBoostedToday && bed.stage < 4) {
        bed.waterBoostedToday = true;
        const weather = todayWeather();
        const boost =
          state.hadRainYesterday || weather === WEATHER.RAIN
            ? 0.72
            : weather === WEATHER.SUN
              ? 0.62
              : 0.55;
        bed.growth = clamp(bed.growth + boost, 0, 4);
        bed.stage = clamp(Math.floor(bed.growth), 0, 4);
        if (bed.stage > prevStage) {
          state.todayStats.stagesAdvanced += bed.stage - prevStage;
          bed.popTimer = 0.4;
        }
      }

      if (bed.stage >= 3 && prevStage < 3 && !state.firstBloomSeen) {
        state.firstBloomSeen = true;
        events |= EVENTS.BLOOM;
        const afterRain = state.hadRainYesterday || todayWeather() === WEATHER.RAIN
          ? 'after the rain'
          : 'after morning water';
        setHeadline('FIRST BLOOM!', `${crop.name} in Bed #${bed.id} is flowering!`, '#E07A3F', 6.0);
        setScarecrowSpeech('Look at those golden buds!', 4.0);
        pushNarration(
          `PIPPA watered ${crop.name} #${bed.id} — it jumped from ${GROWTH_STAGES[prevStage]} to ${GROWTH_STAGES[bed.stage]}, +${bed.stage - prevStage} stage ${afterRain}.`
        );
      } else if (bed.stage > prevStage) {
        const afterRain = state.hadRainYesterday ? 'after the rain' : 'with fresh well water';
        pushNarration(
          `PIPPA watered ${crop.name} #${bed.id} — it jumped from ${GROWTH_STAGES[prevStage]} to ${GROWTH_STAGES[bed.stage]}, +${bed.stage - prevStage} stage ${afterRain}.`
        );
      } else if (wasWilted) {
        pushNarration(
          `PIPPA revived wilted ${crop.name} #${bed.id} — moisture restored to 100% with ${state.pippa.canWater} pours left.`
        );
      } else {
        pushNarration(
          `PIPPA watered ${crop.name} #${bed.id} to 100% moisture — ${state.pippa.canWater} pours left in the can.`
        );
      }
    } else {
      pushNarration(
        `PIPPA soaked empty Bed #${bed.id} to 100% moisture — ready for planting!`
      );
    }

    updateGoalsAndScore();
    return events;
  }

  function harvestCrop(bedIndex) {
    if (state.phase !== PHASES.PLAYING) return EVENTS.NONE;
    if (!isValidBedIndex(bedIndex)) return EVENTS.NONE;
    const bed = state.beds[bedIndex];
    if (!bed.cropId || bed.stage < 4) return EVENTS.NONE;

    const crop = CROPS_BY_ID[bed.cropId];
    state.coins += crop.sellPrice;
    state.coinsEarned += crop.sellPrice;
    state.dailyCoins[state.day - 1] += crop.sellPrice;
    state.dailyHarvests[state.day - 1] += 1;
    state.todayStats.coinsEarned += crop.sellPrice;
    state.todayStats.harvests += 1;
    state.harvested[crop.id] += 1;
    state.earnedByCrop[crop.id] += crop.sellPrice;
    state.totalHarvested += 1;

    bed.cropId = null;
    bed.growth = 0;
    bed.stage = 0;
    bed.wilted = false;
    bed.waterBoostedToday = false;
    bed.popTimer = 0.45;

    state.pippa.tool = TOOLS.HARVEST;
    movePippaToBed(state, bedIndex);

    let events = EVENTS.HARVEST;
    const goalJustDone = updateGoalsAndScore();
    if (goalJustDone) {
      events |= EVENTS.GOAL;
      setHeadline('GOAL COMPLETE!', `${crop.name} #${bed.id} brought +${crop.sellPrice} coins`, '#4F9E4A', 4.5);
    } else {
      setHeadline(`HARVEST! +${crop.sellPrice} COINS`, `${crop.name} #${bed.id} picked fresh`, '#4F9E4A', 3.5);
    }

    pushNarration(
      `PIPPA harvested ${crop.name} #${bed.id} for +${crop.sellPrice} coins — ${state.totalHarvested} produce gathered this spring!`
    );
    return events;
  }

  function clearPlot(bedIndex) {
    if (state.phase !== PHASES.PLAYING) return EVENTS.NONE;
    if (!isValidBedIndex(bedIndex)) return EVENTS.NONE;
    const bed = state.beds[bedIndex];
    if (!bed.cropId) return EVENTS.NONE;

    const crop = CROPS_BY_ID[bed.cropId];
    bed.cropId = null;
    bed.growth = 0;
    bed.stage = 0;
    bed.wilted = false;
    bed.waterBoostedToday = false;
    bed.compostBonus = 0.25;
    bed.popTimer = 0.35;

    state.pippa.tool = TOOLS.TROWEL;
    movePippaToBed(state, bedIndex);

    pushNarration(
      `PIPPA cleared ${crop.name} from Bed #${bed.id} with the Golden Trowel — +25% compost boost ready!`
    );
    updateGoalsAndScore();
    return EVENTS.TROWEL;
  }

  function buySeed(cropId) {
    if (state.phase === PHASES.SEASON_END) return EVENTS.NONE;
    const crop = CROPS_BY_ID[cropId];
    if (!crop) return EVENTS.NONE;
    if (state.coins < crop.seedPrice) return EVENTS.NONE;

    state.coins -= crop.seedPrice;
    state.seeds[cropId] += 1;
    state.pippa.selectedCropId = cropId;
    pushNarration(
      `PIPPA bought 1 ${crop.name} seed for ${crop.seedPrice} coins — ${state.seeds[cropId]} now in pouch.`
    );
    updateGoalsAndScore();
    return EVENTS.BUY;
  }

  function endDay() {
    if (state.phase === PHASES.SEASON_END) return EVENTS.NONE;

    const weather = todayWeather();
    const tomorrow = state.day < SEASON_DAYS ? state.calendar[state.day].weather : null;
    state.daySummary = {
      day: state.day,
      weather,
      tomorrowWeather: tomorrow,
      coinsEarnedToday: state.todayStats.coinsEarned,
      harvestsToday: state.todayStats.harvests,
      stagesAdvancedToday: state.todayStats.stagesAdvanced,
      moleBonksToday: state.todayStats.moleBonks,
    };

    if (state.day >= SEASON_DAYS) {
      state.calendar[state.day - 1].completed = true;
      state.phase = PHASES.SEASON_END;
      state.report = computeReport();
      setHeadline('SEASON COMPLETE!', `Final Score ${state.report.score} · Grade ${state.report.grade}`, '#C9653B', 10);
      setScarecrowSpeech(state.report.verdict, 10);
      pushNarration(
        `SPRING SEASON ENDED after Day 10 — PIPPA earned ${state.coinsEarned} coins across ${state.totalHarvested} harvests!`
      );
      return EVENTS.DAY_END | EVENTS.SEASON_END;
    }

    state.phase = PHASES.DAY_SUMMARY;
    setHeadline(`DUSK ON DAY ${state.day}`, `${state.todayStats.harvests} harvests · +${state.todayStats.coinsEarned} coins today`, '#C9653B', 4.5);
    pushNarration(
      `DUSK fell on Spring Day ${state.day} — PIPPA harvested ${state.todayStats.harvests} crops for +${state.todayStats.coinsEarned} coins.`
    );
    return EVENTS.DAY_END;
  }

  function advanceDay() {
    if (state.phase === PHASES.SEASON_END) return EVENTS.NONE;
    if (state.day >= SEASON_DAYS) return endDay();

    const prevWeather = todayWeather();
    state.calendar[state.day - 1].completed = true;
    state.hadRainYesterday = prevWeather === WEATHER.RAIN;

    state.day += 1;
    state.dayTime = 0;
    state.phase = PHASES.PLAYING;
    state.daySummary = null;
    state.todayStats = {
      coinsEarned: 0,
      harvests: 0,
      stagesAdvanced: 0,
      moleBonks: 0,
    };

    // Overnight growth for hydrated, non-wilted crops.
    for (const bed of state.beds) {
      bed.waterBoostedToday = false;
      if (!bed.cropId) continue;
      const crop = CROPS_BY_ID[bed.cropId];
      if (!bed.wilted && bed.moisture > 0.15 && bed.stage < 4) {
        const prevStage = bed.stage;
        const overnight = (4 / crop.daysToRipe) * 0.25;
        bed.growth = clamp(bed.growth + overnight, 0, 4);
        bed.stage = clamp(Math.floor(bed.growth), 0, 4);
        if (bed.stage > prevStage) state.todayStats.stagesAdvanced += bed.stage - prevStage;
      }
      bed.moisture = clamp(bed.moisture - 0.22 * crop.waterNeed, 0, 1);
      if (bed.moisture <= 0 && bed.stage < 4) bed.wilted = true;
    }

    const newWeather = todayWeather();
    if (newWeather === WEATHER.RAIN) {
      for (const bed of state.beds) {
        bed.moisture = 1.0;
        bed.wilted = false;
        bed.splashTimer = 0.7;
      }
      state.pippa.canWater = state.pippa.maxWater;
      setHeadline('RAINY MORNING!', `Spring Day ${state.day} rain watered all 12 beds!`, '#49A6E8', 5.0);
      setScarecrowSpeech('Free rain water for every bed!', 4.5);
      pushNarration(
        `SPRING RAIN soaked all 12 beds on Day ${state.day} — moisture jumped to 100% for free!`
      );
    } else if (newWeather === WEATHER.SUN) {
      setHeadline(`SUNNY DAY ${state.day}!`, 'Warm sunshine speeds up crop growth', '#E39A27', 4.5);
      setScarecrowSpeech('Bright sun today — keep beds watered!', 4.0);
      pushNarration(
        `SUNRISE on Spring Day ${state.day} brought bright sun — +25% growth speed across 12 beds!`
      );
    } else {
      setHeadline(`SPRING DAY ${state.day}`, 'Gentle breeze keeps soil moist longer', '#75A358', 4.5);
      setScarecrowSpeech('Calm breeze on Sunpetal Acre today.', 3.5);
      pushNarration(
        `MORNING clouds rolled over Sunpetal Acre on Day ${state.day} — soil holds moisture 15% longer.`
      );
    }

    updateGoalsAndScore();
    return EVENTS.NONE;
  }

  function selectTool(tool) {
    if (Object.values(TOOLS).includes(tool)) {
      state.pippa.tool = tool;
    }
  }

  function selectCrop(cropId) {
    if (CROPS_BY_ID[cropId]) {
      state.pippa.selectedCropId = cropId;
    }
  }

  function selectBed(bedIndex) {
    if (isValidBedIndex(bedIndex)) {
      movePippaToBed(state, bedIndex);
    }
  }

  function findMoleTargetBed() {
    let best = -1;
    let bestScore = -1;
    for (const bed of state.beds) {
      if (!bed.cropId) continue;
      // Prefer ripest stage, tie-break deterministically by bed index & rng jitter.
      const score = bed.stage * 10 + (bed.stage >= 1 ? 1 : 0);
      if (score > bestScore) {
        bestScore = score;
        best = bed.index;
      }
    }
    if (best === -1) return -1;
    const candidates = state.beds.filter((b) => b.cropId && b.stage === state.beds[best].stage);
    return rng.pick(candidates).index;
  }

  function applyAction(action) {
    if (!action || typeof action !== 'object') return EVENTS.NONE;
    switch (action.type) {
      case 'plant':
        return plantSeed(action.bedIndex, action.cropId);
      case 'water':
        return pourWater(action.bedIndex);
      case 'harvest':
        return harvestCrop(action.bedIndex);
      case 'trowel':
        return clearPlot(action.bedIndex);
      case 'bonk':
        return bonkMole(action.bedIndex);
      case 'refill':
        return refillCan();
      case 'buy':
        return buySeed(action.cropId);
      case 'selectTool':
        selectTool(action.tool);
        return EVENTS.NONE;
      case 'selectCrop':
        selectCrop(action.cropId);
        return EVENTS.NONE;
      case 'selectBed':
        selectBed(action.bedIndex);
        return EVENTS.NONE;
      case 'endDay':
        return endDay();
      case 'nextDay':
        return advanceDay();
      default:
        return EVENTS.NONE;
    }
  }

  function step(dt, actions = []) {
    if (!Number.isFinite(dt) || dt < 0) return EVENTS.NONE;
    const clampedDt = Math.min(dt, 0.25);

    let events = EVENTS.NONE;
    if (Array.isArray(actions)) {
      for (let i = 0; i < actions.length; i += 1) {
        events |= applyAction(actions[i]);
      }
    }

    if (state.phase !== PHASES.PLAYING) {
      return events;
    }

    state.dayTime += clampedDt;
    state.seasonTime += clampedDt;

    // Smoothly walk Pippa toward her target.
    const dx = state.pippa.targetX - state.pippa.x;
    const dy = state.pippa.targetY - state.pippa.y;
    const dist = Math.hypot(dx, dy);
    const speed = 340;
    if (dist > 1) {
      const move = Math.min(dist, speed * clampedDt);
      state.pippa.x += (dx / dist) * move;
      state.pippa.y += (dy / dist) * move;
      state.pippa.walkPhase += clampedDt * 12;
    }

    state.pippa.pourTimer = Math.max(0, state.pippa.pourTimer - clampedDt);
    state.pippa.bonkTimer = Math.max(0, state.pippa.bonkTimer - clampedDt);
    state.scarecrow.waveTimer = Math.max(0, state.scarecrow.waveTimer - clampedDt);
    state.scarecrow.speechTimer = Math.max(0, state.scarecrow.speechTimer - clampedDt);
    state.headline.timer = Math.max(0, state.headline.timer - clampedDt);
    state.mole.bonkedTimer = Math.max(0, state.mole.bonkedTimer - clampedDt);

    const weather = todayWeather();
    const wInfo = WEATHER_INFO[weather] ?? WEATHER_INFO[WEATHER.SUN];

    for (const bed of state.beds) {
      bed.splashTimer = Math.max(0, bed.splashTimer - clampedDt);
      bed.popTimer = Math.max(0, bed.popTimer - clampedDt);
      if (!bed.cropId) continue;

      const crop = CROPS_BY_ID[bed.cropId];
      if (weather === WEATHER.RAIN) {
        bed.moisture = 1.0;
        bed.wilted = false;
      } else {
        const dryRate = 0.011 * crop.waterNeed * wInfo.dryMult;
        bed.moisture = clamp(bed.moisture - dryRate * clampedDt, 0, 1);
      }

      if (bed.moisture <= 0 && bed.stage < 4) {
        bed.wilted = true;
      }

      if (!bed.wilted && bed.moisture > 0 && bed.stage < 4) {
        const prevStage = bed.stage;
        const rate = ((4 / crop.daysToRipe) * 0.42 * wInfo.growthMult) / DAY_DURATION;
        bed.growth = clamp(bed.growth + rate * clampedDt, 0, 4);
        bed.stage = clamp(Math.floor(bed.growth), 0, 4);
        if (bed.stage > prevStage) {
          state.todayStats.stagesAdvanced += bed.stage - prevStage;
          bed.popTimer = 0.35;
          if (bed.stage === 3 && prevStage < 3 && !state.firstBloomSeen) {
            state.firstBloomSeen = true;
            events |= EVENTS.BLOOM;
            setHeadline('FIRST BLOOM!', `${crop.name} in Bed #${bed.id} opened its blossoms!`, '#E07A3F', 5.5);
            pushNarration(
              `${crop.name} #${bed.id} reached Flowering stage on Day ${state.day} — 1 step away from ripe harvest!`
            );
          }
        }
      }
    }

    // Bramble the Mole update.
    if (state.mole.active) {
      state.mole.timer -= clampedDt;
      if (state.mole.timer <= 0) {
        const bed = state.beds[state.mole.bedIndex];
        const eatenCrop = bed?.cropId ? CROPS_BY_ID[bed.cropId] : null;
        if (bed && bed.cropId) {
          bed.cropId = null;
          bed.growth = 0;
          bed.stage = 0;
          bed.wilted = false;
          bed.waterBoostedToday = false;
        }
        state.mole.active = false;
        state.mole.bedIndex = -1;
        state.mole.timer = 0;
        state.mole.cooldown = rng.range(15, 22);
        state.moleEats += 1;
        events |= EVENTS.MOLE_EAT;
        setHeadline('BRAMBLE NIBBLED!', `Bed #${bed ? bed.id : 1} was munched by the mole!`, '#B84A39', 4.0);
        setScarecrowSpeech('Drat! Bramble got away with a snack!', 3.5);
        pushNarration(
          `BRAMBLE THE MOLE munched ${eatenCrop ? eatenCrop.name : 'a crop'} in Bed #${bed ? bed.id : 1} — ${state.moleEats} crop lost!`
        );
      }
    } else {
      state.mole.cooldown -= clampedDt;
      if (state.mole.cooldown <= 0) {
        const target = findMoleTargetBed();
        if (target >= 0) {
          state.mole.active = true;
          state.mole.bedIndex = target;
          state.mole.timer = state.mole.maxTimer;
          setScarecrowSpeech(`Watch out! Bramble at Bed #${target + 1}!`, 4.0);
          pushNarration(
            `BRAMBLE THE MOLE popped up at Bed #${target + 1} — bonk him with the Watering Can in 9 seconds!`
          );
        } else {
          state.mole.cooldown = 5.0;
        }
      }
    }

    // Crow + Captain Straw auto-scare.
    if (state.crow.active) {
      state.crow.x -= 185 * clampedDt;
      state.crow.timer += clampedDt;
      if (!state.crow.scared && state.crow.x <= 540) {
        state.crow.scared = true;
        state.scarecrow.waveTimer = 2.0;
        state.crowsScared += 1;
        events |= EVENTS.CROW;
        const bed = state.beds[state.crow.targetBed];
        const cropName = bed?.cropId ? CROPS_BY_ID[bed.cropId].name : 'the garden';
        setScarecrowSpeech('Shoo, crow! My straw hat guards this acre!', 3.8);
        pushNarration(
          `CAPTAIN STRAW scared off a swooping crow near ${cropName} #${bed ? bed.id : 1} — ${state.crowsScared} crows chased away!`
        );
      }
      if (state.crow.scared) {
        state.crow.y -= 95 * clampedDt;
      }
      if (state.crow.x < -80 || state.crow.y < -60) {
        state.crow.active = false;
        state.crow.cooldown = rng.range(18, 28);
      }
    } else {
      state.crow.cooldown -= clampedDt;
      if (state.crow.cooldown <= 0) {
        const planted = state.beds.filter((b) => b.cropId !== null);
        if (planted.length > 0) {
          const target = rng.pick(planted);
          state.crow.active = true;
          state.crow.x = 990;
          state.crow.y = 112;
          state.crow.targetBed = target.index;
          state.crow.scared = false;
          state.crow.timer = 0;
        } else {
          state.crow.cooldown = 6.0;
        }
      }
    }

    updateGoalsAndScore();

    if (state.dayTime >= DAY_DURATION) {
      events |= endDay();
    }

    return events;
  }

  reset();

  return {
    state,
    reset,
    step,
    plantSeed,
    pourWater,
    harvestCrop,
    clearPlot,
    bonkMole,
    refillCan,
    buySeed,
    endDay,
    advanceDay,
    selectTool,
    selectCrop,
    selectBed,
    computeReport,
  };
}
