// Animal Guesser - UI Utilities, Animations, Confetti, Particles
'use strict';

const UI = (() => {
  // Achievement popup queue
  let achievementQueue = [];
  let showingAchievement = false;

  // ---- Celebration Engine ----
  const CelebrationEngine = (() => {
    let canvas = null;
    let ctx = null;
    let active = false;
    
    let rockets = [];
    let particles = [];
    let confetti = [];
    let screenEffects = [];
    
    function initCanvas() {
      canvas = document.getElementById('confetti-canvas');
      if (!canvas) return false;
      ctx = canvas.getContext('2d');
      if (canvas.width !== window.innerWidth || canvas.height !== window.innerHeight) {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
      }
      return true;
    }
    
    function startLoop() {
      if (active) return;
      if (!initCanvas()) return;
      active = true;
      canvas.style.display = 'block';
      requestAnimationFrame(loop);
    }
    
    function stopLoop() {
      active = false;
      if (canvas) canvas.style.display = 'none';
      rockets = [];
      particles = [];
      confetti = [];
      screenEffects = [];
    }
    
    // Custom shape drawers
    function drawPawPrint(ctx, cx, cy, r) {
      // Main pad
      ctx.beginPath();
      ctx.ellipse(cx, cy + r * 0.25, r * 0.55, r * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
      // 4 Toe pads
      const toes = [
        { dx: -r * 0.5, dy: -r * 0.25 },
        { dx: -r * 0.18, dy: -r * 0.55 },
        { dx: r * 0.18, dy: -r * 0.55 },
        { dx: r * 0.5, dy: -r * 0.25 }
      ];
      toes.forEach(toe => {
        ctx.beginPath();
        ctx.arc(cx + toe.dx, cy + toe.dy, r * 0.22, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    
    function drawStar(ctx, cx, cy, r) {
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const a1 = (Math.PI * 2 / 5) * i - Math.PI / 2;
        const a2 = a1 + Math.PI / 5;
        ctx.lineTo(cx + Math.cos(a1) * r, cy + Math.sin(a1) * r);
        ctx.lineTo(cx + Math.cos(a2) * (r * 0.4), cy + Math.sin(a2) * (r * 0.4));
      }
      ctx.closePath();
      ctx.fill();
    }
    
    function drawCrown(ctx, cx, cy, r) {
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.8, cy + r * 0.4);
      ctx.lineTo(cx - r * 0.7, cy - r * 0.3);
      ctx.lineTo(cx - r * 0.35, cy + r * 0.1);
      ctx.lineTo(cx, cy - r * 0.5);
      ctx.lineTo(cx + r * 0.35, cy + r * 0.1);
      ctx.lineTo(cx + r * 0.7, cy - r * 0.3);
      ctx.lineTo(cx + r * 0.8, cy + r * 0.4);
      ctx.closePath();
      ctx.fill();
      // Draw peak circles
      const peaks = [
        { x: cx - r * 0.7, y: cy - r * 0.3 },
        { x: cx, y: cy - r * 0.5 },
        { x: cx + r * 0.7, y: cy - r * 0.3 }
      ];
      peaks.forEach(p => {
        ctx.beginPath();
        ctx.arc(p.x, p.y, r * 0.14, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    
    function drawCrystal(ctx, cx, cy, r) {
      ctx.beginPath();
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx + r * 0.5, cy - r * 0.3);
      ctx.lineTo(cx + r * 0.5, cy + r * 0.3);
      ctx.lineTo(cx, cy + r);
      ctx.lineTo(cx - r * 0.5, cy + r * 0.3);
      ctx.lineTo(cx - r * 0.5, cy - r * 0.3);
      ctx.closePath();
      ctx.fill();
      // Draw inner highlight lines
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx, cy + r);
      ctx.moveTo(cx - r * 0.5, cy - r * 0.3);
      ctx.lineTo(cx + r * 0.5, cy + r * 0.3);
      ctx.stroke();
    }
    
    function drawMythicalSymbol(ctx, cx, cy, r) {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI / 4) * i;
        const len = i % 2 === 0 ? r : r * 0.35;
        ctx.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len);
      }
      ctx.closePath();
      ctx.fill();
    }
    
    function drawShape(ctx, shape, x, y, size, color, alpha) {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      
      if (shape !== 'circle') {
        ctx.shadowBlur = 10;
        ctx.shadowColor = color;
      }
      
      if (shape === 'circle') {
        ctx.beginPath();
        ctx.arc(x, y, size, 0, Math.PI * 2);
        ctx.fill();
      } else if (shape === 'paw') {
        drawPawPrint(ctx, x, y, size);
      } else if (shape === 'star') {
        drawStar(ctx, x, y, size);
      } else if (shape === 'crown') {
        drawCrown(ctx, x, y, size);
      } else if (shape === 'crystal') {
        drawCrystal(ctx, x, y, size);
      } else if (shape === 'mythical') {
        drawMythicalSymbol(ctx, x, y, size);
      } else if (shape === 'sparkle') {
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x - size, y);
        ctx.lineTo(x + size, y);
        ctx.moveTo(x, y - size);
        ctx.lineTo(x, y + size);
        ctx.stroke();
      } else if (shape === 'flame') {
        ctx.beginPath();
        ctx.moveTo(x, y + size);
        ctx.quadraticCurveTo(x - size * 0.8, y + size * 0.2, x - size * 0.4, y - size * 0.5);
        ctx.quadraticCurveTo(x, y - size, x + size * 0.4, y - size * 0.5);
        ctx.quadraticCurveTo(x + size * 0.8, y + size * 0.2, x, y + size);
        ctx.fill();
      }
      
      ctx.restore();
    }
    
    function createExplosion(cx, cy, count, color, shape = 'circle', sizeMultiplier = 1, forceMultiplier = 1, isRainbow = false) {
      const colors = ['#ff007f', '#a855f7', '#3b82f6', '#22c55e', '#f59e0b', '#ef4444', '#ec4899', '#06b6d4', '#10b981'];
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const velocity = (Math.random() * 8 + 3) * forceMultiplier;
        const pColor = isRainbow ? colors[Math.floor(Math.random() * colors.length)] : color;
        particles.push({
          x: cx, y: cy,
          vx: Math.cos(angle) * velocity,
          vy: Math.sin(angle) * velocity,
          r: (Math.random() * 6 + 3) * sizeMultiplier,
          alpha: 1,
          decay: Math.random() * 0.02 + 0.02,
          gravity: 0.16,
          drag: 0.955,
          color: pColor,
          shape,
          trail: Math.random() > 0.4,
          spawnTime: Date.now()
        });
      }
      
      AudioEngine.play('fireworkExplosion', forceMultiplier > 1.4 ? 'large' : forceMultiplier < 0.8 ? 'small' : 'medium');
      
      if (Math.random() > 0.4) {
        setTimeout(() => {
          if (!active) return;
          for (let j = 0; j < 8; j++) {
            const extraAngle = Math.random() * Math.PI * 2;
            const extraDist = Math.random() * 60 + 30;
            const px = cx + Math.cos(extraAngle) * extraDist;
            const py = cy + Math.sin(extraAngle) * extraDist;
            particles.push({
              x: px, y: py,
              vx: (Math.random() - 0.5) * 2,
              vy: (Math.random() - 0.5) * 2,
              r: Math.random() * 3 + 1.5,
              alpha: 1,
              decay: 0.06,
              gravity: 0.08,
              drag: 0.94,
              color: '#ffffff',
              shape: 'sparkle',
              trail: false,
              spawnTime: Date.now()
            });
          }
          AudioEngine.play('fireworkSparkle');
        }, 300);
      }
    }
    
    function createPawExplosion(cx, cy, count, color, sizeMultiplier = 1, force = 1) {
      createExplosion(cx, cy, count * 0.6, color, 'paw', sizeMultiplier * 1.5, force, false);
      const offset = 40 * sizeMultiplier;
      const toePositions = [
        { dx: -offset * 0.9, dy: -offset * 0.5 },
        { dx: -offset * 0.35, dy: -offset * 1.0 },
        { dx: offset * 0.35, dy: -offset * 1.0 },
        { dx: offset * 0.9, dy: -offset * 0.5 }
      ];
      toePositions.forEach(p => {
        setTimeout(() => {
          if (!active) return;
          createExplosion(cx + p.dx, cy + p.dy, count * 0.15, color, 'circle', sizeMultiplier * 0.7, force * 0.8, false);
        }, 80);
      });
    }

    function createSpiralExplosion(cx, cy, color, sizeMultiplier = 1) {
      const rings = 4;
      const countPerRing = 15;
      for (let ring = 0; ring < rings; ring++) {
        const radiusForce = (ring + 1) * 2;
        for (let i = 0; i < countPerRing; i++) {
          const angle = (Math.PI * 2 / countPerRing) * i + (ring * 0.3);
          particles.push({
            x: cx, y: cy,
            vx: Math.cos(angle) * radiusForce,
            vy: Math.sin(angle) * radiusForce,
            r: (Math.random() * 4 + 3) * sizeMultiplier,
            alpha: 1,
            decay: Math.random() * 0.02 + 0.022,
            gravity: 0.15,
            drag: 0.955,
            color,
            shape: 'star',
            trail: true,
            spawnTime: Date.now()
          });
        }
      }
      AudioEngine.play('fireworkExplosion', 'large');
    }

    function createRingExplosion(cx, cy, color, sizeMultiplier = 1) {
      const count = 30;
      const velocity = 6;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 / count) * i;
        particles.push({
          x: cx, y: cy,
          vx: Math.cos(angle) * velocity,
          vy: Math.sin(angle) * velocity,
          r: (Math.random() * 4 + 4) * sizeMultiplier,
          alpha: 1,
          decay: Math.random() * 0.02 + 0.025,
          gravity: 0.12,
          drag: 0.95,
          color,
          shape: 'circle',
          trail: false,
          spawnTime: Date.now()
        });
      }
      AudioEngine.play('fireworkExplosion', 'medium');
    }
    
    function loop() {
      if (!active) return;
      if (canvas.width !== window.innerWidth || canvas.height !== window.innerHeight) {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
      }
      
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.globalCompositeOperation = 'source-over';
      
      const now = Date.now();
      
      rockets = rockets.filter(r => (now - r.spawnTime) < 5000);
      particles = particles.filter(p => (now - p.spawnTime) < 5000);
      confetti = confetti.filter(c => (now - c.spawnTime) < 5000);
      screenEffects = screenEffects.filter(e => (now - e.spawnTime) < 5000);
      
      rockets.forEach(r => {
        r.x += r.vx;
        r.y += r.vy;
        r.vy += 0.08;
        
        if (Math.random() > 0.2) {
          if (!window.Settings || window.Settings.get('particleEffects')) {
            particles.push({
              x: r.x, y: r.y,
              vx: (Math.random() - 0.5) * 1.5,
              vy: (Math.random() * 2 + 1),
              r: Math.random() * 4 + 1.5,
              alpha: 0.8,
              decay: 0.06,
              gravity: 0.08,
              drag: 0.94,
              color: r.trailColor,
              shape: 'sparkle',
              trail: false,
              spawnTime: Date.now()
            });
          }
        }
        
        drawShape(ctx, 'flame', r.x, r.y, 8, r.color, 1);
        
        if (r.y <= r.targetY || r.vy >= 0) {
          r.dead = true;
          if (r.type === 'paw') {
            createPawExplosion(r.x, r.y, 40, r.color, r.scale, 1.2);
          } else if (r.type === 'spiral') {
            createSpiralExplosion(r.x, r.y, r.color, r.scale);
          } else if (r.type === 'ring') {
            createRingExplosion(r.x, r.y, r.color, r.scale);
          } else if (r.type === 'rainbow') {
            createExplosion(r.x, r.y, 70, r.color, 'circle', r.scale, 1.4, true);
          } else {
            createExplosion(r.x, r.y, 50, r.color, r.type, r.scale, 1.1, false);
          }
          
          screenEffects.push({
            type: 'shockwave',
            x: r.x, y: r.y,
            r: 0,
            maxR: 90 * r.scale,
            alpha: 0.6,
            color: r.color,
            spawnTime: Date.now()
          });
        }
      });
      rockets = rockets.filter(r => !r.dead);
      
      particles.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += p.gravity;
        p.vx *= p.drag;
        p.vy *= p.drag;
        p.alpha -= p.decay;
        
        if (p.trail && Math.random() > 0.65 && p.alpha > 0.2) {
          if (!window.Settings || window.Settings.get('particleEffects')) {
            particles.push({
              x: p.x, y: p.y,
              vx: p.vx * 0.2 + (Math.random() - 0.5) * 0.8,
              vy: p.vy * 0.2 + (Math.random() - 0.5) * 0.8,
              r: p.r * 0.5,
              alpha: p.alpha * 0.7,
              decay: 0.06,
              gravity: 0.06,
              drag: 0.93,
              color: p.color,
              shape: 'sparkle',
              trail: false,
              spawnTime: Date.now()
            });
          }
        }
        
        if (p.alpha > 0) {
          drawShape(ctx, p.shape, p.x, p.y, p.r, p.color, p.alpha);
        }
      });
      particles = particles.filter(p => p.alpha > 0);
      
      confetti.forEach(c => {
        c.x += c.vx;
        c.y += c.vy;
        c.vy += 0.09;
        c.rot += c.rotV;
        c.alpha -= 0.006;
        
        if (c.alpha > 0) {
          ctx.save();
          ctx.globalAlpha = c.alpha;
          ctx.fillStyle = c.color;
          ctx.translate(c.x, c.y);
          ctx.rotate(c.rot);
          ctx.fillRect(-c.w/2, -c.h/2, c.w, c.h);
          ctx.restore();
        }
      });
      confetti = confetti.filter(c => c.alpha > 0);
      
      screenEffects.forEach(e => {
        if (e.type === 'shockwave') {
          e.r += 6;
          e.alpha -= 0.025;
          if (e.alpha > 0) {
            ctx.save();
            ctx.globalAlpha = e.alpha;
            ctx.strokeStyle = e.color;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
        }
      });
      screenEffects = screenEffects.filter(e => e.alpha > 0);
      
      if (rockets.length === 0 && particles.length === 0 && confetti.length === 0 && screenEffects.length === 0) {
        stopLoop();
      } else {
        requestAnimationFrame(loop);
      }
    }
    
    function addRocket(x, targetY, color, rarity = 'COMMON', type = 'circle', scale = 1.0) {
      if (window.Settings && !window.Settings.get('fireworks')) return;
      startLoop();
      AudioEngine.play('fireworkLaunch');
      rockets.push({
        x,
        y: canvas ? canvas.height + 10 : 800,
        vx: (Math.random() - 0.5) * 3,
        vy: -(Math.random() * 6 + 12),
        targetY,
        color,
        trailColor: rarity === 'EPIC' ? '#c084fc' : rarity === 'LEGENDARY' ? '#fbbf24' : rarity === 'MYTHICAL' ? '#f472b6' : '#ffffff',
        rarity,
        type,
        scale,
        dead: false,
        spawnTime: Date.now()
      });
    }
    
    function addConfettiShower(count = 100, colorsOverride = null) {
      if (window.Settings && !window.Settings.get('confetti')) return;
      startLoop();
      const colors = colorsOverride || ['#f59e0b', '#fbbf24', '#fb7185', '#38bdf8', '#818cf8', '#34d399', '#ffffff'];
      for (let i = 0; i < count; i++) {
        confetti.push({
          x: Math.random() * (canvas ? canvas.width : window.innerWidth),
          y: -20 - Math.random() * 200,
          w: Math.random() * 8 + 6,
          h: Math.random() * 12 + 6,
          vx: (Math.random() - 0.5) * 5,
          vy: Math.random() * 3 + 2,
          color: colors[Math.floor(Math.random() * colors.length)],
          rot: Math.random() * Math.PI * 2,
          rotV: (Math.random() - 0.5) * 0.15,
          alpha: 1.0,
          spawnTime: Date.now()
        });
      }
    }

    return { addRocket, addConfettiShower, stopLoop };
  })();

  function launchConfetti(count = 150) {
    if (window.Settings && !window.Settings.get('confetti')) return;
    if (window.Settings) {
      const intensity = window.Settings.get('fireworkIntensity');
      const intensityMults = { low: 0.4, medium: 1.0, high: 1.5, extreme: 2.2 };
      const mult = intensityMults[intensity] || 1.0;
      count = Math.round(count * mult);
    }
    CelebrationEngine.addConfettiShower(count);
  }

  function launchParticles(x, y, color = '#6c63ff', count = 20) {
    CelebrationEngine.addRocket(x, y, color, 'COMMON', 'sparkle', 0.65);
  }

  function triggerGameCelebration(rarity, elapsed, isBlurred, clickX, clickY) {
    const cx = clickX || window.innerWidth / 2;
    const cy = clickY || window.innerHeight * 0.4;
    
    let speedCategory = null;
    if (isBlurred) {
      if (elapsed < 1000) speedCategory = 'GODLIKE';
      else if (elapsed < 2000) speedCategory = 'INSANE';
      else if (elapsed < 4000) speedCategory = 'FAST';
      else if (elapsed < 6000) speedCategory = 'BLUR_BONUS';
    }

    if (speedCategory === 'GODLIKE' || rarity === 'MYTHICAL') {
      AudioEngine.play('mythicalCelebration');
    }

    const rarityColors = {
      COMMON: '#9ca3af',
      UNCOMMON: '#22c55e',
      RARE: '#3b82f6',
      EPIC: '#a855f7',
      LEGENDARY: '#f59e0b',
      MYTHICAL: '#ef4444'
    };
    const primaryColor = rarityColors[rarity] || '#3b82f6';

    function screenPulse() {
      if (window.Settings && !window.Settings.get('screenShake')) return;
      const card = document.getElementById('game-card');
      if (card) {
        card.classList.add('pulse-animate');
        setTimeout(() => card.classList.remove('pulse-animate'), 800);
      }
    }

    if (speedCategory === 'GODLIKE' || rarity === 'MYTHICAL') {
      flashScreen('rgba(239, 68, 68, 0.15)', 400);
      screenPulse();
    } else if (speedCategory === 'INSANE' || rarity === 'LEGENDARY') {
      flashScreen('rgba(245, 158, 11, 0.1)', 300);
    }

    let intensity = window.Settings ? window.Settings.get('fireworkIntensity') : 'medium';
    const intensityMults = { low: 0.4, medium: 1.0, high: 1.5, extreme: 2.2 };
    const mult = intensityMults[intensity] || 1.0;

    if (speedCategory === 'GODLIKE') {
      screenPulse();
      const baseCount = 5;
      const scaledCount = Math.max(1, Math.round(baseCount * mult));
      const rxList = [];
      const spread = 300;
      for (let i = 0; i < scaledCount; i++) {
        const fraction = scaledCount > 1 ? i / (scaledCount - 1) : 0.5;
        rxList.push(cx - spread / 2 + fraction * spread);
      }
      rxList.forEach((rx, index) => {
        setTimeout(() => {
          const type = index % 2 === 0 ? 'paw' : 'rainbow';
          const rY = cy - 50 + Math.random() * 100;
          CelebrationEngine.addRocket(rx, rY, '#ff0055', 'MYTHICAL', type, 1.5);
        }, index * 200);
      });
      CelebrationEngine.addConfettiShower(Math.round(150 * mult));
      return;
    }

    if (speedCategory === 'INSANE') {
      const baseCount = 3;
      const scaledCount = Math.max(1, Math.round(baseCount * mult));
      const rxList = [];
      const spread = 160;
      for (let i = 0; i < scaledCount; i++) {
        const fraction = scaledCount > 1 ? i / (scaledCount - 1) : 0.5;
        rxList.push(cx - spread / 2 + fraction * spread);
      }
      rxList.forEach((rx, index) => {
        setTimeout(() => {
          const rY = cy - 40 + Math.random() * 80;
          CelebrationEngine.addRocket(rx, rY, '#f59e0b', 'LEGENDARY', 'rainbow', 1.3);
        }, index * 150);
      });
      CelebrationEngine.addConfettiShower(Math.round(80 * mult));
      return;
    }

    if (rarity === 'MYTHICAL') {
      CelebrationEngine.addConfettiShower(Math.round(250 * mult), ['#ffd700', '#f59e0b', '#fbbf24', '#fffbeb', '#a855f7', '#ef4444']);
      
      const launchMythicalWave = (waveIndex) => {
        const baseLaunchersCount = waveIndex === 0 ? 4 : 3;
        const launchersCount = Math.max(1, Math.round(baseLaunchersCount * mult));
        const mythicalTypes = ['rainbow', 'paw', 'spiral', 'ring', 'mythical', 'star', 'crown'];
        const mColors = ['#ec4899', '#a855f7', '#fbbf24', '#3b82f6', '#ef4444', '#10b981'];
        for (let i = 0; i < launchersCount; i++) {
          const rx = Math.random() * (window.innerWidth * 0.6) + (window.innerWidth * 0.2);
          const rY = Math.random() * (window.innerHeight * 0.3) + (window.innerHeight * 0.25);
          const type = mythicalTypes[Math.floor(Math.random() * mythicalTypes.length)];
          const color = mColors[Math.floor(Math.random() * mColors.length)];
          setTimeout(() => {
            CelebrationEngine.addRocket(rx, rY, color, 'MYTHICAL', type, 1.5);
          }, i * 250);
        }
      };

      const baseWaves = 4;
      const waves = Math.max(1, Math.round(baseWaves * mult));
      for (let w = 0; w < waves; w++) {
        setTimeout(() => {
          if (Game.getCurrentAnimal()?.rarity === 'MYTHICAL') {
            launchMythicalWave(w);
            if (w === 1 || w === 3) {
              flashScreen('rgba(168, 85, 247, 0.1)', 300);
            }
          }
        }, w * 1000);
      }
      return;
    }

    if (rarity === 'LEGENDARY') {
      const baseCount = 2;
      const scaledCount = Math.max(1, Math.round(baseCount * mult));
      const rxList = [];
      const spread = 200;
      for (let i = 0; i < scaledCount; i++) {
        const fraction = scaledCount > 1 ? i / (scaledCount - 1) : 0.5;
        rxList.push(cx - spread / 2 + fraction * spread);
      }
      rxList.forEach((rx, index) => {
        setTimeout(() => {
          const rY = cy - 30 + Math.random() * 60;
          CelebrationEngine.addRocket(rx, rY, '#f59e0b', 'LEGENDARY', index % 2 === 0 ? 'spiral' : 'ring', 1.3);
        }, index * 300);
      });
      CelebrationEngine.addConfettiShower(Math.round(50 * mult));
      return;
    }

    if (rarity === 'EPIC') {
      const baseCount = 2;
      const scaledCount = Math.max(1, Math.round(baseCount * mult));
      const rxList = [];
      const spread = 120;
      for (let i = 0; i < scaledCount; i++) {
        const fraction = scaledCount > 1 ? i / (scaledCount - 1) : 0.5;
        rxList.push(cx - spread / 2 + fraction * spread);
      }
      const epicColors = ['#a855f7', '#ec4899', '#3b82f6'];
      rxList.forEach((rx, index) => {
        setTimeout(() => {
          const rY = cy - 20 + Math.random() * 40;
          const type = Math.random() > 0.5 ? 'star' : 'crystal';
          CelebrationEngine.addRocket(rx, rY, epicColors[index % 3], 'EPIC', type, 1.25);
        }, index * 250);
      });
      return;
    }

    if (rarity === 'RARE' || speedCategory === 'FAST') {
      const baseCount = 2;
      const scaledCount = Math.max(1, Math.round(baseCount * mult));
      if (scaledCount >= 1) {
        setTimeout(() => CelebrationEngine.addRocket(cx - 50, cy, primaryColor, 'RARE', 'circle', 1.0), 0);
      }
      if (scaledCount >= 2) {
        setTimeout(() => CelebrationEngine.addRocket(cx + 50, cy - 30, primaryColor, 'RARE', 'star', 1.0), 300);
      }
      for (let i = 2; i < scaledCount; i++) {
        setTimeout(() => {
          const rx = cx + (Math.random() - 0.5) * 150;
          const ry = cy - 50 + Math.random() * 50;
          CelebrationEngine.addRocket(rx, ry, primaryColor, 'RARE', 'circle', 1.0);
        }, i * 300);
      }
      return;
    }

    if (rarity === 'UNCOMMON' || speedCategory === 'BLUR_BONUS') {
      CelebrationEngine.addRocket(cx, cy, primaryColor, 'UNCOMMON', 'circle', 0.85);
      return;
    }

    CelebrationEngine.addRocket(cx, cy, primaryColor, 'COMMON', 'sparkle', 0.6);
  }

  // ---- Screen Flash ----
  function flashScreen(color, duration = 300) {
    if (window.Settings && !window.Settings.get('screenGlowEffects')) return;
    const flash = document.createElement('div');
    flash.style.cssText = `position:fixed;inset:0;background:${color};opacity:0.3;pointer-events:none;z-index:9999;transition:opacity ${duration}ms`;
    document.body.appendChild(flash);
    requestAnimationFrame(() => {
      flash.style.opacity = '0';
      setTimeout(() => flash.remove(), duration + 50);
    });
  }

  // ---- Score Float ----
  function floatScore(points, x, y, color = '#22c55e', isBlurBonus = false, elapsedMs = 0) {
    if (isBlurBonus && window.Settings && !window.Settings.get('popupBlurBonus')) {
      isBlurBonus = false;
    }
    const el = document.createElement('div');
    el.className = 'score-float' + (isBlurBonus ? ' blur-bonus-float' : '');
    if (isBlurBonus) {
      const factor = Math.max(0, 1 - (elapsedMs / 6000));
      const fontSize = 1.4 + factor * 1.6; // 1.4rem up to 3.0rem
      el.style.fontSize = `${fontSize}rem`;
      el.style.textShadow = `0 0 ${10 + factor * 20}px ${color}, 0 0 ${20 + factor * 30}px ${color}`;
      el.textContent = `🔥 BLUR BONUS! +${points.toLocaleString()}`;
    } else {
      el.textContent = `+${points.toLocaleString()}`;
    }
    el.style.cssText += `;left:${x}px;top:${y}px;color:${color}`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1200);
  }

  // ---- Achievement Popup ----
  function showAchievement(achievement) {
    if (window.Settings && !window.Settings.get('popupAchievement')) {
      return;
    }
    achievementQueue.push(achievement);
    if (!showingAchievement) processAchievementQueue();
  }

  function processAchievementQueue() {
    if (achievementQueue.length === 0) { showingAchievement = false; return; }
    showingAchievement = true;
    const ach = achievementQueue.shift();
    AudioEngine.play('achievement');

    const popup = document.createElement('div');
    popup.className = 'achievement-popup';
    popup.innerHTML = `
      <div class="achievement-popup-icon">${ach.icon}</div>
      <div class="achievement-popup-text">
        <div class="achievement-popup-label">Achievement Unlocked!</div>
        <div class="achievement-popup-title">${ach.title}</div>
        <div class="achievement-popup-desc">${ach.desc}</div>
      </div>
    `;
    document.body.appendChild(popup);

    requestAnimationFrame(() => popup.classList.add('show'));
    setTimeout(() => {
      popup.classList.remove('show');
      setTimeout(() => { popup.remove(); processAchievementQueue(); }, 400);
    }, 3500);
  }

  // ---- Double Score Overlay ----
  function showDoubleScoreEvent(milestone) {
    const overlay = document.getElementById('double-score-overlay');
    if (!overlay) return;
    overlay.innerHTML = `
      <div class="double-score-content">
        <div class="double-score-badge">🎰</div>
        <div class="double-score-title">DOUBLE SCORE!</div>
        <div class="double-score-sub">Exact Milestone: ${milestone.toLocaleString()} points!</div>
        <div class="double-score-msg">Your total score has been DOUBLED! 🎉</div>
      </div>
    `;
    overlay.classList.add('active');
    AudioEngine.play('doubleScore');
    launchConfetti(300);
    flashScreen('#f59e0b', 500);

    setTimeout(() => overlay.classList.remove('active'), 4000);
  }

  // ---- Toast ----
  function toast(msg, type = 'info', duration = 2500) {
    const t = document.createElement('div');
    t.className = `toast toast-${type}`;
    t.textContent = msg;
    document.body.appendChild(t);
    requestAnimationFrame(() => t.classList.add('show'));
    setTimeout(() => {
      t.classList.remove('show');
      setTimeout(() => t.remove(), 400);
    }, duration);
  }

  // ---- Rarity Badge ----
  function rarityBadge(rarityKey) {
    const r = window.AnimalData.getRarityData(rarityKey);
    return `<span class="rarity-badge rarity-${r.id}" style="--rarity-color:${r.color};--rarity-glow:${r.glow}">${r.icon} ${r.label}</span>`;
  }

  // ---- Number formatter ----
  function num(n) { return (n || 0).toLocaleString(); }

  // ---- Screen transition ----
  function switchScreen(fromId, toId, direction = 'right') {
    const from = document.getElementById(fromId);
    const to = document.getElementById(toId);
    if (!to) return;
    if (from) {
      from.classList.add('screen-exit');
      setTimeout(() => { from.classList.remove('screen-active', 'screen-exit'); }, 350);
    }
    to.classList.add('screen-active');
    requestAnimationFrame(() => to.classList.add('screen-enter'));
    setTimeout(() => to.classList.remove('screen-enter'), 350);
  }

  // ---- Show screen ----
  function showScreen(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('screen-active'));
    const target = document.getElementById(id);
    if (target) { target.classList.add('screen-active'); window.scrollTo(0,0); }
  }

  // ---- Streak Celebration ----
  const STREAK_MILESTONES = [
    { count: 50, label: '50 STREAK!', color: '#ef4444', glow: '#ef444480', size: 'massive', sound: 'streak50', multiplier: 2.0 },
    { count: 25, label: '25 STREAK!', color: '#f59e0b', glow: '#f59e0b80', size: 'large',   sound: 'streak25', multiplier: 1.5 },
    { count: 10, label: '10 STREAK!', color: '#a855f7', glow: '#a855f780', size: 'medium',  sound: 'streak10', multiplier: 1.25 },
    { count: 5,  label:  '5 STREAK!', color: '#22c55e', glow: '#22c55e80', size: 'small',   sound: 'streak5',  multiplier: 1.1 }
  ];

  function getStreakMilestone(streak) {
    return STREAK_MILESTONES.find(m => m.count === streak) || null;
  }

  function showStreakCelebration(streak, isPersonalRecord = false) {
    const m = getStreakMilestone(streak);
    if (!m) return;

    AudioEngine.play(m.sound);

    // Flash screen
    flashScreen(m.glow, 500);

    // Particles burst
    for (let i = 0; i < 3; i++) {
      setTimeout(() => launchParticles(
        window.innerWidth * (0.3 + Math.random() * 0.4),
        window.innerHeight * (0.3 + Math.random() * 0.4),
        m.color, 20
      ), i * 120);
    }

    if (streak >= 25) launchConfetti(streak >= 50 ? 200 : 80);

    // Show banner
    const banner = document.createElement('div');
    banner.className = `streak-banner streak-banner-${m.size}`;
    banner.style.setProperty('--streak-color', m.color);
    banner.style.setProperty('--streak-glow', m.glow);
    banner.innerHTML = `
      <div class="streak-banner-fire">🔥</div>
      <div class="streak-banner-text">${m.label}</div>
      ${m.multiplier > 1 ? `<div class="streak-banner-mult">×${m.multiplier} SCORE MULTIPLIER ACTIVE!</div>` : ''}
      ${isPersonalRecord ? '<div class="streak-banner-pr">🏆 NEW PERSONAL RECORD!</div>' : ''}
    `;
    document.body.appendChild(banner);
    requestAnimationFrame(() => banner.classList.add('show'));
    setTimeout(() => {
      banner.classList.remove('show');
      setTimeout(() => banner.remove(), 600);
    }, streak >= 50 ? 5000 : streak >= 25 ? 4000 : 3000);
  }

  // ---- Personal Record Popup ----
  function showPersonalRecord(previous, current) {
    AudioEngine.play('personalRecord');
    flashScreen('#f59e0b40', 400);

    const popup = document.createElement('div');
    popup.className = 'pr-popup';
    popup.innerHTML = `
      <div class="pr-icon">🏆</div>
      <div class="pr-title">NEW LONGEST STREAK!</div>
      <div class="pr-details">
        <span class="pr-prev">Previous: ${previous}</span>
        <span class="pr-arrow">→</span>
        <span class="pr-new">${current}</span>
      </div>
    `;
    document.body.appendChild(popup);
    requestAnimationFrame(() => popup.classList.add('show'));
    setTimeout(() => {
      popup.classList.remove('show');
      setTimeout(() => popup.remove(), 500);
    }, 3500);
  }

  // ---- Game Mode Timer Overlay ----
  function updateModeTimer(remainingMs) {
    const el = document.getElementById('mode-timer-display');
    if (!el) return;
    if (remainingMs <= 0) { el.textContent = 'TIME UP!'; el.classList.add('urgent'); return; }
    const m = Math.floor(remainingMs / 60000);
    const s = Math.floor((remainingMs % 60000) / 1000);
    el.textContent = `${m}:${s.toString().padStart(2,'0')}`;
    if (remainingMs < 10000) el.classList.add('urgent');
    else el.classList.remove('urgent');
  }

  function showDiscoveryCelebration(animal, imgUrl, points, isMythical) {
    if (window.Settings) {
      if (isMythical) {
        if (!window.Settings.get('popupMythicalDiscovery')) return;
      } else {
        if (!window.Settings.get('popupAnimalDiscovery')) return;
        if (animal.rarity === 'RARE' && !window.Settings.get('popupRareAnimal')) return;
        if (animal.rarity === 'LEGENDARY' && !window.Settings.get('popupLegendaryAnimal')) return;
      }
    }

    const r = window.AnimalData.RARITY[animal.rarity];

    const overlay = document.createElement('div');
    overlay.className = 'discovery-celebration-overlay';
    overlay.style.setProperty('--rarity-color', r.color);
    overlay.style.setProperty('--rarity-glow', r.glow);

    const displayImg = imgUrl
      ? `<img class="discovery-img" src="${imgUrl}" alt="${animal.name}" onerror="this.style.display='none'" />`
      : `<div class="animal-emoji-fallback" style="font-size:4rem;margin-bottom:16px">${animal.emoji}</div>`;

    overlay.innerHTML = `
      <div class="discovery-celebration-card">
        ${isMythical ? '<div class="discovery-new-badge" style="background:var(--color-mythical)">🔮 MYTHICAL DISCOVERY!</div>' : '<div class="discovery-new-badge">🆕 NEW DISCOVERY!</div>'}
        ${displayImg}
        <div class="discovery-animal-name">${animal.name}</div>
        <div style="margin-bottom:8px">${rarityBadge(animal.rarity)}</div>
        <div class="discovery-pts">+${points.toLocaleString()} pts</div>
        <button class="btn btn-primary" id="discovery-close-btn" style="${isMythical ? 'background:linear-gradient(135deg,var(--color-mythical),#7f1d1d)' : ''}">
          ${isMythical ? '✨ Amazing!' : '🎉 Continue!'}
        </button>
        <div class="discovery-close-hint">Tap to continue · auto-closes in ${isMythical ? 8 : 5}s</div>
      </div>
    `;

    document.body.appendChild(overlay);

    // Effects
    if (isMythical) {
      AudioEngine.play('mythical');
      launchConfetti(280);
      for (let i = 0; i < 4; i++) {
        setTimeout(() => flashScreen('#ef444430', 400), i * 350);
      }
    } else {
      AudioEngine.play('achievement');
      launchParticles(window.innerWidth / 2, window.innerHeight / 3, r.color, 50);
    }

    function close() {
      overlay.style.animation = 'fadeOut 0.25s ease forwards';
      setTimeout(() => overlay.remove(), 260);
      document.removeEventListener('keydown', keyClose);
    }

    function keyClose(e) { if (e.key === 'Escape' || e.key === 'Enter') close(); }
    document.addEventListener('keydown', keyClose);

    overlay.querySelector('#discovery-close-btn').addEventListener('click', () => {
      AudioEngine.play('click');
      close();
    });

    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) close();
    });

    const autoMs = isMythical ? 8000 : 5000;
    const autoTimer = setTimeout(close, autoMs);
    overlay.addEventListener('click', () => clearTimeout(autoTimer), { once: true });
  }

  return {
    launchConfetti, launchParticles, flashScreen, floatScore,
    showAchievement, showDoubleScoreEvent, toast, rarityBadge, num,
    switchScreen, showScreen,
    showStreakCelebration, showPersonalRecord, updateModeTimer,
    getStreakMilestone, STREAK_MILESTONES, showDiscoveryCelebration,
    triggerGameCelebration,
    clearCelebrations: CelebrationEngine.stopLoop
  };
})();

window.UI = UI;
