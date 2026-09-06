import confetti from "canvas-confetti";
import { soundManager } from "./audio.js";
import { WheelRenderer } from "./wheel.js";
import { TimerGame } from "./timer-game.js";

// Predefined Haverkamp Presets
const PRESETS = {
  employees: [
    "أحمد علي",
    "محمد الإبراهيم",
    "عبدالله العتيبي",
    "سارة الكويتي",
    "فهد الشمري",
    "خالد المطيري",
    "فاطمة العنزي",
    "عمر الهاجري",
    "مريم الدوسري",
    "يوسف الكندري",
  ],
  numbers50: Array.from({ length: 50 }, (_, i) => `كوبون رقم ${i + 1001}`),
  prizes: [
    "عازل حراري كامل 🚗",
    "حماية نانو سيراميك 🛡️",
    "تظليل زجاج أمامي 🚘",
    "غسيل داخلي شامل 🧼",
    "غسيل وتلميع خارجي ✨",
    "عطر H1 الفاخر 🧴",
    "عطر H2 الفاخر 🧴",
    "ميدالية هافركامب 🗝️",
    "خصم 10٪ على الحماية 🏷️",
    "خصم 25٪ على العازل 🏷️",
    "حظ سعيد المرة القادمة 🎁",
  ],
};

class WinnerApp {
  constructor() {
    // Current Active View: "lobby" | "wheel" | "timer"
    this.currentView = "lobby";

    // Customer Draw State
    this.customers = [];
    this.contestTitleCustomers = "سحب عشوائي للعملاء";
    this.targetPrize = "عازل حراري كامل";

    // Instant Prize Draw State
    this.prizes = [];
    this.prizeWeights = [];
    this.contestTitlePrizes = "عجلة الجوائز الفورية";

    // Live In-Memory Session Winners (Shown ONLY under the wheel during active presentation)
    this.sessionWinners = [];

    // System Settings & Modes
    this.isPrizeMode = false;
    this.duration = 5; // seconds
    this.rotations = 8; // rotations count (speed)
    this.autoRemove = false;
    this.styleMode = "vibrant";

    // Celebration Customization Settings
    this.celebrationStyle = "fireworks";
    this.celebrationDuration = "10000";
    this.victorySound = "fanfare";

    this.lastWinner = null;
    this.lastWinnerIndex = -1;

    this.autoDismissTimer = null;
    this.animTimerId = null;
    this.celebrationInterval = null;
    this.celebrationConfetti = null;

    // BroadcastChannel for live cross-tab synchronization with admin.html
    this.channel = new BroadcastChannel("win_kw_channel");

    this.initDOM();
    this.loadState();
    this.initWheel();
    this.initTimerGame();
    this.bindEvents();
    this.updateUI();
    this.initInitialView();
    this.listenForRemoteUpdates();
  }

  get activeItems() {
    return this.isPrizeMode ? this.prizes : this.customers;
  }

  get contestTitle() {
    return this.isPrizeMode
      ? (this.contestTitlePrizes || "عجلة الجوائز الفورية")
      : (this.contestTitleCustomers || "سحب عشوائي للعملاء");
  }

  initDOM() {
    // Views Elements
    this.lobbyView = document.getElementById("lobbyView");
    this.wheelView = document.getElementById("wheelView");
    this.timerView = document.getElementById("timerView");

    // Header Game Navigation Pills
    this.navLobbyBtn = document.getElementById("navLobbyBtn");
    this.navWheelBtn = document.getElementById("navWheelBtn");
    this.navTimerBtn = document.getElementById("navTimerBtn");

    // Lobby Interactive Cards
    this.lobbyCardWheel = document.getElementById("lobbyCardWheel");
    this.lobbyCardTimer = document.getElementById("lobbyCardTimer");

    // Wheel Elements
    this.canvas = document.getElementById("wheelCanvas");
    this.spinBtn = document.getElementById("spinBtn");
    this.namesCountBadge = document.getElementById("namesCountBadge");
    this.wheelStats = document.querySelector(".wheel-stats");
    this.miniWinnersBar = document.getElementById("miniWinnersBar");
    this.miniWinnersPills = document.getElementById("miniWinnersPills");

    // Header Controls
    this.soundToggleBtn = document.getElementById("soundToggleBtn");
    this.soundIcon = document.getElementById("soundIcon");
    this.fullscreenBtn = document.getElementById("fullscreenBtn");
    this.openAdminBtn = document.getElementById("openAdminBtn");

    this.presentationModeBadge = document.getElementById("presentationModeBadge");
    this.bannerContestIcon = document.getElementById("bannerContestIcon");
    this.bannerContestLabel = document.getElementById("bannerContestLabel");
    this.activeContestName = document.getElementById("activeContestName");
    this.activePrizeName = document.getElementById("activePrizeName");
    this.activePrizeContainer = document.getElementById("activePrizeContainer");
    this.headerMainTitle = document.getElementById("headerMainTitle");
    this.headerSubTitle = document.getElementById("headerSubTitle");

    this.statsCountIcon = document.getElementById("statsCountIcon");
    this.statsCountLabel = document.getElementById("statsCountLabel");

    // Winner Modal & Canvas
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
      items: this.activeItems,
      duration: this.duration * 1000,
      styleMode: this.styleMode,
      onWin: (winner, index) => this.handleWin(winner, index),
    });
  }

  initTimerGame() {
    if (this.timerView) {
      this.timerGame = new TimerGame(this.timerView, {
        onWin: (seconds, prize) => {
          console.log(`Timer win: ${seconds}s for ${prize}`);
        },
      });
    }
  }

  initInitialView() {
    const hash = window.location.hash.replace("#", "").toLowerCase();
    if (hash === "wheel") {
      this.showView("wheel");
    } else if (hash === "timer") {
      this.showView("timer");
    } else {
      this.showView("lobby");
    }
  }

  showView(viewName) {
    this.currentView = viewName;

    // Update view panels visibility
    if (this.lobbyView) this.lobbyView.classList.toggle("active", viewName === "lobby");
    if (this.wheelView) this.wheelView.classList.toggle("active", viewName === "wheel");
    if (this.timerView) this.timerView.classList.toggle("active", viewName === "timer");

    // Update navigation pills active state
    if (this.navLobbyBtn) this.navLobbyBtn.classList.toggle("active", viewName === "lobby");
    if (this.navWheelBtn) this.navWheelBtn.classList.toggle("active", viewName === "wheel");
    if (this.navTimerBtn) this.navTimerBtn.classList.toggle("active", viewName === "timer");

    // Update dynamic header text
    if (this.headerMainTitle && this.headerSubTitle) {
      if (viewName === "lobby") {
        this.headerMainTitle.textContent = "منصة ألعاب وفعاليات هافركامب";
        this.headerSubTitle.textContent = "المسابقات التفاعلية المعتمدة لعروض وفعاليات هافركامب الكويت 🇰🇼";
      } else if (viewName === "wheel") {
        this.headerMainTitle.textContent = "عجلة الحظ وسحب الفائزين — هافركامب";
        this.headerSubTitle.textContent = "السحب العشوائي المعتمد لعروض ومسابقات هافركامب الكويت 🇰🇼";
      } else if (viewName === "timer") {
        this.headerMainTitle.textContent = "تحدي الـ 10 ثواني — هافركامب الكويت";
        this.headerSubTitle.textContent = "أوقف العداد عند 10:00 ثوانٍ بالتمام والكمال واربح الجائزة الكبرى ⏱️";
      }
    }

    // Refresh wheel if switching to wheel view
    if (viewName === "wheel" && this.wheel) {
      requestAnimationFrame(() => {
        this.wheel.resize();
        this.wheel.draw();
      });
    }

    // Update location hash without jumping
    try {
      history.replaceState(null, "", `#${viewName}`);
    } catch (e) {}
  }

  listenForRemoteUpdates() {
    this.channel.onmessage = (e) => {
      if (e.data && e.data.type === "STATE_UPDATED") {
        this.loadState();
        this.updateUI();
        if (this.timerGame) {
          this.timerGame.loadSettings();
          this.timerGame.updateTargetDisplay();
        }
      }
    };
    window.addEventListener("storage", () => {
      this.loadState();
      this.updateUI();
      if (this.timerGame) {
        this.timerGame.loadSettings();
        this.timerGame.updateTargetDisplay();
      }
    });
  }

  loadState() {
    try {
      localStorage.removeItem("draw_customer_winners");
      localStorage.removeItem("draw_prize_winners");
      localStorage.removeItem("draw_winners");

      const savedIsPrizeMode = localStorage.getItem("draw_is_prize_mode") === "true";
      this.isPrizeMode = savedIsPrizeMode;

      // 1. Customer Draw Data
      const savedCustomers = localStorage.getItem("draw_customers");
      const savedOldNames = localStorage.getItem("draw_names");
      if (savedCustomers) {
        this.customers = JSON.parse(savedCustomers);
      } else if (savedOldNames && !savedIsPrizeMode) {
        this.customers = JSON.parse(savedOldNames);
      } else {
        this.customers = [...PRESETS.employees];
      }

      const savedCustTitle = localStorage.getItem("draw_contest_title_customers");
      const savedOldTitle = localStorage.getItem("draw_contest_title");
      if (savedCustTitle) {
        this.contestTitleCustomers = savedCustTitle;
      } else if (savedOldTitle) {
        this.contestTitleCustomers = savedOldTitle;
      }

      const savedTargetPrize = localStorage.getItem("draw_target_prize");
      const savedOldSinglePrize = localStorage.getItem("draw_single_prize");
      if (savedTargetPrize) {
        this.targetPrize = savedTargetPrize;
      } else if (savedOldSinglePrize) {
        this.targetPrize = savedOldSinglePrize;
      }

      // 2. Instant Prize Draw Data
      const savedPrizes = localStorage.getItem("draw_prizes");
      const savedOldPrizes = localStorage.getItem("draw_contest_prizes");
      if (savedPrizes) {
        this.prizes = JSON.parse(savedPrizes);
      } else if (savedOldPrizes) {
        this.prizes = JSON.parse(savedOldPrizes);
      } else {
        this.prizes = [...PRESETS.prizes];
      }

      const savedPrizesTitle = localStorage.getItem("draw_contest_title_prizes");
      if (savedPrizesTitle) {
        this.contestTitlePrizes = savedPrizesTitle;
      }

      const savedWeightsRaw = localStorage.getItem("draw_prize_weights");
      if (savedWeightsRaw) {
        try {
          const parsed = JSON.parse(savedWeightsRaw);
          if (Array.isArray(parsed)) {
            this.prizeWeights = parsed
              .map((w) => {
                const n = Number(w);
                return isNaN(n) || n < 0 ? 10 : n;
              })
              .slice(0, this.prizes.length);
            while (this.prizeWeights.length < this.prizes.length) {
              this.prizeWeights.push(10);
            }
          } else {
            this.prizeWeights = this.prizes.map(() => 10);
          }
        } catch (e) {
          this.prizeWeights = this.prizes.map(() => 10);
        }
      } else {
        this.prizeWeights = this.prizes.map(() => 10);
        localStorage.setItem("draw_prize_weights", JSON.stringify(this.prizeWeights));
      }

      // 3. Settings
      const savedDuration = localStorage.getItem("draw_duration");
      if (savedDuration) this.duration = parseInt(savedDuration, 10);

      const savedRotations = localStorage.getItem("draw_rotations");
      if (savedRotations) this.rotations = parseInt(savedRotations, 10);

      const savedStyleMode = localStorage.getItem("draw_style");
      if (savedStyleMode) this.styleMode = savedStyleMode;

      const savedAutoRemove = localStorage.getItem("draw_autoremove");
      if (savedAutoRemove !== null) this.autoRemove = savedAutoRemove === "true";

      const savedCelStyle = localStorage.getItem("draw_celebration_style");
      if (savedCelStyle) this.celebrationStyle = savedCelStyle;

      const savedCelDuration = localStorage.getItem("draw_celebration_duration");
      if (savedCelDuration) this.celebrationDuration = savedCelDuration;

      const savedVictorySound = localStorage.getItem("draw_victory_sound");
      if (savedVictorySound) {
        this.victorySound = savedVictorySound;
        soundManager.setSoundStyle(savedVictorySound);
      }
    } catch (e) {
      console.warn("Failed loading localStorage state:", e);
      this.customers = [...PRESETS.employees];
      this.prizes = [...PRESETS.prizes];
    }
  }

  saveState() {
    try {
      localStorage.setItem("draw_customers", JSON.stringify(this.customers));
      localStorage.setItem("draw_contest_title_customers", this.contestTitleCustomers);
      localStorage.setItem("draw_target_prize", this.targetPrize);

      localStorage.setItem("draw_prizes", JSON.stringify(this.prizes));
      localStorage.setItem("draw_prize_weights", JSON.stringify(this.prizeWeights));
      localStorage.setItem("draw_contest_title_prizes", this.contestTitlePrizes);

      localStorage.setItem("draw_is_prize_mode", this.isPrizeMode ? "true" : "false");
      localStorage.setItem("draw_duration", this.duration);
      localStorage.setItem("draw_rotations", this.rotations || 8);
      localStorage.setItem("draw_style", this.styleMode);
      localStorage.setItem("draw_autoremove", this.autoRemove);

      localStorage.setItem("draw_celebration_style", this.celebrationStyle);
      localStorage.setItem("draw_celebration_duration", this.celebrationDuration);
      localStorage.setItem("draw_victory_sound", this.victorySound);

      // Clean up legacy winners from localStorage
      localStorage.removeItem("draw_customer_winners");
      localStorage.removeItem("draw_prize_winners");
      localStorage.removeItem("draw_winners");

      this.channel.postMessage({ type: "STATE_UPDATED" });
    } catch (e) {
      console.warn("Failed saving localStorage state:", e);
    }
  }

  bindEvents() {
    // Navigation Pills Click Handlers
    if (this.navLobbyBtn) {
      this.navLobbyBtn.addEventListener("click", () => this.showView("lobby"));
    }
    if (this.navWheelBtn) {
      this.navWheelBtn.addEventListener("click", () => this.showView("wheel"));
    }
    if (this.navTimerBtn) {
      this.navTimerBtn.addEventListener("click", () => this.showView("timer"));
    }

    // Lobby Cards Click Handlers
    if (this.lobbyCardWheel) {
      this.lobbyCardWheel.addEventListener("click", () => this.showView("wheel"));
    }
    if (this.lobbyCardTimer) {
      this.lobbyCardTimer.addEventListener("click", () => this.showView("timer"));
    }

    // Direct Return to Lobby Buttons inside Games
    const wheelBackBtn = document.getElementById("wheelBackToLobbyBtn");
    if (wheelBackBtn) {
      wheelBackBtn.addEventListener("click", () => this.showView("lobby"));
    }

    const timerBackBtn = document.getElementById("timerBackToLobbyBtn");
    if (timerBackBtn) {
      timerBackBtn.addEventListener("click", () => this.showView("lobby"));
    }

    // Hash Change Handler
    window.addEventListener("hashchange", () => {
      const hash = window.location.hash.replace("#", "").toLowerCase();
      if (hash === "wheel" || hash === "timer" || hash === "lobby") {
        if (this.currentView !== hash) {
          this.showView(hash);
        }
      }
    });

    // Mode Badge Click (quick switch on presentation screen)
    if (this.presentationModeBadge) {
      this.presentationModeBadge.addEventListener("click", () => {
        this.isPrizeMode = !this.isPrizeMode;
        this.saveState();
        this.updateUI();
      });
    }

    // Winner Card Generator Button
    if (this.downloadWinnerCardBtn) {
      this.downloadWinnerCardBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        this.generateWinnerCardImage(
          this.lastWinner,
          this.contestTitle,
          this.isPrizeMode ? this.lastWinner : this.targetPrize,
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

    // Fullscreen Toggle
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

    // Winner Modal Actions & Dismissal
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

    if (this.closeModalBtn) {
      this.closeModalBtn.addEventListener("click", () => this.closeWinnerModal());
    }
  }

  weightedRandomIndex() {
    const weights = this.prizeWeights.map((w) => Math.max(0, Number(w) || 0));
    const total = weights.reduce((s, w) => s + w, 0);
    if (total === 0) return Math.floor(Math.random() * this.prizes.length);
    let r = Math.random() * total;
    for (let i = 0; i < weights.length; i++) {
      r -= weights[i];
      if (r <= 0) return i;
    }
    return weights.length - 1;
  }

  excludeWinner() {
    if (this.isPrizeMode) return;
    if (
      this.lastWinnerIndex !== -1 &&
      this.lastWinnerIndex < this.customers.length
    ) {
      this.customers.splice(this.lastWinnerIndex, 1);
      if (this.wheel) this.wheel.setItems(this.customers);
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
    const items = this.activeItems;
    if (!items.length || (this.wheel && this.wheel.isSpinning)) return;

    soundManager.init();
    soundManager.startSpinDrumroll();

    if (this.spinBtn) this.spinBtn.disabled = true;

    const winningIndex = this.isPrizeMode
      ? this.weightedRandomIndex()
      : Math.floor(Math.random() * items.length);

    const totalRounds = this.rotations || 8;
    this.wheel.spinToWinner(winningIndex, totalRounds);
  }

  handleWin(winnerName, winnerIndex) {
    if (this.spinBtn) this.spinBtn.disabled = false;
    this.lastWinner = winnerName;
    this.lastWinnerIndex = winnerIndex;

    // In Customer Mode: Display winner ONLY below wheel in live session memory
    if (!this.isPrizeMode) {
      const winnerRecord = {
        name: winnerName,
        prize: this.targetPrize || "جائزة هافركامب",
        time: new Date().toLocaleTimeString("ar-EG", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };
      this.sessionWinners.unshift(winnerRecord);
      this.renderWinners();
    }

    this.updateBadges();

    soundManager.playWinFanfare(this.victorySound);

    if (this.winnerNameDisplay) this.winnerNameDisplay.textContent = winnerName;

    if (this.isPrizeMode) {
      if (this.winnerModalTitle)
        this.winnerModalTitle.textContent = `🎁 الجائزة المسحوبة لـ ${this.contestTitle}!`;
      if (this.winnerPrizeDisplay) this.winnerPrizeDisplay.style.display = "none";
      if (this.excludeWinnerBtn) this.excludeWinnerBtn.style.display = "none";
      if (this.keepWinnerBtn) {
        this.keepWinnerBtn.textContent = "✅ إغلاق النافذة";
        this.keepWinnerBtn.style.display = "inline-flex";
      }
    } else {
      if (this.winnerModalTitle)
        this.winnerModalTitle.textContent = `مبــــارك الفائز بـ ${this.contestTitle}! 🎉`;
      if (this.winnerPrizeDisplay) {
        if (this.targetPrize) {
          this.winnerPrizeDisplay.textContent = `🎁 الجائزة: ${this.targetPrize}`;
          this.winnerPrizeDisplay.style.display = "inline-block";
        } else {
          this.winnerPrizeDisplay.style.display = "none";
        }
      }
      if (this.excludeWinnerBtn) this.excludeWinnerBtn.style.display = "inline-flex";
      if (this.keepWinnerBtn) {
        this.keepWinnerBtn.textContent = "✅ إبقاء الفائز";
        this.keepWinnerBtn.style.display = "inline-flex";
      }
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

    // 2. Metallic Gold Border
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
    ctx.fillText(this.isPrizeMode ? "🎁" : "🏆", 540, 310);

    ctx.fillStyle = "#F8FAFC";
    ctx.font = 'bold 44px "Tajawal", sans-serif';
    ctx.fillText(
      this.isPrizeMode ? "مبــــارك! الجائزة المسحوبة بالسحب" : "مبــــارك للفائز بالسحــــب!",
      540,
      385,
    );

    // 5. Giant Gold Winner Name / Prize Card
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

    if (prizeTitle && !this.isPrizeMode) {
      ctx.fillStyle = "#FBBF24";
      ctx.font = 'bold 36px "Tajawal", sans-serif';
      ctx.fillText(`🎁 الجائزة: ${prizeTitle}`, 540, currentY);
      currentY += 80;
    }

    // 7. Date & Footer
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
    downloadLink.download = `بطاقة-سحب-هافركامب-${winnerName}.png`;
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
    if (this.isPrizeMode) {
      if (this.miniWinnersBar) this.miniWinnersBar.style.display = "none";
      return;
    }

    if (this.miniWinnersBar) this.miniWinnersBar.style.display = "flex";

    if (!this.sessionWinners.length) {
      if (this.miniWinnersPills) {
        this.miniWinnersPills.innerHTML =
          '<span class="mwb-empty">لم يتم اختيار أي فائز بعد 🎁</span>';
      }
      return;
    }

    if (this.miniWinnersPills) {
      this.miniWinnersPills.innerHTML = this.sessionWinners
        .map(
          (w, idx) => `
        <span class="mwb-pill" title="${w.prize ? "الجائزة: " + w.prize : ""}">
          🏆 #${this.sessionWinners.length - idx} ${w.name}
        </span>
      `,
        )
        .join("");
    }
  }

  updateBadges() {
    if (this.namesCountBadge) {
      this.namesCountBadge.textContent = this.activeItems.length;
    }
  }

  updateUI() {
    if (this.wheel) {
      this.wheel.setItems(this.activeItems);
      this.wheel.setStyleMode(this.styleMode);
      this.wheel.duration = this.duration * 1000;
    }

    // Presentation Mode Badge & Labels
    if (this.presentationModeBadge) {
      if (this.isPrizeMode) {
        this.presentationModeBadge.textContent = "🎁 سحب الجوائز الفورية";
        this.presentationModeBadge.className = "mode-badge badge-prizes";
      } else {
        this.presentationModeBadge.textContent = "👥 سحب العملاء";
        this.presentationModeBadge.className = "mode-badge badge-names";
      }
    }

    if (this.bannerContestIcon) {
      this.bannerContestIcon.textContent = this.isPrizeMode ? "🎁" : "📌";
    }
    if (this.bannerContestLabel) {
      this.bannerContestLabel.textContent = this.isPrizeMode ? "العجلة:" : "المسابقة:";
    }
    if (this.activeContestName) {
      this.activeContestName.textContent = this.contestTitle;
    }

    if (this.activePrizeName && this.activePrizeContainer) {
      if (this.isPrizeMode) {
        this.activePrizeContainer.style.display = "none";
      } else {
        this.activePrizeName.textContent = this.targetPrize || "عازل حراري كامل";
        this.activePrizeContainer.style.display = "flex";
      }
    }

    if (this.statsCountIcon) {
      this.statsCountIcon.textContent = this.isPrizeMode ? "🎁" : "👥";
    }
    if (this.statsCountLabel) {
      this.statsCountLabel.textContent = this.isPrizeMode ? "الجوائز:" : "المشاركون:";
    }

    this.renderWinners();
    this.updateBadges();
  }
}

// Initialize Application when DOM ready
document.addEventListener("DOMContentLoaded", () => {
  new WinnerApp();
});
