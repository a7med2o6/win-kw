import confetti from "canvas-confetti";
import { soundManager } from "./audio.js";

export class TimerGame {
  constructor(containerEl, options = {}) {
    this.container = containerEl;
    this.onWinCallback = options.onWin || null;

    // State settings
    this.targetSeconds = 10.00;
    this.tolerance = 0.00; // Exact match by default (diff <= tolerance)
    this.blindMode = false; // Optional excitement mode: hide digits after 5s
    this.targetPrize = "عازل حراري كامل 🚗";

    // Run state
    this.state = "idle"; // "idle" | "running" | "stopped"
    this.startTime = 0;
    this.elapsedMs = 0;
    this.stoppedSeconds = 0;
    this.animationFrameId = null;
    this.lastTickSecond = 0;

    // Session attempts
    this.attempts = [];
    this.bestAttempt = null;

    this.confettiCanvas = null;
    this.confettiInstance = null;

    this.initDOM();
    this.loadSettings();
    this.bindEvents();
    this.renderInitial();
  }

  loadSettings() {
    try {
      const savedTarget = localStorage.getItem("draw_timer_target");
      if (savedTarget) this.targetSeconds = parseFloat(savedTarget) || 10.00;

      const savedTolerance = localStorage.getItem("draw_timer_tolerance");
      if (savedTolerance !== null) this.tolerance = parseFloat(savedTolerance);

      const savedBlind = localStorage.getItem("draw_timer_blind_mode");
      if (savedBlind !== null) this.blindMode = savedBlind === "true";

      const savedPrize = localStorage.getItem("draw_timer_prize");
      if (savedPrize) this.targetPrize = savedPrize;
    } catch (e) {
      console.warn("Failed loading timer game settings:", e);
    }
  }

  saveSettings() {
    try {
      localStorage.setItem("draw_timer_target", this.targetSeconds.toString());
      localStorage.setItem("draw_timer_tolerance", this.tolerance.toString());
      localStorage.setItem("draw_timer_blind_mode", this.blindMode ? "true" : "false");
      localStorage.setItem("draw_timer_prize", this.targetPrize);
    } catch (e) {}
  }

  initDOM() {
    if (!this.container) return;

    this.timeDigitsEl = this.container.querySelector("#timerDigitsDisplay");
    this.actionBtn = this.container.querySelector("#timerActionBtn");
    this.actionBtnText = this.container.querySelector("#timerActionBtnText");
    this.statusBadgeEl = this.container.querySelector("#timerStatusBadge");
    this.diffBadgeEl = this.container.querySelector("#timerDiffBadge");
    this.prizeDisplayEl = this.container.querySelector("#timerTargetPrizeDisplay");
    this.targetSecondsDisplayEl = this.container.querySelector("#timerTargetSecondsDisplay");
    this.attemptsListEl = this.container.querySelector("#timerAttemptsList");
    this.bestAttemptEl = this.container.querySelector("#timerBestAttemptDisplay");
    this.progressBarEl = this.container.querySelector("#timerProgressBarFill");
    this.confettiCanvas = this.container.querySelector("#timerConfettiCanvas");

    // Arcade console elements
    this.gaugeArcEl = this.container.querySelector("#timerGaugeArc");
    this.hudSysLed = this.container.querySelector("#timerHudSysLed");
    this.hudStatusLed = this.container.querySelector("#timerHudStatusLed");
    this.hudModeText = this.container.querySelector("#timerHudModeText");
    this.meterLeftTicks = this.container.querySelectorAll("#timerMeterLeft .m-tick");
    this.meterRightTicks = this.container.querySelectorAll("#timerMeterRight .m-tick");
    this.actionIconEl = this.container.querySelector("#timerActionIcon");

    if (this.confettiCanvas) {
      this.confettiInstance = confetti.create(this.confettiCanvas, {
        resize: true,
        useWorker: true,
      });
    }
  }

  bindEvents() {
    if (this.actionBtn) {
      this.actionBtn.addEventListener("click", () => this.handleActionClick());
    }

    // Keyboard Spacebar Listener (only triggers if container is visible)
    window.addEventListener("keydown", (e) => {
      if (e.code === "Space" || e.key === " ") {
        // Only trigger if timer section is visible and not inside an input/textarea
        const isInput = ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName);
        if (isInput) return;

        if (this.container && this.container.offsetParent !== null) {
          e.preventDefault();
          this.handleActionClick();
        }
      }
    });
  }

  renderInitial() {
    this.updateTargetDisplay();
    this.reset();
  }

  updateTargetDisplay() {
    if (this.prizeDisplayEl) {
      this.prizeDisplayEl.textContent = this.targetPrize || "عازل حراري كامل 🚗";
    }
    if (this.targetSecondsDisplayEl) {
      this.targetSecondsDisplayEl.textContent = `${this.targetSeconds.toFixed(2)}s`;
    }
  }

  handleActionClick() {
    soundManager.init();

    if (this.state === "idle") {
      this.start();
    } else if (this.state === "running") {
      this.stop();
    } else if (this.state === "stopped") {
      this.reset();
    }
  }

  start() {
    this.state = "running";
    this.startTime = performance.now();
    this.elapsedMs = 0;
    this.lastTickSecond = 0;

    if (this.actionBtn) {
      this.actionBtn.className = "btn-arcade-action running";
    }
    if (this.actionBtnText) {
      this.actionBtnText.textContent = "🛑 إيقاف العداد!";
    }
    if (this.actionIconEl) {
      this.actionIconEl.textContent = "🛑";
    }
    if (this.hudStatusLed) {
      this.hudStatusLed.className = "hud-led led-cyan blinking";
    }
    if (this.hudModeText) {
      this.hudModeText.textContent = "جاري التوقيت ⚡";
    }
    if (this.statusBadgeEl) {
      this.statusBadgeEl.textContent = `⚡ ركّز جيداً... أوقف عند ${this.targetSeconds.toFixed(2)} ثوانٍ!`;
      this.statusBadgeEl.className = "timer-status-badge running";
    }
    if (this.diffBadgeEl) {
      this.diffBadgeEl.style.display = "none";
    }
    if (this.timeDigitsEl) {
      this.timeDigitsEl.classList.remove("winner-glow", "near-glow");
    }

    this.tick();
  }

  tick() {
    if (this.state !== "running") return;

    const now = performance.now();
    this.elapsedMs = now - this.startTime;
    const currentSeconds = this.elapsedMs / 1000;

    // Check second boundary for ticking sound
    const currentSecondFloor = Math.floor(currentSeconds);
    if (currentSecondFloor > this.lastTickSecond) {
      this.lastTickSecond = currentSecondFloor;
      // High pitch when approaching target (8, 9, 10)
      const isNear = Math.abs(currentSeconds - this.targetSeconds) <= 2.5;
      soundManager.playTimerTick(isNear);
    }

    // Update digits
    this.updateDigits(currentSeconds);

    // Update circular gauge and meters
    this.updateGaugeAndMeters(currentSeconds);

    // Update circular/linear progress bar
    if (this.progressBarEl) {
      const pct = Math.min(100, (currentSeconds / this.targetSeconds) * 100);
      this.progressBarEl.style.width = `${pct}%`;
    }

    // Safety timeout: If user forgets to stop after 30 seconds, auto-stop
    if (currentSeconds >= 30) {
      this.stop();
      return;
    }

    this.animationFrameId = requestAnimationFrame(() => this.tick());
  }

  updateGaugeAndMeters(sec) {
    if (this.gaugeArcEl) {
      const progressRatio = Math.min(1, sec / this.targetSeconds);
      // 942.48 is circumference of r=150 circle (2 * PI * 150)
      const offset = 942.48 * (1 - progressRatio);
      this.gaugeArcEl.style.strokeDashoffset = `${offset}`;
    }

    const activeCount = Math.min(10, Math.floor(sec));
    this.updateMeterTicks(this.meterLeftTicks, activeCount);
    this.updateMeterTicks(this.meterRightTicks, activeCount);
  }

  updateMeterTicks(ticks, activeCount) {
    if (!ticks) return;
    ticks.forEach((tick) => {
      const val = parseInt(tick.dataset.val, 10);
      if (val <= activeCount) {
        tick.classList.add("active");
        if (val >= 9) tick.classList.add("danger");
        else if (val >= 7) tick.classList.add("warning");
      } else {
        tick.classList.remove("active", "warning", "danger", "winner");
      }
    });
  }

  updateDigits(sec) {
    if (!this.timeDigitsEl) return;

    // If blind mode enabled and sec is between 5s and running, hide digits
    if (this.blindMode && this.state === "running" && sec >= 5.0 && sec < 15.0) {
      this.timeDigitsEl.textContent = "?? : ?? . ??";
      return;
    }

    const minutes = Math.floor(sec / 60);
    const seconds = Math.floor(sec % 60);
    const hundredths = Math.floor((sec % 1) * 100);

    const mmStr = String(minutes).padStart(2, "0");
    const ssStr = String(seconds).padStart(2, "0");
    const hhStr = String(hundredths).padStart(2, "0");

    this.timeDigitsEl.textContent = `${mmStr}:${ssStr}.${hhStr}`;
  }

  stop() {
    if (this.state !== "running") return;
    this.state = "stopped";

    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }

    const finalSeconds = (performance.now() - this.startTime) / 1000;
    this.stoppedSeconds = parseFloat(finalSeconds.toFixed(2));
    this.updateDigits(this.stoppedSeconds);

    if (this.actionBtn) {
      this.actionBtn.className = "btn-arcade-action stopped";
    }
    if (this.actionBtnText) {
      this.actionBtnText.textContent = "محاولة جديدة";
    }
    if (this.actionIconEl) {
      this.actionIconEl.textContent = "🔄";
    }

    // Evaluate accuracy vs targetSeconds
    const diff = Math.abs(this.stoppedSeconds - this.targetSeconds);
    const signedDiff = (this.stoppedSeconds - this.targetSeconds).toFixed(2);
    const signedDiffStr = signedDiff > 0 ? `+${signedDiff}s` : `${signedDiff}s`;

    const isExactWin = diff <= this.tolerance;
    const isSuperClose = diff > this.tolerance && diff <= 0.05;
    const isClose = diff > 0.05 && diff <= 0.20;

    // Record attempt
    const attemptRecord = {
      seconds: this.stoppedSeconds,
      diff: diff,
      signedDiffStr: signedDiffStr,
      isWin: isExactWin,
      time: new Date().toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
    };

    this.attempts.unshift(attemptRecord);
    if (!this.bestAttempt || diff < this.bestAttempt.diff) {
      this.bestAttempt = attemptRecord;
    }

    this.renderAttempts();

    // Show Diff Badge
    if (this.diffBadgeEl) {
      this.diffBadgeEl.style.display = "inline-flex";
      this.diffBadgeEl.textContent = `الفارق: ${signedDiffStr}`;
      this.diffBadgeEl.className = `timer-diff-badge ${isExactWin ? "win" : isSuperClose ? "near" : "miss"}`;
    }

    // Outcome handling
    if (isExactWin) {
      soundManager.playStopBuzzer(true);
      soundManager.playWinFanfare();
      this.fireConfetti();

      if (this.hudStatusLed) this.hudStatusLed.className = "hud-led led-gold blinking";
      if (this.hudModeText) this.hudModeText.textContent = "فوز متطابق! 🏆";
      this.meterLeftTicks?.forEach(t => t.classList.add("winner"));
      this.meterRightTicks?.forEach(t => t.classList.add("winner"));

      if (this.statusBadgeEl) {
        this.statusBadgeEl.textContent = `🏆 أسطووووري! ${this.stoppedSeconds.toFixed(2)} ثانية بالتمام والكمال! فزت بـ ${this.targetPrize}! 🎉`;
        this.statusBadgeEl.className = "timer-status-badge win";
      }
      if (this.timeDigitsEl) {
        this.timeDigitsEl.classList.add("winner-glow");
      }

      if (typeof this.onWinCallback === "function") {
        this.onWinCallback(this.stoppedSeconds, this.targetPrize);
      }
    } else if (isSuperClose) {
      soundManager.playStopBuzzer(false);
      if (this.hudStatusLed) this.hudStatusLed.className = "hud-led led-amber";
      if (this.hudModeText) this.hudModeText.textContent = "قريب جداً! 🔥";

      if (this.statusBadgeEl) {
        this.statusBadgeEl.textContent = `🔥 قرييييب جداً! الفارق ${signedDiffStr} فقط! محاولة بطولية!`;
        this.statusBadgeEl.className = "timer-status-badge near";
      }
      if (this.timeDigitsEl) {
        this.timeDigitsEl.classList.add("near-glow");
      }
    } else if (isClose) {
      soundManager.playStopBuzzer(false);
      if (this.hudStatusLed) this.hudStatusLed.className = "hud-led led-amber";
      if (this.hudModeText) this.hudModeText.textContent = "محاولة قريبة ⚡";

      if (this.statusBadgeEl) {
        this.statusBadgeEl.textContent = `⚡ محاولة جيدة جداً! الفارق ${signedDiffStr}. حاول مجدداً!`;
        this.statusBadgeEl.className = "timer-status-badge close";
      }
    } else {
      soundManager.playStopBuzzer(false);
      if (this.hudStatusLed) this.hudStatusLed.className = "hud-led led-red";
      if (this.hudModeText) this.hudModeText.textContent = "تم الإيقاف";

      if (this.statusBadgeEl) {
        this.statusBadgeEl.textContent = `😅 حظاً أوفر! الفارق ${signedDiffStr}. اضغط للمحاولة مرة أخرى!`;
        this.statusBadgeEl.className = "timer-status-badge miss";
      }
    }
  }

  reset() {
    this.state = "idle";
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }

    this.elapsedMs = 0;
    this.updateDigits(0);

    if (this.actionBtn) {
      this.actionBtn.className = "btn-arcade-action idle";
    }
    if (this.actionBtnText) {
      this.actionBtnText.textContent = "ابدأ التحدي (10 ثوانٍ)";
    }
    if (this.actionIconEl) {
      this.actionIconEl.textContent = "⚡";
    }
    if (this.hudStatusLed) {
      this.hudStatusLed.className = "hud-led led-cyan";
    }
    if (this.hudModeText) {
      this.hudModeText.textContent = "جاهز للانطلاق";
    }
    if (this.gaugeArcEl) {
      this.gaugeArcEl.style.strokeDashoffset = "942.48";
    }
    this.meterLeftTicks?.forEach((t) => t.classList.remove("active", "warning", "danger", "winner"));
    this.meterRightTicks?.forEach((t) => t.classList.remove("active", "warning", "danger", "winner"));

    if (this.statusBadgeEl) {
      this.statusBadgeEl.textContent = "جاهز للانطلاق ⚡ اضغط الزر أو مسافة (Spacebar)";
      this.statusBadgeEl.className = "timer-status-badge idle";
    }
    if (this.diffBadgeEl) {
      this.diffBadgeEl.style.display = "none";
    }
    if (this.progressBarEl) {
      this.progressBarEl.style.width = "0%";
    }
    if (this.timeDigitsEl) {
      this.timeDigitsEl.classList.remove("winner-glow", "near-glow");
    }
  }

  renderAttempts() {
    if (this.bestAttemptEl && this.bestAttempt) {
      this.bestAttemptEl.textContent = `${this.bestAttempt.seconds.toFixed(2)}s (الفارق: ${this.bestAttempt.signedDiffStr})`;
    }

    if (!this.attemptsListEl) return;
    if (this.attempts.length === 0) {
      this.attemptsListEl.innerHTML = '<span class="empty-attempts">لم تتم أي محاولة بعد ⏱️</span>';
      return;
    }

    this.attemptsListEl.innerHTML = this.attempts
      .slice(0, 8)
      .map((att, idx) => {
        const badgeClass = att.isWin ? "win" : att.diff <= 0.05 ? "near" : "miss";
        const icon = att.isWin ? "🏆" : att.diff <= 0.05 ? "🔥" : "⏱️";
        return `
          <div class="attempt-pill ${badgeClass}">
            <span class="att-idx">#${this.attempts.length - idx}</span>
            <span class="att-time">${icon} ${att.seconds.toFixed(2)}s</span>
            <span class="att-diff">(${att.signedDiffStr})</span>
          </div>
        `;
      })
      .join("");
  }

  fireConfetti() {
    if (!this.confettiInstance) {
      this.confettiInstance = confetti;
    }

    this.confettiInstance({
      particleCount: 160,
      spread: 120,
      origin: { y: 0.6 },
      colors: ["#FBBF24", "#38BDF8", "#10B981", "#EC4899", "#FFFFFF"],
    });

    setTimeout(() => {
      this.confettiInstance({
        particleCount: 90,
        angle: 60,
        spread: 70,
        origin: { x: 0, y: 0.7 },
        colors: ["#FBBF24", "#38BDF8", "#FFFFFF"],
      });
      this.confettiInstance({
        particleCount: 90,
        angle: 120,
        spread: 70,
        origin: { x: 1, y: 0.7 },
        colors: ["#FBBF24", "#EC4899", "#FFFFFF"],
      });
    }, 250);
  }
}
