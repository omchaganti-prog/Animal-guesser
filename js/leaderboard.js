// Animal Guesser - Leaderboard System (v2 - with Streak & Mode boards)
'use strict';

const Leaderboard = (() => {
  // Score leaderboard keys (original - "unlimited" mode)
  const SCORE_KEYS = {
    daily:   'ag_lb_daily',
    weekly:  'ag_lb_weekly',
    monthly: 'ag_lb_monthly',
    alltime: 'ag_lb_alltime'
  };
  // Mode-specific score keys: ag_lb_mode_1min_alltime, etc.
  const MODES = ['1min','2min','3min','4min','5min','10min','blurred','blurred_1min','blurred_2min','blurred_3min','blurred_4min','blurred_5min','blurred_10min'];
  const TIME_TYPES = ['daily','weekly','monthly','alltime'];

  // Streak leaderboard keys
  const STREAK_KEYS = {
    daily:   'ag_lb_streak_daily',
    weekly:  'ag_lb_streak_weekly',
    monthly: 'ag_lb_streak_monthly',
    alltime: 'ag_lb_streak_alltime'
  };
  const FASTEST50_KEY = 'ag_lb_fastest50';

  const MAX_ENTRIES = 100;
  const MILESTONES = [1000, 5000, 10000, 25000, 50000, 100000];

  // ---- Storage helpers ----
  function getBoard(key) {
    try { return JSON.parse(localStorage.getItem(key)) || []; } catch { return []; }
  }
  function saveBoard(key, board) {
    localStorage.setItem(key, JSON.stringify(board));
  }

  function getTimePeriodKey(type) {
    const now = new Date();
    if (type === 'daily')   return `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
    if (type === 'weekly') {
      const start = new Date(now);
      start.setDate(now.getDate() - now.getDay());
      return `w${start.getFullYear()}-${start.getMonth()}-${start.getDate()}`;
    }
    if (type === 'monthly') return `${now.getFullYear()}-${now.getMonth()}`;
    return 'all';
  }

  // ---- Anti-cheat token ----
  function generateScoreToken(sessionId, score, animals, time) {
    let hash = 0;
    const str = `${sessionId}:${score}:${animals}:${Math.floor(time)}:ag2024`;
    for (let i = 0; i < str.length; i++) {
      hash = ((hash << 5) - hash) + str.charCodeAt(i);
      hash |= 0;
    }
    return Math.abs(hash).toString(36);
  }

  function validateSubmission(entry) {
    if (!entry || typeof entry.score !== 'number') return false;
    if (entry.score < 0 || entry.score > 9999999) return false;
    if (!entry.sessionId || !entry.token) return false;
    const expected = generateScoreToken(entry.sessionId, entry.score, entry.animalsGuessed, entry.timePlayed);
    return expected === entry.token;
  }

  // ---- Generic board submit (by raw key) ----
  function submitToBoard(storageKey, type, entry, sortField = 'score', higherIsBetter = true) {
    const board = getBoard(storageKey);
    const period = getTimePeriodKey(type);
    const filtered = (type === 'alltime') ? board : board.filter(e => e.period === period);

    // Prevent duplicate session per board
    if (filtered.some(e => e.sessionId === entry.sessionId)) {
      return { success: false, error: 'Duplicate' };
    }

    filtered.push({ ...entry, period, date: Date.now() });
    filtered.sort((a, b) => higherIsBetter
      ? b[sortField] - a[sortField]
      : a[sortField] - b[sortField]
    );
    const trimmed = filtered.slice(0, MAX_ENTRIES);
    saveBoard(storageKey, trimmed);
    const rank = trimmed.findIndex(e => e.sessionId === entry.sessionId) + 1;
    return { success: true, rank };
  }

  // ---- Score Leaderboards ----
  function submit(type, entry) {
    if (entry.mode === 'blurred_unlimited') return { success: false, error: 'Blurred Unlimited has no leaderboard' };
    if (!validateSubmission(entry)) return { success: false, error: 'Invalid submission' };
    const key = SCORE_KEYS[type];
    if (!key) return { success: false, error: 'Unknown type' };
    return submitToBoard(key, type, {
      username: entry.username,
      score: entry.score,
      sessionId: entry.sessionId,
      animalsGuessed: entry.animalsGuessed,
      accuracy: entry.accuracy,
      timePlayed: entry.timePlayed,
      mode: entry.mode || 'unlimited'
    }, 'score', true);
  }

  function submitAll(entry) {
    if (entry.mode === 'blurred_unlimited') return {};
    const results = {};
    TIME_TYPES.forEach(type => { results[type] = submit(type, entry); });
    return results;
  }

  // ---- Mode-specific Score Leaderboards ----
  function getModeScoreKey(mode, type) {
    return `ag_lb_mode_${mode}_${type}`;
  }

  function submitModeScore(mode, entry) {
    if (mode === 'blurred_unlimited') return {};
    if (!validateSubmission(entry)) return {};
    const results = {};
    TIME_TYPES.forEach(type => {
      const key = getModeScoreKey(mode, type);
      results[type] = submitToBoard(key, type, {
        username: entry.username,
        score: entry.score,
        sessionId: entry.sessionId + '_mode',
        animalsGuessed: entry.animalsGuessed,
        accuracy: entry.accuracy,
        timePlayed: entry.timePlayed,
        mode
      }, 'score', true);
    });
    return results;
  }

  function getModeTop(mode, type, count = 50) {
    const key = getModeScoreKey(mode, type);
    return getTopFromKey(key, type, count, 'score', true);
  }

  // ---- Streak Leaderboards ----
  function submitStreak(entry) {
    // entry: { username, streak, sessionId, timePlayed }
    const results = {};
    TIME_TYPES.forEach(type => {
      const key = STREAK_KEYS[type];
      results[type] = submitToBoard(key, type, {
        username: entry.username,
        streak: entry.streak,
        sessionId: entry.sessionId + '_streak',
        timePlayed: entry.timePlayed
      }, 'streak', true);
    });
    return results;
  }

  function getStreakTop(type, count = 50) {
    const key = STREAK_KEYS[type];
    return getTopFromKey(key, type, count, 'streak', true);
  }

  // ---- Fastest to 50 Leaderboard ----
  function submitFastest50(entry) {
    // entry: { username, timeMs, sessionId }
    const board = getBoard(FASTEST50_KEY);
    // One entry per username (keep best time)
    const existing = board.findIndex(e => e.username === entry.username);
    if (existing >= 0) {
      if (entry.timeMs >= board[existing].timeMs) return { success: false }; // not faster
      board.splice(existing, 1);
    }
    board.push({ username: entry.username, timeMs: entry.timeMs, sessionId: entry.sessionId, date: Date.now() });
    board.sort((a, b) => a.timeMs - b.timeMs);
    const trimmed = board.slice(0, MAX_ENTRIES);
    saveBoard(FASTEST50_KEY, trimmed);
    const rank = trimmed.findIndex(e => e.username === entry.username) + 1;
    return { success: true, rank };
  }

  function getFastest50Top(count = 50) {
    const board = getBoard(FASTEST50_KEY);
    board.sort((a, b) => a.timeMs - b.timeMs);
    return board.slice(0, count).map((e, i) => ({ ...e, rank: i + 1 }));
  }

  // ---- Generic reader ----
  function getTopFromKey(key, type, count, sortField, higherIsBetter) {
    const board = getBoard(key);
    const period = getTimePeriodKey(type);
    const filtered = (type === 'alltime') ? board : board.filter(e => e.period === period);
    filtered.sort((a, b) => higherIsBetter ? b[sortField] - a[sortField] : a[sortField] - b[sortField]);
    return filtered.slice(0, count).map((e, i) => ({ ...e, rank: i + 1 }));
  }

  function getTop(type, count = 50) {
    return getTopFromKey(SCORE_KEYS[type] || SCORE_KEYS.alltime, type, count, 'score', true);
  }

  function getUserRank(type, username) {
    const board = getTop(type, MAX_ENTRIES);
    const idx = board.findIndex(e => e.username === username);
    return idx >= 0 ? idx + 1 : null;
  }

  // ---- Milestone checker ----
  function checkMilestone(currentScore, previousScore) {
    for (const m of MILESTONES) {
      if (previousScore < m && currentScore >= m) return m;
      if (currentScore === m) return m;
    }
    return null;
  }

  return {
    MILESTONES, MODES,
    // Score
    submit, submitAll, getTop, getUserRank,
    // Mode Score
    submitModeScore, getModeTop,
    // Streak
    submitStreak, getStreakTop,
    // Fastest 50
    submitFastest50, getFastest50Top,
    // Util
    checkMilestone,
    generateScoreToken
  };
})();

window.Leaderboard = Leaderboard;
