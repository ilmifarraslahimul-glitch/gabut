(function () {
  'use strict';

  /* =========================================================
     KONFIGURASI PRODUKSI (SESUAIKAN SETELAH RENDER SELESAI)
     ========================================================= */
  const CONFIG = {
    expectedDurationFallback: 120, // detik (2 menit)
    videoSources: {
      primary: 'assets/video/road-to-ptn.mp4',
      '2160p': 'assets/video/road-to-ptn-4k.mp4',
      '1080p': 'assets/video/road-to-ptn-1080p.mp4',
      '720p': 'assets/video/road-to-ptn-720p.mp4'
    },
    ambientRelativeVolume: 0.42, // Ambience mendukung musik utama tanpa mendominasi
    syncDriftThresholdSec: 0.22,
    controlsHideDelayMs: 2800
  };

  /* =========================================================
     ELEMEN DOM
     ========================================================= */
  const openingScreen = document.getElementById('opening-screen');
  const btnStart = document.getElementById('btn-start');
  const playerShell = document.getElementById('player-shell');
  const video = document.getElementById('film-video');
  const audioMain = document.getElementById('audio-main');
  const audioAmbient = document.getElementById('audio-ambient');

  const loadingIndicator = document.getElementById('loading-indicator');
  const centerFeedback = document.getElementById('center-feedback');
  const missingMediaPanel = document.getElementById('missing-media-panel');
  const btnPickVideo = document.getElementById('btn-pick-video');
  const inputPickVideo = document.getElementById('input-pick-video');
  const btnPickAudio = document.getElementById('btn-pick-audio');
  const inputPickAudio = document.getElementById('input-pick-audio');
  const btnTestTempScore = document.getElementById('btn-test-temp-score');

  const controlsOverlay = document.getElementById('controls-overlay');
  const progressContainer = document.getElementById('progress-container');
  const progressBuffered = document.getElementById('progress-buffered');
  const progressFill = document.getElementById('progress-fill');
  const progressThumb = document.getElementById('progress-thumb');
  const progressTooltip = document.getElementById('progress-tooltip');

  const btnPlay = document.getElementById('btn-play');
  const iconPlay = btnPlay.querySelector('.icon-play');
  const iconPause = btnPlay.querySelector('.icon-pause');
  const btnReplay = document.getElementById('btn-replay');
  const btnMute = document.getElementById('btn-mute');
  const iconVolOn = btnMute.querySelector('.icon-vol-on');
  const iconVolOff = btnMute.querySelector('.icon-vol-off');
  const volumeSlider = document.getElementById('volume-slider');
  const timeCurrent = document.getElementById('time-current');
  const timeDuration = document.getElementById('time-duration');

  const audioStatusPill = document.getElementById('audio-status-pill');
  const btnAudioMenu = document.getElementById('btn-audio-menu');
  const audioMenuPopover = document.getElementById('audio-menu-popover');
  const btnQualityMenu = document.getElementById('btn-quality-menu');
  const qualityMenuPopover = document.getElementById('quality-menu-popover');
  const qualityLabel = document.getElementById('quality-label');
  const btnFullscreen = document.getElementById('btn-fullscreen');
  const iconFsEnter = btnFullscreen.querySelector('.icon-fs-enter');
  const iconFsExit = btnFullscreen.querySelector('.icon-fs-exit');

  const endingScreen = document.getElementById('ending-screen');
  const btnReplayEnd = document.getElementById('btn-replay-end');
  const statusToast = document.getElementById('status-toast');

  /* =========================================================
     INSTRUMENTAL ORISINAL SEMENTARA (WEB AUDIO API)
     Catatan: Progresi orisinal (D mayor / B minor) sebagai
     pengganti sementara apabila gadjah-mada-muda.mp3 belum
     dimasukkan ke folder assets/audio/. BUKAN rekonstruksi
     melodi lagu "Gadjah Mada Muda".
     ========================================================= */
  class OriginalTempScoreEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.isRunning = false;
      this.schedulerTimer = null;
      this.virtualTime = 0;
      this.nextNoteIndex = 0;
      this.volume = 0.9;
      this.muted = false;

      // Motif arpeggio piano orisinal berdurasi 4 detik per loop dengan dinamika bertahap 0-120s
      this.chordProgression = [
        [293.66, 369.99, 440.00, 587.33], // Dadd9 atmosphere
        [246.94, 293.66, 369.99, 493.88], // Bm7
        [196.00, 246.94, 293.66, 440.00], // Gmaj9
        [220.00, 277.18, 329.63, 440.00]  // A
      ];
    }

    init() {
      if (this.ctx) return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume * 0.45;
      this.masterGain.connect(this.ctx.destination);
    }

    setVolume(vol, muted) {
      this.volume = vol;
      this.muted = muted;
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(
          muted ? 0 : vol * 0.45,
          this.ctx.currentTime,
          0.06
        );
      }
    }

    getEnergyByTime(sec) {
      if (sec < 15) return 0.35;      // Scene 1: Tenang & lembut
      if (sec < 40) return 0.55;      // Scene 2: Perjuangan emosional
      if (sec < 65) return 0.78;      // Scene 3: Energi meningkat
      if (sec < 90) return 0.92;      // Scene 4: Kampus megah
      if (sec < 110) return 1.0;      // Scene 5: Klimaks
      return 0.48;                    // Scene 6: Resolusi & fade out
    }

    triggerTone(freq, duration, gainLevel, type = 'triangle') {
      if (!this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const env = this.ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1450, now);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(gainLevel, now + 0.08);
      env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(filter);
      filter.connect(env);
      env.connect(this.masterGain);

      osc.start(now);
      osc.stop(now + duration + 0.05);
    }

    start(startSec = 0) {
      this.init();
      if (!this.ctx) return;
      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      this.stop();
      this.virtualTime = startSec;
      this.isRunning = true;

      this.schedulerTimer = setInterval(() => {
        if (!this.isRunning) return;
        const step = this.nextNoteIndex % 16;
        const chordIdx = Math.floor(step / 4);
        const noteIdx = step % 4;
        const chord = this.chordProgression[chordIdx];
        const energy = this.getEnergyByTime(this.virtualTime);

        // Nada piano lembut
        this.triggerTone(chord[noteIdx], 1.6, 0.14 * energy, 'triangle');

        // Pad hangat setiap awal bar
        if (noteIdx === 0) {
          this.triggerTone(chord[0] / 2, 3.6, 0.16 * energy, 'sine');
          if (energy > 0.7) {
            this.triggerTone(chord[2], 3.2, 0.09 * energy, 'sine');
          }
        }

        this.nextNoteIndex += 1;
        this.virtualTime += 0.65;
      }, 650);
    }

    seek(sec) {
      this.virtualTime = sec;
      this.nextNoteIndex = Math.floor(sec / 0.65) % 16;
    }

    stop() {
      this.isRunning = false;
      if (this.schedulerTimer) {
        clearInterval(this.schedulerTimer);
        this.schedulerTimer = null;
      }
    }
  }

  const tempScore = new OriginalTempScoreEngine();

  /* =========================================================
     STATE PEMUTAR
     ========================================================= */
  const state = {
    started: false,
    videoAvailable: false,
    videoError: false,
    externalMainAvailable: false,
    externalAmbientAvailable: false,
    audioMode: 'auto', // 'auto' | 'external' | 'video' | 'temp-score'
    activeQuality: 'primary',
    isScrubbing: false,
    hideControlsTimer: null,
    toastTimer: null,
    tempScoreSimTimer: null,
    tempScoreSimTime: 0,
    isPlayingTempOnly: false,
    objectUrls: []
  };

  /* =========================================================
     UTILITAS
     ========================================================= */
  function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
    const total = Math.floor(seconds);
    const mins = Math.floor(total / 60);
    const secs = total % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function showToast(message) {
    statusToast.textContent = message;
    statusToast.classList.remove('hidden');
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => {
      statusToast.classList.add('hidden');
    }, 3200);
  }

  function showCenterFeedback(isPlaying) {
    centerFeedback.innerHTML = isPlaying
      ? '<svg viewBox="0 0 24 24" width="30" height="30" fill="currentColor"><path d="M8 5v14l11-7z"></path></svg>'
      : '<svg viewBox="0 0 24 24" width="30" height="30" fill="currentColor"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"></path></svg>';
    centerFeedback.classList.remove('animate');
    void centerFeedback.offsetWidth;
    centerFeedback.classList.add('animate');
  }

  function hasVideoAudioTrack() {
    if (typeof video.mozHasAudio === 'boolean') return video.mozHasAudio;
    if (typeof video.webkitAudioDecodedByteCount === 'number' && video.webkitAudioDecodedByteCount > 0) return true;
    if (video.audioTracks && video.audioTracks.length > 0) return true;
    return false;
  }

  function resolveAudioStrategy() {
    if (state.audioMode === 'external') {
      return state.externalMainAvailable ? 'external' : 'temp-score';
    }
    if (state.audioMode === 'video') {
      return 'video';
    }
    if (state.audioMode === 'temp-score') {
      return 'temp-score';
    }
    // Mode 'auto'
    if (state.externalMainAvailable) return 'external';
    if (hasVideoAudioTrack()) return 'video';
    return 'temp-score';
  }

  function updateAudioStatusLabel() {
    const strategy = resolveAudioStrategy();
    if (strategy === 'external') {
      audioStatusPill.textContent = state.externalAmbientAvailable
        ? 'Audio: Gadjah Mada Muda + Ambience'
        : 'Audio: Gadjah Mada Muda (.mp3)';
    } else if (strategy === 'video') {
      audioStatusPill.textContent = 'Audio: Stereo Bawaan Video';
    } else {
      audioStatusPill.textContent = 'Audio: Skor Orisinal Sementara';
    }
  }

  function applyVolumeAndMute() {
    const vol = Number(volumeSlider.value);
    const muted = video.muted || vol === 0;

    const strategy = resolveAudioStrategy();
    video.volume = vol;
    video.muted = muted || strategy === 'external';

    audioMain.volume = vol;
    audioMain.muted = muted || strategy !== 'external';

    audioAmbient.volume = vol * CONFIG.ambientRelativeVolume;
    audioAmbient.muted = muted || (strategy === 'video');

    tempScore.setVolume(vol, muted || strategy !== 'temp-score');

    iconVolOn.classList.toggle('hidden', muted);
    iconVolOff.classList.toggle('hidden', !muted);
  }

  /* =========================================================
     SINKRONISASI PLAYBACK VIDEO & AUDIO
     ========================================================= */
  function syncExternalAudioTime(force = false) {
    const targetTime = video.currentTime;
    if (state.externalMainAvailable) {
      const drift = Math.abs(audioMain.currentTime - targetTime);
      if (force || drift > CONFIG.syncDriftThresholdSec) {
        audioMain.currentTime = targetTime;
      }
    }
    if (state.externalAmbientAvailable) {
      const driftAmb = Math.abs(audioAmbient.currentTime - targetTime);
      if (force || driftAmb > CONFIG.syncDriftThresholdSec) {
        audioAmbient.currentTime = targetTime;
      }
    }
    if (resolveAudioStrategy() === 'temp-score') {
      tempScore.seek(targetTime);
    }
  }

  async function playAllMedia() {
    endingScreen.classList.add('hidden');
    state.started = true;

    if (!state.videoAvailable && state.videoError) {
      missingMediaPanel.classList.remove('hidden');
      return;
    }

    const strategy = resolveAudioStrategy();
    applyVolumeAndMute();
    updateAudioStatusLabel();

    try {
      await video.play();
    } catch (err) {
      showToast('Klik tombol Play untuk memulai video.');
    }

    syncExternalAudioTime(true);

    if (strategy === 'external') {
      tempScore.stop();
      if (state.externalMainAvailable) {
        audioMain.play().catch(() => {});
      }
      if (state.externalAmbientAvailable) {
        audioAmbient.play().catch(() => {});
      }
    } else if (strategy === 'temp-score') {
      audioMain.pause();
      if (state.externalAmbientAvailable) {
        audioAmbient.play().catch(() => {});
      }
      tempScore.start(video.currentTime || 0);
    } else {
      audioMain.pause();
      audioAmbient.pause();
      tempScore.stop();
    }

    updatePlayIcons(true);
    scheduleHideControls();
  }

  function pauseAllMedia() {
    video.pause();
    audioMain.pause();
    audioAmbient.pause();
    tempScore.stop();
    stopTempOnlySimulation();
    updatePlayIcons(false);
    showControls();
  }

  function togglePlayPause() {
    if (state.isPlayingTempOnly) {
      pauseAllMedia();
      return;
    }
    if (!state.videoAvailable && state.videoError) {
      missingMediaPanel.classList.remove('hidden');
      return;
    }
    if (video.paused || video.ended) {
      playAllMedia();
      showCenterFeedback(true);
    } else {
      pauseAllMedia();
      showCenterFeedback(false);
    }
  }

  function replayFromStart() {
    endingScreen.classList.add('hidden');
    stopTempOnlySimulation();
    if (state.videoAvailable) {
      video.currentTime = 0;
      syncExternalAudioTime(true);
      playAllMedia();
    } else {
      missingMediaPanel.classList.remove('hidden');
    }
  }

  function updatePlayIcons(isPlaying) {
    iconPlay.classList.toggle('hidden', isPlaying);
    iconPause.classList.toggle('hidden', !isPlaying);
  }

  /* =========================================================
     PROGRESS BAR & AUTO-HIDE KONTROL
     ========================================================= */
  function updateProgressUI(current, total) {
    const safeTotal = total > 0 ? total : CONFIG.expectedDurationFallback;
    const pct = Math.max(0, Math.min(100, (current / safeTotal) * 100));
    progressFill.style.width = `${pct}%`;
    progressThumb.style.left = `${pct}%`;
    timeCurrent.textContent = formatTime(current);
    timeDuration.textContent = formatTime(safeTotal);
    progressContainer.setAttribute('aria-valuemax', String(Math.floor(safeTotal)));
    progressContainer.setAttribute('aria-valuenow', String(Math.floor(current)));
  }

  function updateBufferedUI() {
    if (!video.duration || video.buffered.length === 0) return;
    const end = video.buffered.end(video.buffered.length - 1);
    const pct = Math.min(100, (end / video.duration) * 100);
    progressBuffered.style.width = `${pct}%`;
  }

  function showControls() {
    playerShell.classList.remove('controls-hidden');
    clearTimeout(state.hideControlsTimer);
    if ((!video.paused || state.isPlayingTempOnly) && !isAnyPopoverOpen()) {
      scheduleHideControls();
    }
  }

  function scheduleHideControls() {
    clearTimeout(state.hideControlsTimer);
    state.hideControlsTimer = setTimeout(() => {
      if ((!video.paused || state.isPlayingTempOnly) && !state.isScrubbing && !isAnyPopoverOpen()) {
        playerShell.classList.add('controls-hidden');
      }
    }, CONFIG.controlsHideDelayMs);
  }

  function isAnyPopoverOpen() {
    return !audioMenuPopover.classList.contains('hidden') || !qualityMenuPopover.classList.contains('hidden');
  }

  function closeAllPopovers() {
    audioMenuPopover.classList.add('hidden');
    qualityMenuPopover.classList.add('hidden');
    btnAudioMenu.setAttribute('aria-expanded', 'false');
    btnQualityMenu.setAttribute('aria-expanded', 'false');
  }

  /* =========================================================
     MODE UJI SKOR SEMENTARA (SAAT FILE MP4 BELUM ADA)
     ========================================================= */
  function stopTempOnlySimulation() {
    clearInterval(state.tempScoreSimTimer);
    state.tempScoreSimTimer = null;
    state.isPlayingTempOnly = false;
  }

  function startTempScorePreviewOnly() {
    missingMediaPanel.classList.add('hidden');
    stopTempOnlySimulation();
    state.audioMode = 'temp-score';
    state.isPlayingTempOnly = true;
    state.tempScoreSimTime = 0;

    updateAudioStatusLabel();
    applyVolumeAndMute();
    tempScore.start(0);
    updatePlayIcons(true);
    showToast('Memutar Skor Orisinal Sementara (File video .mp4 belum terpasang).');

    state.tempScoreSimTimer = setInterval(() => {
      state.tempScoreSimTime += 0.5;
      updateProgressUI(state.tempScoreSimTime, CONFIG.expectedDurationFallback);
      if (state.tempScoreSimTime >= CONFIG.expectedDurationFallback) {
        stopTempOnlySimulation();
        tempScore.stop();
        updatePlayIcons(false);
        endingScreen.classList.remove('hidden');
      }
    }, 500);
  }

  /* =========================================================
     FULLSCREEN & KUALITAS VIDEO
     ========================================================= */
  function toggleFullscreen() {
    const doc = document;
    const isFs = Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
    if (!isFs) {
      const target = playerShell;
      if (target.requestFullscreen) target.requestFullscreen();
      else if (target.webkitRequestFullscreen) target.webkitRequestFullscreen();
    } else {
      if (doc.exitFullscreen) doc.exitFullscreen();
      else if (doc.webkitExitFullscreen) doc.webkitExitFullscreen();
    }
  }

  function handleFullscreenChange() {
    const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    iconFsEnter.classList.toggle('hidden', isFs);
    iconFsExit.classList.toggle('hidden', !isFs);
  }

  function switchVideoQuality(qualityKey) {
    const targetSrc = CONFIG.videoSources[qualityKey];
    if (!targetSrc || qualityKey === state.activeQuality) {
      closeAllPopovers();
      return;
    }

    const prevTime = video.currentTime || 0;
    const wasPlaying = !video.paused && !video.ended;
    const prevSrc = video.currentSrc || CONFIG.videoSources.primary;

    loadingIndicator.classList.remove('hidden');

    const onTempError = () => {
      video.removeEventListener('error', onTempError);
      video.removeEventListener('loadedmetadata', onTempSuccess);
      loadingIndicator.classList.add('hidden');
      showToast(`File resolusi ${qualityKey} belum tersedia. Menggunakan video utama.`);
      video.src = prevSrc;
      video.currentTime = prevTime;
      if (wasPlaying) playAllMedia();
    };

    const onTempSuccess = () => {
      video.removeEventListener('error', onTempError);
      video.removeEventListener('loadedmetadata', onTempSuccess);
      state.activeQuality = qualityKey;
      qualityLabel.textContent = qualityKey === 'primary' ? '4K / HD' : qualityKey.toUpperCase();
      video.currentTime = prevTime;
      loadingIndicator.classList.add('hidden');
      if (wasPlaying) playAllMedia();
      showToast(`Kualitas diubah ke ${qualityLabel.textContent}`);
    };

    video.addEventListener('error', onTempError, { once: true });
    video.addEventListener('loadedmetadata', onTempSuccess, { once: true });
    video.src = targetSrc;
    video.load();
    closeAllPopovers();
  }

  /* =========================================================
     EVENT LISTENERS MEDIA
     ========================================================= */
  video.addEventListener('loadedmetadata', () => {
    state.videoAvailable = true;
    state.videoError = false;
    missingMediaPanel.classList.add('hidden');
    loadingIndicator.classList.add('hidden');
    updateProgressUI(video.currentTime, video.duration);
    updateAudioStatusLabel();
    applyVolumeAndMute();
  });

  video.addEventListener('waiting', () => {
    if (state.started) loadingIndicator.classList.remove('hidden');
    audioMain.pause();
    audioAmbient.pause();
    tempScore.stop();
  });

  video.addEventListener('playing', () => {
    loadingIndicator.classList.add('hidden');
    updateAudioStatusLabel();
    applyVolumeAndMute();
    if (resolveAudioStrategy() === 'external') {
      syncExternalAudioTime(true);
      if (state.externalMainAvailable) audioMain.play().catch(() => {});
      if (state.externalAmbientAvailable) audioAmbient.play().catch(() => {});
    } else if (resolveAudioStrategy() === 'temp-score' && !tempScore.isRunning) {
      tempScore.start(video.currentTime);
    }
  });

  video.addEventListener('timeupdate', () => {
    if (state.isScrubbing) return;
    updateProgressUI(video.currentTime, video.duration);
    updateBufferedUI();
    if (!video.paused && resolveAudioStrategy() === 'external') {
      syncExternalAudioTime(false);
    }
  });

  video.addEventListener('progress', updateBufferedUI);

  video.addEventListener('ended', () => {
    audioMain.pause();
    audioAmbient.pause();
    tempScore.stop();
    updatePlayIcons(false);
    showControls();
    endingScreen.classList.remove('hidden');
  });

  video.addEventListener('error', () => {
    state.videoAvailable = false;
    state.videoError = true;
    loadingIndicator.classList.add('hidden');
    if (state.started) {
      missingMediaPanel.classList.remove('hidden');
    }
  });

  audioMain.addEventListener('canplaythrough', () => {
    state.externalMainAvailable = true;
    updateAudioStatusLabel();
    applyVolumeAndMute();
  });

  audioMain.addEventListener('error', () => {
    state.externalMainAvailable = false;
    updateAudioStatusLabel();
    applyVolumeAndMute();
  });

  audioAmbient.addEventListener('canplaythrough', () => {
    state.externalAmbientAvailable = true;
    updateAudioStatusLabel();
    applyVolumeAndMute();
  });

  audioAmbient.addEventListener('error', () => {
    state.externalAmbientAvailable = false;
  });

  /* =========================================================
     EVENT LISTENERS INTERAKSI PENGGUNA
     ========================================================= */
  btnStart.addEventListener('click', () => {
    openingScreen.classList.add('is-fading-out');
    state.started = true;
    setTimeout(() => {
      openingScreen.classList.add('hidden');
    }, 900);
    playAllMedia();
  });

  btnPlay.addEventListener('click', togglePlayPause);
  btnReplay.addEventListener('click', replayFromStart);
  btnReplayEnd.addEventListener('click', replayFromStart);

  video.addEventListener('click', () => {
    if (isAnyPopoverOpen()) {
      closeAllPopovers();
      return;
    }
    togglePlayPause();
  });

  video.addEventListener('dblclick', toggleFullscreen);

  btnMute.addEventListener('click', () => {
    const nextMuted = !(video.muted && audioMain.muted);
    if (!nextMuted && Number(volumeSlider.value) === 0) {
      volumeSlider.value = '0.8';
    }
    video.muted = nextMuted;
    audioMain.muted = nextMuted;
    applyVolumeAndMute();
    showControls();
  });

  volumeSlider.addEventListener('input', () => {
    video.muted = false;
    applyVolumeAndMute();
    showControls();
  });

  // Scrubbing Progress Bar
  function getTimeFromPointer(clientX) {
    const rect = progressContainer.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const total = video.duration > 0 ? video.duration : CONFIG.expectedDurationFallback;
    return { ratio, time: ratio * total, total };
  }

  progressContainer.addEventListener('pointerdown', (e) => {
    if (!state.videoAvailable) return;
    state.isScrubbing = true;
    progressContainer.classList.add('is-scrubbing');
    progressContainer.setPointerCapture(e.pointerId);
    const { time, total } = getTimeFromPointer(e.clientX);
    updateProgressUI(time, total);
  });

  progressContainer.addEventListener('pointermove', (e) => {
    const { ratio, time, total } = getTimeFromPointer(e.clientX);
    progressTooltip.style.left = `${ratio * 100}%`;
    progressTooltip.textContent = formatTime(time);
    if (state.isScrubbing && state.videoAvailable) {
      updateProgressUI(time, total);
    }
  });

  progressContainer.addEventListener('pointerup', (e) => {
    if (!state.isScrubbing) return;
    state.isScrubbing = false;
    progressContainer.classList.remove('is-scrubbing');
    const { time } = getTimeFromPointer(e.clientX);
    video.currentTime = time;
    syncExternalAudioTime(true);
    scheduleHideControls();
  });

  // Popovers Audio & Kualitas
  btnAudioMenu.addEventListener('click', (e) => {
    e.stopPropagation();
    const willOpen = audioMenuPopover.classList.contains('hidden');
    closeAllPopovers();
    if (willOpen) {
      audioMenuPopover.classList.remove('hidden');
      btnAudioMenu.setAttribute('aria-expanded', 'true');
      showControls();
    }
  });

  btnQualityMenu.addEventListener('click', (e) => {
    e.stopPropagation();
    const willOpen = qualityMenuPopover.classList.contains('hidden');
    closeAllPopovers();
    if (willOpen) {
      qualityMenuPopover.classList.remove('hidden');
      btnQualityMenu.setAttribute('aria-expanded', 'true');
      showControls();
    }
  });

  audioMenuPopover.addEventListener('click', (e) => {
    const option = e.target.closest('.menu-option');
    if (!option) return;
    const mode = option.dataset.audioMode;
    state.audioMode = mode;

    audioMenuPopover.querySelectorAll('.menu-option').forEach((btn) => btn.classList.remove('active'));
    option.classList.add('active');

    updateAudioStatusLabel();
    applyVolumeAndMute();

    if (!video.paused) {
      const strategy = resolveAudioStrategy();
      if (strategy === 'external') {
        tempScore.stop();
        syncExternalAudioTime(true);
        if (state.externalMainAvailable) audioMain.play().catch(() => {});
      } else if (strategy === 'temp-score') {
        audioMain.pause();
        tempScore.start(video.currentTime);
      } else {
        audioMain.pause();
        tempScore.stop();
      }
    }
    closeAllPopovers();
  });

  qualityMenuPopover.addEventListener('click', (e) => {
    const option = e.target.closest('.menu-option');
    if (!option) return;
    qualityMenuPopover.querySelectorAll('.menu-option').forEach((btn) => btn.classList.remove('active'));
    option.classList.add('active');
    switchVideoQuality(option.dataset.quality);
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.popover-wrapper')) {
      closeAllPopovers();
    }
  });

  btnFullscreen.addEventListener('click', toggleFullscreen);
  document.addEventListener('fullscreenchange', handleFullscreenChange);
  document.addEventListener('webkitfullscreenchange', handleFullscreenChange);

  // Auto-hide mouse listener
  playerShell.addEventListener('pointermove', showControls);
  playerShell.addEventListener('touchstart', showControls, { passive: true });
  controlsOverlay.addEventListener('mouseenter', showControls);

  // Local File Picker Fallback (Saat Testing Sebelum Render Dipindahkan ke Folder assets/)
  btnPickVideo.addEventListener('click', () => inputPickVideo.click());
  inputPickVideo.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    state.objectUrls.push(url);
    state.videoError = false;
    stopTempOnlySimulation();
    video.src = url;
    video.load();
    missingMediaPanel.classList.add('hidden');
    playAllMedia();
  });

  btnPickAudio.addEventListener('click', () => inputPickAudio.click());
  inputPickAudio.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    state.objectUrls.push(url);
    state.externalMainAvailable = true;
    audioMain.src = url;
    audioMain.load();
    showToast(`Audio dimuat: ${file.name}`);
    updateAudioStatusLabel();
    applyVolumeAndMute();
  });

  btnTestTempScore.addEventListener('click', startTempScorePreviewOnly);

  // Keyboard Shortcuts
  document.addEventListener('keydown', (e) => {
    if (!state.started) {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        btnStart.click();
      }
      return;
    }

    if (e.target.tagName === 'INPUT' && e.target.type !== 'range') return;

    switch (e.code) {
      case 'Space':
      case 'KeyK':
        e.preventDefault();
        togglePlayPause();
        break;
      case 'KeyM':
        e.preventDefault();
        btnMute.click();
        break;
      case 'KeyF':
        e.preventDefault();
        toggleFullscreen();
        break;
      case 'KeyR':
        e.preventDefault();
        replayFromStart();
        break;
      case 'ArrowLeft':
      case 'KeyJ':
        if (state.videoAvailable) {
          e.preventDefault();
          video.currentTime = Math.max(0, video.currentTime - 5);
          syncExternalAudioTime(true);
          showControls();
        }
        break;
      case 'ArrowRight':
      case 'KeyL':
        if (state.videoAvailable) {
          e.preventDefault();
          video.currentTime = Math.min(video.duration || 120, video.currentTime + 5);
          syncExternalAudioTime(true);
          showControls();
        }
        break;
      case 'ArrowUp':
        e.preventDefault();
        volumeSlider.value = String(Math.min(1, Number(volumeSlider.value) + 0.1));
        video.muted = false;
        applyVolumeAndMute();
        showControls();
        break;
      case 'ArrowDown':
        e.preventDefault();
        volumeSlider.value = String(Math.max(0, Number(volumeSlider.value) - 0.1));
        applyVolumeAndMute();
        showControls();
        break;
    }
  });

  window.addEventListener('beforeunload', () => {
    tempScore.stop();
    stopTempOnlySimulation();
    state.objectUrls.forEach((url) => URL.revokeObjectURL(url));
  });
})();
