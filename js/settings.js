// Animal Guesser - Settings Manager
'use strict';

const Settings = (() => {
  const DEFAULT_SETTINGS = {
    // UI Customization
    theme: 'default',
    backgroundGrid: true,
    backgroundBrightness: 'medium',
    glowIntensity: 'medium',
    buttonStyle: 'rounded',
    animationSpeed: 'normal',

    // Celebration Settings
    fireworks: true,
    fireworkIntensity: 'medium',
    confetti: true,
    particleEffects: true,
    screenGlowEffects: true,
    screenShake: true,

    // Popup Settings
    popupAchievement: true,
    popupAnimalDiscovery: true,
    popupMythicalDiscovery: true,
    popupRareAnimal: true,
    popupLegendaryAnimal: true,
    popupBlurBonus: true,
    popupHighScore: true,
    popupCollectionCompletion: true,
    popupLeaderboardPosition: true,

    // Notification Settings
    soundAchievement: true,
    soundDiscovery: true,
    soundMythical: true,
    soundCelebration: true,
    soundLeaderboard: true,

    // Collection Settings
    showDiscoveryDate: true,
    showAnimalFacts: true,
    showScientificNames: true,
    showHabitatInformation: true,
    showCollectionCompletionPct: true,

    // Profile Settings
    displayFavoriteAnimal: true,
    displayCollectionPct: true,
    displayMythicalCount: true,
    displayBestStreak: true,
    displayTotalAnimalsFound: true,

    // Quality of Life
    autoNextAnimal: false,
    skipConfirmation: true,
    largeTextMode: false,
    compactUiMode: false,
    performanceMode: false,

    // Audio settings
    volume: 0.7,
    muted: false
  };

  let activeSettings = { ...DEFAULT_SETTINGS };

  function load() {
    try {
      const stored = localStorage.getItem('ag_settings');
      if (stored) {
        const parsed = JSON.parse(stored);
        activeSettings = { ...DEFAULT_SETTINGS, ...parsed };
      }
      
      // Sync with logged-in user's profile settings if available
      if (window.Auth) {
        const user = window.Auth.getCurrentUser();
        if (user && !user.isGuest && user.settings) {
          activeSettings = { ...activeSettings, ...user.settings };
        }
      }
    } catch (e) {
      console.warn("Failed to load settings from localStorage:", e);
      activeSettings = { ...DEFAULT_SETTINGS };
    }
    applyAll();
  }

  function save() {
    try {
      localStorage.setItem('ag_settings', JSON.stringify(activeSettings));
      
      // Persist to user profile if logged in
      if (window.Auth) {
        const user = window.Auth.getCurrentUser();
        if (user && !user.isGuest) {
          window.Auth.saveUserData({ settings: activeSettings });
        }
      }
    } catch (e) {
      console.error("Failed to save settings:", e);
    }
  }

  function get(key) {
    return activeSettings[key] !== undefined ? activeSettings[key] : DEFAULT_SETTINGS[key];
  }

  function set(key, value) {
    activeSettings[key] = value;
    save();
    
    // Live update visual settings
    applyAll();
    
    // Live update audio settings
    if (key === 'volume' || key === 'muted') {
      if (window.AudioEngine) {
        if (key === 'volume') {
          window.AudioEngine.setVolume(value);
        } else if (key === 'muted') {
          const currentMuted = window.AudioEngine.isMuted();
          if (currentMuted !== value) {
            window.AudioEngine.toggleMute();
          }
        }
      }
    }
  }

  function reset() {
    activeSettings = { ...DEFAULT_SETTINGS };
    save();
    applyAll();
    if (window.AudioEngine) {
      window.AudioEngine.setVolume(DEFAULT_SETTINGS.volume);
      const currentMuted = window.AudioEngine.isMuted();
      if (currentMuted !== DEFAULT_SETTINGS.muted) {
        window.AudioEngine.toggleMute();
      }
    }
  }

  function exportJSON() {
    return JSON.stringify(activeSettings, null, 2);
  }

  function importJSON(jsonString) {
    try {
      const parsed = JSON.parse(jsonString);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        for (const k in parsed) {
          if (DEFAULT_SETTINGS[k] !== undefined) {
            activeSettings[k] = parsed[k];
          }
        }
        save();
        applyAll();
        if (window.AudioEngine) {
          window.AudioEngine.setVolume(activeSettings.volume);
          const currentMuted = window.AudioEngine.isMuted();
          if (currentMuted !== activeSettings.muted) {
            window.AudioEngine.toggleMute();
          }
        }
        return { success: true };
      }
      return { success: false, error: 'Invalid settings format' };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }

  function applyAll() {
    const body = document.body;
    if (!body) return;

    // 1. Theme
    body.classList.remove('theme-default', 'theme-forest', 'theme-ocean', 'theme-arctic', 'theme-desert', 'theme-jungle');
    let activeTheme = activeSettings.theme;
    if (activeTheme === 'random') {
      if (!window._sessionRandomTheme) {
        const themes = ['default', 'forest', 'ocean', 'arctic', 'desert', 'jungle'];
        window._sessionRandomTheme = themes[Math.floor(Math.random() * themes.length)];
      }
      activeTheme = window._sessionRandomTheme;
    }
    body.classList.add('theme-' + activeTheme);

    // 2. Background Grid
    if (activeSettings.backgroundGrid) {
      body.classList.remove('grid-off');
    } else {
      body.classList.add('grid-off');
    }

    // 3. Background Brightness
    body.classList.remove('brightness-low', 'brightness-medium', 'brightness-high');
    body.classList.add('brightness-' + activeSettings.backgroundBrightness);

    // 4. Glow Intensity
    body.classList.remove('glow-off', 'glow-low', 'glow-medium', 'glow-high');
    body.classList.add('glow-' + activeSettings.glowIntensity);

    // 5. Button Style
    body.classList.remove('btn-rounded', 'btn-sharp', 'btn-modern');
    body.classList.add('btn-' + activeSettings.buttonStyle);

    // 6. Animation Speed
    body.classList.remove('anim-slow', 'anim-normal', 'anim-fast');
    body.classList.add('anim-' + activeSettings.animationSpeed);

    // 7. Large Text
    if (activeSettings.largeTextMode) {
      body.classList.add('large-text');
    } else {
      body.classList.remove('large-text');
    }

    // 8. Compact UI
    if (activeSettings.compactUiMode) {
      body.classList.add('compact-ui');
    } else {
      body.classList.remove('compact-ui');
    }

    // 9. Performance Mode
    if (activeSettings.performanceMode) {
      body.classList.add('perf-on');
    } else {
      body.classList.remove('perf-on');
    }
  }

  return {
    load,
    save,
    get,
    set,
    reset,
    exportJSON,
    importJSON,
    applyAll,
    getAll: () => ({ ...activeSettings })
  };
})();

// Initialize on load
document.addEventListener('DOMContentLoaded', () => {
  Settings.load();
});

window.Settings = Settings;
