// Animal Guesser - Core Game Engine (v2 - with Mode, Streak Milestones, Multiplier)
'use strict';

const Game = (() => {
  const MAX_TIME = 30000; // 30 seconds per question
  const STREAK_MULTIPLIER_THRESHOLDS = [
    { min: 50, mult: 2.0  },
    { min: 25, mult: 1.5  },
    { min: 10, mult: 1.25 },
    { min: 5,  mult: 1.1  }
  ];

  let state = null;
  let timerInterval = null;
  let modeTimerInterval = null;
  let questionStartTime = null;
  let currentAnimal = null;
  let currentAnswerOptions = [];
  let answered = false;
  let sessionId = null;
  let currentMode = null; // { id, label, durationMs } or null for unlimited

  // BUG #3/#4 fix: guards against concurrent loads and runaway skip chains
  let isLoadingAnimal   = false;
  let consecutiveSkips  = 0;
  const MAX_CONSECUTIVE_SKIPS = 25; // safety valve — never let skip chain run forever
  let currentLoadId = 0;

  // Game modes definition
  const MODES = [
    { id: 'unlimited', label: 'Unlimited', durationMs: 0 },
    { id: 'blurred',   label: 'Blurred Mode', durationMs: 0 },
    { id: 'blurred_unlimited', label: 'Blurred Unlimited', durationMs: 0 },
    { id: 'blurred_1min',  label: 'Blurred 1 Min',  durationMs:  60000 },
    { id: 'blurred_2min',  label: 'Blurred 2 Min',  durationMs: 120000 },
    { id: 'blurred_3min',  label: 'Blurred 3 Min',  durationMs: 180000 },
    { id: 'blurred_4min',  label: 'Blurred 4 Min',  durationMs: 240000 },
    { id: 'blurred_5min',  label: 'Blurred 5 Min',  durationMs: 300000 },
    { id: 'blurred_10min', label: 'Blurred 10 Min', durationMs: 600000 },
    { id: '1min',  label: '1 Minute',  durationMs:  60000 },
    { id: '2min',  label: '2 Minutes', durationMs: 120000 },
    { id: '3min',  label: '3 Minutes', durationMs: 180000 },
    { id: '4min',  label: '4 Minutes', durationMs: 240000 },
    { id: '5min',  label: '5 Minutes', durationMs: 300000 },
    { id: '10min', label: '10 Minutes',durationMs: 600000 }
  ];

  function generateSessionId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 8);
  }

  function getStreakMultiplier(streak) {
    for (const t of STREAK_MULTIPLIER_THRESHOLDS) {
      if (streak >= t.min) return t.mult;
    }
    return 1.0;
  }

  function calcPoints(rarity, elapsedMs, streak) {
    const maxPts = window.AnimalData.RARITY[rarity].maxPoints;
    let basePts;
    if (currentMode && currentMode.id.startsWith('blurred_')) {
      let pct = 0.2;
      if (elapsedMs <= 2000) {
        pct = 1.0;
      } else if (elapsedMs <= 3000) {
        pct = 1.0 - ((elapsedMs - 2000) / 1000) * 0.1;
      } else if (elapsedMs <= 5000) {
        pct = 0.9 - ((elapsedMs - 3000) / 2000) * 0.1;
      } else if (elapsedMs <= 7000) {
        pct = 0.8 - ((elapsedMs - 5000) / 2000) * 0.2;
      } else if (elapsedMs <= 9000) {
        pct = 0.6 - ((elapsedMs - 7000) / 2000) * 0.2;
      } else if (elapsedMs <= 10000) {
        pct = 0.4 - ((elapsedMs - 9000) / 1000) * 0.2;
      }
      basePts = Math.round(maxPts * pct);
    } else {
      const ratio = Math.max(0, 1 - elapsedMs / MAX_TIME);
      basePts = Math.round(maxPts * Math.pow(ratio, 0.5));
    }
    const floored = Math.max(Math.round(maxPts * 0.1), basePts);
    const multiplier = getStreakMultiplier(streak);
    return Math.round(floored * multiplier);
  }

  function startGame(mode = null) {
    currentMode = mode || MODES[0]; // default unlimited
    sessionId = generateSessionId();

    // Reset guards
    isLoadingAnimal  = false;
    consecutiveSkips = 0;

    // Reset recent-animal tracking for a fresh session
    if (window.AnimalData.resetAnimalTracking) {
      window.AnimalData.resetAnimalTracking();
    }

    state = {
      score: 0,
      previousScore: 0,
      correct: 0,
      answered: 0,
      skipped: 0,
      seenIds: new Set(),
      skippedIds: new Set(),
      fastestAnswer: null,
      mythicalFound: 0,
      hitDoubleScore: false,
      currentStreak: 0,
      longestStreak: 0,
      streakMilestonesReached: 0,
      startTime: Date.now(),
      questionCount: 0,
      // Streak: fastest to 50 tracking
      streak50StartTime: null,
      streak50Time: null,
      reached50Streak: false,
      // Personal record tracking
      prevLongestStreak: null,
      newPersonalRecord: false,
      // Blurred mode early guess tracking
      earlyGuesses: 0,
      guessesUnder4: 0,
      guessesUnder2: 0,
      mythicalUnder4: 0,
      // telemetry for correct guesses in blurred modes
      correctGuesses: []
    };

    // Get user's current longest streak for PR detection
    const user = Auth.getCurrentUser();
    if (user && !user.isGuest) {
      state.prevLongestStreak = user.stats?.longestStreak || 0;
    }

    // Show mode header
    updateModeHeader();

    // Prime image pipeline: preload 8 random animals before first question
    const primeExclude = new Set();
    const primeAnimals = [];
    for (let i = 0; i < 8; i++) {
      const pa = window.AnimalData.getWeightedRandomAnimal([...primeExclude]);
      if (pa) { primeAnimals.push(pa); primeExclude.add(pa.id); }
    }
    if (primeAnimals.length) ImageLoader.preloadBatch(primeAnimals);

    // Start mode countdown timer if timed
    if (currentMode.durationMs > 0) {
      startModeTimer();
    }

    loadNextAnimal();
  }

  function updateModeHeader() {
    const modeEl = document.getElementById('game-mode-label');
    if (modeEl) modeEl.textContent = currentMode.label;
    const modeTimerEl = document.getElementById('mode-timer-display');
    if (modeTimerEl) {
      modeTimerEl.style.display = currentMode.durationMs > 0 ? '' : 'none';
    }
    const multEl = document.getElementById('game-multiplier');
    if (multEl) multEl.style.display = 'none'; // hidden initially
  }

  function startModeTimer() {
    const endTime = state.startTime + currentMode.durationMs;
    if (modeTimerInterval) clearInterval(modeTimerInterval);
    modeTimerInterval = setInterval(() => {
      const remaining = endTime - Date.now();
      UI.updateModeTimer(remaining);
      if (remaining <= 0) {
        clearInterval(modeTimerInterval);
        modeTimerInterval = null;
        endGame();
      }
    }, 250);
  }

  function isFlagged(animalId) {
    try {
      const flagged = JSON.parse(localStorage.getItem('ag_flagged_animals') || '[]');
      return flagged.includes(animalId);
    } catch { return false; }
  }

  function recordValidationFailure(animalId) {
    try {
      const failures = JSON.parse(localStorage.getItem('ag_animal_validation_failures') || '{}');
      failures[animalId] = (failures[animalId] || 0) + 1;
      localStorage.setItem('ag_animal_validation_failures', JSON.stringify(failures));

      if (failures[animalId] >= 3) {
        console.warn(`[Quality Control] Animal ${animalId} repeatedly failed validation. Flagging and removing from gameplay.`);
        const flagged = JSON.parse(localStorage.getItem('ag_flagged_animals') || '[]');
        if (!flagged.includes(animalId)) {
          flagged.push(animalId);
          localStorage.setItem('ag_flagged_animals', JSON.stringify(flagged));
        }
      }
    } catch (e) {
      console.error("Failed to update validation failures:", e);
    }
  }

  function validateAnswerOptions(animal, options) {
    if (!options || options.length !== 4) return false;
    const correctCount = options.filter(o => o === animal.name).length;
    if (correctCount !== 1) return false;
    const unique = new Set(options);
    if (unique.size !== 4) return false;
    return true;
  }

  function verifyImageURL(url, animal) {
    if (!url || url === 'EMOJI_PLACEHOLDER') return true;

    // 1. Check if the URL is in the verified images of any other animal in the database
    for (const other of window.AnimalData.ANIMALS) {
      if (other.id !== animal.id) {
        if (other.verifiedImages && other.verifiedImages.some(img => img.url === url)) {
          console.warn(`[Verification] Image URL belongs to a different animal (${other.name}):`, url);
          return false;
        }
      }
    }

    // 2. If it's an Unsplash URL, check if its ID is in any other animal's verified list
    if (url.includes('images.unsplash.com/photo-')) {
      const match = url.match(/photo-([a-zA-Z0-9-]+)/);
      if (match) {
        const photoId = match[1];
        for (const other of window.AnimalData.ANIMALS) {
          if (other.id !== animal.id) {
            const otherIds = window.VERIFIED_PHOTO_IDS?.[other.id] || [];
            if (otherIds.includes(photoId)) {
              console.warn(`[Verification] Photo ID ${photoId} belongs to a different animal (${other.name}):`, url);
              return false;
            }
          }
        }
      }
    }

    return true;
  }

  const NextAnimalManager = (() => {
    async function transitionToNext() {
      if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
      answered = false;
      setAnswerButtonsEnabled(false);

      const loadId = ++currentLoadId;
      isLoadingAnimal = true;

      let attempts = 0;
      const maxAttempts = 50;

      while (attempts < maxAttempts) {
        if (loadId !== currentLoadId) return;

        attempts++;

        const excludeIds = [...state.seenIds, ...state.skippedIds];
        let animal = window.AnimalData.getWeightedRandomAnimal(excludeIds);

        if (!animal) {
          state.seenIds.clear();
          if (window.AnimalData.resetAnimalTracking) window.AnimalData.resetAnimalTracking();
          const backupExclude = [...state.skippedIds];
          animal = window.AnimalData.getWeightedRandomAnimal(backupExclude);
        }

        if (!animal) {
          console.warn('[Failsafe] No weighted animal available, picking completely random animal');
          animal = window.AnimalData.ANIMALS[Math.floor(Math.random() * window.AnimalData.ANIMALS.length)];
        }

        if (!animal) {
          console.error('[Failsafe] Animal database is empty!');
          endGame();
          return;
        }

        // Check blacklist (isFlagged)
        if (isFlagged(animal.id)) {
          console.warn(`[Failsafe] Skipping blacklisted animal: ${animal.name}`);
          state.skippedIds.add(animal.id);
          continue;
        }

        // Validate options
        const options = window.AnimalData.buildAnswerOptions(animal, window.AnimalData.ANIMALS);
        if (!validateAnswerOptions(animal, options)) {
          console.warn(`[Failsafe] Answer choices validation failed for ${animal.name}`);
          recordValidationFailure(animal.id);
          state.skippedIds.add(animal.id);
          continue;
        }

        // Load next image
        let imgResult;
        try {
          imgResult = await ImageLoader.getValidImageForAnimal(animal);
        } catch (imgErr) {
          console.warn(`[Failsafe] Image fetch threw unexpectedly for ${animal.name}:`, imgErr);
          imgResult = null;
        }

        // Enforce working image requirement: no empty/missing images, no EMOJI_PLACEHOLDER
        if (!imgResult || imgResult === 'EMOJI_PLACEHOLDER') {
          console.warn(`[Failsafe] No working/verified image found for ${animal.name}. Skipping animal.`);
          recordValidationFailure(animal.id);
          state.skippedIds.add(animal.id);
          continue;
        }

        // Verify image URL belongs to selected animal
        if (!verifyImageURL(imgResult, animal)) {
          console.warn(`[Failsafe] Image verification failed for ${animal.name}. URL: ${imgResult}`);
          recordValidationFailure(animal.id);
          ImageLoader.blacklistUrl(imgResult); // blacklist it globally
          state.skippedIds.add(animal.id);
          continue;
        }

        // Check if loadId is still active after async image fetch
        if (loadId !== currentLoadId) return;

        // Success!
        currentAnimal = animal;
        state.seenIds.add(animal.id);
        state.questionCount++;
        currentAnswerOptions = options;
        consecutiveSkips = 0;

        if (window.AnimalData.trackRecentAnimal) {
          window.AnimalData.trackRecentAnimal(animal.id, animal.rarity);
        }

        console.log("CORRECT_ANSWER:", animal.name);

        // Preload next batch in background
        const excludeAhead = [...state.seenIds, ...state.skippedIds];
        const upcomingAnimals = [];
        const tmpExclude = new Set(excludeAhead);
        for (let i = 0; i < 4; i++) {
          const next = window.AnimalData.getWeightedRandomAnimal([...tmpExclude]);
          if (next) { upcomingAnimals.push(next); tmpExclude.add(next.id); }
        }
        if (upcomingAnimals.length) ImageLoader.preloadBatch(upcomingAnimals);

        const imgUrl = imgResult;

        // Render
        renderQuestion(animal, currentAnswerOptions, imgUrl);
        setAnswerButtonsEnabled(true);

        const { RARITY } = window.AnimalData;
        if (RARITY[animal.rarity].order >= 5) triggerRarityReveal(animal.rarity);

        questionStartTime = Date.now();
        startTimer();

        isLoadingAnimal = false;
        return;
      }

      console.error('[Failsafe] Failed to find a valid animal after 50 attempts!');
      // Force load the first animal with a verified image as a last resort
      const fallbackAnimal = window.AnimalData.ANIMALS[0];
      const fallbackOptions = window.AnimalData.buildAnswerOptions(fallbackAnimal, window.AnimalData.ANIMALS);
      currentAnimal = fallbackAnimal;
      state.seenIds.add(fallbackAnimal.id);
      state.questionCount++;
      currentAnswerOptions = fallbackOptions;
      let fallbackImg = null;
      if (fallbackAnimal.verifiedImages && fallbackAnimal.verifiedImages[0]) {
        fallbackImg = fallbackAnimal.verifiedImages[0].url;
      }
      renderQuestion(fallbackAnimal, currentAnswerOptions, fallbackImg);
      setAnswerButtonsEnabled(true);
      questionStartTime = Date.now();
      startTimer();
      isLoadingAnimal = false;
    }

    return { transitionToNext };
  })();

  function loadNextAnimal() {
    NextAnimalManager.transitionToNext();
  }

  function startTimer() {
    const timerBar  = document.getElementById('game-timer-bar');
    const timerText = document.getElementById('game-timer-text');
    if (!timerBar || !timerText) return;

    const currentMaxTime = currentMode && currentMode.id.startsWith('blurred_') ? 10000 : MAX_TIME;

    timerInterval = setInterval(() => {
      const elapsed   = Date.now() - questionStartTime;
      const remaining = Math.max(0, currentMaxTime - elapsed);
      const pct       = (remaining / currentMaxTime) * 100;
      timerBar.style.width = pct + '%';

      if (pct < 25) {
        timerBar.style.background = 'var(--color-error)';
        if (remaining < 5000 && remaining % 1000 < 100) AudioEngine.play('countdown');
      } else if (pct < 50) {
        timerBar.style.background = 'var(--color-legendary)';
      } else {
        timerBar.style.background = 'var(--color-accent)';
      }
      timerText.textContent = (remaining / 1000).toFixed(1) + 's';

      // Update image blur if in Blurred Mode — smooth cubic ease-out curve
      if (currentMode && currentMode.id.startsWith('blurred_')) {
        const imgEl = document.querySelector('#animal-img-container img');
        if (imgEl) {
          const elapsedSec = elapsed / 1000;
          const maxBlur    = 36; // px at t=0
          const revealSec  = 7;  // fully clear at 7 s
          // Cubic ease-out: starts fast, slows near end
          const t        = Math.min(1, elapsedSec / revealSec);
          const eased    = 1 - Math.pow(1 - t, 2.5); // power curve
          const blurAmt  = Math.max(0, maxBlur * (1 - eased));
          // Only write style if value changed meaningfully (reduces layout thrash)
          imgEl.style.filter = `blur(${blurAmt.toFixed(1)}px)`;
        }
      }

      if (remaining <= 0) { clearInterval(timerInterval); handleTimeOut(); }
    }, 50);
  }

  function handleTimeOut() {
    if (answered) return;
    answered = true;
    isLoadingAnimal = false; // allow next load
    state.answered++;

    const isBlurred = currentMode && currentMode.id.startsWith('blurred_');
    if (isBlurred) {
      // Award 0 points, do not reset streak, do not increase streak
      AudioEngine.play('wrong');
      UI.flashScreen('#ef444430', 300);
      showAnswerResult(currentAnimal, null, 0, 10000, false, false, false, true);
      setAnswerButtonsEnabled(false);
      highlightCorrectAnswer();
      updateScoreDisplay();
      setTimeout(() => loadNextAnimal(), 2500);
    } else {
      state.currentStreak = 0;
      updateMultiplierDisplay(0);
      AudioEngine.play('wrong');
      UI.flashScreen('#ef444460', 300);
      const currentMaxTime = currentMode && currentMode.id.startsWith('blurred_') ? 10000 : MAX_TIME;
      showAnswerResult(currentAnimal, null, 0, currentMaxTime, false);
      setAnswerButtonsEnabled(false);
      highlightCorrectAnswer();
      updateScoreDisplay();
      setTimeout(() => loadNextAnimal(), 2500);
    }
  }

  function submitAnswer(selectedName, clickEvent = null) {
    if (answered) return;
    answered = true;
    if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
    isLoadingAnimal = false; // allow next load to proceed after this answer

    const elapsed   = Date.now() - questionStartTime;
    const isCorrect = selectedName === currentAnimal.name;
    state.answered++;

    if (isCorrect) {
      state.currentStreak++;
      const pts = calcPoints(currentAnimal.rarity, elapsed, state.currentStreak);
      state.previousScore = state.score;
      state.score += pts;
      state.correct++;

      // Check for Blur Bonus
      let isBlurBonus = false;
      if (currentMode && currentMode.id.startsWith('blurred_') && elapsed < 6000) {
        isBlurBonus = true;
        state.earlyGuesses++;
        if (elapsed < 4000) state.guessesUnder4++;
        if (elapsed < 2000) state.guessesUnder2++;
        if (currentAnimal.rarity === 'MYTHICAL' && elapsed < 4000) {
          state.mythicalUnder4++;
        }
      }

      // Record telemetry for blurred statistics
      if (currentMode && currentMode.id.startsWith('blurred_')) {
        const blurPct = elapsed < 6000 ? Math.round(100 * (1 - elapsed / 6000)) : 0;
        state.correctGuesses.push({ elapsed, blurPct });
      }

      if (state.currentStreak > state.longestStreak) {
        // New personal record in this run
        const prevAll = state.prevLongestStreak || 0;
        if (state.currentStreak > prevAll && !state.newPersonalRecord) {
          state.newPersonalRecord = true;
          setTimeout(() => UI.showPersonalRecord(prevAll, state.currentStreak), 800);
        }
        state.longestStreak = state.currentStreak;
      }

      if (state.fastestAnswer === null || elapsed < state.fastestAnswer) state.fastestAnswer = elapsed;
      if (currentAnimal.rarity === 'MYTHICAL') state.mythicalFound++;

      // Fetch the exact image URL shown to the player
      const imgEl = document.querySelector('#animal-img-container img');
      const exactImgUrl = imgEl ? imgEl.src : '';

      // Unlock collection
      const user = Auth.getCurrentUser();
      const colResult = Collection.unlockAnimal(user, currentAnimal.id, exactImgUrl);

      // Check score milestone (double score)
      const milestone = Leaderboard.checkMilestone(state.score, state.previousScore);
      if (milestone) {
        state.score *= 2;
        state.hitDoubleScore = true;
        setTimeout(() => UI.showDoubleScoreEvent(milestone), 1500);
      }

      // Check streak milestones (5, 10, 25, 50)
      const streakM = UI.getStreakMilestone(state.currentStreak);
      if (streakM) {
        state.streakMilestonesReached++;
        const isPR = (state.currentStreak >= (state.prevLongestStreak || 0)) && state.currentStreak >= 10;
        setTimeout(() => UI.showStreakCelebration(state.currentStreak, isPR), 600);

        // Fastest-to-50 tracking
        if (state.currentStreak === 50) {
          state.reached50Streak = true;
          state.streak50Time = Date.now() - state.startTime;
        }
      }

      // Show multiplier badge
      updateMultiplierDisplay(state.currentStreak);

      // Sound feedback
      if (isBlurBonus) {
        AudioEngine.play('blurBonus', elapsed);
      } else {
        AudioEngine.play(currentAnimal.rarity === 'MYTHICAL' ? 'mythical' :
                         currentAnimal.rarity === 'LEGENDARY' ? 'legendary' : 'correct');
      }

      UI.flashScreen(isBlurBonus ? 'rgba(245, 158, 11, 0.2)' : '#22c55e30', 300);

      showAnswerResult(currentAnimal, selectedName, pts, elapsed, true, colResult?.isNew, isBlurBonus);
      
      // Trigger new discovery visual popup celebration after a slight delay
      if (colResult?.isNew) {
        setTimeout(() => {
          UI.showDiscoveryCelebration(currentAnimal, exactImgUrl, pts, currentAnimal.rarity === 'MYTHICAL');
        }, 600);
      }

      highlightCorrectAnswer();
      setAnswerButtonsEnabled(false);

      // Point popup and particles at click position
      let px = window.innerWidth / 2;
      let py = window.innerHeight / 2;
      if (clickEvent) {
        if (clickEvent.clientX && clickEvent.clientY) {
          px = clickEvent.clientX;
          py = clickEvent.clientY;
        } else if (clickEvent.target) {
          const rect = clickEvent.target.getBoundingClientRect();
          px = rect.left + rect.width / 2;
          py = rect.top + rect.height / 2;
        }
      }
      const rarityColor = window.AnimalData.RARITY[currentAnimal.rarity].color;
      UI.triggerGameCelebration(currentAnimal.rarity, elapsed, currentMode && currentMode.id.startsWith('blurred_'), px, py);
      UI.floatScore(pts, px, py, isBlurBonus ? '#f59e0b' : rarityColor, isBlurBonus, elapsed);

      setTimeout(() => {
        const statsUser = Auth.getCurrentUser();
        if (statsUser) {
          const newAchs = Achievements.checkAchievements(statsUser, { ...state, endStreak: state.currentStreak, mode: currentMode.id });
          newAchs.forEach(a => UI.showAchievement(a));
        }
      }, 500);

    } else {
      state.currentStreak = 0;
      updateMultiplierDisplay(0);
      AudioEngine.play('wrong');
      UI.flashScreen('#ef444430', 300);
      showAnswerResult(currentAnimal, selectedName, 0, elapsed, false);
      highlightCorrectAnswer();
      markWrongAnswer(selectedName);
      setAnswerButtonsEnabled(false);
    }

    updateScoreDisplay();
    const delay = (window.Settings && window.Settings.get('autoNextAnimal')) ? 800 : 2800;
    setTimeout(() => loadNextAnimal(), delay);
  }

  function skipAnimal() {
    if (answered) return;
    if (window.Settings && !window.Settings.get('skipConfirmation')) {
      if (!confirm("Are you sure you want to skip?")) {
        return;
      }
    }
    answered = true;
    if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }

    state.skippedIds.add(currentAnimal.id);
    state.seenIds.delete(currentAnimal.id);
    state.skipped++;
    isLoadingAnimal = false; // allow next load to proceed

    AudioEngine.play('skip');
    setAnswerButtonsEnabled(false);

    const card = document.getElementById('game-card');
    if (card) card.classList.add('skip-animate');
    setTimeout(() => { if (card) card.classList.remove('skip-animate'); loadNextAnimal(); }, 400);
  }



  function endGame() {
    if (timerInterval)     { clearInterval(timerInterval);     timerInterval     = null; }
    if (modeTimerInterval) { clearInterval(modeTimerInterval); modeTimerInterval = null; }

    // Reset loading guards so a new game can start cleanly
    isLoadingAnimal  = false;
    consecutiveSkips = 0;

    const timePlayed = Date.now() - state.startTime;
    const runData = {
      score: state.score,
      correct: state.correct,
      answered: state.answered,
      skipped: state.skipped,
      fastestAnswer: state.fastestAnswer,
      mythicalFound: state.mythicalFound,
      hitDoubleScore: state.hitDoubleScore,
      endStreak: state.currentStreak,
      longestStreak: state.longestStreak,
      streakMilestonesReached: state.streakMilestonesReached,
      reached50Streak: state.reached50Streak,
      streak50Time: state.streak50Time,
      timePlayed,
      mode: currentMode.id,
      modeLabel: currentMode.label,
      earlyGuesses: state.earlyGuesses,
      guessesUnder4: state.guessesUnder4,
      guessesUnder2: state.guessesUnder2,
      mythicalUnder4: state.mythicalUnder4,
      correctGuesses: state.correctGuesses
    };

    const user = Auth.getCurrentUser();
    if (user && !user.isGuest) {
      Stats.updateStats(user, runData);
    }

    const freshUser = Auth.getCurrentUser();
    if (freshUser) {
      const newAchs = Achievements.checkAchievements(freshUser, runData);
      newAchs.forEach(a => UI.showAchievement(a));
    }

    AudioEngine.play('gameEnd');
    App.showGameOver(runData, sessionId, currentMode);
  }

  // ---- UI Render Helpers ----
  function renderQuestion(animal, options, imgUrl) {
    const imgContainer  = document.getElementById('animal-img-container');
    const optionsContainer = document.getElementById('answer-options');
    const rarityEl      = document.getElementById('game-rarity');
    const questionNum   = document.getElementById('question-num');

    if (imgContainer) {
      imgContainer.innerHTML = '';
      // createImageElement handles null → emoji placeholder automatically
      imgContainer.appendChild(ImageLoader.createImageElement(animal, imgUrl));
    }

    if (optionsContainer && options) {
      optionsContainer.innerHTML = '';
      options.forEach(opt => {
        const btn = document.createElement('button');
        btn.className = 'answer-btn';
        btn.textContent = opt;
        btn.id = 'answer-' + opt.replace(/[^a-z0-9]/gi, '_');
        btn.addEventListener('click', (e) => { if (!answered) { AudioEngine.play('click'); submitAnswer(opt, e); } });
        optionsContainer.appendChild(btn);
      });
    }

    if (rarityEl) {
      rarityEl.innerHTML = UI.rarityBadge(animal.rarity);
      rarityEl.style.display = 'flex'; // always show rarity (emoji fallback still has a visual)
    }
    if (questionNum) questionNum.textContent = `#${state.questionCount}`;
  }

  function highlightCorrectAnswer() {
    document.querySelectorAll('.answer-btn').forEach(btn => {
      if (btn.textContent === currentAnimal.name) btn.classList.add('answer-correct');
    });
  }

  function markWrongAnswer(selectedName) {
    document.querySelectorAll('.answer-btn').forEach(btn => {
      if (btn.textContent === selectedName) btn.classList.add('answer-wrong');
    });
  }

  function setAnswerButtonsEnabled(enabled) {
    document.querySelectorAll('.answer-btn').forEach(btn => { btn.disabled = !enabled; });
    const skipBtn = document.getElementById('skip-btn');
    if (skipBtn) skipBtn.disabled = !enabled;
  }

  function showAnswerResult(animal, selected, pts, elapsed, correct, isNewUnlock = false, isBlurBonus = false, isBlurredTimeOut = false) {
    const panel = document.getElementById('result-panel');
    if (!panel) return;
    const seconds = (elapsed / 1000).toFixed(1);
    const mult = getStreakMultiplier(state.currentStreak);
    
    const isBlurred = currentMode && currentMode.id.startsWith('blurred_');
    let badgeHtml = '';
    if (correct && isBlurred) {
      if (elapsed < 1000) {
        badgeHtml = '<div class="blur-bonus-badge godlike-badge">🌌 GODLIKE GUESS!</div>';
      } else if (elapsed < 2000) {
        badgeHtml = '<div class="blur-bonus-badge insane-badge">🚀 INSANE GUESS!</div>';
      } else if (elapsed < 4000) {
        badgeHtml = '<div class="blur-bonus-badge fast-badge">⚡ FAST GUESS!</div>';
      } else if (elapsed < 6000) {
        badgeHtml = '<div class="blur-bonus-badge">🔥 BLUR BONUS!</div>';
      }
    }

    if (isBlurredTimeOut) {
      panel.innerHTML = `
        <div class="result-inner result-wrong">
          <div class="result-verdict">⏰ Time's Up!</div>
          <div class="result-animal-name">Moving To Next Animal</div>
          <div class="result-rarity">${UI.rarityBadge(animal.rarity)}</div>
        </div>
      `;
    } else {
      panel.innerHTML = `
        <div class="result-inner ${correct ? 'result-correct' : 'result-wrong'} ${isBlurBonus ? 'result-blur-bonus' : ''}">
          ${badgeHtml}
          <div class="result-verdict">${correct ? '✓ Correct!' : '✗ Wrong'}</div>
          <div class="result-animal-name">${animal.name}</div>
          <div class="result-rarity">${UI.rarityBadge(animal.rarity)}</div>
          <div class="result-details">
            <span>${seconds}s</span>
            ${correct ? `<span class="result-pts">+${pts.toLocaleString()} pts</span>` : ''}
            ${correct && mult > 1 ? `<span class="result-mult">×${mult}</span>` : ''}
            ${isNewUnlock ? '<span class="result-new">🆕 New!</span>' : ''}
          </div>
        </div>
      `;
    }
    panel.classList.add('show');
    setTimeout(() => panel.classList.remove('show'), 2500);
  }

  function triggerRarityReveal(rarity) {
    const r = window.AnimalData.RARITY[rarity];
    const card = document.getElementById('game-card');
    if (!card) return;
    card.style.setProperty('--rarity-glow', r.glow);
    card.classList.add('rarity-reveal');
    setTimeout(() => card.classList.remove('rarity-reveal'), 1500);
  }

  function updateScoreDisplay() {
    const scoreEl = document.getElementById('game-score');
    if (scoreEl) {
      scoreEl.textContent = state.score.toLocaleString();
      scoreEl.classList.add('score-bump');
      setTimeout(() => scoreEl.classList.remove('score-bump'), 300);
    }
    const streakEl = document.getElementById('game-streak');
    if (streakEl) {
      streakEl.textContent = state.currentStreak > 0 ? `🔥 ${state.currentStreak}` : '';
    }
  }

  function updateMultiplierDisplay(streak) {
    const multEl = document.getElementById('game-multiplier');
    if (!multEl) return;
    const mult = getStreakMultiplier(streak);
    if (mult > 1) {
      multEl.textContent = `×${mult}`;
      multEl.style.display = '';
      multEl.className = 'game-multiplier mult-active';
    } else {
      multEl.style.display = 'none';
    }
  }

  function getState()     { return state; }
  function getSessionId() { return sessionId; }
  function getModes()     { return MODES; }

  return { startGame, skipAnimal, endGame, getState, getSessionId, getModes, getCurrentAnimal: () => currentAnimal };
})();

window.Game = Game;
