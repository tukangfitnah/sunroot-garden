// Sunroot Garden — render.js
// All drawing is procedural Canvas 2D: no image assets, no network.
// HUD, season calendar, inventory, market panel, title and game-over screens
// are drawn here; input.js asks uiRects() where the clickable regions are.

import { CROPS, CROP_ORDER, DAY_SECONDS, DAYS_PER_SEASON, ECONOMY, GARDEN, PLOTS_COLS, PLOTS_ROWS, PLOT_COUNT, SEASONS, TOOLS, TOOL_ORDER, VIEW, WELL, STALL } from './config.js';
import { growthStage, isMature, plotRect, season, sellPrice } from './world.js';

const FONT = (px, bold = false) => `${bold ? 'bold ' : ''}${px}px system-ui, -apple-system, "Segoe UI", sans-serif`;

// ---- small canvas helpers ----------------------------------------------------

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function pill(ctx, x, y, w, h, fill, stroke = null) {
  rr(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.5; ctx.stroke(); }
}

function bar(ctx, x, y, w, h, frac, fill, bg = 'rgba(0,0,0,0.35)') {
  rr(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = bg;
  ctx.fill();
  if (frac > 0) {
    rr(ctx, x, y, Math.max(h, w * Math.min(1, frac)), h, h / 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }
}

function text(ctx, s, x, y, font, color, align = 'left', baseline = 'alphabetic') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillText(s, x, y);
}

// ---- layout: clickable regions ----------------------------------------------

// Returns the clickable UI rects for the current phase, each {id, x, y, w, h, data}.
export function uiRects(state) {
  const rects = [];
  // Mute + pause buttons (top-right, always).
  rects.push({ id: 'mute', x: 1232, y: 8, w: 40, h: 40 });
  rects.push({ id: 'pause', x: 1184, y: 8, w: 40, h: 40 });
  if (state.phase === 'title') {
    rects.push({ id: 'start', x: 490, y: 470, w: 300, h: 64 });
    if (state.hasSave) rects.push({ id: 'continue', x: 490, y: 404, w: 300, h: 44 });
    return rects;
  }
  if (state.phase === 'gameover') {
    rects.push({ id: 'restart', x: 490, y: 520, w: 300, h: 60 });
    return rects;
  }
  if (state.phase === 'market') {
    rects.push({ id: 'market-close', x: 940, y: 112, w: 36, h: 36 });
    rects.push({ id: 'market-tab-sell', x: 310, y: 178, w: 120, h: 34 });
    rects.push({ id: 'market-tab-buy', x: 440, y: 178, w: 120, h: 34 });
    rects.push({ id: 'market-tab-up', x: 570, y: 178, w: 120, h: 34 });
    // Row buttons depend on the active tab; rows start at y=236, each 48px.
    if (state.marketTab === 'sell') {
      CROP_ORDER.forEach((id, k) => rects.push({ id: 'sell', x: 830, y: 236 + k * 48, w: 120, h: 36, data: id }));
    } else if (state.marketTab === 'buy') {
      CROP_ORDER.forEach((id, k) => rects.push({ id: 'buy-seed', x: 830, y: 236 + k * 48, w: 120, h: 36, data: id }));
      rects.push({ id: 'buy-fert', x: 830, y: 236 + 4 * 48, w: 120, h: 36 });
      rects.push({ id: 'buy-spray', x: 830, y: 236 + 5 * 48, w: 120, h: 36 });
    } else {
      rects.push({ id: 'buy-can', x: 830, y: 236, w: 120, h: 36 });
      rects.push({ id: 'buy-hoe', x: 830, y: 284, w: 120, h: 36 });
    }
    return rects;
  }
  if (state.phase === 'playing' || state.phase === 'paused') {
    // Toolbar (bottom bar).
    TOOL_ORDER.forEach((id, k) => rects.push({ id: 'tool', x: 14 + k * 66, y: 648, w: 60, h: 64, data: id }));
    // Seed slots.
    CROP_ORDER.forEach((id, k) => rects.push({ id: 'seed', x: 430 + k * 92, y: 648, w: 84, h: 64, data: id }));
    // Harvest slots (click to sell one at the stall price).
    CROP_ORDER.forEach((id, k) => rects.push({ id: 'harvest-sell', x: 812 + k * 92, y: 648, w: 84, h: 64, data: id }));
    // Well + stall + sleep.
    rects.push({ id: 'well', x: WELL.x - WELL.r, y: WELL.y - WELL.r, w: WELL.r * 2, h: WELL.r * 2 });
    rects.push({ id: 'stall', x: STALL.x, y: STALL.y, w: STALL.w, h: STALL.h });
    rects.push({ id: 'sleep', x: 1150, y: 590, w: 118, h: 34 });
    rects.push({ id: 'market-open', x: 1016, y: 590, w: 118, h: 34 });
  }
  return rects;
}

export function hitUi(state, x, y) {
  for (const r of uiRects(state)) {
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return r;
  }
  return null;
}

// ---- background ---------------------------------------------------------------

function drawSky(ctx, state) {
  const s = season(state);
  const t = state.phase === 'title' ? 0.3 : state.dayTime / DAY_SECONDS;
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.H);
  g.addColorStop(0, s.sky[0]);
  g.addColorStop(0.55, s.sky[1]);
  g.addColorStop(1, s.grass);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.W, VIEW.H);
  // Dusk tint as the day ends.
  if (t > 0.7 && state.phase !== 'title') {
    ctx.fillStyle = `rgba(255,140,60,${(t - 0.7) * 0.55})`;
    ctx.fillRect(0, 0, VIEW.W, VIEW.H);
  }
  // Sun arc.
  const sunX = 120 + t * 1040;
  const sunY = 92 - Math.sin(t * Math.PI) * 46;
  ctx.fillStyle = state.weather.dry ? '#ffdf6b' : '#ffe98a';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,233,138,0.35)';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 44, 0, Math.PI * 2);
  ctx.fill();
  // Clouds drift with sim time.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 3; i += 1) {
    const cx = ((state.time * 6 + i * 430) % 1400) - 60;
    const cy = 46 + i * 26;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 46, 14, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 30, cy + 4, 34, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGround(ctx, state) {
  const s = season(state);
  // Grass field.
  ctx.fillStyle = s.grass;
  ctx.fillRect(0, 130, VIEW.W, 506);
  // Mown stripes.
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let i = 0; i < 8; i += 2) ctx.fillRect(0, 130 + i * 63, VIEW.W, 63);
  // Dirt path around the beds.
  ctx.fillStyle = '#c9a06b';
  rr(ctx, GARDEN.x - 22, GARDEN.y - 20, (GARDEN.plotW + GARDEN.gapX) * PLOTS_COLS - GARDEN.gapX + 44, (GARDEN.plotH + GARDEN.gapY) * 4 - GARDEN.gapY + 40, 18);
  ctx.fill();
  // Fence along the bottom of the garden.
  ctx.fillStyle = '#a9805a';
  for (let x = 140; x < 1150; x += 46) {
    ctx.fillRect(x, 590, 8, 30);
    ctx.beginPath();
    ctx.moveTo(x, 590); ctx.lineTo(x + 4, 582); ctx.lineTo(x + 8, 590);
    ctx.fill();
  }
  ctx.fillRect(140, 600, 1010, 6);
  // Scattered flowers (seasonal colours).
  const flowerColors = state.seasonIdx === 2 ? ['#e07840', '#f5c542'] : state.seasonIdx === 3 ? ['#ffffff', '#cfe4f5'] : ['#ff8fb3', '#ffd94d', '#ffffff'];
  for (let i = 0; i < 14; i += 1) {
    const fx = 30 + ((i * 97) % 1180);
    const fy = 150 + ((i * 53) % 440);
    if (fx > 130 && fx < 1150 && fy > 130 && fy < 600) continue;
    ctx.fillStyle = flowerColors[i % flowerColors.length];
    ctx.beginPath();
    ctx.arc(fx, fy, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2f7d3d';
    ctx.fillRect(fx - 1, fy + 4, 2, 6);
  }
  // Butterflies.
  for (let i = 0; i < 3; i += 1) {
    const bx = 300 + ((state.time * (18 + i * 7) + i * 311) % 700);
    const by = 170 + Math.sin(state.time * 1.4 + i * 2.1) * 26 + i * 60;
    const flap = Math.sin(state.time * 14 + i) * 0.5;
    ctx.fillStyle = i === 1 ? '#ffb3d9' : '#ffe066';
    ctx.beginPath();
    ctx.ellipse(bx - 4, by, 5, 3 + flap * 2, -0.4, 0, Math.PI * 2);
    ctx.ellipse(bx + 4, by, 5, 3 + flap * 2, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Rain streaks.
  if (state.weather.rain && state.phase !== 'title') {
    ctx.strokeStyle = 'rgba(120,180,255,0.55)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 40; i += 1) {
      const rx = (i * 97 + state.time * 320) % 1300 - 10;
      const ry = (i * 61 + state.time * 520) % 720;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 6, ry + 16);
      ctx.stroke();
    }
  }
}

function drawWell(ctx, state) {
  const { x, y, r } = WELL;
  ctx.fillStyle = '#8a6d4b';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5d4030';
  ctx.beginPath();
  ctx.arc(x, y, r - 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2f6db3';
  ctx.beginPath();
  ctx.arc(x, y, r - 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7db8e8';
  ctx.beginPath();
  ctx.ellipse(x - 8, y - 8, 10, 6, -0.5, 0, Math.PI * 2);
  ctx.fill();
  // Roof posts + little roof.
  ctx.fillStyle = '#7a5233';
  ctx.fillRect(x - r - 4, y - r - 26, 8, 30);
  ctx.fillRect(x + r - 4, y - r - 26, 8, 30);
  ctx.fillStyle = '#b0483e';
  ctx.beginPath();
  ctx.moveTo(x - r - 12, y - r - 22);
  ctx.lineTo(x, y - r - 52);
  ctx.lineTo(x + r + 12, y - r - 22);
  ctx.closePath();
  ctx.fill();
  text(ctx, 'SUMUR', x, y + r + 16, FONT(12, true), '#3d2b1f', 'center');
  text(ctx, 'isi air', x, y + r + 30, FONT(11), '#5d4030', 'center');
}

function drawStall(ctx, state) {
  const { x, y, w, h } = STALL;
  ctx.fillStyle = '#7a5233';
  ctx.fillRect(x + 6, y + 30, w - 12, h - 30);
  ctx.fillStyle = '#c98f3d';
  ctx.fillRect(x, y + 26, w, 12);
  // Striped awning.
  for (let i = 0; i < 6; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#e5484d' : '#fff6e0';
    ctx.fillRect(x + i * (w / 6), y, w / 6, 26);
  }
  ctx.fillStyle = '#3d2b1f';
  ctx.beginPath();
  ctx.arc(x + 20, y + 12, 7, 0, Math.PI * 2);
  ctx.arc(x + w - 20, y + 12, 7, 0, Math.PI * 2);
  ctx.fill();
  // Produce on the counter.
  ctx.fillStyle = '#e5484d';
  ctx.beginPath(); ctx.arc(x + 24, y + 22, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f5a524';
  ctx.beginPath(); ctx.arc(x + 48, y + 22, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#58b368';
  ctx.beginPath(); ctx.arc(x + 72, y + 22, 7, 0, Math.PI * 2); ctx.fill();
  text(ctx, 'PASAR', x + w / 2, y + h + 16, FONT(12, true), '#3d2b1f', 'center');
  text(ctx, 'jual & beli', x + w / 2, y + h + 30, FONT(11), '#5d4030', 'center');
}

// ---- plots & crops -------------------------------------------------------------

function drawCrop(ctx, plot, rect, t) {
  if (!plot.crop) return;
  const def = CROPS[plot.crop];
  const stage = growthStage(plot);
  const cx = rect.cx;
  const baseY = rect.y + rect.h - 14;
  const sway = Math.sin(t * 1.8 + rect.cx * 0.05) * 2;
  ctx.save();
  ctx.translate(cx + sway, baseY);
  if (plot.crop === 'lettuce') {
    const s = [0.35, 0.6, 0.9, 1.15][stage];
    ctx.fillStyle = def.dark;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.ellipse(i * 12 * s, -10 * s, 11 * s, 15 * s, i * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = def.color;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.ellipse(i * 10 * s, -14 * s, 9 * s, 12 * s, i * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (plot.crop === 'carrot') {
    const s = [0.4, 0.65, 0.9, 1.1][stage];
    ctx.strokeStyle = '#2f7d3d';
    ctx.lineWidth = 3 * s;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(0, -6 * s);
      ctx.quadraticCurveTo(i * 10 * s, -20 * s, i * 14 * s, -30 * s);
      ctx.stroke();
    }
    if (stage >= 2) {
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.moveTo(-9 * s, -4);
      ctx.lineTo(9 * s, -4);
      ctx.lineTo(0, 12 * s);
      ctx.closePath();
      ctx.fill();
    }
    if (stage === 3) {
      ctx.fillStyle = '#fff';
      ctx.fillRect(-6 * s, 0, 12 * s, 2);
    }
  } else if (plot.crop === 'tomato') {
    const s = [0.4, 0.65, 0.9, 1.1][stage];
    ctx.strokeStyle = '#2f7d3d';
    ctx.lineWidth = 4 * s;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(6 * s, -22 * s, -2 * s, -38 * s);
    ctx.stroke();
    ctx.fillStyle = '#3f9e4d';
    ctx.beginPath();
    ctx.ellipse(-8 * s, -16 * s, 10 * s, 5 * s, -0.5, 0, Math.PI * 2);
    ctx.ellipse(8 * s, -26 * s, 10 * s, 5 * s, 0.5, 0, Math.PI * 2);
    ctx.fill();
    if (stage >= 2) {
      const fruits = stage === 3 ? 3 : 1;
      ctx.fillStyle = stage === 3 ? def.color : '#7fb069';
      for (let i = 0; i < fruits; i += 1) {
        const fx = [-14, 12, 0][i] * s;
        const fy = [-24, -30, -14][i] * s;
        ctx.beginPath();
        ctx.arc(fx, fy, 7 * s, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (plot.crop === 'pumpkin') {
    const s = [0.4, 0.65, 0.9, 1.15][stage];
    ctx.strokeStyle = '#2f7d3d';
    ctx.lineWidth = 4 * s;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(14 * s, -14 * s, 20 * s, -8 * s);
    ctx.stroke();
    if (stage >= 2) {
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.ellipse(0, -8 * s, 20 * s, 15 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = def.dark;
      ctx.lineWidth = 2;
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.ellipse(i * 7 * s, -8 * s, 6 * s, 14 * s, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = '#2f7d3d';
      ctx.fillRect(-2, -26 * s, 4, 8);
    } else {
      ctx.fillStyle = '#3f9e4d';
      ctx.beginPath();
      ctx.ellipse(0, -12 * s, 12 * s, 6 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
  // Mature sparkle.
  if (stage === 3) {
    const tw = 0.5 + 0.5 * Math.sin(t * 4 + rect.cx);
    ctx.fillStyle = `rgba(255,240,150,${0.4 + tw * 0.5})`;
    for (let i = 0; i < 3; i += 1) {
      const sx = rect.cx - 24 + i * 24;
      const sy = rect.y + 16 + ((i * 13) % 20);
      ctx.beginPath();
      ctx.arc(sx, sy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawPlots(ctx, state) {
  const t = state.time;
  for (let i = 0; i < PLOT_COUNT; i += 1) {
    const p = state.plots[i];
    const r = plotRect(i);
    // Soil bed: darker when wet, pale when dry.
    const wet = p.moisture / 100;
    const soil = `rgb(${Math.round(107 + wet * -20)},${Math.round(74 + wet * -8)},${Math.round(47 + wet * -4)})`;
    rr(ctx, r.x, r.y, r.w, r.h, 10);
    ctx.fillStyle = soil;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Furrows.
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 3;
    for (let f = 1; f <= 2; f += 1) {
      ctx.beginPath();
      ctx.moveTo(r.x + 10, r.y + (r.h / 3) * f);
      ctx.lineTo(r.x + r.w - 10, r.y + (r.h / 3) * f);
      ctx.stroke();
    }
    // Dry soil cracks.
    if (p.moisture < 25 && !p.crop) {
      ctx.strokeStyle = 'rgba(60,40,20,0.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(r.cx - 14, r.cy - 8); ctx.lineTo(r.cx, r.cy + 2); ctx.lineTo(r.cx + 12, r.cy - 6);
      ctx.moveTo(r.cx - 6, r.cy + 10); ctx.lineTo(r.cx + 8, r.cy + 14);
      ctx.stroke();
    }
    drawCrop(ctx, p, r, t);
    // Weeds: spiky tufts.
    if (p.weed) {
      ctx.strokeStyle = '#3d6b1e';
      ctx.lineWidth = 3;
      for (let k = 0; k < 3; k += 1) {
        const wx = r.x + 22 + k * 44;
        const wy = r.y + r.h - 20;
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.lineTo(wx - 8, wy - 22);
        ctx.moveTo(wx, wy);
        ctx.lineTo(wx, wy - 26);
        ctx.moveTo(wx, wy);
        ctx.lineTo(wx + 8, wy - 22);
        ctx.stroke();
      }
      pill(ctx, r.cx - 26, r.y + 4, 52, 18, 'rgba(40,30,10,0.85)');
      text(ctx, 'GULMA!', r.cx, r.y + 17, FONT(11, true), '#ffd94d', 'center');
    }
    // Pests: aphid dots + warning bubble.
    if (p.pest) {
      ctx.fillStyle = '#2b2b2b';
      for (let k = 0; k < 5; k += 1) {
        ctx.beginPath();
        ctx.arc(r.x + 26 + k * 20 + Math.sin(t * 6 + k) * 2, r.y + 26 + (k % 2) * 12, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#e5484d';
      ctx.beginPath();
      ctx.arc(r.x + r.w - 14, r.y + 14, 11, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, '!', r.x + r.w - 14, r.y + 18, FONT(13, true), '#fff', 'center');
    }
    // Fertilized marker.
    if (p.fertilized) {
      ctx.fillStyle = '#d9a441';
      ctx.beginPath();
      ctx.arc(r.x + 12, r.y + r.h - 12, 5, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, '+', r.x + 12, r.y + r.h - 8, FONT(10, true), '#3d2b1f', 'center');
    }
    // Label: crop name + growth bar; moisture bar along the bed's bottom edge.
    if (p.crop) {
      const def = CROPS[p.crop];
      pill(ctx, r.cx - 46, r.y + r.h - 28, 92, 24, 'rgba(20,26,14,0.78)');
      const label = isMature(p) ? `${def.name} • PANEN!` : def.name;
      text(ctx, label, r.cx, r.y + r.h - 17, FONT(10, true), isMature(p) ? '#ffd94d' : '#fff', 'center');
      // Growth progress bar inside the label pill.
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(r.cx - 38, r.y + r.h - 11, 76, 3);
      ctx.fillStyle = isMature(p) ? '#ffd94d' : '#7dff8a';
      ctx.fillRect(r.cx - 38, r.y + r.h - 11, 76 * Math.min(1, p.growth / def.growDays), 3);
      ctx.fillStyle = p.moisture < 25 ? '#ff8a5c' : '#6ec6ff';
      ctx.fillRect(r.x, r.y + r.h - 4, r.w * (p.moisture / 100), 4);
    } else if (p.moisture < 25) {
      text(ctx, 'KERING', r.cx, r.cy, FONT(11, true), '#ffb08a', 'center');
    }
  }
}

// ---- gardener ------------------------------------------------------------------

function drawPlayer(ctx, state) {
  const pl = state.player;
  const bob = pl.moving ? Math.sin(state.time * 14) * 2 : Math.sin(state.time * 2) * 1;
  const x = pl.x;
  const y = pl.y + bob;
  const watering = pl.actT > 0;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(x, pl.y + 22, 18, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Boots.
  ctx.fillStyle = '#5d4030';
  ctx.fillRect(x - 12, y + 10, 9, 8);
  ctx.fillRect(x + 3, y + 10, 9, 8);
  // Body: green apron over shirt.
  ctx.fillStyle = '#4a90d9';
  rr(ctx, x - 13, y - 8, 26, 22, 8);
  ctx.fill();
  ctx.fillStyle = '#58b368';
  rr(ctx, x - 11, y - 2, 22, 16, 6);
  ctx.fill();
  // Head + straw hat.
  ctx.fillStyle = '#ffcf9e';
  ctx.beginPath();
  ctx.arc(x, y - 16, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8c15a';
  ctx.beginPath();
  ctx.ellipse(x, y - 22, 19, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y - 24, 10, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#b0483e';
  ctx.fillRect(x - 10, y - 26, 20, 3);
  // Face.
  ctx.fillStyle = '#2b2b2b';
  ctx.beginPath();
  ctx.arc(x - 4, y - 16, 1.5, 0, Math.PI * 2);
  ctx.arc(x + 4, y - 16, 1.5, 0, Math.PI * 2);
  ctx.fill();
  // Watering can in hand (always carried; tilts when watering). Drawn large
  // enough to read at contact-sheet scale.
  const canX = pl.facing === 'left' ? x - 22 : x + 16;
  const tilt = watering ? -0.5 : (state.selectedTool === 'water' ? -0.15 : 0.1);
  ctx.save();
  ctx.translate(canX, y + 2);
  ctx.rotate(tilt);
  ctx.fillStyle = state.upgrades.can ? '#d9a441' : '#7fb3d5';
  rr(ctx, -13, -11, 26, 20, 5);
  ctx.fill();
  ctx.fillStyle = '#5d8aa8';
  ctx.fillRect(12, -6, 17, 5);
  ctx.beginPath();
  ctx.arc(-13, -11, 6, Math.PI, 0);
  ctx.fill();
  ctx.restore();
  if (watering) {
    ctx.fillStyle = '#6ec6ff';
    for (let i = 0; i < 5; i += 1) {
      ctx.beginPath();
      ctx.arc(canX + 28 + i * 4, y + 12 + i * 5, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // (No floating tool tag: the selected tool is already highlighted in the toolbar.)
}

// ---- HUD ------------------------------------------------------------------------

function drawHud(ctx, state) {
  // Top bar.
  ctx.fillStyle = 'rgba(24,32,18,0.88)';
  ctx.fillRect(0, 0, VIEW.W, 64);
  ctx.fillStyle = '#ffd94d';
  ctx.fillRect(0, 64, VIEW.W, 3);
  text(ctx, 'SUNROOT GARDEN', 16, 26, FONT(20, true), '#ffd94d');
  text(ctx, `Skor ${state.score}`, 16, 48, FONT(14, true), '#fff');
  // Coins.
  pill(ctx, 250, 12, 120, 40, 'rgba(255,255,255,0.12)', 'rgba(255,217,77,0.6)');
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath(); ctx.arc(270, 32, 10, 0, Math.PI * 2); ctx.fill();
  text(ctx, 'C', 270, 37, FONT(13, true), '#7a5233', 'center');
  text(ctx, `${state.coins}`, 288, 37, FONT(17, true), '#fff');
  text(ctx, 'koin', 288, 50, FONT(10), '#cfe3b8');
  // Season calendar strip (28 day cells).
  const calX = 396;
  const calY = 10;
  text(ctx, 'KALENDER MUSIM', calX + 4, calY + 2, FONT(10, true), '#cfe3b8');
  SEASONS.forEach((s, si) => {
    const sx = calX + si * (DAYS_PER_SEASON * 15 + 8);
    text(ctx, s.name.replace('Musim ', ''), sx, calY + 26, FONT(10, true), si === state.seasonIdx ? '#ffd94d' : '#9db88a', 'center');
    for (let d = 0; d < DAYS_PER_SEASON; d += 1) {
      const cx = sx - 45 + d * 15;
      const isNow = si === state.seasonIdx && d === state.day - 1;
      const isPast = si < state.seasonIdx || (si === state.seasonIdx && d < state.day - 1);
      ctx.fillStyle = isNow ? '#ffd94d' : isPast ? '#58b368' : 'rgba(255,255,255,0.18)';
      rr(ctx, cx, calY + 30, 12, 12, 3);
      ctx.fill();
      if (isNow) {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        rr(ctx, cx - 1, calY + 29, 14, 14, 3);
        ctx.stroke();
      }
    }
  });
  const s = season(state);
  text(ctx, `${s.name} • Hari ${state.day}/${DAYS_PER_SEASON}`, calX + 4, calY + 56, FONT(11, true), '#fff');
  // Day progress.
  bar(ctx, 900, 40, 120, 8, state.dayTime / DAY_SECONDS, '#ffd94d');
  text(ctx, 'siang', 900, 32, FONT(10), '#cfe3b8');
  // Weather chip.
  pill(ctx, 1030, 12, 128, 24, 'rgba(255,255,255,0.12)');
  text(ctx, state.weather.rain ? 'Hujan — gratis siram' : state.weather.dry ? 'Hari kering!' : 'Cerah', 1094, 29, FONT(11, true), '#fff', 'center');
  // Water tank.
  text(ctx, 'AIR', 1036, 52, FONT(10, true), '#cfe3b8');
  bar(ctx, 1064, 44, 94, 12, state.water / (state.upgrades.can ? 160 : 100), '#6ec6ff');
  text(ctx, `${state.water}`, 1162, 55, FONT(11, true), '#fff');
  // Mute / pause buttons (drawn shapes, not font glyphs).
  pill(ctx, 1232, 8, 40, 40, 'rgba(255,255,255,0.12)', 'rgba(255,255,255,0.3)');
  if (state.muted) {
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(1244, 20); ctx.lineTo(1260, 36);
    ctx.moveTo(1260, 20); ctx.lineTo(1244, 36);
    ctx.stroke();
  } else {
    text(ctx, '♪', 1252, 35, FONT(16, true), '#fff', 'center');
  }
  pill(ctx, 1184, 8, 40, 40, 'rgba(255,255,255,0.12)', 'rgba(255,255,255,0.3)');
  if (state.phase === 'paused') {
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(1198, 18); ctx.lineTo(1198, 38); ctx.lineTo(1214, 28);
    ctx.closePath(); ctx.fill();
  } else {
    ctx.fillStyle = '#fff';
    ctx.fillRect(1196, 18, 5, 20);
    ctx.fillRect(1205, 18, 5, 20);
  }
}

function drawOrderBanner(ctx, state) {
  const y = 74;
  ctx.fillStyle = 'rgba(24,32,18,0.82)';
  rr(ctx, 300, y, 680, 66, 12);
  ctx.fill();
  ctx.fillStyle = '#ffd94d';
  ctx.fillRect(300, y, 6, 66);
  const s = season(state);
  text(ctx, `TARGET ${s.name.toUpperCase()}: ${state.earnedThisSeason}/${s.target} koin`, 322, y + 24, FONT(13, true), '#ffd94d');
  text(ctx, 'PESANAN PASAR', 322, y + 48, FONT(11, true), '#cfe3b8');
  // Orders stacked on two lines in the middle.
  if (state.orders.length === 0) {
    text(ctx, 'Tidak ada pesanan aktif.', 580, y + 36, FONT(12), '#fff');
  } else {
    state.orders.forEach((o, k) => {
      const oy = y + 24 + k * 24;
      const parts = Object.entries(o.items).map(([id, q]) => {
        const have = Math.min(state.harvest[id], q);
        return `${CROPS[id].name} ${have}/${q}`;
      }).join(' • ');
      text(ctx, `#${o.id} ${parts}`, 580, oy, FONT(12, true), '#fff');
      text(ctx, `${o.reward} koin • ${o.daysLeft} hari`, 862, oy, FONT(11), '#cfe3b8', 'right');
    });
  }
  // Energy gauge (far right of banner).
  text(ctx, 'ENERGI', 876, y + 24, FONT(10, true), '#cfe3b8');
  bar(ctx, 876, y + 30, 72, 10, state.energy / ECONOMY.energyMax, state.energy < 25 ? '#ff8a5c' : '#7dff8a');
  text(ctx, `${Math.round(state.energy)}`, 972, y + 40, FONT(11, true), '#fff', 'right');
}

function drawLog(ctx, state) {
  ctx.fillStyle = 'rgba(20,26,14,0.78)';
  rr(ctx, 12, 70, 276, 74, 10);
  ctx.fill();
  text(ctx, 'CATATAN KEBUN', 24, 86, FONT(10, true), '#ffd94d');
  state.log.slice(0, 3).forEach((line, i) => {
    ctx.globalAlpha = 1 - i * 0.25;
    text(ctx, line.length > 40 ? line.slice(0, 40) + '…' : line, 24, 104 + i * 14, FONT(11), '#fff');
  });
  ctx.globalAlpha = 1;
}

const TOOL_ICON = { plant: '🌱', water: '💧', hoe: '⛏', spray: '💨', harvest: '🧺', fertilize: '✦' };

function drawBottomBar(ctx, state) {
  ctx.fillStyle = 'rgba(24,32,18,0.92)';
  ctx.fillRect(0, 628, VIEW.W, 92);
  ctx.fillStyle = '#ffd94d';
  ctx.fillRect(0, 628, VIEW.W, 3);
  // Tools.
  text(ctx, 'ALAT  (1–6)', 14, 641, FONT(10, true), '#cfe3b8');
  TOOL_ORDER.forEach((id, k) => {
    const x = 14 + k * 66;
    const sel = state.selectedTool === id;
    pill(ctx, x, 648, 60, 64, sel ? '#ffd94d' : 'rgba(255,255,255,0.12)', sel ? '#fff' : 'rgba(255,255,255,0.25)');
    text(ctx, TOOL_ICON[id], x + 30, 676, FONT(20), '#fff', 'center');
    text(ctx, TOOLS[id].name, x + 30, 702, FONT(10, true), sel ? '#3d2b1f' : '#fff', 'center');
    text(ctx, TOOLS[id].key, x + 52, 661, FONT(10, true), sel ? '#3d2b1f' : '#cfe3b8', 'center');
    if (id === 'spray') text(ctx, `×${state.spray}`, x + 8, 661, FONT(10, true), '#c9f27a');
    if (id === 'fertilize') text(ctx, `×${state.fertilizer}`, x + 8, 661, FONT(10, true), '#d9a441');
  });
  // Seeds.
  text(ctx, 'BENIH  (klik untuk pilih • Q ganti)', 430, 641, FONT(10, true), '#cfe3b8');
  CROP_ORDER.forEach((id, k) => {
    const x = 430 + k * 92;
    const sel = state.selectedSeed === id && state.selectedTool === 'plant';
    pill(ctx, x, 648, 84, 64, sel ? '#7dff8a' : 'rgba(255,255,255,0.12)', sel ? '#fff' : 'rgba(255,255,255,0.25)');
    text(ctx, CROPS[id].emoji, x + 18, 680, FONT(20), '#fff', 'center');
    text(ctx, CROPS[id].name, x + 52, 670, FONT(11, true), '#fff', 'center');
    text(ctx, `×${state.seeds[id]}  •  ${CROPS[id].seedCost} koin`, x + 52, 688, FONT(10), '#cfe3b8', 'center');
  });
  // Harvest (click to sell one).
  text(ctx, 'PANEN  (klik untuk jual 1)', 812, 641, FONT(10, true), '#cfe3b8');
  CROP_ORDER.forEach((id, k) => {
    const x = 812 + k * 92;
    pill(ctx, x, 648, 84, 64, 'rgba(255,255,255,0.12)', 'rgba(255,255,255,0.25)');
    text(ctx, CROPS[id].emoji, x + 18, 680, FONT(20), '#fff', 'center');
    text(ctx, CROPS[id].name, x + 52, 670, FONT(11, true), '#fff', 'center');
    text(ctx, `×${state.harvest[id]}  •  ${sellPrice(state, id)} koin`, x + 52, 688, FONT(10), '#cfe3b8', 'center');
  });
}

function drawSideButtons(ctx, state) {
  pill(ctx, 1016, 590, 118, 34, '#ffd94d');
  text(ctx, 'PASAR (M)', 1075, 612, FONT(12, true), '#3d2b1f', 'center');
  pill(ctx, 1150, 590, 118, 34, 'rgba(255,255,255,0.16)', 'rgba(255,255,255,0.4)');
  text(ctx, 'TIDUR (N)', 1209, 612, FONT(12, true), '#fff', 'center');
}

// ---- market panel ---------------------------------------------------------------

function drawMarket(ctx, state) {
  ctx.fillStyle = 'rgba(10,14,8,0.6)';
  ctx.fillRect(0, 0, VIEW.W, VIEW.H);
  ctx.fillStyle = '#fff6e0';
  rr(ctx, 290, 104, 700, 540, 16);
  ctx.fill();
  ctx.strokeStyle = '#c98f3d';
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, 'PASAR SUNROOT', 320, 140, FONT(22, true), '#3d2b1f');
  text(ctx, `Koin: ${state.coins}   •   Semprot ×${state.spray}   •   Pupuk ×${state.fertilizer}`, 320, 164, FONT(13), '#5d4030');
  pill(ctx, 940, 112, 36, 36, '#e5484d');
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(950, 122); ctx.lineTo(966, 138);
  ctx.moveTo(966, 122); ctx.lineTo(950, 138);
  ctx.stroke();
  // Tabs.
  const tabs = [['sell', 'JUAL PANEN'], ['buy', 'BELI'], ['up', 'UPGRADE']];
  tabs.forEach(([id, label], k) => {
    const x = 310 + k * 130;
    const sel = state.marketTab === id;
    pill(ctx, x, 178, 120, 34, sel ? '#ffd94d' : '#e8dcc0', sel ? '#ffd94d' : '#c9b98a');
    text(ctx, label, x + 60, 201, FONT(13, true), '#3d2b1f', 'center');
  });
  const rows = [];
  if (state.marketTab === 'sell') {
    CROP_ORDER.forEach((id) => rows.push({ label: `${CROPS[id].emoji} ${CROPS[id].name}`, detail: `Punya ×${state.harvest[id]}  •  harga ${sellPrice(state, id)} koin`, right: 'JUAL SEMUA', id }));
  } else if (state.marketTab === 'buy') {
    CROP_ORDER.forEach((id) => rows.push({ label: `${CROPS[id].emoji} Benih ${CROPS[id].name}`, detail: `Punya ×${state.seeds[id]}  •  ${CROPS[id].seedCost} koin`, right: 'BELI 1', id }));
    rows.push({ label: '✦ Pupuk', detail: `Punya ×${state.fertilizer}  •  ${ECONOMY.fertilizerCost} koin — tanaman tumbuh 2× sehari`, right: 'BELI 1', id: '__fert' });
    rows.push({ label: '💨 Isi Semprotan', detail: `Punya ×${state.spray}  •  ${ECONOMY.sprayRefillCost} koin untuk ${ECONOMY.sprayRefillQty} — usir kutu daun`, right: 'BELI', id: '__spray' });
  } else {
    rows.push({ label: '💧 Kendi Kuningan', detail: state.upgrades.can ? 'SUDAH DIBELI — tangki 160, siram 8 air/bed' : `Tangki 160, siram 8 air/bed  •  ${ECONOMY.canUpgradeCost} koin`, right: state.upgrades.can ? 'DIMILIKI' : 'BELI', id: '__can' });
    rows.push({ label: '⛏ Cangkul Emas', detail: state.upgrades.hoe ? 'SUDAH DIBELI — bersihkan gulma 3×3 sekaligus' : `Bersihkan gulma 3×3 sekaligus  •  ${ECONOMY.hoeUpgradeCost} koin`, right: state.upgrades.hoe ? 'DIMILIKI' : 'BELI', id: '__hoe' });
  }
  rows.forEach((row, k) => {
    const y = 236 + k * 48;
    ctx.fillStyle = k % 2 === 0 ? '#f3e8c8' : '#fff6e0';
    rr(ctx, 310, y, 660, 40, 8);
    ctx.fill();
    text(ctx, row.label, 326, y + 26, FONT(14, true), '#3d2b1f');
    text(ctx, row.detail, 560, y + 26, FONT(12), '#5d4030');
    pill(ctx, 830, y + 2, 120, 36, '#58b368');
    text(ctx, row.right, 890, y + 26, FONT(12, true), '#fff', 'center');
  });
  if (state.shopMsgT > 0 && state.shopMsg) {
    text(ctx, state.shopMsg, 640, 612, FONT(14, true), '#2f7d3d', 'center');
  }
  text(ctx, 'Pesanan pasar terpenuhi otomatis dari Panen saat panenmu cukup.', 640, 632, FONT(12), '#5d4030', 'center');
}

// ---- title / pause / game over -------------------------------------------------

function drawTitle(ctx, state) {
  // Rich garden backdrop is already drawn underneath; dim it hard so the
  // title text sits on a backdrop, not on top of bed labels.
  ctx.fillStyle = 'rgba(20,30,12,0.62)';
  ctx.fillRect(0, 0, VIEW.W, VIEW.H);
  text(ctx, 'SUNROOT', 640, 192, FONT(84, true), '#ffd94d', 'center');
  text(ctx, 'GARDEN', 640, 272, FONT(84, true), '#fff', 'center');
  text(ctx, 'Tanam • Siram • Panen • Penuhi Pesanan Pasar', 640, 324, FONT(20), '#fff', 'center');
  text(ctx, 'Empat musim, satu kebun: kelola air, usir hama, dan capai target tiap musim.', 640, 356, FONT(15), '#e8f3d8', 'center');
  pill(ctx, 490, 470, 300, 64, '#ffd94d');
  text(ctx, 'MULAI BERKEBUN', 640, 510, FONT(22, true), '#3d2b1f', 'center');
  text(ctx, 'atau tekan Enter', 640, 556, FONT(13), '#fff', 'center');
  if (state.hasSave) {
    pill(ctx, 490, 404, 300, 44, 'rgba(255,255,255,0.16)', 'rgba(255,255,255,0.5)');
    text(ctx, 'LANJUTKAN SIMPANAN (C)', 640, 432, FONT(15, true), '#fff', 'center');
  }
  const best = state.bestScore ?? 0;
  if (best > 0) text(ctx, `Skor terbaik: ${best}`, 640, 596, FONT(15, true), '#ffd94d', 'center');
  text(ctx, 'Gerak: WASD / panah  •  Alat: 1–6  •  Aksi: klik bed / Spasi  •  Benih: Q  •  Pasar: M  •  Tidur: N', 640, 664, FONT(13), '#e8f3d8', 'center');
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(10,14,8,0.55)';
  ctx.fillRect(0, 0, VIEW.W, VIEW.H);
  text(ctx, 'JEDA', 640, 330, FONT(64, true), '#fff', 'center');
  text(ctx, 'Tekan P atau klik ❚❚ untuk lanjut', 640, 380, FONT(16), '#e8f3d8', 'center');
}

function drawGameOver(ctx, state) {
  ctx.fillStyle = 'rgba(20,30,12,0.72)';
  ctx.fillRect(0, 0, VIEW.W, VIEW.H);
  const g = state.gameOver;
  text(ctx, g.won ? 'PANEN RAYA!' : 'MUSIM BERAKHIR', 640, 210, FONT(56, true), '#ffd94d', 'center');
  text(ctx, g.won ? 'Kau memenuhi target di 3 musim atau lebih. Kebun Sunroot makmur!' : 'Empat musim berlalu. Kebunmu tetap hidup — coba lagi musim depan!', 640, 258, FONT(16), '#fff', 'center');
  text(ctx, `SKOR AKHIR  ${g.score}`, 640, 330, FONT(30, true), '#fff', 'center');
  text(ctx, `Panen: ${g.harvested}  •  Pesanan selesai: ${g.orders}  •  Target musim: ${g.targets}/4`, 640, 380, FONT(16), '#e8f3d8', 'center');
  pill(ctx, 490, 520, 300, 60, '#ffd94d');
  text(ctx, 'MAIN LAGI', 640, 557, FONT(20, true), '#3d2b1f', 'center');
  text(ctx, 'atau tekan Enter', 640, 606, FONT(13), '#fff', 'center');
}

// ---- particles / popups -----------------------------------------------------------

function drawFx(ctx, state) {
  for (const f of state.fx) {
    ctx.globalAlpha = Math.max(0, f.life / f.max);
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const p of state.popups) {
    ctx.globalAlpha = Math.min(1, p.life);
    // Dark pill behind the text so a popup never collides visually with bed
    // labels or crops underneath it (notably the shot-4 order fanfare).
    ctx.font = FONT(14, true);
    const w = ctx.measureText(p.text).width;
    pill(ctx, p.x - w / 2 - 10, p.y - 17, w + 20, 23, 'rgba(20,26,14,0.85)', p.color);
    text(ctx, p.text, p.x, p.y, FONT(14, true), p.color, 'center');
  }
  ctx.globalAlpha = 1;
}

// ---- main entry --------------------------------------------------------------------

export function render(ctx, state) {
  ctx.clearRect(0, 0, VIEW.W, VIEW.H);
  drawSky(ctx, state);
  drawGround(ctx, state);
  drawWell(ctx, state);
  drawStall(ctx, state);
  drawPlots(ctx, state);
  drawFx(ctx, state);
  drawPlayer(ctx, state);
  if (state.phase === 'title') {
    drawTitle(ctx, state);
    return;
  }
  drawHud(ctx, state);
  drawOrderBanner(ctx, state);
  drawLog(ctx, state);
  drawBottomBar(ctx, state);
  drawSideButtons(ctx, state);
  if (state.phase === 'market') drawMarket(ctx, state);
  if (state.phase === 'paused') drawPaused(ctx);
  if (state.phase === 'gameover') drawGameOver(ctx, state);
}
