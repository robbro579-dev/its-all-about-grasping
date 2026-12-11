(() => {
  "use strict";

  const ERA_COLORS = {
    "era-1": "#a37c3c",
    "era-2": "#3c7476",
    "era-3": "#62689c",
    "era-4": "#a9503f",
    "era-5": "#2f7d5c",
    "era-6": "#7a4f9c",
  };

  const ERA_SHORT = {
    "era-1": "Foundations",
    "era-2": "Analysis to data",
    "era-3": "Deep grasping",
    "era-4": "Touch & scale",
    "era-5": "Generative & VLA",
    "era-6": "Safety & foundation",
  };

  const VENUE_TYPE_SETS = {
    Journal: new Set([
      "IJRR", "IEEE RA-L", "IEEE T-RO", "IEEE TAC", "ASME J. Dyn. Sys.",
      "IEEE RAM", "Mechatronics", "Soft Robotics", "Science Robotics", "JASA",
      "JAMA", "Exp. Brain Research", "IEEE J. Robotics & Automation",
      "Discrete & Comput. Geom.", "J. Neuroscience", "PNAS",
      "Robotics and Autonomous Systems", "Autonomous Robots",
      "Journal of Machine Learning Research (JMLR)", "Nature", "IEEE T-ASE",
      "Transactions on Human-Machine Systems", "Foundations and Trends in Robotics",
      "Sensors", "Robot. Comput.-Integr. Manuf.", "IEEE TCST",
      "Artificial Intelligence Review", "Control Systems Letters",
      "Annu. Rev. Control Robot. Auton. Syst.", "ACM Transactions on Graphics (TOG)",
      "IEEE CSM", "IEEE THMS", "IEEE L-CSS", "Advanced Materials", "IEEE Access",
      "IEEE TPAMI", "National Science Review", "Clean Energy",
    ]),
    Conference: new Set([
      "IEEE ICRA", "CoRL", "IEEE/RSJ IROS", "RSS", "CVPR", "ICCV", "ICLR",
      "NeurIPS", "CDC", "AAAI", "ECCV", "ICML", "IEEE ICAR", "ECC",
      "RoboCup 2016 (LNCS)", "ECCV 2020 (LNCS)", "ISRR 2019 (STAR)",
      "ECCV 2022 (LNCS)", "ECCV 2024 (LNCS)",
    ]),
    Preprint: new Set(["arXiv"]),
    Book: new Set([
      "Springer Handbook", "CRC Press", "Springer", "MIT Press", "Cambridge UP",
      "Springer STAR",
    ]),
    Standard: new Set(["ISO standard", "ANSI/A3 standard"]),
  };

  const VENUE_TYPE_INDEX = new Map();
  Object.entries(VENUE_TYPE_SETS).forEach(([type, venues]) => {
    venues.forEach((venue) => VENUE_TYPE_INDEX.set(venue, type));
  });

  const EXT_ICON =
    '<svg class="ext" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M14 4h6v6"/><path d="M20 4 11 13"/><path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/></svg>';
  const CITE_ICON =
    '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M5 5h14v10H9l-4 4V5Z"/><path d="M8 8h8M8 11h5"/></svg>';

  const state = {
    papers: [],
    byId: new Map(),
    eras: [],
    searchIndex: new Map(),
    activeCard: null,
    drawerCard: null,
    lastFocus: null,
    filters: {
      minSimilarity: 0,
      minCitations: "",
      workTypes: new Set(),
      venues: new Set(),
    },
  };

  const el = {
    heroWorks: document.getElementById("stat-works"),
    heroEras: document.getElementById("stat-eras"),
    heroSpan: document.getElementById("stat-span"),
    heroAbstracts: document.getElementById("stat-abstracts"),
    heroCitations: document.getElementById("stat-citations"),
    timeline: document.getElementById("era-timeline"),
    nav: document.getElementById("erabar"),
    eraLinks: document.getElementById("era-links"),
    search: document.getElementById("search"),
    searchClear: document.getElementById("search-clear"),
    resultCount: document.getElementById("result-count"),
    filterAnnouncer: document.getElementById("filter-announcer"),
    bibliography: document.getElementById("bibliography"),
    noResults: document.getElementById("no-results"),
    noResultsReset: document.getElementById("no-results-reset"),
    filters: document.getElementById("filters"),
    filtersToggle: document.getElementById("filters-toggle"),
    filtersPanel: document.getElementById("filters-panel"),
    filtersClose: document.getElementById("filters-close"),
    filtersDone: document.getElementById("filters-done"),
    filtersReset: document.getElementById("filters-reset"),
    filtersBadge: document.getElementById("filters-badge"),
    filtersResult: document.getElementById("filters-result"),
    filterSimilarity: document.getElementById("filter-similarity"),
    filterSimilarityValue: document.getElementById("filter-similarity-value"),
    filterCitations: document.getElementById("filter-citations"),
    filterVenueOther: document.getElementById("filter-venue-other"),
    drawer: document.getElementById("drawer"),
    drawerKicker: document.getElementById("drawer-kicker"),
    drawerTitle: document.getElementById("drawer-title"),
    drawerAuthors: document.getElementById("drawer-authors"),
    drawerMeta: document.getElementById("drawer-meta"),
    drawerRel: document.getElementById("drawer-rel"),
    drawerRelBar: document.getElementById("drawer-rel-bar"),
    drawerAbstract: document.getElementById("drawer-abstract"),
    drawerAbsSource: document.getElementById("drawer-abs-source"),
    drawerSummary: document.getElementById("drawer-summary"),
    drawerLink: document.getElementById("drawer-link"),
    drawerRefs: document.getElementById("drawer-refs"),
    drawerClose: document.getElementById("drawer-close"),
    drawerScroll: document.getElementById("drawer-scroll"),
    scrim: document.getElementById("scrim"),
  };

  const numberFormat = new Intl.NumberFormat("en-US");
  let drawerTimer = null;
  let searchTimer = null;
  let announceTimer = null;
  let scrollTicking = false;

  const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, (ch) => ESCAPES[ch]);
  }

  function pad(number) {
    return String(number).padStart(3, "0");
  }

  function worksLabel(count) {
    return numberFormat.format(count) + (count === 1 ? " work" : " works");
  }

  function venueType(venue) {
    if (VENUE_TYPE_INDEX.has(venue)) return VENUE_TYPE_INDEX.get(venue);
    if (/arxiv/i.test(venue)) return "Preprint";
    if (/standard/i.test(venue)) return "Standard";
    if (/\b(ICRA|IROS|CoRL|RSS|CVPR|ICCV|ECCV|NeurIPS|ICLR|ICML|AAAI|CDC|ECC|ICAR|RoboCup|ISRR)\b/.test(venue)) {
      return "Conference";
    }
    if (/(Press|Springer|MIT|Cambridge|Handbook|STAR)/.test(venue)) return "Book";
    return "Other";
  }

  function eraColor(eraId) {
    return ERA_COLORS[eraId] || "#14615a";
  }

  function shortYear(year) {
    return "’" + String(year).slice(2);
  }

  function scholarUrl(title) {
    return "https://scholar.google.com/scholar?q=" + encodeURIComponent('"' + title + '"');
  }

  function paperUrl(paper) {
    const url = paper.link && paper.link.url;
    return url && /^https?:\/\//i.test(url) ? url : scholarUrl(paper.title);
  }

  function isDirect(paper) {
    return Boolean(
      paper.link &&
        paper.link.kind !== "scholar" &&
        paper.link.url &&
        /^https?:\/\//i.test(paper.link.url)
    );
  }

  function typeInfo(workType) {
    if (workType === "Survey / Review") return { label: "Survey / Review", cls: "type-survey" };
    if (workType === "Book / Reference") return { label: "Book / Reference", cls: "type-book" };
    if (workType === "Standard / Reference") return { label: "Standard / Reference", cls: "type-standard" };
    return { label: "Original Work", cls: "type-original" };
  }

  function relevanceClass(tier) {
    return "rel-" + String(tier || "Background").toLowerCase().replace(/\s+/g, "-");
  }

  function citationMarkup(paper) {
    if (paper.work_type === "Standard / Reference") {
      return '<span class="na">Standards document</span>';
    }
    if (paper.cited_by == null) {
      return CITE_ICON + '<span class="na">Citations not indexed</span>';
    }
    return (
      CITE_ICON +
      "<strong>" +
      numberFormat.format(paper.cited_by) +
      "</strong> " +
      (paper.cited_by === 1 ? "citation" : "citations")
    );
  }

  function xrefMarkup(paper) {
    const refs = paper.cross_refs || {};
    const parts = [];
    if (refs.review != null) parts.push('<span class="xref" title="Listed in robotic-grasping-review.pdf">R' + refs.review + "</span>");
    if (refs.build != null) parts.push('<span class="xref" title="Listed in build_v2_main.pdf">B' + refs.build + "</span>");
    return parts.join("");
  }

  function fallbackAbstract(paper, compact) {
    if (paper.work_type === "Standard / Reference") {
      return compact
        ? "Standards documents do not carry a paper abstract. Click again for the full record and a link to the publisher catalogue."
        : "Standards documents do not carry a paper abstract. Use the link below to reach the publisher catalogue, or consult the editorial note for context.";
    }
    return compact
      ? "No abstract is available in the open metadata sources for this record. Click again for the full record and a link to the paper."
      : "No abstract was found in the open metadata sources for this record. Use the link below to reach the paper, or read the editorial note above.";
  }

  function inlineAbstractMarkup(paper) {
    if (paper.abstract) {
      return (
        '<div class="abstract-head"><span>Abstract</span><span class="abs-source">' +
        (paper.abstract_source ? "via " + esc(paper.abstract_source) : "indexed record") +
        "</span></div><p>" +
        esc(paper.abstract) +
        "</p>"
      );
    }
    return (
      '<div class="abstract-head"><span>Abstract</span><span class="abs-source">not indexed</span></div>' +
      '<p class="abstract-empty">' +
      esc(fallbackAbstract(paper, true)) +
      "</p>"
    );
  }

  function cardMarkup(paper) {
    const type = typeInfo(paper.work_type);
    const direct = isDirect(paper);
    const url = paperUrl(paper);
    const tier = paper.relevance_tier || "Background";
    return (
      '<article class="paper" id="paper-' + paper.number + '" data-number="' + paper.number +
      '" data-state="0" tabindex="0" role="button" aria-expanded="false" ' +
      'aria-controls="abstract-' + paper.number + '" style="--era:' + eraColor(paper.era) + '">' +
        '<div class="paper-index" aria-hidden="true">' + pad(paper.number) + "</div>" +
        '<div class="paper-body">' +
          '<div class="paper-topline">' +
            '<span class="badge ' + type.cls + '">' + esc(type.label) + "</span>" +
            '<span class="rel-pill ' + relevanceClass(tier) + '" title="Editorial estimate of topical proximity to robotic grasping"><i aria-hidden="true"></i>' +
              paper.relevance + "% · " + esc(tier) +
            "</span>" +
          "</div>" +
          '<h3 class="paper-title"><a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' +
            esc(paper.title) + EXT_ICON +
          "</a></h3>" +
          '<p class="paper-meta">' +
            '<span class="authors">' + esc(paper.authors_raw) + "</span>" +
            '<span class="sep">·</span>' + esc(paper.venue) +
            '<span class="sep">·</span>' + paper.year +
            xrefMarkup(paper) +
          "</p>" +
          '<p class="paper-summary">' + esc(paper.summary) + "</p>" +
          '<div class="paper-actions">' +
            '<span class="citations">' + citationMarkup(paper) + "</span>" +
            '<a class="open-paper" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' +
              (direct ? "Open paper" : "Find paper") +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M14 4h6v6"/><path d="M20 4 11 13"/></svg>' +
            "</a>" +
            '<span class="click-hint">Click to expand abstract</span>' +
          "</div>" +
          '<div class="paper-abstract" id="abstract-' + paper.number + '" hidden></div>' +
        "</div>" +
      "</article>"
    );
  }

  function eraSectionMarkup(era) {
    const papers = state.papers.filter((paper) => paper.era === era.id);
    const years = [...new Set(papers.map((paper) => paper.year))].sort((a, b) => a - b);
    const groups = years
      .map((year) => {
        const items = papers.filter((paper) => paper.year === year);
        return (
          '<div class="year-group" data-year="' + year + '" data-total="' + items.length + '">' +
            '<h3 class="year-label">' + year + "<span>" + worksLabel(items.length) + "</span></h3>" +
            items.map(cardMarkup).join("") +
          "</div>"
        );
      })
      .join("");
    return (
      '<section class="era" id="' + era.id + '" data-era="' + era.id + '" data-numeral="' + era.numeral +
        '" data-start="' + era.start + '" data-end="' + era.end + '" data-total="' + papers.length +
        '" style="--era:' + eraColor(era.id) + '">' +
        '<header class="era-head">' +
          '<div class="era-numeral" aria-hidden="true">' + era.numeral + "</div>" +
          "<div>" +
            '<p class="era-meta">Era ' + era.numeral + " · " + era.start + "–" + era.end + " · " + worksLabel(papers.length) + "</p>" +
            '<h2 class="era-title">' + esc(era.theme) + "</h2>" +
            '<p class="era-tagline">' + esc(era.tagline) + "</p>" +
          "</div>" +
        "</header>" +
        groups +
      "</section>"
    );
  }

  function renderNav() {
    el.eraLinks.innerHTML = state.eras
      .map(
        (era) =>
          '<a href="#' + era.id + '" data-era="' + era.id + '" style="--era:' + eraColor(era.id) + '">' +
            '<span class="num">' + era.numeral + "</span>" +
            esc(ERA_SHORT[era.id] || era.theme) +
            '<span class="yrs">' + shortYear(era.start) + "–" + shortYear(era.end) + "</span>" +
          "</a>"
      )
      .join("");

    el.timeline.innerHTML = state.eras
      .map((era) => {
        const count = state.papers.filter((paper) => paper.era === era.id).length;
        return (
          '<a class="era-seg" href="#' + era.id + '" data-era="' + era.id + '" style="--era:' + eraColor(era.id) +
          ";--w:" + count + '" title="' + esc(era.theme + " · " + era.start + "–" + era.end + " · " + count + " works") + '">' +
            "<strong>" + era.numeral + "</strong>" +
            "<span>" + esc(ERA_SHORT[era.id] || era.theme) + " · " + count + "</span>" +
          "</a>"
        );
      })
      .join("");
  }

  function setActiveEra(eraId) {
    el.eraLinks.querySelectorAll("a").forEach((link) => {
      const active = link.dataset.era === eraId;
      link.classList.toggle("active", active);
      if (active) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    });
  }

  function updateActiveEra() {
    const sections = document.querySelectorAll(".era");
    const threshold = window.scrollY + el.nav.offsetHeight + 140;
    let current = null;
    sections.forEach((section) => {
      if (section.hidden) return;
      const top = section.getBoundingClientRect().top + window.scrollY;
      if (top <= threshold) current = section.id;
    });
    setActiveEra(current);
  }

  function updateNavHeight() {
    document.documentElement.style.setProperty("--nav-h", el.nav.offsetHeight + "px");
    updateFiltersBounds();
  }

  function updateFiltersBounds() {
    if (el.filtersPanel.hidden) return;

    el.filtersPanel.classList.remove("is-above");
    const buttonTop = el.filtersToggle.getBoundingClientRect().top;
    const panelTop = el.filtersPanel.getBoundingClientRect().top;
    const desired = Math.min(660, el.filtersPanel.scrollHeight);
    const below = window.innerHeight - panelTop - 16;
    const above = buttonTop - 18;
    const openAbove = window.innerWidth > 740 && below < desired && above > below;

    el.filtersPanel.classList.toggle("is-above", openAbove);
    const available = openAbove ? above : below;
    el.filtersPanel.style.maxHeight = Math.min(660, Math.max(240, available)) + "px";
  }

  function onScroll() {
    if (scrollTicking) return;
    scrollTicking = true;
    requestAnimationFrame(() => {
      scrollTicking = false;
      updateActiveEra();
      updateFiltersBounds();
      el.nav.classList.toggle("is-stuck", window.scrollY > 40);
    });
  }

  function resetCard(card) {
    card.dataset.state = "0";
    card.classList.remove("is-expanded", "is-active");
    card.setAttribute("aria-expanded", "false");
    const hint = card.querySelector(".click-hint");
    if (hint) hint.textContent = "Click to expand abstract";
    const abstract = card.querySelector(".paper-abstract");
    if (abstract) {
      abstract.hidden = true;
      abstract.innerHTML = "";
    }
    if (state.activeCard === card) state.activeCard = null;
  }

  function expandCard(card) {
    if (state.activeCard && state.activeCard !== card) resetCard(state.activeCard);
    if (state.drawerCard) closeDrawer();
    const paper = state.byId.get(Number(card.dataset.number));
    if (!paper) return;
    const abstract = card.querySelector(".paper-abstract");
    abstract.innerHTML = inlineAbstractMarkup(paper);
    abstract.hidden = false;
    card.classList.add("is-expanded");
    card.classList.remove("is-active");
    card.dataset.state = "1";
    card.setAttribute("aria-expanded", "true");
    card.querySelector(".click-hint").textContent = "Click again for full record";
    state.activeCard = card;
  }

  function metaRow(term, value) {
    return "<div><dt>" + esc(term) + "</dt><dd>" + esc(value) + "</dd></div>";
  }

  function fillDrawer(paper) {
    const type = typeInfo(paper.work_type);
    const refs = paper.cross_refs || {};
    const refLabels = [];
    if (refs.review != null) refLabels.push("R" + refs.review);
    if (refs.build != null) refLabels.push("B" + refs.build);

    el.drawer.style.setProperty("--era", eraColor(paper.era));
    el.drawerKicker.textContent =
      "No. " + pad(paper.number) + " · Era " + paper.era_numeral + " · " + paper.year;
    el.drawerTitle.textContent = paper.title;
    el.drawerAuthors.textContent =
      paper.authors_raw + " · " + paper.venue + " · " + paper.year;

    el.drawerMeta.innerHTML =
      metaRow("Year", String(paper.year)) +
      metaRow("Venue", paper.venue) +
      metaRow("Work type", type.label) +
      metaRow("Citations", paper.cited_by == null
        ? (paper.work_type === "Standard / Reference" ? "n/a" : "Not indexed")
        : numberFormat.format(paper.cited_by)) +
      metaRow("Era", "Era " + paper.era_numeral + " · " + paper.era_theme) +
      metaRow("Source refs", refLabels.length ? refLabels.join(" · ") : "—");

    el.drawerRel.textContent = paper.relevance + "% · " + paper.relevance_tier;
    el.drawerRelBar.style.width = "0%";
    requestAnimationFrame(() => {
      el.drawerRelBar.style.width = Math.max(3, paper.relevance) + "%";
    });

    el.drawerAbstract.textContent = paper.abstract || fallbackAbstract(paper, false);
    el.drawerAbsSource.textContent = paper.abstract
      ? "Abstract source: " + (paper.abstract_source || "indexed metadata") + "."
      : "No abstract found in the indexed metadata for this record.";

    el.drawerSummary.textContent = paper.summary;
    el.drawerLink.href = paperUrl(paper);
    el.drawerLink.textContent = (isDirect(paper) ? "Open full paper" : "Find the paper") + " ↗";

    el.drawerRefs.textContent = refLabels.length
      ? refLabels.join(" · ") + " — B = build_v2_main.pdf, R = robotic-grasping-review.pdf"
      : "No cross-source reference marker.";
  }

  function openDrawer(card) {
    if (state.activeCard && state.activeCard !== card) resetCard(state.activeCard);
    const paper = state.byId.get(Number(card.dataset.number));
    if (!paper) return;

    if (state.drawerCard && state.drawerCard !== card) {
      const previous = state.drawerCard;
      previous.classList.remove("is-active");
      resetCard(previous);
    }

    const abstract = card.querySelector(".paper-abstract");
    abstract.hidden = true;
    abstract.innerHTML = "";
    card.classList.remove("is-expanded");
    card.classList.add("is-active");
    card.dataset.state = "2";
    card.setAttribute("aria-expanded", "true");
    card.querySelector(".click-hint").textContent = "Click to close record";
    state.activeCard = card;
    state.drawerCard = card;
    state.lastFocus = document.activeElement;

    fillDrawer(paper);
    el.drawerScroll.scrollTop = 0;
    el.drawer.hidden = false;
    el.scrim.hidden = false;
    void el.drawer.offsetWidth;
    el.drawer.classList.add("open");
    el.scrim.classList.add("open");
    document.body.classList.add("pane-open");
    el.drawerClose.focus({ preventScroll: true });
  }

  function closeDrawer() {
    if (!state.drawerCard) return;
    const card = state.drawerCard;
    state.drawerCard = null;
    card.classList.remove("is-active");
    resetCard(card);
    el.drawer.classList.remove("open");
    el.scrim.classList.remove("open");
    document.body.classList.remove("pane-open");
    clearTimeout(drawerTimer);
    drawerTimer = setTimeout(() => {
      if (!el.drawer.classList.contains("open")) {
        el.drawer.hidden = true;
        el.scrim.hidden = true;
      }
    }, 340);
    if (state.lastFocus && document.contains(state.lastFocus)) {
      state.lastFocus.focus({ preventScroll: true });
    }
    state.lastFocus = null;
  }

  function closeAll() {
    if (state.drawerCard) closeDrawer();
    if (state.activeCard) resetCard(state.activeCard);
    state.activeCard = null;
  }

  function handleCardClick(card) {
    const current = Number(card.dataset.state || 0);
    if (current === 0) expandCard(card);
    else if (current === 1) openDrawer(card);
    else closeAll();
  }

  function filterGroupsActive() {
    let count = 0;
    if (state.filters.minSimilarity > 0) count += 1;
    if (state.filters.minCitations !== "") count += 1;
    if (state.filters.workTypes.size > 0) count += 1;
    if (state.filters.venues.size > 0) count += 1;
    return count;
  }

  function paperMatches(paper, query, card) {
    if (query && !state.searchIndex.get(card).includes(query)) return false;

    if (state.filters.minSimilarity > 0 && paper.relevance < state.filters.minSimilarity) {
      return false;
    }

    if (state.filters.minCitations === "unindexed") {
      if (paper.cited_by != null) return false;
    } else if (state.filters.minCitations !== "") {
      if (paper.cited_by == null || paper.cited_by < Number(state.filters.minCitations)) {
        return false;
      }
    }

    if (state.filters.workTypes.size > 0 && !state.filters.workTypes.has(paper.work_type)) {
      return false;
    }

    if (state.filters.venues.size > 0 && !state.filters.venues.has(venueType(paper.venue))) {
      return false;
    }

    return true;
  }

  function updateFilterUi() {
    const active = filterGroupsActive();
    el.filtersBadge.hidden = active === 0;
    el.filtersBadge.textContent = String(active);
    el.filtersToggle.classList.toggle("is-active", active > 0);
    el.filtersToggle.setAttribute(
      "aria-label",
      active > 0 ? "Filter the bibliography, " + active + " active" : "Filter the bibliography"
    );
    el.filtersReset.disabled = active === 0;

    const similarity = state.filters.minSimilarity;
    el.filterSimilarity.value = String(similarity);
    el.filterSimilarityValue.textContent = similarity === 0 ? "Any" : "≥ " + similarity + "%";
    el.filterSimilarity.setAttribute(
      "aria-valuetext",
      similarity === 0 ? "Any similarity" : "At least " + similarity + " percent"
    );
    el.filterCitations.value = state.filters.minCitations;

    document.querySelectorAll(".filter-chip").forEach((chip) => {
      const bucket = chip.dataset.filter === "work" ? state.filters.workTypes : state.filters.venues;
      chip.setAttribute("aria-pressed", bucket.has(chip.dataset.value) ? "true" : "false");
    });
  }

  function updateEraAvailability() {
    document.querySelectorAll(".era-links a[data-era], .era-seg[data-era]").forEach((link) => {
      const section = document.getElementById(link.dataset.era);
      const empty = !section || section.hidden;
      link.classList.toggle("is-empty", empty);
      link.setAttribute("aria-disabled", empty ? "true" : "false");
      if (empty) link.setAttribute("tabindex", "-1");
      else link.removeAttribute("tabindex");
    });
  }

  function applyFilters() {
    const query = el.search.value.trim().toLowerCase();
    const filtering = Boolean(query) || filterGroupsActive() > 0;
    let visible = 0;

    document.querySelectorAll(".era").forEach((section) => {
      let sectionVisible = 0;

      section.querySelectorAll(".paper").forEach((card) => {
        const paper = state.byId.get(Number(card.dataset.number));
        const match = Boolean(paper) && paperMatches(paper, query, card);
        card.hidden = !match;
        if (match) {
          visible += 1;
          sectionVisible += 1;
        }
      });

      section.querySelectorAll(".year-group").forEach((group) => {
        const shown = group.querySelectorAll(".paper:not([hidden])").length;
        const total = Number(group.dataset.total || 0);
        group.hidden = shown === 0;
        const label = group.querySelector(".year-label span");
        if (label) {
          label.textContent = filtering
            ? numberFormat.format(shown) + " of " + worksLabel(total)
            : worksLabel(total);
        }
      });

      const total = Number(section.dataset.total || 0);
      section.hidden = sectionVisible === 0;
      const meta = section.querySelector(".era-meta");
      if (meta) {
        const countText = filtering
          ? numberFormat.format(sectionVisible) + " of " + worksLabel(total)
          : worksLabel(total);
        meta.textContent =
          "Era " + section.dataset.numeral + " · " + section.dataset.start + "–" +
          section.dataset.end + " · " + countText;
      }
    });

    if (state.drawerCard && state.drawerCard.hidden) closeAll();
    else if (state.activeCard && state.activeCard.hidden) closeAll();

    updateEraAvailability();

    el.searchClear.hidden = !query;
    el.resultCount.hidden = !filtering;
    if (filtering) {
      el.resultCount.textContent =
        numberFormat.format(visible) + " of " + numberFormat.format(state.papers.length);
    }
    el.noResults.hidden = !(filtering && visible === 0);
    el.filtersResult.textContent = filtering
      ? numberFormat.format(visible) + " of " + numberFormat.format(state.papers.length) + " works"
      : numberFormat.format(state.papers.length) + " works";
    clearTimeout(announceTimer);
    announceTimer = setTimeout(() => {
      el.filterAnnouncer.textContent = filtering
        ? numberFormat.format(visible) + " of " + numberFormat.format(state.papers.length) + " works"
        : "";
    }, 240);
    updateActiveEra();
    updateFiltersBounds();
  }

  function resetFilters() {
    state.filters.minSimilarity = 0;
    state.filters.minCitations = "";
    state.filters.workTypes.clear();
    state.filters.venues.clear();
    updateFilterUi();
    applyFilters();
  }

  function setFiltersOpen(open, restoreFocus) {
    el.filtersToggle.setAttribute("aria-expanded", open ? "true" : "false");
    el.filtersPanel.hidden = !open;
    if (open) {
      updateFiltersBounds();
      requestAnimationFrame(() => {
        updateFiltersBounds();
        el.filtersClose.focus({ preventScroll: true });
      });
    } else if (restoreFocus) {
      el.filtersToggle.focus({ preventScroll: true });
    }
  }

  function scrollToLocation() {
    const raw = window.location.hash ? window.location.hash.slice(1) : "";
    if (!raw) return;
    let id = raw;
    try {
      id = decodeURIComponent(raw);
    } catch (error) {
      id = raw;
    }
    const target = document.getElementById(id);
    if (!target) return;
    closeAll();
    if (target.classList.contains("era")) setActiveEra(id);
    target.scrollIntoView({ block: "start" });
  }

  function bindEvents() {
    el.bibliography.addEventListener("click", (event) => {
      const card = event.target.closest(".paper");
      if (!card) return;
      if (event.target.closest("a, button")) return;
      handleCardClick(card);
    });

    el.bibliography.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      const card = event.target.closest(".paper");
      if (!card || event.target !== card) return;
      event.preventDefault();
      handleCardClick(card);
    });

    el.eraLinks.addEventListener("click", (event) => {
      const link = event.target.closest("a[data-era]");
      if (!link || link.classList.contains("is-empty")) return;
      closeAll();
      setActiveEra(link.dataset.era);
    });

    el.timeline.addEventListener("click", (event) => {
      const link = event.target.closest("a[data-era]");
      if (!link || link.classList.contains("is-empty")) return;
      closeAll();
      setActiveEra(link.dataset.era);
    });

    el.search.addEventListener("input", () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(applyFilters, 120);
    });

    el.search.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && el.search.value) {
        el.search.value = "";
        applyFilters();
      }
    });

    el.searchClear.addEventListener("click", () => {
      el.search.value = "";
      applyFilters();
      el.search.focus();
    });

    el.filtersToggle.addEventListener("click", () => {
      const open = el.filtersToggle.getAttribute("aria-expanded") === "true";
      setFiltersOpen(!open, false);
    });

    el.filtersClose.addEventListener("click", () => setFiltersOpen(false, true));
    el.filtersDone.addEventListener("click", () => setFiltersOpen(false, true));
    el.filtersReset.addEventListener("click", resetFilters);

    el.filterSimilarity.addEventListener("input", () => {
      state.filters.minSimilarity = Number(el.filterSimilarity.value);
      updateFilterUi();
      applyFilters();
    });

    el.filterCitations.addEventListener("change", () => {
      state.filters.minCitations = el.filterCitations.value;
      updateFilterUi();
      applyFilters();
    });

    el.filtersPanel.addEventListener("click", (event) => {
      const chip = event.target.closest(".filter-chip");
      if (!chip) return;
      const bucket = chip.dataset.filter === "work"
        ? state.filters.workTypes
        : state.filters.venues;
      const value = chip.dataset.value;
      if (bucket.has(value)) bucket.delete(value);
      else bucket.add(value);
      updateFilterUi();
      applyFilters();
    });

    document.addEventListener("click", (event) => {
      if (el.filtersToggle.getAttribute("aria-expanded") !== "true") return;
      if (el.filters.contains(event.target)) return;
      setFiltersOpen(false, false);
    });

    el.noResultsReset.addEventListener("click", () => {
      el.search.value = "";
      resetFilters();
    });

    el.drawerClose.addEventListener("click", closeAll);
    el.scrim.addEventListener("click", closeAll);

    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      if (el.filtersToggle.getAttribute("aria-expanded") === "true") {
        setFiltersOpen(false, true);
      } else if (state.drawerCard) {
        closeAll();
      } else if (state.activeCard) {
        resetCard(state.activeCard);
        state.activeCard = null;
      }
    });

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", updateNavHeight);
    if ("ResizeObserver" in window) {
      new ResizeObserver(updateNavHeight).observe(el.nav);
    }
  }

  function showLoadError(error) {
    el.bibliography.innerHTML =
      '<p class="no-results">Could not load <code>papers.json</code>. ' +
      "Serve this folder over HTTP (for example <code>python3 -m http.server</code>) and reload." +
      "</p>";
    console.error(error);
  }

  async function init() {
    try {
      const response = await fetch("papers.json", { cache: "no-store" });
      if (!response.ok) throw new Error("HTTP " + response.status);
      const data = await response.json();

      state.papers = data.papers;
      state.eras = data.meta.eras;
      state.byId = new Map(state.papers.map((paper) => [paper.number, paper]));

      el.heroWorks.textContent = numberFormat.format(data.meta.total);
      el.heroEras.textContent = String(state.eras.length);
      el.heroSpan.textContent = data.meta.span;
      el.heroAbstracts.textContent = numberFormat.format(
        data.meta.abstract_count || state.papers.filter((paper) => paper.abstract).length
      );
      el.heroCitations.textContent = numberFormat.format(
        data.meta.citation_count || state.papers.filter((paper) => paper.cited_by != null).length
      );

      renderNav();
      el.bibliography.innerHTML = state.eras.map(eraSectionMarkup).join("");

      state.papers.forEach((paper) => {
        const card = document.getElementById("paper-" + paper.number);
        if (!card) return;
        const searchable = [
          paper.title,
          paper.authors_raw,
          paper.venue,
          paper.summary,
          paper.abstract,
          paper.year,
          paper.work_type,
          paper.relevance_tier,
          paper.era_theme,
          paper.year,
          paper.cross_refs && paper.cross_refs.build != null ? "b" + paper.cross_refs.build : "",
          paper.cross_refs && paper.cross_refs.review != null ? "r" + paper.cross_refs.review : "",
        ]
          .join(" ")
          .toLowerCase();
        state.searchIndex.set(card, searchable);
      });

      if (el.filterVenueOther) {
        const hasOther = state.papers.some((paper) => venueType(paper.venue) === "Other");
        el.filterVenueOther.hidden = !hasOther;
      }

      bindEvents();
      updateNavHeight();
      updateFilterUi();
      applyFilters();
      window.addEventListener("hashchange", () => {
        scrollToLocation();
        updateActiveEra();
      });

      if (window.location.hash) {
        requestAnimationFrame(() => {
          scrollToLocation();
          updateActiveEra();
        });
      }
    } catch (error) {
      showLoadError(error);
    }
  }

  init();
})();
