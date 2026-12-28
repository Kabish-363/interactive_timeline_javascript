/**
 * CHRONICA — Application Controller & Entry Point
 * Vanilla ES6+ Module supporting index.html, pages/analytics.html, and pages/about.html.
 * Uses Canvas API, Web Audio API, IntersectionObserver, FileReader API, localStorage,
 * plus optional Chart.js (analytics) and Leaflet (interactive world map).
 */

import { storage } from "./storage.js";
import {
  ERA_STYLES,
  getEraStyle,
  renderEraPills,
  renderCategoryChips,
  renderHeroSpotlight,
  renderSpineTimeline,
  renderHorizontalRail,
  renderDossierBody,
  renderBookmarksList,
  showToast,
} from "./ui.js";

/* ── Subtle Synthesized Web Audio Engine ─────────────────────────────────── */
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = false;
  }

  ensureContext() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playTone(freq = 520, duration = 0.06, gainPeak = 0.035, type = "sine") {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  tick() {
    this.playTone(680, 0.04, 0.02, "triangle");
  }

  open() {
    this.playTone(440, 0.14, 0.032, "sine");
    window.setTimeout(() => this.playTone(660, 0.16, 0.024, "sine"), 55);
  }

  save() {
    this.playTone(587.33, 0.11, 0.028, "sine");
    window.setTimeout(() => this.playTone(880, 0.15, 0.022, "sine"), 65);
  }
}

/* ── Main App Class ──────────────────────────────────────────────────────── */
class ChronicaApp {
  constructor() {
    this.page = document.body.dataset.page || "timeline";
    this.basePath = this.page === "timeline" ? "." : "..";
    this.meta = null;
    this.allEvents = [];
    this.filteredEvents = [];
    this.sound = new SoundEngine();

    const prefs = storage.getPrefs();
    this.sound.enabled = Boolean(prefs.soundEnabled);

    this.state = {
      era: "all",
      category: "all",
      region: "all",
      query: "",
      yearMin: 1500,
      yearMax: 2026,
      sort: prefs.sort || "asc",
      onlyBookmarked: false,
      onlyLandmarks: false,
      view: prefs.view || "spine",
    };

    this.activeEventId = null;
    this.worldMap = null;
    this.worldMarkers = null;
    this.miniMap = null;
    this.revealObserver = null;
    this.eraSpyObserver = null;

    // Guided Tour state
    this.tour = {
      active: false,
      playing: false,
      index: 0,
      timer: null,
      progressTimer: null,
      durationMs: 6500,
      startedAt: 0,
    };
  }

  async init() {
    this.bindGlobalShell();
    try {
      const response = await fetch(`${this.basePath}/data/seed.json`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      this.meta = data.meta;
      this.rebuildEventList(data.events);
    } catch (err) {
      this.showProtocolWarning(err);
      return;
    }

    if (this.page === "timeline") {
      this.initTimelinePage();
    } else if (this.page === "analytics") {
      this.initAnalyticsPage();
    } else if (this.page === "about") {
      this.initAboutPage();
    }

    this.updateHeaderCounters();
  }

  rebuildEventList(seedEvents) {
    this.seedEvents = seedEvents;
    const custom = storage.getCustomEvents();
    this.allEvents = [...seedEvents, ...custom].sort((a, b) => {
      if (a.yearStart !== b.yearStart) return a.yearStart - b.yearStart;
      return (a.month || 0) - (b.month || 0);
    });
  }

  showProtocolWarning(err) {
    const notice = document.createElement("div");
    notice.className = "cors-warning";
    notice.innerHTML =
      window.location.protocol === "file:"
        ? `<strong>Heads up:</strong> ES Modules &amp; <code>fetch()</code> require HTTP. Run a local server (e.g., <code>python -m http.server 8000</code> or VS Code Live Server) inside the project folder.`
        : `<strong>Archive failed to load:</strong> ${err.message}`;
    document.body.prepend(notice);
  }

  bindGlobalShell() {
    // Header scroll shadow + top progress bar + back-to-top
    const header = document.querySelector(".site-header");
    const progress = document.querySelector(".scroll-progress");
    const backBtn = document.getElementById("backToTop");

    const onScroll = () => {
      const y = window.scrollY;
      header?.classList.toggle("scrolled", y > 16);
      backBtn?.classList.toggle("visible", y > 520);
      if (progress) {
        const docH = document.documentElement.scrollHeight - window.innerHeight;
        const pct = docH > 0 ? Math.min(100, Math.max(0, (y / docH) * 100)) : 0;
        progress.style.width = `${pct}%`;
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    backBtn?.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
      this.sound.tick();
    });

    // Sound toggle button
    const soundBtn = document.getElementById("soundToggleBtn");
    if (soundBtn) {
      this.syncSoundButton(soundBtn);
      soundBtn.addEventListener("click", () => {
        this.sound.enabled = !this.sound.enabled;
        storage.updatePrefs({ soundEnabled: this.sound.enabled });
        this.syncSoundButton(soundBtn);
        if (this.sound.enabled) {
          this.sound.save();
          showToast("Subtle audio feedback enabled");
        } else {
          showToast("Audio muted");
        }
      });
    }
  }

  syncSoundButton(btn) {
    btn.classList.toggle("active", this.sound.enabled);
    btn.setAttribute("aria-pressed", String(this.sound.enabled));
    btn.title = this.sound.enabled ? "Mute subtle UI sounds" : "Enable subtle UI sounds";
    const icon = btn.querySelector(".sound-icon");
    if (icon) icon.textContent = this.sound.enabled ? "🔊" : "🔇";
  }

  updateHeaderCounters() {
    const bmCount = storage.getBookmarks().size;
    const badge = document.getElementById("bookmarkCountBadge");
    if (badge) {
      badge.textContent = String(bmCount);
      badge.style.display = bmCount > 0 ? "inline-flex" : "none";
    }

    const totalEl = document.getElementById("statTotalEvents");
    const exploredEl = document.getElementById("statExploredCount");
    const bmEl = document.getElementById("statBookmarkCount");
    const progressFill = document.getElementById("exploredProgressFill");
    const readCount = storage.getReadIds().size;

    if (totalEl) totalEl.textContent = String(this.allEvents.length);
    if (exploredEl) exploredEl.textContent = `${readCount}/${this.allEvents.length}`;
    if (bmEl) bmEl.textContent = String(bmCount);
    if (progressFill && this.allEvents.length > 0) {
      progressFill.style.width = `${Math.round((readCount / this.allEvents.length) * 100)}%`;
    }
  }

  /* ── TIMELINE PAGE (index.html) ─────────────────────────────────────────── */
  initTimelinePage() {
    this.initHeroCanvas();
    this.initHeroSpotlight();
    this.populateRegionFilter();
    this.bindTimelineControls();
    this.bindDossierEvents();
    this.bindCustomEventModal();
    this.bindBookmarksModal();
    this.bindTourControls();
    this.bindKeyboardShortcuts();

    this.applyFiltersAndRender();
    this.initDensityScrubber();

    // Check URL hash deep-link
    const hashId = window.location.hash.replace("#", "");
    if (hashId && this.allEvents.some((e) => e.id === hashId)) {
      window.setTimeout(() => this.openDossier(hashId), 260);
    }
  }

  initHeroSpotlight() {
    const container = document.getElementById("heroSpotlight");
    if (!container) return;
    const landmarks = this.allEvents.filter((e) => e.landmark);
    const pick = landmarks[Math.floor(Math.random() * landmarks.length)] || this.allEvents[0];
    renderHeroSpotlight(container, pick);
    container.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-open-id]");
      if (btn) this.openDossier(btn.dataset.openId);
    });
  }

  initHeroCanvas() {
    const canvas = document.getElementById("heroCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let width = 0;
    let height = 0;
    let frame = 0;

    const palette = ["#B45309", "#0F766E", "#9F1239", "#1E40AF", "#6D28D9"];
    const nodes = Array.from({ length: 28 }, (_, i) => ({
      angle: (i / 28) * Math.PI * 2,
      radiusFactor: 0.22 + (i % 5) * 0.14,
      speed: 0.0007 + (i % 4) * 0.00035,
      size: 2 + (i % 3) * 1.1,
      color: palette[i % palette.length],
    }));

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      const cx = width * 0.82;
      const cy = height * 0.42;
      const maxR = Math.max(width, height) * 0.56;

      // Subtle concentric celestial meridians
      for (let i = 1; i <= 5; i++) {
        ctx.beginPath();
        ctx.arc(cx, cy, maxR * (i * 0.18), 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(120, 113, 108, ${0.09 - i * 0.012})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // Soft sweeping arc
      ctx.beginPath();
      ctx.arc(cx, cy, maxR * 0.54, frame * 0.001, frame * 0.001 + Math.PI * 0.65);
      ctx.strokeStyle = "rgba(180, 83, 9, 0.18)";
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Epoch dots orbiting gently
      for (const n of nodes) {
        const a = n.angle + (reduced ? 0 : frame * n.speed);
        const r = maxR * n.radiusFactor;
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        ctx.beginPath();
        ctx.arc(x, y, n.size, 0, Math.PI * 2);
        ctx.fillStyle = n.color;
        ctx.globalAlpha = 0.24;
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      if (!reduced) {
        frame++;
        window.requestAnimationFrame(draw);
      }
    };

    resize();
    draw();
    window.addEventListener("resize", resize);
  }

  initDensityScrubber() {
    const canvas = document.getElementById("densityCanvas");
    const tooltip = document.getElementById("scrubberTooltip");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const MIN_Y = 1500;
    const MAX_Y = 2026;
    const SPAN = MAX_Y - MIN_Y;
    const BUCKET = 5; // 5-year bins
    const binCount = Math.ceil((SPAN + 1) / BUCKET);

    const drawBars = (hoverYear = null) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const bins = new Array(binCount).fill(0);
      const binColors = new Array(binCount).fill("#B45309");

      for (const ev of this.allEvents) {
        const idx = Math.min(binCount - 1, Math.max(0, Math.floor((ev.yearStart - MIN_Y) / BUCKET)));
        bins[idx]++;
        binColors[idx] = getEraStyle(ev.eraId).color;
      }
      const maxBin = Math.max(1, ...bins);

      // Highlight selected year range
      const selStartX = ((this.state.yearMin - MIN_Y) / SPAN) * w;
      const selEndX = ((this.state.yearMax - MIN_Y) / SPAN) * w;
      ctx.fillStyle = "rgba(180, 83, 9, 0.06)";
      ctx.fillRect(selStartX, 0, Math.max(2, selEndX - selStartX), h);

      // Draw century tick lines
      ctx.font = "500 9px JetBrains Mono, monospace";
      ctx.fillStyle = "#A8A29E";
      for (let yr = 1500; yr <= 2000; yr += 100) {
        const x = ((yr - MIN_Y) / SPAN) * w;
        ctx.strokeStyle = "rgba(207, 194, 173, 0.5)";
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
        ctx.fillText(String(yr), x + 4, 10);
      }

      // Draw density bars
      const barW = Math.max(2, w / binCount - 1.5);
      for (let i = 0; i < binCount; i++) {
        const yVal = MIN_Y + i * BUCKET;
        const x = (i / binCount) * w;
        const inRange = yVal >= this.state.yearMin - BUCKET && yVal <= this.state.yearMax;
        const bh = Math.max(bins[i] > 0 ? 4 : 0, (bins[i] / maxBin) * (h - 14));
        ctx.fillStyle = binColors[i];
        ctx.globalAlpha = inRange ? (hoverYear && Math.abs(hoverYear - yVal) < 8 ? 1 : 0.72) : 0.16;
        ctx.beginPath();
        if (ctx.roundRect) {
          ctx.roundRect(x, h - bh - 2, barW, bh, [2, 2, 0, 0]);
        } else {
          ctx.rect(x, h - bh - 2, barW, bh);
        }
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      if (hoverYear !== null) {
        const hx = ((hoverYear - MIN_Y) / SPAN) * w;
        ctx.strokeStyle = "#1C1917";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(hx, 0);
        ctx.lineTo(hx, h);
        ctx.stroke();
      }
    };

    const getYearFromPointer = (clientX) => {
      const rect = canvas.getBoundingClientRect();
      const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
      return { year: Math.round(MIN_Y + ratio * SPAN), x: ratio * rect.width };
    };

    const jumpToYear = (year) => {
      // Find closest visible event
      const list = this.filteredEvents.length ? this.filteredEvents : this.allEvents;
      let closest = list[0];
      let bestDiff = Infinity;
      for (const ev of list) {
        const d = Math.abs(ev.yearStart - year);
        if (d < bestDiff) {
          bestDiff = d;
          closest = ev;
        }
      }
      if (!closest) return;
      const el = document.getElementById(`card-${closest.id}`);
      if (el && this.state.view === "spine") {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        this.sound.tick();
      } else if (this.state.view === "rail") {
        const railCard = document.querySelector(`.rail-card[data-open-id="${closest.id}"]`);
        railCard?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
      } else {
        this.openDossier(closest.id);
      }
    };

    let dragging = false;
    canvas.addEventListener("pointermove", (e) => {
      const { year, x } = getYearFromPointer(e.clientX);
      drawBars(year);
      if (tooltip) {
        const nearby = this.allEvents.filter((ev) => ev.yearStart >= year - 5 && ev.yearStart <= year + 5).length;
        tooltip.textContent = `${year} · ${nearby} event${nearby === 1 ? "" : "s"}`;
        tooltip.style.left = `${Math.min(Math.max(x, 54), canvas.getBoundingClientRect().width - 54)}px`;
        tooltip.classList.add("visible");
      }
      if (dragging) jumpToYear(year);
    });

    canvas.addEventListener("pointerdown", (e) => {
      dragging = true;
      const { year } = getYearFromPointer(e.clientX);
      jumpToYear(year);
    });

    window.addEventListener("pointerup", () => {
      dragging = false;
    });

    canvas.addEventListener("pointerleave", () => {
      drawBars(null);
      tooltip?.classList.remove("visible");
    });

    this.redrawScrubber = () => drawBars(null);
    window.addEventListener("resize", () => drawBars(null));
    drawBars(null);
  }

  populateRegionFilter() {
    const sel = document.getElementById("regionSelect");
    if (!sel) return;
    const regions = this.meta?.regions || ["Europe", "Asia", "Americas", "Middle East", "Africa", "Oceania", "Global"];
    for (const r of regions) {
      const opt = document.createElement("option");
      opt.value = r;
      opt.textContent = r;
      sel.appendChild(opt);
    }
  }

  bindTimelineControls() {
    // Hero buttons
    document.getElementById("startJourneyBtn")?.addEventListener("click", () => {
      document.querySelector(".controls-section")?.scrollIntoView({ behavior: "smooth" });
      this.sound.tick();
    });

    document.getElementById("surpriseMeBtn")?.addEventListener("click", () => {
      const pool = this.filteredEvents.length ? this.filteredEvents : this.allEvents;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      if (pick) this.openDossier(pick.id);
    });

    document.getElementById("startTourBtn")?.addEventListener("click", () => this.startTour());

    // Era Jump Pills
    document.getElementById("eraJumpPills")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-era]");
      if (!btn) return;
      this.state.era = btn.dataset.era;
      this.sound.tick();
      this.applyFiltersAndRender();
    });

    // Category Chips
    document.getElementById("categoryChips")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-category]");
      if (!btn) return;
      this.state.category = btn.dataset.category;
      this.sound.tick();
      this.applyFiltersAndRender();
    });

    // Search Input
    const searchInput = document.getElementById("searchInput");
    const searchClear = document.getElementById("searchClear");
    const searchKbd = document.querySelector(".search-kbd");
    let debounce;
    searchInput?.addEventListener("input", () => {
      const val = searchInput.value;
      searchClear?.classList.toggle("visible", val.length > 0);
      if (searchKbd) searchKbd.style.display = val.length > 0 ? "none" : "inline-block";
      window.clearTimeout(debounce);
      debounce = window.setTimeout(() => {
        this.state.query = val.trim();
        this.applyFiltersAndRender();
      }, 110);
    });

    searchClear?.addEventListener("click", () => {
      if (!searchInput) return;
      searchInput.value = "";
      searchClear.classList.remove("visible");
      if (searchKbd) searchKbd.style.display = "inline-block";
      this.state.query = "";
      this.applyFiltersAndRender();
      searchInput.focus();
    });

    // Region & Sort & Toggles
    document.getElementById("regionSelect")?.addEventListener("change", (e) => {
      this.state.region = e.target.value;
      this.sound.tick();
      this.applyFiltersAndRender();
    });

    document.getElementById("sortSelect")?.addEventListener("change", (e) => {
      this.state.sort = e.target.value;
      storage.updatePrefs({ sort: this.state.sort });
      this.sound.tick();
      this.applyFiltersAndRender();
    });

    const landmarkToggle = document.getElementById("landmarkFilterBtn");
    landmarkToggle?.addEventListener("click", () => {
      this.state.onlyLandmarks = !this.state.onlyLandmarks;
      landmarkToggle.classList.toggle("active", this.state.onlyLandmarks);
      this.sound.tick();
      this.applyFiltersAndRender();
    });

    const savedToggle = document.getElementById("savedFilterBtn");
    savedToggle?.addEventListener("click", () => {
      this.state.onlyBookmarked = !this.state.onlyBookmarked;
      savedToggle.classList.toggle("active", this.state.onlyBookmarked);
      this.sound.tick();
      this.applyFiltersAndRender();
    });

    // Dual Year Range Slider
    const minSlider = document.getElementById("yearMinSlider");
    const maxSlider = document.getElementById("yearMaxSlider");
    const minLabel = document.getElementById("yearMinLabel");
    const maxLabel = document.getElementById("yearMaxLabel");
    const fill = document.getElementById("sliderFill");

    const syncSliderVisual = () => {
      const lo = Number(minSlider?.value || 1500);
      const hi = Number(maxSlider?.value || 2026);
      if (minLabel) minLabel.textContent = String(lo);
      if (maxLabel) maxLabel.textContent = String(hi);
      if (fill) {
        const left = ((lo - 1500) / 526) * 100;
        const right = ((hi - 1500) / 526) * 100;
        fill.style.left = `${left}%`;
        fill.style.width = `${Math.max(1, right - left)}%`;
      }
    };

    const onSlider = (e) => {
      if (!minSlider || !maxSlider) return;
      let lo = Number(minSlider.value);
      let hi = Number(maxSlider.value);
      if (lo > hi - 10) {
        if (e.target === minSlider) lo = hi - 10;
        else hi = lo + 10;
        minSlider.value = String(lo);
        maxSlider.value = String(hi);
      }
      this.state.yearMin = lo;
      this.state.yearMax = hi;
      syncSliderVisual();
      this.applyFiltersAndRender();
    };
    minSlider?.addEventListener("input", onSlider);
    maxSlider?.addEventListener("input", onSlider);
    syncSliderVisual();

    // View Switcher
    document.querySelectorAll(".view-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.view === this.state.view);
      btn.addEventListener("click", () => {
        this.switchView(btn.dataset.view);
      });
    });

    // Reset button
    document.getElementById("resetFiltersBtn")?.addEventListener("click", () => this.resetFilters());

    // Timeline stage event delegation
    document.querySelector(".main-stage")?.addEventListener("click", (e) => {
      if (e.target.closest("#emptyResetBtn")) {
        this.resetFilters();
        return;
      }
      const bmBtn = e.target.closest("[data-bookmark-id]");
      if (bmBtn) {
        e.stopPropagation();
        const id = bmBtn.dataset.bookmarkId;
        const res = storage.toggleBookmark(id);
        this.sound.save();
        showToast(res.added ? "Saved to your bookmarks" : "Removed from bookmarks");
        this.updateHeaderCounters();
        this.applyFiltersAndRender();
        return;
      }
      const rdBtn = e.target.closest("[data-read-id]");
      if (rdBtn) {
        e.stopPropagation();
        const id = rdBtn.dataset.readId;
        const current = storage.getReadIds().has(id);
        storage.setRead(id, !current);
        this.sound.tick();
        showToast(!current ? "Marked as explored" : "Marked as unread");
        this.updateHeaderCounters();
        this.applyFiltersAndRender();
        return;
      }
      const openEl = e.target.closest("[data-open-id]");
      if (openEl) {
        this.openDossier(openEl.dataset.openId);
      }
    });

    // Keyboard activation on event cards
    document.querySelector(".main-stage")?.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === " ") && e.target.matches("[data-open-id]")) {
        e.preventDefault();
        this.openDossier(e.target.dataset.openId);
      }
    });

    // Horizontal Rail controls + wheel horizontal scroll
    const rail = document.getElementById("horizontalRail");
    const railProgress = document.getElementById("railProgressFill");
    document.getElementById("railPrevBtn")?.addEventListener("click", () => {
      rail?.scrollBy({ left: -680, behavior: "smooth" });
      this.sound.tick();
    });
    document.getElementById("railNextBtn")?.addEventListener("click", () => {
      rail?.scrollBy({ left: 680, behavior: "smooth" });
      this.sound.tick();
    });
    rail?.addEventListener("scroll", () => {
      if (!railProgress) return;
      const max = rail.scrollWidth - rail.clientWidth;
      const pct = max > 0 ? Math.min(100, Math.max(4, (rail.scrollLeft / max) * 100)) : 100;
      railProgress.style.width = `${pct}%`;
    });
    rail?.addEventListener(
      "wheel",
      (e) => {
        if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
          e.preventDefault();
          rail.scrollLeft += e.deltaY * 1.1;
        }
      },
      { passive: false }
    );
  }

  switchView(view) {
    this.state.view = view;
    storage.updatePrefs({ view });
    document.querySelectorAll(".view-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.view === view);
    });
    document.querySelectorAll(".view-panel").forEach((p) => {
      p.classList.toggle("active", p.dataset.panel === view);
    });
    this.sound.tick();
    if (view === "map") {
      this.ensureWorldMap();
      window.setTimeout(() => this.worldMap?.invalidateSize(), 120);
      this.updateWorldMapMarkers();
    }
  }

  resetFilters() {
    this.state.era = "all";
    this.state.category = "all";
    this.state.region = "all";
    this.state.query = "";
    this.state.yearMin = 1500;
    this.state.yearMax = 2026;
    this.state.onlyBookmarked = false;
    this.state.onlyLandmarks = false;

    const searchInput = document.getElementById("searchInput");
    if (searchInput) searchInput.value = "";
    document.getElementById("searchClear")?.classList.remove("visible");
    const kbd = document.querySelector(".search-kbd");
    if (kbd) kbd.style.display = "inline-block";

    const regionSel = document.getElementById("regionSelect");
    if (regionSel) regionSel.value = "all";
    document.getElementById("landmarkFilterBtn")?.classList.remove("active");
    document.getElementById("savedFilterBtn")?.classList.remove("active");

    const minS = document.getElementById("yearMinSlider");
    const maxS = document.getElementById("yearMaxSlider");
    if (minS) minS.value = "1500";
    if (maxS) maxS.value = "2026";
    document.getElementById("yearMinLabel").textContent = "1500";
    document.getElementById("yearMaxLabel").textContent = "2026";
    const fill = document.getElementById("sliderFill");
    if (fill) {
      fill.style.left = "0%";
      fill.style.width = "100%";
    }

    this.applyFiltersAndRender();
    showToast("Filters reset");
  }

  applyFiltersAndRender() {
    const q = this.state.query.toLowerCase();
    const bookmarks = storage.getBookmarks();
    const readIds = storage.getReadIds();

    let list = this.allEvents.filter((ev) => {
      if (this.state.era !== "all" && ev.eraId !== this.state.era) return false;
      if (this.state.category !== "all" && ev.category !== this.state.category) return false;
      if (this.state.region !== "all" && ev.region !== this.state.region) return false;
      if (ev.yearStart < this.state.yearMin || ev.yearStart > this.state.yearMax) return false;
      if (this.state.onlyBookmarked && !bookmarks.has(ev.id)) return false;
      if (this.state.onlyLandmarks && !ev.landmark) return false;
      if (q) {
        const hay = `${ev.displayDate} ${ev.title} ${ev.description} ${ev.region} ${ev.location} ${ev.category} ${(ev.tags || []).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (this.state.sort === "desc") {
      list = [...list].reverse();
    }
    this.filteredEvents = list;

    // Render controls metadata
    renderEraPills(document.getElementById("eraJumpPills"), this.meta.eras, this.allEvents, this.state.era);
    renderCategoryChips(document.getElementById("categoryChips"), this.meta.categories, this.state.category);

    const summary = document.getElementById("resultsCountText");
    if (summary) {
      summary.innerHTML = `Showing <strong>${list.length}</strong> of <strong>${this.allEvents.length}</strong> historical events`;
    }

    // Active view panel visibility
    document.querySelectorAll(".view-panel").forEach((p) => {
      p.classList.toggle("active", p.dataset.panel === this.state.view);
    });

    // Render Spine + Rail
    renderSpineTimeline(document.getElementById("spineTimeline"), list, this.meta.eras, {
      query: this.state.query,
      bookmarks,
      readIds,
    });

    renderHorizontalRail(document.getElementById("horizontalRail"), list, {
      query: this.state.query,
      bookmarks,
    });

    this.observeRevealCards();
    this.redrawScrubber?.();

    if (this.state.view === "map") {
      this.ensureWorldMap();
      this.updateWorldMapMarkers();
    }
  }

  observeRevealCards() {
    this.revealObserver?.disconnect();
    const cards = document.querySelectorAll(".timeline-item");
    if (!("IntersectionObserver" in window)) {
      cards.forEach((c) => c.classList.add("is-visible"));
      return;
    }
    this.revealObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            this.revealObserver.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.08, rootMargin: "0px 0px -24px 0px" }
    );
    cards.forEach((c, idx) => {
      // Immediately show top few items for crisp first paint
      if (idx < 4) c.classList.add("is-visible");
      else this.revealObserver.observe(c);
    });
  }

  /* ── WORLD MAP (Leaflet) ───────────────────────────────────────────────── */
  ensureWorldMap() {
    if (this.worldMap) return;
    const container = document.getElementById("worldMap");
    if (!container) return;

    if (typeof window.L === "undefined") {
      container.innerHTML = `<div class="map-fallback"><div><h3>Interactive Map Unavailable Offline</h3><p>Connect to the internet to load Leaflet &amp; CartoDB map tiles, or continue exploring the Spine and Rail views.</p></div></div>`;
      return;
    }

    this.worldMap = window.L.map(container, {
      center: [24, 15],
      zoom: 2,
      minZoom: 2,
      maxZoom: 9,
      scrollWheelZoom: true,
    });

    window.L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 18,
    }).addTo(this.worldMap);

    this.worldMarkers = window.L.layerGroup().addTo(this.worldMap);
    container.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-map-open]");
      if (btn) this.openDossier(btn.dataset.mapOpen);
    });
  }

  updateWorldMapMarkers() {
    if (!this.worldMap || !this.worldMarkers || typeof window.L === "undefined") return;
    this.worldMarkers.clearLayers();
    const bounds = [];

    for (const ev of this.filteredEvents) {
      if (typeof ev.lat !== "number" || typeof ev.lng !== "number") continue;
      const style = getEraStyle(ev.eraId);
      // Tiny deterministic jitter so events in the same capital don't fully overlap
      const hash = Number(ev.id.replace(/\D/g, "")) || 1;
      const jLat = ((hash % 7) - 3) * 0.16;
      const jLng = (((hash * 3) % 7) - 3) * 0.16;

      const marker = window.L.circleMarker([ev.lat + jLat, ev.lng + jLng], {
        radius: ev.landmark ? 8 : 6,
        fillColor: style.color,
        color: "#FFFFFF",
        weight: 2,
        opacity: 1,
        fillOpacity: 0.88,
      });

      marker.bindPopup(`
        <div class="map-popup">
          <div class="map-popup-date" style="color:${style.color};">${ev.displayDate} · ${ev.era}</div>
          <div class="map-popup-title">${ev.title}</div>
          <div class="map-popup-loc">📍 ${ev.location}</div>
          <button class="map-popup-btn" type="button" data-map-open="${ev.id}">Open Dossier →</button>
        </div>
      `);

      marker.addTo(this.worldMarkers);
      bounds.push([ev.lat, ev.lng]);
    }

    if (bounds.length > 0 && this.filteredEvents.length < this.allEvents.length) {
      this.worldMap.fitBounds(bounds, { padding: [36, 36], maxZoom: 5 });
    }
  }

  /* ── DOSSIER SLIDE-OVER DRAWER ─────────────────────────────────────────── */
  bindDossierEvents() {
    const drawer = document.getElementById("dossierDrawer");
    const overlay = document.getElementById("modalOverlay");

    document.getElementById("closeDrawerBtn")?.addEventListener("click", () => this.closeOverlays());
    overlay?.addEventListener("click", () => this.closeOverlays());

    document.getElementById("drawerPrevBtn")?.addEventListener("click", () => this.stepDossier(-1));
    document.getElementById("drawerNextBtn")?.addEventListener("click", () => this.stepDossier(1));

    drawer?.addEventListener("click", (e) => {
      const openRel = e.target.closest("[data-open-id]");
      if (openRel) {
        this.openDossier(openRel.dataset.openId);
        return;
      }

      if (e.target.closest("#drawerBookmarkBtn") && this.activeEventId) {
        const res = storage.toggleBookmark(this.activeEventId);
        this.sound.save();
        showToast(res.added ? "Bookmarked event" : "Removed bookmark");
        this.updateHeaderCounters();
        this.renderCurrentDossierContent();
        this.applyFiltersAndRender();
      }

      if (e.target.closest("#drawerReadBtn") && this.activeEventId) {
        const curr = storage.getReadIds().has(this.activeEventId);
        storage.setRead(this.activeEventId, !curr);
        this.sound.tick();
        this.updateHeaderCounters();
        this.renderCurrentDossierContent();
        this.applyFiltersAndRender();
      }

      if (e.target.closest("#drawerCopyBtn") && this.activeEventId) {
        const ev = this.allEvents.find((x) => x.id === this.activeEventId);
        if (ev) {
          const url = `${window.location.origin}${window.location.pathname}#${ev.id}`;
          const citation = `${ev.displayDate} — ${ev.title}: ${ev.description} (${ev.location}). Source: Chronica Timeline (${url})`;
          navigator.clipboard?.writeText(citation).then(
            () => showToast("Citation & link copied to clipboard"),
            () => showToast("Could not access clipboard")
          );
        }
      }

      if (e.target.closest("#drawerDeleteBtn") && this.activeEventId) {
        if (window.confirm("Delete this custom event from your local archive?")) {
          storage.deleteCustomEvent(this.activeEventId);
          this.rebuildEventList(this.seedEvents);
          this.closeOverlays();
          this.updateHeaderCounters();
          this.applyFiltersAndRender();
          showToast("Custom event deleted");
        }
      }
    });

    drawer?.addEventListener("input", (e) => {
      if (e.target.id === "drawerNoteInput" && this.activeEventId) {
        storage.saveNote(this.activeEventId, e.target.value);
        const status = document.getElementById("drawerNoteStatus");
        if (status) status.textContent = "Saved locally just now.";
      }
    });
  }

  openDossier(id) {
    const ev = this.allEvents.find((x) => x.id === id);
    if (!ev) return;
    this.activeEventId = id;
    history.replaceState(null, "", `#${id}`);

    // Automatically mark as explored when opened
    storage.setRead(id, true);
    this.updateHeaderCounters();

    const drawer = document.getElementById("dossierDrawer");
    const overlay = document.getElementById("modalOverlay");
    const style = getEraStyle(ev.eraId);
    drawer?.style.setProperty("--drawer-color", style.color);

    this.renderCurrentDossierContent();
    drawer?.classList.add("open");
    drawer?.setAttribute("aria-hidden", "false");
    overlay?.classList.add("open");
    document.body.style.overflow = "hidden";
    this.sound.open();

    // Sync subtle explored checkmark in timeline behind drawer
    const cardBtn = document.querySelector(`[data-read-id="${id}"]`);
    cardBtn?.classList.add("read");
  }

  renderCurrentDossierContent() {
    const ev = this.allEvents.find((x) => x.id === this.activeEventId);
    const body = document.getElementById("drawerBody");
    if (!ev || !body) return;

    const list = this.filteredEvents.length ? this.filteredEvents : this.allEvents;
    const pos = list.findIndex((x) => x.id === ev.id);
    const counter = document.getElementById("drawerIndexLabel");
    if (counter) {
      counter.textContent = pos >= 0 ? `${pos + 1} / ${list.length}` : `${ev.displayDate}`;
    }

    const related = this.allEvents
      .filter((x) => x.id !== ev.id && (x.eraId === ev.eraId || x.region === ev.region))
      .sort((a, b) => Math.abs(a.yearStart - ev.yearStart) - Math.abs(b.yearStart - ev.yearStart))
      .slice(0, 4);

    renderDossierBody(body, ev, {
      isBookmarked: storage.getBookmarks().has(ev.id),
      isRead: storage.getReadIds().has(ev.id),
      note: storage.getNote(ev.id),
      related,
    });

    // Render mini Leaflet map inside drawer
    this.miniMap?.remove();
    this.miniMap = null;
    const miniEl = document.getElementById("drawerMiniMap");
    if (miniEl && typeof window.L !== "undefined" && typeof ev.lat === "number") {
      window.setTimeout(() => {
        if (!document.getElementById("drawerMiniMap")) return;
        const style = getEraStyle(ev.eraId);
        this.miniMap = window.L.map("drawerMiniMap", {
          center: [ev.lat, ev.lng],
          zoom: 4,
          zoomControl: false,
          attributionControl: false,
        });
        window.L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 18,
        }).addTo(this.miniMap);
        window.L.circleMarker([ev.lat, ev.lng], {
          radius: 9,
          fillColor: style.color,
          color: "#fff",
          weight: 2.5,
          fillOpacity: 0.95,
        }).addTo(this.miniMap);
      }, 140);
    } else if (miniEl) {
      miniEl.innerHTML = `<div style="height:100%;display:grid;place-items:center;font-family:var(--font-mono);font-size:0.78rem;color:var(--ink-muted);">📍 ${ev.location} (${ev.lat}°, ${ev.lng}°)</div>`;
    }
  }

  stepDossier(delta) {
    const list = this.filteredEvents.length ? this.filteredEvents : this.allEvents;
    if (!list.length) return;
    let idx = list.findIndex((x) => x.id === this.activeEventId);
    if (idx < 0) idx = 0;
    const nextIdx = (idx + delta + list.length) % list.length;
    this.openDossier(list[nextIdx].id);
  }

  closeOverlays() {
    document.getElementById("dossierDrawer")?.classList.remove("open");
    document.getElementById("dossierDrawer")?.setAttribute("aria-hidden", "true");
    document.getElementById("customEventModal")?.classList.remove("open");
    document.getElementById("bookmarksModal")?.classList.remove("open");
    document.getElementById("modalOverlay")?.classList.remove("open");
    document.body.style.overflow = "";
    this.miniMap?.remove();
    this.miniMap = null;
    if (window.location.hash) {
      history.replaceState(null, "", window.location.pathname + window.location.search);
    }
  }

  /* ── BOOKMARKS MODAL ───────────────────────────────────────────────────── */
  bindBookmarksModal() {
    const openBtn = document.getElementById("openBookmarksBtn");
    const modal = document.getElementById("bookmarksModal");
    const overlay = document.getElementById("modalOverlay");
    const listEl = document.getElementById("bookmarksModalBody");

    const refresh = () => {
      const bmSet = storage.getBookmarks();
      const events = this.allEvents.filter((e) => bmSet.has(e.id));
      renderBookmarksList(listEl, events);
    };

    openBtn?.addEventListener("click", () => {
      this.closeOverlays();
      refresh();
      modal?.classList.add("open");
      overlay?.classList.add("open");
      document.body.style.overflow = "hidden";
      this.sound.tick();
    });

    document.getElementById("closeBookmarksBtn")?.addEventListener("click", () => this.closeOverlays());

    listEl?.addEventListener("click", (e) => {
      const rem = e.target.closest("[data-bm-remove]");
      if (rem) {
        e.stopPropagation();
        storage.toggleBookmark(rem.dataset.bmRemove);
        this.updateHeaderCounters();
        refresh();
        this.applyFiltersAndRender();
        return;
      }
      const open = e.target.closest("[data-bm-open]");
      if (open) {
        this.closeOverlays();
        this.openDossier(open.dataset.bmOpen);
      }
    });
  }

  /* ── ADD CUSTOM EVENT MODAL ────────────────────────────────────────────── */
  bindCustomEventModal() {
    const modal = document.getElementById("customEventModal");
    const overlay = document.getElementById("modalOverlay");
    const form = document.getElementById("customEventForm");

    document.getElementById("openAddEventBtn")?.addEventListener("click", () => {
      this.closeOverlays();
      modal?.classList.add("open");
      overlay?.classList.add("open");
      document.body.style.overflow = "hidden";
      this.sound.tick();
    });

    document.getElementById("closeAddEventBtn")?.addEventListener("click", () => this.closeOverlays());
    document.getElementById("cancelAddEventBtn")?.addEventListener("click", () => this.closeOverlays());

    form?.addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const year = Math.min(2026, Math.max(1500, Number(fd.get("year")) || 2000));
      const title = String(fd.get("title") || "").trim();
      const desc = String(fd.get("description") || "").trim();
      if (!title || !desc) return;

      const eraInfo = this.inferEra(year);
      const newEvent = {
        id: `custom-${Date.now()}`,
        yearStart: year,
        yearEnd: year,
        month: null,
        displayDate: String(year),
        era: eraInfo.label,
        eraId: eraInfo.id,
        eraSpan: eraInfo.span,
        title,
        description: desc,
        category: String(fd.get("category") || "Empires & Politics"),
        region: String(fd.get("region") || "Global"),
        location: String(fd.get("location") || fd.get("region") || "Global").trim(),
        lat: Number(fd.get("lat")) || 20,
        lng: Number(fd.get("lng")) || 0,
        landmark: fd.get("landmark") === "on",
        tags: ["Custom"],
        custom: true,
      };

      storage.addCustomEvent(newEvent);
      this.rebuildEventList(this.seedEvents);
      form.reset();
      this.closeOverlays();
      this.updateHeaderCounters();
      this.applyFiltersAndRender();
      this.sound.save();
      showToast(`Added "${newEvent.title}" (${year})`);
    });
  }

  inferEra(year) {
    if (year < 1800) return { id: "early-modern", label: "Early Modern", span: "1500–1799" };
    if (year < 1900) return { id: "nineteenth-century", label: "19th Century", span: "1800–1899" };
    if (year < 1945) return { id: "world-1900-1945", label: "World 1900–1945", span: "1900–1945" };
    if (year < 2000) return { id: "world-1945-1999", label: "World 1945–1999", span: "1945–1999" };
    return { id: "twenty-first-century", label: "21st Century", span: "2000–2026" };
  }

  /* ── GUIDED TOUR MODE ──────────────────────────────────────────────────── */
  bindTourControls() {
    document.getElementById("tourPrevBtn")?.addEventListener("click", () => this.advanceTour(-1));
    document.getElementById("tourNextBtn")?.addEventListener("click", () => this.advanceTour(1));
    document.getElementById("tourPlayPauseBtn")?.addEventListener("click", () => this.toggleTourPlay());
    document.getElementById("tourStopBtn")?.addEventListener("click", () => this.stopTour());
  }

  startTour() {
    const list = this.filteredEvents.length ? this.filteredEvents : this.allEvents;
    if (!list.length) return;
    this.tour.active = true;
    this.tour.playing = true;
    this.tour.index = 0;
    document.getElementById("tourBar")?.classList.add("active");
    this.showTourStep();
  }

  showTourStep() {
    const list = this.filteredEvents.length ? this.filteredEvents : this.allEvents;
    const ev = list[this.tour.index];
    if (!ev) return;

    document.getElementById("tourStepLabel").textContent = `Guided Tour · ${this.tour.index + 1} of ${list.length} · ${ev.displayDate}`;
    document.getElementById("tourTitleLabel").textContent = ev.title;
    document.getElementById("tourPlayPauseBtn").textContent = this.tour.playing ? "⏸" : "▶";

    // Scroll timeline card into view
    const card = document.getElementById(`card-${ev.id}`);
    if (card && this.state.view === "spine") {
      card.scrollIntoView({ behavior: "smooth", block: "center" });
    } else if (this.state.view === "rail") {
      const rCard = document.querySelector(`.rail-card[data-open-id="${ev.id}"]`);
      rCard?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    } else if (this.worldMap) {
      this.worldMap.flyTo([ev.lat, ev.lng], 4, { duration: 1 });
    }

    this.scheduleTourTimer();
  }

  scheduleTourTimer() {
    window.clearTimeout(this.tour.timer);
    window.clearInterval(this.tour.progressTimer);
    const fill = document.getElementById("tourProgressFill");
    if (fill) fill.style.width = "0%";
    if (!this.tour.playing || !this.tour.active) return;

    this.tour.startedAt = Date.now();
    this.tour.progressTimer = window.setInterval(() => {
      const elapsed = Date.now() - this.tour.startedAt;
      const pct = Math.min(100, (elapsed / this.tour.durationMs) * 100);
      if (fill) fill.style.width = `${pct}%`;
    }, 90);

    this.tour.timer = window.setTimeout(() => {
      this.advanceTour(1);
    }, this.tour.durationMs);
  }

  advanceTour(delta) {
    const list = this.filteredEvents.length ? this.filteredEvents : this.allEvents;
    if (!list.length) return;
    this.tour.index = (this.tour.index + delta + list.length) % list.length;
    this.sound.tick();
    this.showTourStep();
  }

  toggleTourPlay() {
    this.tour.playing = !this.tour.playing;
    document.getElementById("tourPlayPauseBtn").textContent = this.tour.playing ? "⏸" : "▶";
    this.scheduleTourTimer();
  }

  stopTour() {
    this.tour.active = false;
    this.tour.playing = false;
    window.clearTimeout(this.tour.timer);
    window.clearInterval(this.tour.progressTimer);
    document.getElementById("tourBar")?.classList.remove("active");
  }

  /* ── KEYBOARD SHORTCUTS ────────────────────────────────────────────────── */
  bindKeyboardShortcuts() {
    document.addEventListener("keydown", (e) => {
      const inInput = ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName);
      if (e.key === "Escape") {
        this.closeOverlays();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        document.getElementById("searchInput")?.focus();
        return;
      }
      if (inInput) return;

      if (e.key === "/") {
        e.preventDefault();
        document.getElementById("searchInput")?.focus();
      } else if (e.key === "ArrowRight" && document.getElementById("dossierDrawer")?.classList.contains("open")) {
        this.stepDossier(1);
      } else if (e.key === "ArrowLeft" && document.getElementById("dossierDrawer")?.classList.contains("open")) {
        this.stepDossier(-1);
      } else if (e.key.toLowerCase() === "r") {
        const pool = this.filteredEvents.length ? this.filteredEvents : this.allEvents;
        const pick = pool[Math.floor(Math.random() * pool.length)];
        if (pick) this.openDossier(pick.id);
      }
    });
  }

  /* ── ANALYTICS PAGE (pages/analytics.html) ─────────────────────────────── */
  initAnalyticsPage() {
    const events = this.allEvents;
    const readIds = storage.getReadIds();
    const bmIds = storage.getBookmarks();

    // Compute busiest decade
    const decadeCounts = {};
    for (const ev of events) {
      const d = Math.floor(ev.yearStart / 10) * 10;
      decadeCounts[d] = (decadeCounts[d] || 0) + 1;
    }
    const [topDecade, topDecadeCount] = Object.entries(decadeCounts).sort((a, b) => b[1] - a[1])[0] || ["1940", 0];

    document.getElementById("kpiTotal").textContent = String(events.length);
    document.getElementById("kpiLandmarks").textContent = String(events.filter((e) => e.landmark).length);
    document.getElementById("kpiBusiestDecade").textContent = `${topDecade}s`;
    document.getElementById("kpiBusiestNote").textContent = `${topDecadeCount} recorded events`;
    const pct = events.length ? Math.round((readIds.size / events.length) * 100) : 0;
    document.getElementById("kpiProgress").textContent = `${pct}%`;
    document.getElementById("kpiProgressNote").textContent = `${readIds.size} explored · ${bmIds.size} saved`;

    if (typeof window.Chart === "undefined") {
      document.querySelectorAll(".chart-wrap").forEach((el) => {
        el.innerHTML = `<div style="height:100%;display:grid;place-items:center;color:var(--ink-muted);text-align:center;">Chart.js CDN unavailable offline.</div>`;
      });
      return;
    }

    window.Chart.defaults.font.family = '"Inter", system-ui, sans-serif';
    window.Chart.defaults.color = "#57534E";

    // 1. Events per 25-year period
    const buckets = {};
    for (let y = 1500; y <= 2025; y += 25) {
      buckets[y] = 0;
    }
    for (const ev of events) {
      const b = Math.min(2025, Math.floor((ev.yearStart - 1500) / 25) * 25 + 1500);
      buckets[b] = (buckets[b] || 0) + 1;
    }
    const bucketLabels = Object.keys(buckets).map((y) => (Number(y) === 2025 ? "2025+" : `${y}`));
    const bucketValues = Object.values(buckets);
    const bucketColors = Object.keys(buckets).map((y) => {
      const yr = Number(y);
      if (yr < 1800) return ERA_STYLES["early-modern"].color;
      if (yr < 1900) return ERA_STYLES["nineteenth-century"].color;
      if (yr < 1945) return ERA_STYLES["world-1900-1945"].color;
      if (yr < 2000) return ERA_STYLES["world-1945-1999"].color;
      return ERA_STYLES["twenty-first-century"].color;
    });

    new window.Chart(document.getElementById("chartTimelineDensity"), {
      type: "bar",
      data: {
        labels: bucketLabels,
        datasets: [
          {
            label: "Historical Events",
            data: bucketValues,
            backgroundColor: bucketColors,
            borderRadius: 6,
            maxBarThickness: 38,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          y: { beginAtZero: true, grid: { color: "#E8E1D4" } },
          x: { grid: { display: false } },
        },
      },
    });

    // 2. Category Doughnut
    const catCounts = {};
    for (const ev of events) {
      catCounts[ev.category] = (catCounts[ev.category] || 0) + 1;
    }
    new window.Chart(document.getElementById("chartCategories"), {
      type: "doughnut",
      data: {
        labels: Object.keys(catCounts),
        datasets: [
          {
            data: Object.values(catCounts),
            backgroundColor: ["#9F1239", "#B45309", "#1E40AF", "#0F766E", "#6D28D9", "#57534E"],
            borderColor: "#FFFFFF",
            borderWidth: 3,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: "62%",
        plugins: {
          legend: { position: "bottom", labels: { padding: 14, boxWidth: 12 } },
        },
      },
    });

    // 3. Regions Horizontal Bar
    const regCounts = {};
    for (const ev of events) {
      regCounts[ev.region] = (regCounts[ev.region] || 0) + 1;
    }
    const sortedReg = Object.entries(regCounts).sort((a, b) => b[1] - a[1]);
    new window.Chart(document.getElementById("chartRegions"), {
      type: "bar",
      data: {
        labels: sortedReg.map((x) => x[0]),
        datasets: [
          {
            label: "Events",
            data: sortedReg.map((x) => x[1]),
            backgroundColor: "#1E40AF",
            borderRadius: 6,
          },
        ],
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { beginAtZero: true, grid: { color: "#E8E1D4" } },
          y: { grid: { display: false } },
        },
      },
    });

    // 4. Era Stacked by Category
    const eras = this.meta.eras;
    const cats = this.meta.categories;
    const catColors = ["#9F1239", "#B45309", "#0F766E", "#1E40AF", "#6D28D9", "#78716C"];

    new window.Chart(document.getElementById("chartEraBreakdown"), {
      type: "bar",
      data: {
        labels: eras.map((e) => e.label),
        datasets: cats.map((cat, i) => ({
          label: cat,
          data: eras.map((era) => events.filter((ev) => ev.eraId === era.id && ev.category === cat).length),
          backgroundColor: catColors[i % catColors.length],
          borderRadius: 3,
        })),
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: "bottom", labels: { padding: 12, boxWidth: 12 } } },
        scales: {
          x: { stacked: true, grid: { display: false } },
          y: { stacked: true, beginAtZero: true, grid: { color: "#E8E1D4" } },
        },
      },
    });
  }

  /* ── ABOUT & DATA IMPORT PAGE (pages/about.html) ───────────────────────── */
  initAboutPage() {
    const dropzone = document.getElementById("importDropzone");
    const fileInput = document.getElementById("importFileInput");
    const status = document.getElementById("importStatus");

    const handleFile = (file) => {
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const text = String(reader.result || "");
          if (file.name.endsWith(".json")) {
            const parsed = JSON.parse(text);
            if (Array.isArray(parsed.customEvents) || Array.isArray(parsed.bookmarks)) {
              storage.importSnapshot(parsed);
              if (status) status.textContent = `Restored backup snapshot from "${file.name}".`;
            } else if (Array.isArray(parsed)) {
              const res = storage.addCustomEventsBulk(parsed);
              if (status) status.textContent = `Imported ${res.added} custom events from "${file.name}".`;
            }
          } else {
            // Parse plain text lines formatted as "YYYY Description"
            const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
            const parsedEvents = [];
            for (const line of lines) {
              const m = line.match(/^(\d{4})(?:[–-](\d{2,4}))?\s+(.+)$/);
              if (!m) continue;
              const year = Number(m[1]);
              if (year < 1500 || year > 2026) continue;
              const eraInfo = this.inferEra(year);
              const desc = m[3].trim();
              parsedEvents.push({
                id: `import-${year}-${parsedEvents.length}-${Date.now()}`,
                yearStart: year,
                yearEnd: year,
                month: null,
                displayDate: String(year),
                era: eraInfo.label,
                eraId: eraInfo.id,
                eraSpan: eraInfo.span,
                title: desc.split(/[.:;—]/)[0].slice(0, 62),
                description: desc,
                category: "Empires & Politics",
                region: "Global",
                location: "Imported Entry",
                lat: 20 + (parsedEvents.length % 10),
                lng: -10 + (parsedEvents.length % 25) * 3,
                landmark: false,
                tags: ["Imported"],
                custom: true,
              });
            }
            if (parsedEvents.length === 0) {
              throw new Error("No lines matched 'YYYY Description' between 1500 and 2026.");
            }
            const res = storage.addCustomEventsBulk(parsedEvents);
            if (status) status.textContent = `Imported ${res.added} events from "${file.name}". Open Timeline to explore them!`;
          }
          this.updateHeaderCounters();
          this.sound.save();
          showToast("File imported successfully");
        } catch (err) {
          if (status) status.textContent = `Import error: ${err.message}`;
        }
      };
      reader.readAsText(file);
    };

    dropzone?.addEventListener("click", () => fileInput?.click());
    dropzone?.addEventListener("dragover", (e) => {
      e.preventDefault();
      dropzone.classList.add("dragover");
    });
    dropzone?.addEventListener("dragleave", () => dropzone.classList.remove("dragover"));
    dropzone?.addEventListener("drop", (e) => {
      e.preventDefault();
      dropzone.classList.remove("dragover");
      handleFile(e.dataTransfer?.files?.[0]);
    });
    fileInput?.addEventListener("change", () => handleFile(fileInput.files?.[0]));

    // Export Backup
    document.getElementById("exportDataBtn")?.addEventListener("click", () => {
      const snap = storage.exportSnapshot();
      const blob = new Blob([JSON.stringify(snap, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `chronica-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      this.sound.save();
      showToast("Archive backup downloaded");
    });

    // Reset Local Data
    document.getElementById("resetDataBtn")?.addEventListener("click", () => {
      if (window.confirm("Clear all bookmarks, notes, explored status, and custom events?")) {
        storage.resetAll();
        this.updateHeaderCounters();
        showToast("Local progress cleared");
        if (status) status.textContent = "All saved bookmarks, notes, and custom events were cleared.";
      }
    });
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const app = new ChronicaApp();
  app.init();
});
