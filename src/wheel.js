import { soundManager } from './audio.js';

// Premium Clean Solid Palettes
export const PALETTES = {
  vibrant: [
    { bg: '#E11D48', text: '#FFFFFF' }, // Crimson Red
    { bg: '#2563EB', text: '#FFFFFF' }, // Royal Blue
    { bg: '#059669', text: '#FFFFFF' }, // Emerald Green
    { bg: '#D97706', text: '#FFFFFF' }, // Warm Amber
    { bg: '#7C3AED', text: '#FFFFFF' }, // Amethyst Purple
    { bg: '#0891B2', text: '#FFFFFF' }, // Deep Turquoise
    { bg: '#DB2777', text: '#FFFFFF' }, // Rose Pink
    { bg: '#4F46E5', text: '#FFFFFF' }  // Indigo
  ],
  duotone: [
    { bg: '#0F172A', text: '#38BDF8' }, // Dark Slate
    { bg: '#1E293B', text: '#F8FAFC' }, // Navy Slate
    { bg: '#334155', text: '#38BDF8' }, // Medium Slate
    { bg: '#475569', text: '#F8FAFC' }  // Light Slate
  ],
  pastel: [
    { bg: '#F43F5E', text: '#FFFFFF' }, // Soft Rose
    { bg: '#10B981', text: '#FFFFFF' }, // Soft Emerald
    { bg: '#3B82F6', text: '#FFFFFF' }, // Soft Blue
    { bg: '#F59E0B', text: '#FFFFFF' }, // Soft Amber
    { bg: '#8B5CF6', text: '#FFFFFF' }  // Soft Violet
  ]
};

export class WheelRenderer {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.items = options.items || [];
    this.palette = PALETTES.vibrant;
    this.styleMode = options.styleMode || 'vibrant';
    
    // Physics & Rotation
    this.currentAngle = 0;
    this.isSpinning = false;
    this.duration = options.duration || 5000;
    
    // Pointer Needle bounce physics
    this.pointerDeflection = 0;
    this.pointerElasticity = 0.22;
    this.pointerDamping = 0.78;

    // Callbacks
    this.onWin = options.onWin || (() => {});
    this.onTick = options.onTick || (() => {});

    this.lastSectorIndex = -1;
    this.animId = null;

    // Build initial color map (no adjacent repeats)
    this.colorMap = this.buildColorMap(this.items.length, this.palette);

    this.initResizeObserver();
  }

  initResizeObserver() {
    this.resize();
    if (window.ResizeObserver && this.canvas.parentElement) {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.canvas.parentElement);
    } else {
      window.addEventListener('resize', () => this.resize());
    }
  }

  setItems(items) {
    this.items = items;
    this.colorMap = this.buildColorMap(items.length, this.palette);
    this.draw();
  }

  /**
   * Build a color index array ensuring:
   * 1. No two adjacent slices share the same color.
   * 2. Colors are spread as evenly as possible across the whole wheel.
   */
  buildColorMap(count, palette) {
    if (count === 0) return [];
    const n = palette.length;
    const map = new Array(count);

    // For small counts just pick evenly-spaced indices
    for (let i = 0; i < count; i++) {
      // Spread colors by interleaving: step through palette with a stride
      // that is coprime to n so every color is used before any repeats
      const stride = n <= 2 ? 1 : Math.ceil(n / 2);
      let candidate = (i * stride) % n;

      // Ensure no clash with the previous slice
      if (i > 0 && candidate === map[i - 1]) {
        candidate = (candidate + 1) % n;
      }
      // Ensure no clash with the first slice (last slice wraps around)
      if (i === count - 1 && count > 2 && candidate === map[0]) {
        candidate = (candidate + 1) % n;
        // Still no clash with previous
        if (candidate === map[i - 1]) candidate = (candidate + 1) % n;
      }

      map[i] = candidate;
    }
    return map;
  }

  setPalette(paletteName) {
    if (PALETTES[paletteName]) {
      this.palette = PALETTES[paletteName];
      this.colorMap = this.buildColorMap(this.items.length, this.palette);
      this.draw();
    }
  }

  setStyleMode(mode) {
    this.styleMode = mode;
    if (PALETTES[mode]) {
      this.palette = PALETTES[mode];
    } else {
      this.palette = PALETTES.vibrant;
    }
    this.colorMap = this.buildColorMap(this.items.length, this.palette);
    this.draw();
  }

  resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;

    const rect = parent.getBoundingClientRect();
    const availableWidth = rect.width || window.innerWidth;
    const availableHeight = rect.height || window.innerHeight;
    
    // Calculate perfect 1:1 square size
    const size = Math.max(240, Math.floor(Math.min(availableWidth, availableHeight)));
    const dpr = window.devicePixelRatio || 1;

    this.canvas.width = size * dpr;
    this.canvas.height = size * dpr;
    this.canvas.style.width = `${size}px`;
    this.canvas.style.height = `${size}px`;

    this.ctx.scale(dpr, dpr);
    this.displaySize = size;
    this.center = size / 2;
    this.radius = (size / 2) - Math.max(18, size * 0.045);

    // Rebuild colorMap in case palette changed
    this.colorMap = this.buildColorMap(this.items.length, this.palette);

    this.draw();
  }

  draw() {
    const { ctx, center, radius, displaySize, items, currentAngle, palette } = this;
    if (!items.length) {
      this.drawEmptyState();
      return;
    }

    ctx.clearRect(0, 0, displaySize, displaySize);

    // 1. Sleek Outer Rim
    ctx.save();
    ctx.beginPath();
    ctx.arc(center, center, radius + 10, 0, Math.PI * 2);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    
    ctx.lineWidth = Math.max(4, displaySize * 0.012);
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    ctx.restore();

    const sliceAngle = (Math.PI * 2) / items.length;

    // 2. Pure Solid Clean Color Slices
    ctx.save();
    ctx.translate(center, center);
    ctx.rotate(currentAngle);

    items.forEach((item, index) => {
      const startAngle = index * sliceAngle;
      const endAngle = startAngle + sliceAngle;
      // Use colorMap for no-repeat guarantee; fall back to modulo if not ready
      const colorIdx = (this.colorMap && this.colorMap.length === items.length)
        ? this.colorMap[index]
        : index % palette.length;
      const colorObj = palette[colorIdx];

      // Draw Sector Arc
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, radius, startAngle, endAngle);
      ctx.closePath();

      ctx.fillStyle = colorObj.bg;
      ctx.fill();
      
      // Clean White Sector Separator
      ctx.lineWidth = Math.max(1.8, displaySize * 0.0045);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.stroke();

      // Rim Bulb Pin
      const dotX = Math.cos(startAngle) * (radius - 7);
      const dotY = Math.sin(startAngle) * (radius - 7);
      ctx.beginPath();
      ctx.arc(dotX, dotY, Math.max(3, displaySize * 0.007), 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();

      // 3. Proportional Harmonious Typography
      ctx.save();
      const sliceMidAngle = startAngle + sliceAngle / 2;
      ctx.rotate(sliceMidAngle);

      const isMobile = displaySize < 420;
      const maxFont = isMobile ? 15 : 18;
      const minFont = isMobile ? 10 : 12;

      const fontScaleFactor = Math.PI / Math.max(items.length, 4);
      const calculatedFont = Math.floor(radius * fontScaleFactor * 0.52);
      const fontSize = Math.max(minFont, Math.min(maxFont, calculatedFont));

      ctx.font = `800 ${fontSize}px "Tajawal", "Readex Pro", sans-serif`;

      const maxTextWidth = radius - (displaySize * 0.14);
      let text = item;
      if (ctx.measureText(text).width > maxTextWidth) {
        while (text.length > 2 && ctx.measureText(text + '...').width > maxTextWidth) {
          text = text.slice(0, -1);
        }
        text += '...';
      }

      ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
      ctx.shadowBlur = 4;
      ctx.shadowOffsetX = 1;
      ctx.shadowOffsetY = 1;

      ctx.fillStyle = colorObj.text;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';

      const textPadding = Math.max(20, displaySize * 0.07);
      ctx.fillText(text, radius - textPadding, 0);

      ctx.restore();
    });

    ctx.restore();

    // 4. Center Hub Button Ring (Pure White Ring)
    ctx.save();
    ctx.beginPath();
    const hubRadius = Math.max(28, displaySize * 0.075);
    ctx.arc(center, center, hubRadius, 0, Math.PI * 2);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.lineWidth = Math.max(3.5, displaySize * 0.01);
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    ctx.restore();

    // 5. High-Visibility Downward Arrow Pointer
    this.drawPointer();
  }

  drawPointer() {
    const { ctx, center, displaySize } = this;
    const pointerTopY = Math.max(4, displaySize * 0.015);
    const pointerHeight = Math.max(36, displaySize * 0.095);
    const pointerWidth = Math.max(26, displaySize * 0.065);

    ctx.save();
    ctx.translate(center, pointerTopY);
    ctx.rotate(this.pointerDeflection);

    ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;

    // Bold Crimson Arrow Body
    ctx.beginPath();
    ctx.moveTo(0, pointerHeight);
    ctx.lineTo(-pointerWidth / 2, 0);
    ctx.lineTo(pointerWidth / 2, 0);
    ctx.closePath();

    ctx.fillStyle = '#EF4444';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();

    // Inner White Accent Triangle
    ctx.beginPath();
    ctx.moveTo(0, pointerHeight - 8);
    ctx.lineTo(-pointerWidth / 4, 4);
    ctx.lineTo(pointerWidth / 4, 4);
    ctx.closePath();
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();

    // Top Mounting Pin
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(4.5, displaySize * 0.014), 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#0F172A';
    ctx.stroke();

    ctx.restore();
  }

  drawEmptyState() {
    const { ctx, center, displaySize } = this;
    ctx.clearRect(0, 0, displaySize, displaySize);

    ctx.save();
    ctx.beginPath();
    ctx.arc(center, center, this.radius, 0, Math.PI * 2);
    ctx.fillStyle = '#1e293b';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#475569';
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    const fontSize = Math.max(14, displaySize * 0.035);
    ctx.font = `bold ${fontSize}px "Tajawal", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('أدخل الأسماء للبدء في القرعة', center, center);
    ctx.restore();
  }

  spinToWinner(targetIndex, totalRounds = 6) {
    if (this.isSpinning || !this.items.length) return;

    this.isSpinning = true;
    const sliceAngle = (Math.PI * 2) / this.items.length;

    const targetSectorCenter = targetIndex * sliceAngle + sliceAngle / 2;
    const jitter = (Math.random() - 0.5) * (sliceAngle * 0.7);
    let finalAngle = (Math.PI * 1.5) - targetSectorCenter + jitter;

    const fullRotations = Math.PI * 2 * totalRounds;
    
    const normalizedCurrent = this.currentAngle % (Math.PI * 2);
    let totalTargetAngle = this.currentAngle + fullRotations + (finalAngle - normalizedCurrent);
    if (totalTargetAngle <= this.currentAngle) {
      totalTargetAngle += Math.PI * 2;
    }

    const startTime = performance.now();
    const startAngle = this.currentAngle;
    const targetDistance = totalTargetAngle - startAngle;

    const animate = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / this.duration, 1);

      const easeOut = 1 - Math.pow(1 - progress, 5);

      this.currentAngle = startAngle + targetDistance * easeOut;

      const speedRatio = 1 - progress;

      this.checkSectorCrossing(speedRatio);
      this.updatePointerPhysics();

      this.draw();

      if (progress < 1) {
        this.animId = requestAnimationFrame(animate);
      } else {
        this.isSpinning = false;
        this.currentAngle = totalTargetAngle;
        this.draw();
        this.onWin(this.items[targetIndex], targetIndex);
      }
    };

    this.animId = requestAnimationFrame(animate);
  }

  checkSectorCrossing(speedRatio) {
    if (!this.items.length) return;
    const sliceAngle = (Math.PI * 2) / this.items.length;
    
    const pointerAngle = (Math.PI * 1.5 - this.currentAngle) % (Math.PI * 2);
    const positivePointerAngle = (pointerAngle + Math.PI * 2) % (Math.PI * 2);

    const currentSector = Math.floor(positivePointerAngle / sliceAngle);

    if (currentSector !== this.lastSectorIndex) {
      if (this.lastSectorIndex !== -1) {
        soundManager.playTick(speedRatio);
        this.pointerDeflection = 0.32 * Math.min(speedRatio + 0.2, 1);
        this.onTick();
      }
      this.lastSectorIndex = currentSector;
    }
  }

  updatePointerPhysics() {
    const force = -this.pointerElasticity * this.pointerDeflection;
    this.pointerDeflection += force;
    this.pointerDeflection *= this.pointerDamping;
  }
}
