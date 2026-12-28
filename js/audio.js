/* ============================================================
   Audio Engine, 5-Slot Prewarm Cache, EQ, Visualizer & Ambient
   ============================================================ */

(function () {
  const audio = document.getElementById('audio-engine');

  // 5-slot lightweight prewarm cache (metadata only so bandwidth stays free)
  const prewarmCache = new Map();
  const MAX_PREWARM = 5;

  function prewarm(src) {
    if (!src || prewarmCache.has(src)) return;
    if (prewarmCache.size >= MAX_PREWARM) {
      const oldestKey = prewarmCache.keys().next().value;
      const oldEl = prewarmCache.get(oldestKey);
      if (oldEl) {
        oldEl.src = '';
      }
      prewarmCache.delete(oldestKey);
    }
    const el = document.createElement('audio');
    el.preload = 'metadata';
    el.src = src;
    prewarmCache.set(src, el);
  }

  function clearPrewarmExcept(activeSrc) {
    for (const [key, el] of prewarmCache.entries()) {
      if (key !== activeSrc) {
        el.src = '';
        prewarmCache.delete(key);
      }
    }
  }

  function preloadNextSong(song) {
    if (song && song.src) prewarm(song.src);
  }

  // Web Audio Context + 5-Band EQ + Visualizer
  let audioCtx = null;
  let analyser = null;
  let sourceNode = null;
  let filters = [];
  let ctxBypassed = false;
  let vizMode = 'bars';
  let vizRaf = null;
  let fallbackPhase = 0;

  const EQ_FREQS = [60, 230, 910, 3600, 14000];
  const EQ_LABELS = ['60Hz', '230Hz', '910Hz', '3.6k', '14k'];
  const EQ_PRESETS = {
    flat: [0, 0, 0, 0, 0],
    bass: [6, 4, 0, 0, 1],
    vocal: [-2, 1, 5, 4, 1],
    pop: [2, 3, 1, 3, 4],
    acoustic: [3, 2, 1, 3, 2],
    night: [4, 2, -1, -2, -3]
  };

  function isCrossOriginOrFile(src) {
    if (location.protocol === 'file:') return true;
    try {
      const url = new URL(src, location.href);
      return url.origin !== location.origin;
    } catch {
      return true;
    }
  }

  function ensureAudioContext() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) {
        ctxBypassed = true;
        return;
      }
      audioCtx = new Ctx();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }

    // Skip MediaElementSource on file:// or cross-origin (prevents silent WebView audio)
    if (isCrossOriginOrFile(audio.src || '')) {
      ctxBypassed = true;
      return;
    }

    if (!sourceNode) {
      try {
        sourceNode = audioCtx.createMediaElementSource(audio);
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 128;

        filters = EQ_FREQS.map((freq, idx) => {
          const biquad = audioCtx.createBiquadFilter();
          biquad.type = idx === 0 ? 'lowshelf' : idx === EQ_FREQS.length - 1 ? 'highshelf' : 'peaking';
          biquad.frequency.value = freq;
          biquad.gain.value = 0;
          return biquad;
        });

        let chain = sourceNode;
        filters.forEach((f) => {
          chain.connect(f);
          chain = f;
        });
        chain.connect(analyser);
        analyser.connect(audioCtx.destination);
        ctxBypassed = false;
      } catch {
        ctxBypassed = true;
      }
    }
  }

  function setEqGain(index, db) {
    if (filters[index]) {
      filters[index].gain.value = Number(db);
    }
  }

  function setVizMode(mode) {
    vizMode = mode;
  }

  function drawVisualizer(canvas) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const bins = new Uint8Array(48);

    function render() {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#ff2e7e';
      const accent2 = getComputedStyle(document.documentElement).getPropertyValue('--accent-2').trim() || '#ff6aa6';

      if (analyser && !ctxBypassed) {
        analyser.getByteFrequencyData(bins);
      } else {
        const active = !audio.paused && !audio.ended;
        fallbackPhase += active ? 0.09 : 0.015;
        for (let i = 0; i < bins.length; i++) {
          bins[i] = active
            ? Math.max(24, Math.floor(110 + 95 * Math.sin(fallbackPhase + i * 0.35) * Math.cos(fallbackPhase * 0.5 + i * 0.12)))
            : 18;
        }
      }

      const grad = ctx.createLinearGradient(0, h, w, 0);
      grad.addColorStop(0, accent);
      grad.addColorStop(1, accent2);
      ctx.fillStyle = grad;
      ctx.strokeStyle = accent;

      if (vizMode === 'bars') {
        const barW = (w / bins.length) * 0.72;
        const gap = w / bins.length;
        for (let i = 0; i < bins.length; i++) {
          const bh = Math.max(4, (bins[i] / 255) * (h - 14));
          ctx.fillRect(i * gap + 2, h - bh, barW, bh);
        }
      } else if (vizMode === 'wave') {
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (let i = 0; i < bins.length; i++) {
          const x = (i / (bins.length - 1)) * w;
          const y = h / 2 + ((bins[i] - 128) / 128) * (h * 0.36);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      } else {
        const avg = bins.reduce((a, b) => a + b, 0) / bins.length;
        const r = 18 + (avg / 255) * 38;
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
        ctx.fill();
      }

      vizRaf = requestAnimationFrame(render);
    }

    if (vizRaf) cancelAnimationFrame(vizRaf);
    render();
  }

  // Procedural Ambient Sound Mixer
  const ambientNodes = {};
  const AMBIENT_TRACKS = [
    { id: 'rain', label: '🌧️ Soft Rain' },
    { id: 'brown', label: '🌊 Brown Noise' },
    { id: 'ocean', label: '🏖️ Ocean Waves' },
    { id: 'vinyl', label: '💿 Vinyl Crackle' }
  ];

  function setAmbientVolume(id, vol) {
    const level = Number(vol);
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      audioCtx = new Ctx();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }

    if (!ambientNodes[id] && level > 0) {
      const bufferSize = audioCtx.sampleRate * 2;
      const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        if (id === 'brown' || id === 'ocean') {
          lastOut = (lastOut + 0.02 * white) / 1.02;
          data[i] = lastOut * 3.2;
        } else if (id === 'vinyl') {
          data[i] = Math.random() < 0.004 ? white * 0.7 : white * 0.04;
        } else {
          data[i] = white * 0.45;
        }
      }

      const src = audioCtx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const filter = audioCtx.createBiquadFilter();
      filter.type = id === 'rain' ? 'bandpass' : 'lowpass';
      filter.frequency.value = id === 'rain' ? 1200 : id === 'ocean' ? 420 : 600;

      const gain = audioCtx.createGain();
      gain.gain.value = level * 0.35;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(audioCtx.destination);
      src.start();
      ambientNodes[id] = { src, gain };
    } else if (ambientNodes[id]) {
      ambientNodes[id].gain.gain.value = level * 0.35;
    }
  }

  window.StudioAudio = {
    audio,
    prewarm,
    clearPrewarmExcept,
    preloadNextSong,
    ensureAudioContext,
    setEqGain,
    setVizMode,
    drawVisualizer,
    setAmbientVolume,
    EQ_LABELS,
    EQ_PRESETS,
    AMBIENT_TRACKS
  };
})();
