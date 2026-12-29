(() => {
  'use strict';

  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  const hudLevel = document.getElementById('hud-level');
  const hudMoves = document.getElementById('hud-moves');
  const hudObjectives = document.getElementById('hud-objectives');
  const hudCoolantBar = document.getElementById('hud-coolant-bar');
  const hudCoolantText = document.getElementById('hud-coolant-text');
  const hudScore = document.getElementById('hud-score');
  const btnReset = document.getElementById('btn-reset');
  const btnPause = document.getElementById('btn-pause');
  const btnMute = document.getElementById('btn-mute');
  const volumeSlider = document.getElementById('volume-slider');

  // Web Audio API Synthesizer
  let audioCtx = null;
  let masterGain = null;
  let isMuted = false;
  let volume = 0.5;
  let bgmStarted = false;

  function initAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audioCtx = new AC();
      masterGain = audioCtx.createGain();
      masterGain.gain.value = isMuted ? 0 : volume;
      masterGain.connect(audioCtx.destination);
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();
    if (!bgmStarted) {
      bgmStarted = true;
      startAmbientMusic();
    }
  }

  function startAmbientMusic() {
    if (!audioCtx || !masterGain) return;
    const freqs = [110, 164.81, 220];
    freqs.forEach((f) => {
      const osc = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.value = f;
      g.gain.value = 0.04;
      osc.connect(g);
      g.connect(masterGain);
      osc.start();
    });
  }

  function playTone(freq, dur, type = 'sine', gainVal = 0.2, slideTo = null) {
    if (!audioCtx || !masterGain || isMuted) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
    g.gain.setValueAtTime(gainVal, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + dur);
  }

  function sfxRotate() {
    playTone(520, 0.08, 'triangle', 0.18, 780);
  }

  function sfxAlign() {
    playTone(587.33, 0.18, 'sine', 0.22);
    setTimeout(() => playTone(880, 0.28, 'sine', 0.22), 90);
  }

  function sfxFracture() {
    playTone(180, 0.35, 'sawtooth', 0.25, 55);
    setTimeout(() => playTone(120, 0.25, 'square', 0.18, 45), 60);
  }

  function sfxVictory() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      setTimeout(() => playTone(f, 0.26, 'triangle', 0.22), idx * 95);
    });
  }

  const overlay = document.getElementById('overlay');
  const overlayTitle = document.getElementById('overlay-title');
  const overlayDesc = document.getElementById('overlay-desc');
  const overlayBtn = document.getElementById('overlay-btn');
  const btnContinue = document.getElementById('btn-continue');
  const menuActions = document.getElementById('menu-actions');
  const btnLevelSelect = document.getElementById('btn-level-select');
  const btnSettings = document.getElementById('btn-settings');
  const levelSelectPanel = document.getElementById('level-select-panel');
  const settingsPanel = document.getElementById('settings-panel');
  const settingsMute = document.getElementById('settings-mute');
  const settingsVolume = document.getElementById('settings-volume');
  const settingsBack = document.getElementById('settings-back');

  const STATE = {
    MENU: 'MENU',
    PLAYING: 'PLAYING',
    PAUSED: 'PAUSED',
    LEVEL_COMPLETE: 'LEVEL_COMPLETE',
    GAME_OVER: 'GAME_OVER',
    VICTORY: 'VICTORY',
  };

  const DEG = Math.PI / 180;

  function normAngle180(deg) {
    let a = ((deg % 180) + 180) % 180;
    return a;
  }

  function angleDiff180(a, b) {
    let d = Math.abs(normAngle180(a) - normAngle180(b));
    return Math.min(d, 180 - d);
  }

  function polColor(polDeg, intensity) {
    const hue = 185 + (normAngle180(polDeg) / 180) * 130; // cyan -> violet -> magenta
    const alpha = Math.max(0.18, Math.min(1, intensity));
    return `hsla(${hue}, 95%, 65%, ${alpha})`;
  }

  const LEVELS = [
    {
      name: 'Chamber 1: Tutorial — Filter & Alignment',
      coolantDrain: 1.5,
      maxMoves: 8,
      tutorialHint: 'Walk near an optic & press [E] (or Click) to rotate. Align Polarizer to 45°!',
      emitter: { x: 120, y: 290, dir: 0, pol: 0 },
      sensor: { x: 820, y: 150, targetPol: 45, radius: 26 },
      elements: [
        { type: 'polarizer', x: 300, y: 290, angle: 0, rotatable: true },
        { type: 'mirror', x: 520, y: 290, angle: 90, rotatable: true },
        { type: 'mirror', x: 520, y: 150, angle: 0, rotatable: true },
      ],
      walls: [],
      hazards: [],
      valves: [
        { x: 300, y: 420, angle: 0, displayAngle: 0, targetIdx: 0, label: 'VALVE A' },
      ],
    },
    {
      name: 'Chamber 2: Dual Polariscope Array',
      coolantDrain: 2.8,
      maxMoves: 12,
      emitter: { x: 110, y: 460, dir: 0, pol: 0 },
      sensor: { x: 780, y: 460, targetPol: 90, radius: 26 },
      elements: [
        { type: 'mirror', x: 280, y: 460, angle: 0, rotatable: true },
        { type: 'polarizer', x: 280, y: 300, angle: 0, rotatable: true },
        { type: 'mirror', x: 280, y: 140, angle: 90, rotatable: true },
        { type: 'waveplate', x: 460, y: 140, angle: 0, rotatable: true, shift: 45 },
        { type: 'polarizer', x: 620, y: 140, angle: 45, rotatable: true },
        { type: 'mirror', x: 780, y: 140, angle: 0, rotatable: true },
      ],
      walls: [
        { x: 440, y: 240, w: 28, h: 250 },
        { x: 580, y: 240, w: 28, h: 160 },
      ],
      hazards: [
        { x: 190, y: 320, r: 28, ampX: 0, ampY: 90, freq: 1.6, phase: 0 },
        { x: 520, y: 350, r: 30, ampX: 0, ampY: 85, freq: 1.8, phase: 1.5 },
        { x: 690, y: 280, r: 28, ampX: 65, ampY: 0, freq: 2.0, phase: 0.7 },
      ],
      valves: [
        { x: 190, y: 460, angle: 0, displayAngle: 0, targetIdx: 1, label: 'VALVE A' },
        { x: 620, y: 220, angle: 0, displayAngle: 0, targetIdx: 4, label: 'VALVE B' },
      ],
    },
    {
      name: 'Chamber 3: Cryo-Waveplate',
      coolantDrain: 3.0,
      maxMoves: 10,
      emitter: { x: 120, y: 150, dir: 0, pol: 0 },
      sensor: { x: 820, y: 430, targetPol: 90, radius: 26 },
      elements: [
        { type: 'waveplate', x: 320, y: 150, angle: 0, rotatable: true, shift: 45 },
        { type: 'mirror', x: 540, y: 150, angle: 90, rotatable: true },
        { type: 'waveplate', x: 540, y: 290, angle: 0, rotatable: true, shift: 45 },
        { type: 'mirror', x: 540, y: 430, angle: 0, rotatable: true },
      ],
      walls: [
        { x: 240, y: 270, w: 200, h: 24 },
      ],
      hazards: [
        { x: 420, y: 380, r: 32 },
        { x: 680, y: 250, r: 30 },
      ],
    },
    {
      name: 'Chamber 4: Birefringent Maze',
      coolantDrain: 3.4,
      maxMoves: 14,
      emitter: { x: 120, y: 460, dir: 0, pol: 45 },
      sensor: { x: 840, y: 460, targetPol: 135, radius: 26 },
      elements: [
        { type: 'mirror', x: 300, y: 460, angle: 0, rotatable: true },
        { type: 'polarizer', x: 300, y: 300, angle: 45, rotatable: true },
        { type: 'mirror', x: 300, y: 140, angle: 90, rotatable: true },
        { type: 'waveplate', x: 490, y: 140, angle: 0, rotatable: true, shift: 45 },
        { type: 'waveplate', x: 660, y: 140, angle: 0, rotatable: true, shift: 45 },
        { type: 'mirror', x: 660, y: 140, angle: 0, rotatable: false }, // replaced below
      ].slice(0, 5).concat([
        { type: 'mirror', x: 680, y: 140, angle: 0, rotatable: true },
        { type: 'mirror', x: 680, y: 460, angle: 90, rotatable: true },
      ]),
      walls: [
        { x: 460, y: 240, w: 28, h: 260 },
      ],
      hazards: [
        { x: 210, y: 260, r: 30 },
        { x: 560, y: 320, r: 32 },
      ],
    },
    {
      name: 'Chamber 5: Absolute Zero Lock',
      coolantDrain: 3.8,
      maxMoves: 16,
      emitter: { x: 110, y: 120, dir: 0, pol: 0 },
      sensor: { x: 110, y: 460, targetPol: 135, radius: 26 },
      elements: [
        { type: 'mirror', x: 480, y: 120, angle: 0, rotatable: true },
        { type: 'waveplate', x: 480, y: 260, angle: 0, rotatable: true, shift: 45 },
        { type: 'mirror', x: 480, y: 460, angle: 90, rotatable: true },
        { type: 'polarizer', x: 310, y: 460, angle: 90, rotatable: true },
        { type: 'waveplate', x: 210, y: 460, angle: 0, rotatable: true, shift: 90 },
      ],
      walls: [
        { x: 220, y: 200, w: 180, h: 24 },
        { x: 620, y: 180, w: 24, h: 220 },
      ],
      hazards: [
        { x: 350, y: 340, r: 32 },
        { x: 550, y: 200, r: 30 },
      ],
    },
  ];

  let gameState = STATE.MENU;
  let currentLevelIdx = 0;
  let unlockedLevel = 0;
  let completedObjectives = 0;
  let score = 0;

  const STORAGE_KEY = 'cryo_polariscope_progress';

  function loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const data = JSON.parse(raw);
        unlockedLevel = Math.max(0, Math.min(LEVELS.length - 1, data.unlockedLevel || 0));
        completedObjectives = Math.max(0, Math.min(LEVELS.length, data.completedObjectives || 0));
      }
    } catch (_) {
      // Ignore storage errors
    }
  }

  function saveProgress() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ unlockedLevel, completedObjectives })
      );
    } catch (_) {
      // Ignore storage errors
    }
  }
  let coolant = 100;
  let movesLeft = 10;
  let objectiveRefunded = false;
  let floatingTexts = [];
  let selectedIdx = 0;
  let levelData = null;
  let beamSegments = [];
  let sensorHit = { hit: false, intensity: 0, pol: 0, aligned: false };
  let lockTimer = 0;
  let particles = [];
  let animTime = 0;
  let lastTime = 0;

  const keys = {};
  const player = {
    x: 120,
    y: 360,
    vx: 0,
    vy: 0,
    radius: 15,
    speed: 230,
    facing: 0,
    walkPhase: 0,
    moving: false,
    nearElementIdx: -1,
    nearValveIdx: -1,
  };

  function loadLevel(idx) {
    const src = LEVELS[idx];
    levelData = {
      name: src.name,
      coolantDrain: src.coolantDrain,
      tutorialHint: src.tutorialHint || '',
      emitter: { ...src.emitter },
      sensor: { ...src.sensor },
      elements: src.elements.map((e) => ({ ...e, displayAngle: e.angle })),
      walls: src.walls.map((w) => ({ ...w })),
      hazards: (src.hazards || []).map((h) => ({
        ...h,
        baseX: h.x,
        baseY: h.y,
      })),
      valves: (src.valves || []).map((v) => ({ ...v })),
    };
    coolant = 100;
    movesLeft = src.maxMoves || 10;
    objectiveRefunded = false;
    floatingTexts = [];
    selectedIdx = 0;
    lockTimer = 0;
    particles = [];
    player.x = Math.max(48, src.emitter.x);
    player.y = Math.min(canvas.height - 48, src.emitter.y + 65);
    player.vx = 0;
    player.vy = 0;
    player.nearElementIdx = -1;
    player.nearValveIdx = -1;
    traceBeam();
    updateHUD();
  }

  function updateHUD() {
    hudLevel.textContent = `${currentLevelIdx + 1} / ${LEVELS.length}`;
    hudMoves.textContent = String(movesLeft);
    hudMoves.style.color = movesLeft <= 2 ? '#fb7185' : '#e2e8f0';
    hudObjectives.textContent = `${completedObjectives} / ${LEVELS.length}`;
    const c = Math.max(0, Math.round(coolant));
    hudCoolantBar.style.width = `${c}%`;
    hudCoolantText.textContent = `${c}%`;
    hudCoolantBar.style.background =
      c > 35
        ? 'linear-gradient(90deg, #0ea5e9, #67e8f9)'
        : 'linear-gradient(90deg, #e11d48, #fb7185)';
    hudScore.textContent = String(score);
  }

  function showOverlay(title, desc, btnText) {
    overlayTitle.textContent = title;
    overlayDesc.textContent = desc;
    overlayBtn.textContent = btnText;
    menuActions.classList.remove('hidden');
    levelSelectPanel.classList.add('hidden');
    settingsPanel.classList.add('hidden');
    const isMenu = gameState === STATE.MENU;
    btnLevelSelect.style.display = isMenu ? 'inline-block' : 'none';
    btnSettings.style.display = isMenu ? 'inline-block' : 'none';
    if (isMenu && unlockedLevel > 0) {
      btnContinue.classList.remove('hidden');
      btnContinue.textContent = `Continue (Ch. ${unlockedLevel + 1})`;
    } else {
      btnContinue.classList.add('hidden');
    }
    overlay.classList.remove('hidden');
  }

  function hideOverlay() {
    overlay.classList.add('hidden');
  }

  // Ray-segment vs circle & AABB intersection
  function intersectCircle(ox, oy, dx, dy, cx, cy, r) {
    const fx = ox - cx;
    const fy = oy - cy;
    const b = 2 * (fx * dx + fy * dy);
    const c = fx * fx + fy * fy - r * r;
    let disc = b * b - 4 * c;
    if (disc < 0) return null;
    disc = Math.sqrt(disc);
    const t1 = (-b - disc) / 2;
    const t2 = (-b + disc) / 2;
    if (t1 > 2) return t1;
    if (t2 > 2) return t2;
    return null;
  }

  function intersectAABB(ox, oy, dx, dy, rect) {
    const invX = dx !== 0 ? 1 / dx : 1e9;
    const invY = dy !== 0 ? 1 / dy : 1e9;
    const t1 = (rect.x - ox) * invX;
    const t2 = (rect.x + rect.w - ox) * invX;
    const t3 = (rect.y - oy) * invY;
    const t4 = (rect.y + rect.h - oy) * invY;
    const tmin = Math.max(Math.min(t1, t2), Math.min(t3, t4));
    const tmax = Math.min(Math.max(t1, t2), Math.max(t3, t4));
    if (tmax < 0 || tmin > tmax || tmin <= 2) return null;
    return tmin;
  }

  function intersectBounds(ox, oy, dx, dy) {
    let minT = 2000;
    if (dx > 0) minT = Math.min(minT, (canvas.width - ox) / dx);
    if (dx < 0) minT = Math.min(minT, -ox / dx);
    if (dy > 0) minT = Math.min(minT, (canvas.height - oy) / dy);
    if (dy < 0) minT = Math.min(minT, -oy / dy);
    return Math.max(0, minT);
  }

  function traceBeam() {
    beamSegments = [];
    sensorHit = { hit: false, intensity: 0, pol: 0, aligned: false };

    let ox = levelData.emitter.x;
    let oy = levelData.emitter.y;
    let dirRad = levelData.emitter.dir * DEG;
    let dx = Math.cos(dirRad);
    let dy = Math.sin(dirRad);
    let pol = levelData.emitter.pol;
    let intensity = 1.0;

    for (let bounce = 0; bounce < 16; bounce++) {
      if (intensity < 0.08) break;

      let bestT = intersectBounds(ox, oy, dx, dy);
      let hitType = 'bounds';
      let hitObj = null;

      // Check walls
      for (const w of levelData.walls) {
        const t = intersectAABB(ox, oy, dx, dy, w);
        if (t !== null && t < bestT) {
          bestT = t;
          hitType = 'wall';
          hitObj = w;
        }
      }

      // Check sensor
      const ts = intersectCircle(
        ox,
        oy,
        dx,
        dy,
        levelData.sensor.x,
        levelData.sensor.y,
        levelData.sensor.radius
      );
      if (ts !== null && ts < bestT) {
        bestT = ts;
        hitType = 'sensor';
        hitObj = levelData.sensor;
      }

      // Check optical elements
      for (const el of levelData.elements) {
        const te = intersectCircle(ox, oy, dx, dy, el.x, el.y, 24);
        if (te !== null && te < bestT) {
          bestT = te;
          hitType = 'element';
          hitObj = el;
        }
      }

      const nx = ox + dx * bestT;
      const ny = oy + dy * bestT;
      beamSegments.push({ x1: ox, y1: oy, x2: nx, y2: ny, pol, intensity });

      if (hitType === 'sensor') {
        const diff = angleDiff180(pol, levelData.sensor.targetPol);
        const exactMatch = diff <= 2 && intensity >= 0.45;
        const aligned = exactMatch;
        sensorHit = { hit: true, intensity, pol, diff: Math.round(diff), aligned };
        break;
      }

      if (hitType !== 'element') break;

      // Interact with optical element
      ox = hitObj.x;
      oy = hitObj.y;

      if (hitObj.type === 'mirror') {
        // Mirror surface angle; normal is angle + 90
        const normRad = (hitObj.angle + 90) * DEG;
        const nmx = Math.cos(normRad);
        const nmy = Math.sin(normRad);
        const dot = dx * nmx + dy * nmy;
        dx = dx - 2 * dot * nmx;
        dy = dy - 2 * dot * nmy;
        const len = Math.hypot(dx, dy) || 1;
        dx /= len;
        dy /= len;
        intensity *= 0.96;
      } else if (hitObj.type === 'polarizer') {
        const diff = angleDiff180(pol, hitObj.angle);
        const malus = Math.pow(Math.cos(diff * DEG), 2);
        intensity *= malus;
        pol = normAngle180(hitObj.angle);
      } else if (hitObj.type === 'waveplate') {
        pol = normAngle180(pol + (hitObj.shift || 45));
        intensity *= 0.95;
      }
    }
  }

  function rotateElement(el, deltaDeg) {
    if (!el || !el.rotatable || movesLeft <= 0 || gameState !== STATE.PLAYING) return;
    let nextAngle = (el.angle + deltaDeg + 360) % 360;
    if (el.minAngle !== undefined && el.maxAngle !== undefined) {
      nextAngle = Math.max(el.minAngle, Math.min(el.maxAngle, nextAngle));
      if (nextAngle === el.angle) return;
    }
    el.angle = nextAngle;
    movesLeft = Math.max(0, movesLeft - 1);
    sfxRotate();
    traceBeam();
    updateHUD();
    if (movesLeft === 0 && !sensorHit.aligned) {
      gameState = STATE.GAME_OVER;
      showOverlay(
        'OUT OF MOVES',
        'Rotation budget exhausted before the polariscope stabilized.',
        'Retry Chamber'
      );
    }
  }

  function spawnParticles(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 110;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0.5 + Math.random() * 0.4,
        maxLife: 0.9,
        color,
      });
    }
  }

  function resolveCircleCircle(cx, cy, r, ox, oy, or) {
    const dx = cx - ox;
    const dy = cy - oy;
    const dist = Math.hypot(dx, dy);
    const minDist = r + or;
    if (dist >= minDist || dist === 0) return { x: cx, y: cy };
    const overlap = minDist - dist;
    return {
      x: cx + (dx / dist) * overlap,
      y: cy + (dy / dist) * overlap,
    };
  }

  function resolveCircleAABB(cx, cy, r, rect) {
    const closestX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
    const closestY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
    const dx = cx - closestX;
    const dy = cy - closestY;
    const distSq = dx * dx + dy * dy;
    if (distSq >= r * r || distSq === 0) return { x: cx, y: cy };
    const dist = Math.sqrt(distSq);
    const overlap = r - dist;
    return {
      x: cx + (dx / dist) * overlap,
      y: cy + (dy / dist) * overlap,
    };
  }

  function updatePlayer(dt) {
    let ix = 0;
    let iy = 0;
    if (keys['KeyW'] || keys['ArrowUp']) iy -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) iy += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) ix -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) ix += 1;

    const len = Math.hypot(ix, iy);
    if (len > 0) {
      ix /= len;
      iy /= len;
      player.facing = Math.atan2(iy, ix);
      player.moving = true;
      player.walkPhase += dt * 12;
    } else {
      player.moving = false;
    }

    const accel = 14;
    player.vx += (ix * player.speed - player.vx) * Math.min(1, accel * dt);
    player.vy += (iy * player.speed - player.vy) * Math.min(1, accel * dt);

    // Sub-stepped movement for accurate collision detection
    const steps = 2;
    const subDt = dt / steps;
    const margin = 26 + player.radius;

    for (let s = 0; s < steps; s++) {
      player.x += player.vx * subDt;
      player.y += player.vy * subDt;

      player.x = Math.max(margin, Math.min(canvas.width - margin, player.x));
      player.y = Math.max(margin, Math.min(canvas.height - margin, player.y));

      // Collide with ice walls (two passes for corner stability)
      for (let pass = 0; pass < 2; pass++) {
        for (const w of levelData.walls) {
          const res = resolveCircleAABB(player.x, player.y, player.radius, w);
          player.x = res.x;
          player.y = res.y;
        }
      }

      // Collide with emitter & sensor pedestals
      const emRes = resolveCircleCircle(
        player.x,
        player.y,
        player.radius,
        levelData.emitter.x,
        levelData.emitter.y,
        20
      );
      player.x = emRes.x;
      player.y = emRes.y;

      const snRes = resolveCircleCircle(
        player.x,
        player.y,
        player.radius,
        levelData.sensor.x,
        levelData.sensor.y,
        levelData.sensor.radius - 2
      );
      player.x = snRes.x;
      player.y = snRes.y;
    }

    // Check brittle frost fracture hazards
    for (const h of levelData.hazards) {
      if (Math.hypot(player.x - h.x, player.y - h.y) < player.radius + h.r - 4) {
        sfxFracture();
        spawnParticles(player.x, player.y, '#fb7185', 22);
        gameState = STATE.GAME_OVER;
        showOverlay(
          'ICE FRACTURE',
          'You stepped onto a brittle frost fracture and shattered the vault floor.',
          'Retry Chamber'
        );
        return;
      }
    }

    // Find nearest rotatable optical element within interaction range
    let bestIdx = -1;
    let bestDist = 56;
    for (let i = 0; i < levelData.valves.length; i++) {
      const v = levelData.valves[i];
      if (Math.hypot(mx - v.x, my - v.y) <= 26) {
        activateValve(v, 45);
        return;
      }
    }

    for (let i = 0; i < levelData.elements.length; i++) {
      const el = levelData.elements[i];
      if (!el.rotatable) continue;
      const d = Math.hypot(player.x - el.x, player.y - el.y);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    player.nearElementIdx = bestIdx;
    if (bestIdx !== -1) selectedIdx = bestIdx;

    // Find nearest interactive frost valve
    let bestValve = -1;
    let bestValveDist = 52;
    for (let i = 0; i < levelData.valves.length; i++) {
      const v = levelData.valves[i];
      const d = Math.hypot(player.x - v.x, player.y - v.y);
      if (d < bestValveDist) {
        bestValveDist = d;
        bestValve = i;
      }
    }
    player.nearValveIdx = bestValve;
  }

  function update(dt) {
    animTime += dt;

    // Ambient drifting cryo-motes (glowing ice particles)
    if (Math.random() < 0.25 && particles.length < 60) {
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        vx: (Math.random() - 0.5) * 14,
        vy: -8 - Math.random() * 14,
        life: 1.6 + Math.random() * 1.2,
        maxLife: 2.8,
        color: Math.random() < 0.5 ? '#bae6fd' : '#67e8f9',
      });
    }

    // Update particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    // Update floating refund texts
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.y += ft.vy * dt;
      ft.life -= dt;
      if (ft.life <= 0) floatingTexts.splice(i, 1);
    }

    if (gameState !== STATE.PLAYING) return;

    // Update cycling brittle frost fracture hazards
    for (const h of levelData.hazards) {
      if (h.ampX) {
        h.x = h.baseX + Math.sin(animTime * (h.freq || 1.5) + (h.phase || 0)) * h.ampX;
      }
      if (h.ampY) {
        h.y = h.baseY + Math.sin(animTime * (h.freq || 1.5) + (h.phase || 0)) * h.ampY;
      }
    }

    updatePlayer(dt);

    // Smoothly interpolate visual rotation for frost-valve cross-filters
    for (const el of levelData.elements) {
      if (el.displayAngle === undefined) el.displayAngle = el.angle;
      let diff = ((el.angle - el.displayAngle + 540) % 360) - 180;
      el.displayAngle = (el.displayAngle + diff * Math.min(1, 16 * dt) + 360) % 360;
    }
    for (const v of levelData.valves) {
      if (v.displayAngle === undefined) v.displayAngle = v.angle;
      let diff = ((v.angle - v.displayAngle + 540) % 360) - 180;
      v.displayAngle = (v.displayAngle + diff * Math.min(1, 16 * dt) + 360) % 360;
    }

    coolant -= levelData.coolantDrain * dt;
    if (coolant <= 0) {
      coolant = 0;
      gameState = STATE.GAME_OVER;
      showOverlay(
        'THERMAL RUNAWAY',
        'Cryo-coolant depleted before the polariscope stabilized.',
        'Retry Chamber'
      );
      updateHUD();
      return;
    }

    if (sensorHit.aligned) {
      if (!objectiveRefunded) {
        objectiveRefunded = true;
        sfxAlign();
        const refund = 2;
        movesLeft += refund;
        spawnParticles(levelData.sensor.x, levelData.sensor.y, '#34d399', 18);
        floatingTexts.push({
          x: levelData.sensor.x,
          y: levelData.sensor.y - 34,
          vy: -38,
          text: `+${refund} MOVES REFUNDED`,
          life: 1.4,
          maxLife: 1.4,
        });
        updateHUD();
      }
      lockTimer += dt;
      if (Math.random() < 0.35) {
        spawnParticles(levelData.sensor.x, levelData.sensor.y, '#34d399', 2);
      }
      if (lockTimer >= 0.75) {
        sfxVictory();
        completedObjectives = Math.max(completedObjectives, currentLevelIdx + 1);
        unlockedLevel = Math.max(unlockedLevel, Math.min(LEVELS.length - 1, currentLevelIdx + 1));
        saveProgress();
        const bonus = Math.round(coolant * 10);
        score += 250 + bonus;
        if (currentLevelIdx < LEVELS.length - 1) {
          gameState = STATE.LEVEL_COMPLETE;
          showOverlay(
            'POLARIZATION LOCKED',
            `${levelData.name} stabilized! +${250 + bonus} pts`,
            'Next Chamber'
          );
        } else {
          gameState = STATE.VICTORY;
          showOverlay(
            'ALL CHAMBERS STABILIZED',
            `Cryo Polariscope calibrated! Final Score: ${score}`,
            'Play Again'
          );
        }
      }
    } else {
      lockTimer = Math.max(0, lockTimer - dt * 2);
    }

    updateHUD();
  }

  function drawFrozenFloor() {
    // Deep frozen vault base gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    bgGrad.addColorStop(0, '#040b16');
    bgGrad.addColorStop(0.5, '#071426');
    bgGrad.addColorStop(1, '#040a14');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle ice tile grid with alternating frost sheen
    const tile = 40;
    for (let x = 0; x < canvas.width; x += tile) {
      for (let y = 0; y < canvas.height; y += tile) {
        const checker = ((x / tile) + (y / tile)) % 2 === 0;
        ctx.fillStyle = checker
          ? 'rgba(56, 189, 248, 0.025)'
          : 'rgba(186, 230, 253, 0.012)';
        ctx.fillRect(x, y, tile, tile);
      }
    }

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= canvas.width; x += tile) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();
    }
    for (let y = 0; y <= canvas.height; y += tile) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }

    // Deterministic ice cracks on the floor
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.14)';
    ctx.lineWidth = 1;
    const cracks = [
      [140, 180, 195, 210, 230, 195],
      [620, 120, 670, 155, 710, 140],
      [340, 390, 395, 420, 430, 455],
      [740, 380, 790, 415, 835, 395],
    ];
    for (const c of cracks) {
      ctx.beginPath();
      ctx.moveTo(c[0], c[1]);
      ctx.lineTo(c[2], c[3]);
      ctx.lineTo(c[4], c[5]);
      ctx.stroke();
    }
  }

  function drawCryoPipes() {
    // Top & bottom cryogenic coolant conduits
    const pipeYPositions = [14, canvas.height - 14];
    for (const py of pipeYPositions) {
      const grad = ctx.createLinearGradient(0, py - 8, 0, py + 8);
      grad.addColorStop(0, '#0f253e');
      grad.addColorStop(0.45, '#38bdf8');
      grad.addColorStop(1, '#091728');
      ctx.fillStyle = grad;
      ctx.fillRect(0, py - 6, canvas.width, 12);

      // Pipe joints & frost rings
      for (let x = 80; x < canvas.width; x += 160) {
        ctx.fillStyle = '#1e3a5f';
        ctx.fillRect(x - 5, py - 9, 10, 18);
        ctx.strokeStyle = '#7dd3fc';
        ctx.lineWidth = 1;
        ctx.strokeRect(x - 5, py - 9, 10, 18);
      }
    }

    // Left & right vertical cryo manifolds
    const pipeXPositions = [14, canvas.width - 14];
    for (const px of pipeXPositions) {
      const grad = ctx.createLinearGradient(px - 8, 0, px + 8, 0);
      grad.addColorStop(0, '#091728');
      grad.addColorStop(0.5, '#22d3ee');
      grad.addColorStop(1, '#0f253e');
      ctx.fillStyle = grad;
      ctx.fillRect(px - 6, 0, 12, canvas.height);
    }
  }

  function drawIceBridges() {
    // Transparent ice bridges spanning the cryo-vault
    const bridges = [
      { x: 180, y: 110, w: 600, h: 46 },
      { x: 180, y: 420, w: 600, h: 46 },
    ];

    // Average polarizer angle drives photoelastic stress fringe phase
    let filterAngle = 0;
    let polCount = 0;
    for (const el of levelData.elements) {
      if (el.type === 'polarizer') {
        filterAngle += el.displayAngle !== undefined ? el.displayAngle : el.angle;
        polCount++;
      }
    }
    const stressPhase = polCount > 0 ? (filterAngle / polCount) * DEG : animTime * 0.4;

    for (const b of bridges) {
      ctx.save();
      // Translucent ice bridge deck
      const grad = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
      grad.addColorStop(0, 'rgba(186, 230, 253, 0.14)');
      grad.addColorStop(0.5, 'rgba(56, 189, 248, 0.06)');
      grad.addColorStop(1, 'rgba(186, 230, 253, 0.14)');
      ctx.fillStyle = grad;
      ctx.fillRect(b.x, b.y, b.w, b.h);

      ctx.strokeStyle = sensorHit.aligned
        ? 'rgba(52, 211, 153, 0.85)'
        : 'rgba(186, 230, 253, 0.35)';
      ctx.lineWidth = sensorHit.aligned ? 2.5 : 1.5;
      if (sensorHit.aligned) {
        ctx.shadowColor = '#34d399';
        ctx.shadowBlur = 14;
      }
      ctx.strokeRect(b.x, b.y, b.w, b.h);
      ctx.shadowBlur = 0;

      // Glowing photoelastic stress lines reacting to filter rotation
      ctx.beginPath();
      ctx.rect(b.x, b.y, b.w, b.h);
      ctx.clip();

      for (let i = 0; i < 8; i++) {
        const sx = b.x + (i + 0.5) * (b.w / 8);
        const hue = (180 + Math.sin(stressPhase * 2 + i * 0.7) * 85 + 360) % 360;
        const alpha = 0.25 + 0.3 * Math.abs(Math.cos(stressPhase + i * 0.5));
        ctx.strokeStyle = `hsla(${hue}, 95%, 68%, ${alpha})`;
        ctx.shadowColor = `hsla(${hue}, 95%, 68%, 0.7)`;
        ctx.shadowBlur = 8;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sx - 28, b.y);
        ctx.quadraticCurveTo(
          sx + Math.sin(stressPhase + i) * 24,
          b.y + b.h * 0.5,
          sx + 28,
          b.y + b.h
        );
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawVaultLighting() {
    // Ambient cryo-vault vignette
    const vig = ctx.createRadialGradient(
      canvas.width * 0.5,
      canvas.height * 0.5,
      180,
      canvas.width * 0.5,
      canvas.height * 0.5,
      canvas.width * 0.7
    );
    vig.addColorStop(0, 'rgba(56, 189, 248, 0.03)');
    vig.addColorStop(1, 'rgba(2, 6, 14, 0.55)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle drifting cryo-mist along the floor
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const mx = ((animTime * (14 + i * 5) + i * 260) % (canvas.width + 200)) - 100;
      const my = 110 + i * 125;
      const mist = ctx.createRadialGradient(mx, my, 10, mx, my, 130);
      mist.addColorStop(0, 'rgba(186, 230, 253, 0.045)');
      mist.addColorStop(1, 'rgba(186, 230, 253, 0)');
      ctx.fillStyle = mist;
      ctx.beginPath();
      ctx.arc(mx, my, 130, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawBeams() {
    for (const seg of beamSegments) {
      // Ice reflection shimmer on floor beneath beam
      ctx.strokeStyle = polColor(seg.pol, seg.intensity * 0.14);
      ctx.lineWidth = 10 + seg.intensity * 6;
      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.y1 + 6);
      ctx.lineTo(seg.x2, seg.y2 + 6);
      ctx.stroke();

      const col = polColor(seg.pol, seg.intensity);
      ctx.save();
      ctx.strokeStyle = col;
      ctx.lineWidth = 4 + seg.intensity * 4;
      ctx.shadowColor = col;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
      ctx.stroke();

      // Animated polarization wave ticks
      const dx = seg.x2 - seg.x1;
      const dy = seg.y2 - seg.y1;
      const len = Math.hypot(dx, dy);
      if (len > 20) {
        const ux = dx / len;
        const uy = dy / len;
        const px = -uy;
        const py = ux;
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.lineWidth = 1.5;
        ctx.shadowBlur = 0;
        const offset = (animTime * 90) % 28;
        for (let d = offset; d < len; d += 28) {
          const bx = seg.x1 + ux * d;
          const by = seg.y1 + uy * d;
          const amp = 5 * seg.intensity;
          ctx.beginPath();
          ctx.moveTo(bx - px * amp, by - py * amp);
          ctx.lineTo(bx + px * amp, by + py * amp);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  function activateValve(v, deltaDeg) {
    if (!v) return;
    v.angle = (v.angle + deltaDeg + 360) % 360;
    const targetEl = levelData.elements[v.targetIdx];
    if (targetEl) {
      rotateElement(targetEl, deltaDeg);
      spawnParticles(v.x, v.y, '#67e8f9', 8);
      spawnParticles(targetEl.x, targetEl.y, '#38bdf8', 6);
    }
  }

  function drawValves() {
    for (let i = 0; i < levelData.valves.length; i++) {
      const v = levelData.valves[i];
      const targetEl = levelData.elements[v.targetIdx];

      // Draw cryo-conduit line connecting valve to its corresponding filter
      if (targetEl) {
        ctx.save();
        ctx.strokeStyle = 'rgba(103, 232, 249, 0.28)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(v.x, v.y);
        ctx.lineTo(targetEl.x, targetEl.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      ctx.save();
      ctx.translate(v.x, v.y);
      ctx.rotate((v.displayAngle !== undefined ? v.displayAngle : v.angle) * DEG);

      // Valve wheel
      ctx.fillStyle = 'rgba(14, 116, 144, 0.35)';
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Valve spokes
      ctx.strokeStyle = '#cffafe';
      ctx.lineWidth = 2;
      for (let s = 0; s < 3; s++) {
        const a = (s * 120) * DEG;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * 16, Math.sin(a) * 16);
        ctx.stroke();
      }
      ctx.restore();

      ctx.fillStyle = '#a5f3fc';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(v.label || 'VALVE', v.x, v.y + 30);

      if (i === player.nearValveIdx && gameState === STATE.PLAYING) {
        ctx.fillStyle = 'rgba(14, 25, 41, 0.9)';
        ctx.strokeStyle = '#67e8f9';
        ctx.lineWidth = 1;
        ctx.fillRect(v.x - 32, v.y - 38, 64, 18);
        ctx.strokeRect(v.x - 32, v.y - 38, 64, 18);
        ctx.fillStyle = '#cffafe';
        ctx.fillText('[E] Valve', v.x, v.y - 25);
      }
    }
  }

  function drawHazards() {
    for (const h of levelData.hazards) {
      const pulse = 0.55 + 0.45 * Math.sin(animTime * 5);
      ctx.save();
      ctx.translate(h.x, h.y);

      // Warning ring
      ctx.fillStyle = `rgba(244, 63, 94, ${0.12 + 0.1 * pulse})`;
      ctx.strokeStyle = `rgba(251, 113, 133, ${0.5 + 0.45 * pulse})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, h.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);

      // Animated fracture cracks
      ctx.strokeStyle = `rgba(254, 205, 211, ${0.55 + 0.35 * pulse})`;
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 5; i++) {
        const a = (i * 72 + Math.sin(animTime * 2 + i) * 4) * DEG;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * (h.r * 0.55), Math.sin(a) * (h.r * 0.55));
        ctx.lineTo(Math.cos(a + 0.25) * (h.r * 0.9), Math.sin(a + 0.25) * (h.r * 0.9));
        ctx.stroke();
      }

      // Warning label
      ctx.fillStyle = '#fda4af';
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('BRITTLE ICE', 0, h.r + 12);
      ctx.restore();
    }
  }

  function drawElements() {
    // Ice Walls
    for (const w of levelData.walls) {
      const iceGrad = ctx.createLinearGradient(w.x, w.y, w.x + w.w, w.y + w.h);
      iceGrad.addColorStop(0, 'rgba(125, 211, 252, 0.38)');
      iceGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.22)');
      iceGrad.addColorStop(1, 'rgba(14, 116, 144, 0.42)');
      ctx.fillStyle = iceGrad;
      ctx.fillRect(w.x, w.y, w.w, w.h);

      // Crystalline specular edge
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 2;
      ctx.strokeRect(w.x, w.y, w.w, w.h);

      // Inner frost facet line
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(w.x + 3, w.y + 3);
      ctx.lineTo(w.x + w.w - 3, w.y + w.h - 3);
      ctx.stroke();
    }

    // Emitter
    const em = levelData.emitter;
    ctx.save();
    ctx.translate(em.x, em.y);
    ctx.fillStyle = '#0f2744';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e0f2fe';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`EMIT ${em.pol}°`, 0, 38);
    ctx.restore();

    // Sensor
    const sn = levelData.sensor;
    ctx.save();
    ctx.translate(sn.x, sn.y);
    ctx.fillStyle = sensorHit.aligned ? 'rgba(52, 211, 153, 0.25)' : '#0d1b2e';
    ctx.strokeStyle = sensorHit.aligned ? '#34d399' : '#f59e0b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, sn.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Target polarization indicator line
    ctx.rotate(sn.targetPol * DEG);
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(14, 0);
    ctx.stroke();
    ctx.restore();

    // Sensor alignment halo
    if (sensorHit.aligned) {
      const pulse = 1 + Math.sin(animTime * 10) * 0.12;
      ctx.save();
      ctx.translate(sn.x, sn.y);
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.75)';
      ctx.shadowColor = '#34d399';
      ctx.shadowBlur = 18;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, (sn.radius + 8) * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.fillStyle = sensorHit.aligned ? '#34d399' : '#fcd34d';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`SENSOR ${sn.targetPol}°`, sn.x, sn.y + 42);

    // Optical Elements
    levelData.elements.forEach((el, idx) => {
      ctx.save();
      ctx.translate(el.x, el.y);

      if (idx === selectedIdx && gameState === STATE.PLAYING) {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.7)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(0, 0, 30, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.rotate((el.displayAngle !== undefined ? el.displayAngle : el.angle) * DEG);

      if (el.type === 'mirror') {
        ctx.strokeStyle = '#bae6fd';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(-22, 0);
        ctx.lineTo(22, 0);
        ctx.stroke();
      } else if (el.type === 'polarizer') {
        // Frost-valve cross-filter wheel
        ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 21, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Valve spokes (cross-filter)
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.65)';
        ctx.lineWidth = 1.5;
        for (let a = 0; a < 4; a++) {
          const rad = (a * 90) * DEG;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(rad) * 20, Math.sin(rad) * 20);
          ctx.stroke();
        }

        // Primary polarization axis bar
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-15, 0);
        ctx.lineTo(15, 0);
        ctx.stroke();
      } else if (el.type === 'waveplate') {
        ctx.fillStyle = 'rgba(192, 132, 252, 0.18)';
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 2;
        ctx.fillRect(-16, -16, 32, 32);
        ctx.strokeRect(-16, -16, 32, 32);
      }

      ctx.restore();

      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px sans-serif';
      ctx.textAlign = 'center';
      const label =
        el.type === 'mirror'
          ? `M ${el.angle}°`
          : el.type === 'polarizer'
          ? `POL ${el.angle}°`
          : `λ/4 +${el.shift}°`;
      ctx.fillText(label, el.x, el.y + 36);
    });
  }

  function drawParticles() {
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    for (const ft of floatingTexts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.fillStyle = '#34d399';
      ctx.shadowColor = '#34d399';
      ctx.shadowBlur = 10;
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }

  function drawPlayer() {
    ctx.save();
    ctx.translate(player.x, player.y);

    // Subtle cryo-suit ground shadow
    ctx.fillStyle = 'rgba(2, 6, 14, 0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 12, 13, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    const bob = player.moving ? Math.sin(player.walkPhase * 2) * 2 : Math.sin(animTime * 3) * 0.8;
    const legSwing = player.moving ? Math.sin(player.walkPhase) * 5 : 0;

    // Animated boots
    ctx.fillStyle = '#0f2942';
    ctx.fillRect(-7, 6 + legSwing * 0.5, 5, 7);
    ctx.fillRect(2, 6 - legSwing * 0.5, 5, 7);

    // Cryo-suit torso
    ctx.translate(0, bob);
    ctx.fillStyle = '#1e3a5f';
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Glowing visor oriented toward facing direction
    const vx = Math.cos(player.facing) * 5;
    const vy = Math.sin(player.facing) * 5;
    ctx.fillStyle = '#38bdf8';
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(vx, vy, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.restore();

    // Interaction prompt when near an optical element
    if (player.nearElementIdx !== -1 && gameState === STATE.PLAYING) {
      const el = levelData.elements[player.nearElementIdx];
      ctx.save();
      ctx.fillStyle = 'rgba(14, 25, 41, 0.9)';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1;
      ctx.fillRect(el.x - 32, el.y - 44, 64, 18);
      ctx.strokeRect(el.x - 32, el.y - 44, 64, 18);
      ctx.fillStyle = '#e0f2fe';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('[E] Rotate', el.x, el.y - 31);
      ctx.restore();
    }
  }

  function render() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawFrozenFloor();
    drawCryoPipes();
    if (levelData) {
      drawIceBridges();
      drawHazards();
      drawValves();
      drawBeams();
      drawElements();
      drawPlayer();
      drawParticles();
      drawVaultLighting();
      if (levelData.tutorialHint) {
        ctx.fillStyle = 'rgba(186, 230, 253, 0.85)';
        ctx.font = '500 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(levelData.tutorialHint, canvas.width * 0.5, canvas.height - 34);
      }

      // Clear alignment status feedback
      ctx.textAlign = 'right';
      if (sensorHit.aligned) {
        ctx.fillStyle = '#34d399';
        ctx.fillText('ALIGNMENT: EXACT MATCH — LOCKING', canvas.width - 30, 38);
      } else if (sensorHit.hit) {
        ctx.fillStyle = '#fb7185';
        ctx.fillText(
          `MISALIGNED: Δ${sensorHit.diff}° (Target ${levelData.sensor.targetPol}°)`,
          canvas.width - 30,
          38
        );
      } else {
        ctx.fillStyle = '#94a3b8';
        ctx.fillText('BEAM: NOT REACHING SENSOR', canvas.width - 30, 38);
      }
    }
  }

  function loop(ts) {
    const dt = Math.min(0.05, (ts - lastTime) / 1000 || 0);
    lastTime = ts;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  // Input handling
  canvas.addEventListener('click', (e) => {
    // Update floating refund texts
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.y += ft.vy * dt;
      ft.life -= dt;
      if (ft.life <= 0) floatingTexts.splice(i, 1);
    }

    if (gameState !== STATE.PLAYING) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const mx = (e.clientX - rect.left) * scaleX;
    const my = (e.clientY - rect.top) * scaleY;

    for (let i = 0; i < levelData.valves.length; i++) {
      const v = levelData.valves[i];
      if (Math.hypot(mx - v.x, my - v.y) <= 26) {
        activateValve(v, 45);
        return;
      }
    }

    for (let i = 0; i < levelData.elements.length; i++) {
      const el = levelData.elements[i];
      if (Math.hypot(mx - el.x, my - el.y) <= 30) {
        selectedIdx = i;
        rotateElement(el, 45);
        spawnParticles(el.x, el.y, '#38bdf8', 6);
        break;
      }
    }
  });

  window.addEventListener('blur', () => {
    for (const k in keys) keys[k] = false;
  });

  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
  });

  window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (e.key === 'r' || e.key === 'R') {
      if (gameState === STATE.PLAYING || gameState === STATE.PAUSED) {
        loadLevel(currentLevelIdx);
        gameState = STATE.PLAYING;
        hideOverlay();
      }
      return;
    }
    if (e.key === 'p' || e.key === 'P') {
      if (gameState === STATE.PLAYING) {
        gameState = STATE.PAUSED;
        showOverlay('PAUSED', 'Cryo-chamber on standby.', 'Resume');
      } else if (gameState === STATE.PAUSED) {
        gameState = STATE.PLAYING;
        hideOverlay();
      }
      return;
    }
    // Update floating refund texts
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.y += ft.vy * dt;
      ft.life -= dt;
      if (ft.life <= 0) floatingTexts.splice(i, 1);
    }

    if (gameState !== STATE.PLAYING) return;

    const step = e.shiftKey ? 15 : 45;
    if (e.key === 'e' || e.key === 'E' || e.key === ' ') {
      if (player.nearValveIdx !== -1) {
        activateValve(levelData.valves[player.nearValveIdx], step);
        return;
      }
      const targetIdx = player.nearElementIdx !== -1 ? player.nearElementIdx : selectedIdx;
      const el = levelData.elements[targetIdx];
      if (el) {
        rotateElement(el, step);
        spawnParticles(el.x, el.y, '#38bdf8', 6);
      }
    } else if (e.key === 'q' || e.key === 'Q') {
      const targetIdx = player.nearElementIdx !== -1 ? player.nearElementIdx : selectedIdx;
      const el = levelData.elements[targetIdx];
      if (el) {
        rotateElement(el, -step);
        spawnParticles(el.x, el.y, '#38bdf8', 6);
      }
    } else if (e.key === 'Tab') {
      e.preventDefault();
      selectedIdx = (selectedIdx + 1) % levelData.elements.length;
    }
  });

  btnReset.addEventListener('click', () => {
    if (gameState === STATE.MENU) return;
    loadLevel(currentLevelIdx);
    gameState = STATE.PLAYING;
    hideOverlay();
  });

  btnPause.addEventListener('click', () => {
    if (gameState === STATE.PLAYING) {
      gameState = STATE.PAUSED;
      showOverlay('PAUSED', 'Cryo-chamber on standby.', 'Resume');
    } else if (gameState === STATE.PAUSED) {
      gameState = STATE.PLAYING;
      hideOverlay();
    }
  });

  btnMute.addEventListener('click', () => {
    initAudio();
    isMuted = !isMuted;
    btnMute.textContent = isMuted ? 'Unmute' : 'Mute';
    if (masterGain && audioCtx) {
      masterGain.gain.setValueAtTime(isMuted ? 0 : volume, audioCtx.currentTime);
    }
  });

  volumeSlider.addEventListener('input', (e) => {
    initAudio();
    volume = parseFloat(e.target.value);
    if (masterGain && audioCtx && !isMuted) {
      masterGain.gain.setValueAtTime(volume, audioCtx.currentTime);
    }
  });

  btnLevelSelect.addEventListener('click', () => {
    menuActions.classList.add('hidden');
    levelSelectPanel.innerHTML = '';
    LEVELS.forEach((lvl, idx) => {
      const btn = document.createElement('button');
      btn.className = 'btn-secondary';
      const locked = idx > unlockedLevel;
      btn.textContent = locked ? `🔒 ${idx + 1}. ${lvl.name}` : `${idx + 1}. ${lvl.name}`;
      btn.disabled = locked;
      if (locked) btn.style.opacity = '0.45';
      btn.addEventListener('click', () => {
        if (locked) return;
        initAudio();
        currentLevelIdx = idx;
        score = 0;
        loadLevel(idx);
        gameState = STATE.PLAYING;
        hideOverlay();
      });
      levelSelectPanel.appendChild(btn);
    });
    const backBtn = document.createElement('button');
    backBtn.className = 'btn-small';
    backBtn.textContent = 'Back';
    backBtn.addEventListener('click', () => {
      levelSelectPanel.classList.add('hidden');
      menuActions.classList.remove('hidden');
    });
    levelSelectPanel.appendChild(backBtn);
    levelSelectPanel.classList.remove('hidden');
  });

  btnSettings.addEventListener('click', () => {
    menuActions.classList.add('hidden');
    settingsMute.textContent = isMuted ? 'Unmute' : 'Mute';
    settingsVolume.value = String(volume);
    settingsPanel.classList.remove('hidden');
  });

  settingsBack.addEventListener('click', () => {
    settingsPanel.classList.add('hidden');
    menuActions.classList.remove('hidden');
  });

  settingsMute.addEventListener('click', () => {
    btnMute.click();
    settingsMute.textContent = isMuted ? 'Unmute' : 'Mute';
  });

  settingsVolume.addEventListener('input', (e) => {
    volumeSlider.value = e.target.value;
    volumeSlider.dispatchEvent(new Event('input'));
  });

  btnContinue.addEventListener('click', () => {
    initAudio();
    currentLevelIdx = unlockedLevel;
    score = 0;
    loadLevel(currentLevelIdx);
    gameState = STATE.PLAYING;
    hideOverlay();
  });

  overlayBtn.addEventListener('click', () => {
    initAudio();
    if (gameState === STATE.MENU) {
      currentLevelIdx = 0;
      completedObjectives = 0;
      score = 0;
      loadLevel(currentLevelIdx);
      gameState = STATE.PLAYING;
      hideOverlay();
    } else if (gameState === STATE.PAUSED) {
      gameState = STATE.PLAYING;
      hideOverlay();
    } else if (gameState === STATE.LEVEL_COMPLETE) {
      currentLevelIdx++;
      loadLevel(currentLevelIdx);
      gameState = STATE.PLAYING;
      hideOverlay();
    } else if (gameState === STATE.GAME_OVER) {
      loadLevel(currentLevelIdx);
      gameState = STATE.PLAYING;
      hideOverlay();
    } else if (gameState === STATE.VICTORY) {
      currentLevelIdx = 0;
      completedObjectives = 0;
      score = 0;
      loadLevel(currentLevelIdx);
      gameState = STATE.PLAYING;
      hideOverlay();
    }
  });

  // Init
  loadProgress();
  loadLevel(0);
  showOverlay(
    'CRYO POLARISCOPE',
    'Align the cryo-mirrors, polarizers, and waveplates so the polarized beam hits the Cryo-Sensor with matching angle before coolant runs out.',
    'Start Experiment'
  );
  requestAnimationFrame(loop);
})();
