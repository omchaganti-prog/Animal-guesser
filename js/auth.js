// Animal Guesser - Authentication System
'use strict';

const Auth = (() => {
  const USERS_KEY = 'ag_users';
  const SESSION_KEY = 'ag_session';
  let currentUser = null;

  function hashPassword(password) {
    // Simple deterministic hash (not cryptographic, but sufficient for this game)
    let hash = 5381;
    for (let i = 0; i < password.length; i++) {
      hash = ((hash << 5) + hash) + password.charCodeAt(i);
      hash |= 0;
    }
    return 'H' + Math.abs(hash).toString(36) + password.length.toString(36);
  }

  function getUsers() {
    try {
      return JSON.parse(localStorage.getItem(USERS_KEY)) || {};
    } catch { return {}; }
  }

  function saveUsers(users) {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  }

  function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  function signUp(username, password) {
    if (!username || username.length < 3) return { success: false, error: 'Username must be at least 3 characters' };
    if (!password || password.length < 4) return { success: false, error: 'Password must be at least 4 characters' };
    if (!/^[a-zA-Z0-9_]+$/.test(username)) return { success: false, error: 'Username can only contain letters, numbers, and underscores' };

    const users = getUsers();
    const key = username.toLowerCase();
    if (users[key]) return { success: false, error: 'Username already taken' };

    const user = {
      id: generateId(),
      username,
      passwordHash: hashPassword(password),
      createdAt: Date.now(),
      stats: getDefaultStats(),
      achievements: [],
      collection: [],
      scoreHistory: [],
      unlockedTitles: ['Animal Rookie'],
      customization: { activeTitle: 'Animal Rookie', showcase: [], border: 'none' },
      settings: { volume: 0.7, muted: false }
    };

    users[key] = user;
    saveUsers(users);
    currentUser = { ...user };
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ id: user.id, username, key }));
    return { success: true, user: currentUser };
  }

  function login(username, password) {
    if (!username || !password) return { success: false, error: 'Please enter username and password' };
    const users = getUsers();
    const key = username.toLowerCase();
    const user = users[key];
    if (!user) return { success: false, error: 'User not found' };
    if (user.passwordHash !== hashPassword(password)) return { success: false, error: 'Incorrect password' };

    currentUser = { ...user };
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ id: user.id, username: user.username, key }));
    return { success: true, user: currentUser };
  }

  function loginAsGuest() {
    currentUser = {
      id: 'guest_' + Date.now(),
      username: 'Guest',
      isGuest: true,
      stats: getDefaultStats(),
      achievements: [],
      collection: [],
      scoreHistory: [],
      unlockedTitles: ['Animal Rookie'],
      customization: { activeTitle: 'Animal Rookie', showcase: [], border: 'none' },
      settings: { volume: 0.7, muted: false }
    };
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ id: currentUser.id, username: 'Guest', isGuest: true }));
    return { success: true, user: currentUser };
  }

  function logout() {
    currentUser = null;
    sessionStorage.removeItem(SESSION_KEY);
  }

  function restoreSession() {
    try {
      const session = JSON.parse(sessionStorage.getItem(SESSION_KEY));
      if (!session) return null;
      if (session.isGuest) {
        currentUser = {
          id: session.id, username: 'Guest', isGuest: true,
          stats: getDefaultStats(), achievements: [], collection: [], scoreHistory: [],
          unlockedTitles: ['Animal Rookie'],
          customization: { activeTitle: 'Animal Rookie', showcase: [], border: 'none' },
          settings: { volume: 0.7, muted: false }
        };
        return currentUser;
      }
      const users = getUsers();
      const user = users[session.key];
      if (user && user.id === session.id) {
        currentUser = { ...user };
        return currentUser;
      }
    } catch {}
    return null;
  }

  function saveUserData(data) {
    if (!currentUser || currentUser.isGuest) return;
    const users = getUsers();
    const key = currentUser.username.toLowerCase();
    if (users[key]) {
      Object.assign(users[key], data);
      saveUsers(users);
      currentUser = { ...users[key] };
    }
  }

  function getDefaultStats() {
    return {
      highScore: 0,
      totalPoints: 0,
      fastestAnswer: null,
      totalAnimalsGuessed: 0,
      totalCorrect: 0,
      totalAnswered: 0,
      currentStreak: 0,
      longestStreak: 0,
      mythicalFound: 0,
      totalGamesPlayed: 0,
      accuracy: 0,
      // Streak milestone counters
      streaks5plus: 0,
      streaks10plus: 0,
      streaks25plus: 0,
      streaks50plus: 0,
      totalStreakMilestones: 0,
      // Blurred mode stats
      totalEarlyGuesses: 0,
      // Playtime counters
      totalPlaytimeMs: 0
    };
  }

  function getCurrentUser() { return currentUser; }
  function isLoggedIn() { return !!currentUser; }
  function isGuest() { return currentUser?.isGuest === true; }

  return {
    signUp, login, loginAsGuest, logout, restoreSession,
    saveUserData, getCurrentUser, isLoggedIn, isGuest, getDefaultStats, getUsers
  };
})();

window.Auth = Auth;
