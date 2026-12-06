import { STAGES, WORLDS } from './data/stages.js';
import { GameEngine } from './game/GameEngine.js';

const LEGACY_STORAGE_KEY = 'f1_geometry_seal_cleared_v1';
const STARS_STORAGE_KEY = 'f1_geometry_seal_stars_v2';

const WORLD_CRESTS = {
  'sky-temple': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4.5" fill="currentColor"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1"/></svg>`,
  'crystal-grove': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polygon points="12,2 19,9 12,22 5,9" fill="currentColor" fill-opacity="0.35"/><polyline points="5,9 12,12 19,9"/><line x1="12" y1="2" x2="12" y2="22"/></svg>`,
  'starlight-spire': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M15.5 4.5a7.5 7.5 0 1 0 4 13.8A6.2 6.2 0 0 1 15.5 4.5z" fill="currentColor" fill-opacity="0.45"/><polygon points="17.5,3 18.4,5.4 21,6.2 18.4,7 17.5,9.4 16.6,7 14,6.2 16.6,5.4" fill="currentColor" stroke="none"/></svg>`,
  'frost-citadel': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><line x1="12" y1="2" x2="12" y2="22"/><line x1="3.3" y1="7" x2="20.7" y2="17"/><line x1="20.7" y1="7" x2="3.3" y2="17"/><polyline points="9.5,4.5 12,7 14.5,4.5"/><polyline points="9.5,19.5 12,17 14.5,19.5"/></svg>`,
  'dragonfire-keep': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12.5 2.5C14.5 6 18.5 8.2 18.5 13.2a6.5 6.5 0 1 1-13 0c0-2.6 1.4-4.7 3.1-6.2-.1 2 .8 3.2 2 3.7-.3-2.5.4-5.4 1.9-8.2z" fill="currentColor" fill-opacity="0.4"/></svg>`,
};

const els = {
  canvasWrap: document.getElementById('canvas-wrap'),
  hud: document.getElementById('hud'),
  barRealmCrest: document.getElementById('bar-realm-crest'),
  sealRealmCrest: document.getElementById('seal-realm-crest'),
  worldPill: document.getElementById('world-pill'),
  stageNum: document.getElementById('stage-num'),
  wordSlots: document.getElementById('word-slots'),
  sealStatus: document.getElementById('seal-status-text'),
  sealProgress: document.getElementById('seal-progress-text'),
  sealFigureImg: document.getElementById('seal-figure-img'),
  sealMeterFill: document.getElementById('seal-meter-fill'),
  hpFill: document.getElementById('hp-fill'),
  hpText: document.getElementById('hp-text'),
  enemyLevelBadge: document.getElementById('enemy-level-badge'),
  toast: document.getElementById('feedback-toast'),

  btnMenu: document.getElementById('btn-menu'),
  btnJump: document.getElementById('btn-jump'),
  btnShoot: document.getElementById('btn-shoot'),
  btnHint: document.getElementById('btn-hint'),

  menuOverlay: document.getElementById('menu-overlay'),
  worldTabs: document.getElementById('world-tabs'),
  stageGrid: document.getElementById('stage-grid'),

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
  const stars = JSON.parse(localStorage.getItem(STARS_STORAGE_KEY) || '{}');
  const legacy = JSON.parse(localStorage.getItem(LEGACY_STORAGE_KEY) || '[]');
  for (const id of legacy) {
    if (!stars[id]) stars[id] = 1;
  }
  return stars;
}

let stageStars = loadStageStars();
let selectedWorldId = WORLDS[0].id;
let currentStageIndex = 0;
let toastTimer = null;
let prevStageId = null;
let prevMask = [];

function saveStageStars() {
  localStorage.setItem(STARS_STORAGE_KEY, JSON.stringify(stageStars));
}

function showToast(msg, kind = 'good') {
  els.toast.textContent = msg;
  els.toast.className = kind;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toast.classList.add('hidden');
  }, 2200);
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
  onHudUpdate({ stage, world, collectedMask, hp, maxHp, enemyLevel, progress }) {
    document.documentElement.style.setProperty('--accent', world.accent);
    els.hud.dataset.worldTheme = world.theme;
    els.clearOverlay.dataset.worldTheme = world.theme;
    const crestSvg = WORLD_CRESTS[world.theme] || '';
    els.barRealmCrest.innerHTML = crestSvg;
    els.sealRealmCrest.innerHTML = crestSvg;

    els.worldPill.textContent = world.shortName;
    els.stageNum.textContent = `Stage ${stage.id}`;
    els.sealFigureImg.src = stage.figure;
    els.sealProgress.textContent = `${progress}%`;
    els.sealMeterFill.style.width = `${progress}%`;
    els.sealStatus.textContent = progress >= 100 ? 'SEAL RESTORED' : 'SEAL CRACKED';
    els.sealStatus.classList.toggle('restored', progress >= 100);

    renderWordBar(stage.id, stage.target, collectedMask);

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

  onClear({ stage, hp, wrongCount, hintsUsed, enemyLevel }) {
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
    els.clearFigureImg.src = stage.figure;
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

  onGameOver(reason) {
    if (reason === 'pit') {
      els.gameoverReason.textContent = 'FELL INTO A GAP';
      els.gameoverTitle.textContent = 'Watch the crumbled gaps!';
      els.gameoverSub.textContent =
        'Falling into a glowing gap defeats you right away. Use Space (or Jump) to leap across cleanly!';
    } else {
      els.gameoverReason.textContent = 'OUT OF HP';
      els.gameoverTitle.textContent = 'Guardians overwhelmed you!';
      els.gameoverSub.textContent =
        'Dodge enemy magic shots, collect emerald +30% HP crystals, and avoid wrong letters.';
    }
    els.gameoverOverlay.classList.remove('hidden');
  },
});

function startStageByIndex(idx) {
  currentStageIndex = Math.max(0, Math.min(STAGES.length - 1, idx));
  const stage = STAGES[currentStageIndex];
  selectedWorldId = stage.worldId;
  prevStageId = null;
  prevMask = [];

  els.menuOverlay.classList.add('hidden');
  els.clearOverlay.classList.add('hidden');
  els.gameoverOverlay.classList.add('hidden');
  els.hud.classList.remove('hidden');
  els.toast.classList.add('hidden');

  engine.loadStage(stage);
}

function openMenu() {
  engine.stop();
  els.hud.classList.add('hidden');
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
      .map((en) => `<img src="${en.sprite}" alt="${en.name}" title="${en.name}" />`)
      .join('');

    card.innerHTML = `
      <div class="world-portal-bg" style="background-image: url('${w.backdrop}')"></div>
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
      <img src="${stage.figure}" alt="Stage ${stage.id} figure" />
      <div class="stage-tile-label">${cleared ? stage.target : '??? (Identify & Spell)'}</div>
    `;
    tile.onclick = () => startStageByIndex(idx);
    els.stageGrid.appendChild(tile);
  });
}

// Wire buttons
els.btnMenu.onclick = openMenu;
els.btnJump.onclick = () => engine.triggerJump();
els.btnShoot.onclick = () => engine.triggerShoot();
els.btnHint.onclick = () => engine.triggerHint();

els.btnNextStage.onclick = () => startStageByIndex(currentStageIndex + 1);
els.btnReplayClear.onclick = () => startStageByIndex(currentStageIndex);
els.btnStagesClear.onclick = openMenu;

els.btnRetry.onclick = () => startStageByIndex(currentStageIndex);
els.btnStagesFail.onclick = openMenu;

window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && els.menuOverlay.classList.contains('hidden')) {
    openMenu();
  } else if (e.code === 'KeyR' && !els.gameoverOverlay.classList.contains('hidden')) {
    startStageByIndex(currentStageIndex);
  }
});

// Initialize menu
renderMenu();
