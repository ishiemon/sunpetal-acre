// Felt-and-clay 2D canvas renderer for Sunpetal Acre.
// Everything is drawn procedurally with canvas paths — zero external assets.

import {
  CANVAS,
  DAY_DURATION,
  GRID,
  LAYOUT,
  PALETTE,
  SCREENS,
  SCRIPTED_SEASON_BENCHMARK,
  TOOLS,
  TOOL_LIST,
  WEATHER,
  getBedCenter,
  getBedRect,
  getPanelRowRect,
  getSummaryStallRect,
  getToolRect,
  getViewportTransform,
} from './config.js';
import { CROPS, CROPS_BY_ID, GROWTH_STAGES } from './crops.js';

const FONT_HEAD = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
const FONT_BODY = '"Segoe UI", system-ui, -apple-system, sans-serif';

function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawPill(ctx, x, y, w, h, r, fill, stroke = PALETTE.ink, lineWidth = 2.5) {
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke && lineWidth > 0) {
    ctx.lineWidth = lineWidth;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

function drawNameChip(ctx, text, cx, cy, opts = {}) {
  const {
    fill = PALETTE.parchment,
    stroke = PALETTE.ink,
    textColor = PALETTE.ink,
    fontSize = 11.5,
    padX = 9,
    h = 22,
    lineWidth = 2,
    clampMinX = 6,
    clampMaxX = CANVAS.width - 6,
  } = opts;
  ctx.save();
  ctx.font = `bold ${fontSize}px ${FONT_HEAD}`;
  const w = Math.ceil(ctx.measureText(text).width) + padX * 2;
  const x = Math.max(clampMinX, Math.min(clampMaxX - w, cx - w / 2));
  drawPill(ctx, x, cy - h / 2, w, h, 8, fill, stroke, lineWidth);
  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + w / 2, cy + 0.5);
  ctx.restore();
}

function drawSparkle(ctx, cx, cy, radius, color = '#FFF9C4') {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const angle = (i * Math.PI) / 4;
    const r = i % 2 === 0 ? radius : radius * 0.34;
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawWeatherIcon(ctx, weather, cx, cy, size = 14) {
  ctx.save();
  ctx.translate(cx, cy);
  if (weather === WEATHER.SUN) {
    ctx.fillStyle = PALETTE.warmSun;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i += 1) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * size * 0.68, Math.sin(a) * size * 0.68);
      ctx.lineTo(Math.cos(a) * size, Math.sin(a) * size);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.52, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (weather === WEATHER.RAIN) {
    ctx.fillStyle = '#B8D4E8';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-size * 0.32, -size * 0.1, size * 0.34, 0, Math.PI * 2);
    ctx.arc(size * 0.05, -size * 0.25, size * 0.42, 0, Math.PI * 2);
    ctx.arc(size * 0.4, -size * 0.08, size * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.waterBlue;
    for (const dx of [-size * 0.32, 0, size * 0.32]) {
      ctx.beginPath();
      ctx.ellipse(dx, size * 0.52, size * 0.12, size * 0.22, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = PALETTE.creamWhite;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-size * 0.34, size * 0.06, size * 0.34, 0, Math.PI * 2);
    ctx.arc(size * 0.04, -size * 0.14, size * 0.44, 0, Math.PI * 2);
    ctx.arc(size * 0.42, size * 0.08, size * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawCoin(ctx, cx, cy, r = 10) {
  ctx.save();
  ctx.fillStyle = PALETTE.gold;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFF2A6';
  ctx.beginPath();
  ctx.arc(cx - r * 0.24, cy - r * 0.24, r * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawDroplet(ctx, cx, cy, r = 7, color = PALETTE.waterBlue) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -r * 1.25);
  ctx.quadraticCurveTo(r * 0.95, r * 0.1, r * 0.72, r * 0.7);
  ctx.arc(0, r * 0.55, r * 0.74, 0.2, Math.PI - 0.2);
  ctx.quadraticCurveTo(-r * 0.95, r * 0.1, 0, -r * 1.25);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawFoliageCluster(ctx, crop, stage, wilted) {
  const leaf = wilted ? '#8E994B' : crop.colors.leaf;
  const leafLight = wilted ? '#ADB564' : crop.colors.leafLight;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.6;

  if (crop.shape === 'corn') {
    for (const dx of [-10, 0, 10]) {
      ctx.fillStyle = dx === 0 ? leafLight : leaf;
      ctx.beginPath();
      ctx.moveTo(dx - 6, 4);
      ctx.quadraticCurveTo(dx - 16, -24, dx, -36 - (stage >= 3 ? 10 : 0));
      ctx.quadraticCurveTo(dx + 16, -24, dx + 6, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    return;
  }

  if (crop.shape === 'cauliflower') {
    for (let i = -2; i <= 2; i += 1) {
      ctx.save();
      ctx.rotate(i * 0.34);
      ctx.fillStyle = i % 2 === 0 ? leafLight : leaf;
      ctx.beginPath();
      ctx.ellipse(0, -16, 12, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    return;
  }

  // Default bushy felt leaf mound.
  const puffs = [
    [-16, -12, 13, 10, -0.4],
    [16, -12, 13, 10, 0.4],
    [-8, -22, 14, 12, -0.2],
    [8, -22, 14, 12, 0.2],
    [0, -14, 15, 13, 0],
  ];
  for (let i = 0; i < puffs.length; i += 1) {
    const [px, py, rx, ry, rot] = puffs[i];
    ctx.fillStyle = i >= 2 ? leafLight : leaf;
    ctx.beginPath();
    ctx.ellipse(px, py, rx, ry, rot, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function drawRipeFruit(ctx, crop, time = 0) {
  const c = crop.colors;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 3;

  // Golden harvest glow halo behind ripe produce.
  const pulse = 1 + Math.sin(time * 5) * 0.06;
  const grad = ctx.createRadialGradient(0, -24, 6, 0, -24, 46 * pulse);
  grad.addColorStop(0, `${c.glow}CC`);
  grad.addColorStop(1, `${c.glow}00`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, -24, 46 * pulse, 0, Math.PI * 2);
  ctx.fill();

  // Base leaves behind fruit.
  drawFoliageCluster(ctx, crop, 4, false);

  switch (crop.shape) {
    case 'tomato': {
      // Cluster of three huge glossy tomatoes.
      const fruits = [
        [-13, -15, 16],
        [13, -20, 18],
        [0, -28, 19],
      ];
      for (const [fx, fy, fr] of fruits) {
        ctx.fillStyle = c.fruit;
        ctx.beginPath();
        ctx.arc(fx, fy, fr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = c.highlight;
        ctx.beginPath();
        ctx.ellipse(fx - fr * 0.32, fy - fr * 0.34, fr * 0.36, fr * 0.22, -0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
        ctx.beginPath();
        ctx.ellipse(fx - fr * 0.38, fy - fr * 0.4, fr * 0.16, fr * 0.1, -0.5, 0, Math.PI * 2);
        ctx.fill();
        // Green calyx star.
        ctx.fillStyle = c.leaf;
        ctx.beginPath();
        ctx.moveTo(fx - 7, fy - fr + 2);
        ctx.lineTo(fx, fy - fr - 6);
        ctx.lineTo(fx + 7, fy - fr + 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      break;
    }
    case 'strawberry': {
      for (const [bx, by, sc] of [[-12, -16, 0.85], [12, -22, 1.02]]) {
        ctx.save();
        ctx.translate(bx, by);
        ctx.scale(sc, sc);
        ctx.fillStyle = c.fruit;
        ctx.beginPath();
        ctx.moveTo(0, 20);
        ctx.bezierCurveTo(-20, 6, -20, -18, 0, -18);
        ctx.bezierCurveTo(20, -18, 20, 6, 0, 20);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.beginPath();
        ctx.ellipse(-6, -8, 4.2, 2.4, -0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFE47A';
        for (const [sx, sy] of [[-6, -6], [6, -6], [0, 0], [-5, 7], [5, 7]]) {
          ctx.beginPath();
          ctx.arc(sx, sy, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = c.leafLight;
        ctx.beginPath();
        ctx.ellipse(0, -18, 12, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      break;
    }
    case 'beet': {
      ctx.fillStyle = c.fruit;
      ctx.beginPath();
      ctx.moveTo(0, 7);
      ctx.bezierCurveTo(-24, -1, -24, -33, 0, -33);
      ctx.bezierCurveTo(24, -33, 24, -1, 0, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = c.highlight;
      ctx.beginPath();
      ctx.ellipse(-7, -19, 5.5, 9.5, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.beginPath();
      ctx.ellipse(-8, -23, 2.8, 4.8, -0.35, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'corn': {
      // Golden cob nestled between emerald husks.
      ctx.fillStyle = c.fruit;
      ctx.beginPath();
      ctx.ellipse(0, -25, 14, 25, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
      ctx.beginPath();
      ctx.ellipse(-5, -32, 3.2, 10, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = c.fruitDark;
      ctx.lineWidth = 1.8;
      for (let y = -39; y <= -11; y += 7) {
        ctx.beginPath();
        ctx.moveTo(-10, y);
        ctx.lineTo(10, y);
        ctx.stroke();
      }
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 2.8;
      ctx.fillStyle = c.leafLight;
      ctx.beginPath();
      ctx.moveTo(-16, -2);
      ctx.quadraticCurveTo(-22, -24, -6, -34);
      ctx.lineTo(-4, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(16, -2);
      ctx.quadraticCurveTo(22, -24, 6, -34);
      ctx.lineTo(4, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'cauliflower': {
      ctx.fillStyle = c.fruit;
      for (const [fx, fy, r] of [[-12, -16, 13], [12, -16, 13], [-7, -28, 13], [7, -28, 13], [0, -22, 16]]) {
        ctx.beginPath();
        ctx.arc(fx, fy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = c.highlight;
      ctx.beginPath();
      ctx.arc(-4, -27, 7, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'eggplant': {
      ctx.fillStyle = c.fruit;
      ctx.beginPath();
      ctx.ellipse(0, -20, 18, 25, 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = c.highlight;
      ctx.beginPath();
      ctx.ellipse(-6, -28, 5.5, 11, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.beginPath();
      ctx.ellipse(-7, -32, 2.8, 5.8, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = c.leaf;
      ctx.beginPath();
      ctx.ellipse(2, -42, 14, 7, 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'melon': {
      ctx.fillStyle = c.fruit;
      ctx.beginPath();
      ctx.ellipse(0, -21, 25, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = c.fruitDark;
      ctx.lineWidth = 2.5;
      for (const rx of [-11, 0, 11]) {
        ctx.beginPath();
        ctx.moveTo(rx, -42);
        ctx.quadraticCurveTo(rx * 1.4, -21, rx, 0);
        ctx.stroke();
      }
      ctx.fillStyle = c.highlight;
      ctx.beginPath();
      ctx.ellipse(-9, -30, 8, 4.5, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.beginPath();
      ctx.ellipse(-10, -31, 4.2, 2.2, -0.35, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'pumpkin':
    default: {
      ctx.fillStyle = c.fruitDark;
      ctx.beginPath();
      ctx.ellipse(-12, -19, 16, 21, 0, 0, Math.PI * 2);
      ctx.ellipse(12, -19, 16, 21, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = c.fruit;
      ctx.beginPath();
      ctx.ellipse(0, -20, 17, 23, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = c.highlight;
      ctx.beginPath();
      ctx.ellipse(-5, -29, 5.5, 9.5, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.74)';
      ctx.beginPath();
      ctx.ellipse(-6, -32, 2.6, 4.6, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6A8E3F';
      roundRectPath(ctx, -4, -46, 8, 11, 3);
      ctx.fill();
      ctx.stroke();
      break;
    }
  }
}

export function drawCropAtStage(ctx, crop, stage, cx, cy, scale = 1, opts = {}) {
  const { wilted = false, time = 0 } = opts;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  if (wilted) {
    ctx.rotate(0.24);
    ctx.scale(1.06, 0.78);
  }

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = PALETTE.ink;

  if (stage <= 0) {
    // Stage 0: plump seed mound + 3 speckled seeds + tiny crop marker.
    ctx.fillStyle = '#734628';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 2, 22, 9, 0, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = crop.colors.highlight;
    for (const [sx, sy] of [[-7, -2], [0, -5], [7, -2]]) {
      ctx.beginPath();
      ctx.ellipse(sx, sy, 4, 3, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    // Tiny marker stake.
    ctx.fillStyle = '#E8C589';
    ctx.fillRect(14, -20, 4, 20);
    ctx.strokeRect(14, -20, 4, 20);
    ctx.fillStyle = crop.colors.fruit;
    ctx.beginPath();
    ctx.arc(16, -22, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (stage === 1) {
    // Stage 1: chunky sprout stem with 2 curling leaves.
    ctx.lineWidth = 2.6;
    ctx.fillStyle = wilted ? '#949E4E' : crop.colors.leafLight;
    ctx.beginPath();
    ctx.moveTo(-3, 4);
    ctx.lineTo(-2, -16);
    ctx.lineTo(3, -16);
    ctx.lineTo(4, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(-11, -18, 11, 6, -0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(11, -18, 11, 6, 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (stage === 2) {
    // Stage 2: vigorous leafy growth.
    drawFoliageCluster(ctx, crop, 2, wilted);
  } else if (stage === 3) {
    // Stage 3: flowering/budding.
    drawFoliageCluster(ctx, crop, 3, wilted);
    const blossoms = [[-14, -28], [13, -30], [0, -39]];
    ctx.lineWidth = 2.2;
    for (const [bx, by] of blossoms) {
      ctx.fillStyle = wilted ? '#D6CE98' : crop.colors.flower;
      for (let p = 0; p < 5; p += 1) {
        const a = (p * Math.PI * 2) / 5 + time * 0.4;
        ctx.beginPath();
        ctx.arc(bx + Math.cos(a) * 5.5, by + Math.sin(a) * 5.5, 4.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#F6C945';
      ctx.beginPath();
      ctx.arc(bx, by, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else {
    // Stage 4: huge glossy ripe crop + sparkles.
    drawRipeFruit(ctx, crop, time);
    if (!wilted) {
      drawSparkle(ctx, -26, -38, 6 + Math.sin(time * 6) * 1.5);
      drawSparkle(ctx, 27, -34, 5 + Math.cos(time * 6) * 1.4);
    }
  }

  ctx.restore();
}

export function drawBed(ctx, bed, rect, isSelected, isHovered, time = 0) {
  const { x, y, w, h } = rect;
  ctx.save();
  ctx.lineJoin = 'round';

  // Soft ground shadow.
  roundRectPath(ctx, x + 3, y + 8, w, h, 16);
  ctx.fillStyle = 'rgba(62, 39, 35, 0.2)';
  ctx.fill();

  // Ripe golden pulse halo.
  if (bed.cropId && bed.stage === 4) {
    const glow = 0.32 + Math.sin(time * 5) * 0.12;
    roundRectPath(ctx, x - 5, y - 5, w + 10, h + 10, 20);
    ctx.fillStyle = `rgba(246, 201, 69, ${glow})`;
    ctx.fill();
  }

  // Terracotta raised clay frame.
  drawPill(ctx, x, y, w, h, 16, PALETTE.terracotta, PALETTE.ink, isSelected ? 4 : 3);

  // Top terracotta rim highlight.
  drawPill(ctx, x + 5, y + 4, w - 10, h - 14, 12, PALETTE.terracottaLight, PALETTE.ink, 2);

  // Soil interior colored by moisture.
  const soilColor =
    bed.moisture >= 0.65
      ? PALETTE.wetSoil
      : bed.moisture >= 0.3
        ? PALETTE.moistSoil
        : PALETTE.drySoil;
  drawPill(ctx, x + 12, y + 11, w - 24, h - 30, 10, soilColor, PALETTE.ink, 2);

  // Soil furrows.
  ctx.strokeStyle = 'rgba(62, 39, 35, 0.25)';
  ctx.lineWidth = 2;
  for (let row = 0; row < 2; row += 1) {
    const sy = y + 32 + row * 24;
    ctx.beginPath();
    ctx.moveTo(x + 24, sy);
    ctx.lineTo(x + w - 24, sy);
    ctx.stroke();
  }

  // Selection or hover highlight.
  if (isSelected || isHovered) {
    roundRectPath(ctx, x - 3, y - 3, w + 6, h + 6, 18);
    ctx.lineWidth = isSelected ? 3.5 : 2.5;
    ctx.strokeStyle = isSelected ? '#FFE270' : '#FFF7D6';
    ctx.stroke();
  }

  // Moisture bar + 5 stage pips on front wall.
  const barX = x + 16;
  const barY = y + h - 14;
  const barW = 74;
  drawPill(ctx, barX, barY, barW, 8, 4, '#4B281B', PALETTE.ink, 1.5);
  if (bed.moisture > 0.02) {
    drawPill(
      ctx,
      barX + 1,
      barY + 1,
      Math.max(6, (barW - 2) * bed.moisture),
      6,
      3,
      PALETTE.waterBlue,
      null,
      0
    );
  }

  for (let s = 0; s < 5; s += 1) {
    const px = x + 104 + s * 10;
    const py = y + h - 10;
    ctx.fillStyle = bed.cropId && bed.stage >= s ? PALETTE.warmSun : '#7A3820';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(px, py, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Crop drawing (~1.3x larger at every stage, anchored inside bed bounds).
  if (bed.cropId) {
    const crop = CROPS_BY_ID[bed.cropId];
    const popScale = bed.popTimer > 0 ? 1 + Math.sin((bed.popTimer / 0.4) * Math.PI) * 0.14 : 1;
    const cropScale = (bed.stage === 4 ? 1.48 : 1.33) * popScale;
    const cropY = bed.stage === 4 ? y + 83 : y + 76;
    drawCropAtStage(ctx, crop, bed.stage, x + w / 2, cropY, cropScale, {
      wilted: bed.wilted,
      time,
    });
  }

  // Corner bed number peg (drawn after crop halo so it stays crisp).
  drawPill(ctx, x + 8, y + 6, 26, 20, 6, PALETTE.parchment, PALETTE.ink, 1.8);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `bold 12px ${FONT_HEAD}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`#${bed.id}`, x + 21, y + 16);

  if (bed.cropId) {
    if (bed.stage === 4) {
      drawPill(ctx, x + w - 58, y + 6, 52, 20, 8, PALETTE.warmSun, PALETTE.ink, 1.8);
      ctx.fillStyle = PALETTE.ink;
      ctx.font = `bold 11px ${FONT_HEAD}`;
      ctx.fillText('RIPE!', x + w - 32, y + 16);
    } else if (bed.wilted) {
      drawPill(ctx, x + w - 56, y + 6, 50, 20, 8, PALETTE.waterBlue, PALETTE.ink, 1.8);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `bold 11px ${FONT_HEAD}`;
      ctx.fillText('DRY!', x + w - 31, y + 16);
    }
  } else if (bed.compostBonus > 0) {
    drawPill(ctx, x + w - 66, y + 6, 60, 19, 8, '#A5D67A', PALETTE.ink, 1.6);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `bold 10px ${FONT_HEAD}`;
    ctx.fillText('+BOOST', x + w - 36, y + 15.5);
  }

  // Watering splash rings.
  if (bed.splashTimer > 0) {
    const p = 1 - bed.splashTimer / 0.8;
    ctx.strokeStyle = `rgba(168, 220, 250, ${1 - p})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(x + w / 2, y + h / 2, 18 + p * 46, 10 + p * 22, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

export function drawMole(ctx, mole, bedRect, time = 0, opts = {}) {
  const { scale = 1.38, nameChip = null, showUrgency = true } = opts;

  if (mole.bonkedTimer > 0 && mole.bonkedBed >= 0) {
    const r = getBedRect(mole.bonkedBed);
    const cx = r.x + r.w - 30;
    const cy = r.y + r.h - 24;
    ctx.save();
    for (let i = 0; i < 4; i += 1) {
      const a = time * 8 + (i * Math.PI) / 2;
      drawSparkle(ctx, cx + Math.cos(a) * 24, cy - 28 + Math.sin(a) * 10, 7, PALETTE.warmSun);
    }
    drawPill(ctx, cx - 44, cy - 58, 88, 22, 10, '#FFE066', PALETTE.ink, 2);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `bold 12px ${FONT_HEAD}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('BONK! +10c', cx, cy - 47);
    ctx.restore();
  }

  if (!mole.active || !bedRect) return;
  const cx = bedRect.x + bedRect.w - 32;
  const cy = bedRect.y + bedRect.h - 20;
  const bob = Math.sin(time * 9) * 3;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.4;

  // Freshly dug dirt clod mound.
  ctx.fillStyle = '#5B3823';
  ctx.beginPath();
  ctx.ellipse(0, 4, 28, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Plump Bramble body.
  ctx.fillStyle = '#5E4B47';
  ctx.beginPath();
  ctx.ellipse(0, -15 + bob, 20, 22, 0, Math.PI, 0);
  ctx.lineTo(20, 2);
  ctx.lineTo(-20, 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Snout + pink star nose.
  ctx.fillStyle = '#C9A89B';
  ctx.beginPath();
  ctx.ellipse(0, -12 + bob, 11, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FF7DA8';
  ctx.beginPath();
  ctx.arc(0, -16 + bob, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Buck tooth + eyes.
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(-3, -7 + bob, 6, 5);
  ctx.strokeRect(-3, -7 + bob, 6, 5);
  ctx.fillStyle = PALETTE.ink;
  ctx.beginPath();
  ctx.arc(-7, -23 + bob, 2.5, 0, Math.PI * 2);
  ctx.arc(7, -23 + bob, 2.5, 0, Math.PI * 2);
  ctx.fill();

  if (showUrgency) {
    drawPill(ctx, -38, -56 + bob, 76, 20, 9, PALETTE.crimson, PALETTE.ink, 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `bold 11px ${FONT_HEAD}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`BONK! ${Math.ceil(mole.timer)}s`, 0, -46 + bob);
  }
  ctx.restore();

  if (nameChip) {
    drawNameChip(ctx, nameChip, cx, cy + 14 * scale + 10, {
      fill: '#FFF7E6',
      stroke: PALETTE.crimson,
      textColor: PALETTE.ink,
      fontSize: 11,
      lineWidth: 2.2,
      clampMinX: 186,
      clampMaxX: 970,
    });
  }
}

export function drawPippa(ctx, pippa, state, time = 0, opts = {}) {
  const { scale = 1, nameChip = null, hidePour = false } = opts;
  const bob = Math.sin(pippa.walkPhase) * 2.5;
  const cx = pippa.x;
  const cy = pippa.y + bob;
  const dir = pippa.facing >= 0 ? 1 : -1;

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Ground shadow.
  ctx.fillStyle = 'rgba(62, 39, 35, 0.24)';
  ctx.beginPath();
  ctx.ellipse(pippa.x, pippa.y + 42 * scale, 24 * scale, 9 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(dir * scale, scale);
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.8;

  // Felt boots.
  ctx.fillStyle = '#6D432C';
  drawPill(ctx, -15, 24, 12, 15, 5, '#6D432C', PALETTE.ink, 2.4);
  drawPill(ctx, 3, 24, 12, 15, 5, '#6D432C', PALETTE.ink, 2.4);

  // Denim overalls + terracotta apron.
  drawPill(ctx, -17, -6, 34, 34, 10, '#4F7CAD', PALETTE.ink, 2.8);
  drawPill(ctx, -13, 2, 26, 22, 7, PALETTE.terracottaLight, PALETTE.ink, 2.4);

  // Brass buttons.
  ctx.fillStyle = PALETTE.warmSun;
  ctx.beginPath();
  ctx.arc(-8, -1, 2.4, 0, Math.PI * 2);
  ctx.arc(8, -1, 2.4, 0, Math.PI * 2);
  ctx.fill();

  // Head + rosy cheeks + auburn hair braids.
  ctx.fillStyle = '#A84E2B';
  ctx.beginPath();
  ctx.arc(-15, -18, 7, 0, Math.PI * 2);
  ctx.arc(15, -18, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FFD3B0';
  ctx.beginPath();
  ctx.arc(0, -24, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Rosy cheeks + eyes + smile.
  ctx.fillStyle = '#FF9C8A';
  ctx.beginPath();
  ctx.arc(-9, -20, 3.6, 0, Math.PI * 2);
  ctx.arc(9, -20, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.ink;
  ctx.beginPath();
  ctx.arc(-6, -25, 2.4, 0, Math.PI * 2);
  ctx.arc(6, -25, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -21, 5, 0.2, Math.PI - 0.2);
  ctx.stroke();

  // BIG straw hat with marigold blossom!
  ctx.fillStyle = '#F7C948';
  ctx.beginPath();
  ctx.ellipse(0, -37, 32, 9, -0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -39, 17, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Hat band + marigold flower.
  ctx.fillStyle = PALETTE.terracotta;
  ctx.fillRect(-15, -43, 30, 5);
  ctx.fillStyle = '#FF9F2E';
  ctx.beginPath();
  ctx.arc(-13, -42, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Active tool held in Pippa's hand!
  const tool = pippa.tool;
  const swing = pippa.pourTimer > 0 ? 0.45 : pippa.bonkTimer > 0 ? -0.6 : Math.sin(time * 3) * 0.04;
  ctx.save();
  ctx.translate(17, 4);
  ctx.rotate(swing);
  if (tool === TOOLS.WATER) {
    // Oversized sky-blue watering can.
    drawPill(ctx, 0, -9, 24, 19, 6, PALETTE.waterBlue, PALETTE.ink, 2.5);
    ctx.strokeStyle = PALETTE.ink;
    ctx.beginPath();
    ctx.arc(6, -9, 8, Math.PI, 0);
    ctx.stroke();
    // Spout.
    ctx.fillStyle = PALETTE.waterBlue;
    ctx.beginPath();
    ctx.moveTo(22, -2);
    ctx.lineTo(36, -12);
    ctx.lineTo(38, -6);
    ctx.lineTo(22, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (tool === TOOLS.SEED) {
    drawPill(ctx, -4, -8, 18, 21, 7, '#E8C589', PALETTE.ink, 2.4);
    ctx.fillStyle = CROPS_BY_ID[pippa.selectedCropId]?.colors.fruit ?? PALETTE.gold;
    ctx.beginPath();
    ctx.arc(5, 3, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (tool === TOOLS.HARVEST) {
    drawPill(ctx, -2, -4, 22, 15, 5, '#C88D48', PALETTE.ink, 2.4);
    ctx.beginPath();
    ctx.arc(9, -4, 9, Math.PI, 0);
    ctx.stroke();
  } else {
    // Golden trowel.
    ctx.fillStyle = '#7C4B2A';
    ctx.fillRect(0, -3, 10, 5);
    ctx.fillStyle = PALETTE.warmSun;
    ctx.beginPath();
    ctx.moveTo(10, -7);
    ctx.lineTo(26, -1);
    ctx.lineTo(10, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();

  // Animated water pouring arc into target bed!
  if (!hidePour && pippa.pourTimer > 0 && pippa.pourBedIndex >= 0) {
    const dest = getBedCenter(pippa.pourBedIndex);
    const startX = cx + dir * 50 * scale;
    const startY = cy + 6 * scale;
    const close = Math.hypot(dest.x - startX, dest.y - startY) < 34;
    const endX = close ? startX + dir * 24 : dest.x;
    const endY = close ? dest.y + 18 : dest.y + 6;
    const ctrlX = (startX + endX) / 2;
    const ctrlY = Math.min(startY, endY) - 18;
    ctx.save();
    ctx.strokeStyle = PALETTE.waterLight;
    ctx.lineWidth = 4;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
    ctx.stroke();
    ctx.setLineDash([]);
    for (let i = 0; i < 6; i += 1) {
      const t = ((1 - pippa.pourTimer / 0.8) + i * 0.16) % 1;
      const px = (1 - t) * (1 - t) * startX + 2 * (1 - t) * t * ctrlX + t * t * endX;
      const py = (1 - t) * (1 - t) * startY + 2 * (1 - t) * t * ctrlY + t * t * endY;
      drawDroplet(ctx, px, py, 4.5, PALETTE.waterBlue);
    }
    ctx.restore();
  }

  if (nameChip) {
    drawNameChip(ctx, nameChip, cx, cy + 40 * scale + 14, {
      fill: PALETTE.parchment,
      stroke: PALETTE.ink,
      clampMinX: 8,
      clampMaxX: 196,
    });
  }

  ctx.restore();
}

export function drawScarecrow(ctx, scarecrow, x, y, time = 0, opts = {}) {
  const { scale = 1, nameChip = null } = opts;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.8;

  // Ground shadow.
  ctx.fillStyle = 'rgba(62, 39, 35, 0.2)';
  ctx.beginPath();
  ctx.ellipse(0, 62, 28, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Timber post.
  drawPill(ctx, -6, -12, 12, 74, 4, '#8A5634', PALETTE.ink, 2.5);

  const wave = scarecrow.waveTimer > 0 ? Math.sin(time * 18) * 14 : Math.sin(time * 2.4) * 3;
  // Crossbar arms + straw tufts.
  ctx.fillStyle = '#E8BE54';
  for (const sx of [-42, 42]) {
    const sy = -18 + (sx < 0 ? wave : -wave);
    ctx.beginPath();
    ctx.moveTo(sx, sy - 6);
    ctx.lineTo(sx + (sx < 0 ? -12 : 12), sy);
    ctx.lineTo(sx, sy + 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#D95F43';
  ctx.beginPath();
  ctx.moveTo(-40, -18 + wave);
  ctx.lineTo(40, -18 - wave);
  ctx.stroke();
  ctx.lineWidth = 2.8;
  ctx.strokeStyle = PALETTE.ink;

  // Plaid flannel tunic.
  drawPill(ctx, -20, -24, 40, 48, 9, '#D95F43', PALETTE.ink, 2.8);
  ctx.fillStyle = '#F4B942';
  ctx.fillRect(-14, -4, 12, 12);
  ctx.strokeRect(-14, -4, 12, 12);

  // Burlap head + button eyes + stitched smile.
  ctx.fillStyle = '#E6C288';
  ctx.beginPath();
  ctx.arc(0, -44, 21, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = PALETTE.ink;
  ctx.beginPath();
  ctx.arc(-7, -47, 3.2, 0, Math.PI * 2);
  ctx.arc(7, -47, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -42, 8, 0.2, Math.PI - 0.2);
  ctx.stroke();

  // Crooked felt hat with crow feather.
  ctx.save();
  ctx.translate(0, -61);
  ctx.rotate(-0.12);
  ctx.fillStyle = '#5D4037';
  ctx.beginPath();
  ctx.ellipse(0, 4, 28, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-16, 2);
  ctx.lineTo(-9, -20);
  ctx.lineTo(11, -18);
  ctx.lineTo(16, 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#F6C945';
  ctx.fillRect(-15, -3, 30, 5);
  ctx.restore();

  // Speech bubble.
  if (scarecrow.speechTimer > 0 && scarecrow.speech) {
    ctx.font = `bold 12px ${FONT_BODY}`;
    const textW = Math.min(200, Math.max(116, ctx.measureText(scarecrow.speech).width + 20));
    drawPill(ctx, -40, -118, textW, 32, 12, PALETTE.parchment, PALETTE.ink, 2.2);
    ctx.fillStyle = PALETTE.ink;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(scarecrow.speech, -30, -102, textW - 20);
  }

  ctx.restore();

  if (nameChip) {
    drawNameChip(ctx, nameChip, x, y + 62 * scale + 15, {
      fill: PALETTE.parchment,
      stroke: PALETTE.ink,
      clampMinX: 8,
      clampMaxX: 196,
    });
  }
}

export function drawWell(ctx, rect, canWater, maxWater, isHovered) {
  const { x, y, w, h } = rect;
  const cx = x + w / 2;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.8;

  if (isHovered) {
    roundRectPath(ctx, x - 4, y - 4, w + 8, h + 8, 18);
    ctx.fillStyle = 'rgba(168, 220, 250, 0.35)';
    ctx.fill();
  }

  // Timber posts.
  drawPill(ctx, x + 22, y + 32, 10, 62, 3, '#7C4B2A', PALETTE.ink, 2.4);
  drawPill(ctx, x + w - 32, y + 32, 10, 62, 3, '#7C4B2A', PALETTE.ink, 2.4);

  // Stone circular rim.
  drawPill(ctx, x + 16, y + 72, w - 32, 42, 14, '#9E9B95', PALETTE.ink, 2.8);
  ctx.fillStyle = PALETTE.waterBlue;
  ctx.beginPath();
  ctx.ellipse(cx, y + 78, 36, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Terracotta pitched roof.
  ctx.fillStyle = PALETTE.terracotta;
  ctx.beginPath();
  ctx.moveTo(x + 8, y + 40);
  ctx.lineTo(cx, y + 8);
  ctx.lineTo(x + w - 8, y + 40);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Refill badge.
  drawPill(ctx, x + 12, y + h - 18, w - 24, 24, 9, PALETTE.parchment, PALETTE.ink, 2.2);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `bold 12px ${FONT_HEAD}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`WELL (${canWater}/${maxWater})`, cx, y + h - 6);

  ctx.restore();
}

export function drawCrow(ctx, crow, time = 0, opts = {}) {
  if (!crow.active) return;
  if (opts.headlineActive && crow.x >= 200 && crow.x <= 940 && crow.y <= 165) return;
  const flap = Math.sin(time * 22) * 10;
  ctx.save();
  ctx.translate(crow.x, crow.y);
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.4;
  ctx.fillStyle = '#2B2B33';
  ctx.beginPath();
  ctx.ellipse(0, 0, 18, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-4, -4);
  ctx.quadraticCurveTo(8, -22 + flap, 18, -8 + flap);
  ctx.lineTo(4, -1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#F6C945';
  ctx.beginPath();
  ctx.moveTo(-17, -2);
  ctx.lineTo(-27, 2);
  ctx.lineTo(-17, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (crow.scared) {
    const pillY = crow.y < 110 ? 18 : -42;
    drawPill(ctx, -28, pillY, 76, 22, 8, PALETTE.warmSun, PALETTE.ink, 2);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `bold 11px ${FONT_HEAD}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SHOO!', 10, pillY + 11);
  }
  ctx.restore();
}

export function drawCalendarStrip(ctx, state, uiState = {}) {
  ctx.save();
  drawPill(ctx, 0, 0, CANVAS.width, LAYOUT.topBar.h, 0, PALETTE.parchment, PALETTE.ink, 0);
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, LAYOUT.topBar.h);
  ctx.lineTo(CANVAS.width, LAYOUT.topBar.h);
  ctx.stroke();

  // Day & Shift Sun-dial badge.
  const db = LAYOUT.dayBadge;
  drawPill(ctx, db.x, db.y, db.w, db.h, 14, PALETTE.terracottaLight, PALETTE.ink, 2.5);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `bold 16px ${FONT_HEAD}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`SPRING DAY ${state.day}/10`, db.x + 14, db.y + 16);

  const remain = Math.max(0, Math.ceil(DAY_DURATION - state.dayTime));
  drawPill(ctx, db.x + 14, db.y + 29, db.w - 28, 12, 6, '#7C381E', PALETTE.ink, 1.5);
  const progress = Math.max(0.04, Math.min(1, state.dayTime / DAY_DURATION));
  drawPill(ctx, db.x + 15, db.y + 30, (db.w - 30) * progress, 10, 5, PALETTE.warmSun, null, 0);
  ctx.fillStyle = '#FFF7E6';
  ctx.font = `bold 11px ${FONT_HEAD}`;
  ctx.textAlign = 'right';
  ctx.fillText(`${remain}s`, db.x + db.w - 12, db.y + 16);

  // 10-day calendar cells.
  const cal = LAYOUT.calendar;
  for (let i = 0; i < state.calendar.length; i += 1) {
    const entry = state.calendar[i];
    const cx = cal.x + i * (cal.cellW + cal.gap);
    const isToday = entry.day === state.day;
    const fill = isToday
      ? PALETTE.warmSun
      : entry.completed
        ? '#DDE8CC'
        : PALETTE.parchmentShade;
    drawPill(ctx, cx, cal.y, cal.cellW, cal.cellH, 10, fill, PALETTE.ink, isToday ? 3 : 2);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `bold 11px ${FONT_HEAD}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(`D${entry.day}`, cx + cal.cellW / 2, cal.y + 4);
    drawWeatherIcon(ctx, entry.weather, cx + cal.cellW / 2, cal.y + 32, 11);
  }

  // Almanac button.
  const ab = LAYOUT.almanacBtn;
  drawPill(
    ctx,
    ab.x,
    ab.y,
    ab.w,
    ab.h,
    12,
    uiState.screen === SCREENS.ALMANAC ? PALETTE.warmSun : '#72A858',
    PALETTE.ink,
    2.5
  );
  ctx.fillStyle = uiState.screen === SCREENS.ALMANAC ? PALETTE.ink : '#FFFFFF';
  ctx.font = `bold 14px ${FONT_HEAD}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ALMANAC [A]', ab.x + ab.w / 2, ab.y + ab.h / 2);

  // Coin counter pill.
  const cp = LAYOUT.coinPill;
  drawPill(ctx, cp.x, cp.y, cp.w, cp.h, 12, '#FFF2B2', PALETTE.ink, 2.5);
  drawCoin(ctx, cp.x + 21, cp.y + cp.h / 2, 11);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `bold 18px ${FONT_HEAD}`;
  ctx.textAlign = 'right';
  ctx.fillText(`${state.coins}c`, cp.x + cp.w - 12, cp.y + cp.h / 2 + 1);

  // Mute button.
  const mb = LAYOUT.muteBtn;
  drawPill(
    ctx,
    mb.x,
    mb.y,
    mb.w,
    mb.h,
    12,
    uiState.muted ? '#D9CFC1' : PALETTE.parchmentShade,
    PALETTE.ink,
    2.2
  );
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `bold 12px ${FONT_HEAD}`;
  ctx.textAlign = 'center';
  ctx.fillText(uiState.muted ? 'OFF' : 'SFX', mb.x + mb.w / 2, mb.y + mb.h / 2);

  ctx.restore();
}

export function drawInventoryPanel(ctx, state, uiState = {}) {
  const p = LAYOUT.panel;
  ctx.save();
  drawPill(ctx, p.x, p.y, p.w, p.h, 16, PALETTE.parchment, PALETTE.ink, 3);

  // Header band.
  drawPill(ctx, p.x + 6, p.y + 6, p.w - 12, 32, 11, PALETTE.terracotta, PALETTE.ink, 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `bold 14px ${FONT_HEAD}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SEEDS & HARVESTS', p.x + p.w / 2, p.y + 22);

  for (let i = 0; i < CROPS.length; i += 1) {
    const crop = CROPS[i];
    const row = getPanelRowRect(i);
    const selected = state.pippa.selectedCropId === crop.id;
    const hovered = uiState.hover?.kind === 'crop' && uiState.hover.index === i;
    const fill = selected ? '#FFE799' : hovered ? '#FFFDF5' : PALETTE.parchmentShade;
    drawPill(ctx, row.x, row.y, row.w, row.h, 10, fill, PALETTE.ink, selected ? 2.6 : 1.8);

    // Mini crop icon.
    drawCropAtStage(ctx, crop, 4, row.x + 22, row.y + 34, 0.38, { time: 0 });

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `bold 12.5px ${FONT_HEAD}`;
    ctx.fillText(crop.shortName, row.x + 44, row.y + 16);

    ctx.fillStyle = PALETTE.inkSoft;
    ctx.font = `600 11px ${FONT_BODY}`;
    ctx.fillText(
      `Seeds: ${state.seeds[crop.id] ?? 0}  ·  Picked: ${state.harvested[crop.id] ?? 0}`,
      row.x + 44,
      row.y + 35
    );

    const canBuy = state.coins >= crop.seedPrice;
    drawPill(
      ctx,
      row.buyRect.x,
      row.buyRect.y,
      row.buyRect.w,
      row.buyRect.h,
      8,
      canBuy ? '#74B456' : '#C8BEB0',
      PALETTE.ink,
      1.8
    );
    ctx.fillStyle = canBuy ? '#FFFFFF' : '#6F665B';
    ctx.font = `bold 11.5px ${FONT_HEAD}`;
    ctx.textAlign = 'center';
    ctx.fillText(`+${crop.seedPrice}c`, row.buyRect.x + row.buyRect.w / 2, row.buyRect.y + row.buyRect.h / 2);
  }

  // Season goals checklist box at bottom of right panel.
  const gBox = LAYOUT.panelGoals;
  drawPill(ctx, gBox.x, gBox.y, gBox.w, gBox.h, 12, '#F7EAD0', PALETTE.ink, 2);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `bold 12px ${FONT_HEAD}`;
  ctx.textAlign = 'left';
  ctx.fillText('SEASON GOALS', gBox.x + 10, gBox.y + 15);

  for (let i = 0; i < state.goals.length; i += 1) {
    const g = state.goals[i];
    const gy = gBox.y + 33 + i * 19;
    drawPill(ctx, gBox.x + 10, gy - 6, 13, 13, 4, g.done ? '#54A346' : '#FFFDF7', PALETTE.ink, 1.5);
    if (g.done) {
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `bold 10px ${FONT_HEAD}`;
      ctx.textAlign = 'center';
      ctx.fillText('✓', gBox.x + 16.5, gy + 1);
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `600 11px ${FONT_BODY}`;
    ctx.fillText(g.label, gBox.x + 28, gy + 0.5);
    ctx.textAlign = 'right';
    ctx.font = `bold 11px ${FONT_HEAD}`;
    ctx.fillText(`${Math.min(g.current, g.target)}/${g.target}`, gBox.x + gBox.w - 10, gy + 0.5);
  }

  ctx.restore();
}

export function drawToolbar(ctx, state, uiState = {}) {
  ctx.save();
  for (let i = 0; i < TOOL_LIST.length; i += 1) {
    const tool = TOOL_LIST[i];
    const rect = getToolRect(i);
    const active = state.pippa.tool === tool.id;
    const hovered = uiState.hover?.kind === 'tool' && uiState.hover.index === i;
    const fill = active ? PALETTE.warmSun : hovered ? '#FFF8E4' : PALETTE.parchment;
    drawPill(ctx, rect.x, rect.y, rect.w, rect.h, 13, fill, PALETTE.ink, active ? 3.2 : 2.4);

    ctx.fillStyle = PALETTE.ink;
    ctx.font = `bold 13px ${FONT_HEAD}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`[${tool.key}] ${tool.label}`, rect.x + rect.w / 2, rect.y + 20);

    if (tool.id === TOOLS.WATER) {
      for (let p = 0; p < state.pippa.maxWater; p += 1) {
        const px = rect.x + 25 + p * 16;
        const py = rect.y + 41;
        ctx.fillStyle = p < state.pippa.canWater ? PALETTE.waterBlue : '#C9C0B1';
        ctx.strokeStyle = PALETTE.ink;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(px, py, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    } else if (tool.id === TOOLS.SEED) {
      const crop = CROPS_BY_ID[state.pippa.selectedCropId];
      ctx.fillStyle = PALETTE.inkSoft;
      ctx.font = `600 11.5px ${FONT_BODY}`;
      ctx.fillText(
        `${crop.shortName} (${state.seeds[crop.id] ?? 0})`,
        rect.x + rect.w / 2,
        rect.y + 40
      );
    } else {
      ctx.fillStyle = PALETTE.inkSoft;
      ctx.font = `600 11.5px ${FONT_BODY}`;
      ctx.fillText(tool.short, rect.x + rect.w / 2, rect.y + 40);
    }
  }

  const ed = LAYOUT.endDayBtn;
  drawPill(ctx, ed.x, ed.y, ed.w, ed.h, 13, PALETTE.terracottaLight, PALETTE.ink, 2.5);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `bold 14px ${FONT_HEAD}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('END DAY [Enter]', ed.x + ed.w / 2, ed.y + ed.h / 2);

  ctx.restore();
}

export function drawHeadlineBanner(ctx, headline) {
  if (!headline || headline.timer <= 0 || !headline.text) return;
  ctx.save();
  const bx = 236;
  const by = 76;
  const bw = 668;
  const bh = 68;
  drawPill(ctx, bx + 3, by + 5, bw, bh, 18, 'rgba(62,39,35,0.22)', null, 0);
  drawPill(ctx, bx, by, bw, bh, 18, headline.color || PALETTE.terracotta, PALETTE.ink, 3);
  drawPill(ctx, bx + 8, by + 6, bw - 16, bh - 12, 13, 'rgba(255,255,255,0.14)', null, 0);

  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 4;
  ctx.font = `900 28px ${FONT_HEAD}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeText(headline.text, bx + bw / 2, by + 26);
  ctx.fillText(headline.text, bx + bw / 2, by + 26);

  if (headline.subtext) {
    ctx.fillStyle = '#FFF8E1';
    ctx.font = `bold 14px ${FONT_BODY}`;
    ctx.fillText(headline.subtext, bx + bw / 2, by + 51);
  }
  ctx.restore();
}

export function drawNarrationStrip(ctx, state) {
  const n = LAYOUT.narration;
  ctx.save();
  drawPill(ctx, n.x, n.y, n.w, n.h, 0, PALETTE.parchment, PALETTE.ink, 0);
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, n.y);
  ctx.lineTo(CANVAS.width, n.y);
  ctx.stroke();

  // Badge label on left.
  drawPill(ctx, 18, n.y + 14, 152, 40, 12, PALETTE.terracotta, PALETTE.ink, 2.4);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `bold 14px ${FONT_HEAD}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GARDEN LOG', 94, n.y + 34);

  const line = state.eventLog[state.eventLog.length - 1] ?? '';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `bold 16px ${FONT_BODY}`;
  ctx.textAlign = 'left';
  ctx.fillText(line, 186, n.y + 35, CANVAS.width - 208);
  ctx.restore();
}

export function drawTitleScreen(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(42, 26, 18, 0.16)';
  ctx.fillRect(0, LAYOUT.topBar.h, LAYOUT.field.w, LAYOUT.narration.y - LAYOUT.topBar.h);

  // Compact title plaque in the sky strip above the top bed row (y: 72..180).
  drawPill(ctx, 194, 72, 660, 108, 22, PALETTE.parchment, PALETTE.ink, 4);
  drawPill(ctx, 206, 80, 636, 92, 16, '#FFFDF7', PALETTE.terracotta, 2.5);

  ctx.fillStyle = PALETTE.terracotta;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 4.5;
  ctx.font = `900 48px ${FONT_HEAD}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeText('SUNPETAL ACRE', 524, 114);
  ctx.fillText('SUNPETAL ACRE', 524, 114);

  ctx.fillStyle = PALETTE.ink;
  ctx.font = `bold 15px ${FONT_BODY}`;
  ctx.fillText('PIPPA MARIGOLD · CAPTAIN STRAW · BRAMBLE THE MOLE', 524, 154);

  // Showcase all 3 named characters simultaneously without covering any bed:
  // 1) Captain Straw (larger) on the upper-left grass strip.
  drawScarecrow(ctx, { waveTimer: 0, speechTimer: 0 }, 92, 250, 0, {
    scale: 1.18,
    nameChip: 'CAPTAIN STRAW',
  });

  // 2) Pippa Marigold LARGE (>= 160 px tall) in the foreground left grass strip holding her watering can.
  drawPippa(
    ctx,
    {
      ...state.pippa,
      x: 92,
      y: 468,
      facing: 1,
      tool: TOOLS.WATER,
      walkPhase: 0,
      pourTimer: 0,
      bonkTimer: 0,
    },
    state,
    0,
    {
      scale: 1.8,
      nameChip: 'PIPPA MARIGOLD',
      hidePour: true,
    }
  );

  // 3) Bramble the Mole popping LARGE out of a ripe bed (rightmost Stage-4 bed).
  const ripeBeds = state.beds.filter((b) => b.cropId && b.stage === 4);
  const brambleBed = ripeBeds[ripeBeds.length - 1] ?? state.beds.find((b) => b.cropId) ?? state.beds[3];
  drawMole(
    ctx,
    {
      active: true,
      bedIndex: brambleBed.index,
      timer: 6,
      bonkedTimer: 0,
      bonkedBed: -1,
    },
    getBedRect(brambleBed.index),
    0,
    {
      scale: 1.55,
      showUrgency: false,
      nameChip: 'BRAMBLE THE MOLE',
    }
  );

  // Scale Signboard along the bottom band (y: 572..644, completely below Row 3 beds).
  const stagePortraits = CROPS.length * GROWTH_STAGES.length;
  const badges = [
    [`${GRID.count}`, 'BEDS', 96],
    [`${CROPS.length}`, 'CROPS', 102],
    [`${stagePortraits}`, 'STAGE PORTRAITS', 166],
    [`${SCRIPTED_SEASON_BENCHMARK.harvests}`, 'HARVESTS A SEASON', 172],
    [SCRIPTED_SEASON_BENCHMARK.coinsEarned.toLocaleString('en-US'), 'COINS A SEASON', 172],
  ];
  drawPill(ctx, 10, 572, 760, 72, 16, PALETTE.terracottaDark, PALETTE.ink, 3.2);
  let bx = 20;
  for (let i = 0; i < badges.length; i += 1) {
    const [num, lbl, bw] = badges[i];
    drawPill(ctx, bx, 580, bw, 56, 12, PALETTE.warmSun, PALETTE.ink, 2.4);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `900 21px ${FONT_HEAD}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(num, bx + bw / 2, 599);
    ctx.font = `bold 11px ${FONT_HEAD}`;
    ctx.fillText(lbl, bx + bw / 2, 622, bw - 10);
    bx += bw + 8;
  }

  // Play Season pill at the right end of the bottom badge row (synced with LAYOUT.titlePlayBtn).
  const pb = LAYOUT.titlePlayBtn;
  drawPill(ctx, pb.x, pb.y, pb.w, pb.h, 18, PALETTE.terracotta, PALETTE.ink, 3.5);
  drawPill(ctx, pb.x + 5, pb.y + 5, pb.w - 10, pb.h - 10, 14, PALETTE.terracottaLight, null, 0);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 21px ${FONT_HEAD}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PLAY SEASON', pb.x + pb.w / 2, pb.y + 28);
  ctx.fillStyle = '#FFF7E6';
  ctx.font = `bold 10.5px ${FONT_HEAD}`;
  ctx.fillText('CLICK OR SPACE', pb.x + pb.w / 2, pb.y + 51);

  ctx.restore();
}

export function drawDaySummary(ctx, state) {
  const s = state.daySummary;
  if (!s) return;
  ctx.save();
  ctx.fillStyle = 'rgba(38, 22, 16, 0.56)';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);

  drawPill(ctx, 160, 74, 960, 566, 24, PALETTE.parchment, PALETTE.ink, 4);
  drawPill(ctx, 184, 92, 912, 58, 16, PALETTE.terracotta, PALETTE.ink, 2.5);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 28px ${FONT_HEAD}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`DUSK ON SPRING DAY ${s.day} — PIPPA'S SEED STALL`, 640, 121);

  // Today's summary stats row.
  const stats = [
    ['COINS EARNED TODAY', `+${s.coinsEarnedToday}c`],
    ['CROPS HARVESTED', `${s.harvestsToday}`],
    ['STAGES GROWN', `+${s.stagesAdvancedToday}`],
    ['MOLES BONKED', `${s.moleBonksToday}`],
  ];
  for (let i = 0; i < stats.length; i += 1) {
    const sx = 200 + i * 224;
    drawPill(ctx, sx, 168, 208, 72, 14, '#FFFDF7', PALETTE.ink, 2.4);
    ctx.fillStyle = PALETTE.inkSoft;
    ctx.font = `bold 12px ${FONT_HEAD}`;
    ctx.fillText(stats[i][0], sx + 104, 188);
    ctx.fillStyle = PALETTE.terracotta;
    ctx.font = `900 26px ${FONT_HEAD}`;
    ctx.fillText(stats[i][1], sx + 104, 218);
  }

  ctx.fillStyle = PALETTE.ink;
  ctx.font = `bold 16px ${FONT_HEAD}`;
  ctx.fillText(
    `Wallet: ${state.coins} coins   ·   Click any seed below to restock for Day ${s.day + 1}`,
    640,
    276
  );

  // 8 Seed Stall tiles.
  for (let i = 0; i < CROPS.length; i += 1) {
    const crop = CROPS[i];
    const r = getSummaryStallRect(i);
    const canAfford = state.coins >= crop.seedPrice;
    drawPill(ctx, r.x, r.y, r.w, r.h, 14, canAfford ? '#FFFDF7' : '#E3DACB', PALETTE.ink, 2.4);
    drawCropAtStage(ctx, crop, 4, r.x + 34, r.y + 62, 0.52, { time: 0 });
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `bold 13.5px ${FONT_HEAD}`;
    ctx.fillText(crop.shortName, r.x + 68, r.y + 24);
    ctx.font = `600 12px ${FONT_BODY}`;
    ctx.fillStyle = PALETTE.inkSoft;
    ctx.fillText(`Owned: ${state.seeds[crop.id] ?? 0} · Sells ${crop.sellPrice}c`, r.x + 68, r.y + 46);
    drawPill(ctx, r.x + 68, r.y + 60, 120, 26, 8, canAfford ? '#68AC4D' : '#B5ACA0', PALETTE.ink, 1.8);
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.font = `bold 12px ${FONT_HEAD}`;
    ctx.fillText(`BUY SEED ${crop.seedPrice}c`, r.x + 128, r.y + 73);
  }

  const nb = LAYOUT.summaryNextBtn;
  drawPill(ctx, nb.x, nb.y, nb.w, nb.h, 16, PALETTE.terracotta, PALETTE.ink, 3.2);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 22px ${FONT_HEAD}`;
  ctx.textAlign = 'center';
  ctx.fillText(`START DAY ${s.day + 1} [Enter]`, nb.x + nb.w / 2, nb.y + nb.h / 2);

  ctx.restore();
}

export function drawAlmanacScreen(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(38, 22, 16, 0.58)';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);

  drawPill(ctx, 44, 34, 1192, 664, 24, PALETTE.parchment, PALETTE.ink, 4);
  drawPill(ctx, 64, 50, 990, 56, 16, PALETTE.terracotta, PALETTE.ink, 2.6);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 25px ${FONT_HEAD}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText("PIPPA'S GARDEN ALMANAC — 8 CROPS · 5 GROWTH STAGES · SEASON PLAN", 86, 78);

  const cb = LAYOUT.almanacCloseBtn;
  drawPill(ctx, cb.x, cb.y, cb.w, cb.h, 14, PALETTE.warmSun, PALETTE.ink, 2.6);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `bold 15px ${FONT_HEAD}`;
  ctx.textAlign = 'center';
  ctx.fillText('RESUME [A]', cb.x + cb.w / 2, cb.y + cb.h / 2);

  // 2x4 grid of all 8 crops, each drawing ALL 5 stages (0..4).
  for (let i = 0; i < CROPS.length; i += 1) {
    const crop = CROPS[i];
    const col = i % 2;
    const row = Math.floor(i / 2);
    const cx = 64 + col * 584;
    const cy = 118 + row * 99;
    drawPill(ctx, cx, cy, 568, 90, 14, '#FFFDF7', PALETTE.ink, 2.4);

    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `bold 14.5px ${FONT_HEAD}`;
    ctx.fillText(crop.name, cx + 14, cy + 17, 260);

    ctx.fillStyle = PALETTE.inkSoft;
    ctx.font = `600 11.5px ${FONT_BODY}`;
    ctx.fillText(
      `Seed ${crop.seedPrice}c  ·  Sell ${crop.sellPrice}c  ·  ${crop.daysToRipe}d`,
      cx + 14,
      cy + 36,
      260
    );
    ctx.fillText(
      `Owned ${state.seeds[crop.id]}  ·  Picked ${state.harvested[crop.id]}`,
      cx + 14,
      cy + 53,
      260
    );
    ctx.font = `600 11px ${FONT_BODY}`;
    ctx.fillText(crop.blurb, cx + 14, cy + 72, 260);

    // Draw all 5 stages side by side.
    for (let st = 0; st < 5; st += 1) {
      const sx = cx + 306 + st * 56;
      const sy = cy + 54;
      drawPill(ctx, sx - 22, cy + 11, 44, 66, 9, '#F7EAD0', PALETTE.ink, 1.5);
      drawCropAtStage(ctx, crop, st, sx, sy, 0.48, { time: 0 });
      ctx.fillStyle = PALETTE.ink;
      ctx.font = `bold 9.5px ${FONT_HEAD}`;
      ctx.textAlign = 'center';
      ctx.fillText(GROWTH_STAGES[st], sx, cy + 69);
    }
  }

  // Bottom band: 10-day Spring Calendar + 4 Season Goals.
  drawPill(ctx, 64, 522, 568, 124, 16, '#F7EAD0', PALETTE.ink, 2.5);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `bold 14px ${FONT_HEAD}`;
  ctx.textAlign = 'left';
  ctx.fillText(`SPRING CALENDAR (TODAY: DAY ${state.day})`, 82, 542);

  for (let i = 0; i < state.calendar.length; i += 1) {
    const entry = state.calendar[i];
    const ex = 80 + i * 54;
    const isToday = entry.day === state.day;
    drawPill(
      ctx,
      ex,
      558,
      48,
      74,
      10,
      isToday ? PALETTE.warmSun : entry.completed ? '#DDE8CC' : '#FFFDF7',
      PALETTE.ink,
      isToday ? 2.8 : 1.8
    );
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `bold 12px ${FONT_HEAD}`;
    ctx.textAlign = 'center';
    ctx.fillText(`D${entry.day}`, ex + 24, 574);
    drawWeatherIcon(ctx, entry.weather, ex + 24, 604, 12);
  }

  drawPill(ctx, 648, 522, 568, 124, 16, '#F7EAD0', PALETTE.ink, 2.5);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `bold 14px ${FONT_HEAD}`;
  ctx.textAlign = 'left';
  ctx.fillText(`SEASON GOALS & SCORE (${state.score} PTS)`, 666, 542);

  for (let i = 0; i < state.goals.length; i += 1) {
    const g = state.goals[i];
    const col = i % 2;
    const row = Math.floor(i / 2);
    const gx = 666 + col * 274;
    const gy = 562 + row * 40;
    drawPill(ctx, gx, gy, 260, 32, 10, g.done ? '#DFF0D2' : '#FFFDF7', PALETTE.ink, 1.8);
    ctx.fillStyle = g.done ? '#3C7A33' : PALETTE.ink;
    ctx.font = `bold 12px ${FONT_HEAD}`;
    ctx.fillText(`${g.done ? '✓' : '○'} ${g.label}`, gx + 10, gy + 16);
    ctx.textAlign = 'right';
    ctx.fillText(`${g.current}/${g.target}`, gx + 250, gy + 16);
    ctx.textAlign = 'left';
  }

  // Almanac footer scale strip (derived from live CROPS & GROWTH_STAGES data).
  const totalPortraits = CROPS.length * GROWTH_STAGES.length;
  const sellPrices = CROPS.map((c) => c.sellPrice);
  const minSell = Math.min(...sellPrices);
  const maxSell = Math.max(...sellPrices);
  drawPill(ctx, 64, 656, 1152, 30, 10, PALETTE.warmSun, PALETTE.ink, 2.2);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `900 14px ${FONT_HEAD}`;
  ctx.textAlign = 'center';
  ctx.fillText(
    `${totalPortraits} STAGE PORTRAITS - ${CROPS.length} CROPS - ${GROWTH_STAGES.length} STAGES EACH - SELLS ${minSell}c-${maxSell}c`,
    640,
    671
  );

  ctx.restore();
}

export function drawSeasonReport(ctx, state) {
  const r = state.report ?? {
    coinsEarned: state.coinsEarned,
    gardenValue: state.gardenValue,
    score: state.score,
    totalHarvested: state.totalHarvested,
    varietiesHarvested: 0,
    moleBonks: state.moleBonks,
    crowsScared: state.crowsScared,
    grade: 'A',
    decidingHarvest: { label: 'DECIDING HARVEST: 0 Sun-Gold Tomatoes = 0 coins' },
    verdict: 'Captain Straw salutes a bright Spring season!',
    dailyCoins: state.dailyCoins,
    goals: state.goals,
  };

  ctx.save();
  ctx.fillStyle = 'rgba(38, 22, 16, 0.62)';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);

  drawPill(ctx, 56, 36, 1168, 648, 26, PALETTE.parchment, PALETTE.ink, 4);
  drawPill(ctx, 78, 54, 1124, 62, 18, PALETTE.terracotta, PALETTE.ink, 2.8);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 30px ${FONT_HEAD}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('SPRING SEASON REPORT CARD — SUNPETAL ACRE', 102, 85);

  // Season Grade label beside the big wax Grade Seal.
  drawPill(ctx, 966, 70, 140, 30, 10, PALETTE.parchment, PALETTE.ink, 2.2);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `900 13.5px ${FONT_HEAD}`;
  ctx.textAlign = 'center';
  ctx.fillText('SEASON GRADE', 1036, 85.5);

  // Wax Grade Seal.
  ctx.fillStyle = PALETTE.warmSun;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(1148, 85, 36, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `900 28px ${FONT_HEAD}`;
  ctx.textAlign = 'center';
  ctx.fillText(r.grade, 1148, 86);

  // Left card: Coins-Per-Day Bar Graph.
  drawPill(ctx, 78, 134, 570, 324, 18, '#FFFDF7', PALETTE.ink, 2.6);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `bold 17px ${FONT_HEAD}`;
  ctx.textAlign = 'left';
  ctx.fillText('COINS EARNED PER DAY (SPRING 1–10)', 100, 160);

  const maxDayCoins = Math.max(40, ...r.dailyCoins);
  const chartX = 104;
  const chartBaseY = 398;
  const chartH = 200;
  ctx.strokeStyle = PALETTE.inkSoft;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(chartX - 6, chartBaseY);
  ctx.lineTo(chartX + 520, chartBaseY);
  ctx.stroke();

  for (let i = 0; i < r.dailyCoins.length; i += 1) {
    const val = r.dailyCoins[i];
    const bw = 38;
    const bx = chartX + i * 52;
    const bh = Math.max(6, Math.round((val / maxDayCoins) * chartH));
    const by = chartBaseY - bh;
    const barColor = val > 0 ? (i % 2 === 0 ? PALETTE.warmSun : PALETTE.terracottaLight) : '#DDD3C2';
    drawPill(ctx, bx, by, bw, bh, 8, barColor, PALETTE.ink, 2);

    ctx.fillStyle = PALETTE.ink;
    ctx.font = `bold 12px ${FONT_HEAD}`;
    ctx.textAlign = 'center';
    ctx.fillText(`${val}c`, bx + bw / 2, by - 12);
    ctx.fillText(`D${i + 1}`, bx + bw / 2, chartBaseY + 14);
    drawWeatherIcon(ctx, state.calendar[i]?.weather ?? WEATHER.SUN, bx + bw / 2, chartBaseY + 38, 9);
  }

  // Right card: Goal Checklist + Score Breakdown.
  drawPill(ctx, 668, 134, 534, 324, 18, '#FFFDF7', PALETTE.ink, 2.6);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `bold 17px ${FONT_HEAD}`;
  ctx.textAlign = 'left';
  ctx.fillText('SEASON GOALS & SCORE BREAKDOWN', 690, 160);

  for (let i = 0; i < r.goals.length; i += 1) {
    const g = r.goals[i];
    const gy = 182 + i * 38;
    drawPill(ctx, 690, gy, 490, 31, 9, g.done ? '#E0F2D4' : '#F7EAD0', PALETTE.ink, 1.8);
    ctx.fillStyle = g.done ? '#36752D' : PALETTE.ink;
    ctx.font = `bold 13.5px ${FONT_HEAD}`;
    ctx.fillText(`${g.done ? '✓' : '○'} ${g.label}`, 704, gy + 16);
    ctx.textAlign = 'right';
    ctx.fillText(`${g.current} / ${g.target}`, 1164, gy + 16);
    ctx.textAlign = 'left';
  }

  // Score breakdown pill.
  drawPill(ctx, 690, 342, 490, 98, 14, '#F7EAD0', PALETTE.ink, 2.2);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `bold 15px ${FONT_HEAD}`;
  ctx.fillText(`Coins Earned: ${r.coinsEarned}c`, 708, 366);
  ctx.fillText(`Garden & Seed Value: ${r.gardenValue}c`, 708, 391);
  ctx.fillText(`Harvests: ${r.totalHarvested} (${r.varietiesHarvested}/8 types) · Bonks: ${r.moleBonks} · Crows: ${r.crowsScared}`, 708, 417);

  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.terracottaDark;
  ctx.font = `900 26px ${FONT_HEAD}`;
  ctx.fillText(`TOTAL ${r.score}`, 1164, 378);

  // Deciding Harvest spotlight banner.
  drawPill(ctx, 78, 474, 1124, 58, 16, PALETTE.warmSun, PALETTE.ink, 3);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `900 24px ${FONT_HEAD}`;
  ctx.textAlign = 'center';
  ctx.fillText(r.decidingHarvest.label, 640, 504);

  // Captain Straw verdict ribbon + Play Again button.
  drawPill(ctx, 78, 550, 872, 108, 18, '#F7EAD0', PALETTE.ink, 2.6);
  drawScarecrow(ctx, { waveTimer: 0, speechTimer: 0 }, 132, 608, 0);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.terracottaDark;
  ctx.font = `bold 14px ${FONT_HEAD}`;
  ctx.fillText("CAPTAIN STRAW'S VERDICT", 190, 580);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `bold 17px ${FONT_BODY}`;
  ctx.fillText(r.verdict, 190, 616, 740);

  const rpb = LAYOUT.reportPlayBtn;
  drawPill(ctx, rpb.x, rpb.y, rpb.w, rpb.h, 16, PALETTE.terracotta, PALETTE.ink, 3);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 20px ${FONT_HEAD}`;
  ctx.textAlign = 'center';
  ctx.fillText('PLAY AGAIN [Enter]', rpb.x + rpb.w / 2, rpb.y + rpb.h / 2);

  ctx.restore();
}

function drawGardenBackdrop(ctx, state) {
  // Warm cream morning sky.
  const sky = ctx.createLinearGradient(0, 64, 0, 260);
  sky.addColorStop(0, PALETTE.creamSky);
  sky.addColorStop(1, PALETTE.skyHorizon);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 64, CANVAS.width, 200);

  // Soft sun fully inside the upper-left visible sky, clear of title plaque & banners.
  ctx.fillStyle = PALETTE.warmSun;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(74, 104, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Rolling sage-green meadow hills.
  ctx.fillStyle = PALETTE.sageMeadow;
  ctx.beginPath();
  ctx.moveTo(0, 178);
  ctx.quadraticCurveTo(320, 134, 680, 174);
  ctx.quadraticCurveTo(960, 206, 1280, 162);
  ctx.lineTo(1280, 720);
  ctx.lineTo(0, 720);
  ctx.closePath();
  ctx.fill();

  // Main garden lawn patch under the 12 beds.
  drawPill(ctx, 180, 174, 772, 404, 28, PALETTE.cloverHill, PALETTE.deepGrass, 3);

  // White wooden picket fence behind the beds.
  ctx.fillStyle = PALETTE.creamWhite;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2;
  for (let fx = 28; fx < 950; fx += 38) {
    roundRectPath(ctx, fx, 154, 18, 34, 4);
    ctx.fill();
    ctx.stroke();
  }

  // Gentle rain streaks when weather is rain.
  const weather = state.calendar[state.day - 1]?.weather;
  if (weather === WEATHER.RAIN) {
    ctx.save();
    ctx.strokeStyle = 'rgba(73, 166, 232, 0.35)';
    ctx.lineWidth = 2;
    for (let rx = 40; rx < 960; rx += 54) {
      const offset = ((state.seasonTime * 160 + rx * 3) % 480);
      ctx.beginPath();
      ctx.moveTo(rx, 80 + offset);
      ctx.lineTo(rx - 8, 102 + offset);
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function resizeIfNeeded() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const rect = canvas.getBoundingClientRect();
    const targetW = Math.max(CANVAS.width, Math.round((rect.width || CANVAS.width) * dpr));
    const targetH = Math.max(CANVAS.height, Math.round((rect.height || CANVAS.height) * dpr));
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
  }

  function draw(state, screen, uiState = {}) {
    resizeIfNeeded();
    const t = getViewportTransform(canvas);
    ctx.save();
    ctx.fillStyle = PALETTE.creamSky;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.translate(t.offsetX, t.offsetY);
    ctx.scale(t.scale, t.scale);

    const time = state.seasonTime;
    const isTitle = screen === SCREENS.TITLE;
    const isOverlay =
      screen === SCREENS.ALMANAC ||
      screen === SCREENS.SEASON_END ||
      screen === SCREENS.DAY_SUMMARY;

    drawGardenBackdrop(ctx, state);
    if (!isTitle) {
      drawScarecrow(ctx, state.scarecrow, LAYOUT.scarecrow.x, LAYOUT.scarecrow.y, time, {
        scale: 1.12,
      });
      drawWell(
        ctx,
        LAYOUT.well,
        state.pippa.canWater,
        state.pippa.maxWater,
        uiState.hover?.kind === 'well'
      );
    }

    for (let i = 0; i < GRID.count; i += 1) {
      const bed = state.beds[i];
      const rect = getBedRect(i);
      const isSelected = !isTitle && !state.pippa.atWell && state.pippa.bedIndex === i;
      const isHovered = uiState.hover?.kind === 'bed' && uiState.hover.index === i;
      drawBed(ctx, bed, rect, isSelected, isHovered, time);
    }

    if (!isTitle) {
      const moleBedRect = state.mole.active && state.mole.bedIndex >= 0
        ? getBedRect(state.mole.bedIndex)
        : null;
      const moleBed = state.mole.active && state.mole.bedIndex >= 0
        ? state.beds[state.mole.bedIndex]
        : null;
      const moleTargets = {
        tomato: 'TOMATOES',
        strawberry: 'BERRIES',
        beet: 'BEETS',
        corn: 'CORN',
        cauliflower: 'CAULIFLOWER',
        eggplant: 'EGGPLANTS',
        melon: 'MELONS',
        pumpkin: 'PUMPKINS',
      };
      const moleChip = moleBed?.cropId
        ? `BRAMBLE THE MOLE — AFTER THE ${moleTargets[moleBed.cropId] ?? 'CROPS'}!`
        : 'BRAMBLE THE MOLE';
      drawMole(ctx, state.mole, moleBedRect, time, { scale: 1.45, nameChip: moleChip });
      drawPippa(ctx, state.pippa, state, time);
      drawCrow(ctx, state.crow, time, {
        headlineActive: screen === SCREENS.PLAYING && state.headline?.timer > 0,
      });
      drawToolbar(ctx, state, uiState);
    }

    drawCalendarStrip(ctx, state, { ...uiState, screen });
    drawInventoryPanel(ctx, state, uiState);
    if (!isOverlay) {
      drawNarrationStrip(ctx, state);
    }

    if (screen === SCREENS.PLAYING) {
      drawHeadlineBanner(ctx, state.headline);
    } else if (screen === SCREENS.TITLE) {
      drawTitleScreen(ctx, state);
    } else if (screen === SCREENS.DAY_SUMMARY) {
      drawDaySummary(ctx, state);
    } else if (screen === SCREENS.ALMANAC) {
      drawAlmanacScreen(ctx, state);
    } else if (screen === SCREENS.SEASON_END) {
      drawSeasonReport(ctx, state);
    }

    ctx.restore();
  }

  return { draw };
}
