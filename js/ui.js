/**
 * CHRONICA — DOM Rendering Functions
 * Pure, XSS-safe rendering utilities for timeline cards, horizontal rail,
 * era jump bar, spotlight hero, dossier drawer, modals, and toast feedback.
 */

export const ERA_STYLES = {
  "early-modern": { color: "#B45309", bg: "#FEF3C7", label: "Early Modern", span: "1500–1799" },
  "nineteenth-century": { color: "#0F766E", bg: "#CCFBF1", label: "19th Century", span: "1800–1899" },
  "world-1900-1945": { color: "#9F1239", bg: "#FFE4E6", label: "World 1900–1945", span: "1900–1945" },
  "world-1945-1999": { color: "#1E40AF", bg: "#DBEAFE", label: "World 1945–1999", span: "1945–1999" },
  "twenty-first-century": { color: "#6D28D9", bg: "#EDE9FE", label: "21st Century", span: "2000–2026" },
};

const ICONS = {
  bookmark: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg>`,
  bookmarkFill: `<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg>`,
  check: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`,
  pin: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>`,
  star: `<svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`,
  copy: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>`,
  trash: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>`,
};

export function escapeHTML(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function highlightQuery(text, query) {
  const safe = escapeHTML(text);
  const q = String(query || "").trim();
  if (!q) return safe;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  try {
    const regex = new RegExp(`(${escaped})`, "gi");
    return safe.replace(regex, `<mark class="hl">$1</mark>`);
  } catch {
    return safe;
  }
}

export function getEraStyle(eraId) {
  return ERA_STYLES[eraId] || ERA_STYLES["early-modern"];
}

export function renderEraPills(container, eras, events, activeEra) {
  if (!container) return;
  const counts = {};
  for (const ev of events) {
    counts[ev.eraId] = (counts[ev.eraId] || 0) + 1;
  }

  const allActive = activeEra === "all" ? "active" : "";
  let html = `
    <button class="era-pill ${allActive}" data-era="all" type="button">
      <span>All Eras</span>
      <span class="count">${events.length}</span>
    </button>
  `;

  for (const era of eras) {
    const isActive = activeEra === era.id ? "active" : "";
    const count = counts[era.id] || 0;
    html += `
      <button
        class="era-pill ${isActive}"
        data-era="${escapeHTML(era.id)}"
        type="button"
        style="--pill-color:${era.color};--pill-bg:${era.bg};"
      >
        <span class="dot"></span>
        <span>${escapeHTML(era.label)}</span>
        <span class="count">${count}</span>
      </button>
    `;
  }
  container.innerHTML = html;
}

export function renderCategoryChips(container, categories, activeCategory) {
  if (!container) return;
  let html = `<button class="chip-btn ${activeCategory === "all" ? "active" : ""}" data-category="all" type="button">All Topics</button>`;
  for (const cat of categories) {
    const active = activeCategory === cat ? "active" : "";
    html += `<button class="chip-btn ${active}" data-category="${escapeHTML(cat)}" type="button">${escapeHTML(cat)}</button>`;
  }
  container.innerHTML = html;
}

export function renderHeroSpotlight(container, event) {
  if (!container || !event) return;
  const style = getEraStyle(event.eraId);
  container.style.setProperty("--spotlight-color", style.color);
  container.innerHTML = `
    <div class="spotlight-label">
      <span>Featured Turning Point</span>
      <span>${escapeHTML(event.era)}</span>
    </div>
    <div class="spotlight-year">${escapeHTML(event.displayDate)}</div>
    <h2 class="spotlight-title">${escapeHTML(event.title)}</h2>
    <p class="spotlight-desc">${escapeHTML(event.description)}</p>
    <div class="spotlight-footer">
      <span class="meta-pill">${ICONS.pin} ${escapeHTML(event.location)}</span>
      <button class="btn btn-primary btn-sm" type="button" data-open-id="${escapeHTML(event.id)}">
        Open Dossier →
      </button>
    </div>
  `;
}

export function renderSpineTimeline(container, events, eras, { query, bookmarks, readIds }) {
  if (!container) return;

  if (events.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">📜</div>
        <h3 class="empty-title">No matching records in the archive</h3>
        <p class="empty-desc">Try loosening your search query, expanding the year span, or resetting active filters.</p>
        <button class="btn btn-secondary" type="button" id="emptyResetBtn">Reset All Filters</button>
      </div>
    `;
    return;
  }

  // Group events sequentially by era while preserving current sort order
  const groups = [];
  let currentGroup = null;
  for (const ev of events) {
    if (!currentGroup || currentGroup.eraId !== ev.eraId) {
      const eraMeta = eras.find((e) => e.id === ev.eraId) || {
        id: ev.eraId,
        label: ev.era,
        span: ev.eraSpan,
        color: getEraStyle(ev.eraId).color,
        bg: getEraStyle(ev.eraId).bg,
        description: "",
      };
      currentGroup = { eraId: ev.eraId, meta: eraMeta, items: [] };
      groups.push(currentGroup);
    }
    currentGroup.items.push(ev);
  }

  let html = "";
  for (const group of groups) {
    const m = group.meta;
    html += `
      <section class="era-section" data-era-section="${escapeHTML(m.id)}" id="era-${escapeHTML(m.id)}" style="--era-color:${m.color};--era-bg:${m.bg};">
        <div class="era-banner">
          <div class="era-banner-watermark" aria-hidden="true">${escapeHTML(m.span)}</div>
          <div>
            <div class="era-banner-kicker">${escapeHTML(m.span)}</div>
            <h2 class="era-banner-title">${escapeHTML(m.label)}</h2>
            <p class="era-banner-desc">${escapeHTML(m.description || "")}</p>
          </div>
          <span class="era-banner-count">${group.items.length} ${group.items.length === 1 ? "event" : "events"}</span>
        </div>
        <div class="timeline-spine">
    `;

    group.items.forEach((ev, idx) => {
      const side = idx % 2 === 0 ? "side-left" : "side-right";
      const isBm = bookmarks.has(ev.id);
      const isRead = readIds.has(ev.id);
      const watermarkYear = ev.yearStart;

      html += `
        <article
          class="timeline-item ${side} ${ev.landmark ? "is-landmark" : ""}"
          data-event-id="${escapeHTML(ev.id)}"
          data-year="${ev.yearStart}"
          id="card-${escapeHTML(ev.id)}"
        >
          <div class="event-card ${ev.landmark ? "is-landmark" : ""} ${isRead ? "is-read" : ""}" data-open-id="${escapeHTML(ev.id)}" tabindex="0" role="button" aria-label="View details for ${escapeHTML(ev.title)}">
            <span class="card-watermark" aria-hidden="true">${watermarkYear}</span>
            <div class="card-top">
              <div class="card-date-group">
                <span class="card-date">${escapeHTML(ev.displayDate)}</span>
                ${ev.landmark ? `<span class="landmark-tag">${ICONS.star} Landmark</span>` : ""}
                ${ev.custom ? `<span class="custom-tag">Custom</span>` : ""}
              </div>
              <div class="card-actions">
                <button
                  class="card-icon-btn ${isRead ? "read" : ""}"
                  type="button"
                  data-read-id="${escapeHTML(ev.id)}"
                  title="${isRead ? "Explored" : "Mark as explored"}"
                  aria-label="Toggle explored"
                >${ICONS.check}</button>
                <button
                  class="card-icon-btn ${isBm ? "bookmarked" : ""}"
                  type="button"
                  data-bookmark-id="${escapeHTML(ev.id)}"
                  title="${isBm ? "Remove bookmark" : "Bookmark event"}"
                  aria-label="Toggle bookmark"
                >${isBm ? ICONS.bookmarkFill : ICONS.bookmark}</button>
              </div>
            </div>
            <h3 class="card-title">${highlightQuery(ev.title, query)}</h3>
            <p class="card-desc">${highlightQuery(ev.description, query)}</p>
            <div class="card-meta">
              <span class="meta-pill">${escapeHTML(ev.category)}</span>
              <span class="meta-pill">${ICONS.pin} ${escapeHTML(ev.region)}</span>
              <span class="card-meta-spacer"></span>
              <span class="card-read-link">Dossier →</span>
            </div>
          </div>
          <div class="timeline-node" aria-hidden="true">
            <span class="node-dot"></span>
          </div>
        </article>
      `;
    });

    html += `</div></section>`;
  }

  container.innerHTML = html;
}

export function renderHorizontalRail(container, events, { query, bookmarks }) {
  if (!container) return;
  if (events.length === 0) {
    container.innerHTML = `<div class="empty-state" style="width:100%"><p class="empty-desc">No events match your current filters.</p></div>`;
    return;
  }

  container.innerHTML = events
    .map((ev) => {
      const style = getEraStyle(ev.eraId);
      const isBm = bookmarks.has(ev.id);
      return `
        <article
          class="rail-card"
          data-open-id="${escapeHTML(ev.id)}"
          data-year="${ev.yearStart}"
          style="--era-color:${style.color};--era-bg:${style.bg};"
          tabindex="0"
          role="button"
        >
          <div class="rail-card-year">
            <span>${escapeHTML(ev.displayDate)}</span>
            <span class="rail-dot" aria-hidden="true"></span>
          </div>
          <h3 class="rail-card-title">${highlightQuery(ev.title, query)}</h3>
          <p class="rail-card-desc">${highlightQuery(ev.description, query)}</p>
          <div class="rail-card-footer">
            <span>${escapeHTML(ev.region)}</span>
            <span>${isBm ? "★ Saved" : escapeHTML(ev.category)}</span>
          </div>
        </article>
      `;
    })
    .join("");
}

export function renderDossierBody(container, event, { isBookmarked, isRead, note, related }) {
  if (!container || !event) return;
  const style = getEraStyle(event.eraId);

  const tagsHtml = (event.tags || [])
    .map((t) => `<span class="tag-pill">#${escapeHTML(t)}</span>`)
    .join("");

  const relatedHtml = related
    .map(
      (r) => `
      <button class="related-item" type="button" data-open-id="${escapeHTML(r.id)}">
        <div>
          <div class="related-item-date">${escapeHTML(r.displayDate)} · ${escapeHTML(r.region)}</div>
          <div class="related-item-title">${escapeHTML(r.title)}</div>
        </div>
        <span>→</span>
      </button>
    `
    )
    .join("");

  container.innerHTML = `
    <div class="drawer-era-row">
      <span class="card-date" style="color:${style.color};background:${style.bg};">${escapeHTML(event.era)} (${escapeHTML(event.eraSpan)})</span>
      ${event.landmark ? `<span class="landmark-tag">${ICONS.star} Turning Point</span>` : ""}
      ${event.custom ? `<span class="custom-tag">Custom Entry</span>` : ""}
    </div>

    <div class="drawer-date" style="color:${style.color};">${escapeHTML(event.displayDate)}</div>
    <h2 class="drawer-title">${escapeHTML(event.title)}</h2>
    <p class="drawer-desc">${escapeHTML(event.description)}</p>

    <div class="drawer-action-row">
      <button class="btn ${isBookmarked ? "btn-primary" : "btn-secondary"} btn-sm" type="button" id="drawerBookmarkBtn">
        ${isBookmarked ? ICONS.bookmarkFill : ICONS.bookmark}
        <span>${isBookmarked ? "Saved" : "Bookmark"}</span>
      </button>
      <button class="btn ${isRead ? "btn-primary" : "btn-secondary"} btn-sm" type="button" id="drawerReadBtn">
        ${ICONS.check}
        <span>${isRead ? "Explored" : "Mark Explored"}</span>
      </button>
      <button class="btn btn-secondary btn-sm" type="button" id="drawerCopyBtn">
        ${ICONS.copy}
        <span>Cite & Copy</span>
      </button>
      ${
        event.custom
          ? `<button class="btn btn-ghost btn-sm" type="button" id="drawerDeleteBtn" style="color:#9f1239;">${ICONS.trash} Delete</button>`
          : ""
      }
    </div>

    <div class="drawer-facts">
      <div class="fact-box">
        <div class="fact-label">Category</div>
        <div class="fact-value">${escapeHTML(event.category)}</div>
      </div>
      <div class="fact-box">
        <div class="fact-label">Location</div>
        <div class="fact-value">${escapeHTML(event.location)}</div>
      </div>
      <div class="fact-box">
        <div class="fact-label">Region</div>
        <div class="fact-value">${escapeHTML(event.region)}</div>
      </div>
      <div class="fact-box">
        <div class="fact-label">Coordinates</div>
        <div class="fact-value" style="font-family:var(--font-mono);font-size:0.8rem;">
          ${Number(event.lat).toFixed(2)}°, ${Number(event.lng).toFixed(2)}°
        </div>
      </div>
    </div>

    ${tagsHtml ? `<div class="drawer-tags">${tagsHtml}</div>` : ""}

    <div class="drawer-section-title">Geographic Context</div>
    <div id="drawerMiniMap" class="drawer-mini-map"></div>

    <div class="drawer-section-title">Personal Archival Notes</div>
    <textarea
      id="drawerNoteInput"
      class="notes-textarea"
      placeholder="Jot down study notes, essay connections, or reflections on this event…"
    >${escapeHTML(note)}</textarea>
    <div class="notes-status" id="drawerNoteStatus">${note ? "Saved locally on this device." : "Auto-saves to your browser storage."}</div>

    ${
      related.length
        ? `
      <div class="drawer-section-title">Connected in Time & Place</div>
      <div class="related-list">${relatedHtml}</div>
    `
        : ""
    }
  `;
}

export function renderBookmarksList(container, bookmarkedEvents) {
  if (!container) return;
  if (bookmarkedEvents.length === 0) {
    container.innerHTML = `
      <div style="text-align:center;padding:34px 12px;color:var(--ink-muted);">
        <p style="font-size:1.5rem;margin-bottom:6px;">🔖</p>
        <p>No bookmarked events yet. Click the ribbon icon on any timeline card to save it for later study.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = `
    <div class="related-list">
      ${bookmarkedEvents
        .map((ev) => {
          const style = getEraStyle(ev.eraId);
          return `
            <div class="related-item" style="cursor:pointer;" data-bm-open="${escapeHTML(ev.id)}">
              <div>
                <div class="related-item-date" style="color:${style.color};">${escapeHTML(ev.displayDate)} · ${escapeHTML(ev.era)}</div>
                <div class="related-item-title">${escapeHTML(ev.title)}</div>
              </div>
              <button class="card-icon-btn bookmarked" type="button" data-bm-remove="${escapeHTML(ev.id)}" title="Remove bookmark">${ICONS.bookmarkFill}</button>
            </div>
          `;
        })
        .join("")}
    </div>
  `;
}

export function showToast(message) {
  let host = document.querySelector(".toast-container");
  if (!host) {
    host = document.createElement("div");
    host.className = "toast-container";
    document.body.appendChild(host);
  }
  const el = document.createElement("div");
  el.className = "toast";
  el.setAttribute("role", "status");
  el.textContent = message;
  host.appendChild(el);
  window.setTimeout(() => {
    el.style.opacity = "0";
    el.style.transform = "translateY(8px)";
    el.style.transition = "all 220ms ease";
    window.setTimeout(() => el.remove(), 240);
  }, 2400);
}
