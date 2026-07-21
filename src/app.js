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
    this.isPrizeMode = false; // true when wheel slices are prizes (not participant names)
    this.prizeWeights = []; // weight per prize slot (higher = more likely)
    this.styleMode = "vibrant";
    this.contestTitle = "توقع نتيجة مباراة إسبانيا والأرجنتين";
    this.prizeTitle = "عازل حراري";
    this.prizesList = [...PRESETS.prizes];
    this.lastWinner = null;
    this.lastWinnerIndex = -1;

    // Celebration Customization Settings
    this.celebrationStyle = "fireworks"; // fireworks, golden_stars, confetti, emojis, none
    this.celebrationDuration = "10000"; // 3000, 5000, 8000, 10000, until_closed
    this.victorySound = "fanfare"; // fanfare, applause, chimes

    this.isPanelCollapsed = false;
    this.autoDismissTimer = null;
    this.animTimerId = null;
    this.celebrationInterval = null;
    this.celebrationConfetti = null;

    this.initDOM();
    this.loadState();
    this.initWheel();
    this.bindEvents();
    this.updateUI();
    // Render weights editor on startup to reflect restored prize weights
    this.renderWeightsEditor();
    // Update password status display after loading saved password
    this.updatePasswordStatus();
  }

  initDOM() {
    this.canvas = document.getElementById("wheelCanvas");
    this.spinBtn = document.getElementById("spinBtn");
    this.namesTextarea = document.getElementById("namesTextarea");
    this.presetSelect = document.getElementById("presetSelect");
    this.namesCountBadge = document.getElementById("namesCountBadge");
    this.winnersCountBadge = document.getElementById("winnersCountBadge");
    this.winnersList = document.getElementById("winnersList");
    this.miniWinnersPills = document.getElementById("miniWinnersPills");

    this.mainContent = document.getElementById("mainContent");
    this.panelSection = document.getElementById("panelSection");
    this.togglePanelBtn = document.getElementById("togglePanelBtn");
    this.panelToggleIcon = document.getElementById("panelToggleIcon");
    this.panelToggleText = document.getElementById("panelToggleText");

    this.soundToggleBtn = document.getElementById("soundToggleBtn");
    this.soundIcon = document.getElementById("soundIcon");
    this.fullscreenBtn = document.getElementById("fullscreenBtn");

    this.shuffleBtn = document.getElementById("shuffleBtn");
    this.clearNamesBtn = document.getElementById("clearNamesBtn");
    this.importFile = document.getElementById("importFile");
    this.exportNamesBtn = document.getElementById("exportNamesBtn");

    this.clearWinnersBtn = document.getElementById("clearWinnersBtn");
    this.exportWinnersBtn = document.getElementById("exportWinnersBtn");

    this.prizeWeightsSection = document.getElementById("prizeWeightsSection");
    this.prizeWeightsList = document.getElementById("prizeWeightsList");
    this.prizeWeightsEmptyMsg = document.getElementById("prizeWeightsEmptyMsg");
    this.resetWeightsBtn = document.getElementById("resetWeightsBtn");

    // Password Lock Elements
    this.panelPasswordInput = document.getElementById("panelPasswordInput");
    this.savePanelPasswordBtn = document.getElementById("savePanelPasswordBtn");
    this.clearPanelPasswordBtn = document.getElementById(
      "clearPanelPasswordBtn",
    );
    this.passwordStatusMsg = document.getElementById("passwordStatusMsg");
    this.passwordModal = document.getElementById("passwordModal");
    this.passwordModalInput = document.getElementById("passwordModalInput");
    this.passwordModalSubmit = document.getElementById("passwordModalSubmit");
    this.passwordModalCancel = document.getElementById("passwordModalCancel");
    this.passwordModalError = document.getElementById("passwordModalError");

    this.spinDurationInput = document.getElementById("spinDuration");
    this.durationValue = document.getElementById("durationValue");
    this.wheelStyleSelect = document.getElementById("wheelStyleSelect");
    this.autoRemoveCheck = document.getElementById("autoRemoveCheck");

    // Celebration Control Elements
    this.celebrationStyleSelect = document.getElementById(
      "celebrationStyleSelect",
    );
    this.celebrationDurationSelect = document.getElementById(
      "celebrationDurationSelect",
    );
    this.victorySoundSelect = document.getElementById("victorySoundSelect");

    // Contest & Prizes Independent Elements
    this.contestTitleInput = document.getElementById("contestTitleInput");
    this.prizeTitleInput = document.getElementById("prizeTitleInput");
    this.updateTitleBtn = document.getElementById("updateTitleBtn");
    this.updatePrizeBtn = document.getElementById("updatePrizeBtn");
    this.prizesTextarea = document.getElementById("prizesTextarea");
    this.loadPrizesToWheelBtn = document.getElementById("loadPrizesToWheelBtn");

    this.activeContestName = document.getElementById("activeContestName");
    this.activePrizeName = document.getElementById("activePrizeName");
    this.activePrizeContainer = document.getElementById("activePrizeContainer");
    this.headerMainTitle = document.getElementById("headerMainTitle");
    this.winnerModalTitle = document.getElementById("winnerModalTitle");
    this.winnerPrizeDisplay = document.getElementById("winnerPrizeDisplay");

    // Winner Modal & Top Layer Canvas
    this.winnerModal = document.getElementById("winnerModal");
    this.modalConfettiCanvas = document.getElementById("modalConfettiCanvas");
    this.closeModalBtn = document.getElementById("closeModalBtn");
    this.winnerNameDisplay = document.getElementById("winnerNameDisplay");
    this.excludeWinnerBtn = document.getElementById("excludeWinnerBtn");
    this.keepWinnerBtn = document.getElementById("keepWinnerBtn");
    this.downloadWinnerCardBtn = document.getElementById(
      "downloadWinnerCardBtn",
    );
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
        if (this.spinDurationInput)
          this.spinDurationInput.value = this.duration;
        if (this.durationValue) this.durationValue.textContent = this.duration;
      }

      const savedStyleMode = localStorage.getItem("draw_style");
      if (savedStyleMode) {
        this.styleMode = savedStyleMode;
        if (this.wheelStyleSelect) this.wheelStyleSelect.value = savedStyleMode;
      }

      const savedAutoRemove = localStorage.getItem("draw_autoremove");
      if (savedAutoRemove !== null) {
        this.autoRemove = savedAutoRemove === "true";
        if (this.autoRemoveCheck)
          this.autoRemoveCheck.checked = this.autoRemove;
      }

      const savedContestTitle = localStorage.getItem("draw_contest_title");
      if (savedContestTitle) {
        this.contestTitle = savedContestTitle;
      }

      const savedPrizeTitle = localStorage.getItem("draw_single_prize");
      if (savedPrizeTitle !== null) {
        this.prizeTitle = savedPrizeTitle;
      }

      const savedPrizes = localStorage.getItem("draw_contest_prizes");
      if (savedPrizes) {
        this.prizesList = JSON.parse(savedPrizes);
        // If there are saved prizes, use prize mode and populate names
        if (Array.isArray(this.prizesList) && this.prizesList.length > 0) {
          this.names = [...this.prizesList];
          this.isPrizeMode = true;
          // Restore saved weights if available, otherwise initialize defaults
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

      const savedCollapsed = localStorage.getItem("draw_panel_collapsed");
      if (savedCollapsed === "true") {
        this.isPanelCollapsed = true;
      }

      // Password settings
      this.panelPassword = localStorage.getItem("draw_panel_password") || "";

      // Celebration Settings
      const savedCelStyle = localStorage.getItem("draw_celebration_style");
      if (savedCelStyle) {
        this.celebrationStyle = savedCelStyle;
        if (this.celebrationStyleSelect)
          this.celebrationStyleSelect.value = savedCelStyle;
      }

      const savedCelDuration = localStorage.getItem(
        "draw_celebration_duration",
      );
      if (savedCelDuration) {
        this.celebrationDuration = savedCelDuration;
        if (this.celebrationDurationSelect)
          this.celebrationDurationSelect.value = savedCelDuration;
      }

      const savedVictorySound = localStorage.getItem("draw_victory_sound");
      if (savedVictorySound) {
        this.victorySound = savedVictorySound;
        if (this.victorySoundSelect)
          this.victorySoundSelect.value = savedVictorySound;
        soundManager.setSoundStyle(savedVictorySound);
      }
    } catch (e) {
      console.warn("Failed loading localStorage:", e);
      this.names = [...PRESETS.employees];
    }

    if (this.namesTextarea) {
      this.namesTextarea.value = this.names.join("\n");
    }
    if (this.contestTitleInput) {
      this.contestTitleInput.value = this.contestTitle;
    }
    if (this.prizeTitleInput) {
      this.prizeTitleInput.value = this.prizeTitle;
    }
    if (this.prizesTextarea) {
      this.prizesTextarea.value = this.prizesList.join("\n");
    }
    this.updateSpeedButtons();
    this.applyPanelState();
  }

  saveState() {
    try {
      localStorage.setItem("draw_names", JSON.stringify(this.names));
      localStorage.setItem("draw_winners", JSON.stringify(this.winners));
      localStorage.setItem("draw_duration", this.duration);
      if (this.wheelStyleSelect) {
        localStorage.setItem("draw_style", this.wheelStyleSelect.value);
      }
      localStorage.setItem("draw_autoremove", this.autoRemove);
      localStorage.setItem("draw_contest_title", this.contestTitle);
      localStorage.setItem("draw_single_prize", this.prizeTitle);
      localStorage.setItem(
        "draw_contest_prizes",
        JSON.stringify(this.prizesList),
      );
      // persist prize weights and prize-mode so prizes remain loaded after reload
      try {
        localStorage.setItem(
          "draw_prize_weights",
          JSON.stringify(this.prizeWeights || []),
        );
        localStorage.setItem(
          "draw_is_prize_mode",
          this.isPrizeMode ? "true" : "false",
        );
      } catch (e) {}
      localStorage.setItem("draw_panel_collapsed", this.isPanelCollapsed);

      localStorage.setItem("draw_celebration_style", this.celebrationStyle);
      localStorage.setItem(
        "draw_celebration_duration",
        this.celebrationDuration,
      );
      localStorage.setItem("draw_victory_sound", this.victorySound);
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

    // Celebration Customization Controls & Live Preview
    if (this.celebrationStyleSelect) {
      this.celebrationStyleSelect.addEventListener("change", (e) => {
        this.celebrationStyle = e.target.value;
        this.saveState();
        this.fireGrandCelebration(2000); // 2 sec preview
      });
    }

    if (this.celebrationDurationSelect) {
      this.celebrationDurationSelect.addEventListener("change", (e) => {
        this.celebrationDuration = e.target.value;
        this.saveState();
      });
    }

    if (this.victorySoundSelect) {
      this.victorySoundSelect.addEventListener("change", (e) => {
        this.victorySound = e.target.value;
        soundManager.setSoundStyle(this.victorySound);
        soundManager.playWinFanfare(this.victorySound); // Preview sound immediately
        this.saveState();
      });
    }

    // Collapsible Panel Toggle — with Password Gate
    if (this.togglePanelBtn) {
      this.togglePanelBtn.addEventListener("click", () => {
        if (this.isPanelCollapsed && this.panelPassword) {
          // Panel is closed and password is set — show password prompt
          this.showPasswordModal();
        } else {
          this.togglePanel();
        }
      });
    }

    // Save / Clear Panel Password
    if (this.savePanelPasswordBtn) {
      this.savePanelPasswordBtn.addEventListener("click", () => {
        const v = this.panelPasswordInput
          ? this.panelPasswordInput.value.trim()
          : "";
        if (!v) {
          alert("ادخل كلمة سر صالحة لحماية اللوحة");
          return;
        }
        this.panelPassword = v;
        try {
          localStorage.setItem("draw_panel_password", v);
        } catch (e) {}
        this.updatePasswordStatus();
        alert("تم حفظ كلمة السر للوحة بنجاح 🔐");
      });
    }

    if (this.clearPanelPasswordBtn) {
      this.clearPanelPasswordBtn.addEventListener("click", () => {
        this.panelPassword = "";
        try {
          localStorage.removeItem("draw_panel_password");
        } catch (e) {}
        if (this.panelPasswordInput) this.panelPasswordInput.value = "";
        this.updatePasswordStatus();
        alert("تم مسح كلمة سر اللوحة — أصبحت مفتوحة للجميع 🔓");
      });
    }
    // Collapse the panel so the password protection takes effect immediately
    this.isPanelCollapsed = true;
    this.applyPanelState();
    this.saveState();
    this.updatePasswordStatus();
    alert("تم حفظ كلمة السر للوحة بنجاح 🔐 (اللوحة أُغلقت لتفعيل الحماية)");
    if (this.passwordModalSubmit) {
      this.passwordModalSubmit.addEventListener("click", (e) => {
        e.preventDefault();
        this.submitPasswordModal();
      });
    }
    if (this.passwordModalCancel) {
      this.passwordModalCancel.addEventListener("click", (e) => {
        e.preventDefault();
        if (this.passwordModal && this.passwordModal.open)
          this.passwordModal.close();
      });
    }
    if (this.passwordModalInput) {
      this.passwordModalInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          this.submitPasswordModal();
        }
      });
    }

    // Independent Contest Title Update
    if (this.updateTitleBtn) {
      this.updateTitleBtn.addEventListener("click", () => {
        const title = this.contestTitleInput
          ? this.contestTitleInput.value.trim()
          : "";
        if (title) {
          this.contestTitle = title;
          this.updateUI();
          this.saveState();
          alert("تم تحديث اسم المسابقة بنجاح 📌");
        }
      });
    }

    // Independent Single Prize Update
    if (this.updatePrizeBtn) {
      this.updatePrizeBtn.addEventListener("click", () => {
        const prize = this.prizeTitleInput
          ? this.prizeTitleInput.value.trim()
          : "";
        this.prizeTitle = prize;
        this.updateUI();
        this.saveState();
        alert("تم تحديث اسم الجائزة المطروحة بالسحب بنجاح 🎁");
      });
    }

    // Load Prizes as Slices to Wheel — activates Prize Mode (no exclusion on win)
    if (this.loadPrizesToWheelBtn) {
      this.loadPrizesToWheelBtn.addEventListener("click", () => {
        const prizes = this.prizesTextarea
          ? this.prizesTextarea.value
              .split("\n")
              .map((p) => p.trim())
              .filter((p) => p.length > 0)
          : [];

        if (prizes.length > 0) {
          this.prizesList = prizes;
          this.names = [...prizes];
          this.isPrizeMode = true;
          // Merge existing weights: keep previous values when possible, default 10 for new prizes
          const prev = Array.isArray(this.prizeWeights)
            ? this.prizeWeights
            : [];
          this.prizeWeights = prizes.map((p, i) => {
            const v = Number(prev[i]);
            return !isNaN(v) && v >= 0 ? v : 10;
          });
          if (this.namesTextarea)
            this.namesTextarea.value = this.names.join("\n");
          this.wheel.setItems(this.names);
          this.renderWeightsEditor();
          this.updateUI();
          this.saveState();
          alert(
            "تم شحن قائمة الجوائز كقطاعات في العجلة بنجاح 🎡\n\n(وضع الجوائز: لن يتم استبعاد الجائزة بعد السحب)",
          );
        }
      });
    }

    // Reset Weights Button
    if (this.resetWeightsBtn) {
      this.resetWeightsBtn.addEventListener("click", () => {
        this.prizeWeights = this.names.map(() => 10);
        this.renderWeightsEditor();
        this.saveState();
      });
    }

    // Spin Button
    if (this.spinBtn) {
      this.spinBtn.addEventListener("click", () => this.spin());
    }

    // Textarea Changes — switching back to names mode when user edits manually
    if (this.namesTextarea) {
      this.namesTextarea.addEventListener("input", () => {
        this.names = this.namesTextarea.value
          .split("\n")
          .map((n) => n.trim())
          .filter((n) => n.length > 0);

        this.isPrizeMode = false; // User is editing names manually — disable prize mode
        this.wheel.setItems(this.names);
        this.updateBadges();
        this.saveState();
      });
    }

    // Presets
    if (this.presetSelect) {
      this.presetSelect.addEventListener("change", (e) => {
        const presetKey = e.target.value;
        if (PRESETS[presetKey]) {
          this.names = [...PRESETS[presetKey]];
          this.namesTextarea.value = this.names.join("\n");
          this.wheel.setItems(this.names);
          this.updateBadges();
          this.saveState();
        }
        e.target.value = "";
      });
    }

    // Shuffle & Clear
    if (this.shuffleBtn) {
      this.shuffleBtn.addEventListener("click", () => {
        for (let i = this.names.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [this.names[i], this.names[j]] = [this.names[j], this.names[i]];
        }
        this.namesTextarea.value = this.names.join("\n");
        this.wheel.setItems(this.names);
        this.saveState();
      });
    }

    if (this.clearNamesBtn) {
      this.clearNamesBtn.addEventListener("click", () => {
        if (confirm("هل ترغب في مسح جميع الأسماء من القائمة؟")) {
          this.names = [];
          this.namesTextarea.value = "";
          this.wheel.setItems([]);
          this.updateBadges();
          this.saveState();
        }
      });
    }

    // Import / Export TXT
    if (this.importFile) {
      this.importFile.addEventListener("change", (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (event) => {
          const content = event.target.result;
          const imported = content
            .split(/\r?\n/)
            .map((line) => line.trim())
            .filter((line) => line.length > 0);
          if (imported.length > 0) {
            this.names = imported;
            this.namesTextarea.value = this.names.join("\n");
            this.wheel.setItems(this.names);
            this.updateBadges();
            this.saveState();
          }
        };
        reader.readAsText(file);
      });
    }

    if (this.exportNamesBtn) {
      this.exportNamesBtn.addEventListener("click", () => {
        const blob = new Blob([this.names.join("\n")], {
          type: "text/plain;charset=utf-8",
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `قائمة-المشاركين-مسابقات-هافركامب.txt`;
        a.click();
        URL.revokeObjectURL(url);
      });
    }

    // Sound Toggle
    if (this.soundToggleBtn) {
      this.soundToggleBtn.addEventListener("click", () => {
        const isMuted = soundManager.toggleMute();
        this.soundIcon.textContent = isMuted ? "🔇" : "🔊";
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

    // When entering/exiting fullscreen, hide the control panel for a cleaner view
    document.addEventListener("fullscreenchange", () => {
      try {
        if (document.fullscreenElement) {
          // store previous collapsed state to restore later
          this._prevPanelCollapsedBeforeFullscreen = this.isPanelCollapsed;
          this.isPanelCollapsed = true;
          this.applyPanelState();
          // hide control-panel toggle and sound button for a cleaner fullscreen UI
          if (this.togglePanelBtn) {
            this._prevTogglePanelBtnDisplay =
              this.togglePanelBtn.style.display || "";
            this.togglePanelBtn.style.display = "none";
          }
          if (this.soundToggleBtn) {
            this._prevSoundToggleBtnDisplay =
              this.soundToggleBtn.style.display || "";
            this.soundToggleBtn.style.display = "none";
          }
        } else {
          // restore previous state (default to open if undefined)
          if (typeof this._prevPanelCollapsedBeforeFullscreen !== "undefined") {
            this.isPanelCollapsed = this._prevPanelCollapsedBeforeFullscreen;
          } else {
            this.isPanelCollapsed = false;
          }
          this.applyPanelState();
          // restore control-panel toggle and sound button display
          if (this.togglePanelBtn) {
            try {
              this.togglePanelBtn.style.display =
                this._prevTogglePanelBtnDisplay || "";
            } catch (e) {}
          }
          if (this.soundToggleBtn) {
            try {
              this.soundToggleBtn.style.display =
                this._prevSoundToggleBtnDisplay || "";
            } catch (e) {}
          }
        }
      } catch (e) {
        // ignore
      }
    });

    // Tabs Switcher
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tabId = btn.getAttribute("data-tab");
        document
          .querySelectorAll(".tab-btn")
          .forEach((b) => b.classList.remove("active"));
        document
          .querySelectorAll(".tab-content")
          .forEach((c) => c.classList.remove("active"));

        btn.classList.add("active");
        const contentEl = document.getElementById(`tab-${tabId}`);
        if (contentEl) contentEl.classList.add("active");
      });
    });

    // Speed Presets & Duration Slider
    document.querySelectorAll(".speed-preset-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const speed = parseInt(btn.getAttribute("data-speed"), 10);
        this.setSpinDuration(speed);
      });
    });

    if (this.spinDurationInput) {
      this.spinDurationInput.addEventListener("input", (e) => {
        this.setSpinDuration(parseInt(e.target.value, 10));
      });
    }

    if (this.wheelStyleSelect) {
      this.wheelStyleSelect.addEventListener("change", (e) => {
        this.wheel.setStyleMode(e.target.value);
        this.saveState();
      });
    }

    if (this.autoRemoveCheck) {
      this.autoRemoveCheck.addEventListener("change", (e) => {
        this.autoRemove = e.target.checked;
        this.saveState();
      });
    }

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

    // Clear & Export Winners
    if (this.clearWinnersBtn) {
      this.clearWinnersBtn.addEventListener("click", () => {
        if (confirm("هل ترغب في مسح سجل الفائزين؟")) {
          this.winners = [];
          this.renderWinners();
          this.updateBadges();
          this.saveState();
        }
      });
    }

    if (this.exportWinnersBtn) {
      this.exportWinnersBtn.addEventListener("click", () => {
        const content = this.winners
          .map((w, i) => `${i + 1}. ${w.name} - (${w.time})`)
          .join("\n");
        const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `سجل-فائزي-مسابقات-هافركامب.txt`;
        a.click();
        URL.revokeObjectURL(url);
      });
    }
  }

  applyPanelState() {
    if (this.mainContent) {
      if (this.isPanelCollapsed) {
        this.mainContent.classList.add("panel-collapsed");
        if (this.panelToggleIcon) this.panelToggleIcon.textContent = "☰";
        if (this.panelToggleText)
          this.panelToggleText.textContent = "لوحة التحكم";
      } else {
        this.mainContent.classList.remove("panel-collapsed");
        if (this.panelToggleIcon) this.panelToggleIcon.textContent = "⚙️";
        if (this.panelToggleText)
          this.panelToggleText.textContent = "إغلاق اللوحة";
      }
    }
  }

  togglePanel() {
    this.isPanelCollapsed = !this.isPanelCollapsed;
    this.applyPanelState();
    this.saveState();
    setTimeout(() => this.wheel.resize(), 360);
  }

  // --- Password Gate Methods ---

  showPasswordModal() {
    if (!this.passwordModal) return;
    if (this.passwordModalInput) this.passwordModalInput.value = "";
    if (this.passwordModalError) this.passwordModalError.style.display = "none";
    this.passwordModal.showModal();
    setTimeout(() => {
      if (this.passwordModalInput) this.passwordModalInput.focus();
    }, 80);
  }

  submitPasswordModal() {
    const entered = this.passwordModalInput
      ? this.passwordModalInput.value
      : "";
    if (entered === this.panelPassword) {
      if (this.passwordModal && this.passwordModal.open)
        this.passwordModal.close();
      if (this.passwordModalInput) this.passwordModalInput.value = "";
      if (this.passwordModalError)
        this.passwordModalError.style.display = "none";
      this.togglePanel();
    } else {
      if (this.passwordModalError) {
        this.passwordModalError.style.display = "block";
        this.passwordModalError.textContent = "⚠️ كلمة السر غير صحيحة!";
      }
      if (this.passwordModalInput) {
        this.passwordModalInput.value = "";
        this.passwordModalInput.focus();
      }
    }
  }

  updatePasswordStatus(msg = null, type = null) {
    if (!this.passwordStatusMsg) return;
    if (msg) {
      this.passwordStatusMsg.textContent = msg;
      this.passwordStatusMsg.style.color =
        type === "success"
          ? "#10b981"
          : type === "error"
            ? "#f43f5e"
            : "var(--text-muted)";
    } else {
      // Show current status
      if (this.panelPassword) {
        this.passwordStatusMsg.textContent = "🔐 اللوحة محمية بكلمة سر فعّالة";
        this.passwordStatusMsg.style.color = "#fbbf24";
      } else {
        this.passwordStatusMsg.textContent =
          "🔓 لا توجد كلمة سر - اللوحة مفتوحة للجميع";
        this.passwordStatusMsg.style.color = "var(--text-muted)";
      }
    }
  }

  setSpinDuration(seconds) {
    this.duration = seconds;
    if (this.spinDurationInput) this.spinDurationInput.value = seconds;
    if (this.durationValue) this.durationValue.textContent = seconds;
    this.wheel.duration = seconds * 1000;
    this.updateSpeedButtons();
    this.saveState();
  }

  updateSpeedButtons() {
    document.querySelectorAll(".speed-preset-btn").forEach((btn) => {
      const speed = parseInt(btn.getAttribute("data-speed"), 10);
      if (speed === this.duration) {
        btn.classList.add("active");
      } else {
        btn.classList.remove("active");
      }
    });
  }

  // ------ Prize Weights Editor ------

  renderWeightsEditor() {
    if (!this.prizeWeightsSection || !this.prizeWeightsList) return;

    if (!this.isPrizeMode || this.names.length === 0) {
      this.prizeWeightsSection.style.display = "none";
      if (this.prizeWeightsEmptyMsg)
        this.prizeWeightsEmptyMsg.style.display = "flex";
      return;
    }

    if (this.prizeWeightsEmptyMsg)
      this.prizeWeightsEmptyMsg.style.display = "none";
    this.prizeWeightsSection.style.display = "flex";

    const totalWeight = this.prizeWeights.reduce(
      (s, w) => s + (Number(w) || 0),
      0,
    );

    this.prizeWeightsList.innerHTML = this.names
      .map((name, idx) => {
        const w = Number(this.prizeWeights[idx]) || 10;
        const pct =
          totalWeight > 0 ? ((w / totalWeight) * 100).toFixed(1) : "0.0";
        return `
        <div class="weight-row" data-idx="${idx}">
          <div class="weight-row-top">
            <div class="weight-prize-label" title="${name}">${name}</div>
            <span class="weight-pct" data-idx="${idx}">${pct}%</span>
          </div>
          <div class="weight-slider-row">
            <input
              type="range"
              class="weight-slider"
              data-idx="${idx}"
              value="${w}"
              min="0"
              max="100"
              step="1"
            />
            <span class="weight-value-badge" data-idx="${idx}">${w}</span>
          </div>
        </div>
      `;
      })
      .join("");

    // Ensure rows expand to fill the list container evenly
    const rows = Array.from(
      this.prizeWeightsList.querySelectorAll(".weight-row"),
    );
    if (rows.length > 0) {
      rows.forEach((r) => {
        r.style.flex = "1 1 auto";
        r.style.minHeight = "48px";
      });
    }
    // Ensure the list and its section can grow to fill available vertical space
    if (this.prizeWeightsList) {
      this.prizeWeightsList.style.flex = "1 1 auto";
      this.prizeWeightsList.style.minHeight = "0";
    }
    if (this.prizeWeightsSection) {
      this.prizeWeightsSection.style.flex = "1 1 auto";
      this.prizeWeightsSection.style.minHeight = "0";
    }
    // Bind slider events
    this.prizeWeightsList
      .querySelectorAll(".weight-slider")
      .forEach((slider) => {
        // Set initial fill gradient
        slider.style.setProperty("--slider-pct", `${slider.value}%`);

        slider.addEventListener("input", (e) => {
          const idx = parseInt(e.target.dataset.idx);
          const val = parseInt(e.target.value) || 0;
          this.prizeWeights[idx] = val;

          // Update slider fill gradient
          e.target.style.setProperty("--slider-pct", `${val}%`);

          // Update badge value
          const badge = this.prizeWeightsList.querySelector(
            `.weight-value-badge[data-idx="${idx}"]`,
          );
          if (badge) badge.textContent = val;

          // Update all percentages live
          this.refreshWeightPcts();
          this.saveState();
        });
      });
  }

  refreshWeightPcts() {
    const totalWeight = this.prizeWeights.reduce(
      (s, w) => s + (Number(w) || 0),
      0,
    );
    this.names.forEach((_, idx) => {
      const w = Number(this.prizeWeights[idx]) || 0;
      const pct =
        totalWeight > 0 ? `${((w / totalWeight) * 100).toFixed(1)}%` : "0.0%";
      const pctEl = this.prizeWeightsList.querySelector(
        `.weight-pct[data-idx="${idx}"]`,
      );
      if (pctEl) pctEl.textContent = pct;
    });
  }

  // Weighted random index selection
  weightedRandomIndex() {
    const weights = this.prizeWeights.map((w) => Math.max(0, Number(w) || 0));
    const total = weights.reduce((s, w) => s + w, 0);
    if (total === 0) return Math.floor(Math.random() * this.names.length); // fallback uniform
    let r = Math.random() * total;
    for (let i = 0; i < weights.length; i++) {
      r -= weights[i];
      if (r <= 0) return i;
    }
    return weights.length - 1;
  }

  // ------ End Prize Weights Editor ------

  excludeWinner() {
    if (
      this.lastWinnerIndex !== -1 &&
      this.lastWinnerIndex < this.names.length
    ) {
      this.names.splice(this.lastWinnerIndex, 1);
      if (this.namesTextarea) this.namesTextarea.value = this.names.join("\n");
      this.wheel.setItems(this.names);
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
    if (!this.names.length || this.wheel.isSpinning) return;

    soundManager.init();
    soundManager.startSpinDrumroll();

    if (this.spinBtn) this.spinBtn.disabled = true;

    // Use weighted random in prize mode, uniform random otherwise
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

    // Play Victory Sound according to user preference
    soundManager.playWinFanfare(this.victorySound);

    if (this.winnerNameDisplay) this.winnerNameDisplay.textContent = winnerName;

    // In prize mode: show prize name as main result, adjust title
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

    // In prize mode: hide both exclude & keep buttons (prizes always stay on wheel)
    if (this.excludeWinnerBtn) {
      this.excludeWinnerBtn.style.display = this.isPrizeMode ? "none" : "";
    }
    if (this.keepWinnerBtn) {
      this.keepWinnerBtn.style.display = this.isPrizeMode ? "none" : "";
    }

    if (this.winnerModal) this.winnerModal.showModal();

    // Fire Full-Screen Celebration according to user chosen style!
    this.fireGrandCelebration();

    // Celebration Auto-Dismiss Timer Logic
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
        // Only exclude in names mode — never exclude in prize mode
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

    // Download Image File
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

    // --- STYLE 1: FIREWORKS & CANNONS (ألعاب نارية ومدافع) ---
    if (this.celebrationStyle === "fireworks") {
      myConfetti({
        particleCount: 150,
        spread: 360,
        startVelocity: 55,
        origin: { x: 0.5, y: 0.4 },
        shapes: ["star", "circle"],
        colors: [
          "#FBBF24",
          "#38BDF8",
          "#EC4899",
          "#10B981",
          "#F43F5E",
          "#FFFFFF",
        ],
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

        myConfetti({
          particleCount: 25,
          startVelocity: 35,
          spread: 360,
          ticks: 70,
          origin: {
            x: 0.15 + Math.random() * 0.7,
            y: 0.15 + Math.random() * 0.45,
          },
          shapes: ["star", "circle"],
          colors: [
            "#FFE600",
            "#FFD700",
            "#00F0FF",
            "#FF007F",
            "#00FF88",
            "#FFFFFF",
          ],
        });
      }, 220);
    }

    // --- STYLE 2: GOLDEN STARS (نجوم ذهبية ملكية) ---
    else if (this.celebrationStyle === "golden_stars") {
      myConfetti({
        particleCount: 130,
        spread: 360,
        startVelocity: 45,
        origin: { x: 0.5, y: 0.35 },
        shapes: ["star"],
        colors: ["#FFE600", "#FFD700", "#FFA500", "#FBBF24", "#FFFFFF"],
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
          particleCount: 22,
          startVelocity: 25,
          spread: 120,
          origin: { x: Math.random(), y: 0 },
          shapes: ["star"],
          colors: ["#FFE600", "#FFD700", "#FFA500", "#FFFFFF"],
        });
      }, 200);
    }

    // --- STYLE 3: CLASSIC CONFETTI (قصاصات ورقية ملونة) ---
    else if (this.celebrationStyle === "confetti") {
      myConfetti({
        particleCount: 170,
        spread: 120,
        startVelocity: 45,
        origin: { x: 0.5, y: 0.5 },
        shapes: ["circle", "square"],
        colors: [
          "#38BDF8",
          "#8B5CF6",
          "#EC4899",
          "#10B981",
          "#FBBF24",
          "#F43F5E",
        ],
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
          particleCount: 18,
          angle: 60,
          spread: 55,
          origin: { x: 0, y: 0.65 },
          colors: ["#38BDF8", "#8B5CF6", "#EC4899", "#10B981", "#FBBF24"],
        });
        myConfetti({
          particleCount: 18,
          angle: 120,
          spread: 55,
          origin: { x: 1, y: 0.65 },
          colors: ["#38BDF8", "#8B5CF6", "#EC4899", "#10B981", "#FBBF24"],
        });
      }, 280);
    }

    // --- STYLE 4: CAR & GIFT EMOJIS (إيموجي جوائز وسيارات) ---
    else if (this.celebrationStyle === "emojis") {
      myConfetti({
        particleCount: 140,
        spread: 360,
        startVelocity: 45,
        origin: { x: 0.5, y: 0.4 },
        shapes: ["star", "circle"],
        colors: ["#FBBF24", "#38BDF8", "#10B981", "#EC4899", "#FFFFFF"],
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
          particleCount: 18,
          startVelocity: 25,
          spread: 180,
          origin: { x: Math.random(), y: 0 },
          shapes: ["star", "circle"],
          colors: ["#FBBF24", "#38BDF8", "#10B981", "#FFFFFF"],
        });
      }, 220);
    }
  }

  renderWinners() {
    if (!this.winners.length) {
      if (this.winnersList) {
        this.winnersList.innerHTML =
          '<div class="empty-winners">لم يتم اختيار أي فائز بعد 🎁</div>';
      }
      if (this.miniWinnersPills) {
        this.miniWinnersPills.innerHTML =
          '<span class="mwb-empty">لم يتم اختيار أي فائز بعد 🎁</span>';
      }
      return;
    }

    if (this.winnersList) {
      this.winnersList.innerHTML = this.winners
        .map(
          (w, idx) => `
        <div class="winner-item">
          <div>
            <span class="winner-item-name">#${this.winners.length - idx} ${w.name}</span>
            ${w.prize ? `<div style="font-size:0.75rem; color:#fbbf24; margin-top:2px;">🎁 الجائزة: ${w.prize}</div>` : ""}
          </div>
          <span class="winner-item-time">${w.time}</span>
        </div>
      `,
        )
        .join("");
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
    this.wheel.setItems(this.names);
    if (this.wheelStyleSelect) {
      this.wheel.setStyleMode(this.wheelStyleSelect.value);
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

    this.renderWinners();
    this.updateBadges();
  }
}

// Initialize Application when DOM ready
document.addEventListener("DOMContentLoaded", () => {
  new WinnerApp();
});
