/* Omnistock Live Animation Video Player Engine (60fps, synced audio + captions + UI SFX) */
(function () {
  const timeline = window.OMNISTOCK_TIMELINE;
  const scenes = timeline.scenes;
  const renderers = window.OMNISTOCK_SCENES;

  const $ = (id) => document.getElementById(id);
  const stage = $('stage');
  const sceneViewport = $('sceneViewport');
  const ambientA = $('ambientA');
  const ambientB = $('ambientB');
  const captionLayer = $('captionLayer');
  const captionPill = $('captionPill');
  const startOverlay = $('startOverlay');
  const bigPlayBtn = $('bigPlayBtn');
  const playBtn = $('playBtn');
  const playIcon = $('playIcon');
  const pauseIcon = $('pauseIcon');
  const prevBtn = $('prevBtn');
  const nextBtn = $('nextBtn');
  const curTimeEl = $('curTime');
  const totTimeEl = $('totTime');
  const nowPlayingEl = $('nowPlaying');
  const ccBtn = $('ccBtn');
  const sfxBtn = $('sfxBtn');
  const speedBtn = $('speedBtn');
  const muteBtn = $('muteBtn');
  const volIcon = $('volIcon');
  const muteIcon = $('muteIcon');
  const fsBtn = $('fsBtn');
  const scrubberWrap = $('scrubberWrap');
  const scrubberFill = $('scrubberFill');
  const scrubberThumb = $('scrubberThumb');
  const scrubberSegments = $('scrubberSegments');
  const scrubberTooltip = $('scrubberTooltip');
  const actPills = $('actPills');
  const drawer = $('drawer');
  const drawerBtn = $('drawerBtn');
  const closeDrawer = $('closeDrawer');
  const drawerList = $('drawerList');
  const peekBtn = $('peekBtn');
  const peekModal = $('peekModal');
  const closePeek = $('closePeek');
  const peekTitle = $('peekTitle');
  const peekSub = $('peekSub');
  const peekGallery = $('peekGallery');
  const simCursor = $('simCursor');
  const simRipple = $('simRipple');

  const ACT_BY_ID = {
    intro: 0,
    'admin-staff': 1, 'admin-menu': 1, 'admin-buffet': 1, 'admin-tables-qr': 1,
    'staff-booking': 2, 'staff-shift-open': 2, 'staff-open-table': 2,
    'staff-buffet-sell': 2, 'staff-buffet-time': 2, 'staff-kitchen': 2, 'staff-void-approve': 2,
    'guest-qr-order': 3, 'guest-confirm-service': 3, 'guest-buffet': 3, 'guest-bill-check': 3,
    'cashier-pay-close': 4, 'admin-monitor-audit': 4, outro: 4,
  };

  // Precompute cumulative ms offsets
  let accMs = 0;
  scenes.forEach((s, idx) => {
    s.index = idx;
    s.globalStartMs = accMs;
    s.globalEndMs = accMs + s.durationMs;
    s.act = ACT_BY_ID[s.id] ?? 0;
    s.title = (renderers[s.id] && renderers[s.id].title) || s.id;
    accMs += s.durationMs;
  });
  const totalMs = accMs;
  totTimeEl.textContent = fmtMs(totalMs);

  // Audio playback state
  let playing = false;
  let started = false;
  let muted = false;
  let showCC = true;
  let sfxEnabled = true;
  const speeds = [0.75, 1.0, 1.25, 1.5];
  let speedIdx = 1;
  let activeIdx = 0;
  let sceneElapsedMs = 0; // clock within current scene
  let lastPerf = 0;
  let dragging = false;
  let audioEl = new Audio();
  audioEl.preload = 'auto';
  let audioTriggeredForIdx = -1;
  let lastSfxKey = '';

  // Gentle synthesized Web Audio UI sounds (zero external deps)
  let audioCtx = null;
  function ensureCtx() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
  }
  function playChime() {
    if (!sfxEnabled || muted) return;
    ensureCtx();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = 'sine';
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, now + i * 0.06);
      g.gain.exponentialRampToValueAtTime(0.04, now + i * 0.06 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.06 + 0.36);
      o.connect(g).connect(audioCtx.destination);
      o.start(now + i * 0.06);
      o.stop(now + i * 0.06 + 0.4);
    });
  }
  function playPop() {
    if (!sfxEnabled || muted) return;
    ensureCtx();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(640, now);
    o.frequency.exponentialRampToValueAtTime(920, now + 0.06);
    g.gain.setValueAtTime(0.035, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
    o.connect(g).connect(audioCtx.destination);
    o.start(now);
    o.stop(now + 0.09);
  }

  function fmtMs(ms) {
    const s = Math.max(0, Math.floor(ms / 1000));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  // Responsive 1600×900 stage scaler
  function fitStage() {
    const rect = stage.getBoundingClientRect();
    const scale = rect.width / 1600;
    sceneViewport.style.transform = `scale(${scale})`;
    simCursor.dataset.scale = String(scale);
  }
  window.addEventListener('resize', fitStage);
  new ResizeObserver(fitStage).observe(stage);

  // Build scrubber scene markers & chapter drawer
  function buildChrome() {
    scrubberSegments.innerHTML = '';
    drawerList.innerHTML = '';
    scenes.forEach((s, i) => {
      if (i > 0) {
        const tick = document.createElement('div');
        tick.className = 'scrubber-tick';
        tick.style.left = `${(s.globalStartMs / totalMs) * 100}%`;
        scrubberSegments.appendChild(tick);
      }
      const btn = document.createElement('button');
      btn.className = 'drawer-item';
      btn.dataset.idx = String(i);
      const roleMap = {
        'tong-quan': 'Tổng quan',
        'quan-tri': 'Quản trị',
        'nhan-vien': 'Nhân viên · Thu ngân',
        bep: 'Bếp & Bar',
        'khach-hang': 'Khách hàng',
      };
      btn.innerHTML = `
        <span class="drawer-num">${i + 1}</span>
        <div class="drawer-meta">
          <strong>${s.title}</strong>
          <span>${roleMap[s.role] || s.role}</span>
        </div>
        <span class="drawer-dur">${fmtMs(s.durationMs)}</span>
      `;
      btn.addEventListener('click', () => {
        jumpToScene(i, true);
        drawer.classList.remove('open');
      });
      drawerList.appendChild(btn);
    });
  }

  // Mount scene DOM once per scene switch
  let mountedController = null;
  function mountScene(idx) {
    activeIdx = Math.max(0, Math.min(scenes.length - 1, idx));
    const sc = scenes[activeIdx];
    const spec = renderers[sc.id];
    sceneViewport.innerHTML = '';
    hideCursor();
    lastSfxKey = '';
    if (spec && spec.mount) {
      mountedController = spec.mount(sceneViewport, sc, { playPop });
    } else {
      mountedController = null;
    }
    audioTriggeredForIdx = -1;
    nowPlayingEl.textContent = `${activeIdx + 1}/${scenes.length} · ${sc.title}`;
    peekBtn.disabled = !sc.realImages || sc.realImages.length === 0;
    peekBtn.style.opacity = peekBtn.disabled ? '0.45' : '1';

    // Update act pills
    Array.from(actPills.querySelectorAll('button')).forEach((b) => {
      const a = Number(b.dataset.act);
      b.classList.toggle('active', a === sc.act);
      b.classList.toggle('done', sc.act > a && a > 0);
    });

    // Update drawer highlight
    Array.from(drawerList.querySelectorAll('.drawer-item')).forEach((el, i) => {
      el.classList.toggle('active', i === activeIdx);
    });

    // Preload audio source cleanly
    const src = `../public-training/${sc.audioFile}`;
    if (!audioEl.src.endsWith(src.replace('../', '/'))) {
      audioEl.src = src;
      audioEl.playbackRate = speeds[speedIdx];
      audioEl.muted = muted;
    }
  }

  function hideCursor() {
    simCursor.style.opacity = '0';
    simRipple.style.opacity = '0';
  }

  // Expose helper for scene animations to drive the floating cursor in 1600×900 coords
  window.OMNISTOCK_CURSOR = {
    set(x, y, visible = true, clicking = false) {
      const scale = Number(simCursor.dataset.scale || 1);
      simCursor.style.opacity = visible ? '1' : '0';
      simCursor.style.transform = `translate(${x * scale}px, ${y * scale}px) scale(${clicking ? 0.86 : 1})`;
      if (clicking) {
        simRipple.style.opacity = '0.9';
        simRipple.style.transform = 'scale(1.5)';
        simRipple.style.transition = 'transform 260ms ease-out, opacity 260ms ease-out';
      } else {
        simRipple.style.opacity = '0';
        simRipple.style.transform = 'scale(0.3)';
        simRipple.style.transition = 'none';
      }
    },
    hide: hideCursor,
    sfxPop(key) {
      if (key && key !== lastSfxKey && playing) {
        lastSfxKey = key;
        playPop();
      }
    },
  };

  function startAudioAt(localMs) {
    const sc = scenes[activeIdx];
    const audioTargetSec = Math.max(0, (localMs - sc.audioLeadMs) / 1000);
    if (audioTargetSec >= sc.audioDurationMs / 1000 - 0.05) return;
    audioEl.muted = muted;
    audioEl.playbackRate = speeds[speedIdx];
    try {
      audioEl.currentTime = audioTargetSec;
    } catch (_) {}
    audioEl.play().catch(() => {});
    audioTriggeredForIdx = activeIdx;
  }

  function setPlaying(next) {
    playing = next;
    playIcon.style.display = playing ? 'none' : 'block';
    pauseIcon.style.display = playing ? 'block' : 'none';
    if (playing) {
      if (!started) {
        started = true;
        startOverlay.classList.add('hidden');
      }
      ensureCtx();
      lastPerf = performance.now();
      if (sceneElapsedMs >= scenes[activeIdx].audioLeadMs) {
        startAudioAt(sceneElapsedMs);
      }
    } else {
      audioEl.pause();
    }
  }

  function jumpToScene(idx, autoPlay = true) {
    const prevAct = scenes[activeIdx].act;
    sceneElapsedMs = 0;
    audioEl.pause();
    mountScene(idx);
    if (scenes[activeIdx].act !== prevAct && scenes[activeIdx].act > 0 && autoPlay) {
      playChime();
    }
    updateFrame(0);
    if (autoPlay) setPlaying(true);
  }

  function seekGlobalMs(targetMs) {
    const clamped = Math.max(0, Math.min(totalMs - 10, targetMs));
    const idx = scenes.findIndex((s) => clamped >= s.globalStartMs && clamped < s.globalEndMs);
    const hit = idx >= 0 ? idx : scenes.length - 1;
    const local = clamped - scenes[hit].globalStartMs;
    if (hit !== activeIdx) mountScene(hit);
    sceneElapsedMs = local;
    audioEl.pause();
    audioTriggeredForIdx = -1;
    if (playing && local >= scenes[hit].audioLeadMs) startAudioAt(local);
    updateFrame(0);
  }

  function updateFrame(nowPerf) {
    const sc = scenes[activeIdx];
    const p = Math.max(0, Math.min(1, sceneElapsedMs / sc.durationMs));

    // Gentle ambient drift
    const gt = (sc.globalStartMs + sceneElapsedMs) / 1000;
    ambientA.style.transform = `translate(${Math.sin(gt * 0.45) * 28}px, ${Math.cos(gt * 0.35) * 18}px)`;
    ambientB.style.transform = `translate(${-Math.sin(gt * 0.35) * 24}px, ${Math.cos(gt * 0.5) * 14}px)`;

    // Update live animation scene at 60fps
    if (mountedController && mountedController.update) {
      mountedController.update(p, sceneElapsedMs, sc.durationMs);
    }

    // Update synced Vietnamese subtitle
    const cue = sc.cues.find((c) => sceneElapsedMs >= c.startMs && sceneElapsedMs < c.endMs);
    if (cue && showCC) {
      if (captionPill.textContent !== cue.text) captionPill.textContent = cue.text;
      captionPill.classList.add('show');
    } else {
      captionPill.classList.remove('show');
    }

    // Update progress scrubber
    const globalMs = sc.globalStartMs + sceneElapsedMs;
    const pct = (globalMs / totalMs) * 100;
    scrubberFill.style.width = `${pct}%`;
    scrubberThumb.style.left = `${pct}%`;
    curTimeEl.textContent = fmtMs(globalMs);
  }

  function tick(now) {
    if (playing && !dragging) {
      const dt = Math.min(80, Math.max(0, now - lastPerf)) * speeds[speedIdx];
      lastPerf = now;
      const sc = scenes[activeIdx];

      // Sync gently to actual audio element when speaking so drift is 0
      if (
        audioTriggeredForIdx === activeIdx &&
        !audioEl.paused &&
        !audioEl.ended &&
        sceneElapsedMs >= sc.audioLeadMs
      ) {
        const audioLocalMs = sc.audioLeadMs + audioEl.currentTime * 1000;
        sceneElapsedMs = Math.abs(audioLocalMs - sceneElapsedMs) > 90 ? audioLocalMs : sceneElapsedMs + dt;
      } else {
        sceneElapsedMs += dt;
        if (audioTriggeredForIdx !== activeIdx && sceneElapsedMs >= sc.audioLeadMs && sceneElapsedMs < sc.audioLeadMs + sc.audioDurationMs) {
          startAudioAt(sceneElapsedMs);
        }
      }

      if (sceneElapsedMs >= sc.durationMs) {
        if (activeIdx < scenes.length - 1) {
          jumpToScene(activeIdx + 1, true);
        } else {
          sceneElapsedMs = sc.durationMs;
          setPlaying(false);
        }
      }
    } else {
      lastPerf = now;
    }

    updateFrame(now);
    requestAnimationFrame(tick);
  }

  // Controls wiring
  bigPlayBtn.addEventListener('click', () => setPlaying(true));
  playBtn.addEventListener('click', () => {
    if (!playing && activeIdx === scenes.length - 1 && sceneElapsedMs >= scenes[activeIdx].durationMs - 20) {
      jumpToScene(0, true);
    } else {
      setPlaying(!playing);
    }
  });
  prevBtn.addEventListener('click', () => jumpToScene(Math.max(0, activeIdx - 1), playing));
  nextBtn.addEventListener('click', () => jumpToScene(Math.min(scenes.length - 1, activeIdx + 1), playing));

  ccBtn.addEventListener('click', () => {
    showCC = !showCC;
    ccBtn.classList.toggle('active', showCC);
    captionLayer.classList.toggle('hidden', !showCC);
  });
  sfxBtn.addEventListener('click', () => {
    sfxEnabled = !sfxEnabled;
    sfxBtn.classList.toggle('active', sfxEnabled);
  });
  speedBtn.addEventListener('click', () => {
    speedIdx = (speedIdx + 1) % speeds.length;
    const sp = speeds[speedIdx];
    speedBtn.textContent = `${sp.toFixed(sp % 1 === 0 ? 1 : 2)}×`;
    audioEl.playbackRate = sp;
  });
  muteBtn.addEventListener('click', () => {
    muted = !muted;
    audioEl.muted = muted;
    volIcon.style.display = muted ? 'none' : 'block';
    muteIcon.style.display = muted ? 'block' : 'none';
  });
  fsBtn.addEventListener('click', () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  });

  // Act pills jump
  Array.from(actPills.querySelectorAll('button')).forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.jump;
      const idx = scenes.findIndex((s) => s.id === targetId);
      if (idx >= 0) jumpToScene(idx, true);
    });
  });

  // Drawer
  drawerBtn.addEventListener('click', () => drawer.classList.toggle('open'));
  closeDrawer.addEventListener('click', () => drawer.classList.remove('open'));

  // Real screenshot peek modal
  peekBtn.addEventListener('click', () => {
    const sc = scenes[activeIdx];
    if (!sc.realImages || !sc.realImages.length) return;
    peekTitle.textContent = `Ảnh thật: ${sc.title}`;
    peekSub.textContent = 'Ảnh chụp trực tiếp từ ứng dụng Omnistock đang chạy';
    peekGallery.innerHTML = sc.realImages
      .map((src) => `<img src="../public-training/${src}" alt="${sc.title}" loading="lazy" />`)
      .join('');
    peekModal.classList.add('open');
  });
  closePeek.addEventListener('click', () => peekModal.classList.remove('open'));
  peekModal.addEventListener('click', (e) => {
    if (e.target === peekModal) peekModal.classList.remove('open');
  });

  // Scrubber hover & drag
  function scrubMsFromEvent(e) {
    const rect = scrubberWrap.getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    return { frac, ms: frac * totalMs };
  }
  scrubberWrap.addEventListener('mousemove', (e) => {
    const { frac, ms } = scrubMsFromEvent(e);
    const sc = scenes.find((s) => ms >= s.globalStartMs && ms < s.globalEndMs) || scenes[scenes.length - 1];
    scrubberTooltip.textContent = `${fmtMs(ms)} · ${sc.title}`;
    scrubberTooltip.style.left = `${frac * 100}%`;
    scrubberTooltip.classList.add('show');
    if (dragging) seekGlobalMs(ms);
  });
  scrubberWrap.addEventListener('mouseleave', () => {
    if (!dragging) scrubberTooltip.classList.remove('show');
  });
  scrubberWrap.addEventListener('mousedown', (e) => {
    dragging = true;
    const { ms } = scrubMsFromEvent(e);
    seekGlobalMs(ms);
    if (!started) {
      started = true;
      startOverlay.classList.add('hidden');
    }
  });
  window.addEventListener('mouseup', () => {
    dragging = false;
    scrubberTooltip.classList.remove('show');
  });

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if (['INPUT', 'TEXTAREA'].includes(e.target?.tagName)) return;
    if (e.code === 'Space') { e.preventDefault(); setPlaying(!playing); }
    else if (e.code === 'ArrowRight') jumpToScene(Math.min(scenes.length - 1, activeIdx + 1), playing);
    else if (e.code === 'ArrowLeft') jumpToScene(Math.max(0, activeIdx - 1), playing);
    else if (e.key.toLowerCase() === 'c') ccBtn.click();
    else if (e.key.toLowerCase() === 'm') muteBtn.click();
    else if (e.key.toLowerCase() === 'f') fsBtn.click();
    else if (e.key === 'Escape') {
      drawer.classList.remove('open');
      peekModal.classList.remove('open');
    }
  });

  // Boot
  buildChrome();
  fitStage();
  mountScene(0);
  // Preview intro frame smoothly behind start overlay
  sceneElapsedMs = 3600;
  updateFrame(performance.now());
  sceneElapsedMs = 0;
  requestAnimationFrame(tick);
})();
