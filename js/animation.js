/**
 * Cinematic Weather Effects Particle Canvas Engine
 */

class WeatherEffectsEngine {
  constructor() {
    this.canvas = null;
    this.ctx = null;
    this.animationFrameId = null;
    this.particles = [];
    this.condition = 'clear';
    this.isNight = false;
    
    // Lightning Strike details
    this.flashAlpha = 0;
    this.nextFlashFrame = 200;
    this.frameCount = 0;

    // Handle resizing context
    this.resizeListener = () => this.resizeCanvas();
  }

  init(canvasId) {
    this.canvas = document.getElementById(canvasId);
    if (!this.canvas) return;

    this.ctx = this.canvas.getContext('2d');
    
    window.addEventListener('resize', this.resizeListener);
    this.resizeCanvas();

    // Start frame loop
    this.startLoop();
  }

  resizeCanvas() {
    if (!this.canvas) return;
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
    this.initializeParticles();
  }

  setCondition(weatherMain, isNight = false) {
    const nextCond = (weatherMain || 'Clear').toLowerCase();
    this.isNight = isNight;
    
    if (this.condition === nextCond) return;
    this.condition = nextCond;
    this.initializeParticles();
  }

  initializeParticles() {
    if (!this.canvas) return;
    this.particles = [];
    const w = this.canvas.width;
    const h = this.canvas.height;

    // Adjust counts depending on screen widths (lower counts on mobile)
    const multiplier = w < 768 ? 0.4 : 1.0;

    if (this.condition.includes('rain') || this.condition.includes('drizzle')) {
      const count = Math.round(120 * multiplier);
      for (let i = 0; i < count; i++) {
        this.particles.push({
          x: Math.random() * w,
          y: Math.random() * h,
          vy: 8 + Math.random() * 8,
          vx: -1.5 - Math.random() * 1.5,
          length: 12 + Math.random() * 15,
          opacity: 0.15 + Math.random() * 0.25
        });
      }
    } else if (this.condition.includes('snow')) {
      const count = Math.round(80 * multiplier);
      for (let i = 0; i < count; i++) {
        this.particles.push({
          x: Math.random() * w,
          y: Math.random() * h,
          vy: 1.2 + Math.random() * 2.0,
          vx: (Math.random() - 0.5) * 1.5,
          radius: 1.5 + Math.random() * 3,
          swingSpeed: 0.02 + Math.random() * 0.03,
          swingRange: 1 + Math.random() * 2,
          swingAngle: Math.random() * Math.PI,
          opacity: 0.25 + Math.random() * 0.45
        });
      }
    } else if (this.condition.includes('thunder')) {
      // Thunderstorm (rain + lightning strikeback)
      const count = Math.round(100 * multiplier);
      for (let i = 0; i < count; i++) {
        this.particles.push({
          x: Math.random() * w,
          y: Math.random() * h,
          vy: 10 + Math.random() * 8,
          vx: -2 - Math.random() * 2,
          length: 15 + Math.random() * 18,
          opacity: 0.2 + Math.random() * 0.3
        });
      }
      this.nextFlashFrame = 150 + Math.random() * 200;
    } else if (this.condition.includes('cloud')) {
      // Drifting fluffy clouds
      const count = Math.round(6 * multiplier);
      for (let i = 0; i < count; i++) {
        this.particles.push({
          x: Math.random() * (w + 400) - 200,
          y: Math.random() * (h * 0.5),
          vx: 0.1 + Math.random() * 0.25,
          radius: 100 + Math.random() * 140,
          opacity: 0.04 + Math.random() * 0.05
        });
      }
    } else if (this.condition.includes('fog') || this.condition.includes('mist') || this.condition.includes('haze')) {
      // Drifting mist strips
      const count = Math.round(8 * multiplier);
      for (let i = 0; i < count; i++) {
        this.particles.push({
          x: Math.random() * (w + 200) - 100,
          y: h * 0.4 + Math.random() * (h * 0.6),
          vx: 0.2 + Math.random() * 0.3,
          radiusX: 180 + Math.random() * 150,
          radiusY: 40 + Math.random() * 30,
          opacity: 0.03 + Math.random() * 0.04
        });
      }
    } else if (this.isNight) {
      // Night stardust breathing
      const count = Math.round(60 * multiplier);
      for (let i = 0; i < count; i++) {
        this.particles.push({
          x: Math.random() * w,
          y: Math.random() * h,
          radius: 0.8 + Math.random() * 1.5,
          pulseSpeed: 0.01 + Math.random() * 0.02,
          pulseAngle: Math.random() * Math.PI,
          baseOpacity: 0.15 + Math.random() * 0.4
        });
      }
    }
  }

  startLoop() {
    const tick = () => {
      this.draw();
      this.animationFrameId = requestAnimationFrame(tick);
    };
    this.animationFrameId = requestAnimationFrame(tick);
  }

  draw() {
    if (!this.canvas || !this.ctx) return;
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    // Clear Canvas
    ctx.clearRect(0, 0, w, h);
    this.frameCount++;

    // 1. Draw lightning flashes (for thunderstorm)
    if (this.condition.includes('thunder')) {
      if (this.frameCount >= this.nextFlashFrame) {
        this.flashAlpha = 0.5 + Math.random() * 0.35;
        this.nextFlashFrame = this.frameCount + 200 + Math.random() * 300;
      }
      
      if (this.flashAlpha > 0) {
        ctx.fillStyle = `rgba(255, 255, 255, ${this.flashAlpha})`;
        ctx.fillRect(0, 0, w, h);
        this.flashAlpha -= 0.05; // Fade out strike
      }
    }

    // 2. Draw condition-specific particles
    if (this.condition.includes('rain') || this.condition.includes('drizzle') || this.condition.includes('thunder')) {
      ctx.strokeStyle = 'rgba(156, 163, 175, 0.4)';
      ctx.lineWidth = 1.2;
      ctx.lineCap = 'round';

      this.particles.forEach(p => {
        ctx.beginPath();
        ctx.strokeStyle = `rgba(147, 197, 253, ${p.opacity})`;
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + p.vx, p.y + p.length);
        ctx.stroke();

        // Update positions
        p.x += p.vx;
        p.y += p.vy;

        // Wrap around boundaries
        if (p.y > h) {
          p.y = -p.length;
          p.x = Math.random() * w;
        }
        if (p.x < -p.length) {
          p.x = w;
        }
      });
    } else if (this.condition.includes('snow')) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';

      this.particles.forEach(p => {
        p.swingAngle += p.swingSpeed;
        const swing = Math.sin(p.swingAngle) * p.swingRange;

        ctx.beginPath();
        ctx.fillStyle = `rgba(255, 255, 255, ${p.opacity})`;
        ctx.arc(p.x + swing, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();

        // Update positions
        p.y += p.vy;
        p.x += p.vx;

        // Wrap boundaries
        if (p.y > h) {
          p.y = -p.radius * 2;
          p.x = Math.random() * w;
        }
        if (p.x < -20 || p.x > w + 20) {
          p.x = Math.random() * w;
        }
      });
    } else if (this.condition.includes('cloud')) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';

      this.particles.forEach(p => {
        ctx.beginPath();
        ctx.fillStyle = `rgba(255, 255, 255, ${p.opacity})`;
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();

        // Update positions
        p.x += p.vx;

        if (p.x - p.radius > w) {
          p.x = -p.radius;
          p.y = Math.random() * (h * 0.5);
        }
      });
    } else if (this.condition.includes('fog') || this.condition.includes('mist') || this.condition.includes('haze')) {
      this.particles.forEach(p => {
        ctx.beginPath();
        const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.radiusX);
        grad.addColorStop(0, `rgba(226, 232, 240, ${p.opacity})`);
        grad.addColorStop(1, 'rgba(226, 232, 240, 0)');
        
        ctx.fillStyle = grad;
        ctx.ellipse(p.x, p.y, p.radiusX, p.radiusY, 0, 0, Math.PI * 2);
        ctx.fill();

        // Update position
        p.x += p.vx;

        if (p.x - p.radiusX > w) {
          p.x = -p.radiusX;
          p.y = h * 0.4 + Math.random() * (h * 0.6);
        }
      });
    } else if (this.isNight) {
      // Draw night stardust
      this.particles.forEach(p => {
        p.pulseAngle += p.pulseSpeed;
        const scale = 0.5 + Math.sin(p.pulseAngle) * 0.4;
        const opacity = p.baseOpacity * (0.6 + Math.sin(p.pulseAngle) * 0.4);

        ctx.beginPath();
        ctx.fillStyle = `rgba(255, 255, 255, ${opacity})`;
        ctx.arc(p.x, p.y, p.radius * scale, 0, Math.PI * 2);
        ctx.fill();
      });
    } else {
      // Clear Day rotating rays overlay
      const angle = (this.frameCount * 0.05) * Math.PI / 180;
      ctx.save();
      ctx.translate(w * 0.85, h * 0.15); // Place light center near current weather header
      ctx.rotate(angle);
      
      const numRays = 16;
      ctx.fillStyle = 'rgba(253, 224, 71, 0.015)'; // extremely soft yellow rays

      for (let i = 0; i < numRays; i++) {
        ctx.rotate((360 / numRays) * Math.PI / 180);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-40, w > h ? w : h);
        ctx.lineTo(40, w > h ? w : h);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }

  destroy() {
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
    }
    window.removeEventListener('resize', this.resizeListener);
  }
}

export const WeatherEffects = new WeatherEffectsEngine();
