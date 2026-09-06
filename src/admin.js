import confetti from "canvas-confetti";
import { soundManager } from "./audio.js";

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
  prizes_default: [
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
  prizes_discounts: [
    "خصم 50% على الحماية 🛡️",
    "خصم 30% على العازل 🚗",
    "قسيمة شراء بقيمة 20 د.ك 🛍️",
    "غسيل وتلميع مجاني 🧼",
    "تظليل حراري للجام الأمامي 🚘",
    "معطر سيارات فاخر 🧴",
  ],
};

class AdminApp {
  constructor() {
    // Customer Draw State
    this.customers = [];
    this.contestTitleCustomers = "سحب عشوائي للعملاء";
    this.targetPrize = "عازل حراري كامل";

    // Instant Prize Draw State
    this.prizes = [];
    this.prizeWeights = [];
    this.contestTitlePrizes = "عجلة الجوائز الفورية";

    // 10 Seconds Stop Challenge State
    this.timerPrize = "عازل حراري كامل 🚗";
    this.timerTarget = 10.00;
    this.timerTolerance = 0.05;
    this.timerBlindMode = false;

    // System Settings & Modes
    this.isPrizeMode = false;
    this.duration = 5; // seconds
    this.rotations = 8; // rotations count (speed)
    this.autoRemove = false;
    this.styleMode = "vibrant";
    this.panelPassword = "";

    this.celebrationStyle = "fireworks";
    this.celebrationDuration = "10000";
    this.victorySound = "fanfare";

    this.channel = new BroadcastChannel("win_kw_channel");

    this.initDOM();
    this.loadState();
    this.checkPasswordAuth();
    this.bindEvents();
    this.updateUI();
    this.renderPrizesEditor();
    this.updatePasswordStatus();
  }

  get contestTitle() {
    return this.isPrizeMode ? this.contestTitlePrizes : this.contestTitleCustomers;
  }

  initDOM() {
    // Auth elements
    this.adminPasswordGate = document.getElementById("adminPasswordGate");
    this.adminMainContent = document.getElementById("adminMainContent");
    this.adminLoginForm = document.getElementById("adminLoginForm");
    this.adminPasswordInput = document.getElementById("adminPasswordInput");
    this.adminPasswordError = document.getElementById("adminPasswordError");
    this.adminLogoutBtn = document.getElementById("adminLogoutBtn");

    // Mode Switcher Banner
    this.currentModeBadge = document.getElementById("currentModeBadge");
    this.setCustomersModeBtn = document.getElementById("setCustomersModeBtn");
    this.setPrizesModeBtn = document.getElementById("setPrizesModeBtn");

    // Badges
    this.customersCountBadge = document.getElementById("customersCountBadge");
    this.prizesCountBadge = document.getElementById("prizesCountBadge");

    // Tab 1: Customers Elements
    this.contestTitleCustomersInput = document.getElementById("contestTitleCustomersInput");
    this.updateCustomersTitleBtn = document.getElementById("updateCustomersTitleBtn");
    this.targetPrizeInput = document.getElementById("targetPrizeInput");
    this.updateTargetPrizeBtn = document.getElementById("updateTargetPrizeBtn");
    this.customersTextarea = document.getElementById("customersTextarea");
    this.presetCustomersSelect = document.getElementById("presetCustomersSelect");
    this.shuffleCustomersBtn = document.getElementById("shuffleCustomersBtn");
    this.clearCustomersBtn = document.getElementById("clearCustomersBtn");
    this.importCustomersFile = document.getElementById("importCustomersFile");
    this.exportCustomersBtn = document.getElementById("exportCustomersBtn");

    // Tab 2: Prizes & Weights Elements
    this.contestTitlePrizesInput = document.getElementById("contestTitlePrizesInput");
    this.updatePrizesTitleBtn = document.getElementById("updatePrizesTitleBtn");
    this.presetPrizesSelect = document.getElementById("presetPrizesSelect");
    this.resetWeightsBtn = document.getElementById("resetWeightsBtn");
    this.jackpotWeightsBtn = document.getElementById("jackpotWeightsBtn");
    this.prizesEditorList = document.getElementById("prizesEditorList");
    this.newPrizeNameInput = document.getElementById("newPrizeNameInput");
    this.addPrizeBtn = document.getElementById("addPrizeBtn");

    this.savePrizesBtn = document.getElementById("savePrizesBtn");
    this.importPrizesFile = document.getElementById("importPrizesFile");
    this.exportPrizesBtn = document.getElementById("exportPrizesBtn");

    // Tab Timer: 10 Seconds Stop Challenge Elements
    this.timerPrizeInput = document.getElementById("timerPrizeInput");
    this.updateTimerPrizeBtn = document.getElementById("updateTimerPrizeBtn");
    this.timerTargetInput = document.getElementById("timerTargetInput");
    this.updateTimerTargetBtn = document.getElementById("updateTimerTargetBtn");
    this.timerToleranceSelect = document.getElementById("timerToleranceSelect");
    this.timerBlindModeCheck = document.getElementById("timerBlindModeCheck");
    this.saveTimerSettingsBtn = document.getElementById("saveTimerSettingsBtn");

    // Tab 3: Settings Elements
    this.spinDurationInput = document.getElementById("spinDuration");
    this.durationValue = document.getElementById("durationValue");
    this.spinRotationsInput = document.getElementById("spinRotations");
    this.rotationsValue = document.getElementById("rotationsValue");

    this.wheelStyleSelect = document.getElementById("wheelStyleSelect");
    this.autoRemoveCheck = document.getElementById("autoRemoveCheck");
    this.celebrationStyleSelect = document.getElementById("celebrationStyleSelect");
    this.celebrationDurationSelect = document.getElementById("celebrationDurationSelect");
    this.victorySoundSelect = document.getElementById("victorySoundSelect");
    this.saveSettingsBtn = document.getElementById("saveSettingsBtn");
    this.panelPasswordInput = document.getElementById("panelPasswordInput");
    this.savePanelPasswordBtn = document.getElementById("savePanelPasswordBtn");
    this.clearPanelPasswordBtn = document.getElementById("clearPanelPasswordBtn");
    this.passwordStatusMsg = document.getElementById("passwordStatusMsg");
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
    if (this.adminPasswordGate) this.adminPasswordGate.style.display = "none";
    if (this.adminMainContent) this.adminMainContent.style.display = "block";
    if (this.adminLogoutBtn) {
      this.adminLogoutBtn.style.display = this.panelPassword ? "inline-flex" : "none";
    }
  }

  loadState() {
    try {
      localStorage.removeItem("draw_customer_winners");
      localStorage.removeItem("draw_prize_winners");
      localStorage.removeItem("draw_winners");

      const savedIsPrizeMode = localStorage.getItem("draw_is_prize_mode") === "true";
      this.isPrizeMode = savedIsPrizeMode;

      // 1. Customers Module Data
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

      // 2. Instant Prizes Module Data
      const savedPrizes = localStorage.getItem("draw_prizes");
      const savedOldPrizes = localStorage.getItem("draw_contest_prizes");
      if (savedPrizes) {
        this.prizes = JSON.parse(savedPrizes);
      } else if (savedOldPrizes) {
        this.prizes = JSON.parse(savedOldPrizes);
      } else {
        this.prizes = [...PRESETS.prizes_default];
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

      // 3. Password & Settings
      this.panelPassword = localStorage.getItem("draw_panel_password") || "@Hh122123";

      const savedDuration = localStorage.getItem("draw_duration");
      if (savedDuration) {
        this.duration = parseInt(savedDuration, 10);
        if (this.spinDurationInput) this.spinDurationInput.value = this.duration;
        if (this.durationValue) this.durationValue.textContent = this.duration;
      }

      const savedRotations = localStorage.getItem("draw_rotations");
      if (savedRotations) {
        this.rotations = parseInt(savedRotations, 10);
        if (this.spinRotationsInput) this.spinRotationsInput.value = this.rotations;
        if (this.rotationsValue) this.rotationsValue.textContent = this.rotations;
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

      // 4. 10 Seconds Stop Challenge Settings
      const savedTimerPrize = localStorage.getItem("draw_timer_prize");
      if (savedTimerPrize) this.timerPrize = savedTimerPrize;

      const savedTimerTarget = localStorage.getItem("draw_timer_target");
      if (savedTimerTarget) this.timerTarget = parseFloat(savedTimerTarget) || 10.00;

      const savedTimerTol = localStorage.getItem("draw_timer_tolerance");
      if (savedTimerTol !== null) this.timerTolerance = parseFloat(savedTimerTol);

      const savedTimerBlind = localStorage.getItem("draw_timer_blind_mode");
      if (savedTimerBlind !== null) this.timerBlindMode = savedTimerBlind === "true";

    } catch (e) {
      console.warn("Failed loading localStorage state:", e);
      this.customers = [...PRESETS.employees];
      this.prizes = [...PRESETS.prizes_default];
    }

    if (this.customersTextarea) {
      this.customersTextarea.value = this.customers.join("\n");
    }
    if (this.contestTitleCustomersInput) {
      this.contestTitleCustomersInput.value = this.contestTitleCustomers;
    }
    if (this.targetPrizeInput) {
      this.targetPrizeInput.value = this.targetPrize;
    }
    if (this.contestTitlePrizesInput) {
      this.contestTitlePrizesInput.value = this.contestTitlePrizes;
    }

    // Populate Timer Inputs
    if (this.timerPrizeInput) this.timerPrizeInput.value = this.timerPrize;
    if (this.timerTargetInput) this.timerTargetInput.value = this.timerTarget.toFixed(2);
    if (this.timerToleranceSelect) this.timerToleranceSelect.value = this.timerTolerance.toFixed(2);
    if (this.timerBlindModeCheck) this.timerBlindModeCheck.checked = this.timerBlindMode;

    this.updateDurationButtons();
    this.updateRotationsButtons();
  }

  saveState() {
    try {
      localStorage.setItem("draw_customers", JSON.stringify(this.customers));
      localStorage.setItem("draw_contest_title_customers", this.contestTitleCustomers);
      localStorage.setItem("draw_target_prize", this.targetPrize);

      localStorage.setItem("draw_prizes", JSON.stringify(this.prizes));
      localStorage.setItem("draw_prize_weights", JSON.stringify(this.prizeWeights));
      localStorage.setItem("draw_contest_title_prizes", this.contestTitlePrizes);

      // Save 10 Seconds Stop Challenge Settings
      localStorage.setItem("draw_timer_prize", this.timerPrize);
      localStorage.setItem("draw_timer_target", this.timerTarget.toString());
      localStorage.setItem("draw_timer_tolerance", this.timerTolerance.toString());
      localStorage.setItem("draw_timer_blind_mode", this.timerBlindMode ? "true" : "false");

      localStorage.setItem("draw_is_prize_mode", this.isPrizeMode ? "true" : "false");
      localStorage.setItem("draw_duration", this.duration);
      localStorage.setItem("draw_rotations", this.rotations);

      if (this.wheelStyleSelect) {
        localStorage.setItem("draw_style", this.wheelStyleSelect.value);
      }
      localStorage.setItem("draw_autoremove", this.autoRemove);

      localStorage.setItem("draw_celebration_style", this.celebrationStyle);
      localStorage.setItem("draw_celebration_duration", this.celebrationDuration);
      localStorage.setItem("draw_victory_sound", this.victorySound);

      // Clean up legacy winners keys
      localStorage.removeItem("draw_customer_winners");
      localStorage.removeItem("draw_prize_winners");
      localStorage.removeItem("draw_winners");

      this.channel.postMessage({ type: "STATE_UPDATED" });
    } catch (e) {
      console.warn("Failed saving localStorage state:", e);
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

    // Mode Switcher Controls
    if (this.setCustomersModeBtn) {
      this.setCustomersModeBtn.addEventListener("click", () => {
        this.isPrizeMode = false;
        this.updateModeUI();
        this.saveState();
      });
    }

    if (this.setPrizesModeBtn) {
      this.setPrizesModeBtn.addEventListener("click", () => {
        this.isPrizeMode = true;
        this.updateModeUI();
        this.saveState();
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

    // --- Tab 1: Customers Events ---
    if (this.updateCustomersTitleBtn) {
      this.updateCustomersTitleBtn.addEventListener("click", () => {
        const title = this.contestTitleCustomersInput ? this.contestTitleCustomersInput.value.trim() : "";
        if (title) {
          this.contestTitleCustomers = title;
          this.saveState();
          alert("تم حفظ عنوان مسابقة سحب العملاء بنجاح 📌");
        }
      });
    }

    if (this.updateTargetPrizeBtn) {
      this.updateTargetPrizeBtn.addEventListener("click", () => {
        const prize = this.targetPrizeInput ? this.targetPrizeInput.value.trim() : "";
        this.targetPrize = prize;
        this.saveState();
        alert("تم حفظ الجائزة المطروحة لسحب العملاء بنجاح 🎁");
      });
    }

    if (this.customersTextarea) {
      this.customersTextarea.addEventListener("input", () => {
        this.customers = this.customersTextarea.value
          .split("\n")
          .map((n) => n.trim())
          .filter((n) => n.length > 0);

        this.updateBadges();
        this.saveState();
      });
    }

    if (this.presetCustomersSelect) {
      this.presetCustomersSelect.addEventListener("change", (e) => {
        const presetKey = e.target.value;
        if (PRESETS[presetKey]) {
          this.customers = [...PRESETS[presetKey]];
          this.customersTextarea.value = this.customers.join("\n");
          this.updateBadges();
          this.saveState();
        }
        e.target.value = "";
      });
    }

    if (this.shuffleCustomersBtn) {
      this.shuffleCustomersBtn.addEventListener("click", () => {
        for (let i = this.customers.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [this.customers[i], this.customers[j]] = [this.customers[j], this.customers[i]];
        }
        this.customersTextarea.value = this.customers.join("\n");
        this.saveState();
      });
    }

    if (this.clearCustomersBtn) {
      this.clearCustomersBtn.addEventListener("click", () => {
        if (confirm("هل ترغب في مسح جميع أسماء العملاء من القائمة؟")) {
          this.customers = [];
          this.customersTextarea.value = "";
          this.updateBadges();
          this.saveState();
        }
      });
    }

    if (this.importCustomersFile) {
      this.importCustomersFile.addEventListener("change", (e) => {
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
            this.customers = imported;
            this.customersTextarea.value = this.customers.join("\n");
            this.updateBadges();
            this.saveState();
          }
        };
        reader.readAsText(file);
      });
    }

    if (this.exportCustomersBtn) {
      this.exportCustomersBtn.addEventListener("click", () => {
        const blob = new Blob([this.customers.join("\n")], {
          type: "text/plain;charset=utf-8",
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `قائمة-عملاء-مسابقات-هافركامب.txt`;
        a.click();
        URL.revokeObjectURL(url);
      });
    }

    // --- Tab 2: Prizes & Weights Events ---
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

    if (this.presetPrizesSelect) {
      this.presetPrizesSelect.addEventListener("change", (e) => {
        const presetKey = e.target.value;
        if (PRESETS[presetKey]) {
          this.prizes = [...PRESETS[presetKey]];
          this.prizeWeights = this.prizes.map(() => 10);
          this.renderPrizesEditor();
          this.updateBadges();
          this.saveState();
        }
        e.target.value = "";
      });
    }

    if (this.resetWeightsBtn) {
      this.resetWeightsBtn.addEventListener("click", () => {
        this.prizeWeights = this.prizes.map(() => 10);
        this.renderPrizesEditor();
        this.saveState();
      });
    }

    if (this.jackpotWeightsBtn) {
      this.jackpotWeightsBtn.addEventListener("click", () => {
        this.prizeWeights = this.prizes.map((_, i) => (i === 0 ? 50 : 5));
        this.renderPrizesEditor();
        this.saveState();
      });
    }

    if (this.addPrizeBtn) {
      this.addPrizeBtn.addEventListener("click", () => {
        const name = this.newPrizeNameInput ? this.newPrizeNameInput.value.trim() : "";
        if (!name) {
          alert("يرجى كتابة اسم الجائزة أولاً");
          return;
        }
        this.prizes.push(name);
        this.prizeWeights.push(10);
        if (this.newPrizeNameInput) this.newPrizeNameInput.value = "";
        this.renderPrizesEditor();
        this.updateBadges();
        this.saveState();
      });
    }

    // Explicit Save Prizes Button
    if (this.savePrizesBtn) {
      this.savePrizesBtn.addEventListener("click", () => {
        this.saveState();
        alert("✅ تم حفظ الجوائز والأوزان الحالية في المتصفح بنجاح! 🎁");
      });
    }

    // Export Prizes to JSON file
    if (this.exportPrizesBtn) {
      this.exportPrizesBtn.addEventListener("click", () => {
        const data = {
          contestTitlePrizes: this.contestTitlePrizes,
          prizes: this.prizes,
          prizeWeights: this.prizeWeights,
          exportedAt: new Date().toISOString(),
        };
        const jsonStr = JSON.stringify(data, null, 2);
        const blob = new Blob([jsonStr], { type: "application/json;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `قائمة-جوائز-وأوزان-هافركامب.json`;
        a.click();
        URL.revokeObjectURL(url);
      });
    }

    // Import Prizes from JSON file
    if (this.importPrizesFile) {
      this.importPrizesFile.addEventListener("change", (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (event) => {
          try {
            const data = JSON.parse(event.target.result);
            if (Array.isArray(data.prizes) && data.prizes.length > 0) {
              this.prizes = data.prizes;
              if (Array.isArray(data.prizeWeights) && data.prizeWeights.length === data.prizes.length) {
                this.prizeWeights = data.prizeWeights.map((w) => Number(w) || 10);
              } else {
                this.prizeWeights = this.prizes.map(() => 10);
              }
              if (data.contestTitlePrizes) {
                this.contestTitlePrizes = data.contestTitlePrizes;
                if (this.contestTitlePrizesInput) {
                  this.contestTitlePrizesInput.value = data.contestTitlePrizes;
                }
              }
              this.renderPrizesEditor();
              this.updateBadges();
              this.saveState();
              alert("✅ تم استيراد ملف الجوائز والأوزان بنجاح 🎁");
            } else {
              alert("⚠️ الملف المرفق لا يحتوي على قائمة جوائز صالحة!");
            }
          } catch (err) {
            alert("⚠️ خطأ في قراءة ملف JSON الجوائز!");
          }
        };
        reader.readAsText(file);
        e.target.value = "";
      });
    }

    // --- Tab Timer: 10 Seconds Stop Challenge Events ---
    if (this.updateTimerPrizeBtn) {
      this.updateTimerPrizeBtn.addEventListener("click", () => {
        const p = this.timerPrizeInput ? this.timerPrizeInput.value.trim() : "";
        if (p) {
          this.timerPrize = p;
          this.saveState();
          alert("تم حفظ جائزة تحدي الـ 10 ثواني بنجاح 🎁");
        }
      });
    }

    if (this.updateTimerTargetBtn) {
      this.updateTimerTargetBtn.addEventListener("click", () => {
        const t = parseFloat(this.timerTargetInput ? this.timerTargetInput.value : 10);
        if (t > 0) {
          this.timerTarget = t;
          this.saveState();
          alert(`تم حفظ زمن الهدف: ${t.toFixed(2)}s بنجاح 🎯`);
        }
      });
    }

    if (this.timerToleranceSelect) {
      this.timerToleranceSelect.addEventListener("change", (e) => {
        this.timerTolerance = parseFloat(e.target.value);
        this.saveState();
      });
    }

    if (this.timerBlindModeCheck) {
      this.timerBlindModeCheck.addEventListener("change", (e) => {
        this.timerBlindMode = e.target.checked;
        this.saveState();
      });
    }

    if (this.saveTimerSettingsBtn) {
      this.saveTimerSettingsBtn.addEventListener("click", () => {
        if (this.timerPrizeInput) this.timerPrize = this.timerPrizeInput.value.trim() || this.timerPrize;
        if (this.timerTargetInput) this.timerTarget = parseFloat(this.timerTargetInput.value) || 10.00;
        if (this.timerToleranceSelect) this.timerTolerance = parseFloat(this.timerToleranceSelect.value);
        if (this.timerBlindModeCheck) this.timerBlindMode = this.timerBlindModeCheck.checked;
        this.saveState();
        alert("✅ تم حفظ كافة إعدادات تحدي الـ 10 ثواني بنجاح ⏱️");
      });
    }

    // --- Tab 3: Independent Duration & Rotations Events ---
    document.querySelectorAll(".duration-preset-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const dur = parseInt(btn.getAttribute("data-duration"), 10);
        this.setSpinDuration(dur);
      });
    });

    if (this.spinDurationInput) {
      this.spinDurationInput.addEventListener("input", (e) => {
        this.setSpinDuration(parseInt(e.target.value, 10));
      });
    }

    document.querySelectorAll(".speed-rot-preset-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const rots = parseInt(btn.getAttribute("data-rotations"), 10);
        this.setSpinRotations(rots);
      });
    });

    if (this.spinRotationsInput) {
      this.spinRotationsInput.addEventListener("input", (e) => {
        this.setSpinRotations(parseInt(e.target.value, 10));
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

    if (this.celebrationStyleSelect) {
      this.celebrationStyleSelect.addEventListener("change", (e) => {
        this.celebrationStyle = e.target.value;
        this.saveState();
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

    if (this.saveSettingsBtn) {
      this.saveSettingsBtn.addEventListener("click", () => {
        this.saveState();
        alert("✅ تم حفظ كافة الإعدادات والسرعة والتفضيلات بنجاح ⚙️");
      });
    }

    if (this.savePanelPasswordBtn) {
      this.savePanelPasswordBtn.addEventListener("click", () => {
        const v = this.panelPasswordInput ? this.panelPasswordInput.value.trim() : "";
        if (!v) {
          alert("أدخل كلمة سر صالحة لحماية اللوحة");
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
  }

  updateModeUI() {
    if (this.currentModeBadge) {
      if (this.isPrizeMode) {
        this.currentModeBadge.textContent = "🎁 سحب الجوائز الفورية";
        this.currentModeBadge.className = "mode-badge badge-prizes";
      } else {
        this.currentModeBadge.textContent = "👥 سحب أسماء العملاء";
        this.currentModeBadge.className = "mode-badge badge-names";
      }
    }

    if (this.setCustomersModeBtn && this.setPrizesModeBtn) {
      if (this.isPrizeMode) {
        this.setPrizesModeBtn.classList.add("active-mode");
        this.setCustomersModeBtn.classList.remove("active-mode");
      } else {
        this.setCustomersModeBtn.classList.add("active-mode");
        this.setPrizesModeBtn.classList.remove("active-mode");
      }
    }
  }

  updateBadges() {
    if (this.customersCountBadge) {
      this.customersCountBadge.textContent = this.customers.length;
    }
    if (this.prizesCountBadge) {
      this.prizesCountBadge.textContent = this.prizes.length;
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
    this.updateDurationButtons();
    this.saveState();
  }

  updateDurationButtons() {
    document.querySelectorAll(".duration-preset-btn").forEach((btn) => {
      const dur = parseInt(btn.getAttribute("data-duration"), 10);
      if (dur === this.duration) {
        btn.classList.add("active");
      } else {
        btn.classList.remove("active");
      }
    });
  }

  setSpinRotations(rotations) {
    this.rotations = rotations;
    if (this.spinRotationsInput) this.spinRotationsInput.value = rotations;
    if (this.rotationsValue) this.rotationsValue.textContent = rotations;
    this.updateRotationsButtons();
    this.saveState();
  }

  updateRotationsButtons() {
    document.querySelectorAll(".speed-rot-preset-btn").forEach((btn) => {
      const rots = parseInt(btn.getAttribute("data-rotations"), 10);
      if (rots === this.rotations) {
        btn.classList.add("active");
      } else {
        btn.classList.remove("active");
      }
    });
  }

  renderPrizesEditor() {
    if (!this.prizesEditorList) return;

    if (this.prizes.length === 0) {
      this.prizesEditorList.innerHTML = `
        <div class="empty-winners" style="padding: 1.5rem;">
          لا توجد أي جائزة مضافة حتى الآن! أضف الجوائز أدناه لإنشاء العجلة 🎁
        </div>
      `;
      return;
    }

    const totalWeight = this.prizeWeights.reduce((s, w) => s + (Number(w) || 0), 0);

    this.prizesEditorList.innerHTML = this.prizes
      .map((prizeName, idx) => {
        const w = Number(this.prizeWeights[idx]) || 10;
        const pct = totalWeight > 0 ? ((w / totalWeight) * 100).toFixed(1) : "0.0";
        return `
        <div class="modern-prize-row" data-idx="${idx}">
          <div class="prize-row-main">
            <span class="prize-idx">#${idx + 1}</span>
            <input
              type="text"
              class="prize-name-input-modern"
              data-idx="${idx}"
              value="${prizeName.replace(/"/g, '&quot;')}"
              placeholder="اسم الجائزة..."
            />
          </div>

          <div class="prize-bar-container" title="نسبة الفوز: ${pct}%">
            <div class="prize-bar-fill" data-idx="${idx}" style="width: ${pct}%"></div>
          </div>

          <div class="prize-row-controls">
            <button class="step-btn minus" data-idx="${idx}" title="إنقاص الوزن 5">-</button>
            <input
              type="number"
              class="weight-num-input-modern"
              data-idx="${idx}"
              value="${w}"
              min="0"
              max="100"
            />
            <button class="step-btn plus" data-idx="${idx}" title="زيادة الوزن 5">+</button>
            <span class="pct-badge" data-idx="${idx}">${pct}%</span>
            <button class="delete-btn-modern" data-idx="${idx}" title="حذف الجائزة">✕</button>
          </div>
        </div>
      `;
      })
      .join("");

    // Bind Edit Prize Name (instant save as user types or changes)
    this.prizesEditorList.querySelectorAll(".prize-name-input-modern").forEach((input) => {
      const handler = (e) => {
        const idx = parseInt(e.target.dataset.idx, 10);
        const newName = e.target.value;
        if (newName.trim()) {
          this.prizes[idx] = newName.trim();
          this.saveState();
        }
      };
      input.addEventListener("input", handler);
      input.addEventListener("change", handler);
    });

    // Bind Delete Prize Button
    this.prizesEditorList.querySelectorAll(".delete-btn-modern").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = parseInt(btn.dataset.idx, 10);
        this.prizes.splice(idx, 1);
        this.prizeWeights.splice(idx, 1);
        this.renderPrizesEditor();
        this.updateBadges();
        this.saveState();
      });
    });

    // Bind Direct Number Inputs
    this.prizesEditorList.querySelectorAll(".weight-num-input-modern").forEach((numInput) => {
      numInput.addEventListener("input", (e) => {
        const idx = parseInt(e.target.dataset.idx, 10);
        const rawVal = e.target.value;
        if (rawVal === "") return; // Don't wipe weight while user is typing
        const val = Math.max(0, parseInt(rawVal, 10) || 0);
        this.updateSingleWeight(idx, val);
      });
      numInput.addEventListener("change", (e) => {
        const idx = parseInt(e.target.dataset.idx, 10);
        const val = Math.max(0, parseInt(e.target.value, 10) || 0);
        e.target.value = val;
        this.updateSingleWeight(idx, val);
      });
    });

    // Bind Step Buttons (- and +)
    this.prizesEditorList.querySelectorAll(".step-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = parseInt(btn.dataset.idx, 10);
        const current = Number(this.prizeWeights[idx]) || 0;
        const diff = btn.classList.contains("plus") ? 5 : -5;
        const val = Math.max(0, Math.min(100, current + diff));
        this.updateSingleWeight(idx, val);
      });
    });
  }

  updateSingleWeight(idx, val) {
    this.prizeWeights[idx] = Number(val) || 0;

    const numInput = this.prizesEditorList.querySelector(`.weight-num-input-modern[data-idx="${idx}"]`);
    if (numInput && document.activeElement !== numInput) {
      numInput.value = val;
    }

    this.refreshWeightPcts();
    this.saveState();
  }

  refreshWeightPcts() {
    const totalWeight = this.prizeWeights.reduce((s, w) => s + (Number(w) || 0), 0);
    this.prizes.forEach((_, idx) => {
      const w = Number(this.prizeWeights[idx]) || 0;
      const pct = totalWeight > 0 ? ((w / totalWeight) * 100).toFixed(1) : "0.0";

      const pill = this.prizesEditorList.querySelector(`.pct-badge[data-idx="${idx}"]`);
      if (pill) pill.textContent = `${pct}%`;

      const bar = this.prizesEditorList.querySelector(`.prize-bar-fill[data-idx="${idx}"]`);
      if (bar) bar.style.width = `${pct}%`;
    });
  }

  updateUI() {
    this.updateModeUI();
    this.updateBadges();
  }
}

// Initialize Admin App when DOM ready
document.addEventListener("DOMContentLoaded", () => {
  new AdminApp();
});
