// Animal Guesser - Statistics System (v2 - enhanced streak tracking)
'use strict';

const Stats = (() => {
  function updateStats(user, runData) {
    if (!user || user.isGuest) return;
    const stats = user.stats || Auth.getDefaultStats();

    // Core counters
    stats.totalGamesPlayed = (stats.totalGamesPlayed || 0) + 1;
    stats.totalPoints      = (stats.totalPoints || 0) + runData.score;
    stats.totalAnimalsGuessed = (stats.totalAnimalsGuessed || 0) + runData.correct;
    stats.totalCorrect     = (stats.totalCorrect || 0) + runData.correct;
    stats.totalAnswered    = (stats.totalAnswered || 0) + runData.answered;

    if (runData.score > (stats.highScore || 0)) stats.highScore = runData.score;

    if (runData.fastestAnswer !== null && runData.fastestAnswer > 0) {
      if (stats.fastestAnswer === null || runData.fastestAnswer < stats.fastestAnswer) {
        stats.fastestAnswer = runData.fastestAnswer;
      }
    }

    if (runData.mythicalFound) {
      stats.mythicalFound = (stats.mythicalFound || 0) + runData.mythicalFound;
    }
    if (runData.earlyGuesses) {
      stats.totalEarlyGuesses = (stats.totalEarlyGuesses || 0) + runData.earlyGuesses;
    }

    // Accuracy
    stats.accuracy = stats.totalAnswered > 0
      ? Math.round((stats.totalCorrect / stats.totalAnswered) * 100)
      : 0;

    // Streak tracking
    const runStreak = runData.longestStreak || 0;
    stats.currentStreak = runData.endStreak || 0;
    if (runStreak > (stats.longestStreak || 0)) stats.longestStreak = runStreak;

    // Streak milestone counters
    if (runStreak >= 5)  stats.streaks5plus  = (stats.streaks5plus  || 0) + 1;
    if (runStreak >= 10) stats.streaks10plus = (stats.streaks10plus || 0) + 1;
    if (runStreak >= 25) stats.streaks25plus = (stats.streaks25plus || 0) + 1;
    if (runStreak >= 50) stats.streaks50plus = (stats.streaks50plus || 0) + 1;
    stats.totalStreakMilestones = (stats.totalStreakMilestones || 0) + (runData.streakMilestonesReached || 0);

    // Score history
    const history = user.scoreHistory || [];
    history.unshift({
      date: Date.now(),
      score: runData.score,
      accuracy: runData.answered > 0 ? Math.round((runData.correct / runData.answered) * 100) : 0,
      animalsGuessed: runData.correct,
      timePlayed: runData.timePlayed,
      longestStreak: runStreak,
      mode: runData.mode || 'unlimited'
    });
    const trimmedHistory = history.slice(0, 50);

    // Mode-specific statistics for Blurred Modes
    if (runData.mode && runData.mode.startsWith('blurred_')) {
      stats.blurred = stats.blurred || {};
      stats.blurred[runData.mode] = stats.blurred[runData.mode] || {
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

      const b = stats.blurred[runData.mode];
      b.gamesPlayed = (b.gamesPlayed || 0) + 1;
      b.highScore = Math.max(b.highScore || 0, runData.score);
      
      const runAcc = runData.answered > 0 ? Math.round((runData.correct / runData.answered) * 100) : 0;
      b.bestAccuracy = Math.max(b.bestAccuracy || 0, runAcc);
      b.longestStreak = Math.max(b.longestStreak || 0, runStreak);
      
      if (runData.fastestAnswer !== null && runData.fastestAnswer > 0) {
        if (b.fastestGuess === null || b.fastestGuess === undefined || runData.fastestAnswer < b.fastestGuess) {
          b.fastestGuess = runData.fastestAnswer;
        }
      }

      if (runData.correctGuesses && runData.correctGuesses.length > 0) {
        runData.correctGuesses.forEach(g => {
          b.totalGuessTime = (b.totalGuessTime || 0) + g.elapsed;
          b.totalBlurPercentageAtGuess = (b.totalBlurPercentageAtGuess || 0) + g.blurPct;
          b.totalGuesses = (b.totalGuesses || 0) + 1;
        });
      }

      b.animalsGuessed = (b.animalsGuessed || 0) + runData.correct;
      b.mythicalsFound = (b.mythicalsFound || 0) + (runData.mythicalFound || 0);
      b.collectionProgress = Collection.getCompletionPercent(user);

      if (runData.mode === 'blurred_unlimited') {
        b.mostMythicalsInRun = Math.max(b.mostMythicalsInRun || 0, runData.mythicalFound || 0);
        b.longestSessionTime = Math.max(b.longestSessionTime || 0, runData.timePlayed || 0);
      }
    }

    Auth.saveUserData({ stats, scoreHistory: trimmedHistory });
    return stats;
  }

  function getStats(user) {
    return user?.stats || Auth.getDefaultStats();
  }

  function getScoreHistory(user) {
    return user?.scoreHistory || [];
  }

  function formatTime(ms) {
    if (ms === null || ms === undefined) return '—';
    const s = (ms / 1000).toFixed(1);
    return `${s}s`;
  }

  function formatDuration(ms) {
    if (!ms) return '—';
    const m = Math.floor(ms / 60000);
    const s = Math.floor((ms % 60000) / 1000);
    return m > 0 ? `${m}m ${s}s` : `${s}s`;
  }

  function formatDate(ts) {
    return new Date(ts).toLocaleDateString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric'
    });
  }

  return { updateStats, getStats, getScoreHistory, formatTime, formatDuration, formatDate };
})();

window.Stats = Stats;
