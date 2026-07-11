// Animal Guesser - Enhanced Achievement & Rewards System
'use strict';

const Achievements = (() => {

  // Difficulty Tier config
  const TIERS = {
    easy:      { xp: 100,  ap: 10,  label: 'Easy' },
    medium:    { xp: 250,  ap: 25,  label: 'Medium' },
    hard:      { xp: 500,  ap: 50,  label: 'Hard' },
    legendary: { xp: 1000, ap: 100, label: 'Legendary' }
  };

  const DEFS = [
    // Correct Answers
    { id: 'correct_10', tier: 'easy', xp: 100, ap: 10, title: 'Correct 10', desc: 'Get 10 correct answers in total', icon: '🎯', check: (s) => s.totalCorrect >= 10 },
    { id: 'correct_50', tier: 'easy', xp: 100, ap: 10, title: 'Correct 50', desc: 'Get 50 correct answers in total', icon: '🎯', check: (s) => s.totalCorrect >= 50 },
    { id: 'correct_100', tier: 'medium', xp: 250, ap: 25, title: 'Animal Hunter', desc: 'Get 100 correct answers in total', icon: '🏹', check: (s) => s.totalCorrect >= 100, rewardTitle: 'Animal Hunter' },
    { id: 'correct_250', tier: 'medium', xp: 250, ap: 25, title: 'Rare Tracker', desc: 'Get 250 correct answers in total', icon: '🔍', check: (s) => s.totalCorrect >= 250, rewardTitle: 'Rare Tracker' },
    { id: 'correct_500', tier: 'medium', xp: 250, ap: 25, title: 'Correct 500', desc: 'Get 500 correct answers in total', icon: '🎯', check: (s) => s.totalCorrect >= 500 },
    { id: 'correct_1000', tier: 'hard', xp: 500, ap: 50, title: 'Master Zoologist', desc: 'Get 1,000 correct answers in total', icon: '🏆', check: (s) => s.totalCorrect >= 1000, rewardTitle: 'Master Zoologist' },
    { id: 'correct_2500', tier: 'hard', xp: 500, ap: 50, title: 'Correct 2500', desc: 'Get 2,500 correct answers in total', icon: '🏆', check: (s) => s.totalCorrect >= 2500 },
    { id: 'correct_5000', tier: 'legendary', xp: 1000, ap: 100, title: 'Correct 5000', desc: 'Get 5,000 correct answers in total', icon: '👑', check: (s) => s.totalCorrect >= 5000 },

    // Streaks
    { id: 'streak_5', tier: 'easy', xp: 100, ap: 10, title: 'Warm Up', desc: 'Reach a 5-answer streak', icon: '🔥', check: (s) => s.longestStreak >= 5 },
    { id: 'streak_10', tier: 'easy', xp: 100, ap: 10, title: 'On a Roll', desc: 'Reach a 10-answer streak', icon: '🔥', check: (s) => s.longestStreak >= 10 },
    { id: 'streak_25', tier: 'medium', xp: 250, ap: 25, title: 'Unstoppable', desc: 'Reach a 25-answer streak', icon: '🌋', check: (s) => s.longestStreak >= 25 },
    { id: 'streak_50', tier: 'medium', xp: 250, ap: 25, title: 'Streak Specialist', desc: 'Reach a 50-answer streak', icon: '⚡', check: (s) => s.longestStreak >= 50 },
    { id: 'streak_75', tier: 'hard', xp: 500, ap: 50, title: 'Streak Master', desc: 'Reach a 75-answer streak', icon: '🌩️', check: (s) => s.longestStreak >= 75 },
    { id: 'streak_100', tier: 'hard', xp: 500, ap: 50, title: 'Streak Legend', desc: 'Reach a 100-answer streak', icon: '👑', check: (s) => s.longestStreak >= 100, rewardTitle: 'Animal Legend' },
    { id: 'streak_250', tier: 'legendary', xp: 1000, ap: 100, title: 'Ascended Streak', desc: 'Reach a 250-answer streak', icon: '🌌', check: (s) => s.longestStreak >= 250 },

    // Collection Discovered
    { id: 'discover_10', tier: 'easy', xp: 100, ap: 10, title: 'Animal Rookie', desc: 'Discover 10 animals', icon: '🗂️', check: (s, r, col) => col >= 10, rewardTitle: 'Animal Rookie' },
    { id: 'discover_25', tier: 'easy', xp: 100, ap: 10, title: 'Wildlife Scout', desc: 'Discover 25 animals', icon: '🏕️', check: (s, r, col) => col >= 25, rewardTitle: 'Wildlife Scout' },
    { id: 'discover_50', tier: 'medium', xp: 250, ap: 25, title: 'Collector', desc: 'Discover 50 animals', icon: '📚', check: (s, r, col) => col >= 50 },
    { id: 'discover_100', tier: 'medium', xp: 250, ap: 25, title: 'Biologist', desc: 'Discover 100 animals', icon: '🎓', check: (s, r, col) => col >= 100 },
    { id: 'discover_250', tier: 'hard', xp: 500, ap: 50, title: 'Grand Archivist', desc: 'Discover 250 animals', icon: '🏰', check: (s, r, col) => col >= 250 || col >= window.AnimalData.ANIMALS.length },
    { id: 'discover_500', tier: 'legendary', xp: 1000, ap: 100, title: 'Zoology Overlord', desc: 'Discover 500 animals', icon: '👑', check: (s, r, col) => col >= 500 || col >= window.AnimalData.ANIMALS.length },

    // Collection Completion %
    { id: 'comp_10', tier: 'easy', xp: 100, ap: 10, title: 'First Tenth', desc: 'Unlock 10% of the collection', icon: '📈', check: (s, r, col, pct) => pct >= 10 },
    { id: 'comp_25', tier: 'easy', xp: 100, ap: 10, title: 'Quarter Mark', desc: 'Unlock 25% of the collection', icon: '📈', check: (s, r, col, pct) => pct >= 25 },
    { id: 'comp_50', tier: 'medium', xp: 250, ap: 25, title: 'Halfway There', desc: 'Unlock 50% of the collection', icon: '🌓', check: (s, r, col, pct) => pct >= 50 },
    { id: 'comp_75', tier: 'hard', xp: 500, ap: 50, title: 'Three Quarters', desc: 'Unlock 75% of the collection', icon: '🌔', check: (s, r, col, pct) => pct >= 75 },
    { id: 'comp_100', tier: 'legendary', xp: 1000, ap: 100, title: 'Collection Master', desc: 'Unlock 100% of the collection', icon: '👑', check: (s, r, col, pct) => pct >= 100, rewardTitle: 'Collection Master' },

    // Playtime
    { id: 'time_1h', tier: 'easy', xp: 100, ap: 10, title: 'Dedicated Guessr', desc: 'Accumulate 1 hour of playtime', icon: '⏱️', check: (s) => (s.totalPlaytimeMs || 0) >= 3600000 },
    { id: 'time_5h', tier: 'medium', xp: 250, ap: 25, title: 'Half-Day Shift', desc: 'Accumulate 5 hours of playtime', icon: '⏱️', check: (s) => (s.totalPlaytimeMs || 0) >= 18000000 },
    { id: 'time_10h', tier: 'medium', xp: 250, ap: 25, title: 'Double Digit Hours', desc: 'Accumulate 10 hours of playtime', icon: '⏱️', check: (s) => (s.totalPlaytimeMs || 0) >= 36000000 },
    { id: 'time_25h', tier: 'hard', xp: 500, ap: 50, title: 'Nature Scholar', desc: 'Accumulate 25 hours of playtime', icon: '⏱️', check: (s) => (s.totalPlaytimeMs || 0) >= 90000000 },
    { id: 'time_50h', tier: 'hard', xp: 500, ap: 50, title: 'True Devotion', desc: 'Accumulate 50 hours of playtime', icon: '⏱️', check: (s) => (s.totalPlaytimeMs || 0) >= 180000000 },
    { id: 'time_100h', tier: 'legendary', xp: 1000, ap: 100, title: 'Unending Curiosity', desc: 'Accumulate 100 hours of playtime', icon: '♾️', check: (s) => (s.totalPlaytimeMs || 0) >= 360000000 },

    // Mythical
    { id: 'myth_first', tier: 'easy', xp: 100, ap: 10, title: 'Mythical Seeker', desc: 'Find your first Mythical animal', icon: '🔮', check: (s) => s.mythicalFound >= 1, rewardTitle: 'Mythical Seeker' },
    { id: 'myth_5', tier: 'medium', xp: 250, ap: 25, title: 'Mythical Hunter', desc: 'Find 5 Mythical animals', icon: '✨', check: (s) => s.mythicalFound >= 5 },
    { id: 'myth_10', tier: 'hard', xp: 500, ap: 50, title: 'Mythical Expert', desc: 'Find 10 Mythical animals', icon: '🌟', check: (s) => s.mythicalFound >= 10 },
    { id: 'myth_15', tier: 'hard', xp: 500, ap: 50, title: 'Mythical Master', desc: 'Find 15 Mythical animals', icon: '💫', check: (s) => s.mythicalFound >= 15 },
    { id: 'myth_legend', tier: 'legendary', xp: 1000, ap: 100, title: 'Mythical Legend', desc: 'Find all available Mythical animals', icon: '🔮', check: (s) => s.mythicalFound >= 12 },

    // Blurred Mode
    { id: 'blur_first', tier: 'easy', xp: 100, ap: 10, title: 'First Blur Bonus', desc: 'Correctly identify an animal before the image is fully clear', icon: '🔥', check: (s) => (s.totalEarlyGuesses || 0) >= 1 },
    { id: 'blur_begin', tier: 'easy', xp: 100, ap: 10, title: 'Blur Beginner', desc: 'Correctly guess 10 animals early', icon: '🌫️', check: (s) => (s.totalEarlyGuesses || 0) >= 10 },
    { id: 'blur_exp', tier: 'medium', xp: 250, ap: 25, title: 'Blur Expert', desc: 'Correctly guess 50 animals early', icon: '🔍', check: (s) => (s.totalEarlyGuesses || 0) >= 50 },
    { id: 'blur_mast', tier: 'hard', xp: 500, ap: 50, title: 'Blur Master', desc: 'Correctly guess 250 animals early', icon: '⚡', check: (s) => (s.totalEarlyGuesses || 0) >= 250 },
    { id: 'blur_leg', tier: 'legendary', xp: 1000, ap: 100, title: 'Blur Legend', desc: 'Correctly guess 1,000 animals early', icon: '👑', check: (s) => (s.totalEarlyGuesses || 0) >= 1000 },
    { id: 'blur_100_guesses', tier: 'medium', xp: 250, ap: 25, title: '100 Early Guesses', desc: 'Get 100 early guesses in total', icon: '🌫️', check: (s) => (s.totalEarlyGuesses || 0) >= 100 },
    { id: 'blur_1000_guesses', tier: 'legendary', xp: 1000, ap: 100, title: '1,000 Early Guesses', desc: 'Get 1,000 early guesses in total', icon: '🌌', check: (s) => (s.totalEarlyGuesses || 0) >= 1000 },

    // Leaderboards
    { id: 'lb_first', tier: 'easy', xp: 100, ap: 10, title: 'Leaderboard Entry', desc: 'Enter any leaderboard for the first time', icon: '🏅', check: (s, r, col, pct, rank) => rank <= 100 },
    { id: 'lb_100', tier: 'easy', xp: 100, ap: 10, title: 'Top 100 Player', desc: 'Reach Top 100 on any leaderboard', icon: '🏅', check: (s, r, col, pct, rank) => rank <= 100 },
    { id: 'lb_50', tier: 'medium', xp: 250, ap: 25, title: 'Top 50 Player', desc: 'Reach Top 50 on any leaderboard', icon: '🏅', check: (s, r, col, pct, rank) => rank <= 50 },
    { id: 'lb_25', tier: 'medium', xp: 250, ap: 25, title: 'Top 25 Challenger', desc: 'Reach Top 25 on any leaderboard', icon: '🏅', check: (s, r, col, pct, rank) => rank <= 25 },
    { id: 'lb_10', tier: 'hard', xp: 500, ap: 50, title: 'Top 10 Elite', desc: 'Reach Top 10 on any leaderboard', icon: '🏅', check: (s, r, col, pct, rank) => rank <= 10 },
    { id: 'lb_5', tier: 'hard', xp: 500, ap: 50, title: 'Top 5 Champion', desc: 'Reach Top 5 on any leaderboard', icon: '🏅', check: (s, r, col, pct, rank) => rank <= 5 },
    { id: 'lb_1', tier: 'legendary', xp: 1000, ap: 100, title: 'Rank #1 Master', desc: 'Reach Rank #1 on any leaderboard', icon: '👑', check: (s, r, col, pct, rank) => rank === 1 },

    // Secret Achievements (rendered as ??? locked)
    { id: 'mythical_three_run', secret: true, tier: 'medium', xp: 250, ap: 25, title: 'Mythical Triple Run', desc: 'Find 3 Mythicals in a single run', icon: '🔮', check: (s, r) => r && r.mythicalFound >= 3 },
    { id: 'streak_100_secret', secret: true, tier: 'hard', xp: 500, ap: 50, title: 'Century Streak', desc: 'Achieve a 100-answer streak', icon: '🔥', check: (s) => s.longestStreak >= 100 },
    { id: 'sub_one_second', secret: true, tier: 'medium', xp: 250, ap: 25, title: 'Reflex Master', desc: 'Guess an animal in under 1 second', icon: '⚡', check: (s) => s.fastestAnswer !== null && s.fastestAnswer < 1000 },
    { id: 'complete_rarity_common', secret: true, tier: 'hard', xp: 500, ap: 50, title: 'Common Cataloger', desc: 'Discover all COMMON animals in the collection', icon: '📁', check: (s, r, col, pct, rank, commonPct) => commonPct >= 100 },
    { id: 'perfect_run_secret', secret: true, tier: 'medium', xp: 250, ap: 25, title: 'Flawless Finish', desc: 'Finish a game with 100% accuracy (min 5 animals)', icon: '🎖️', check: (s, r) => r && r.answered >= 5 && r.correct === r.answered },
    { id: 'night_owl', secret: true, tier: 'easy', xp: 100, ap: 10, title: 'Night Owl', desc: 'Answer correctly at 3 AM local time', icon: '🦉', check: () => new Date().getHours() === 3 },
    { id: 'double_score_secret', secret: true, tier: 'easy', xp: 100, ap: 10, title: 'Double Jackpot', desc: 'Hit an exact milestone to double your score', icon: '🎰', check: (s, r) => r && r.hitDoubleScore },

    { id: 'sub_half_second', secret: true, tier: 'hard', xp: 500, ap: 50, title: 'Precognition', desc: 'Guess an animal in under 0.5 seconds', icon: '👁️', check: (s) => s.fastestAnswer !== null && s.fastestAnswer < 500 },
    { id: 'clean_sheet', secret: true, tier: 'medium', xp: 250, ap: 25, title: 'Clean Sheet', desc: 'Reach a 10-streak with 0 wrong guesses in a session', icon: '🛡️', check: (s, r) => r && r.longestStreak >= 10 && r.correct === r.answered }
  ];

  function getBestLeaderboardRank(username) {
    if (!username) return 9999;
    let best = 9999;
    try {
      const scoreBoard = Leaderboard.getTop('alltime', 100);
      const sIdx = scoreBoard.findIndex(e => e.username === username);
      if (sIdx >= 0) best = Math.min(best, sIdx + 1);

      const modes = ['1min','2min','3min','4min','5min','10min','blurred','blurred_1min','blurred_2min','blurred_3min','blurred_4min','blurred_5min','blurred_10min'];
      for (const m of modes) {
        const top = Leaderboard.getModeTop(m, 'alltime', 100);
        const idx = top.findIndex(e => e.username === username);
        if (idx >= 0) best = Math.min(best, idx + 1);
      }
    } catch (e) {}
    return best;
  }

  function checkAchievements(user, runData) {
    if (!user) return [];
    const stats = user.stats || Auth.getDefaultStats();
    const unlocked = new Set(user.achievements || []);
    const colCount = (user.collection || []).length;
    const colPct = Collection.getCompletionPercent(user);
    const newlyUnlocked = [];

    // Calculate common rarity percentage
    const colList = user.collection || [];
    const commons = window.AnimalData.ANIMALS.filter(a => a.rarity === 'COMMON');
    const unlockedCommons = commons.filter(c => colList.some(e => e.id === c.id)).length;
    const commonPct = commons.length > 0 ? Math.round((unlockedCommons / commons.length) * 100) : 100;

    const rank = getBestLeaderboardRank(user.username);

    DEFS.forEach(def => {
      if (!unlocked.has(def.id)) {
        try {
          if (def.check(stats, runData, colCount, colPct, rank, commonPct)) {
            newlyUnlocked.push(def);
          }
        } catch (err) {
          console.error("Error checking achievement:", def.id, err);
        }
      }
    });

    if (newlyUnlocked.length > 0 && !user.isGuest) {
      const newList = [...(user.achievements || []), ...newlyUnlocked.map(a => a.id)];
      
      // Auto-unlock title rewards if applicable
      const unlockedTitles = user.unlockedTitles || ['Animal Rookie'];
      newlyUnlocked.forEach(a => {
        if (a.rewardTitle && !unlockedTitles.includes(a.rewardTitle)) {
          unlockedTitles.push(a.rewardTitle);
        }
      });

      Auth.saveUserData({ achievements: newList, unlockedTitles });
    }

    return newlyUnlocked;
  }

  function getUserAchievements(user) {
    const unlocked = new Set(user?.achievements || []);
    return DEFS.map(def => {
      const isUnlocked = unlocked.has(def.id);
      if (def.secret && !isUnlocked) {
        return {
          id: def.id,
          secret: true,
          unlocked: false,
          tier: def.tier,
          xp: def.xp,
          ap: def.ap,
          title: '???',
          desc: 'Secret achievement. Keep playing to uncover details.',
          icon: '❓'
        };
      }
      return { ...def, unlocked: isUnlocked };
    });
  }

  function getLevelInfo(user) {
    const unlocked = new Set(user?.achievements || []);
    let totalXP = 0;
    let totalAP = 0;
    
    DEFS.forEach(def => {
      if (unlocked.has(def.id)) {
        totalXP += def.xp;
        totalAP += def.ap;
      }
    });

    const level = Math.floor(totalXP / 1000) + 1;
    const xpInLevel = totalXP % 1000;
    const nextLevelXP = 1000;
    
    return {
      level,
      totalXP,
      totalAP,
      xpInLevel,
      nextLevelXP,
      pct: Math.round((xpInLevel / nextLevelXP) * 100)
    };
  }

  function getAchievementDef(id) {
    return DEFS.find(d => d.id === id);
  }

  return { checkAchievements, getUserAchievements, getLevelInfo, getAchievementDef };
})();

window.Achievements = Achievements;
