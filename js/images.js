// Animal Guesser - Multi-Source Image System v3
// Sources: iNaturalist (primary) + Wikipedia + Wikimedia Commons
// Features: 20+ images per animal, pool caching, fallback chains, preloading, deduplication
'use strict';

const ImageLoader = (() => {

  // ═══════════════════════════════════════════════════════════
  // CONFIGURATION
  // ═══════════════════════════════════════════════════════════
  const CFG = {
    POOL_MIN:          8,    // Minimum pool size before we consider it "ready"
    INAT_PER_PAGE:    24,    // iNaturalist observations to request
    COMMONS_LIMIT:    20,    // Wikimedia Commons results to search
    FETCH_TIMEOUT_MS: 7000,  // Per-request timeout
    SESSION_PREFIX:  'ag_img_',  // sessionStorage key prefix
    MAX_FALLBACK_TRIES: 8,   // Max onerror attempts before emoji placeholder
    MIN_WIDTH:        120,   // Reject images narrower than this
    MIN_HEIGHT:        80,   // Reject images shorter than this
    PRELOAD_BATCH:      4,   // How many upcoming animals to preload at once
  };

  // ═══════════════════════════════════════════════════════════
  // STATE
  // ═══════════════════════════════════════════════════════════
  const poolCache  = {};      // name → string[]  (validated URL pool)
  const inFlight   = {};      // name → Promise<string[]>
  const usedImages = {};      // name → Set<string> (recently shown, avoid repeats)
  const failedUrls = new Set();
  const failedLog  = [];      // { url, animal, time }

  // ═══════════════════════════════════════════════════════════
  // SESSION STORAGE  (survives page refresh within same tab)
  // ═══════════════════════════════════════════════════════════
  function ssLoad(name) {
    try {
      const raw = sessionStorage.getItem(CFG.SESSION_PREFIX + name);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  }

  function ssSave(name, urls) {
    try {
      sessionStorage.setItem(CFG.SESSION_PREFIX + name, JSON.stringify(urls));
    } catch {}
  }

  // ═══════════════════════════════════════════════════════════
  // HTTP HELPER  (with timeout + abort)
  // ═══════════════════════════════════════════════════════════
  async function fetchTimeout(url, ms = CFG.FETCH_TIMEOUT_MS) {
    const ctrl = new AbortController();
    const t    = setTimeout(() => ctrl.abort(), ms);
    try {
      const r = await fetch(url, { signal: ctrl.signal });
      clearTimeout(t);
      return r;
    } catch (e) {
      clearTimeout(t);
      throw e;
    }
  }

  // ═══════════════════════════════════════════════════════════
  // SOURCE 1 — iNaturalist  (best quality, most variety)
  // Research-grade wildlife photos from the citizen science community.
  // ═══════════════════════════════════════════════════════════
  async function srcINat(searchTerm) {
    const urls = [];
    const enc  = encodeURIComponent(searchTerm);

    // 1a. Taxon lookup – gets the curated "best photos" for the taxon
    try {
      const r = await fetchTimeout(
        `https://api.inaturalist.org/v1/taxa?q=${enc}&per_page=1&is_active=true`, 5000
      );
      if (r.ok) {
        const d = await r.json();
        const taxon = d.results?.[0];
        if (taxon) {
          // Default photo (curated)
          const dp = taxon.default_photo;
          if (dp?.medium_url)   urls.push(dp.medium_url);
          if (dp?.large_url)    urls.push(dp.large_url);
          // Taxon photos (up to ~12 curated images)
          for (const tp of (taxon.taxon_photos || [])) {
            const pu = tp.photo?.medium_url || tp.photo?.url?.replace('/square.', '/medium.');
            if (pu && !urls.includes(pu)) urls.push(pu);
          }
        }
      }
    } catch {}

    // 1b. Research-grade observations ordered by votes (community favorites)
    try {
      const r = await fetchTimeout(
        `https://api.inaturalist.org/v1/observations` +
        `?taxon_name=${enc}&quality_grade=research&photos=true` +
        `&per_page=${CFG.INAT_PER_PAGE}&order_by=votes&verifiable=true&captive=false`
      );
      if (r.ok) {
        const d = await r.json();
        for (const obs of (d.results || [])) {
          for (const photo of (obs.photos || [])) {
            // iNat thumbnail URL pattern: .../square.jpg → .../medium.jpg
            let pu = photo.url || '';
            pu = pu.replace(/\/square\.(jpe?g|png|webp)/i, '/medium.$1');
            if (pu && !pu.includes('placeholder') && !urls.includes(pu)) {
              urls.push(pu);
            }
          }
        }
      }
    } catch {}

    return urls;
  }

  // ═══════════════════════════════════════════════════════════
  // SOURCE 2 — Wikipedia REST API  (reliable, 1–2 high-quality images)
  // ═══════════════════════════════════════════════════════════
  async function srcWikipedia(searchTerm, fallbackName) {
    const urls = [];

    async function tryWiki(term) {
      const r = await fetchTimeout(
        `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(term)}`, 5000
      );
      if (!r.ok) return;
      const d = await r.json();
      // Prefer original (full-res) over thumbnail
      if (d.originalimage?.source) {
        urls.push(d.originalimage.source);
      } else if (d.thumbnail?.source) {
        // Scale up the thumbnail URL
        const hi = d.thumbnail.source.replace(/\/\d+px-/, '/800px-');
        urls.push(hi);
      }
    }

    try { await tryWiki(searchTerm); } catch {}
    if (urls.length === 0 && fallbackName && fallbackName !== searchTerm) {
      try { await tryWiki(fallbackName); } catch {}
    }
    return urls;
  }

  // ═══════════════════════════════════════════════════════════
  // SOURCE 3 — Wikimedia Commons  (many additional images)
  // ═══════════════════════════════════════════════════════════
  async function srcCommons(searchTerm) {
    const enc = encodeURIComponent(searchTerm);
    const urls = [];

    // Step A: search for image files about the animal
    let titles = [];
    try {
      const r = await fetchTimeout(
        `https://commons.wikimedia.org/w/api.php` +
        `?action=query&list=search&srsearch=${enc}&srnamespace=6` +
        `&srlimit=${CFG.COMMONS_LIMIT}&format=json&origin=*`
      );
      if (r.ok) {
        const d = await r.json();
        titles = (d.query?.search || [])
          .map(s => s.title)
          .filter(t => /\.(jpe?g|png|webp)$/i.test(t))
          .slice(0, 16);
      }
    } catch {}

    if (titles.length === 0) return urls;

    // Step B: batch imageinfo to get actual download URLs
    try {
      const titlesEnc = encodeURIComponent(titles.join('|'));
      const r = await fetchTimeout(
        `https://commons.wikimedia.org/w/api.php` +
        `?action=query&titles=${titlesEnc}` +
        `&prop=imageinfo&iiprop=url|size&iiurlwidth=900&format=json&origin=*`
      );
      if (r.ok) {
        const d = await r.json();
        for (const page of Object.values(d.query?.pages || {})) {
          const info = page.imageinfo?.[0];
          if (!info) continue;
          const u = info.thumburl || info.url;
          const w = info.thumbwidth || info.width || 0;
          // Only accept images at least 400 px wide
          if (u && w >= 400 && !urls.includes(u)) urls.push(u);
        }
      }
    } catch {}

    return urls;
  }

  // ═══════════════════════════════════════════════════════════
  // POOL BUILDER  (runs all 3 sources in parallel)
  // ═══════════════════════════════════════════════════════════
  async function buildPool(animal) {
    const { name, searchTerm } = animal;

    // Run sources in parallel; never let one failure kill the others
    const [inatUrls, wikiUrls, commonsUrls] = await Promise.all([
      srcINat(searchTerm).catch(() => []),
      srcWikipedia(searchTerm, name).catch(() => []),
      srcCommons(searchTerm).catch(() => [])
    ]);

    // Merge with priority: iNaturalist → Wikipedia → Commons
    const merged = [...inatUrls, ...wikiUrls, ...commonsUrls];

    // Deduplicate and strip already-known failures
    const unique = [];
    const seen   = new Set();
    for (const u of merged) {
      if (u && !seen.has(u) && !failedUrls.has(u)) {
        seen.add(u);
        unique.push(u);
      }
    }

    return unique; // Return full set; picking handled by pickFromPool
  }

  // ═══════════════════════════════════════════════════════════
  // POOL GETTER  (memory → sessionStorage → network)
  // ═══════════════════════════════════════════════════════════
  async function getPool(animal) {
    const key = animal.name;

    // 1. Memory cache
    if (poolCache[key]?.length) return poolCache[key];

    // 2. Session storage (survives hot-reload)
    const stored = ssLoad(key);
    if (stored?.length) {
      poolCache[key] = stored;
      return stored;
    }

    // 3. Deduplicate in-flight fetches
    if (!inFlight[key]) {
      inFlight[key] = buildPool(animal).then(urls => {
        poolCache[key] = urls;
        ssSave(key, urls);
        delete inFlight[key];
        return urls;
      }).catch(() => {
        delete inFlight[key];
        poolCache[key] = [];
        return [];
      });
    }

    return inFlight[key];
  }

  // ═══════════════════════════════════════════════════════════
  // PICK  (random, non-repeating until pool exhausted)
  // ═══════════════════════════════════════════════════════════
  function pickFromPool(name, pool) {
    if (!pool?.length) return null;

    if (!usedImages[name]) usedImages[name] = new Set();
    const used = usedImages[name];

    // Available = not failed AND not recently shown
    let avail = pool.filter(u => !failedUrls.has(u) && !used.has(u));

    // If we've exhausted all options, reset "used" set and try again
    if (!avail.length) {
      usedImages[name] = new Set();
      avail = pool.filter(u => !failedUrls.has(u));
    }

    if (!avail.length) return null;

    const pick = avail[Math.floor(Math.random() * avail.length)];
    used.add(pick);
    return pick;
  }

  // ═══════════════════════════════════════════════════════════
  // VALIDATION & RECOVERY SYSTEM
  // ═══════════════════════════════════════════════════════════
  function validateImage(url) {
    return new Promise((resolve, reject) => {
      if (!url) return reject(new Error('Null URL'));
      if (failedUrls.has(url)) return reject(new Error('Blacklisted URL'));

      const img = new Image();
      let timer = setTimeout(() => {
        img.src = '';
        reject(new Error('Validation timeout'));
      }, 4000);

      img.onload = () => {
        clearTimeout(timer);
        if (img.naturalWidth >= CFG.MIN_WIDTH && img.naturalHeight >= CFG.MIN_HEIGHT) {
          resolve(url);
        } else {
          failedUrls.add(url);
          reject(new Error('Image too small'));
        }
      };

      img.onerror = () => {
        clearTimeout(timer);
        failedUrls.add(url);
        reject(new Error('Failed to load image'));
      };

      img.src = url;
    });
  }

  async function getValidImageForAnimal(animal) {
    // Hard cap: if the entire pipeline takes > 14 seconds, return emoji placeholder
    // This prevents the game from ever hanging on a single animal's image fetch.
    const GLOBAL_TIMEOUT_MS = 14000;
    let globalTimer;
    const timeoutPromise = new Promise(resolve => {
      globalTimer = setTimeout(() => {
        console.warn('[ImageLoader] Global timeout hit for', animal.name, '— using emoji fallback');
        resolve('EMOJI_PLACEHOLDER');
      }, GLOBAL_TIMEOUT_MS);
    });

    const fetchPromise = _getValidImageForAnimalInner(animal);

    const result = await Promise.race([fetchPromise, timeoutPromise]);
    clearTimeout(globalTimer);
    return result || 'EMOJI_PLACEHOLDER';
  }

  async function _getValidImageForAnimalInner(animal) {
    const key = animal.name;
    if (!usedImages[key]) usedImages[key] = new Set();
    const used = usedImages[key];

    // Filter verified images with confidence >= 95%
    const verified = (animal.verifiedImages || [])
      .filter(img => img.confidence >= 95 && !failedUrls.has(img.url) && !used.has(img.url))
      .map(img => img.url);

    // Try primary / alternative verified images
    if (verified.length > 0) {
      try {
        const validUrl = await Promise.any(
          verified.map(url => validateImage(url).catch(err => {
            failedLog.push({ url, animal: key, time: Date.now(), error: err.message });
            throw err;
          }))
        );
        used.add(validUrl);
        return validUrl;
      } catch (aggregateErr) {}
    }

    // Try backup images
    const backups = (animal.backupImages || [])
      .filter(url => !failedUrls.has(url) && !used.has(url));
    if (backups.length > 0) {
      try {
        const validUrl = await Promise.any(
          backups.map(url => validateImage(url).catch(err => {
            failedLog.push({ url, animal: key, time: Date.now(), error: err.message });
            throw err;
          }))
        );
        used.add(validUrl);
        return validUrl;
      } catch (aggregateErr) {}
    }

    // Try dynamic fetching (iNat -> Wikipedia -> Commons) as a cached/alternative fallback
    try {
      const pool = await getPool(animal);
      const dynamicUrls = pool.filter(url => !failedUrls.has(url) && !used.has(url));
      if (dynamicUrls.length > 0) {
        try {
          const validUrl = await Promise.any(
            dynamicUrls.map(url => validateImage(url).catch(err => {
              failedLog.push({ url, animal: key, time: Date.now(), error: err.message });
              throw err;
            }))
          );
          used.add(validUrl);
          return validUrl;
        } catch (aggregateErr) {}
      }
    } catch (e) {}

    // Reset used set if exhausted and try one last pass
    if (used.size > 0) {
      used.clear();
      // Try again recursively once
      const fallbackList = (animal.verifiedImages || []).filter(img => img.confidence >= 95).map(img => img.url);
      if (fallbackList.length > 0) {
        try {
          const validUrl = await Promise.any(
            fallbackList.map(url => validateImage(url))
          );
          used.add(validUrl);
          return validUrl;
        } catch (err) {}
      }
    }

    return 'EMOJI_PLACEHOLDER'; // All resources exhausted — show emoji fallback, don't skip
  }

  // ═══════════════════════════════════════════════════════════
  // PUBLIC: fetchWikiImage  (backward-compatible primary entry point)
  // Returns a validated URL to display, or null.
  // ═══════════════════════════════════════════════════════════
  async function fetchWikiImage(searchTerm, animalName, animalObj) {
    const animal = animalObj || window.AnimalData.ANIMALS.find(a => a.name.toLowerCase() === animalName.toLowerCase()) || { name: animalName, searchTerm };
    return getValidImageForAnimal(animal);
  }

  // ═══════════════════════════════════════════════════════════
  // PUBLIC: preload  (fire-and-forget pool build)
  // ═══════════════════════════════════════════════════════════
  function preload(searchTerm, name) {
    if (!poolCache[name] && !inFlight[name]) {
      getPool({ name, searchTerm }).catch(() => {});
    }
  }

  // ═══════════════════════════════════════════════════════════
  // PUBLIC: preloadBatch  (preload multiple animals at once)
  // ═══════════════════════════════════════════════════════════
  function preloadBatch(animals) {
    (animals || []).forEach(a => preload(a.searchTerm || a.name, a.name));
  }

  // ═══════════════════════════════════════════════════════════
  // EMOJI PLACEHOLDER  (last-resort when all images fail)
  // ═══════════════════════════════════════════════════════════
  function createEmojiPlaceholder(animal) {
    const div = document.createElement('div');
    div.className  = 'animal-fallback';
    div.innerHTML  = `
      <span class="animal-emoji-fallback">${animal.emoji || '🐾'}</span>
      <span class="animal-fallback-label">${animal.name || ''}</span>
    `;
    return div;
  }

  // ═══════════════════════════════════════════════════════════
  // PUBLIC: createImageElement
  // Returns an <img> with an automatic multi-step fallback chain.
  // If every pool URL fails, swaps itself for an emoji placeholder.
  // ═══════════════════════════════════════════════════════════
  function createImageElement(animal, primaryUrl) {
    if (!primaryUrl) return createEmojiPlaceholder(animal);

    const img       = document.createElement('img');
    img.className   = 'animal-image';
    img.alt         = '';       // intentionally blank (anti-cheat)
    img.draggable   = false;

    const tried     = new Set([primaryUrl]);
    let   attempts  = 0;

    function tryNext() {
      attempts++;
      if (attempts > CFG.MAX_FALLBACK_TRIES) {
        // All attempts exhausted → swap with emoji placeholder
        img.parentNode?.replaceChild(createEmojiPlaceholder(animal), img);
        return;
      }

      const pool    = poolCache[animal.name] || [];
      const nextUrl = pool.find(u => !tried.has(u) && !failedUrls.has(u));

      if (nextUrl) {
        tried.add(nextUrl);
        img.src = nextUrl;
      } else {
        img.parentNode?.replaceChild(createEmojiPlaceholder(animal), img);
      }
    }

    img.onerror = () => {
      // Blacklist the failed URL so we never try it again this session
      failedUrls.add(img.src);
      failedLog.push({ url: img.src, animal: animal.name, time: Date.now() });
      tryNext();
    };

    img.onload = () => {
      // Reject suspiciously tiny images (likely tracking pixels or errors)
      if (img.naturalWidth  < CFG.MIN_WIDTH ||
          img.naturalHeight < CFG.MIN_HEIGHT) {
        failedUrls.add(img.src);
        tryNext();
      }
    };

    img.src = primaryUrl;
    return img;
  }

  // ═══════════════════════════════════════════════════════════
  // DIAGNOSTICS  (accessible from browser console)
  // ═══════════════════════════════════════════════════════════
  function getPoolSize(name)    { return poolCache[name]?.length || 0; }
  function getFailedLog()       { return [...failedLog]; }
  function blacklistUrl(url)    { if (url) failedUrls.add(url); }
  function clearPool(name)      {
    delete poolCache[name];
    delete usedImages[name];
    sessionStorage.removeItem(CFG.SESSION_PREFIX + name);
  }
  function debugInfo() {
    const cached = Object.entries(poolCache).map(([k,v]) => `${k}: ${v.length} imgs`);
    console.group('🖼 ImageLoader Debug');
    console.log('Pools cached:', cached);
    console.log('Failed URLs:', [...failedUrls].length);
    console.log('Failed log:', failedLog);
    console.groupEnd();
  }

  // ═══════════════════════════════════════════════════════════
  // EXPOSE
  // ═══════════════════════════════════════════════════════════
  return {
    fetchWikiImage,
    preload,
    preloadBatch,
    createImageElement,
    getPool,
    getPoolSize,
    getFailedLog,
    blacklistUrl,
    clearPool,
    debugInfo,
    getValidImageForAnimal
  };

})();

window.ImageLoader = ImageLoader;
