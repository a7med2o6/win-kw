import confetti from "canvas-confetti";
import { soundManager } from "./audio.js";

// Predefined Haverkamp Presets
const PRESETS = {
  employees: [
    "اسم 1",
    "اسم 2",
    "اسم 3",
    "اسم 4",
    "اسم 5",
    "اسم 6",
    "اسم 7",
    "اسم 8",
    "اسم 9",
    "اسم 10",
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

class AdminApp {
  constructor() {
    this.names = [];
    this.winners = [];
    this.duration = 5;
    this.autoRemove = false;
    this.isPrizeMode = false;
    this.prizeWeights = [];
    this.styleMode = "vibrant";
    this.contestTitleNames = "سحب عشوائي للعملاء";
    this.contestTitlePrizes = "عجلة الجوائز الفورية";
    this.prizeTitle = "عازل حراري كامل";
    this.prizesList = [...PRESETS.prizes];
    this.panelPassword = "";

    this.celebrationStyle = "fireworks";
    this.celebrationDuration = "10000";
    this.victorySound = "fanfare";

    this.celebrationInterval = null;
    this.celebrationConfetti = null;

    this.channel = new BroadcastChannel("win_kw_channel");

    this.initDOM();
    this.loadState();
    this.checkPasswordAuth();
    this.bindEvents();
    this.updateUI();
    this.renderWeightsEditor();
    this.updatePasswordStatus();
  }

  get contestTitle() {
    return this.isPrizeMode ? this.contestTitlePrizes : this.contestTitleNames;
  }

  initDOM() {
    this.adminPasswordGate = document.getElementById("adminPasswordGate");
    this.adminMainContent = document.getElementById("adminMainContent");
    this.adminLoginForm = document.getElementById("adminLoginForm");
    this.adminPasswordInput = document.getElementById("adminPasswordInput");
    this.adminPasswordError = document.getElementById("adminPasswordError");
    this.adminLogoutBtn = document.getElementById("adminLogoutBtn");

    this.namesTextarea = document.getElementById("namesTextarea");
    this.presetSelect = document.getElementById("presetSelect");
    this.namesCountBadge = document.getElementById("namesCountBadge");
    this.winnersCountBadge = document.getElementById("winnersCountBadge");
    this.winnersList = document.getElementById("winnersList");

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
    this.jackpotWeightsBtn = document.getElementById("jackpotWeightsBtn");

    this.panelPasswordInput = document.getElementById("panelPasswordInput");
    this.savePanelPasswordBtn = document.getElementById("savePanelPasswordBtn");
    this.clearPanelPasswordBtn = document.getElementById("clearPanelPasswordBtn");
    this.passwordStatusMsg = document.getElementById("passwordStatusMsg");

    this.spinDurationInput = document.getElementById("spinDuration");
    this.durationValue = document.getElementById("durationValue");
    this.wheelStyleSelect = document.getElementById("wheelStyleSelect");
    this.autoRemoveCheck = document.getElementById("autoRemoveCheck");

    this.celebrationStyleSelect = document.getElementById("celebrationStyleSelect");
    this.celebrationDurationSelect = document.getElementById("celebrationDurationSelect");
    this.victorySoundSelect = document.getElementById("victorySoundSelect");

    this.contestTitleNamesInput = document.getElementById("contestTitleNamesInput");
    this.contestTitlePrizesInput = document.getElementById("contestTitlePrizesInput");
    this.updateNamesTitleBtn = document.getElementById("updateNamesTitleBtn");
    this.updatePrizesTitleBtn = document.getElementById("updatePrizesTitleBtn");
    this.prizeTitleInput = document.getElementById("prizeTitleInput");
    this.updatePrizeBtn = document.getElementById("updatePrizeBtn");
    this.prizesTextarea = document.getElementById("prizesTextarea");
    this.loadPrizesToWheelBtn = document.getElementById("loadPrizesToWheelBtn");

    this.currentModeBadge = document.getElementById("currentModeBadge");
    this.setNamesModeBtn = document.getElementById("setNamesModeBtn");
    this.setPrizesModeBtn = document.getElementById("setPrizesModeBtn");
  }

  checkPasswordAuth() {
    if (this.panelPassword) {
      const isUnlocked = sessionStorage.getItem("admin_unlocked") === "true";
      if (!isUnlocked) {
        if (this.adminPasswordGate) this.adminPasswordGate.style.display = "flex";
        if (this.adminMainContent) this.adminMainContent.style.display = "none";
        if (this.adminLogoutBtn) this.adminLogoutBtn.style.display = "none";
        return;
      }
    }
    // Show main admin UI if no password or already unlocked
    if (this.adminPasswordGate) this.adminPasswordGate.style.display = "none";
    if (this.adminMainContent) this.adminMainContent.style.display = "block";
    if (this.adminLogoutBtn) {
      this.adminLogoutBtn.style.display = this.panelPassword ? "inline-flex" : "none";
    }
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
        if (this.spinDurationInput) this.spinDurationInput.value = this.duration;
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
        if (this.autoRemoveCheck) this.autoRemoveCheck.checked = this.autoRemove;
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

      this.panelPassword = localStorage.getItem("draw_panel_password") || "@Hh122123";

      const savedCelStyle = localStorage.getItem("draw_celebration_style");
      if (savedCelStyle) {
        this.celebrationStyle = savedCelStyle;
        if (this.celebrationStyleSelect) this.celebrationStyleSelect.value = savedCelStyle;
      }

      const savedCelDuration = localStorage.getItem("draw_celebration_duration");
      if (savedCelDuration) {
        this.celebrationDuration = savedCelDuration;
        if (this.celebrationDurationSelect) this.celebrationDurationSelect.value = savedCelDuration;
      }

      const savedVictorySound = localStorage.getItem("draw_victory_sound");
      if (savedVictorySound) {
        this.victorySound = savedVictorySound;
        if (this.victorySoundSelect) this.victorySoundSelect.value = savedVictorySound;
        soundManager.setSoundStyle(savedVictorySound);
      }
    } catch (e) {
      console.warn("Failed loading localStorage:", e);
      this.names = [...PRESETS.employees];
    }

    if (this.namesTextarea) {
      this.namesTextarea.value = this.names.join("\n");
    }
    if (this.contestTitleNamesInput) {
      this.contestTitleNamesInput.value = this.contestTitleNames;
    }
    if (this.contestTitlePrizesInput) {
      this.contestTitlePrizesInput.value = this.contestTitlePrizes;
    }
    if (this.prizeTitleInput) {
      this.prizeTitleInput.value = this.prizeTitle;
    }
    if (this.prizesTextarea) {
      this.prizesTextarea.value = this.prizesList.join("\n");
    }
    this.updateSpeedButtons();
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
      localStorage.setItem("draw_contest_title_names", this.contestTitleNames);
      localStorage.setItem("draw_contest_title_prizes", this.contestTitlePrizes);
      localStorage.setItem("draw_single_prize", this.prizeTitle);
      localStorage.setItem("draw_contest_prizes", JSON.stringify(this.prizesList));
      localStorage.setItem("draw_prize_weights", JSON.stringify(this.prizeWeights || []));
      localStorage.setItem("draw_is_prize_mode", this.isPrizeMode ? "true" : "false");

      localStorage.setItem("draw_celebration_style", this.celebrationStyle);
      localStorage.setItem("draw_celebration_duration", this.celebrationDuration);
      localStorage.setItem("draw_victory_sound", this.victorySound);

      // Notify open wheel tabs of the updated state live!
      this.channel.postMessage({ type: "STATE_UPDATED" });
    } catch (e) {
      console.warn("Failed saving localStorage:", e);
    }
  }

  bindEvents() {
    // Admin Password Form Submit
    if (this.adminLoginForm) {
      this.adminLoginForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const entered = this.adminPasswordInput ? this.adminPasswordInput.value : "";
        if (entered === this.panelPassword) {
          sessionStorage.setItem("admin_unlocked", "true");
          if (this.adminPasswordError) this.adminPasswordError.style.display = "none";
          this.checkPasswordAuth();
        } else {
          if (this.adminPasswordError) {
            this.adminPasswordError.style.display = "block";
            this.adminPasswordError.textContent = "⚠️ كلمة السر غير صحيحة!";
          }
          if (this.adminPasswordInput) {
            this.adminPasswordInput.value = "";
            this.adminPasswordInput.focus();
          }
        }
      });
    }

    // Admin Logout
    if (this.adminLogoutBtn) {
      this.adminLogoutBtn.addEventListener("click", () => {
        sessionStorage.removeItem("admin_unlocked");
        this.checkPasswordAuth();
      });
    }

    // Celebration Customization Controls & Live Preview
    if (this.celebrationStyleSelect) {
      this.celebrationStyleSelect.addEventListener("change", (e) => {
        this.celebrationStyle = e.target.value;
        this.saveState();
        this.previewCelebration();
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
        soundManager.playWinFanfare(this.victorySound);
        this.saveState();
      });
    }

    // Password Lock Management
    if (this.savePanelPasswordBtn) {
      this.savePanelPasswordBtn.addEventListener("click", () => {
        const v = this.panelPasswordInput ? this.panelPasswordInput.value.trim() : "";
        if (!v) {
          alert("ادخل كلمة سر صالحة لحماية اللوحة");
          return;
        }
        this.panelPassword = v;
        try {
          localStorage.setItem("draw_panel_password", v);
          sessionStorage.setItem("admin_unlocked", "true");
        } catch (e) {}
        this.updatePasswordStatus();
        if (this.adminLogoutBtn) this.adminLogoutBtn.style.display = "inline-flex";
        alert("تم حفظ كلمة السر للوحة بنجاح 🔐");
      });
    }

    if (this.clearPanelPasswordBtn) {
      this.clearPanelPasswordBtn.addEventListener("click", () => {
        this.panelPassword = "@Hh122123";
        try {
          localStorage.removeItem("draw_panel_password");
        } catch (e) {}
        if (this.panelPasswordInput) this.panelPasswordInput.value = "";
        this.updatePasswordStatus();
        alert("تم إعادة كلمة السر إلى الافتراضية الثابتة (@Hh122123) 🔐");
      });
    }

    // Independent Contest Titles Updates (Names vs Prizes)
    if (this.updateNamesTitleBtn) {
      this.updateNamesTitleBtn.addEventListener("click", () => {
        const title = this.contestTitleNamesInput ? this.contestTitleNamesInput.value.trim() : "";
        if (title) {
          this.contestTitleNames = title;
          this.saveState();
          alert("تم حفظ عنوان مسابقة سحب الأسماء بنجاح 📌");
        }
      });
    }

    if (this.updatePrizesTitleBtn) {
      this.updatePrizesTitleBtn.addEventListener("click", () => {
        const title = this.contestTitlePrizesInput ? this.contestTitlePrizesInput.value.trim() : "";
        if (title) {
          this.contestTitlePrizes = title;
          this.saveState();
          alert("تم حفظ عنوان مسابقة سحب الجوائز بنجاح 🎁");
        }
      });
    }

    // Independent Single Prize Update
    if (this.updatePrizeBtn) {
      this.updatePrizeBtn.addEventListener("click", () => {
        const prize = this.prizeTitleInput ? this.prizeTitleInput.value.trim() : "";
        this.prizeTitle = prize;
        this.saveState();
        alert("تم تحديث اسم الجائزة المطروحة بالسحب بنجاح 🎁");
      });
    }

    // Load Prizes as Slices to Wheel — activates Prize Mode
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

          const prev = Array.isArray(this.prizeWeights) ? this.prizeWeights : [];
          this.prizeWeights = prizes.map((p, i) => {
            const v = Number(prev[i]);
            return !isNaN(v) && v >= 0 ? v : 10;
          });

          if (this.namesTextarea) this.namesTextarea.value = this.names.join("\n");
          this.renderWeightsEditor();
          this.updateBadges();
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

    if (this.jackpotWeightsBtn) {
      this.jackpotWeightsBtn.addEventListener("click", () => {
        this.prizeWeights = this.names.map((_, i) => (i === 0 ? 50 : 5));
        this.renderWeightsEditor();
        this.saveState();
      });
    }

    // Textarea Changes
    if (this.namesTextarea) {
      this.namesTextarea.addEventListener("input", () => {
        this.names = this.namesTextarea.value
          .split("\n")
          .map((n) => n.trim())
          .filter((n) => n.length > 0);

        this.isPrizeMode = false;
        this.updateBadges();
        this.renderWeightsEditor();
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
          this.isPrizeMode = presetKey === "prizes";
          if (this.isPrizeMode) {
            this.prizesList = [...this.names];
            this.prizeWeights = this.names.map(() => 10);
          }
          this.renderWeightsEditor();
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
        this.saveState();
      });
    }

    if (this.clearNamesBtn) {
      this.clearNamesBtn.addEventListener("click", () => {
        if (confirm("هل ترغب في مسح جميع الأسماء من القائمة؟")) {
          this.names = [];
          this.namesTextarea.value = "";
          this.updateBadges();
          this.renderWeightsEditor();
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
            this.isPrizeMode = false;
            this.updateBadges();
            this.renderWeightsEditor();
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

    // Tabs Switcher
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tabId = btn.getAttribute("data-tab");
        document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
        document.querySelectorAll(".tab-content").forEach((c) => c.classList.remove("active"));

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
        this.styleMode = e.target.value;
        this.saveState();
      });
    }

    if (this.autoRemoveCheck) {
      this.autoRemoveCheck.addEventListener("change", (e) => {
        this.autoRemove = e.target.checked;
        this.saveState();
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

    // Mode Switcher Controls
    if (this.setNamesModeBtn) {
      this.setNamesModeBtn.addEventListener("click", () => {
        this.isPrizeMode = false;
        this.updateModeUI();
        this.renderWeightsEditor();
        this.saveState();
      });
    }

    if (this.setPrizesModeBtn) {
      this.setPrizesModeBtn.addEventListener("click", () => {
        this.isPrizeMode = true;
        if (this.prizesList.length > 0) {
          this.names = [...this.prizesList];
        }
        this.updateModeUI();
        this.renderWeightsEditor();
        this.saveState();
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

  updatePasswordStatus() {
    if (!this.passwordStatusMsg) return;
    if (this.panelPassword === "@Hh122123") {
      this.passwordStatusMsg.textContent = "🔐 اللوحة محمية بكلمة السر الافتراضية الثابتة (@Hh122123)";
      this.passwordStatusMsg.style.color = "#fbbf24";
    } else if (this.panelPassword) {
      this.passwordStatusMsg.textContent = "🔐 اللوحة محمية بكلمة سر مخصصة";
      this.passwordStatusMsg.style.color = "#10b981";
    } else {
      this.passwordStatusMsg.textContent = "🔓 لا توجد كلمة سر - اللوحة مفتوحة للجميع";
      this.passwordStatusMsg.style.color = "var(--text-muted)";
    }
  }

  setSpinDuration(seconds) {
    this.duration = seconds;
    if (this.spinDurationInput) this.spinDurationInput.value = seconds;
    if (this.durationValue) this.durationValue.textContent = seconds;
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

  renderWeightsEditor() {
    if (!this.prizeWeightsSection || !this.prizeWeightsList) return;

    if (!this.isPrizeMode || this.names.length === 0) {
      this.prizeWeightsSection.style.display = "none";
      if (this.prizeWeightsEmptyMsg) this.prizeWeightsEmptyMsg.style.display = "flex";
      return;
    }

    if (this.prizeWeightsEmptyMsg) this.prizeWeightsEmptyMsg.style.display = "none";
    this.prizeWeightsSection.style.display = "flex";

    const totalWeight = this.prizeWeights.reduce((s, w) => s + (Number(w) || 0), 0);

    this.prizeWeightsList.innerHTML = this.names
      .map((name, idx) => {
        const w = Number(this.prizeWeights[idx]) || 10;
        const pct = totalWeight > 0 ? ((w / totalWeight) * 100).toFixed(1) : "0.0";
        return `
        <div class="weight-card" data-idx="${idx}">
          <div class="weight-card-header">
            <div class="weight-title-group">
              <span class="weight-index-badge">#${idx + 1}</span>
              <span class="weight-prize-title" title="${name}">${name}</span>
            </div>
            <div class="weight-pct-pill" data-idx="${idx}">${pct}%</div>
          </div>

          <div class="weight-bar-bg">
            <div class="weight-bar-fill" data-idx="${idx}" style="width: ${pct}%"></div>
          </div>

          <div class="weight-card-controls">
            <button class="btn-weight-step step-minus" data-idx="${idx}" title="-5">-5</button>
            <input
              type="range"
              class="weight-slider"
              data-idx="${idx}"
              value="${w}"
              min="0"
              max="100"
              step="1"
            />
            <button class="btn-weight-step step-plus" data-idx="${idx}" title="+5">+5</button>
            <input
              type="number"
              class="weight-number-input"
              data-idx="${idx}"
              value="${w}"
              min="0"
              max="100"
            />
          </div>
        </div>
      `;
      })
      .join("");

    // Bind slider input
    this.prizeWeightsList.querySelectorAll(".weight-slider").forEach((slider) => {
      slider.style.setProperty("--slider-pct", `${slider.value}%`);
      slider.addEventListener("input", (e) => {
        const idx = parseInt(e.target.dataset.idx, 10);
        const val = Math.max(0, parseInt(e.target.value, 10) || 0);
        this.updateSingleWeight(idx, val);
      });
    });

    // Bind direct number input
    this.prizeWeightsList.querySelectorAll(".weight-number-input").forEach((numInput) => {
      numInput.addEventListener("input", (e) => {
        const idx = parseInt(e.target.dataset.idx, 10);
        const val = Math.max(0, parseInt(e.target.value, 10) || 0);
        this.updateSingleWeight(idx, val);
      });
    });

    // Bind minus (-5) and plus (+5) buttons
    this.prizeWeightsList.querySelectorAll(".btn-weight-step").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = parseInt(btn.dataset.idx, 10);
        const current = Number(this.prizeWeights[idx]) || 0;
        const diff = btn.classList.contains("step-plus") ? 5 : -5;
        const val = Math.max(0, Math.min(100, current + diff));
        this.updateSingleWeight(idx, val);
      });
    });
  }

  updateSingleWeight(idx, val) {
    this.prizeWeights[idx] = val;

    const slider = this.prizeWeightsList.querySelector(`.weight-slider[data-idx="${idx}"]`);
    if (slider) {
      slider.value = val;
      slider.style.setProperty("--slider-pct", `${val}%`);
    }

    const numInput = this.prizeWeightsList.querySelector(`.weight-number-input[data-idx="${idx}"]`);
    if (numInput && document.activeElement !== numInput) {
      numInput.value = val;
    }

    this.refreshWeightPcts();
    this.saveState();
  }

  refreshWeightPcts() {
    const totalWeight = this.prizeWeights.reduce((s, w) => s + (Number(w) || 0), 0);
    this.names.forEach((_, idx) => {
      const w = Number(this.prizeWeights[idx]) || 0;
      const pctVal = totalWeight > 0 ? ((w / totalWeight) * 100).toFixed(1) : "0.0";

      const pctPill = this.prizeWeightsList.querySelector(`.weight-pct-pill[data-idx="${idx}"]`);
      if (pctPill) pctPill.textContent = `${pctVal}%`;

      const barFill = this.prizeWeightsList.querySelector(`.weight-bar-fill[data-idx="${idx}"]`);
      if (barFill) barFill.style.width = `${pctVal}%`;
    });
  }

  previewCelebration() {
    if (this.celebrationStyle === "none") return;

    const modalCanvas = document.getElementById("adminConfettiCanvas");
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
    myConfetti({
      particleCount: 120,
      spread: 360,
      startVelocity: 45,
      origin: { x: 0.5, y: 0.5 },
      colors: ["#FBBF24", "#38BDF8", "#EC4899", "#10B981", "#FFFFFF"],
    });
  }

  renderWinners() {
    if (!this.winners.length) {
      if (this.winnersList) {
        this.winnersList.innerHTML = '<div class="empty-winners">لم يتم اختيار أي فائز بعد 🎁</div>';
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
  }

  updateBadges() {
    if (this.namesCountBadge) this.namesCountBadge.textContent = this.names.length;
    if (this.winnersCountBadge) this.winnersCountBadge.textContent = this.winners.length;
  }

  updateModeUI() {
    if (this.isPrizeMode) {
      if (this.currentModeBadge) {
        this.currentModeBadge.textContent = "🎁 سحب الجوائز الفورية";
        this.currentModeBadge.className = "mode-badge badge-prizes";
      }
      if (this.setNamesModeBtn) this.setNamesModeBtn.classList.remove("active-mode");
      if (this.setPrizesModeBtn) this.setPrizesModeBtn.classList.add("active-mode");
    } else {
      if (this.currentModeBadge) {
        this.currentModeBadge.textContent = "👥 سحب أسماء المشاركين";
        this.currentModeBadge.className = "mode-badge badge-names";
      }
      if (this.setNamesModeBtn) this.setNamesModeBtn.classList.add("active-mode");
      if (this.setPrizesModeBtn) this.setPrizesModeBtn.classList.remove("active-mode");
    }
  }

  updateUI() {
    this.updateModeUI();
    this.renderWinners();
    this.updateBadges();
  }
}

document.addEventListener("DOMContentLoaded", () => {
  new AdminApp();
});
