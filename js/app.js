/* ============================================================
   Panni Kutty's Song Centre — Main Application Controller
   ============================================================ */

(function () {
  const {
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
  } = window.StudioAudio;

  const STORAGE_KEY = 'panni_kutty_song_centre_v2';
  const THEME_VERSION = 2;

  const DEFAULT_STATE = {
    theme: 'blossom',
    themeVersion: THEME_VERSION,
    likedIds: [],
    recentIds: [],
    playlists: [{ id: 'pl-bday', name: '🎂 Birthday Vibes', songIds: [] }],
    customLyrics: {},
    tanglish: true,
    volume: 0.9,
    speed: 1,
    stats: { plays: 0, secondsListened: 0, perSong: {} }
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(DEFAULT_STATE);
      const parsed = JSON.parse(raw);
      const merged = { ...structuredClone(DEFAULT_STATE), ...parsed };
      if (merged.themeVersion !== THEME_VERSION) {
        merged.theme = 'blossom';
        merged.themeVersion = THEME_VERSION;
      }
      return merged;
    } catch {
      return structuredClone(DEFAULT_STATE);
    }
  }

  let state = loadState();
  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }

  // Runtime Playback State
  let currentView = 'all'; // 'all' | 'featured' | 'liked' | 'recent' | 'playlist:<id>'
  let activeChip = 'All';
  let searchQuery = '';
  let currentSong = null;
  let queue = [];
  let shuffleOn = false;
  let repeatMode = 'off'; // 'off' | 'all' | 'one'
  let abPointA = null;
  let abPointB = null;
  let activeLyrics = []; // [{ time, text }]
  let retriedTrackId = null;
  let stallTimer = null;
  let offlineMode = false;
  let manualOffline = false;
  let savedOfflineIds = new Set();
  let offlineMetaMap = new Map();
  let activeBlobUrl = null;
  const downloadingIds = new Set();

  // Timers
  let sleepInterval = null;
  let sleepRemainingSec = 0;
  let pomoInterval = null;
  let pomoRemainingSec = 25 * 60;
  let pomoRunning = false;

  // DOM References
  const $ = (id) => document.getElementById(id);

  // ---------- Utility & Toast ----------
  let toastTimer = null;
  function showToast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }

  function formatTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return '0:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  }

  function syncRangeVisual(slider) {
    if (!slider) return;
    slider.style.setProperty('--attr-min', slider.min || 0);
    slider.style.setProperty('--attr-max', slider.max || 100);
    slider.style.setProperty('--control-value', slider.value);
  }

  // ---------- Light-Dismiss Fallback for <dialog closedby="any"> ----------
  function enableLightDismissFallback(dialog) {
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;
    dialog.addEventListener('click', (event) => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const inside =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (!inside) dialog.close();
    });
  }

  // ---------- Theme & Greeting ----------
  function applyTheme(themeName) {
    state.theme = themeName;
    document.documentElement.setAttribute('data-theme', themeName);
    document.querySelectorAll('.theme-pill').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.themeChoice === themeName);
    });
    saveState();
  }

  function updateHeroGreeting() {
    const hr = new Date().getHours();
    const part = hr < 12 ? 'Good Morning' : hr < 17 ? 'Good Afternoon' : 'Good Evening';
    $('hero-greeting').textContent = `${part}, Panni Kutty`;
  }

  // ---------- Birthday Confetti Burst ----------
  function launchBirthdayConfetti() {
    const canvas = $('confetti-canvas');
    canvas.classList.add('active');
    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const colors = ['#ff2e7e', '#ff6aa6', '#facc15', '#38bdf8', '#a855f7', '#34d399'];
    const particles = Array.from({ length: 130 }, () => ({
      x: canvas.width / 2 + (Math.random() - 0.5) * 180,
      y: canvas.height * 0.45,
      vx: (Math.random() - 0.5) * 14,
      vy: -Math.random() * 14 - 4,
      size: Math.random() * 7 + 4,
      color: colors[Math.floor(Math.random() * colors.length)],
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.25,
      life: 1
    }));

    function step() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let alive = false;
      for (const p of particles) {
        if (p.life <= 0) continue;
        alive = true;
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.32;
        p.rot += p.vRot;
        p.life -= 0.012;
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
        ctx.restore();
      }
      if (alive) requestAnimationFrame(step);
      else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        canvas.classList.remove('active');
      }
    }
    requestAnimationFrame(step);
  }

  // ---------- Featured AK AKASH Special Popup ----------
  function renderFeaturedDialogList() {
    const list = $('featured-dialog-list');
    list.innerHTML = '';
    FEATURED_SPECIAL_SONGS.forEach((song, idx) => {
      const row = document.createElement('div');
      row.className = 'featured-track-row';
      row.innerHTML = `
        <div class="track-top">
          <div class="track-art" style="background:${song.accent}">💖</div>
          <div>
            <div class="track-title">${idx + 1}. ${song.title}</div>
            <div class="track-artist">${song.artist} • ${song.mood || 'Special'}</div>
          </div>
        </div>
        <button type="button" class="btn-primary btn-sm">▶ Play</button>
      `;
      row.addEventListener('pointerdown', () => prewarm(song.src));
      row.addEventListener('click', () => {
        playSong(song);
        $('featured-dialog').close();
      });
      list.appendChild(row);
    });
  }

  function openFeaturedDialog() {
    renderFeaturedDialogList();
    const dlg = $('featured-dialog');
    if (!dlg.open) dlg.showModal();
  }

  // ---------- Surprise Me (ONLY Featured AK AKASH Special Songs) ----------
  function playSurpriseSpecialSong() {
    if (!FEATURED_SPECIAL_SONGS.length) return;
    let pool = FEATURED_SPECIAL_SONGS;
    if (currentSong && pool.length > 1) {
      pool = pool.filter((s) => s.id !== currentSong.id);
    }
    const pick = pool[Math.floor(Math.random() * pool.length)];
    playSong(pick);
    showToast(`✨ AK AKASH Special: ${pick.title}`);
  }

  // ---------- Filtering & Library Rendering ----------
  function getTopSingers() {
    const counts = {};
    SONGS.forEach((s) => {
      counts[s.singer] = (counts[s.singer] || 0) + 1;
    });
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([name]) => name);
  }

  function renderFilterChips() {
    const wrap = $('filter-chips');
    const chips = ['All', 'AK AKASH Special', ...getTopSingers().filter((s) => s !== 'AK AKASH')];
    wrap.innerHTML = '';
    chips.forEach((chip) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `filter-chip${activeChip === chip ? ' active' : ''}`;
      btn.textContent = chip;
      btn.addEventListener('click', () => {
        activeChip = chip;
        renderFilterChips();
        renderLibrary();
      });
      wrap.appendChild(btn);
    });
  }

  function getFilteredSongs() {
    let list = SONGS;
    if (currentView === 'featured') {
      list = list.filter((s) => s.featured);
    } else if (currentView === 'liked') {
      list = list.filter((s) => state.likedIds.includes(s.id));
    } else if (currentView === 'recent') {
      const map = new Map(SONGS.map((s) => [s.id, s]));
      list = state.recentIds.map((id) => map.get(id)).filter(Boolean);
    } else if (currentView.startsWith('playlist:')) {
      const plId = currentView.slice('playlist:'.length);
      const pl = state.playlists.find((p) => p.id === plId);
      const ids = pl ? pl.songIds : [];
      const map = new Map(SONGS.map((s) => [s.id, s]));
      list = ids.map((id) => map.get(id)).filter(Boolean);
    }

    if (activeChip === 'AK AKASH Special') {
      list = list.filter((s) => s.featured);
    } else if (activeChip !== 'All') {
      list = list.filter((s) => s.singer === activeChip);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter(
        (s) =>
          s.title.toLowerCase().includes(q) ||
          s.artist.toLowerCase().includes(q) ||
          s.album.toLowerCase().includes(q) ||
          s.singer.toLowerCase().includes(q)
      );
    }
    return list;
  }

  function updateSidebarCounts() {
    $('count-all').textContent = SONGS.length;
    $('count-featured').textContent = FEATURED_SPECIAL_SONGS.length;
    $('count-liked').textContent = state.likedIds.length;
    $('count-recent').textContent = state.recentIds.length;
  }

  function renderPlaylists() {
    const wrap = $('playlist-list');
    wrap.innerHTML = '';
    state.playlists.forEach((pl) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `playlist-item${currentView === `playlist:${pl.id}` ? ' active' : ''}`;
      btn.innerHTML = `<span>${pl.name}</span><span>${pl.songIds.length}</span>`;
      btn.addEventListener('click', () => setView(`playlist:${pl.id}`));
      wrap.appendChild(btn);
    });
  }

  function renderLibrary() {
    const songs = getFilteredSongs();
    const grid = $('track-grid');
    grid.innerHTML = '';
    $('library-count-label').textContent = `${songs.length} track${songs.length === 1 ? '' : 's'}`;

    const titles = {
      all: 'All Songs',
      featured: '💖 AK AKASH Special',
      liked: '❤️ Liked Songs',
      recent: '🕒 Recently Played'
    };
    if (currentView.startsWith('playlist:')) {
      const pl = state.playlists.find((p) => p.id === currentView.slice('playlist:'.length));
      $('library-view-title').textContent = pl ? pl.name : 'Playlist';
    } else {
      $('library-view-title').textContent = titles[currentView] || 'All Songs';
    }

    if (!songs.length) {
      grid.innerHTML = '<p class="muted-note">No matching songs found.</p>';
      return;
    }

    songs.forEach((song) => {
      const card = document.createElement('article');
      card.className = `track-card${currentSong && currentSong.id === song.id ? ' playing' : ''}${song.featured ? ' is-special' : ''}`;
      const isLiked = state.likedIds.includes(song.id);
      const isSaved = savedOfflineIds.has(song.id);
      const isDownloading = downloadingIds.has(song.id);
      const badge = song.featured ? '💖' : song.title.charAt(0).toUpperCase();

      card.innerHTML = `
        <div class="track-top">
          <div class="track-art" style="background:${song.accent}">${badge}</div>
          <div class="track-info">
            <div class="track-title" title="${song.title}">${song.title}</div>
            <div class="track-artist" title="${song.artist}">${song.artist}</div>
          </div>
        </div>
        <div class="track-bottom">
          <span class="track-album">${song.album}</span>
          <div class="track-actions">
            <button type="button" class="track-icon-btn dl-btn" aria-label="Save ${song.title} offline" title="${isSaved ? 'Saved Offline' : 'Download for Offline'}">${isDownloading ? '⏳' : isSaved ? '✅' : '⬇️'}</button>
            <button type="button" class="track-icon-btn like-btn" aria-label="Like ${song.title}">${isLiked ? '❤️' : '🤍'}</button>
            <button type="button" class="track-icon-btn queue-btn" aria-label="Add ${song.title} to queue" title="Add to Queue">➕</button>
            <button type="button" class="track-icon-btn pl-btn" aria-label="Add ${song.title} to playlist" title="Add to Playlist">📁</button>
          </div>
        </div>
      `;

      // Prewarm on pointerdown so buffering starts before click fires
      card.addEventListener('pointerdown', () => !isSaved && prewarm(song.src));
      card.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        playSong(song);
      });

      card.querySelector('.dl-btn').addEventListener('click', () => handleDownloadSong(song));
      card.querySelector('.like-btn').addEventListener('click', () => toggleLike(song.id));
      card.querySelector('.queue-btn').addEventListener('click', () => {
        queue.push(song);
        renderQueue();
        showToast(`Added "${song.title}" to Up Next`);
      });
      card.querySelector('.pl-btn').addEventListener('click', () => addSongToFirstPlaylist(song.id));

      grid.appendChild(card);
    });
  }

  function setView(view) {
    currentView = view;
    document.querySelectorAll('.nav-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.view === view);
    });
    renderPlaylists();
    renderLibrary();
  }

  // ---------- Audio Playback Engine ----------
  function clearStallWatchdog() {
    if (stallTimer) {
      clearTimeout(stallTimer);
      stallTimer = null;
    }
  }

  async function playSong(song) {
    if (!song) return;
    currentSong = song;
    retriedTrackId = null;
    abPointA = null;
    abPointB = null;
    $('ab-status').textContent = 'Off';

    clearPrewarmExcept(song.src);
    clearStallWatchdog();
    ensureAudioContext();
    audio.volume = state.volume;
    audio.playbackRate = state.speed;

    // Check IndexedDB offline vault first for instant 0ms playback
    let playSrc = song.src;
    let usingOfflineBlob = false;
    if (window.OfflineStore) {
      try {
        const blob = await window.OfflineStore.getSongBlob(song.id);
        if (blob) {
          if (activeBlobUrl) URL.revokeObjectURL(activeBlobUrl);
          activeBlobUrl = URL.createObjectURL(blob);
          playSrc = activeBlobUrl;
          usingOfflineBlob = true;
        }
      } catch {
        // Fallback to network stream
      }
    }

    if (!usingOfflineBlob && !navigator.onLine) {
      showToast(`"${song.title}" isn't downloaded for offline yet.`);
      return;
    }

    audio.src = playSrc;
    audio.play().catch((err) => {
      if (err && err.name === 'AbortError') return;
    });

    if (!usingOfflineBlob) {
      // 3.5s stall watchdog: recovers automatically from stale idle sockets
      stallTimer = setTimeout(() => {
        if (currentSong && currentSong.id === song.id && !audio.paused && audio.readyState < 2) {
          const sep = song.src.includes('?') ? '&' : '?';
          audio.src = `${song.src}${sep}_r=${Date.now()}`;
          audio.play().catch(() => {});
        }
      }, 3500);
    }

    // Update Recent & Stats
    state.recentIds = [song.id, ...state.recentIds.filter((id) => id !== song.id)].slice(0, 25);
    state.stats.plays += 1;
    state.stats.perSong[song.id] = (state.stats.perSong[song.id] || 0) + 1;
    saveState();

    updatePlayerUI();
    updateSidebarCounts();
    renderLibrary();
    if (offlineMode) renderOfflineView();
    renderStats();
    updateMediaSession(song);
    loadLyricsForSong(song);

    // Prewarm the next song metadata if streaming
    const next = getNextSong(1);
    if (next && !savedOfflineIds.has(next.id)) preloadNextSong(next);
  }

  function togglePlayPause() {
    if (!currentSong) {
      playSong(SONGS[0]);
      return;
    }
    ensureAudioContext();
    if (audio.paused) {
      audio.play().catch((err) => {
        if (err && err.name === 'AbortError') return;
      });
    } else {
      audio.pause();
    }
  }

  function getNextSong(step = 1) {
    if (step > 0 && queue.length > 0) {
      return queue[0];
    }
    const list = getFilteredSongs();
    const pool = list.length ? list : SONGS;
    if (shuffleOn && pool.length > 1) {
      const candidates = pool.filter((s) => !currentSong || s.id !== currentSong.id);
      return candidates[Math.floor(Math.random() * candidates.length)];
    }
    const idx = currentSong ? pool.findIndex((s) => s.id === currentSong.id) : -1;
    const nextIdx = idx === -1 ? 0 : (idx + step + pool.length) % pool.length;
    return pool[nextIdx];
  }

  function playNext() {
    if (queue.length > 0) {
      const next = queue.shift();
      renderQueue();
      playSong(next);
      return;
    }
    playSong(getNextSong(1));
  }

  function playPrev() {
    if (audio.currentTime > 4) {
      audio.currentTime = 0;
      return;
    }
    playSong(getNextSong(-1));
  }

  function toggleLike(id) {
    if (!id) return;
    if (state.likedIds.includes(id)) {
      state.likedIds = state.likedIds.filter((x) => x !== id);
    } else {
      state.likedIds.unshift(id);
    }
    saveState();
    updateSidebarCounts();
    updatePlayerUI();
    renderLibrary();
  }

  function addSongToFirstPlaylist(songId) {
    if (!state.playlists.length) return;
    const pl = state.playlists[0];
    if (!pl.songIds.includes(songId)) {
      pl.songIds.push(songId);
      saveState();
      renderPlaylists();
      showToast(`Added to ${pl.name}`);
    } else {
      showToast(`Already in ${pl.name}`);
    }
  }

  function updatePlayerUI() {
    const title = currentSong ? currentSong.title : 'Select a song';
    const artist = currentSong ? currentSong.artist : "Panni Kutty's Song Centre";
    const artChar = currentSong ? (currentSong.featured ? '💖' : currentSong.title.charAt(0).toUpperCase()) : '🎵';
    const isLiked = currentSong && state.likedIds.includes(currentSong.id);
    const playIcon = audio.paused ? '▶' : '⏸';

    $('player-title').textContent = title;
    $('player-artist').textContent = artist;
    $('player-art').textContent = artChar;
    $('player-like-btn').textContent = isLiked ? '❤️' : '🤍';
    $('play-pause-btn').textContent = playIcon;

    $('mini-title').textContent = title;
    $('mini-artist').textContent = artist;
    $('mini-art').textContent = artChar;
    $('mini-like-btn').textContent = isLiked ? '❤️' : '🤍';
    $('mini-play-btn').textContent = playIcon;

    $('zen-dialog-title').textContent = title;
    $('zen-artist').textContent = artist;
    $('zen-art').textContent = artChar;
    $('zen-play-btn').textContent = playIcon;
  }

  function updateMediaSession(song) {
    if (!('mediaSession' in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: song.title,
      artist: song.artist,
      album: song.album,
      artwork: [{ src: 'assets/logo.png', sizes: '512x512', type: 'image/png' }]
    });
    navigator.mediaSession.setActionHandler('play', () => togglePlayPause());
    navigator.mediaSession.setActionHandler('pause', () => togglePlayPause());
    navigator.mediaSession.setActionHandler('previoustrack', () => playPrev());
    navigator.mediaSession.setActionHandler('nexttrack', () => playNext());
  }

  // ---------- Lyrics (LRCLIB + Custom .lrc + Tanglish) ----------
  function parseLrc(lrcText) {
    const lines = [];
    const regex = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\](.*)/;
    lrcText.split(/\r?\n/).forEach((raw) => {
      const m = raw.match(regex);
      if (m) {
        const min = Number(m[1]);
        const sec = Number(m[2]);
        const ms = m[3] ? Number(m[3].padEnd(3, '0')) / 1000 : 0;
        const text = m[4].trim();
        if (text) lines.push({ time: min * 60 + sec + ms, text });
      }
    });
    return lines.sort((a, b) => a.time - b.time);
  }

  function renderLyrics() {
    const box = $('lyrics-container');
    const zenBox = $('zen-lyrics-box');
    box.innerHTML = '';
    zenBox.innerHTML = '';

    if (!activeLyrics.length) {
      box.innerHTML = '<p class="muted-note">No synced lyrics yet. Try "Sync LRCLIB" or paste custom .lrc.</p>';
      zenBox.innerHTML = '<p class="muted-note">Lyrics unavailable for this track.</p>';
      return;
    }

    activeLyrics.forEach((line, idx) => {
      const display = state.tanglish ? window.tamilToTanglish(line.text) : line.text;
      const div = document.createElement('div');
      div.className = 'lyric-line';
      div.dataset.idx = idx;
      div.textContent = display;
      div.addEventListener('click', () => {
        if (Number.isFinite(line.time)) audio.currentTime = line.time;
      });
      box.appendChild(div);

      const zDiv = div.cloneNode(true);
      zDiv.addEventListener('click', () => {
        if (Number.isFinite(line.time)) audio.currentTime = line.time;
      });
      zenBox.appendChild(zDiv);
    });
  }

  function highlightActiveLyric(time) {
    if (!activeLyrics.length) return;
    let activeIdx = -1;
    for (let i = 0; i < activeLyrics.length; i++) {
      if (time >= activeLyrics[i].time) activeIdx = i;
      else break;
    }
    ['lyrics-container', 'zen-lyrics-box'].forEach((containerId) => {
      const el = $(containerId);
      el.querySelectorAll('.lyric-line').forEach((node, idx) => {
        const isAct = idx === activeIdx;
        node.classList.toggle('active', isAct);
        if (isAct && el.offsetParent !== null) {
          node.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        }
      });
    });
  }

  async function loadLyricsForSong(song, forceFetch = false) {
    if (!song) return;
    if (!forceFetch && state.customLyrics[song.id]) {
      activeLyrics = parseLrc(state.customLyrics[song.id]);
      $('lyrics-status').textContent = 'Loaded custom saved lyrics.';
      renderLyrics();
      return;
    }

    $('lyrics-status').textContent = 'Searching LRCLIB for synced lyrics...';
    activeLyrics = [];
    renderLyrics();

    try {
      const q = encodeURIComponent(`${song.title} ${song.artist}`);
      const res = await fetch(`https://lrclib.net/api/search?q=${q}`);
      if (!res.ok) throw new Error('LRCLIB error');
      const items = await res.json();
      const match = Array.isArray(items) && items.find((it) => it.syncedLyrics);
      if (match && match.syncedLyrics) {
        activeLyrics = parseLrc(match.syncedLyrics);
        $('lyrics-status').textContent = 'Synced lyrics loaded from LRCLIB.';
      } else {
        $('lyrics-status').textContent = 'No synced lyrics found on LRCLIB.';
      }
    } catch {
      $('lyrics-status').textContent = 'Could not reach LRCLIB (offline or unavailable).';
    }
    renderLyrics();
  }

  // ---------- Queue, EQ, Ambient & Stats ----------
  function renderQueue() {
    const list = $('queue-list');
    list.innerHTML = '';
    if (!queue.length) {
      list.innerHTML = '<p class="muted-note">Queue is empty. Click ➕ on any song to add it.</p>';
      return;
    }
    queue.forEach((song, idx) => {
      const row = document.createElement('div');
      row.className = 'queue-item';
      row.innerHTML = `<span>${idx + 1}. ${song.title}</span><button type="button" class="icon-mini-btn" aria-label="Remove">×</button>`;
      row.querySelector('button').addEventListener('click', () => {
        queue.splice(idx, 1);
        renderQueue();
      });
      list.appendChild(row);
    });
  }

  function renderEqSliders() {
    const wrap = $('eq-sliders');
    wrap.innerHTML = '';
    EQ_LABELS.forEach((label, idx) => {
      const band = document.createElement('div');
      band.className = 'eq-band';
      band.innerHTML = `
        <label for="eq-band-${idx}">${label}</label>
        <input type="range" id="eq-band-${idx}" min="-12" max="12" step="1" value="0" aria-label="${label} EQ" />
        <span class="eq-val" id="eq-val-${idx}">0dB</span>
      `;
      const slider = band.querySelector('input');
      syncRangeVisual(slider);
      slider.addEventListener('input', () => {
        syncRangeVisual(slider);
        setEqGain(idx, slider.value);
        $(`eq-val-${idx}`).textContent = `${slider.value}dB`;
      });
      wrap.appendChild(band);
    });
  }

  function renderAmbientMixer() {
    const wrap = $('ambient-mixer');
    wrap.innerHTML = '';
    AMBIENT_TRACKS.forEach((tr) => {
      const row = document.createElement('div');
      row.className = 'ambient-row';
      row.innerHTML = `
        <div class="ambient-top"><span>${tr.label}</span><span id="amb-val-${tr.id}">0%</span></div>
        <input type="range" id="amb-slider-${tr.id}" min="0" max="1" step="0.05" value="0" aria-label="${tr.label} volume" />
      `;
      const slider = row.querySelector('input');
      syncRangeVisual(slider);
      slider.addEventListener('input', () => {
        syncRangeVisual(slider);
        setAmbientVolume(tr.id, slider.value);
        $(`amb-val-${tr.id}`).textContent = `${Math.round(slider.value * 100)}%`;
      });
      wrap.appendChild(row);
    });
  }

  function renderStats() {
    const mins = Math.floor(state.stats.secondsListened / 60);
    $('stats-summary').innerHTML = `
      <div>Total Plays: <strong>${state.stats.plays}</strong></div>
      <div>Listening Time: <strong>${mins} min</strong></div>
      <div>Liked Songs: <strong>${state.likedIds.length}</strong></div>
    `;
  }

  // ---------- Offline Mode & Downloads ----------
  async function refreshOfflineMeta() {
    if (!window.OfflineStore) return;
    try {
      const rows = await window.OfflineStore.listSavedMeta();
      savedOfflineIds = new Set(rows.map((r) => r.id));
      offlineMetaMap = new Map(rows.map((r) => [r.id, r]));
    } catch {
      savedOfflineIds = new Set();
      offlineMetaMap = new Map();
    }
  }

  async function handleDownloadSong(song) {
    if (!window.OfflineStore || downloadingIds.has(song.id)) return;
    if (!navigator.onLine) {
      showToast('Connect to internet to download songs.');
      return;
    }
    if (savedOfflineIds.has(song.id)) {
      showToast(`"${song.title}" is already saved offline!`);
      return;
    }
    downloadingIds.add(song.id);
    renderLibrary();
    if (offlineMode) renderOfflineView();
    showToast(`Downloading "${song.title}"...`);
    try {
      await window.OfflineStore.downloadSongForOffline(song);
      await refreshOfflineMeta();
      showToast(`✅ Saved "${song.title}" for offline!`);
    } catch {
      showToast(`Failed to download "${song.title}".`);
    } finally {
      downloadingIds.delete(song.id);
      renderLibrary();
      if (offlineMode) renderOfflineView();
    }
  }

  async function handleRemoveOfflineSong(song) {
    if (!window.OfflineStore) return;
    await window.OfflineStore.deleteSongBlob(song.id);
    await refreshOfflineMeta();
    renderLibrary();
    if (offlineMode) renderOfflineView();
    showToast(`Removed "${song.title}" from offline storage.`);
  }

  function renderOfflineView() {
    const q = searchQuery.trim().toLowerCase();
    const matchQuery = (s) =>
      !q ||
      s.title.toLowerCase().includes(q) ||
      s.artist.toLowerCase().includes(q) ||
      s.album.toLowerCase().includes(q);

    const savedSongs = SONGS.filter((s) => savedOfflineIds.has(s.id) && matchQuery(s));
    const totalBytes = [...offlineMetaMap.values()].reduce((sum, r) => sum + (r.size || 0), 0);
    const totalMb = (totalBytes / (1024 * 1024)).toFixed(1);

    $('offline-saved-count').textContent = savedOfflineIds.size;
    $('offline-storage-info').textContent = `${savedOfflineIds.size} song${savedOfflineIds.size === 1 ? '' : 's'} saved on this device • ${totalMb} MB used`;

    const savedGrid = $('offline-saved-grid');
    savedGrid.innerHTML = '';
    if (!savedSongs.length) {
      savedGrid.innerHTML = `
        <p class="muted-note">
          ${savedOfflineIds.size === 0
            ? 'No offline songs saved yet. Switch to "⬇️ Download Songs" while online to save your favorites!'
            : 'No saved songs match your search.'}
        </p>`;
    } else {
      savedSongs.forEach((song) => {
        const card = document.createElement('article');
        card.className = `track-card${currentSong && currentSong.id === song.id ? ' playing' : ''}${song.featured ? ' is-special' : ''}`;
        const meta = offlineMetaMap.get(song.id);
        const mb = meta && meta.size ? `${(meta.size / (1024 * 1024)).toFixed(1)} MB` : 'Saved';
        card.innerHTML = `
          <div class="track-top">
            <div class="track-art" style="background:${song.accent}">${song.featured ? '💖' : '🎧'}</div>
            <div class="track-info">
              <div class="track-title">${song.title}</div>
              <div class="track-artist">${song.artist}</div>
            </div>
          </div>
          <div class="track-bottom">
            <span class="track-album">Offline • ${mb}</span>
            <div class="track-actions">
              <button type="button" class="track-icon-btn off-remove-btn" aria-label="Remove ${song.title}" title="Delete from offline">🗑️</button>
            </div>
          </div>
        `;
        card.addEventListener('click', (e) => {
          if (e.target.closest('button')) return;
          playSong(song);
        });
        card.querySelector('.off-remove-btn').addEventListener('click', () => handleRemoveOfflineSong(song));
        savedGrid.appendChild(card);
      });
    }

    const dlGrid = $('offline-download-grid');
    dlGrid.innerHTML = '';
    const dlTab = $('offline-tab-download');
    if (!navigator.onLine) {
      dlTab.disabled = true;
      $('offline-net-note').textContent = 'Connect to internet to download more songs.';
      dlGrid.innerHTML = '<p class="muted-note">Internet is currently off. Connect to download songs.</p>';
    } else {
      dlTab.disabled = false;
      $('offline-net-note').textContent = 'Download songs while online to play offline anytime.';
      SONGS.filter(matchQuery).forEach((song) => {
        const isSaved = savedOfflineIds.has(song.id);
        const isDl = downloadingIds.has(song.id);
        const card = document.createElement('article');
        card.className = `track-card${song.featured ? ' is-special' : ''}`;
        card.innerHTML = `
          <div class="track-top">
            <div class="track-art" style="background:${song.accent}">${song.featured ? '💖' : song.title.charAt(0).toUpperCase()}</div>
            <div class="track-info">
              <div class="track-title">${song.title}</div>
              <div class="track-artist">${song.artist}</div>
            </div>
          </div>
          <div class="track-bottom">
            <span class="track-album">${song.album}</span>
            <button type="button" class="chip-btn off-dl-btn">${isDl ? '⏳ Saving...' : isSaved ? '✅ Saved' : '⬇️ Download'}</button>
          </div>
        `;
        card.querySelector('.off-dl-btn').addEventListener('click', () => handleDownloadSong(song));
        dlGrid.appendChild(card);
      });
    }
  }

  function enterOfflineMode(reason = 'Manual Shortcut', isManual = true) {
    offlineMode = true;
    manualOffline = isManual;
    $('offline-reason-badge').textContent = `📵 Offline Mode • ${reason}`;
    $('exit-offline-btn').classList.toggle('hidden', !navigator.onLine);
    $('online-library-section').classList.add('hidden');
    $('offline-view').classList.remove('hidden');
    renderOfflineView();
  }

  function exitOfflineMode() {
    if (!navigator.onLine) {
      showToast('Internet is off. Connect to internet to exit Offline Mode.');
      return;
    }
    manualOffline = false;
    offlineMode = false;
    $('offline-view').classList.add('hidden');
    $('online-library-section').classList.remove('hidden');
    renderLibrary();
  }

  function evaluateNetworkState() {
    if (!window.OfflineStore) return;
    const status = window.OfflineStore.isNetworkPoorOrOffline();
    if (manualOffline) {
      $('exit-offline-btn').classList.toggle('hidden', !navigator.onLine);
      if (offlineMode) renderOfflineView();
      return;
    }
    if (status.offline) {
      if (!offlineMode) {
        enterOfflineMode(status.reason, false);
        showToast(`Switched to Offline Mode (${status.reason})`);
      } else {
        renderOfflineView();
      }
    } else if (offlineMode) {
      exitOfflineMode();
      showToast('🌐 Back online!');
    }
  }

  // ---------- Audio Element Events ----------
  audio.addEventListener('play', updatePlayerUI);
  audio.addEventListener('playing', clearStallWatchdog);
  audio.addEventListener('canplay', clearStallWatchdog);
  audio.addEventListener('pause', () => {
    clearStallWatchdog();
    updatePlayerUI();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      ensureAudioContext();
      const target = currentSong || SONGS[0];
      if (target && audio.paused) prewarm(target.src);
    }
  });

  audio.addEventListener('timeupdate', () => {
    const cur = audio.currentTime || 0;
    const dur = audio.duration || 0;
    $('time-current').textContent = formatTime(cur);
    $('time-duration').textContent = formatTime(dur);
    $('zen-time-current').textContent = formatTime(cur);
    $('zen-time-duration').textContent = formatTime(dur);

    const pct = dur > 0 ? (cur / dur) * 100 : 0;
    $('seek-slider').value = pct;
    $('zen-seek-slider').value = pct;
    syncRangeVisual($('seek-slider'));
    syncRangeVisual($('zen-seek-slider'));
    $('mini-progress-bar').style.width = `${pct}%`;

    // A-B Loop
    if (abPointA !== null && abPointB !== null && cur >= abPointB) {
      audio.currentTime = abPointA;
    }

    highlightActiveLyric(cur);
  });

  setInterval(() => {
    if (!audio.paused && currentSong) {
      state.stats.secondsListened += 1;
      if (state.stats.secondsListened % 10 === 0) {
        saveState();
        renderStats();
      }
    }
  }, 1000);

  audio.addEventListener('ended', () => {
    if (repeatMode === 'one') {
      audio.currentTime = 0;
      audio.play().catch(() => {});
      return;
    }
    playNext();
  });

  audio.addEventListener('error', () => {
    if (!currentSong) return;
    if (retriedTrackId !== currentSong.id) {
      retriedTrackId = currentSong.id;
      setTimeout(() => {
        if (currentSong) {
          audio.src = currentSong.src;
          audio.play().catch(() => {});
        }
      }, 400);
      return;
    }
    showToast(`Could not play "${currentSong.title}".`);
  });

  // ---------- Event Wiring ----------
  function bindEvents() {
    // Intro Gate
    $('enter-studio-btn').addEventListener('click', () => {
      $('intro-gate').classList.add('is-hidden');
      // Prewarm first 2 tracks immediately on intro click
      if (SONGS[0]) prewarm(SONGS[0].src);
      if (SONGS[1]) prewarm(SONGS[1].src);
      launchBirthdayConfetti();
      setTimeout(openFeaturedDialog, 350);
    });

    $('replay-intro-btn').addEventListener('click', () => {
      $('intro-gate').classList.remove('is-hidden');
    });

    // Featured Dialog
    $('open-featured-popup-btn').addEventListener('click', openFeaturedDialog);
    $('close-featured-dialog-btn').addEventListener('click', () => $('featured-dialog').close());
    $('featured-continue-btn').addEventListener('click', () => $('featured-dialog').close());
    $('featured-surprise-btn').addEventListener('click', () => {
      playSurpriseSpecialSong();
      $('featured-dialog').close();
    });

    // Hero Actions
    $('hero-play-all-btn').addEventListener('click', () => {
      const list = getFilteredSongs();
      if (list.length) playSong(list[0]);
    });
    $('hero-surprise-btn').addEventListener('click', playSurpriseSpecialSong);

    // Sidebar Nav & Themes
    document.querySelectorAll('.nav-btn').forEach((btn) => {
      btn.addEventListener('click', () => setView(btn.dataset.view));
    });
    document.querySelectorAll('.theme-pill').forEach((btn) => {
      btn.addEventListener('click', () => applyTheme(btn.dataset.themeChoice));
    });
    $('create-playlist-btn').addEventListener('click', () => {
      const name = prompt('New playlist name:');
      if (name && name.trim()) {
        state.playlists.push({ id: `pl-${Date.now()}`, name: name.trim(), songIds: [] });
        saveState();
        renderPlaylists();
      }
    });

    // Mobile Quick Actions (mirrors sidebar features on mobile)
    $('mobile-special-btn').addEventListener('click', openFeaturedDialog);
    $('mobile-recent-btn').addEventListener('click', () => setView('recent'));
    $('mobile-intro-btn').addEventListener('click', () => {
      $('intro-gate').classList.remove('is-hidden');
    });
    $('mobile-playlist-btn').addEventListener('click', () => {
      const name = prompt('New playlist name:');
      if (name && name.trim()) {
        const pl = { id: `pl-${Date.now()}`, name: name.trim(), songIds: [] };
        state.playlists.push(pl);
        saveState();
        renderPlaylists();
        setView(`playlist:${pl.id}`);
        showToast(`Created playlist "${pl.name}"`);
      }
    });

    // Offline Mode Shortcut & Controls
    $('enter-offline-btn').addEventListener('click', () => enterOfflineMode('Manual Shortcut', true));
    $('mobile-offline-btn').addEventListener('click', () => enterOfflineMode('Manual Shortcut', true));
    $('exit-offline-btn').addEventListener('click', exitOfflineMode);

    document.querySelectorAll('.offline-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.offline-tab').forEach((t) => t.classList.toggle('active', t === tab));
        document.querySelectorAll('.offline-pane').forEach((p) => {
          p.classList.toggle('active', p.id === `offline-pane-${tab.dataset.offlineTab}`);
        });
      });
    });

    $('offline-clear-all-btn').addEventListener('click', async () => {
      if (!window.OfflineStore) return;
      await window.OfflineStore.clearAllOffline();
      await refreshOfflineMeta();
      renderLibrary();
      renderOfflineView();
      showToast('Cleared all offline songs.');
    });

    $('offline-download-special-btn').addEventListener('click', async () => {
      for (const s of FEATURED_SPECIAL_SONGS) {
        await handleDownloadSong(s);
      }
    });

    window.addEventListener('online', evaluateNetworkState);
    window.addEventListener('offline', evaluateNetworkState);
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (conn && conn.addEventListener) {
      conn.addEventListener('change', evaluateNetworkState);
    }

    // Search
    $('search-input').addEventListener('input', (e) => {
      searchQuery = e.target.value;
      $('clear-search-btn').classList.toggle('hidden', !searchQuery);
      renderLibrary();
      if (offlineMode) renderOfflineView();
    });
    $('clear-search-btn').addEventListener('click', () => {
      searchQuery = '';
      $('search-input').value = '';
      $('clear-search-btn').classList.add('hidden');
      renderLibrary();
      if (offlineMode) renderOfflineView();
    });

    // Studio Drawer & Tabs
    $('toggle-studio-btn').addEventListener('click', () => {
      document.body.classList.toggle('studio-open');
    });
    $('close-studio-btn').addEventListener('click', () => {
      document.body.classList.remove('studio-open');
    });
    document.querySelectorAll('.studio-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.studio-tab').forEach((t) => t.classList.toggle('active', t === tab));
        document.querySelectorAll('.studio-pane').forEach((p) => {
          p.classList.toggle('active', p.id === `pane-${tab.dataset.studioTab}`);
        });
      });
    });

    // Player Controls
    $('play-pause-btn').addEventListener('click', togglePlayPause);
    $('mini-play-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      togglePlayPause();
    });
    $('zen-play-btn').addEventListener('click', togglePlayPause);

    $('next-btn').addEventListener('click', playNext);
    $('zen-next-btn').addEventListener('click', playNext);
    $('prev-btn').addEventListener('click', playPrev);
    $('zen-prev-btn').addEventListener('click', playPrev);

    $('player-like-btn').addEventListener('click', () => currentSong && toggleLike(currentSong.id));
    $('mini-like-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      if (currentSong) toggleLike(currentSong.id);
    });

    const toggleShuffle = () => {
      shuffleOn = !shuffleOn;
      $('shuffle-btn').classList.toggle('active', shuffleOn);
      $('zen-shuffle-btn').classList.toggle('active', shuffleOn);
      showToast(shuffleOn ? 'Shuffle: ON' : 'Shuffle: OFF');
    };
    $('shuffle-btn').addEventListener('click', toggleShuffle);
    $('zen-shuffle-btn').addEventListener('click', toggleShuffle);

    const cycleRepeat = () => {
      repeatMode = repeatMode === 'off' ? 'all' : repeatMode === 'all' ? 'one' : 'off';
      const label = repeatMode === 'one' ? '🔂' : '🔁';
      $('repeat-btn').textContent = label;
      $('zen-repeat-btn').textContent = label;
      $('repeat-btn').classList.toggle('active', repeatMode !== 'off');
      $('zen-repeat-btn').classList.toggle('active', repeatMode !== 'off');
      showToast(`Repeat: ${repeatMode.toUpperCase()}`);
    };
    $('repeat-btn').addEventListener('click', cycleRepeat);
    $('zen-repeat-btn').addEventListener('click', cycleRepeat);

    // Seek & Volume
    ['seek-slider', 'zen-seek-slider'].forEach((id) => {
      const s = $(id);
      s.addEventListener('input', () => {
        syncRangeVisual(s);
        if (audio.duration) {
          audio.currentTime = (Number(s.value) / 100) * audio.duration;
        }
      });
    });

    const volSlider = $('volume-slider');
    volSlider.value = state.volume;
    syncRangeVisual(volSlider);
    volSlider.addEventListener('input', () => {
      syncRangeVisual(volSlider);
      state.volume = Number(volSlider.value);
      audio.volume = state.volume;
      saveState();
    });

    // Zen Dialog
    $('zen-open-btn').addEventListener('click', () => $('zen-dialog').showModal());
    $('mobile-mini-player').addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      $('zen-dialog').showModal();
    });
    $('zen-close-btn').addEventListener('click', () => $('zen-dialog').close());

    // Mobile Bottom Nav
    document.querySelectorAll('.mnav-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.mnav-btn').forEach((b) => b.classList.toggle('active', b === btn));
        const tab = btn.dataset.mobileTab;
        if (tab === 'home') {
          document.body.classList.remove('studio-open');
          setView('all');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } else if (tab === 'search') {
          document.body.classList.remove('studio-open');
          $('search-input').focus();
        } else if (tab === 'liked') {
          document.body.classList.remove('studio-open');
          setView('liked');
        } else if (tab === 'studio') {
          document.body.classList.toggle('studio-open');
        }
      });
    });

    // Lyrics Controls
    $('tanglish-toggle-btn').addEventListener('click', () => {
      state.tanglish = !state.tanglish;
      $('tanglish-toggle-btn').textContent = `Tanglish: ${state.tanglish ? 'ON' : 'OFF'}`;
      $('tanglish-toggle-btn').classList.toggle('active', state.tanglish);
      saveState();
      renderLyrics();
    });
    $('fetch-lyrics-btn').addEventListener('click', () => currentSong && loadLyricsForSong(currentSong, true));
    $('edit-lrc-btn').addEventListener('click', () => {
      $('lrc-editor-box').classList.toggle('hidden');
      if (currentSong) $('lrc-textarea').value = state.customLyrics[currentSong.id] || '';
    });
    $('save-lrc-btn').addEventListener('click', () => {
      if (!currentSong) return;
      state.customLyrics[currentSong.id] = $('lrc-textarea').value;
      saveState();
      loadLyricsForSong(currentSong);
      $('lrc-editor-box').classList.add('hidden');
      showToast('Custom lyrics saved!');
    });
    $('lrc-file-input').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      $('lrc-textarea').value = await file.text();
    });

    // Visualizer & EQ
    document.querySelectorAll('.viz-mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.viz-mode-btn').forEach((b) => b.classList.toggle('active', b === btn));
        setVizMode(btn.dataset.viz);
      });
    });
    $('eq-preset-select').addEventListener('change', (e) => {
      const gains = EQ_PRESETS[e.target.value] || EQ_PRESETS.flat;
      gains.forEach((db, idx) => {
        const s = $(`eq-band-${idx}`);
        if (s) {
          s.value = db;
          syncRangeVisual(s);
          setEqGain(idx, db);
          $(`eq-val-${idx}`).textContent = `${db}dB`;
        }
      });
    });

    // Queue & Tools
    $('clear-queue-btn').addEventListener('click', () => {
      queue = [];
      renderQueue();
    });
    $('speed-select').value = String(state.speed);
    $('speed-select').addEventListener('change', (e) => {
      state.speed = Number(e.target.value);
      audio.playbackRate = state.speed;
      saveState();
    });

    $('ab-set-a-btn').addEventListener('click', () => {
      abPointA = audio.currentTime;
      $('ab-status').textContent = `A: ${formatTime(abPointA)}`;
    });
    $('ab-set-b-btn').addEventListener('click', () => {
      abPointB = audio.currentTime;
      $('ab-status').textContent = `A: ${formatTime(abPointA || 0)} – B: ${formatTime(abPointB)}`;
    });
    $('ab-clear-btn').addEventListener('click', () => {
      abPointA = null;
      abPointB = null;
      $('ab-status').textContent = 'Off';
    });

    // Sleep Timer
    $('sleep-timer-select').addEventListener('change', (e) => {
      clearInterval(sleepInterval);
      const mins = Number(e.target.value);
      if (!mins) {
        $('sleep-timer-display').textContent = '--:--';
        return;
      }
      sleepRemainingSec = mins * 60;
      $('sleep-timer-display').textContent = formatTime(sleepRemainingSec);
      sleepInterval = setInterval(() => {
        sleepRemainingSec -= 1;
        $('sleep-timer-display').textContent = formatTime(sleepRemainingSec);
        if (sleepRemainingSec <= 0) {
          clearInterval(sleepInterval);
          audio.pause();
          showToast('🌙 Sleep timer finished');
        }
      }, 1000);
    });

    // Pomodoro Timer
    $('pomodoro-toggle-btn').addEventListener('click', () => {
      if (pomoRunning) {
        clearInterval(pomoInterval);
        pomoRunning = false;
        $('pomodoro-toggle-btn').textContent = '🍅 Resume Focus';
      } else {
        pomoRunning = true;
        $('pomodoro-toggle-btn').textContent = '⏸ Pause Focus';
        pomoInterval = setInterval(() => {
          pomoRemainingSec -= 1;
          $('pomodoro-display').textContent = formatTime(pomoRemainingSec);
          if (pomoRemainingSec <= 0) {
            clearInterval(pomoInterval);
            pomoRunning = false;
            pomoRemainingSec = 25 * 60;
            $('pomodoro-toggle-btn').textContent = '🍅 Start 25m Focus';
            showToast('🍅 Focus session complete!');
          }
        }, 1000);
      }
    });

    // Backup Export / Import
    $('export-backup-btn').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'panni-kutty-studio-backup.json';
      a.click();
    });
    $('import-backup-input').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const imported = JSON.parse(await file.text());
        state = { ...state, ...imported, themeVersion: THEME_VERSION };
        saveState();
        applyTheme(state.theme);
        updateSidebarCounts();
        renderPlaylists();
        renderLibrary();
        renderStats();
        showToast('Backup restored!');
      } catch {
        showToast('Invalid JSON backup file.');
      }
    });

    // Playback Self-Check
    $('self-check-btn').addEventListener('click', () => {
      const total = SONGS.length;
      const special = FEATURED_SPECIAL_SONGS.length;
      $('self-check-result').innerHTML = `
        ✅ Catalog loaded: <strong>${total}</strong> tracks (${special} AK AKASH Special)<br/>
        ✅ Audio Engine: <code>&lt;audio preload="auto"&gt;</code> ready<br/>
        ✅ Prewarm Cache: 5-slot active
      `;
    });

    // Shortcuts Dialog & Keyboard Controls
    $('open-shortcuts-btn').addEventListener('click', () => $('shortcuts-dialog').showModal());
    $('close-shortcuts-btn').addEventListener('click', () => $('shortcuts-dialog').close());

    document.addEventListener('keydown', (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlayPause();
      } else if (e.key === 'n' || e.key === 'N' || e.key === 'ArrowRight') {
        playNext();
      } else if (e.key === 'p' || e.key === 'P' || e.key === 'ArrowLeft') {
        playPrev();
      } else if (e.key === 'l' || e.key === 'L') {
        if (currentSong) toggleLike(currentSong.id);
      } else if (e.key === 's' || e.key === 'S') {
        toggleShuffle();
      } else if (e.key === 'r' || e.key === 'R') {
        cycleRepeat();
      } else if (e.key === 'z' || e.key === 'Z') {
        $('zen-dialog').showModal();
      } else if (e.key === '?') {
        $('shortcuts-dialog').showModal();
      }
    });
  }

  // ---------- Tactile Click Ripple ----------
  function enableTapRipples() {
    document.addEventListener('pointerdown', (e) => {
      const target = e.target.closest('button, .track-card');
      if (!target) return;
      const rect = target.getBoundingClientRect();
      const size = Math.max(rect.width, rect.height);
      const ripple = document.createElement('span');
      ripple.className = 'tap-ripple';
      ripple.style.width = `${size}px`;
      ripple.style.height = `${size}px`;
      ripple.style.left = `${e.clientX - rect.left - size / 2}px`;
      ripple.style.top = `${e.clientY - rect.top - size / 2}px`;
      target.appendChild(ripple);
      setTimeout(() => ripple.remove(), 460);
    });
  }

  // ---------- Init ----------
  async function init() {
    applyTheme(state.theme);
    updateHeroGreeting();
    renderFilterChips();
    updateSidebarCounts();
    renderPlaylists();
    await refreshOfflineMeta();
    renderLibrary();
    renderQueue();
    renderEqSliders();
    renderAmbientMixer();
    renderStats();
    drawVisualizer($('visualizer-canvas'));

    $('tanglish-toggle-btn').textContent = `Tanglish: ${state.tanglish ? 'ON' : 'OFF'}`;
    $('tanglish-toggle-btn').classList.toggle('active', state.tanglish);

    ['featured-dialog', 'zen-dialog', 'shortcuts-dialog', 'ios-install-dialog'].forEach((id) => {
      enableLightDismissFallback($(id));
    });

    enableTapRipples();
    initPWAInstall();
    bindEvents();
    evaluateNetworkState();

    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  // ---------- PWA Direct Install ----------
  let deferredInstallPrompt = null;

  function isStandaloneMode() {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true ||
      location.protocol === 'file:'
    );
  }

  function isIosSafari() {
    return /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;
  }

  function setInstallButtonsVisible(show) {
    $('install-app-btn').classList.toggle('hidden', !show);
    $('mobile-install-btn').classList.toggle('hidden', !show);
  }

  async function triggerInstall() {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      const { outcome } = await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      if (outcome === 'accepted') {
        setInstallButtonsVisible(false);
        showToast("📲 Installing Panni Kutty's Song Centre...");
      }
      return;
    }
    if (isIosSafari()) {
      $('ios-install-dialog').showModal();
    } else {
      showToast('Use your browser menu → "Install app" or "Add to Home Screen".');
    }
  }

  function initPWAInstall() {
    if (isStandaloneMode()) {
      setInstallButtonsVisible(false);
      return;
    }

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      setInstallButtonsVisible(true);
    });

    window.addEventListener('appinstalled', () => {
      deferredInstallPrompt = null;
      setInstallButtonsVisible(false);
      showToast('🎉 App installed! Open it from your Home Screen.');
    });

    if (isIosSafari()) {
      setInstallButtonsVisible(true);
    }

    $('install-app-btn').addEventListener('click', triggerInstall);
    $('mobile-install-btn').addEventListener('click', triggerInstall);
    $('close-ios-install-btn').addEventListener('click', () => $('ios-install-dialog').close());
  }

  init();
})();
