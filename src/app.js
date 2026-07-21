import confetti from "canvas-confetti";
import { soundManager } from "./audio.js";
import { WheelRenderer } from "./wheel.js";

// Predefined Haverkamp Presets
const PRESETS = {
  employees: [
    "اسم 1 ",
    "اسم 2 ",
    " اسم 3 ",
    " اسم 4 ",
    "اسم 5 ",
    "اسم 6 ",
    "اسم 7 ",
    " اسم 8 ",
    " اسم 9 ",
    " اسم 10 ",
  ],
  numbers50: Array.from({ length: 50 }, (_, i) => `كوبون رقم ${i + 1001}`),
  prizes: [
    "عازل حراري",
    "حماية جام",
    "غسيل داخلي",
    "غسيل خارجي",
    "حظ سعيد",
    "عطر H1",
    "عطر H2",
    "عطر H3",
    "عطر H4",
    "عطر H5",
    "عطر يونيك",
    "ميدالية",
    "خصم 10٪",
    "خصم 25٪",
    "جرب مرة اخري",
  ],
};

class WinnerApp {
  constructor() {
    this.names = [];
    this.winners = [];
    this.duration = 5; // seconds
    this.autoRemove = false;
    this.isPrizeMode = false;
    this.prizeWeights = [];
    this.styleMode = "vibrant";
    this.contestTitleNames = "سحب عشوائي للعملاء";
    this.contestTitlePrizes = "عجلة الجوائز الفورية";
    this.prizeTitle = "عازل حراري";
    this.prizesList = [...PRESETS.prizes];
    this.lastWinner = null;
    this.lastWinnerIndex = -1;

    // Celebration Customization Settings
    this.celebrationStyle = "fireworks";
    this.celebrationDuration = "10000";
    this.victorySound = "fanfare";

    this.autoDismissTimer = null;
    this.animTimerId = null;
    this.celebrationInterval = null;
    this.celebrationConfetti = null;

    // BroadcastChannel for live cross-tab synchronization with admin.html
    this.channel = new BroadcastChannel("win_kw_channel");

    this.initDOM();
    this.loadState();
    this.initWheel();
    this.bindEvents();
    this.updateUI();
    this.listenForRemoteUpdates();
  }

  get contestTitle() {
    return this.isPrizeMode
      ? (this.contestTitlePrizes || "عجلة الجوائز الفورية")
      : (this.contestTitleNames || "سحب عشوائي للعملاء");
  }

  initDOM() {
    this.canvas = document.getElementById("wheelCanvas");
    this.spinBtn = document.getElementById("spinBtn");
    this.namesCountBadge = document.getElementById("namesCountBadge");
    this.winnersCountBadge = document.getElementById("winnersCountBadge");
    this.wheelStats = document.querySelector(".wheel-stats");
    this.miniWinnersBar = document.getElementById("miniWinnersBar");
    this.miniWinnersPills = document.getElementById("miniWinnersPills");

    this.soundToggleBtn = document.getElementById("soundToggleBtn");
    this.soundIcon = document.getElementById("soundIcon");
    this.fullscreenBtn = document.getElementById("fullscreenBtn");
    this.openAdminBtn = document.getElementById("openAdminBtn");

    this.activeContestName = document.getElementById("activeContestName");
    this.activePrizeName = document.getElementById("activePrizeName");
    this.activePrizeContainer = document.getElementById("activePrizeContainer");
    this.headerMainTitle = document.getElementById("headerMainTitle");

    // Winner Modal & Top Layer Canvas
    this.winnerModal = document.getElementById("winnerModal");
    this.modalConfettiCanvas = document.getElementById("modalConfettiCanvas");
    this.closeModalBtn = document.getElementById("closeModalBtn");
    this.winnerModalTitle = document.getElementById("winnerModalTitle");
    this.winnerNameDisplay = document.getElementById("winnerNameDisplay");
    this.winnerPrizeDisplay = document.getElementById("winnerPrizeDisplay");
    this.excludeWinnerBtn = document.getElementById("excludeWinnerBtn");
    this.keepWinnerBtn = document.getElementById("keepWinnerBtn");
    this.downloadWinnerCardBtn = document.getElementById("downloadWinnerCardBtn");
    this.timerProgressWrapper = document.getElementById("timerProgressWrapper");
    this.timerProgressBar = document.getElementById("timerProgressBar");
  }

  initWheel() {
    this.wheel = new WheelRenderer(this.canvas, {
      items: this.names,
      duration: this.duration * 1000,
      styleMode: this.styleMode,
      onWin: (winner, index) => this.handleWin(winner, index),
    });
  }

  listenForRemoteUpdates() {
    this.channel.onmessage = (e) => {
      if (e.data && e.data.type === "STATE_UPDATED") {
        this.loadState();
        this.updateUI();
      }
    };
    window.addEventListener("storage", () => {
      this.loadState();
      this.updateUI();
    });
  }

  loadState() {
    try {
      const savedNames = localStorage.getItem("draw_names");
      if (savedNames) {
        this.names = JSON.parse(savedNames);
      } else {
        this.names = [...PRESETS.employees];
      }

      const savedWinners = localStorage.getItem("draw_winners");
      if (savedWinners) {
        this.winners = JSON.parse(savedWinners);
      }

      const savedDuration = localStorage.getItem("draw_duration");
      if (savedDuration) {
        this.duration = parseInt(savedDuration, 10);
      }

      const savedStyleMode = localStorage.getItem("draw_style");
      if (savedStyleMode) {
        this.styleMode = savedStyleMode;
      }

      const savedAutoRemove = localStorage.getItem("draw_autoremove");
      if (savedAutoRemove !== null) {
        this.autoRemove = savedAutoRemove === "true";
      }

      const savedNamesTitle = localStorage.getItem("draw_contest_title_names");
      const savedOldTitle = localStorage.getItem("draw_contest_title");
      if (savedNamesTitle) {
        this.contestTitleNames = savedNamesTitle;
      } else if (savedOldTitle) {
        this.contestTitleNames = savedOldTitle;
      }

      const savedPrizesTitle = localStorage.getItem("draw_contest_title_prizes");
      if (savedPrizesTitle) {
        this.contestTitlePrizes = savedPrizesTitle;
      }

      const savedPrizeTitle = localStorage.getItem("draw_single_prize");
      if (savedPrizeTitle !== null) {
        this.prizeTitle = savedPrizeTitle;
      }

      const savedIsPrizeMode = localStorage.getItem("draw_is_prize_mode");
      if (savedIsPrizeMode !== null) {
        this.isPrizeMode = savedIsPrizeMode === "true";
      }

      const savedPrizes = localStorage.getItem("draw_contest_prizes");
      if (savedPrizes) {
        this.prizesList = JSON.parse(savedPrizes);
        if (this.isPrizeMode && Array.isArray(this.prizesList) && this.prizesList.length > 0) {
          this.names = [...this.prizesList];
          try {
            const savedWeightsRaw = localStorage.getItem("draw_prize_weights");
            if (savedWeightsRaw) {
              const parsed = JSON.parse(savedWeightsRaw);
              if (Array.isArray(parsed)) {
                this.prizeWeights = parsed.slice(0, this.prizesList.length);
                while (this.prizeWeights.length < this.prizesList.length) {
                  this.prizeWeights.push(10);
                }
              } else {
                this.prizeWeights = this.prizesList.map(() => 10);
              }
            } else {
              this.prizeWeights = this.prizesList.map(() => 10);
            }
          } catch (e) {
            this.prizeWeights = this.prizesList.map(() => 10);
          }
        }
      }

      // Celebration Settings
      const savedCelStyle = localStorage.getItem("draw_celebration_style");
      if (savedCelStyle) {
        this.celebrationStyle = savedCelStyle;
      }

      const savedCelDuration = localStorage.getItem("draw_celebration_duration");
      if (savedCelDuration) {
        this.celebrationDuration = savedCelDuration;
      }

      const savedVictorySound = localStorage.getItem("draw_victory_sound");
      if (savedVictorySound) {
        this.victorySound = savedVictorySound;
        soundManager.setSoundStyle(savedVictorySound);
      }
    } catch (e) {
      console.warn("Failed loading localStorage:", e);
      this.names = [...PRESETS.employees];
    }
  }

  saveState() {
    try {
      localStorage.setItem("draw_names", JSON.stringify(this.names));
      localStorage.setItem("draw_winners", JSON.stringify(this.winners));
      localStorage.setItem("draw_duration", this.duration);
      localStorage.setItem("draw_style", this.styleMode);
      localStorage.setItem("draw_autoremove", this.autoRemove);
      localStorage.setItem("draw_contest_title_names", this.contestTitleNames);
      localStorage.setItem("draw_contest_title_prizes", this.contestTitlePrizes);
      localStorage.setItem("draw_contest_title", this.contestTitle);
      localStorage.setItem("draw_single_prize", this.prizeTitle);
      localStorage.setItem("draw_contest_prizes", JSON.stringify(this.prizesList));
      localStorage.setItem("draw_prize_weights", JSON.stringify(this.prizeWeights || []));
      localStorage.setItem("draw_is_prize_mode", this.isPrizeMode ? "true" : "false");

      localStorage.setItem("draw_celebration_style", this.celebrationStyle);
      localStorage.setItem("draw_celebration_duration", this.celebrationDuration);
      localStorage.setItem("draw_victory_sound", this.victorySound);

      // Broadcast changes to admin tab
      this.channel.postMessage({ type: "STATE_UPDATED" });
    } catch (e) {
      console.warn("Failed saving localStorage:", e);
    }
  }

  bindEvents() {
    // Winner Card Generator Button
    if (this.downloadWinnerCardBtn) {
      this.downloadWinnerCardBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        this.generateWinnerCardImage(
          this.lastWinner,
          this.contestTitle,
          this.prizeTitle,
        );
      });
    }

    // Spin Button
    if (this.spinBtn) {
      this.spinBtn.addEventListener("click", () => this.spin());
    }

    // Sound Toggle
    if (this.soundToggleBtn) {
      this.soundToggleBtn.addEventListener("click", () => {
        const isMuted = soundManager.toggleMute();
        if (this.soundIcon) this.soundIcon.textContent = isMuted ? "🔇" : "🔊";
      });
    }

    // Fullscreen Toggle & Hide Admin / Sound buttons during fullscreen
    if (this.fullscreenBtn) {
      this.fullscreenBtn.addEventListener("click", () => {
        if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen().catch(() => {});
        } else {
          document.exitFullscreen().catch(() => {});
        }
      });
    }

    document.addEventListener("fullscreenchange", () => {
      const isFullscreen = !!document.fullscreenElement;
      if (this.openAdminBtn) {
        this.openAdminBtn.style.display = isFullscreen ? "none" : "";
      }
      if (this.soundToggleBtn) {
        this.soundToggleBtn.style.display = isFullscreen ? "none" : "";
      }
    });

    // Winner Modal Dismiss (Click anywhere to close)
    if (this.winnerModal) {
      this.winnerModal.addEventListener("click", (e) => {
        if (e.target.id === "downloadWinnerCardBtn") return;
        if (e.target.id === "excludeWinnerBtn") {
          this.excludeWinner();
          this.closeWinnerModal();
        } else if (e.target.id === "keepWinnerBtn") {
          this.closeWinnerModal();
        } else {
          this.closeWinnerModal();
        }
      });
    }
  }

  // Weighted random index selection
  weightedRandomIndex() {
    const weights = this.prizeWeights.map((w) => Math.max(0, Number(w) || 0));
    const total = weights.reduce((s, w) => s + w, 0);
    if (total === 0) return Math.floor(Math.random() * this.names.length);
    let r = Math.random() * total;
    for (let i = 0; i < weights.length; i++) {
      r -= weights[i];
      if (r <= 0) return i;
    }
    return weights.length - 1;
  }

  excludeWinner() {
    if (
      this.lastWinnerIndex !== -1 &&
      this.lastWinnerIndex < this.names.length
    ) {
      this.names.splice(this.lastWinnerIndex, 1);
      if (this.wheel) this.wheel.setItems(this.names);
      this.updateBadges();
      this.saveState();
    }
  }

  closeWinnerModal() {
    soundManager.stopSpinDrumroll();
    if (this.autoDismissTimer) clearTimeout(this.autoDismissTimer);
    if (this.animTimerId) clearInterval(this.animTimerId);
    if (this.celebrationInterval) {
      clearInterval(this.celebrationInterval);
      this.celebrationInterval = null;
    }
    if (this.celebrationConfetti) {
      try {
        this.celebrationConfetti.reset();
      } catch (e) {}
    }

    if (this.winnerModal && this.winnerModal.open) {
      this.winnerModal.close();
    }
  }

  spin() {
    if (!this.names.length || (this.wheel && this.wheel.isSpinning)) return;

    soundManager.init();
    soundManager.startSpinDrumroll();

    if (this.spinBtn) this.spinBtn.disabled = true;

    const winningIndex = this.isPrizeMode
      ? this.weightedRandomIndex()
      : Math.floor(Math.random() * this.names.length);

    const totalRounds = Math.max(3, Math.floor(this.duration * 1.3));
    this.wheel.spinToWinner(winningIndex, totalRounds);
  }

  handleWin(winnerName, winnerIndex) {
    if (this.spinBtn) this.spinBtn.disabled = false;
    this.lastWinner = winnerName;
    this.lastWinnerIndex = winnerIndex;

    const winnerRecord = {
      name: winnerName,
      prize: this.isPrizeMode
        ? winnerName
        : this.prizeTitle || "جائزة مسابقة هافركامب",
      time: new Date().toLocaleTimeString("ar-EG", {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };
    this.winners.unshift(winnerRecord);
    this.renderWinners();
    this.updateBadges();
    this.saveState();

    soundManager.playWinFanfare(this.victorySound);

    if (this.winnerNameDisplay) this.winnerNameDisplay.textContent = winnerName;

    if (this.isPrizeMode) {
      if (this.winnerModalTitle)
        this.winnerModalTitle.textContent = `🎁 الجائزة المسحوبة لـ ${this.contestTitle}!`;
      if (this.winnerPrizeDisplay)
        this.winnerPrizeDisplay.style.display = "none";
    } else {
      if (this.winnerModalTitle)
        this.winnerModalTitle.textContent = `مبــــارك الفائز بـ ${this.contestTitle}! 🎉`;
      if (this.winnerPrizeDisplay) {
        if (this.prizeTitle) {
          this.winnerPrizeDisplay.textContent = `🎁 الجائزة: ${this.prizeTitle}`;
          this.winnerPrizeDisplay.style.display = "inline-block";
        } else {
          this.winnerPrizeDisplay.style.display = "none";
        }
      }
    }

    if (this.excludeWinnerBtn) {
      this.excludeWinnerBtn.style.display = this.isPrizeMode ? "none" : "";
    }
    if (this.keepWinnerBtn) {
      this.keepWinnerBtn.style.display = this.isPrizeMode ? "none" : "";
    }

    if (this.winnerModal) this.winnerModal.showModal();

    this.fireGrandCelebration();

    if (this.celebrationDuration === "until_closed") {
      if (this.timerProgressWrapper)
        this.timerProgressWrapper.style.display = "none";
    } else {
      const displayDurationMs = parseInt(this.celebrationDuration, 10) || 10000;

      if (this.timerProgressWrapper)
        this.timerProgressWrapper.style.display = "block";
      if (this.timerProgressBar) this.timerProgressBar.style.width = "100%";

      const startTime = Date.now();

      if (this.animTimerId) clearInterval(this.animTimerId);
      this.animTimerId = setInterval(() => {
        const elapsed = Date.now() - startTime;
        const remainingRatio = Math.max(0, 1 - elapsed / displayDurationMs);
        if (this.timerProgressBar) {
          this.timerProgressBar.style.width = `${remainingRatio * 100}%`;
        }
      }, 50);

      if (this.autoDismissTimer) clearTimeout(this.autoDismissTimer);
      this.autoDismissTimer = setTimeout(() => {
        if (this.autoRemove && !this.isPrizeMode) {
          this.excludeWinner();
        }
        this.closeWinnerModal();
      }, displayDurationMs);
    }
  }

  generateWinnerCardImage(winnerName, contestTitle, prizeTitle) {
    if (!winnerName) return;

    const cardCanvas = document.createElement("canvas");
    cardCanvas.width = 1080;
    cardCanvas.height = 1080;
    const ctx = cardCanvas.getContext("2d");

    // 1. High Resolution Dark Luxury Background
    const bgGradient = ctx.createLinearGradient(0, 0, 1080, 1080);
    bgGradient.addColorStop(0, "#0b0f19");
    bgGradient.addColorStop(0.5, "#1e293b");
    bgGradient.addColorStop(1, "#090d16");
    ctx.fillStyle = bgGradient;
    ctx.fillRect(0, 0, 1080, 1080);

    // 2. Decorative Metallic Gold Border
    ctx.lineWidth = 14;
    ctx.strokeStyle = "#FBBF24";
    ctx.strokeRect(30, 30, 1020, 1020);

    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.4)";
    ctx.strokeRect(48, 48, 984, 984);

    // 3. Header Haverkamp Logo & Brand Text
    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "center";
    ctx.font = 'bold 36px "Readex Pro", "Tajawal", sans-serif';
    ctx.fillText("هافركامب الكويت — Haverkamp Kuwait 🇰🇼", 540, 130);

    ctx.fillStyle = "#94A3B8";
    ctx.font = '500 24px "Tajawal", sans-serif';
    ctx.fillText(
      "الوكيل الحصري لحماية هافركامب الألمانية وكلايف ديزاين الكورية",
      540,
      175,
    );

    // Separator Line
    ctx.beginPath();
    ctx.moveTo(180, 210);
    ctx.lineTo(900, 210);
    ctx.strokeStyle = "rgba(251, 191, 36, 0.4)";
    ctx.lineWidth = 2;
    ctx.stroke();

    // 4. Winner Trophy Badge & Title
    ctx.font = '80px "Tajawal", sans-serif';
    ctx.fillText("🏆", 540, 310);

    ctx.fillStyle = "#F8FAFC";
    ctx.font = 'bold 44px "Tajawal", sans-serif';
    ctx.fillText("مبــــارك للفائز بالسحــــب!", 540, 385);

    // 5. Giant Gold Winner Name Card
    const nameCardBoxY = 430;
    const nameCardBoxHeight = 180;
    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    ctx.beginPath();
    ctx.roundRect(120, nameCardBoxY, 840, nameCardBoxHeight, 24);
    ctx.fill();
    ctx.strokeStyle = "#FBBF24";
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.shadowColor = "rgba(251, 191, 36, 0.6)";
    ctx.shadowBlur = 25;
    ctx.fillStyle = "#FBBF24";
    ctx.font = 'bold 64px "Tajawal", "Readex Pro", sans-serif';
    ctx.fillText(winnerName, 540, nameCardBoxY + 110);
    ctx.shadowBlur = 0;

    // 6. Contest & Prize Badges
    let currentY = 670;

    if (contestTitle) {
      ctx.fillStyle = "#E2E8F0";
      ctx.font = '600 32px "Tajawal", sans-serif';
      ctx.fillText(`📌 المسابقة: ${contestTitle}`, 540, currentY);
      currentY += 60;
    }

    if (prizeTitle) {
      ctx.fillStyle = "#FBBF24";
      ctx.font = 'bold 36px "Tajawal", sans-serif';
      ctx.fillText(`🎁 الجائزة: ${prizeTitle}`, 540, currentY);
      currentY += 80;
    }

    // 7. Verification Date & Official Footer Links
    ctx.beginPath();
    ctx.moveTo(180, 930);
    ctx.lineTo(900, 930);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.2)";
    ctx.lineWidth = 2;
    ctx.stroke();

    const dateStr = new Date().toLocaleDateString("ar-KW", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
    ctx.fillStyle = "#94A3B8";
    ctx.font = '500 24px "Tajawal", sans-serif';
    ctx.fillText(`تاريخ السحب: ${dateStr}`, 540, 975);

    ctx.fillStyle = "#38BDF8";
    ctx.font = '600 24px "Readex Pro", "Tajawal", sans-serif';
    ctx.fillText(
      "📸 instagram.com/haverkampkw  |  🌐 haverkampkw.com  |  📞 +965 51111154",
      540,
      1020,
    );

    const imgData = cardCanvas.toDataURL("image/png");
    const downloadLink = document.createElement("a");
    downloadLink.href = imgData;
    downloadLink.download = `بطاقة-فائز-هافركامب-${winnerName}.png`;
    downloadLink.click();
  }

  fireGrandCelebration(customDuration = null) {
    if (this.celebrationStyle === "none") return;

    const modalCanvas = document.getElementById("modalConfettiCanvas");
    if (!modalCanvas) return;

    if (this.celebrationInterval) {
      clearInterval(this.celebrationInterval);
      this.celebrationInterval = null;
    }

    if (this.celebrationConfetti) {
      try {
        this.celebrationConfetti.reset();
      } catch (e) {}
    }

    this.celebrationConfetti = confetti.create(modalCanvas, {
      resize: true,
      useWorker: true,
    });

    const myConfetti = this.celebrationConfetti;
    const durationMs =
      customDuration ||
      (this.celebrationDuration === "until_closed"
        ? 8000
        : Math.min(parseInt(this.celebrationDuration, 10), 8000));
    const animationEnd = Date.now() + durationMs;

    if (this.celebrationStyle === "fireworks") {
      myConfetti({
        particleCount: 150,
        spread: 360,
        startVelocity: 55,
        origin: { x: 0.5, y: 0.4 },
        shapes: ["star", "circle"],
        colors: ["#FBBF24", "#38BDF8", "#EC4899", "#10B981", "#F43F5E", "#FFFFFF"],
      });

      this.celebrationInterval = setInterval(() => {
        const timeLeft = animationEnd - Date.now();
        if (timeLeft <= 0) {
          if (this.celebrationInterval) {
            clearInterval(this.celebrationInterval);
            this.celebrationInterval = null;
          }
          return;
        }

        myConfetti({
          particleCount: 16,
          angle: 60,
          spread: 80,
          origin: { x: 0, y: 0.75 },
          colors: ["#FBBF24", "#38BDF8", "#EC4899", "#10B981", "#FFFFFF"],
        });

        myConfetti({
          particleCount: 16,
          angle: 120,
          spread: 80,
          origin: { x: 1, y: 0.75 },
          colors: ["#FBBF24", "#38BDF8", "#EC4899", "#10B981", "#FFFFFF"],
        });
      }, 220);
    } else if (this.celebrationStyle === "golden_stars") {
      myConfetti({
        particleCount: 130,
        spread: 360,
        startVelocity: 45,
        origin: { x: 0.5, y: 0.35 },
        shapes: ["star"],
        colors: ["#FFE600", "#FFD700", "#FFA500", "#FBBF24", "#FFFFFF"],
      });
    } else if (this.celebrationStyle === "confetti") {
      myConfetti({
        particleCount: 170,
        spread: 120,
        startVelocity: 45,
        origin: { x: 0.5, y: 0.5 },
        shapes: ["circle", "square"],
        colors: ["#38BDF8", "#8B5CF6", "#EC4899", "#10B981", "#FBBF24"],
      });
    } else if (this.celebrationStyle === "emojis") {
      myConfetti({
        particleCount: 140,
        spread: 360,
        startVelocity: 45,
        origin: { x: 0.5, y: 0.4 },
        shapes: ["star", "circle"],
        colors: ["#FBBF24", "#38BDF8", "#10B981", "#EC4899", "#FFFFFF"],
      });
    }
  }

  renderWinners() {
    if (!this.winners.length) {
      if (this.miniWinnersPills) {
        this.miniWinnersPills.innerHTML =
          '<span class="mwb-empty">لم يتم اختيار أي فائز بعد 🎁</span>';
      }
      return;
    }

    if (this.miniWinnersPills) {
      this.miniWinnersPills.innerHTML = this.winners
        .map(
          (w, idx) => `
        <span class="mwb-pill" title="${w.prize ? "الجائزة: " + w.prize : ""}">
          🏆 #${this.winners.length - idx} ${w.name}
        </span>
      `,
        )
        .join("");
    }
  }

  updateBadges() {
    if (this.namesCountBadge)
      this.namesCountBadge.textContent = this.names.length;
    if (this.winnersCountBadge)
      this.winnersCountBadge.textContent = this.winners.length;
  }

  updateUI() {
    if (this.wheel) {
      this.wheel.setItems(this.names);
      this.wheel.setStyleMode(this.styleMode);
      this.wheel.duration = this.duration * 1000;
    }

    if (this.activeContestName) {
      this.activeContestName.textContent = this.contestTitle;
    }

    if (this.activePrizeName && this.activePrizeContainer) {
      if (this.prizeTitle) {
        this.activePrizeName.textContent = this.prizeTitle;
        this.activePrizeContainer.style.display = "flex";
      } else {
        this.activePrizeContainer.style.display = "none";
      }
    }

    if (this.headerMainTitle) {
      this.headerMainTitle.textContent = `برنامج سحب الفائزين لمسابقات هافركامب`;
    }

    // In Prize mode: Hide participants & winners count badges and live winners ribbon
    if (this.isPrizeMode) {
      if (this.wheelStats) this.wheelStats.style.display = "none";
      if (this.miniWinnersBar) this.miniWinnersBar.style.display = "none";
    } else {
      if (this.wheelStats) this.wheelStats.style.display = "flex";
      if (this.miniWinnersBar) this.miniWinnersBar.style.display = "flex";
    }

    this.renderWinners();
    this.updateBadges();
  }
}

// Initialize Application when DOM ready
document.addEventListener("DOMContentLoaded", () => {
  new WinnerApp();
});
