// Animal Guesser - Main Application Controller (v2 - Game Modes + Streak Leaderboards)
'use strict';

const App = (() => {
  let activeLbCategory = 'score'; // 'score' | 'streak' | 'fastest50'
  let activeLbType     = 'alltime';
  let activeLbMode     = 'unlimited';

  function startPlaytimeTracker() {
    setInterval(() => {
      const user = Auth.getCurrentUser();
      if (user && !user.isGuest && document.hasFocus() && !document.hidden) {
        user.stats = user.stats || {};
        user.stats.totalPlaytimeMs = (user.stats.totalPlaytimeMs || 0) + 30000;
        
        const runData = Game.getState() ? { ...Game.getState(), endStreak: Game.getState().currentStreak, mode: Game.getState().currentMode?.id } : null;
        const newAchs = Achievements.checkAchievements(user, runData);
        newAchs.forEach(a => UI.showAchievement(a));

        Auth.saveUserData({ stats: user.stats });
      }
    }, 30000);
  }

  // ---- Initialize ----
  function init() {
    AudioEngine.init();
    const user = Auth.restoreSession();
    if (user) {
      if (user.settings) {
        AudioEngine.setVolume(user.settings.volume || 0.7);
        if (user.settings.muted) AudioEngine.toggleMute();
      }
      showScreen('menu');
      renderMenu();
    } else {
      showScreen('auth');
    }
    bindGlobalEvents();
    startPlaytimeTracker();
  }

  function showScreen(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('screen-active'));
    const target = document.getElementById('screen-' + id);
    if (target) { target.classList.add('screen-active'); window.scrollTo(0, 0); }
  }

  // ---- Auth ----
  function renderAuth(mode = 'login') {
    const loginForm  = document.getElementById('login-form');
    const signupForm = document.getElementById('auth-signup');
    const loginTab   = document.getElementById('tab-login');
    const signupTab  = document.getElementById('tab-signup');
    if (mode === 'login') {
      loginForm.style.display = ''; signupForm.style.display = 'none';
      loginTab.classList.add('active'); signupTab.classList.remove('active');
    } else {
      loginForm.style.display = 'none'; signupForm.style.display = '';
      loginTab.classList.remove('active'); signupTab.classList.add('active');
    }
  }

  // ---- Menu ----
  function renderMenu() {
    const user = Auth.getCurrentUser();
    const usernameEl = document.getElementById('menu-username');
    const statsEl    = document.getElementById('menu-stats-preview');
    if (usernameEl) usernameEl.textContent = user?.username || 'Player';
    if (statsEl && user) {
      const stats = user.stats || {};
      statsEl.innerHTML = `
        <span>🏆 ${(stats.highScore || 0).toLocaleString()}</span>
        <span>🔥 ${stats.longestStreak || 0} best streak</span>
        <span>🎯 ${stats.accuracy || 0}%</span>
      `;
    }
  }

  // ---- Mode Selection Screen ----
  function renderModeSelect() {
    showScreen('modeselect');
    const grid = document.getElementById('mode-grid');
    if (!grid) return;
    const modes = Game.getModes().filter(m => !m.id.startsWith('blurred_'));
    grid.innerHTML = modes.map(m => `
      <button class="mode-card ${m.id === 'unlimited' ? 'mode-card-featured' : m.id === 'blurred' ? 'mode-card-featured' : ''}"
              data-mode-id="${m.id}">
        <div class="mode-card-icon">${getModeIcon(m.id)}</div>
        <div class="mode-card-label">${m.label}</div>
        ${m.id === 'blurred' ? `<div class="mode-card-sub" style="color:var(--color-epic)">Progressive reveal</div>` : m.id !== 'unlimited' ? `<div class="mode-card-sub">Own leaderboard</div>` : `<div class="mode-card-sub">Classic play</div>`}
      </button>
    `).join('');
  }

  function getModeIcon(id) {
    const icons = {
      unlimited: '∞',
      blurred: '🔮',
      '1min': '1',
      '2min': '2',
      '3min': '3',
      '4min': '4',
      '5min': '5',
      '10min': '10',
      'blurred_unlimited': '♾️',
      'blurred_1min': '🌫️',
      'blurred_2min': '🌫️',
      'blurred_3min': '🌫️',
      'blurred_4min': '🌫️',
      'blurred_5min': '🌫️',
      'blurred_10min': '🌫️'
    };
    return icons[id] || '?';
  }

  function selectMode(modeId) {
    AudioEngine.play('click');
    if (modeId === 'blurred') {
      renderBlurredModeSelect();
      return;
    }
    const modes = Game.getModes();
    const mode = modes.find(m => m.id === modeId);
    if (!mode) return;
    showScreen('game');
    Game.startGame(mode);
  }

  function renderBlurredModeSelect() {
    showScreen('blurredselect');
    const grid = document.getElementById('blurred-mode-grid');
    if (!grid) return;
    const subModes = Game.getModes().filter(m => m.id.startsWith('blurred_'));
    grid.innerHTML = subModes.map(m => `
      <button class="mode-card ${m.id === 'blurred_unlimited' ? 'mode-card-featured' : ''}"
              data-mode-id="${m.id}">
        <div class="mode-card-icon">${getModeIcon(m.id)}</div>
        <div class="mode-card-label">${m.label}</div>
        ${m.id === 'blurred_unlimited' ? `<div class="mode-card-sub" style="color:var(--color-epic)">Progressive reveal</div>` : `<div class="mode-card-sub">Own leaderboard</div>`}
      </button>
    `).join('');
  }

  // ---- Game Over ----
  function showGameOver(runData, sessionId, mode) {
    showScreen('gameover');
    const user = Auth.getCurrentUser();
    const acc  = runData.answered > 0 ? Math.round((runData.correct / runData.answered) * 100) : 0;
    const mins = Math.floor(runData.timePlayed / 60000);
    const secs = Math.floor((runData.timePlayed % 60000) / 1000);

    document.getElementById('go-score').textContent    = runData.score.toLocaleString();
    document.getElementById('go-correct').textContent  = runData.correct;
    document.getElementById('go-answered').textContent = runData.answered;
    document.getElementById('go-accuracy').textContent = acc + '%';
    document.getElementById('go-time').textContent     = `${mins}:${secs.toString().padStart(2,'0')}`;
    document.getElementById('go-streak').textContent   = runData.longestStreak;

    const modeEl = document.getElementById('go-mode-label');
    if (modeEl) modeEl.textContent = mode?.label || 'Unlimited';

    const isHighScore = !user?.isGuest && runData.score > 0 &&
      runData.score >= (user?.stats?.highScore || 0);
    const hsEl = document.getElementById('go-highscore-badge');
    if (hsEl) hsEl.style.display = isHighScore ? '' : 'none';

    const lbSection = document.getElementById('go-leaderboard-section');
    let lbHtml = '';

    if (!user?.isGuest && runData.score > 0) {
      // Score leaderboard submission
      const token = Leaderboard.generateScoreToken(sessionId, runData.score, runData.correct, runData.timePlayed);
      const entry = {
        username: user.username, score: runData.score, sessionId, token,
        animalsGuessed: runData.correct, accuracy: acc, timePlayed: runData.timePlayed,
        mode: mode?.id || 'unlimited'
      };
      const results = Leaderboard.submitAll(entry);

      // Mode-specific score leaderboard
      if (mode?.id && mode.id !== 'unlimited') {
        Leaderboard.submitModeScore(mode.id, entry);
      }

      // Streak leaderboard
      if (runData.longestStreak > 0) {
        Leaderboard.submitStreak({
          username: user.username,
          streak: runData.longestStreak,
          sessionId, timePlayed: runData.timePlayed
        });
      }

      // Fastest-to-50 leaderboard
      if (runData.reached50Streak && runData.streak50Time) {
        Leaderboard.submitFastest50({
          username: user.username,
          timeMs: runData.streak50Time,
          sessionId
        });
      }

      const allTimeRank = results.alltime?.rank;
      if (allTimeRank) {
        lbHtml += `<div class="go-rank-badge">🏅 All-Time Rank: #${allTimeRank}</div>`;
        if (allTimeRank <= 10) AudioEngine.play('leaderboardUp');
      }
      if (runData.reached50Streak) {
        lbHtml += `<div class="go-rank-badge" style="border-color:var(--color-legendary);color:var(--color-legendary)">⚡ 50-Streak Achieved!</div>`;
      }
    } else if (user?.isGuest) {
      lbHtml = '<div class="go-guest-note">Sign up to save scores to the leaderboard!</div>';
    }
    if (lbSection) lbSection.innerHTML = lbHtml;

    UI.launchConfetti(100);
  }

  // ---- Leaderboard Screen ----
  function renderLeaderboard(category, type, mode) {
    if (category !== undefined) activeLbCategory = category;
    if (type     !== undefined) activeLbType     = type;
    if (mode     !== undefined) activeLbMode     = mode;

    // Update category tabs
    document.querySelectorAll('.lb-cat-tab').forEach(t => t.classList.remove('active'));
    const catTab = document.getElementById('lb-cat-' + activeLbCategory);
    if (catTab) catTab.classList.add('active');

    // Show/hide sub-sections
    const scoreSection    = document.getElementById('lb-score-section');
    const streakSection   = document.getElementById('lb-streak-section');
    const fastest50Section= document.getElementById('lb-fastest50-section');
    if (scoreSection)     scoreSection.style.display    = activeLbCategory === 'score'     ? '' : 'none';
    if (streakSection)    streakSection.style.display   = activeLbCategory === 'streak'    ? '' : 'none';
    if (fastest50Section) fastest50Section.style.display= activeLbCategory === 'fastest50' ? '' : 'none';

    if (activeLbCategory === 'score')     renderScoreLeaderboard();
    if (activeLbCategory === 'streak')    renderStreakLeaderboard();
    if (activeLbCategory === 'fastest50') renderFastest50Leaderboard();
  }

  function renderScoreLeaderboard() {
    // Time type tabs
    document.querySelectorAll('.lb-time-tab').forEach(t => t.classList.remove('active'));
    const timeTab = document.getElementById('lb-time-' + activeLbType);
    if (timeTab) timeTab.classList.add('active');

    // Mode tabs
    document.querySelectorAll('.lb-mode-tab').forEach(t => t.classList.remove('active'));
    const modeTab = document.getElementById('lb-mode-' + activeLbMode);
    if (modeTab) modeTab.classList.add('active');

    let entries;
    if (activeLbMode === 'unlimited') {
      entries = Leaderboard.getTop(activeLbType, 50);
    } else {
      entries = Leaderboard.getModeTop(activeLbMode, activeLbType, 50);
    }

    const user = Auth.getCurrentUser();
    const tbody = document.getElementById('lb-score-tbody');
    if (!tbody) return;
    const users = Auth.getUsers() || {};
    tbody.innerHTML = entries.length === 0
      ? '<tr><td colspan="5" class="lb-empty">No entries yet — be the first!</td></tr>'
      : entries.map(e => {
          const profile = users[e.username.toLowerCase()];
          let titleHtml = '';
          let iconsHtml = '';
          if (profile) {
            const lvlInfo = Achievements.getLevelInfo(profile);
            const activeTitle = profile.customization?.activeTitle || 'Animal Rookie';
            titleHtml = `<div class="user-title-sub">LV ${lvlInfo.level} · ${activeTitle}</div>`;
            
            const showcase = profile.customization?.showcase || [];
            showcase.forEach(aid => {
              const userAchs = Achievements.getUserAchievements(profile);
              const achDef = userAchs.find(a => a.id === aid);
              if (achDef && achDef.unlocked) {
                iconsHtml += `<span title="${achDef.title}" style="margin-left:4px;cursor:help">${achDef.icon}</span>`;
              }
            });
          }
          return `
            <tr class="${user && e.username === user.username ? 'lb-highlight' : ''}">
              <td class="lb-rank">${getRankIcon(e.rank)}</td>
              <td class="lb-username">${escapeHtml(e.username)}${iconsHtml}${titleHtml}</td>
              <td class="lb-score">${e.score.toLocaleString()}</td>
              <td class="lb-acc">${e.accuracy || 0}%</td>
              <td class="lb-date">${Stats.formatDate(e.date)}</td>
            </tr>
          `;
        }).join('');
  }

  function renderStreakLeaderboard() {
    document.querySelectorAll('.lb-streak-time-tab').forEach(t => t.classList.remove('active'));
    const tab = document.getElementById('lb-streak-time-' + activeLbType);
    if (tab) tab.classList.add('active');

    const entries = Leaderboard.getStreakTop(activeLbType, 50);
    const user = Auth.getCurrentUser();
    const tbody = document.getElementById('lb-streak-tbody');
    if (!tbody) return;
    tbody.innerHTML = entries.length === 0
      ? '<tr><td colspan="4" class="lb-empty">No streak records yet!</td></tr>'
      : entries.map(e => `
        <tr class="${user && e.username === user.username ? 'lb-highlight' : ''}">
          <td class="lb-rank">${getRankIcon(e.rank)}</td>
          <td class="lb-username">${escapeHtml(e.username)}</td>
          <td class="lb-score" style="color:var(--color-warn)">🔥 ${e.streak}</td>
          <td class="lb-date">${Stats.formatDate(e.date)}</td>
        </tr>
      `).join('');
  }

  function renderFastest50Leaderboard() {
    const entries = Leaderboard.getFastest50Top(50);
    const user = Auth.getCurrentUser();
    const tbody = document.getElementById('lb-fastest50-tbody');
    if (!tbody) return;
    tbody.innerHTML = entries.length === 0
      ? '<tr><td colspan="4" class="lb-empty">Nobody has hit a 50-streak yet. You could be first!</td></tr>'
      : entries.map(e => `
        <tr class="${user && e.username === user.username ? 'lb-highlight' : ''}">
          <td class="lb-rank">${getRankIcon(e.rank)}</td>
          <td class="lb-username">${escapeHtml(e.username)}</td>
          <td class="lb-score" style="color:var(--color-epic)">⚡ ${Stats.formatDuration(e.timeMs)}</td>
          <td class="lb-date">${Stats.formatDate(e.date)}</td>
        </tr>
      `).join('');
  }

  function getRankIcon(rank) {
    if (rank === 1) return '🥇';
    if (rank === 2) return '🥈';
    if (rank === 3) return '🥉';
    return `#${rank}`;
  }

  // ---- Collection ----
  // activeRarityFilter and activeSearchTerm are module-level so search + filter compose
  let activeRarityFilter = null;
  let activeSearchTerm   = '';

  function renderCollection(filterRarity, searchTerm) {
    if (filterRarity !== undefined) activeRarityFilter = filterRarity;
    if (searchTerm   !== undefined) activeSearchTerm   = searchTerm;

    const user = Auth.getCurrentUser();
    const grouped = Collection.getCollectionByRarity(user);
    const container = document.getElementById('collection-grid');
    const pctEl = document.getElementById('collection-pct');
    if (!container) return;

    const pct = Collection.getCompletionPercent(user);
    if (pctEl) {
      pctEl.textContent = `${pct}% Complete`;
      pctEl.style.display = (window.Settings && !window.Settings.get('showCollectionCompletionPct')) ? 'none' : '';
    }

    const raritiesOrder = ['MYTHICAL','LEGENDARY','EPIC','RARE','UNCOMMON','COMMON'];
    const searchLower = activeSearchTerm.toLowerCase().trim();

    let html = '';
    let totalShown = 0;
    raritiesOrder.forEach(rkey => {
      if (activeRarityFilter && activeRarityFilter !== rkey) return;
      let animals = grouped[rkey] || [];

      // Apply search filter (only unlocked animals have names; locked show as ???)
      if (searchLower) {
        animals = animals.filter(a => a.unlocked && a.name.toLowerCase().includes(searchLower));
      }

      if (animals.length === 0) return;

      const r = window.AnimalData.RARITY[rkey];
      const unlockedCount = animals.filter(a => a.unlocked).length;
      const totalCount    = animals.length;
      totalShown += animals.length;

      let titleSuffix = ` (${unlockedCount} / ${totalCount})`;

      html += `<div class="col-section">
        <h3 class="col-section-title" style="color:${r.color}">${r.icon} ${r.label}${titleSuffix}</h3>
        <div class="col-row">`;

      animals.forEach(a => {
        if (a.unlocked) {
          const showDate = !window.Settings || window.Settings.get('showDiscoveryDate');
          html += `
            <div class="col-card unlocked rarity-card-${r.id}" title="${a.name}">
              <div class="col-card-img-wrapper">
                <img class="col-card-img" src="${a.discoveryImage || 'https://via.placeholder.com/300'}" alt="${a.name}" loading="lazy" />
                <span class="col-card-emoji-badge">${a.emoji}</span>
              </div>
              <div class="col-card-info">
                <div class="col-card-name">${a.name}</div>
                <span class="col-card-rarity-label" style="color:${r.color}">${r.icon} ${r.label}</span>
                <div class="col-card-found">Found: ${a.timesFound} ${a.timesFound === 1 ? 'time' : 'times'}</div>
                ${showDate ? `<div class="col-card-date">Discovered: ${Stats.formatDate(a.discoveryDate)}</div>` : ''}
              </div>
            </div>`;
        } else {
          if (rkey !== 'MYTHICAL') {
            html += `
              <div class="col-card locked rarity-card-${r.id}">
                <div class="col-card-img-wrapper silhouette">
                  <div class="col-card-placeholder-silhouette">🐾</div>
                </div>
                <div class="col-card-info">
                  <div class="col-card-name">???</div>
                  <span class="col-card-rarity-label" style="color:var(--text-muted)">Unknown Animal</span>
                  <div class="col-card-found">Not yet found</div>
                </div>
              </div>`;
          }
        }
      });
      html += `</div></div>`;
    });

    if (totalShown === 0) {
      html = searchLower
        ? `<p class="col-empty">No animals found matching "<strong>${escapeHtml(activeSearchTerm)}</strong>"</p>`
        : '<p class="col-empty">Play games to unlock animals!</p>';
    }

    container.innerHTML = html;
  }

  // ---- Profile ----
  // ---- Profile ----
  function toggleShowcase(aid) {
    const user = Auth.getCurrentUser();
    if (!user || user.isGuest) return;
    user.customization = user.customization || { showcase: [], activeTitle: 'Animal Rookie', border: 'none' };
    const sc = user.customization.showcase || [];
    const idx = sc.indexOf(aid);
    if (idx >= 0) {
      sc.splice(idx, 1);
      AudioEngine.play('click');
    } else {
      if (sc.length >= 3) {
        UI.toast('Showcase is full! Unselect an achievement first.', 'error');
        return;
      }
      sc.push(aid);
      AudioEngine.play('achievement');
    }
    user.customization.showcase = sc;
    Auth.saveUserData({ customization: user.customization });
    renderProfile();
  }

  function renderProfile() {
    const user   = Auth.getCurrentUser();
    const stats  = Stats.getStats(user);
    const history= Stats.getScoreHistory(user);
    const el = (id) => document.getElementById(id);

    if (el('prof-username')) el('prof-username').textContent = user?.username || 'Guest';
    if (el('prof-guest-note')) el('prof-guest-note').style.display = user?.isGuest ? '' : 'none';

    // Renders Level, XP progress
    const lvl = Achievements.getLevelInfo(user);
    const lvlBadge = el('prof-level-badge');
    if (lvlBadge) {
      lvlBadge.textContent = `LV ${lvl.level}`;
      // Apply level border style based on tier
      const borderClass = lvl.level >= 50 ? 'border-mythical' : lvl.level >= 30 ? 'border-epic' : lvl.level >= 20 ? 'border-gold' : lvl.level >= 10 ? 'border-silver' : 'border-none';
      const avatar = el('prof-avatar');
      if (avatar) {
        avatar.className = 'profile-avatar'; // Reset
        avatar.classList.add(borderClass);
      }
    }
    if (el('prof-xp-text')) el('prof-xp-text').textContent = `${lvl.xpInLevel} / ${lvl.nextLevelXP} XP`;
    const xpFill = el('prof-xp-fill');
    if (xpFill) xpFill.style.width = `${lvl.pct}%`;

    // Title selection & unlocked titles listing
    const titles = user?.unlockedTitles || ['Animal Rookie'];
    const activeTitle = user?.customization?.activeTitle || 'Animal Rookie';
    if (el('prof-active-title')) el('prof-active-title').textContent = activeTitle;

    const titleSelect = el('prof-title-select');
    if (titleSelect) {
      titleSelect.innerHTML = titles.map(t => `<option value="${t}" ${t === activeTitle ? 'selected' : ''}>${t}</option>`).join('');
      if (!titleSelect.dataset.bound) {
        titleSelect.dataset.bound = "true";
        titleSelect.addEventListener('change', (e) => {
          const freshUser = Auth.getCurrentUser();
          if (freshUser && !freshUser.isGuest) {
            freshUser.customization = freshUser.customization || { showcase: [], activeTitle: 'Animal Rookie', border: 'none' };
            freshUser.customization.activeTitle = e.target.value;
            Auth.saveUserData({ customization: freshUser.customization });
            if (el('prof-active-title')) el('prof-active-title').textContent = e.target.value;
            UI.toast(`Active Title changed to ${e.target.value}!`, 'success');
          }
        });
      }
    }

    // Showcase render
    const showcaseGrid = el('profile-showcase-grid');
    if (showcaseGrid && user) {
      const showcaseIds = user.customization?.showcase || [];
      const userAchs = Achievements.getUserAchievements(user);
      const showcased = userAchs.filter(a => showcaseIds.includes(a.id));
      showcaseGrid.innerHTML = showcased.length === 0
        ? '<div style="color:var(--text-muted);font-size:0.85rem;padding:8px">No showcased achievements yet. Click unlocked achievements below to showcase them!</div>'
        : showcased.map(a => `
            <div class="showcase-card">
              <span class="showcase-card-icon">${a.icon}</span>
              <div>
                <div class="showcase-card-title">${a.title}</div>
                <div class="showcase-card-desc">${a.desc}</div>
              </div>
            </div>
          `).join('');
    }

    // Bind dropdown change listener if not already bound
    const selectEl = el('profile-mode-select');
    if (selectEl && !selectEl.dataset.bound) {
      selectEl.dataset.bound = "true";
      selectEl.addEventListener('change', () => {
        renderProfileStats(selectEl.value);
      });
    }

    if (selectEl) selectEl.value = 'overall';
    renderProfileStats('overall');

    // Score history
    const histEl = el('score-history-list');
    if (histEl) {
      histEl.innerHTML = history.length === 0
        ? '<li class="hist-empty">No games played yet.</li>'
        : history.slice(0, 20).map(h => `
          <li class="hist-item">
            <span class="hist-date">${Stats.formatDate(h.date)}</span>
            <span class="hist-score">${h.score.toLocaleString()} pts</span>
            <span class="hist-acc">${h.accuracy}%</span>
            <span class="hist-animals">${h.animalsGuessed} correct</span>
            ${h.longestStreak ? `<span class="hist-streak">🔥${h.longestStreak}</span>` : ''}
            <span class="hist-mode">${h.mode || 'unlimited'}</span>
          </li>
        `).join('');
    }

    // Achievements grid rendering — with progress bars for locked achievements
    const achEl = el('achievements-grid');
    if (achEl) {
      const all = Achievements.getUserAchievements(user);
      const showcaseIds = user?.customization?.showcase || [];
      const stats = Stats.getStats(user) || {};
      const colPct = Collection.getCompletionPercent(user);

      achEl.innerHTML = all.map(a => {
        // Compute progress for common achievement types (best-effort)
        let progressHtml = '';
        if (!a.unlocked && a.id) {
          let current = 0, total = 0;
          const id = a.id;
          if (id.startsWith('correct_')) {
            total = parseInt(id.split('_')[1]) || 0;
            current = Math.min(stats.totalAnimalsGuessed || 0, total);
          } else if (id.startsWith('streak_')) {
            total = parseInt(id.split('_')[1]) || 0;
            current = Math.min(stats.longestStreak || 0, total);
          } else if (id.startsWith('discover_')) {
            total = parseInt(id.split('_')[1]) || 0;
            const collectionCount = window.AnimalData
              ? (Collection.getCollectionByRarity(user) ? Object.values(Collection.getCollectionByRarity(user)).flat().filter(x => x.unlocked).length : 0)
              : 0;
            current = Math.min(collectionCount, total);
          } else if (id.startsWith('comp_')) {
            total = parseInt(id.split('_')[1]) || 0;
            current = Math.min(colPct, total);
          } else if (id.startsWith('blur_') && !isNaN(id.split('_')[1])) {
            total = parseInt(id.split('_')[1]) || 0;
            current = Math.min(stats.totalEarlyGuesses || 0, total);
          } else if (id.startsWith('myth_') && !isNaN(id.split('_')[1])) {
            total = parseInt(id.split('_')[1]) || 0;
            current = Math.min(stats.mythicalFound || 0, total);
          }
          if (total > 0) {
            const pct = Math.min(100, Math.round((current / total) * 100));
            progressHtml = `
              <div class="ach-progress-row" title="${current} / ${total}">
                <div class="ach-progress-bar"><div class="ach-progress-fill" style="width:${pct}%"></div></div>
                <span class="ach-progress-label">${current.toLocaleString()} / ${total.toLocaleString()}</span>
              </div>`;
          }
        }

        return `
          <div class="ach-card ${a.unlocked ? 'unlocked' : 'locked'} ${showcaseIds.includes(a.id) ? 'showcased' : ''}" data-ach-id="${a.id}">
            <div class="ach-icon">${a.unlocked ? a.icon : '🔒'}</div>
            <div class="ach-title">${a.unlocked ? a.title : (a.secret ? '???' : a.title)}</div>
            <div class="ach-desc">${a.unlocked ? a.desc : (a.secret ? 'Hidden achievement' : a.desc)}</div>
            ${progressHtml}
            ${a.unlocked ? `<div class="ach-xp-reward">+${a.xp} XP</div>` : ''}
          </div>`;
      }).join('');

      // Add click toggles on cards if not already bound
      if (!achEl.dataset.bound) {
        achEl.dataset.bound = "true";
        achEl.addEventListener('click', (e) => {
          const card = e.target.closest('.ach-card');
          if (card && card.classList.contains('unlocked')) {
            toggleShowcase(card.dataset.achId);
          }
        });
      }
    }
  }

  function renderProfileStats(modeVal) {
    const user = Auth.getCurrentUser();
    const stats = Stats.getStats(user);
    const colPct = Collection.getCompletionPercent(user);
    const el = (id) => document.getElementById(id);
    const titleEl = el('profile-stats-title');
    const gridEl = el('profile-stats-grid');
    const streakTitleEl = el('profile-streak-title');
    const streakGridEl = el('profile-streak-grid');

    if (!gridEl) return;

    if (modeVal === 'overall') {
      if (titleEl) titleEl.textContent = '📈 Core Stats';
      if (streakTitleEl) streakTitleEl.style.display = '';
      if (streakGridEl) streakGridEl.style.display = '';

      const statMap = {
        'stat-highscore':       (stats.highScore || 0).toLocaleString(),
        'stat-total-points':    (stats.totalPoints || 0).toLocaleString(),
        'stat-fastest':         Stats.formatTime(stats.fastestAnswer),
        'stat-total-guessed':   (stats.totalAnimalsGuessed || 0).toLocaleString(),
        'stat-accuracy':        (stats.accuracy || 0) + '%',
        'stat-mythical':        stats.mythicalFound || 0,
        'stat-early-guesses':   (stats.totalEarlyGuesses || 0).toLocaleString(),
        'stat-collection-pct':  colPct + '%',
        'stat-games':           stats.totalGamesPlayed || 0,
        // streak stats
        'stat-streak':          stats.currentStreak || 0,
        'stat-longest-streak':  stats.longestStreak || 0,
        'stat-streak-milestones': stats.totalStreakMilestones || 0,
        'stat-streaks5':        stats.streaks5plus || 0,
        'stat-streaks10':       stats.streaks10plus || 0,
        'stat-streaks25':       stats.streaks25plus || 0,
        'stat-streaks50':       stats.streaks50plus || 0
      };

      gridEl.innerHTML = `
        <div class="stat-card"><div class="stat-card-value" id="stat-highscore">${statMap['stat-highscore']}</div><div class="stat-card-label">High Score</div></div>
        <div class="stat-card"><div class="stat-card-value" id="stat-total-points">${statMap['stat-total-points']}</div><div class="stat-card-label">Total Points</div></div>
        <div class="stat-card"><div class="stat-card-value" id="stat-fastest">${statMap['stat-fastest']}</div><div class="stat-card-label">Fastest Answer</div></div>
        <div class="stat-card" style="${(window.Settings && !window.Settings.get('displayTotalAnimalsFound')) ? 'display:none' : ''}"><div class="stat-card-value" id="stat-total-guessed">${statMap['stat-total-guessed']}</div><div class="stat-card-label">Animals Guessed</div></div>
        <div class="stat-card"><div class="stat-card-value" id="stat-accuracy">${statMap['stat-accuracy']}</div><div class="stat-card-label">Accuracy</div></div>
        <div class="stat-card" style="${(window.Settings && !window.Settings.get('displayMythicalCount')) ? 'display:none' : ''}"><div class="stat-card-value" id="stat-mythical">${statMap['stat-mythical']}</div><div class="stat-card-label">Mythical Found</div></div>
        <div class="stat-card"><div class="stat-card-value" id="stat-early-guesses">${statMap['stat-early-guesses']}</div><div class="stat-card-label">Early Guesses</div></div>
        <div class="stat-card" style="${(window.Settings && !window.Settings.get('displayCollectionPct')) ? 'display:none' : ''}"><div class="stat-card-value" id="stat-collection-pct">${statMap['stat-collection-pct']}</div><div class="stat-card-label">Collection</div></div>
        <div class="stat-card"><div class="stat-card-value" id="stat-games">${statMap['stat-games']}</div><div class="stat-card-label">Games Played</div></div>
      `;

      // Re-populate the streak grid values just in case
      Object.entries(statMap).forEach(([id, val]) => {
        const item = el(id);
        if (item && (id.startsWith('stat-streak') || id.startsWith('stat-streaks'))) {
          item.textContent = val;
        }
      });

      const longestStreakCard = el('stat-longest-streak')?.closest('.stat-card');
      if (longestStreakCard) {
        longestStreakCard.style.display = (window.Settings && !window.Settings.get('displayBestStreak')) ? 'none' : '';
      }

      const streakRankEl = el('prof-streak-rank');
      if (streakRankEl && user && !user.isGuest) {
        const allTimeStreakTop = Leaderboard.getStreakTop('alltime', 100);
        const rank = allTimeStreakTop.findIndex(e => e.username === user.username);
        streakRankEl.textContent = rank >= 0 ? `#${rank + 1} All-Time` : '—';
      } else if (streakRankEl) {
        streakRankEl.textContent = '—';
      }

    } else {
      if (streakTitleEl) streakTitleEl.style.display = 'none';
      if (streakGridEl) streakGridEl.style.display = 'none';

      const modeLabels = {
        'blurred_unlimited': 'Blurred Unlimited',
        'blurred_1min': 'Blurred 1 Min',
        'blurred_2min': 'Blurred 2 Min',
        'blurred_3min': 'Blurred 3 Min',
        'blurred_4min': 'Blurred 4 Min',
        'blurred_5min': 'Blurred 5 Min',
        'blurred_10min': 'Blurred 10 Min'
      };

      if (titleEl) titleEl.textContent = `🌫️ ${modeLabels[modeVal]} Stats`;

      const b = stats.blurred?.[modeVal] || {
        highScore: 0,
        gamesPlayed: 0,
        bestAccuracy: 0,
        longestStreak: 0,
        fastestGuess: null,
        totalGuessTime: 0,
        totalGuesses: 0,
        totalBlurPercentageAtGuess: 0,
        animalsGuessed: 0,
        mythicalsFound: 0,
        collectionProgress: 0,
        mostMythicalsInRun: 0,
        longestSessionTime: 0
      };

      const avgTime = b.totalGuesses > 0 ? (b.totalGuessTime / b.totalGuesses / 1000).toFixed(1) + 's' : '—';
      const avgBlur = b.totalGuesses > 0 ? Math.round(b.totalBlurPercentageAtGuess / b.totalGuesses) + '%' : '—';
      const fastest = b.fastestGuess !== null ? (b.fastestGuess / 1000).toFixed(1) + 's' : '—';

      let extraHtml = '';
      if (modeVal === 'blurred_unlimited') {
        extraHtml = `
          <div class="stat-card" style="border-color:var(--color-mythical)"><div class="stat-card-value" style="color:var(--color-mythical)">${b.mostMythicalsInRun || 0}</div><div class="stat-card-label">Most Mythicals in Run</div></div>
          <div class="stat-card" style="border-color:var(--color-epic)"><div class="stat-card-value" style="color:var(--color-epic)">${Stats.formatDuration(b.longestSessionTime)}</div><div class="stat-card-label">Longest Play Session</div></div>
        `;
      }

      gridEl.innerHTML = `
        <div class="stat-card"><div class="stat-card-value">${b.highScore.toLocaleString()}</div><div class="stat-card-label">Highest Score</div></div>
        <div class="stat-card"><div class="stat-card-value">${b.gamesPlayed}</div><div class="stat-card-label">Games Played</div></div>
        <div class="stat-card"><div class="stat-card-value">${b.bestAccuracy}%</div><div class="stat-card-label">Best Accuracy</div></div>
        <div class="stat-card" style="border-color:var(--color-warn)"><div class="stat-card-value" style="color:var(--color-warn)">${b.longestStreak}</div><div class="stat-card-label">Longest Streak</div></div>
        <div class="stat-card"><div class="stat-card-value">${fastest}</div><div class="stat-card-label">Fastest Guess</div></div>
        <div class="stat-card"><div class="stat-card-value">${avgTime}</div><div class="stat-card-label">Average Guess Time</div></div>
        <div class="stat-card"><div class="stat-card-value">${avgBlur}</div><div class="stat-card-label">Average Blur % at Guess</div></div>
        <div class="stat-card"><div class="stat-card-value">${b.animalsGuessed.toLocaleString()}</div><div class="stat-card-label">Animals Guessed</div></div>
        <div class="stat-card"><div class="stat-card-value">${b.mythicalsFound}</div><div class="stat-card-label">Mythicals Found</div></div>
        <div class="stat-card"><div class="stat-card-value">${b.collectionProgress}%</div><div class="stat-card-label">Collection Progress</div></div>
        ${extraHtml}
      `;
    }
  }

  // ---- Settings ----
  function renderSettings() {
    const volSlider = document.getElementById('vol-slider');
    const muteBtn   = document.getElementById('mute-btn');
    if (volSlider) volSlider.value = AudioEngine.getVolume() * 100;
    if (muteBtn)   muteBtn.textContent = AudioEngine.isMuted() ? '🔇 Unmute' : '🔊 Mute';

    if (!window.Settings) return;
    const all = window.Settings.getAll();

    // Populate dropdowns
    const dropdowns = [
      'theme', 'backgroundBrightness', 'glowIntensity', 'buttonStyle', 'animationSpeed', 'fireworkIntensity'
    ];
    dropdowns.forEach(key => {
      const el = document.getElementById('setting-' + key);
      if (el) el.value = all[key];
    });

    // Populate checkboxes
    const checkboxes = [
      'backgroundGrid', 'fireworks', 'confetti', 'particleEffects', 'screenGlowEffects', 'screenShake',
      'popupAchievement', 'popupAnimalDiscovery', 'popupMythicalDiscovery', 'popupRareAnimal', 'popupLegendaryAnimal',
      'popupBlurBonus', 'popupHighScore', 'popupCollectionCompletion', 'popupLeaderboardPosition',
      'soundAchievement', 'soundDiscovery', 'soundMythical', 'soundCelebration', 'soundLeaderboard',
      'showDiscoveryDate', 'showAnimalFacts', 'showScientificNames', 'showHabitatInformation', 'showCollectionCompletionPct',
      'displayFavoriteAnimal', 'displayCollectionPct', 'displayMythicalCount', 'displayBestStreak', 'displayTotalAnimalsFound',
      'autoNextAnimal', 'skipConfirmation', 'largeTextMode', 'compactUiMode', 'performanceMode'
    ];
    checkboxes.forEach(key => {
      const el = document.getElementById('setting-' + key);
      if (el) el.checked = !!all[key];
    });

    // Export area
    const exportArea = document.getElementById('settings-export-area');
    if (exportArea) {
      exportArea.value = window.Settings.exportJSON();
    }
  }

  // ---- Event Bindings ----
  function bindGlobalEvents() {
    // Auth tabs
    document.getElementById('tab-login')?.addEventListener('click',  () => { AudioEngine.play('click'); renderAuth('login'); });
    document.getElementById('tab-signup')?.addEventListener('click', () => { AudioEngine.play('click'); renderAuth('signup'); });

    // Login form
    document.getElementById('login-form')?.addEventListener('submit', e => {
      e.preventDefault();
      const result = Auth.login(
        document.getElementById('login-username').value.trim(),
        document.getElementById('login-password').value
      );
      if (result.success) { AudioEngine.play('correct'); showScreen('menu'); renderMenu(); }
      else UI.toast(result.error, 'error');
    });

    // Signup form
    document.getElementById('signup-form')?.addEventListener('submit', e => {
      e.preventDefault();
      const result = Auth.signUp(
        document.getElementById('signup-username').value.trim(),
        document.getElementById('signup-password').value
      );
      if (result.success) {
        AudioEngine.play('achievement'); showScreen('menu'); renderMenu();
        UI.toast('Welcome to Animal Guesser! 🎉', 'success');
      } else UI.toast(result.error, 'error');
    });

    // Guest
    document.getElementById('guest-btn')?.addEventListener('click', () => {
      AudioEngine.play('click'); Auth.loginAsGuest(); showScreen('menu'); renderMenu();
    });

    // Menu
    document.getElementById('btn-play')?.addEventListener('click', () => {
      AudioEngine.play('click'); AudioEngine.resume(); renderModeSelect();
    });
    
    // Mode Selection Event Delegation
    document.getElementById('mode-grid')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-mode-id]');
      if (!btn) return;
      AudioEngine.play('click');
      selectMode(btn.dataset.modeId);
    });

    document.getElementById('blurred-mode-grid')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-mode-id]');
      if (!btn) return;
      AudioEngine.play('click');
      selectMode(btn.dataset.modeId);
    });

    document.getElementById('btn-leaderboard')?.addEventListener('click', () => {
      AudioEngine.play('click'); showScreen('leaderboard');
      renderLeaderboard('score', 'alltime', 'unlimited');
    });
    document.getElementById('btn-collection')?.addEventListener('click', () => {
      AudioEngine.play('click');
      activeRarityFilter = null;
      activeSearchTerm   = '';
      showScreen('collection');
      renderCollection();
      // Reset search input and filter buttons
      const colSearch = document.getElementById('col-search');
      if (colSearch) colSearch.value = '';
      document.querySelectorAll('.col-filter-btn').forEach(b => b.classList.remove('active'));
      document.querySelector('.col-filter-btn[data-rarity=""]')?.classList.add('active');
    });
    document.getElementById('btn-profile')?.addEventListener('click', () => {
      AudioEngine.play('click'); showScreen('profile'); renderProfile();
    });
    document.getElementById('btn-settings')?.addEventListener('click', () => {
      AudioEngine.play('click'); showScreen('settings'); renderSettings();
    });
    document.getElementById('btn-logout')?.addEventListener('click', () => {
      Auth.logout(); showScreen('auth'); renderAuth('login');
    });

    // Mode select back
    document.getElementById('mode-select-back')?.addEventListener('click', () => {
      AudioEngine.play('click'); showScreen('menu'); renderMenu();
    });

    // Skip / End game
    document.getElementById('skip-btn')?.addEventListener('click', () => { AudioEngine.play('skip'); Game.skipAnimal(); });
    document.getElementById('end-game-btn')?.addEventListener('click', () => Game.endGame());



    // Game over
    document.getElementById('go-play-again')?.addEventListener('click', () => {
      AudioEngine.play('click'); renderModeSelect();
    });
    document.getElementById('go-menu')?.addEventListener('click', () => {
      AudioEngine.play('click'); showScreen('menu'); renderMenu();
    });
    document.getElementById('go-leaderboard')?.addEventListener('click', () => {
      AudioEngine.play('click'); showScreen('leaderboard');
      renderLeaderboard('score', 'alltime', 'unlimited');
    });

    // Leaderboard category tabs
    ['score','streak','fastest50'].forEach(cat => {
      document.getElementById('lb-cat-' + cat)?.addEventListener('click', () => {
        AudioEngine.play('click'); renderLeaderboard(cat);
      });
    });
    // Score time tabs
    ['daily','weekly','monthly','alltime'].forEach(type => {
      document.getElementById('lb-time-' + type)?.addEventListener('click', () => {
        AudioEngine.play('click'); activeLbType = type; renderLeaderboard('score');
      });
    });
    // Score mode tabs
    ['unlimited','1min','2min','3min','4min','5min','10min','blurred_1min','blurred_2min','blurred_3min','blurred_4min','blurred_5min','blurred_10min'].forEach(m => {
      document.getElementById('lb-mode-' + m)?.addEventListener('click', () => {
        AudioEngine.play('click'); activeLbMode = m; renderLeaderboard('score');
      });
    });
    // Streak time tabs
    ['daily','weekly','monthly','alltime'].forEach(type => {
      document.getElementById('lb-streak-time-' + type)?.addEventListener('click', () => {
        AudioEngine.play('click'); activeLbType = type; renderLeaderboard('streak');
      });
    });

    // Back buttons
    document.querySelectorAll('.back-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        AudioEngine.play('click');
        if (document.getElementById('screen-blurredselect').classList.contains('screen-active')) {
          showScreen('modeselect');
        } else {
          showScreen('menu');
          renderMenu();
        }
      });
    });

    // Settings
    document.getElementById('vol-slider')?.addEventListener('input', e => {
      if (window.Settings) {
        window.Settings.set('volume', e.target.value / 100);
      } else {
        AudioEngine.setVolume(e.target.value / 100);
      }
    });
    document.getElementById('mute-btn')?.addEventListener('click', () => {
      if (window.Settings) {
        const currentMuted = window.Settings.get('muted');
        window.Settings.set('muted', !currentMuted);
        document.getElementById('mute-btn').textContent = !currentMuted ? '🔇 Unmute' : '🔊 Mute';
      } else {
        const muted = AudioEngine.toggleMute();
        document.getElementById('mute-btn').textContent = muted ? '🔇 Unmute' : '🔊 Mute';
      }
      AudioEngine.play('click');
    });

    // Bind all Customization settings inputs
    if (window.Settings) {
      const dropdowns = [
        'theme', 'backgroundBrightness', 'glowIntensity', 'buttonStyle', 'animationSpeed', 'fireworkIntensity'
      ];
      dropdowns.forEach(key => {
        document.getElementById('setting-' + key)?.addEventListener('change', (e) => {
          window.Settings.set(key, e.target.value);
          const exportArea = document.getElementById('settings-export-area');
          if (exportArea) exportArea.value = window.Settings.exportJSON();
        });
      });

      const checkboxes = [
        'backgroundGrid', 'fireworks', 'confetti', 'particleEffects', 'screenGlowEffects', 'screenShake',
        'popupAchievement', 'popupAnimalDiscovery', 'popupMythicalDiscovery', 'popupRareAnimal', 'popupLegendaryAnimal',
        'popupBlurBonus', 'popupHighScore', 'popupCollectionCompletion', 'popupLeaderboardPosition',
        'soundAchievement', 'soundDiscovery', 'soundMythical', 'soundCelebration', 'soundLeaderboard',
        'showDiscoveryDate', 'showAnimalFacts', 'showScientificNames', 'showHabitatInformation', 'showCollectionCompletionPct',
        'displayFavoriteAnimal', 'displayCollectionPct', 'displayMythicalCount', 'displayBestStreak', 'displayTotalAnimalsFound',
        'autoNextAnimal', 'skipConfirmation', 'largeTextMode', 'compactUiMode', 'performanceMode'
      ];
      checkboxes.forEach(key => {
        document.getElementById('setting-' + key)?.addEventListener('change', (e) => {
          window.Settings.set(key, e.target.checked);
          const exportArea = document.getElementById('settings-export-area');
          if (exportArea) exportArea.value = window.Settings.exportJSON();
        });
      });

      // Settings management buttons
      document.getElementById('btn-copy-settings')?.addEventListener('click', () => {
        AudioEngine.play('click');
        const exportArea = document.getElementById('settings-export-area');
        if (exportArea) {
          exportArea.select();
          navigator.clipboard.writeText(exportArea.value)
            .then(() => UI.toast('Configuration copied to clipboard! 📋', 'success'))
            .catch(() => UI.toast('Failed to copy configuration', 'error'));
        }
      });

      document.getElementById('btn-import-settings')?.addEventListener('click', () => {
        AudioEngine.play('click');
        const importArea = document.getElementById('settings-import-area');
        if (importArea && importArea.value.trim()) {
          const res = window.Settings.importJSON(importArea.value.trim());
          if (res.success) {
            UI.toast('Configuration imported successfully! 📥', 'success');
            importArea.value = '';
            renderSettings();
          } else {
            UI.toast('Import failed: ' + res.error, 'error');
          }
        } else {
          UI.toast('Please paste a configuration JSON first.', 'error');
        }
      });

      document.getElementById('btn-reset-settings')?.addEventListener('click', () => {
        AudioEngine.play('click');
        if (confirm('Reset all settings to default values?')) {
          window.Settings.reset();
          UI.toast('Settings reset to defaults.', 'info');
          renderSettings();
        }
      });
    }

    // Collection filter buttons
    document.querySelectorAll('.col-filter-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        AudioEngine.play('click');
        document.querySelectorAll('.col-filter-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        activeRarityFilter = btn.dataset.rarity || null;
        renderCollection();
      });
    });

    // Collection search bar
    const colSearch = document.getElementById('col-search');
    if (colSearch) {
      colSearch.addEventListener('input', () => {
        renderCollection(undefined, colSearch.value);
      });
    }

    document.addEventListener('click', () => AudioEngine.resume(), { once: true });
  }

  function escapeHtml(str) {
    return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }

  return { init, showScreen, showGameOver, renderMenu, selectMode };
})();

window.App = App;
window.addEventListener('DOMContentLoaded', () => App.init());
