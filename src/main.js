import { STAGES, WORLDS, resolveAssetUrl } from './data/stages.js';
import { GameEngine } from './game/GameEngine.js';

if (typeof window !== 'undefined') {
  window.__GEOMETRY_SEAL_BOOTED__ = true;
}

const LEGACY_STORAGE_KEY = 'f1_geometry_seal_cleared_v1';
const STARS_STORAGE_KEY = 'f1_geometry_seal_stars_v2';

const WORLD_CRESTS = {
  'sky-temple': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4.5" fill="currentColor"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1"/></svg>`,
  'crystal-grove': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polygon points="12,2 19,9 12,22 5,9" fill="currentColor" fill-opacity="0.35"/><polyline points="5,9 12,12 19,9"/><line x1="12" y1="2" x2="12" y2="22"/></svg>`,
  'starlight-spire': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M15.5 4.5a7.5 7.5 0 1 0 4 13.8A6.2 6.2 0 0 1 15.5 4.5z" fill="currentColor" fill-opacity="0.45"/><polygon points="17.5,3 18.4,5.4 21,6.2 18.4,7 17.5,9.4 16.6,7 14,6.2 16.6,5.4" fill="currentColor" stroke="none"/></svg>`,
  'frost-citadel': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><line x1="12" y1="2" x2="12" y2="22"/><line x1="3.3" y1="7" x2="20.7" y2="17"/><line x1="20.7" y1="7" x2="3.3" y2="17"/><polyline points="9.5,4.5 12,7 14.5,4.5"/><polyline points="9.5,19.5 12,17 14.5,19.5"/></svg>`,
  'dragonfire-keep': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12.5 2.5C14.5 6 18.5 8.2 18.5 13.2a6.5 6.5 0 1 1-13 0c0-2.6 1.4-4.7 3.1-6.2-.1 2 .8 3.2 2 3.7-.3-2.5.4-5.4 1.9-8.2z" fill="currentColor" fill-opacity="0.4"/></svg>`,
  'coral-sanctum': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><polygon points="12,2.2 19.8,6.8 19.8,16.2 12,21 4.2,16.2 4.2,6.8" fill="currentColor" fill-opacity="0.28"/><circle cx="12" cy="11.6" r="3.4" fill="currentColor"/></svg>`,
};

const els = {
  canvasWrap: document.getElementById('canvas-wrap'),
  hud: document.getElementById('hud'),
  topBar: document.getElementById('top-bar'),
  statusPanel: document.getElementById('status-panel'),
  wrongFlashOverlay: document.getElementById('wrong-flash-overlay'),
  wrongLetterCallout: document.getElementById('wrong-letter-callout'),
  barRealmCrest: document.getElementById('bar-realm-crest'),
  sealRealmCrest: document.getElementById('seal-realm-crest'),
  worldPill: document.getElementById('world-pill'),
  stageNum: document.getElementById('stage-num'),
  wordSlots: document.getElementById('word-slots'),
  bossPhaseBanner: document.getElementById('boss-phase-banner'),
  bossHud: document.getElementById('boss-hud'),
  bossNameLabel: document.getElementById('boss-name-label'),
  bossHpPct: document.getElementById('boss-hp-pct'),
  bossHpTrail: document.getElementById('boss-hp-trail'),
  bossHpFill: document.getElementById('boss-hp-fill'),
  sealPromptPanel: document.getElementById('seal-prompt-panel'),
  sealPatternHint: document.getElementById('seal-pattern-hint'),
  sealTypeForm: document.getElementById('seal-type-form'),
  sealTypeInput: document.getElementById('seal-type-input'),
  sealTypeError: document.getElementById('seal-type-error'),
  bottomControls: document.getElementById('bottom-controls'),
  controlsHint: document.getElementById('controls-hint'),
  sealStatus: document.getElementById('seal-status-text'),
  sealProgress: document.getElementById('seal-progress-text'),
  sealFigureImg: document.getElementById('seal-figure-img'),
  sealMeterFill: document.getElementById('seal-meter-fill'),
  hpFill: document.getElementById('hp-fill'),
  hpText: document.getElementById('hp-text'),
  enemyLevelBadge: document.getElementById('enemy-level-badge'),
  toast: document.getElementById('feedback-toast'),

  btnBgm: document.getElementById('btn-bgm'),
  btnPause: document.getElementById('btn-pause'),
  btnMenu: document.getElementById('btn-menu'),
  btnJump: document.getElementById('btn-jump'),
  btnShoot: document.getElementById('btn-shoot'),
  btnHint: document.getElementById('btn-hint'),
  btnHintTitle: document.getElementById('btn-hint-title'),

  menuOverlay: document.getElementById('menu-overlay'),
  worldTabs: document.getElementById('world-tabs'),
  stageGrid: document.getElementById('stage-grid'),

  pauseOverlay: document.getElementById('pause-overlay'),
  btnResume: document.getElementById('btn-resume'),
  btnRestartPause: document.getElementById('btn-restart-pause'),
  btnTitlePause: document.getElementById('btn-title-pause'),

  clearOverlay: document.getElementById('clear-overlay'),
  clearConfetti: document.getElementById('clear-confetti'),
  clearStars: document.getElementById('clear-stars'),
  clearTermTitle: document.getElementById('clear-term-title'),
  clearFigureImg: document.getElementById('clear-figure-img'),
  clearNote: document.getElementById('clear-note'),
  clearStats: document.getElementById('clear-stats'),
  btnNextStage: document.getElementById('btn-next-stage'),
  btnReplayClear: document.getElementById('btn-replay-clear'),
  btnStagesClear: document.getElementById('btn-stages-clear'),

  gameoverOverlay: document.getElementById('gameover-overlay'),
  gameoverReason: document.getElementById('gameover-reason'),
  gameoverTitle: document.getElementById('gameover-title'),
  gameoverSub: document.getElementById('gameover-sub'),
  btnRetry: document.getElementById('btn-retry'),
  btnStagesFail: document.getElementById('btn-stages-fail'),
};

function loadStageStars() {
  try {
    const stars = JSON.parse(localStorage.getItem(STARS_STORAGE_KEY) || '{}');
    const legacy = JSON.parse(localStorage.getItem(LEGACY_STORAGE_KEY) || '[]');
    for (const id of legacy) {
      if (!stars[id]) stars[id] = 1;
    }
    return stars;
  } catch {
    return {};
  }
}

const loadedTexturePacks = new Set();
const pendingTexturePacks = new Map();
let stageStartSeq = 0;

function loadStandaloneTexturePack(packName) {
  if (typeof window === 'undefined' || window.location.protocol !== 'file:') {
    return Promise.resolve();
  }
  if (loadedTexturePacks.has(packName)) return Promise.resolve();
  if (pendingTexturePacks.has(packName)) return pendingTexturePacks.get(packName);

  const p = new Promise((resolve) => {
    const s = document.createElement('script');
    s.src = `./standalone/tex-${packName}.js`;
    s.onload = () => {
      loadedTexturePacks.add(packName);
      pendingTexturePacks.delete(packName);
      resolve();
    };
    s.onerror = () => {
      pendingTexturePacks.delete(packName);
      resolve();
    };
    document.head.appendChild(s);
  });
  pendingTexturePacks.set(packName, p);
  return p;
}

function ensureStageTexturesReady(stage) {
  return Promise.all([
    loadStandaloneTexturePack('figures'),
    loadStandaloneTexturePack(stage.worldId),
  ]);
}

let stageStars = loadStageStars();
let selectedWorldId = WORLDS[0].id;
let currentStageIndex = 0;
let toastTimer = null;
let wrongFlashTimer = null;
let wrongCalloutTimer = null;
let prevStageId = null;
let prevMask = [];
let prevPhase = null;
let lastGameOverReason = null;

const RUNNER_CONTROLS_HTML = `
  <span><kbd>A</kbd><kbd>D</kbd> / <kbd>←</kbd><kbd>→</kbd> Move</span>
  <span><kbd>S</kbd> / <kbd>↓</kbd> Slow Down</span>
  <span><kbd>W</kbd> / <kbd>↑</kbd> Jump</span>
  <span><kbd>J</kbd> / <kbd>Click</kbd> Shoot</span>
  <span><kbd>H</kbd> Hint (Max 3 · +3 Enemy Lv)</span>
  <span><kbd>Space</kbd> Pause</span>
  <span><kbd>Esc</kbd> Title</span>
`;

const BOSS_CONTROLS_HTML = `
  <span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> / <kbd>↑</kbd><kbd>←</kbd><kbd>↓</kbd><kbd>→</kbd> Move (No Jump)</span>
  <span><kbd>J</kbd> / <kbd>F</kbd> / <kbd>Click</kbd> Shoot Up</span>
  <span><kbd>Space</kbd> Pause</span>
  <span><kbd>Esc</kbd> Title</span>
`;

function renderSealPatternHint(target) {
  els.sealPatternHint.innerHTML = '';
  for (const word of target.split(' ')) {
    const grp = document.createElement('span');
    grp.className = 'pattern-word';
    for (const ch of word) {
      const cell = document.createElement('span');
      if (ch === '-') {
        cell.className = 'pattern-cell hyphen';
        cell.textContent = '-';
      } else {
        cell.className = 'pattern-cell';
        cell.textContent = '';
      }
      grp.appendChild(cell);
    }
    els.sealPatternHint.appendChild(grp);
  }
}

function saveStageStars() {
  try {
    localStorage.setItem(STARS_STORAGE_KEY, JSON.stringify(stageStars));
  } catch {}
}

function showToast(msg, kind = 'good') {
  els.toast.textContent = msg;
  els.toast.className = kind;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toast.classList.add('hidden');
  }, 2200);
}

function clearWrongLetterFlash() {
  if (wrongFlashTimer) {
    clearTimeout(wrongFlashTimer);
    wrongFlashTimer = null;
  }
  if (wrongCalloutTimer) {
    clearTimeout(wrongCalloutTimer);
    wrongCalloutTimer = null;
  }
  if (els.wrongFlashOverlay) els.wrongFlashOverlay.classList.remove('active');
  if (els.wrongLetterCallout) {
    els.wrongLetterCallout.classList.remove('pop');
    els.wrongLetterCallout.classList.add('hidden');
  }
  if (els.topBar) els.topBar.classList.remove('wrong-jolt');
  if (els.statusPanel) els.statusPanel.classList.remove('wrong-jolt');
}

function triggerWrongLetterFlash({ char, hpLoss = 10, enemyLevel = 1 }) {
  clearWrongLetterFlash();
  if (els.wrongFlashOverlay) {
    void els.wrongFlashOverlay.offsetWidth;
    els.wrongFlashOverlay.classList.add('active');
  }
  if (els.wrongLetterCallout) {
    els.wrongLetterCallout.textContent = `✕ WRONG LETTER "${char}" · -${hpLoss} HP · ENEMIES LV. ${enemyLevel}`;
    els.wrongLetterCallout.classList.remove('hidden');
    void els.wrongLetterCallout.offsetWidth;
    els.wrongLetterCallout.classList.add('pop');
  }
  if (els.topBar) {
    void els.topBar.offsetWidth;
    els.topBar.classList.add('wrong-jolt');
  }
  if (els.statusPanel) {
    void els.statusPanel.offsetWidth;
    els.statusPanel.classList.add('wrong-jolt');
  }

  wrongFlashTimer = setTimeout(() => {
    if (els.wrongFlashOverlay) els.wrongFlashOverlay.classList.remove('active');
    if (els.topBar) els.topBar.classList.remove('wrong-jolt');
    if (els.statusPanel) els.statusPanel.classList.remove('wrong-jolt');
    wrongFlashTimer = null;
  }, 750);

  wrongCalloutTimer = setTimeout(() => {
    if (els.wrongLetterCallout) {
      els.wrongLetterCallout.classList.remove('pop');
      els.wrongLetterCallout.classList.add('hidden');
    }
    wrongCalloutTimer = null;
  }, 1180);
}

function renderWordBar(stageId, target, collectedMask) {
  const isSameStage = stageId === prevStageId;
  els.wordSlots.innerHTML = '';
  let tileIdx = 0;
  const words = target.split(' ');

  for (const word of words) {
    const group = document.createElement('span');
    group.className = 'word-group';
    for (const ch of word) {
      const slot = document.createElement('div');
      if (ch === '-') {
        slot.className = 'word-slot given';
        slot.textContent = '-';
      } else {
        slot.className = 'word-slot';
        const nowFilled = !!(collectedMask && collectedMask[tileIdx]);
        const wasFilled = isSameStage && !!prevMask[tileIdx];
        if (nowFilled) {
          slot.classList.add('filled');
          if (!wasFilled) slot.classList.add('pop');
          slot.textContent = ch;
        }
        tileIdx += 1;
      }
      group.appendChild(slot);
    }
    els.wordSlots.appendChild(group);
  }

  prevStageId = stageId;
  prevMask = collectedMask ? [...collectedMask] : [];
}

function formatStarsHtml(count) {
  let html = '';
  for (let i = 1; i <= 3; i++) {
    html += `<span class="${i <= count ? 'lit' : ''}">★</span>`;
  }
  return html;
}

const engine = new GameEngine(els.canvasWrap, {
  onHudUpdate({ stage, world, collectedMask, hp, maxHp, enemyLevel, hintsUsed = 0, maxHints = 3, progress, phase = 'runner', bossHud = null }) {
    document.documentElement.style.setProperty('--accent', world.accent);
    els.hud.dataset.worldTheme = world.theme;
    els.clearOverlay.dataset.worldTheme = world.theme;
    const crestSvg = WORLD_CRESTS[world.theme] || '';
    els.barRealmCrest.innerHTML = crestSvg;
    els.sealRealmCrest.innerHTML = crestSvg;

    els.worldPill.textContent = world.shortName;
    els.stageNum.textContent = `Stage ${stage.id}`;
    els.sealFigureImg.src = resolveAssetUrl(stage.figure);
    els.sealProgress.textContent = `${progress}%`;
    els.sealMeterFill.style.width = `${progress}%`;

    const isBossMode = phase !== 'runner';
    const isSealPrompt = phase === 'boss_seal_prompt';
    const isSealingAnim = phase === 'boss_sealing_anim';

    if (isSealingAnim) {
      els.sealStatus.textContent = 'SEAL RESTORED';
      els.sealStatus.classList.add('restored');
    } else if (isBossMode) {
      els.sealStatus.textContent = isSealPrompt ? 'TYPE SEAL NAME' : 'SEAL READY';
      els.sealStatus.classList.add('restored');
    } else {
      els.sealStatus.textContent = progress >= 100 ? 'SEAL RESTORED' : 'SEAL CRACKED';
      els.sealStatus.classList.toggle('restored', progress >= 100);
    }

    // Hide spelled letters during Boss Fight & Seal Typing so player recalls figure name!
    const hideWordSlots = phase === 'boss_fight' || phase === 'boss_seal_prompt';
    els.wordSlots.classList.toggle('hidden', hideWordSlots);
    els.bossPhaseBanner.classList.toggle('hidden', !hideWordSlots);
    if (hideWordSlots) {
      els.bossPhaseBanner.textContent = isSealPrompt
        ? 'INVOKE THE SEAL · TYPE THE GEOMETRY FIGURE NAME'
        : `BOSS ARENA · ${stage.boss ? stage.boss.name.toUpperCase() : 'DEFEAT THE GUARDIAN'}`;
    } else {
      renderWordBar(stage.id, stage.target, collectedMask);
    }

    // Boss Health Bar on top
    const showBossBar = !!(bossHud && (phase === 'boss_fight' || phase === 'boss_seal_prompt' || phase === 'boss_sealing_anim'));
    els.bossHud.classList.toggle('hidden', !showBossBar);
    if (showBossBar) {
      const pctExact = Math.max(0, Math.min(100, (bossHud.hp / bossHud.maxHp) * 100));
      const pctText = bossHud.hp <= 0 ? 0 : Math.ceil(pctExact);
      els.bossNameLabel.textContent = bossHud.name;
      els.bossHpPct.textContent = `${pctText}%`;
      els.bossHpFill.style.width = `${pctExact.toFixed(2)}%`;
      els.bossHpTrail.style.width = `${pctExact.toFixed(2)}%`;
    }

    // Bottom Controls & Jump/Hint visibility + remaining hints cap
    const hintsLeft = Math.max(0, maxHints - hintsUsed);
    els.btnHintTitle.textContent = hintsLeft > 0 ? `HINT (${hintsLeft}/${maxHints})` : 'NO HINTS LEFT';
    els.btnHint.disabled = hintsLeft <= 0;
    els.btnHint.classList.toggle('exhausted', hintsLeft <= 0);
    els.btnJump.classList.toggle('hidden', isBossMode);
    els.btnHint.classList.toggle('hidden', isBossMode);
    els.bottomControls.classList.toggle('hidden', isSealPrompt || isSealingAnim);
    if (phase !== prevPhase) {
      els.controlsHint.innerHTML = isBossMode ? BOSS_CONTROLS_HTML : RUNNER_CONTROLS_HTML;
    }

    // Post-Boss Seal Typing Panel (bottom-center, leaving right-side Seal Card unobstructed)
    els.sealPromptPanel.classList.toggle('hidden', !isSealPrompt);
    if (isSealPrompt && prevPhase !== 'boss_seal_prompt') {
      renderSealPatternHint(stage.target);
      els.sealTypeInput.value = '';
      els.sealTypeError.classList.add('hidden');
      setTimeout(() => els.sealTypeInput.focus(), 60);
    } else if (!isSealPrompt && prevPhase === 'boss_seal_prompt') {
      els.sealTypeInput.blur();
    }
    prevPhase = phase;

    const hpPct = Math.max(0, Math.round((hp / maxHp) * 100));
    els.hpFill.style.width = `${hpPct}%`;
    els.hpFill.classList.toggle('low', hpPct <= 50 && hpPct > 25);
    els.hpFill.classList.toggle('critical', hpPct <= 25);
    els.hpText.textContent = `${hp} / ${maxHp}`;

    els.enemyLevelBadge.textContent =
      enemyLevel === 1 ? 'Lv. 1 (Normal)' : `Lv. ${enemyLevel} (Boosted!)`;
    els.enemyLevelBadge.classList.toggle('boosted', enemyLevel > 1);
  },

  onToast: showToast,
  onWrongLetter: triggerWrongLetterFlash,

  onClear({ stage, hp, wrongCount, hintsUsed, enemyLevel }) {
    clearWrongLetterFlash();
    const earned = wrongCount === 0 && hintsUsed === 0 ? 3 : wrongCount + hintsUsed <= 2 ? 2 : 1;
    stageStars[stage.id] = Math.max(stageStars[stage.id] || 0, earned);
    saveStageStars();

    // Build staggered animated stars
    let starsHtml = '';
    for (let i = 1; i <= 3; i++) {
      if (i <= earned) {
        starsHtml += `<span class="star-pop" style="animation-delay:${(i - 1) * 0.12}s">★</span>`;
      } else {
        starsHtml += `<span>☆</span>`;
      }
    }
    els.clearStars.innerHTML = starsHtml;

    // Spawn 28 celebratory confetti ribbons
    els.clearConfetti.innerHTML = '';
    const colors = ['#FFD166', '#34E89E', '#66F0FF', '#FF7D3B', '#D6B8FF'];
    for (let i = 0; i < 28; i++) {
      const piece = document.createElement('span');
      piece.className = 'confetti-piece';
      piece.style.left = `${(i / 28) * 100 + (Math.random() - 0.5) * 4}%`;
      piece.style.background = colors[i % colors.length];
      piece.style.setProperty('--delay', `${(Math.random() * 0.5).toFixed(2)}s`);
      piece.style.setProperty('--dur', `${(1.9 + Math.random() * 1.1).toFixed(2)}s`);
      piece.style.setProperty('--drift', `${Math.round((Math.random() - 0.5) * 160)}px`);
      piece.style.setProperty('--spin', `${Math.round(360 + Math.random() * 540)}deg`);
      els.clearConfetti.appendChild(piece);
    }

    els.clearTermTitle.textContent = stage.target;
    els.clearFigureImg.src = resolveAssetUrl(stage.figure);
    els.clearNote.textContent = stage.note;
    els.clearStats.innerHTML = `
      <span>HP Left: ${hp}/100</span>
      <span>Wrong Pickups: ${wrongCount}</span>
      <span>Hints: ${hintsUsed}</span>
      <span>Enemy Lv: ${enemyLevel}</span>
    `;

    const hasNext = currentStageIndex < STAGES.length - 1;
    els.btnNextStage.classList.toggle('hidden', !hasNext);
    els.clearOverlay.classList.remove('hidden');
  },

  onPauseChange(paused) {
    if (els.pauseOverlay) {
      els.pauseOverlay.classList.toggle('hidden', !paused);
    }
    if (document.activeElement && document.activeElement.tagName === 'BUTTON') {
      document.activeElement.blur();
    }
  },

  onGameOver(reason, bossName = '') {
    lastGameOverReason = reason;
    if (els.pauseOverlay) els.pauseOverlay.classList.add('hidden');
    els.sealPromptPanel.classList.add('hidden');
    els.bossHud.classList.add('hidden');
    els.sealTypeInput.blur();
    if (reason === 'pit') {
      els.gameoverReason.textContent = 'FELL INTO A GAP';
      els.gameoverTitle.textContent = 'Watch the crumbled gaps!';
      els.gameoverSub.textContent =
        'Falling into a glowing gap defeats you right away. Use W / ↑ (or Jump) to leap across cleanly!';
      els.btnRetry.textContent = 'Try Again (R)';
    } else if (reason === 'boss') {
      els.gameoverReason.textContent = 'DEFEATED IN BOSS ARENA';
      els.gameoverTitle.textContent = `${bossName || 'The Boss'} overwhelmed you!`;
      els.gameoverSub.textContent =
        'Retry to restart right inside the Boss Arena with both your HP and the Boss HP restored to full!';
      els.btnRetry.textContent = 'Retry Boss (R)';
    } else {
      els.gameoverReason.textContent = 'OUT OF HP';
      els.gameoverTitle.textContent = 'Guardians overwhelmed you!';
      els.gameoverSub.textContent =
        'Dodge enemy magic shots, collect emerald +30% HP crystals, and avoid wrong letters.';
      els.btnRetry.textContent = 'Try Again (R)';
    }
    els.gameoverOverlay.classList.remove('hidden');
  },
});

window.__engine = engine;

async function startStageByIndex(idx) {
  const reqId = ++stageStartSeq;
  currentStageIndex = Math.max(0, Math.min(STAGES.length - 1, idx));
  const stage = STAGES[currentStageIndex];
  selectedWorldId = stage.worldId;
  prevStageId = null;
  prevMask = [];
  prevPhase = null;
  lastGameOverReason = null;

  await ensureStageTexturesReady(stage);
  if (reqId !== stageStartSeq) return;

  clearWrongLetterFlash();
  els.menuOverlay.classList.add('hidden');
  if (els.pauseOverlay) els.pauseOverlay.classList.add('hidden');
  els.clearOverlay.classList.add('hidden');
  els.gameoverOverlay.classList.add('hidden');
  els.bossHud.classList.add('hidden');
  els.sealPromptPanel.classList.add('hidden');
  els.sealTypeInput.blur();
  els.hud.classList.remove('hidden');
  els.toast.classList.add('hidden');

  engine.loadStage(stage);
}

function handleRetry() {
  clearWrongLetterFlash();
  if (els.pauseOverlay) els.pauseOverlay.classList.add('hidden');
  if (lastGameOverReason === 'boss') {
    lastGameOverReason = null;
    prevPhase = null;
    els.gameoverOverlay.classList.add('hidden');
    els.sealPromptPanel.classList.add('hidden');
    els.hud.classList.remove('hidden');
    els.toast.classList.add('hidden');
    engine.retryBossArena();
  } else {
    startStageByIndex(currentStageIndex);
  }
}

function openMenu() {
  ++stageStartSeq;
  clearWrongLetterFlash();
  engine.stop();
  prevPhase = null;
  lastGameOverReason = null;
  if (els.pauseOverlay) els.pauseOverlay.classList.add('hidden');
  els.hud.classList.add('hidden');
  els.bossHud.classList.add('hidden');
  els.sealPromptPanel.classList.add('hidden');
  els.sealTypeInput.blur();
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  els.clearOverlay.classList.add('hidden');
  els.gameoverOverlay.classList.add('hidden');
  els.menuOverlay.classList.remove('hidden');
  renderMenu();
}

function renderMenu() {
  els.worldTabs.innerHTML = '';
  WORLDS.forEach((w, wIdx) => {
    const worldStages = STAGES.filter((s) => s.worldId === w.id);
    const doneCount = worldStages.filter((s) => (stageStars[s.id] || 0) > 0).length;
    const totalStars = worldStages.reduce((acc, s) => acc + (stageStars[s.id] || 0), 0);

    const card = document.createElement('button');
    card.className = `world-portal-card ${w.id === selectedWorldId ? 'active' : ''}`;
    card.style.setProperty('--tab-color', w.accent);

    const thumbs = (w.enemies || [])
      .map((en) => `<img src="${resolveAssetUrl(en.sprite)}" alt="${en.name}" title="${en.name}" />`)
      .join('');

    card.innerHTML = `
      <div class="world-portal-bg" style="background-image: url('${resolveAssetUrl(w.backdrop)}')"></div>
      <div class="portal-top">
        <div class="portal-world-num">Realm ${wIdx + 1}</div>
        <div class="portal-world-title">${w.shortName}</div>
      </div>
      <div class="portal-bottom">
        <div class="portal-sprites">${thumbs}</div>
        <div class="portal-progress">
          <div class="portal-stars">★ ${totalStars}/${worldStages.length * 3}</div>
          <div>${doneCount}/${worldStages.length} Seals</div>
        </div>
      </div>
    `;
    card.onclick = () => {
      selectedWorldId = w.id;
      renderMenu();
    };
    els.worldTabs.appendChild(card);
  });

  els.stageGrid.innerHTML = '';
  const list = STAGES.filter((s) => s.worldId === selectedWorldId);
  list.forEach((stage) => {
    const idx = STAGES.indexOf(stage);
    const stars = stageStars[stage.id] || 0;
    const cleared = stars > 0;
    const tile = document.createElement('button');
    tile.className = `stage-tile ${cleared ? 'cleared' : ''}`;
    tile.innerHTML = `
      <div class="stage-tile-top">
        <span>Stage ${stage.id}</span>
        <span class="stage-stars">${formatStarsHtml(stars)}</span>
      </div>
      <img src="${resolveAssetUrl(stage.figure)}" alt="Stage ${stage.id} figure" />
      <div class="stage-tile-label">${cleared ? stage.target : '??? (Identify & Spell)'}</div>
    `;
    tile.onclick = () => startStageByIndex(idx);
    els.stageGrid.appendChild(tile);
  });

  loadStandaloneTexturePack('figures');
  loadStandaloneTexturePack(selectedWorldId);
}

// Wire buttons
if (els.btnBgm) {
  els.btnBgm.onclick = () => {
    els.btnBgm.blur();
    const muted = engine.toggleMusic();
    els.btnBgm.textContent = muted ? '♪ Muted' : '♪ Music';
    els.btnBgm.classList.toggle('muted', muted);
  };
}
if (els.btnPause) {
  els.btnPause.onclick = () => {
    els.btnPause.blur();
    engine.togglePause();
  };
}
if (els.btnResume) {
  els.btnResume.onclick = () => {
    els.btnResume.blur();
    engine.setPaused(false);
  };
}
if (els.btnRestartPause) {
  els.btnRestartPause.onclick = () => {
    els.btnRestartPause.blur();
    if (engine.phase === 'boss_fight') {
      if (els.pauseOverlay) els.pauseOverlay.classList.add('hidden');
      engine.retryBossArena();
    } else {
      startStageByIndex(currentStageIndex);
    }
  };
}
if (els.btnTitlePause) {
  els.btnTitlePause.onclick = () => {
    els.btnTitlePause.blur();
    openMenu();
  };
}
els.btnMenu.onclick = openMenu;
els.btnJump.onclick = () => engine.triggerJump();
els.btnShoot.onclick = () => engine.triggerShoot();
els.btnHint.onclick = () => engine.triggerHint();

els.btnNextStage.onclick = () => startStageByIndex(currentStageIndex + 1);
els.btnReplayClear.onclick = () => startStageByIndex(currentStageIndex);
els.btnStagesClear.onclick = openMenu;

els.btnRetry.onclick = handleRetry;
els.btnStagesFail.onclick = openMenu;

els.sealTypeInput.addEventListener('input', () => {
  els.sealTypeError.classList.add('hidden');
});

els.sealTypeForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const res = engine.submitBossSealAnswer(els.sealTypeInput.value);
  if (!res.ok) {
    els.sealTypeError.textContent = res.empty
      ? 'Type the geometry figure name first — unlimited tries!'
      : 'Incorrect spelling — try again! (Unlimited tries, no need to refight the boss)';
    els.sealTypeError.classList.remove('hidden');
    els.sealPromptPanel.classList.remove('shake');
    void els.sealPromptPanel.offsetWidth;
    els.sealPromptPanel.classList.add('shake');
    els.sealTypeInput.focus();
    els.sealTypeInput.select();
  } else {
    els.sealTypeError.classList.add('hidden');
    els.sealTypeInput.blur();
  }
});

els.canvasWrap.addEventListener('pointerdown', () => {
  if (engine.phase === 'boss_seal_prompt' && els.menuOverlay.classList.contains('hidden')) {
    setTimeout(() => els.sealTypeInput.focus(), 0);
  }
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && els.menuOverlay.classList.contains('hidden')) {
    e.preventDefault();
    els.sealTypeInput.blur();
    openMenu();
    return;
  }
  if (document.activeElement === els.sealTypeInput) {
    return;
  }
  if (engine.phase === 'boss_seal_prompt' && els.menuOverlay.classList.contains('hidden')) {
    if (e.key && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      els.sealTypeInput.focus();
      return;
    }
  }
  if (
    e.code === 'Space' &&
    els.menuOverlay.classList.contains('hidden') &&
    els.clearOverlay.classList.contains('hidden') &&
    els.gameoverOverlay.classList.contains('hidden') &&
    engine.phase !== 'boss_seal_prompt'
  ) {
    e.preventDefault();
    if (!e.repeat) {
      if (document.activeElement && document.activeElement.tagName === 'BUTTON') {
        document.activeElement.blur();
      }
      engine.togglePause();
    }
    return;
  }
  if (e.code === 'KeyR' && !els.gameoverOverlay.classList.contains('hidden')) {
    handleRetry();
  }
});

// Initialize menu
renderMenu();
