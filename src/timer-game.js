import confetti from "canvas-confetti";
import { soundManager } from "./audio.js";

export class TimerGame {
  constructor(containerEl, options = {}) {
    this.container = containerEl;
    this.onWinCallback = options.onWin || null;

    // State settings
    this.targetSeconds = 10.000;
    this.tolerance = 0.000; // Exact match by default (diff <= tolerance)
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
      if (savedTarget) this.targetSeconds = parseFloat(savedTarget) || 10.000;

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
    this.digitsValueEl = this.container.querySelector("#timerDigitsValue");
    this.actionBtn = this.container.querySelector("#timerActionBtn");
    this.actionBtnText = this.container.querySelector("#timerActionBtnText");
    this.statusBadgeEl = this.container.querySelector("#timerStatusBadge");
    this.diffBadgeEl = this.container.querySelector("#timerDiffBadge");
    this.prizeDisplayEl = this.container.querySelector("#timerTargetPrizeDisplay");
    this.targetSecondsDisplayEl = this.container.querySelector("#timerTargetSecondsDisplay");
    this.attemptsListEl = this.container.querySelector("#timerAttemptsList");
    this.bestAttemptEl = this.container.querySelector("#timerBestAttemptDisplay");
    this.actionIconEl = this.container.querySelector("#timerActionIcon");
    this.confettiCanvas = this.container.querySelector("#timerConfettiCanvas");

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
      this.targetSecondsDisplayEl.textContent = this.targetSeconds.toFixed(3);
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
      this.actionBtn.className = "btn-cyan-timer running";
    }
    if (this.actionBtnText) {
      this.actionBtnText.textContent = "إيقاف المؤقت";
    }
    if (this.actionIconEl) {
      this.actionIconEl.textContent = "■";
    }
    if (this.statusBadgeEl) {
      this.statusBadgeEl.textContent = `⚡ ركّز جيداً... أوقف عند ${this.targetSeconds.toFixed(3)} ثوانٍ!`;
      this.statusBadgeEl.className = "clean-status-badge running";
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

    // Safety timeout: If user forgets to stop after 30 seconds, auto-stop
    if (currentSeconds >= 30) {
      this.stop();
      return;
    }

    this.animationFrameId = requestAnimationFrame(() => this.tick());
  }

  updateDigits(sec) {
    const isBlindActive = this.blindMode && this.state === "running" && sec >= 5.0 && sec < 15.0;
    const secStr = sec.toFixed(3);

    if (this.digitsValueEl) {
      this.digitsValueEl.textContent = isBlindActive ? "??.???" : secStr;
    } else if (this.timeDigitsEl) {
      this.timeDigitsEl.textContent = isBlindActive ? "??.???" : secStr;
    }
  }

  stop() {
    if (this.state !== "running") return;
    this.state = "stopped";

    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }

    const finalSeconds = (performance.now() - this.startTime) / 1000;
    this.stoppedSeconds = parseFloat(finalSeconds.toFixed(3));
    this.updateDigits(this.stoppedSeconds);

    if (this.actionBtn) {
      this.actionBtn.className = "btn-cyan-timer stopped";
    }
    if (this.actionBtnText) {
      this.actionBtnText.textContent = "محاولة جديدة";
    }
    if (this.actionIconEl) {
      this.actionIconEl.textContent = "🔄";
    }

    // Evaluate accuracy vs targetSeconds
    const diff = Math.abs(this.stoppedSeconds - this.targetSeconds);
    const signedDiff = (this.stoppedSeconds - this.targetSeconds).toFixed(3);
    const signedDiffStr = Number(signedDiff) === 0 ? "±0.000s" : signedDiff > 0 ? `+${signedDiff}s` : `${signedDiff}s`;

    const isExactWin = diff <= this.tolerance;
    const isSuperClose = diff > this.tolerance && diff <= 0.050;
    const isClose = diff > 0.050 && diff <= 0.200;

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
      this.diffBadgeEl.className = `clean-diff-badge ${isExactWin ? "win" : isSuperClose ? "near" : "miss"}`;
    }

    // Outcome handling
    if (isExactWin) {
      soundManager.playStopBuzzer(true);
      soundManager.playWinFanfare();
      this.fireConfetti();

      if (this.statusBadgeEl) {
        this.statusBadgeEl.textContent = `🏆 أسطووووري! ${this.stoppedSeconds.toFixed(3)} ثانية بالتمام والكمال! فزت بـ ${this.targetPrize}! 🎉`;
        this.statusBadgeEl.className = "clean-status-badge win";
      }
      if (this.timeDigitsEl) {
        this.timeDigitsEl.classList.add("winner-glow");
      }

      if (typeof this.onWinCallback === "function") {
        this.onWinCallback(this.stoppedSeconds, this.targetPrize);
      }
    } else if (isSuperClose) {
      soundManager.playStopBuzzer(false);
      if (this.statusBadgeEl) {
        this.statusBadgeEl.textContent = `🔥 قرييييب جداً! الفارق ${signedDiffStr} فقط! محاولة بطولية!`;
        this.statusBadgeEl.className = "clean-status-badge near";
      }
      if (this.timeDigitsEl) {
        this.timeDigitsEl.classList.add("near-glow");
      }
    } else if (isClose) {
      soundManager.playStopBuzzer(false);
      if (this.statusBadgeEl) {
        this.statusBadgeEl.textContent = `⚡ محاولة ممتازة! الفارق ${signedDiffStr}. حاول مجدداً!`;
        this.statusBadgeEl.className = "clean-status-badge close";
      }
    } else {
      soundManager.playStopBuzzer(false);
      if (this.statusBadgeEl) {
        this.statusBadgeEl.textContent = `😅 حظاً أوفر! الفارق ${signedDiffStr}. اضغط للمحاولة مرة أخرى!`;
        this.statusBadgeEl.className = "clean-status-badge miss";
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
      this.actionBtn.className = "btn-cyan-timer idle";
    }
    if (this.actionBtnText) {
      this.actionBtnText.textContent = "بدء المؤقت";
    }
    if (this.actionIconEl) {
      this.actionIconEl.textContent = "▶";
    }
    if (this.statusBadgeEl) {
      this.statusBadgeEl.textContent = "جاهز للانطلاق ⚡ اضغط الزر أو مسافة (Spacebar)";
      this.statusBadgeEl.className = "clean-status-badge idle";
    }
    if (this.diffBadgeEl) {
      this.diffBadgeEl.style.display = "none";
    }
    if (this.timeDigitsEl) {
      this.timeDigitsEl.classList.remove("winner-glow", "near-glow");
    }
  }

  renderAttempts() {
    if (this.bestAttemptEl) {
      this.bestAttemptEl.textContent = this.bestAttempt ? this.bestAttempt.signedDiffStr : "±0.000s";
    }

    if (!this.attemptsListEl) return;
    if (this.attempts.length === 0) {
      this.attemptsListEl.innerHTML = '<span class="empty-attempts">لم تتم أي محاولة بعد ⏱️</span>';
      return;
    }

    this.attemptsListEl.innerHTML = this.attempts
      .slice(0, 8)
      .map((att, idx) => {
        const badgeClass = att.isWin ? "win" : att.diff <= 0.050 ? "near" : "miss";
        const icon = att.isWin ? "🏆" : att.diff <= 0.050 ? "🔥" : "⏱️";
        return `
          <div class="attempt-pill ${badgeClass}">
            <span class="att-idx">#${this.attempts.length - idx}</span>
            <span class="att-time">${icon} ${att.seconds.toFixed(3)}s</span>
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
