(() => {
  "use strict";

  const DATA = window.MEAL_PREP_DATA;
  const RECIPES = DATA.recipes;
  const RECIPE_MAP = Object.fromEntries(RECIPES.map((r) => [r.id, r]));
  const INGREDIENT_MAP = Object.fromEntries(DATA.ingredientGroups.flatMap((g) => g.items.map((i) => [i.id, i])));
  const SEASONING_MAP = Object.fromEntries(DATA.seasoningCatalog.map((s) => [s.id, s]));

  const STORAGE_KEYS = {
    notes: "mealprep_us_notes_v1",
    savedCombos: "mealprep_us_saved_combos_v1",
    checkedShop: "mealprep_us_checked_shop_v1",
    lastCombo: "mealprep_us_last_combo_v1",
    pantry: "mealprep_us_pantry_v1",
    onHand: "mealprep_us_on_hand_v1",
    syncCfg: "mealprep_us_sync_cfg_v1",
    // Device-local, never synced
    undo: "mealprep_us_undo_v1",
    timeline: "mealprep_us_timeline_v1",
    timers: "mealprep_us_timers_v1",
    ui: "mealprep_us_ui_v1"
  };

  const GIST_FILENAME = "meal-prep-sync-data.json";
  const GIST_DESCRIPTION = "备餐小灶 · 个人笔记与收藏云同步（自动维护，勿删）";

  const SLOT_ORDER = ["ip_main", "af_main", "ind_veg", "af_cold_veg", "carb"];

  const QUICK_NOTE_TAGS = [
    "非常好吃会复做",
    "咸了下次少放盐",
    "淡了多加生抽",
    "烤久了减2分钟",
    "复热口感超棒",
    "汤汁多超下饭",
    "家里常备菜",
    "适合减脂期"
  ];

  // =========================================================================
  // Safe localStorage helpers
  // =========================================================================
  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed ?? fallback;
    } catch {
      return fallback;
    }
  }

  function saveJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore quota / private browsing errors gracefully
    }
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getTodayDateStr() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function formatTimeShort(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    return `${hh}:${mm}`;
  }

  function toTs(iso) {
    if (!iso) return 0;
    const t = Date.parse(iso);
    return Number.isNaN(t) ? 0 : t;
  }

  function loadCheckedShopState() {
    const raw = loadJSON(STORAGE_KEYS.checkedShop, null);
    if (!raw || typeof raw !== "object") {
      return { items: {}, updatedAt: "" };
    }
    if (raw.items && typeof raw.items === "object" && "updatedAt" in raw) {
      return { items: raw.items, updatedAt: raw.updatedAt || "" };
    }
    // Backwards-compatible migration from plain { key: true } map
    return { items: raw, updatedAt: "" };
  }

  const initialCheckedShop = loadCheckedShopState();

  // =========================================================================
  // Application State
  // =========================================================================
  const state = {
    view: "generator",
    // Generator
    mode: "single", // "single" | "week"
    prefs: {
      noSeafood: false,
      noSpicy: false,
      lazy: false
    },
    batches: [], // Array of { title, subtitle, slots: { ip_main: id, ... } }
    lastComboUpdatedAt: "",
    locks: {}, // { "0:ip_main": true }
    checkedShop: initialCheckedShop.items, // 已买: { "aisle:id": [recipeIds it was bought for] }
    checkedShopUpdatedAt: initialCheckedShop.updatedAt,
    pantry: loadJSON(STORAGE_KEYS.pantry, {}), // 家里常备: { [id]: { on, at } }, survives new combos
    onHand: loadJSON(STORAGE_KEYS.onHand, {}), // 冰箱里要优先用掉的: { [id]: { on, at } }

    // Filters
    filters: {
      search: "",
      category: "all",
      appliance: "all",
      onlyNotes: false,
      ingredients: new Set(),
      seasonings: new Set(),
      matchMode: "and", // "and" | "or"
      activeFacet: "ingredients",
      facetOpen: !window.matchMedia("(max-width: 640px)").matches
    },

    // Notes & Saved Combos
    notes: loadJSON(STORAGE_KEYS.notes, {}),
    savedCombos: loadJSON(STORAGE_KEYS.savedCombos, []),

    // Cloud Sync (GitHub Private Gist)
    syncCfg: loadJSON(STORAGE_KEYS.syncCfg, {
      token: "",
      gistId: "",
      username: "",
      lastSyncedAt: ""
    }),
    syncRuntime: {
      status: "idle", // "idle" | "syncing" | "synced" | "offline" | "error"
      error: "",
      inFlight: false,
      pendingAgain: false,
      lastAttemptAt: 0
    },

    // Active modal recipe
    modalRecipeId: null,
    // Cook mode: { recipeId, page } while open; page 0 = ingredients, last page = rating
    cook: null
  };

  // =========================================================================
  // Notes & Saved Combos Helpers (with tombstones for cross-device sync)
  // =========================================================================
  function getRecipeNote(recipeId) {
    const n = state.notes[recipeId];
    if (!n || n.deleted) {
      return {
        text: "",
        rating: 0,
        tags: [],
        logs: [],
        deleted: Boolean(n?.deleted),
        updatedAt: n?.updatedAt || ""
      };
    }
    return {
      text: n.text || "",
      rating: Number(n.rating || 0),
      tags: Array.isArray(n.tags) ? n.tags : [],
      logs: Array.isArray(n.logs) ? n.logs : [],
      deleted: false,
      updatedAt: n.updatedAt || ""
    };
  }

  function hasAnyNote(recipeId) {
    const n = state.notes[recipeId];
    if (!n || n.deleted) return false;
    return Boolean(
      (n.text || "").trim() ||
      Number(n.rating || 0) > 0 ||
      (Array.isArray(n.tags) && n.tags.length > 0) ||
      (Array.isArray(n.logs) && n.logs.length > 0)
    );
  }

  function getActiveSavedCombos() {
    return (state.savedCombos || []).filter((c) => c && !c.deleted);
  }

  function persistCheckedShop() {
    state.checkedShopUpdatedAt = new Date().toISOString();
    saveJSON(STORAGE_KEYS.checkedShop, {
      items: state.checkedShop,
      updatedAt: state.checkedShopUpdatedAt
    });
    scheduleAutoSync();
  }

  const NOTE_FIELDS = ["text", "rating", "tags"];

  function isEmptyNote(n) {
    return !(n.text || "").trim() && !n.rating && !n.tags.length && !n.logs.length;
  }

  // Older notes only have updatedAt, so it stands in for every field's timestamp
  function normalizeNote(n) {
    const src = n || {};
    const at = src.updatedAt || "";
    return {
      text: src.text || "",
      textAt: src.textAt ?? at,
      rating: Number(src.rating || 0),
      ratingAt: src.ratingAt ?? at,
      tags: Array.isArray(src.tags) ? src.tags : [],
      tagsAt: src.tagsAt ?? at,
      logs: Array.isArray(src.logs) ? src.logs : [],
      deletedLogs: src.deletedLogs || {},
      deleted: Boolean(src.deleted),
      updatedAt: at
    };
  }

  function updateRecipeNote(recipeId, patch) {
    const next = normalizeNote(state.notes[recipeId]);
    const now = new Date().toISOString();
    let changed = false;
    NOTE_FIELDS.forEach((f) => {
      if (patch[f] === undefined || JSON.stringify(patch[f]) === JSON.stringify(next[f])) return;
      next[f] = patch[f];
      next[`${f}At`] = now;
      changed = true;
    });
    if (patch.logs !== undefined && JSON.stringify(patch.logs) !== JSON.stringify(next.logs)) {
      const kept = new Set(patch.logs.map((l) => l.id));
      next.deletedLogs = { ...next.deletedLogs };
      next.logs.forEach((l) => {
        if (!kept.has(l.id)) next.deletedLogs[l.id] = now;
      });
      next.logs = patch.logs;
      changed = true;
    }
    if (!changed) return false;
    next.deleted = isEmptyNote(next);
    next.updatedAt = now;
    state.notes[recipeId] = next;
    saveJSON(STORAGE_KEYS.notes, state.notes);
    updateNotesNavCount();
    scheduleAutoSync();
    return true;
  }

  function mergeNote(a, b, lastSyncedAt) {
    const l = normalizeNote(a);
    const r = normalizeNote(b);
    const out = {};
    NOTE_FIELDS.forEach((f) => {
      const win = toTs(r[`${f}At`]) > toTs(l[`${f}At`]) ? r : l;
      out[f] = win[f];
      out[`${f}At`] = win[`${f}At`];
    });
    // Both devices wrote different text since this device last synced (or it never has): keep both
    const since = toTs(lastSyncedAt);
    const bothEdited = !since || (toTs(l.textAt) > since && toTs(r.textAt) > since);
    const overlaps = l.text.includes(r.text.trim()) || r.text.includes(l.text.trim());
    if (bothEdited && !overlaps) {
      const [newer, older] = toTs(r.textAt) > toTs(l.textAt) ? [r, l] : [l, r];
      out.text = `${newer.text}\n\n—— 另一台设备上的版本 ——\n${older.text}`;
      out.textAt = new Date(toTs(newer.textAt) + 1).toISOString();
    }
    out.deletedLogs = { ...l.deletedLogs, ...r.deletedLogs };
    const logs = new Map();
    [...r.logs, ...l.logs].forEach((x) => {
      if (x && x.id && !out.deletedLogs[x.id]) logs.set(x.id, x);
    });
    out.logs = [...logs.values()].sort((x, y) =>
      `${y.date}|${y.id}`.localeCompare(`${x.date}|${x.id}`)
    );
    out.deleted = isEmptyNote(out);
    out.updatedAt = [l.updatedAt, r.updatedAt, out.textAt].sort((x, y) => toTs(y) - toTs(x))[0];
    return out;
  }

  function countNotedRecipes() {
    return Object.keys(state.notes).filter((id) => RECIPE_MAP[id] && hasAnyNote(id)).length;
  }

  function updateNotesNavCount() {
    const count = countNotedRecipes();
    const el = document.getElementById("nav-notes-count");
    if (el) el.textContent = String(count);
  }

  // =========================================================================
  // Toast
  // =========================================================================
  let toastTimer = null;
  function showToast(msg, action = null) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    if (action) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "toast-action";
      btn.textContent = action.label;
      btn.addEventListener("click", () => {
        el.classList.add("hidden");
        action.onClick();
      });
      el.append(btn);
    }
    el.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add("hidden"), action ? 7000 : 2400);
  }

  // =========================================================================
  // Layers: every dialog is one browser-history entry, so the phone's back button closes it
  // =========================================================================
  const layers = []; // [{ id, onClose, opener }], topmost last
  let afterClose = null;
  let closingLayers = false;

  function openLayer(id, { onClose, focus } = {}) {
    const el = document.getElementById(id);
    if (!el || closingLayers || layers.some((l) => l.id === id)) return;
    layers.push({ id, onClose, opener: document.activeElement });
    el.style.zIndex = String(100 + layers.length);
    el.classList.remove("hidden");
    document.body.style.overflow = "hidden";
    history.pushState({ layer: layers.length }, "");
    (focus || el.querySelector(".modal-close"))?.focus({ preventScroll: true });
  }

  function hideTopLayer() {
    const top = layers.pop();
    const el = document.getElementById(top.id);
    top.onClose?.();
    el.classList.add("hidden");
    if (!layers.length) document.body.style.overflow = "";
    if (top.opener?.isConnected) top.opener.focus({ preventScroll: true });
  }

  // Closing goes through history so the back button and the ✕ button share one path
  function closeLayers(count = 1, then = null) {
    if (closingLayers) return;
    const n = Math.min(count, layers.length);
    if (!n) {
      then?.();
      return;
    }
    closingLayers = true;
    afterClose = then;
    history.go(-n);
  }

  function initLayers() {
    // A reload forgets the open dialogs; make the current entry match
    history.replaceState({ layer: 0 }, "");
    window.addEventListener("popstate", (e) => {
      const target = e.state?.layer || 0;
      closingLayers = false;
      while (layers.length > target) hideTopLayer();
      const then = afterClose;
      afterClose = null;
      then?.();
    });
    document.addEventListener("keydown", (e) => {
      if (!layers.length) return;
      if (e.key === "Escape") {
        closeLayers();
        return;
      }
      if (e.key !== "Tab") return;
      // Keep keyboard focus inside the open dialog
      const el = document.getElementById(layers[layers.length - 1].id);
      const items = [...el.querySelectorAll("button, a[href], input, textarea, summary, [tabindex='0']")].filter(
        (n) => !n.disabled && n.offsetParent !== null
      );
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (!el.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    });
  }

  // =========================================================================
  // Balanced Combo Generator Engine
  // =========================================================================

  // Multiplier on the chance of being picked, indexed by star rating (0 = not rated yet)
  const RATING_WEIGHT = [1, 0.1, 0.35, 1, 2, 3];
  const FAVOURITE_TAGS = ["非常好吃会复做", "家里常备菜"];

  function daysSinceCooked(recipeId) {
    const days = getRecipeNote(recipeId).logs
      .map((l) => Date.parse(`${l.date}T00:00:00`))
      .filter((t) => !Number.isNaN(t));
    if (!days.length) return null;
    const today = Date.parse(`${getTodayDateStr()}T00:00:00`);
    return Math.max(0, Math.round((today - Math.max(...days)) / 86400000));
  }

  function onHandHits(recipe) {
    return recipe.ingredients.filter((i) => state.onHand[i.id]?.on).map((i) => i.id);
  }

  function recipeWeight(recipe) {
    const note = getRecipeNote(recipe.id);
    let w = RATING_WEIGHT[note.rating] || 1;
    if (note.tags.some((t) => FAVOURITE_TAGS.includes(t))) w *= 1.5;
    const days = daysSinceCooked(recipe.id);
    if (days !== null && days <= 7) w *= 0.15;
    else if (days !== null && days <= 14) w *= 0.5;
    return w * (1 + 4 * onHandHits(recipe).length);
  }

  function pickWeighted(recipes) {
    if (!recipes.length) return null;
    const weights = recipes.map(recipeWeight);
    let roll = Math.random() * weights.reduce((a, b) => a + b, 0);
    for (let i = 0; i < recipes.length; i++) {
      roll -= weights[i];
      if (roll < 0) return recipes[i];
    }
    return recipes[recipes.length - 1];
  }

  function getEligibleForSlot(slotId, excludeRecipeIds = new Set()) {
    let pool = RECIPES.filter((r) => r.slot === slotId && !excludeRecipeIds.has(r.id));
    if (state.prefs.noSeafood) {
      pool = pool.filter((r) => !r.hasSeafood);
    }
    if (state.prefs.noSpicy) {
      pool = pool.filter((r) => !r.spicy);
    }
    // Fallback if filters too restrictive
    if (!pool.length) {
      pool = RECIPES.filter((r) => r.slot === slotId);
    }
    return pool;
  }

  // Which proteins / vegetables a candidate would repeat from the other dishes in the same batch
  function findClashes(recipe, slots) {
    const clash = { protein: false, veggie: false };
    Object.entries(slots).forEach(([slotId, id]) => {
      const other = RECIPE_MAP[id];
      if (!other || slotId === recipe.slot) return;
      if (recipe.proteinGroup !== "none" && recipe.proteinGroup === other.proteinGroup) clash.protein = true;
      if ((recipe.veggieKeys || []).some((v) => (other.veggieKeys || []).includes(v))) clash.veggie = true;
    });
    return clash;
  }

  function chooseRecipeForSlot(slotId, currentSlots, crossBatchIds) {
    const usedIds = new Set([...crossBatchIds, ...Object.values(currentSlots).filter(Boolean)]);

    let candidates = getEligibleForSlot(slotId, usedIds);
    if (!candidates.length) {
      candidates = getEligibleForSlot(slotId, new Set());
    }

    // Preference 1: avoid duplicate protein group for main dishes
    if (slotId === "ip_main" || slotId === "af_main") {
      const noDupProtein = candidates.filter((r) => !findClashes(r, currentSlots).protein);
      if (noDupProtein.length) candidates = noDupProtein;
    }

    // Preference 2: avoid duplicate vegetables
    if (slotId === "ind_veg" || slotId === "af_cold_veg") {
      const noDupVeg = candidates.filter((r) => !findClashes(r, currentSlots).veggie);
      if (noDupVeg.length) candidates = noDupVeg;
    }

    // Preference 3: Lazy mode biases
    if (state.prefs.lazy) {
      if (slotId === "af_cold_veg") {
        const cold = candidates.filter((r) => r.appliance === "microwave_cold");
        if (cold.length && Math.random() < 0.75) candidates = cold;
      }
      const quick = candidates.filter((r) => !isSlowDish(r));
      if (quick.length) candidates = quick;
    }

    // Ratings, recent cooking and on-hand ingredients only tilt the odds from here
    return pickWeighted(candidates);
  }

  // Dishes lazy mode avoids: rice that blocks the Instant Pot, and long braises
  function isSlowDish(r) {
    if (r.slot === "carb") return r.appliance === "instant_pot";
    return r.slot === "ip_main" && r.cookTimeMin > 25;
  }

  function makeBatch(index, count, slots) {
    if (count === 1) {
      return {
        title: "本次备餐搭配（3–4 天 · 5–6 盒）",
        subtitle: "2 道主菜 + 2 道耐放蔬菜 + 1 种主食，交叉装盒不重样",
        slots
      };
    }
    return index === 0
      ? {
          title: "第一批 · 周日晚上备餐（周一～周三 · 5–6 盒）",
          subtitle: "上半周组合：周日一次搞定 3 天午餐/晚餐",
          slots
        }
      : {
          title: "第二批 · 周三晚上备餐（周四～周六/日 · 5–6 盒）",
          subtitle: "下半周组合：与周日完全换口味，不重样不吃腻",
          slots
        };
  }

  // keep[b] holds the slots of batch b that must stay as they are
  function buildBatches(count, keep) {
    const crossBatchIds = new Set(keep.flatMap((slots) => Object.values(slots || {})));
    return Array.from({ length: count }, (_, b) => {
      const slots = { ...(keep[b] || {}) };
      SLOT_ORDER.forEach((slotId) => {
        if (slots[slotId]) return;
        const chosen = chooseRecipeForSlot(slotId, slots, crossBatchIds);
        if (chosen) {
          slots[slotId] = chosen.id;
          crossBatchIds.add(chosen.id);
        }
      });
      return makeBatch(b, count, slots);
    });
  }

  function batchRecipes(batch) {
    return SLOT_ORDER.map((s) => RECIPE_MAP[batch.slots[s]]).filter(Boolean);
  }

  function getOnHandIds() {
    return Object.keys(state.onHand).filter((id) => state.onHand[id].on && INGREDIENT_MAP[id]);
  }

  function splitOnHandByUse(batches) {
    const used = new Set(batches.flatMap(batchRecipes).flatMap((r) => r.ingredients.map((i) => i.id)));
    const ids = getOnHandIds();
    return { used: ids.filter((id) => used.has(id)), unused: ids.filter((id) => !used.has(id)) };
  }

  // With ingredients to use up, roll many combos and keep the one that uses the most of them
  function rollBatches(count, keep) {
    if (!getOnHandIds().length) return buildBatches(count, keep);
    let best = null;
    let bestUsed = -1;
    for (let i = 0; i < 80; i++) {
      const batches = buildBatches(count, keep);
      const used = splitOnHandByUse(batches).used.length;
      if (used > bestUsed) {
        best = batches;
        bestUsed = used;
      }
    }
    return best;
  }

  function generateBatches({ markTimestamp = true } = {}) {
    const count = state.mode === "week" ? 2 : 1;
    const keep = Array.from({ length: count }, (_, b) => {
      const prev = state.batches[b]?.slots || {};
      return Object.fromEntries(
        SLOT_ORDER.filter((s) => state.locks[`${b}:${s}`] && RECIPE_MAP[prev[s]]).map((s) => [s, prev[s]])
      );
    });
    if (markTimestamp) rememberCombo();
    state.batches = rollBatches(count, keep);
    // A new combo is a new shopping trip: only what was bought for locked dishes still counts
    keepBoughtFor(new Set(keep.flatMap((slots) => Object.values(slots))));
    commitCombo(markTimestamp);
  }

  function setBatchSlot(batchIdx, slotId, recipeId, { lock = false } = {}) {
    state.batches[batchIdx].slots[slotId] = recipeId;
    const key = `${batchIdx}:${slotId}`;
    if (lock) state.locks[key] = true;
    else delete state.locks[key];
  }

  function otherDishIds(batchIdx, slotId) {
    return new Set(
      state.batches.flatMap((b, i) =>
        SLOT_ORDER.filter((s) => i !== batchIdx || s !== slotId).map((s) => b.slots[s])
      )
    );
  }

  function rollReplacement(batchIdx, slotId) {
    const batch = state.batches[batchIdx];
    const exclude = otherDishIds(batchIdx, slotId).add(batch.slots[slotId]);
    const rest = { ...batch.slots };
    delete rest[slotId];
    return chooseRecipeForSlot(slotId, rest, exclude);
  }

  function swapSingleSlot(batchIdx, slotId) {
    if (!state.batches[batchIdx]) return;
    const replacement = rollReplacement(batchIdx, slotId);
    if (!replacement) return;
    rememberCombo();
    setBatchSlot(batchIdx, slotId, replacement.id);
    commitCombo();
    toastWithUndo(`已更换为：${replacement.name}`);
  }

  // Put one specific recipe into the combo; locked, because the user chose it by name
  function pickRecipeForBatch(batchIdx, recipeId) {
    const r = RECIPE_MAP[recipeId];
    const batch = state.batches[batchIdx];
    if (!r || !batch || batch.slots[r.slot] === recipeId) return;
    const replaced = RECIPE_MAP[batch.slots[r.slot]];
    rememberCombo();
    setBatchSlot(batchIdx, r.slot, recipeId, { lock: true });
    commitCombo();
    toastWithUndo(`已放进搭配并锁定${replaced ? `，换掉了「${replaced.name}」` : ""}`);
  }

  // Ticking a preference only replaces the dishes that break it
  const PREF_CONFLICT = {
    noSeafood: (r) => r.hasSeafood,
    noSpicy: (r) => r.spicy,
    lazy: isSlowDish
  };

  function setPreference(pref, on) {
    const before = comboSnapshot();
    state.prefs[pref] = on;
    const swapped = [];
    const lockedConflicts = [];
    if (on) {
      state.batches.forEach((batch, b) => {
        SLOT_ORDER.forEach((slotId) => {
          const r = RECIPE_MAP[batch.slots[slotId]];
          if (!r || !PREF_CONFLICT[pref](r)) return;
          if (state.locks[`${b}:${slotId}`]) {
            lockedConflicts.push(r.name);
            return;
          }
          const next = rollReplacement(b, slotId);
          if (!next || PREF_CONFLICT[pref](next)) return;
          setBatchSlot(b, slotId, next.id);
          swapped.push(r.name);
        });
      });
    }
    if (swapped.length) pushUndo(before);
    commitCombo();
    const parts = [];
    if (swapped.length) parts.push(`换掉了：${swapped.join("、")}`);
    if (lockedConflicts.length) parts.push(`锁定的没动：${lockedConflicts.join("、")}`);
    if (swapped.length) toastWithUndo(parts.join("；"));
    else showToast(parts.join("") || (on ? "已设置，当前搭配不用换" : "已取消，下次随机时生效"));
  }

  // Single <-> week keeps the first batch; the second one is parked so switching back restores it
  let parkedBatch = null;
  function setMode(nextMode) {
    if (nextMode === state.mode || !state.batches.length) return;
    rememberCombo();
    const first = state.batches[0].slots;
    state.mode = nextMode;
    if (nextMode === "single") {
      parkedBatch = state.batches[1]?.slots || null;
      state.batches = [makeBatch(0, 1, first)];
      SLOT_ORDER.forEach((s) => delete state.locks[`1:${s}`]);
    } else {
      const reusable = parkedBatch && !Object.values(parkedBatch).some((id) => Object.values(first).includes(id));
      state.batches = reusable
        ? [makeBatch(0, 2, first), makeBatch(1, 2, parkedBatch)]
        : rollBatches(2, [first, {}]);
    }
    syncGeneratorControls();
    commitCombo();
    toastWithUndo(nextMode === "week" ? "已保留第一批，加上了周三那批" : "已保留第一批");
  }

  function toggleSlotLock(batchIdx, slotId) {
    const key = `${batchIdx}:${slotId}`;
    if (state.locks[key]) {
      delete state.locks[key];
    } else {
      state.locks[key] = true;
    }
    persistLastCombo();
    renderComboBatchesOnly();
  }

  // ----- Undo: every change to the combo can be taken back, also after a reload -----
  const undoStack = loadJSON(STORAGE_KEYS.undo, []);

  function comboSnapshot() {
    return JSON.parse(
      JSON.stringify({
        mode: state.mode,
        prefs: state.prefs,
        batches: state.batches,
        locks: state.locks,
        checkedShop: state.checkedShop
      })
    );
  }

  function pushUndo(snapshot) {
    if (!isValidBatchList(snapshot.batches)) return;
    undoStack.push(snapshot);
    if (undoStack.length > 10) undoStack.shift();
    saveJSON(STORAGE_KEYS.undo, undoStack);
  }

  function rememberCombo() {
    pushUndo(comboSnapshot());
  }

  function undoCombo() {
    const prev = undoStack.pop();
    if (!prev || !isValidBatchList(prev.batches)) return;
    saveJSON(STORAGE_KEYS.undo, undoStack);
    state.mode = prev.mode;
    state.prefs = prev.prefs;
    state.batches = prev.batches;
    state.locks = prev.locks || {};
    state.checkedShop = prev.checkedShop || {};
    persistCheckedShop();
    syncGeneratorControls();
    commitCombo();
    showToast("已恢复上一套搭配");
  }

  function toastWithUndo(msg) {
    showToast(msg, { label: "撤销", onClick: undoCombo });
  }

  function commitCombo(markTimestamp = true) {
    persistLastCombo(markTimestamp);
    renderComboView();
  }

  function persistLastCombo(markTimestamp = true) {
    state.lastComboUpdatedAt = markTimestamp ? new Date().toISOString() : "";
    saveJSON(STORAGE_KEYS.lastCombo, buildLastComboPayload());
    if (markTimestamp) scheduleAutoSync();
  }

  function buildLastComboPayload() {
    return {
      mode: state.mode,
      prefs: state.prefs,
      batches: state.batches,
      locks: state.locks,
      updatedAt: state.lastComboUpdatedAt || ""
    };
  }

  function syncGeneratorControls() {
    document.querySelectorAll(".seg-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.mode === state.mode);
      b.setAttribute("aria-pressed", String(b.dataset.mode === state.mode));
    });
    const boxes = { "pref-no-seafood": "noSeafood", "pref-no-spicy": "noSpicy", "pref-lazy": "lazy" };
    Object.entries(boxes).forEach(([id, pref]) => {
      const el = document.getElementById(id);
      if (el) el.checked = Boolean(state.prefs[pref]);
    });
  }

  // =========================================================================
  // Parallel Schedule: simulates one cook and four appliances, minute by minute
  // =========================================================================
  const IP_PRESSURIZE_MIN = 8; // heating up before the Instant Pot countdown starts
  const COOL_AND_BOX_MIN = 20;

  // hands = minutes that need you, run = minutes that then run on their own.
  // `uses` is held for both; list order is priority when several tasks are ready.
  function buildTasks(batch) {
    const [ip, af, veg, side, carb] = SLOT_ORDER.map((s) => RECIPE_MAP[batch.slots[s]]);
    const tasks = [];
    const add = (id, recipe, action, spec) =>
      tasks.push({ id, recipe, action, hands: 0, run: 0, uses: null, needs: [], ...spec });

    const riceInPot = carb.appliance === "instant_pot";
    if (riceInPot) {
      add("carb", carb, "淘米加水，下 Instant Pot", { hands: carb.prepTimeMin, run: carb.cookTimeMin, uses: "instant_pot" });
      add("carb_out", carb, "盛进饭盒底部摊开，内胆冲一下", { hands: 4, uses: "instant_pot", needs: ["carb"] });
    }

    // Loading an appliance comes before any chopping, so machines never sit idle
    if (ip.soak) add("soak", ip, ip.soak.label, { hands: 1, run: ip.soak.min });
    if (ip.stovePrep) add("stove", ip, `电磁炉：${ip.stovePrep.label}`, { hands: 2, run: ip.stovePrep.min, uses: "induction" });
    add("ip", ip, "下 Instant Pot，按菜谱设高压时间", {
      hands: 3,
      run: ip.cookTimeMin + IP_PRESSURIZE_MIN,
      uses: "instant_pot",
      needs: ["ip_prep", ip.soak && "soak", ip.stovePrep && "stove", riceInPot && "carb_out"].filter(Boolean)
    });
    if (!riceInPot) {
      const inFryer = carb.appliance === "air_fryer";
      add("carb", carb, inFryer ? "放进空气炸锅" : "放进微波炉", {
        hands: 1,
        run: carb.cookTimeMin,
        uses: carb.appliance,
        needs: ["carb_prep"]
      });
    }
    add("af", af, "放进空气炸锅", { hands: 2, run: af.cookTimeMin, uses: "air_fryer", needs: ["af_prep"] });
    if (side.appliance === "air_fryer") {
      add("side", side, "接力放进空气炸锅", { hands: 2, run: side.cookTimeMin, uses: "air_fryer", needs: ["side_prep"] });
    }
    add("ip_out", ip, "开盖收汁，盛出来摊开散热", { hands: 4, needs: ["ip"] });

    const ipPrep = () => add("ip_prep", ip, "洗切备好", { hands: ip.prepTimeMin });
    if (!riceInPot) {
      ipPrep();
      add("carb_prep", carb, "洗净备好", { hands: carb.prepTimeMin });
    }
    add("af_prep", af, af.marinateMin ? "切好拌上腌料，静置入味" : "切好拌上调料", {
      hands: af.prepTimeMin,
      run: af.marinateMin || 0
    });
    if (riceInPot) ipPrep();
    add("side_prep", side, side.appliance === "air_fryer" ? "洗切，拌油和调料" : "洗净擦干，单独装小盒", { hands: side.prepTimeMin });
    add("veg_prep", veg, "洗切备好", { hands: veg.prepTimeMin });
    add("veg", veg, "电磁炉现做", { hands: veg.cookTimeMin, uses: "induction", needs: ["veg_prep"] });
    return tasks;
  }

  function simulateTasks(tasks) {
    const done = {}; // id -> minute the task is fully finished
    const freeAt = {}; // appliance -> minute it is free again
    const order = [];
    let now = 0;
    while (order.length < tasks.length) {
      const ready = tasks.find(
        (t) => !(t.id in done) && t.needs.every((n) => done[n] <= now) && (freeAt[t.uses] || 0) <= now
      );
      if (!ready) {
        now = Math.min(...[...Object.values(done), ...Object.values(freeAt)].filter((m) => m > now));
        continue;
      }
      const finish = now + ready.hands + ready.run;
      done[ready.id] = finish;
      if (ready.uses) freeAt[ready.uses] = finish;
      order.push({ ...ready, start: now, handsEnd: now + ready.hands, end: finish });
      now += ready.hands;
    }
    return { order, cookingEnd: Math.max(...Object.values(done)) };
  }

  const scheduleCache = new Map();
  function buildSchedule(batch) {
    const key = SLOT_ORDER.map((s) => batch.slots[s]).join("|");
    if (scheduleCache.has(key)) return scheduleCache.get(key);

    const { order, cookingEnd } = simulateTasks(buildTasks(batch));
    // Same dish, back to back, nothing running in between: one step for the reader
    const steps = [];
    order.forEach((t) => {
      const last = steps[steps.length - 1];
      if (last && last.recipe === t.recipe && !last.run && last.handsEnd === t.start) {
        Object.assign(last, { id: `${last.id}+${t.id}`, action: `${last.action}，${t.action}`, run: t.run, uses: t.uses || last.uses, handsEnd: t.handsEnd, end: t.end });
      } else {
        steps.push({ ...t });
      }
    });
    steps.push({
      id: "box",
      recipe: null,
      action: "菜摊开散热约 15 分钟，顺手洗锅；不烫手就盖盖装盒，进冰箱",
      start: cookingEnd,
      hands: COOL_AND_BOX_MIN,
      handsEnd: cookingEnd + COOL_AND_BOX_MIN,
      run: 0,
      end: cookingEnd + COOL_AND_BOX_MIN
    });
    const total = cookingEnd + COOL_AND_BOX_MIN;
    const schedule = { steps, total, roundedTotal: Math.ceil(total / 5) * 5 };
    scheduleCache.set(key, schedule);
    return schedule;
  }

  // =========================================================================
  // Render View 1: Combo Batches, Shopping List & Parallel Timeline
  // =========================================================================
  function renderComboView() {
    renderComboBatchesOnly();
    renderShoppingList();
    renderParallelTimeline();
  }

  function renderOnHandBar() {
    const bar = document.getElementById("on-hand-bar");
    if (!bar) return;
    const ids = getOnHandIds();
    bar.classList.toggle("hidden", !ids.length);
    if (!ids.length) return;
    const { unused } = splitOnHandByUse(state.batches);
    bar.innerHTML = `
      <span class="on-hand-label">🧊 优先用掉：</span>
      ${ids
        .map((id) => {
          const isUsed = !unused.includes(id);
          return `<button type="button" class="on-hand-chip ${isUsed ? "used" : ""}" data-remove-on-hand="${id}"
            aria-label="${escapeHtml(INGREDIENT_MAP[id].name)}，${isUsed ? "这套用上了" : "这套没用上"}，点击移除"
          >${isUsed ? "✓ " : ""}${escapeHtml(INGREDIENT_MAP[id].name)} <span aria-hidden="true">✕</span></button>`;
        })
        .join("")}
      ${unused.length ? `<span class="on-hand-hint">没打勾的这套没用上</span>` : ""}
    `;
  }

  function noteBadgeText(recipeId) {
    const note = getRecipeNote(recipeId);
    const days = daysSinceCooked(recipeId);
    const parts = [];
    if (note.rating) parts.push(`★${note.rating}`);
    if (days !== null) parts.push(days === 0 ? "今天做过" : `${days} 天前做过`);
    return parts.join(" · ") || "有笔记";
  }

  function renderComboBatchesOnly() {
    const container = document.getElementById("combo-results");
    if (!container) return;
    renderOnHandBar();
    const undoBtn = document.getElementById("btn-undo-combo");
    if (undoBtn) undoBtn.disabled = undoStack.length === 0;

    container.innerHTML = state.batches
      .map((batch, bIdx) => {
        const dishes = batchRecipes(batch);

        const proteinLabels = [];
        const pMap = { beef: "牛肉", chicken: "鸡肉", pork: "猪肉", seafood: "海鲜", tofu: "豆制品" };
        dishes.forEach((d) => {
          if (d.proteinGroup && pMap[d.proteinGroup] && !proteinLabels.includes(pMap[d.proteinGroup])) {
            proteinLabels.push(pMap[d.proteinGroup]);
          }
        });

        const earlyDishes = dishes.filter((d) => d.eatPriority === "early").map((d) => d.name);
        const lateDishes = dishes.filter((d) => d.eatPriority === "late").map((d) => d.name);

        const cardsHtml = SLOT_ORDER.map((slotId) => {
          const r = RECIPE_MAP[batch.slots[slotId]];
          if (!r) return "";
          const slotInfo = DATA.slots[slotId];
          const appInfo = DATA.appliances[r.appliance];
          const isLocked = Boolean(state.locks[`${bIdx}:${slotId}`]);
          const at = `data-batch="${bIdx}" data-slot="${slotId}"`;

          const ingPreview = r.ingredients
            .slice(0, 3)
            .map((i) => `${i.name} (${i.en})`)
            .join(" · ");

          return `
            <article class="slot-card ${isLocked ? "locked" : ""}">
              <div class="slot-top">
                <span class="slot-role">${escapeHtml(slotInfo.role)}</span>
                <div class="slot-actions">
                  <button type="button" class="icon-btn ${isLocked ? "locked" : ""}" data-action="lock" ${at}
                    aria-pressed="${isLocked}" aria-label="锁定${escapeHtml(r.name)}"
                    title="${isLocked ? "点击解锁" : "锁定这道菜，随机时保留"}"
                  >${isLocked ? "🔒" : "🔓"}</button>
                  <button type="button" class="icon-btn" data-action="pick" ${at}
                    aria-label="从列表里挑一道，换掉${escapeHtml(r.name)}" title="从列表里挑一道"
                  >📋</button>
                  <button type="button" class="icon-btn" data-action="swap" ${at}
                    aria-label="随机换掉${escapeHtml(r.name)}" title="随机换一道同类菜"
                  >🔄</button>
                </div>
              </div>

              <div class="slot-clickable" data-open-recipe="${r.id}" role="button" tabindex="0">
                <div class="slot-badges">
                  <span class="badge ${appInfo.colorClass}">${appInfo.icon} ${appInfo.short}</span>
                  ${r.eatPriority === "early" ? `<span class="badge badge-early">前2天先吃</span>` : ""}
                  ${hasAnyNote(r.id) ? `<span class="badge badge-note">${noteBadgeText(r.id)}</span>` : ""}
                </div>
                <h4 class="slot-dish-name">${escapeHtml(r.name)}</h4>
                <div class="slot-ing-preview">${escapeHtml(ingPreview)}</div>
              </div>

              <div class="slot-footer">
                <span>⏱️ 备${r.prepTimeMin}m · 烹${r.cookTimeMin}m</span>
                <span>${escapeHtml(r.servings)}</span>
              </div>
            </article>
          `;
        }).join("");

        return `
          <div class="batch-block">
            <div class="batch-header">
              <div>
                <h3 class="batch-title">${escapeHtml(batch.title)}</h3>
                <div class="batch-meta">
                  <span class="meta-pill">⏱️ 并行约 ${buildSchedule(batch).roundedTotal} 分钟</span>
                  <span class="meta-pill">🥩 ${escapeHtml(proteinLabels.join(" + ") || "均衡")}</span>
                  <span class="meta-pill">🍱 冷藏 3–4 天</span>
                </div>
              </div>
            </div>

            <div class="eat-order-banner">
              <span><strong>📌 冷藏食用顺序：</strong></span>
              ${earlyDishes.length ? `<span>🔴 <strong>第 1–2 天先吃</strong>：${escapeHtml(earlyDishes.join("、"))}</span>` : `<span>🟢 本批食材均耐放 3–4 天</span>`}
              ${lateDishes.length ? `<span>🟢 <strong>第 3–4 天越放越香</strong>：${escapeHtml(lateDishes.join("、"))}</span>` : ""}
            </div>

            <div class="slot-grid">${cardsHtml}</div>
          </div>
        `;
      })
      .join("");
  }

  // ----- Shopping list -----
  const AISLES = ["protein", "produce", "tofu_grain", "pantry"];
  // Dry goods keep for months, so like seasonings they can be marked 家里常备
  const DRY_GOODS = new Set(["white_rice", "quinoa", "brown_rice", "yuba"]);
  const WEEK_DAYS = ["周日", "周三"];
  const DAYS_UNTIL_SECOND_BATCH = 3;

  // "2 个中等" -> { lo: 2, hi: 2, unit: "个" };  "4–6 个" -> { lo: 4, hi: 6, unit: "个" }
  function parseAmount(text) {
    const m = /^(半|\d+(?:\.\d+)?)(?:\s*[–-]\s*(\d+(?:\.\d+)?))?\s*(量杯|g|ml|个|根|包|袋|罐|盒)/.exec(text.trim());
    if (!m) return null;
    const lo = m[1] === "半" ? 0.5 : Number(m[1]);
    return { lo, hi: m[2] ? Number(m[2]) : lo, unit: m[3] };
  }

  function formatQuantity({ lo, hi, unit }) {
    const num = (n) => String(Math.round(n * 100) / 100);
    if (lo === 0.5 && hi === 0.5 && unit !== "量杯") return `半${unit}`;
    const range = lo === hi ? num(lo) : `${num(lo)}–${num(hi)}`;
    const space = unit === "g" || unit === "ml" ? "" : " ";
    const pounds = unit === "g" && lo === hi && lo >= 300 ? ` (约 ${(lo / 453.6).toFixed(1)} lb)` : "";
    return `${range}${space}${unit}${pounds}`;
  }

  function sumAmounts(amounts) {
    if (amounts.length === 1) return amounts[0];
    const byUnit = new Map();
    const unparsed = [];
    amounts.forEach((text) => {
      const q = parseAmount(text);
      if (!q) {
        unparsed.push(text);
        return;
      }
      const sum = byUnit.get(q.unit) || { lo: 0, hi: 0, unit: q.unit };
      byUnit.set(q.unit, { lo: sum.lo + q.lo, hi: sum.hi + q.hi, unit: q.unit });
    });
    return [...[...byUnit.values()].map(formatQuantity), ...unparsed].join(" + ");
  }

  function buildShoppingItems() {
    const items = new Map();
    const add = (aisle, id, use) => {
      const key = `${aisle}:${id}`;
      if (!items.has(key)) items.set(key, { key, id, aisle, uses: [] });
      items.get(key).uses.push(use);
    };
    state.batches.forEach((batch, b) => {
      batchRecipes(batch).forEach((r) => {
        r.ingredients.forEach((ing) => {
          add(AISLES.includes(ing.aisle) ? ing.aisle : "produce", ing.id, {
            recipeId: r.id, dish: r.name, batch: b, amount: ing.amount, name: ing.name, en: ing.en
          });
        });
        r.seasonings.forEach((sea) => {
          const meta = SEASONING_MAP[sea.id];
          add("pantry", sea.id, {
            recipeId: r.id, dish: r.name, batch: b, amount: sea.amount, name: meta ? meta.name : sea.name, en: meta ? meta.en : ""
          });
        });
      });
    });

    return [...items.values()].map((item) => {
      const { id, uses } = item;
      // Recipes word the same ingredient differently; fall back to the catalog name once they disagree
      const sameName = uses.every((u) => u.name === uses[0].name);
      const label = sameName ? uses[0] : INGREDIENT_MAP[id] || uses[0];
      const canStock = item.aisle === "pantry" || DRY_GOODS.has(id);
      const bought = state.checkedShop[item.key];
      let status = "buy";
      if (canStock && state.pantry[id]?.on) status = "stocked";
      else if (state.onHand[id]?.on) status = "onHand";
      else if (Array.isArray(bought) && uses.every((u) => bought.includes(u.recipeId))) status = "bought";
      return {
        ...item,
        name: label.name,
        en: label.en,
        canStock,
        status,
        total: item.aisle === "pantry" ? "" : sumAmounts(uses.map((u) => u.amount)),
        freeze: item.aisle === "protein" ? freezeAdvice(id, uses) : null
      };
    });
  }

  // Week mode: raw meat bought for Sunday may not keep until Wednesday
  function freezeAdvice(id, uses) {
    const days = INGREDIENT_MAP[id]?.rawFridgeDays;
    const later = state.mode === "week" ? uses.filter((u) => u.batch === 1) : [];
    if (!days || !later.length) return null;
    const amount = sumAmounts(later.map((u) => u.amount));
    return days < DAYS_UNTIL_SECOND_BATCH
      ? { mustFreeze: true, text: `❄️ 周三用的 ${amount}：买回来先冷冻，周二晚上移到冷藏室解冻` }
      : { mustFreeze: false, text: `🧊 周三用的 ${amount}：周日买可以冷藏到周三，买得更早就先冷冻` };
  }

  function keepBoughtFor(recipeIds) {
    const next = {};
    Object.entries(state.checkedShop).forEach(([key, ids]) => {
      const kept = Array.isArray(ids) ? ids.filter((id) => recipeIds.has(id)) : [];
      if (kept.length) next[key] = kept;
    });
    if (JSON.stringify(next) === JSON.stringify(state.checkedShop)) return;
    state.checkedShop = next;
    persistCheckedShop();
  }

  // Ticks used to be plain `true`. On seasonings that meant "already at home", so those become 家里常备.
  function upgradeOldChecks() {
    const old = Object.keys(state.checkedShop).filter((key) => state.checkedShop[key] === true);
    if (!old.length) return;
    const current = new Map(buildShoppingItems().map((i) => [i.key, i]));
    old.forEach((key) => {
      const id = key.split(":")[1];
      delete state.checkedShop[key];
      if (key.startsWith("pantry:")) {
        if (!state.pantry[id]) state.pantry[id] = { on: true, at: state.checkedShopUpdatedAt || new Date().toISOString() };
      } else if (current.has(key)) {
        state.checkedShop[key] = current.get(key).uses.map((u) => u.recipeId);
      }
    });
    saveJSON(STORAGE_KEYS.pantry, state.pantry);
    saveJSON(STORAGE_KEYS.checkedShop, { items: state.checkedShop, updatedAt: state.checkedShopUpdatedAt });
  }

  function setFlags(mapName, ids, on) {
    const at = new Date().toISOString();
    ids.forEach((id) => {
      state[mapName][id] = { on, at };
    });
    saveJSON(STORAGE_KEYS[mapName], state[mapName]);
    scheduleAutoSync();
  }

  function renderShopItem(item) {
    const week = state.batches.length > 1;
    const checked = item.status === "bought";
    const uses = item.uses
      .map((u) => {
        const variant = u.name !== item.name && item.aisle !== "pantry" ? `${u.name} ` : "";
        const amount = item.uses.length > 1 && item.aisle !== "pantry" ? `${variant}${u.amount} ` : "";
        return `${amount}${week ? `${WEEK_DAYS[u.batch]}·` : ""}${u.dish}`;
      })
      .join(item.aisle === "pantry" ? "、" : "；");
    const action =
      item.status === "stocked"
        ? `<button type="button" class="shop-action" data-stock-off="${item.id}">用完了</button>`
        : item.status === "onHand"
        ? `<button type="button" class="shop-action" data-remove-on-hand="${item.id}">不够，要买</button>`
        : item.canStock
        ? `<button type="button" class="shop-action" data-stock-on="${item.id}">家里常备</button>`
        : "";
    const tickable = item.status === "buy" || checked;
    const body = `
      <span class="shop-item-main">
        <strong>${escapeHtml(item.name)}</strong>
        ${item.en ? `<span class="shop-en">${escapeHtml(item.en)}</span>` : ""}
        ${item.total ? `<span class="shop-total">${escapeHtml(item.total)}</span>` : ""}
        <span class="shop-amount">${escapeHtml(uses)}</span>
      </span>
    `;
    return `
      <li class="shop-item ${checked ? "checked" : ""}" data-shop-key="${escapeHtml(item.key)}">
        <div class="shop-row">
          ${tickable ? `<label class="shop-tick"><input type="checkbox" ${checked ? "checked" : ""} />${body}</label>` : `<div class="shop-tick">${body}</div>`}
          ${action}
        </div>
        ${item.freeze ? `<div class="shop-freeze ${item.freeze.mustFreeze ? "must" : ""}">${escapeHtml(item.freeze.text)}</div>` : ""}
      </li>
    `;
  }

  function renderShoppingList() {
    const body = document.getElementById("shopping-list-body");
    if (!body) return;
    const items = buildShoppingItems();
    const toBuy = items.filter((i) => i.status === "buy").length;
    const bought = items.filter((i) => i.status === "bought").length;
    const onHand = items.filter((i) => i.status === "onHand");
    const stocked = items.filter((i) => i.status === "stocked");
    const wasOpen = body.querySelector(".stocked-group")?.open;

    const sub = document.getElementById("shopping-sub");
    if (sub) sub.textContent = toBuy ? `还要买 ${toBuy} 样${bought ? `，已买 ${bought} 样` : ""}` : "都买齐了 ✓";
    setTabCount("shop", toBuy ? String(toBuy) : "✓");

    const aisleHtml = AISLES.map((aisle) => {
      const list = items.filter((i) => i.aisle === aisle && (i.status === "buy" || i.status === "bought"));
      if (!list.length) return "";
      const bulk =
        aisle === "pantry" && list.some((i) => i.status === "buy")
          ? `<button type="button" class="shop-action" data-stock-all>这些家里都有</button>`
          : "";
      return `
        <div class="aisle-group">
          <h4 class="aisle-title"><span>${DATA.aisleLabels[aisle]}</span>${bulk}</h4>
          <ul class="shop-items">${list.map(renderShopItem).join("")}</ul>
        </div>
      `;
    }).join("");

    const onHandHtml = onHand.length
      ? `
        <div class="aisle-group">
          <h4 class="aisle-title"><span>🧊 冰箱里已有，核对一下够不够</span></h4>
          <ul class="shop-items">${onHand.map(renderShopItem).join("")}</ul>
        </div>`
      : "";

    const stockedHtml = stocked.length
      ? `
        <details class="stocked-group" ${wasOpen ? "open" : ""}>
          <summary>🏠 家里常备，不用买（${stocked.length}）</summary>
          <ul class="shop-items">${stocked.map(renderShopItem).join("")}</ul>
        </details>`
      : "";

    body.innerHTML = aisleHtml + onHandHtml + stockedHtml;
  }

  function buildShoppingText() {
    const items = buildShoppingItems();
    const pending = items.filter((i) => i.status === "buy");
    // Everything ticked already: copy the whole list rather than an empty one
    const list = pending.length ? pending : items.filter((i) => i.status === "bought");
    const lines = ["【备餐小灶 · 美国超市采购清单】"];
    const line = (item) =>
      `☐ ${item.name}${item.en ? ` (${item.en})` : ""}${item.total ? ` — ${item.total}` : ""}${item.freeze ? `\n   ${item.freeze.text}` : ""}`;
    AISLES.forEach((aisle) => {
      const group = list.filter((i) => i.aisle === aisle);
      if (group.length) lines.push(`\n${DATA.aisleLabels[aisle]}`, ...group.map(line));
    });
    const onHand = items.filter((i) => i.status === "onHand");
    if (onHand.length) lines.push("\n🧊 冰箱里已有，核对够不够", ...onHand.map(line));
    return lines.join("\n");
  }

  function copyShoppingListToClipboard() {
    const text = buildShoppingText();
    const fallbackCopy = () => {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
        showToast("已复制还没买的中英文清单！");
      } catch {
        showToast("复制失败，请手动选中清单复制");
      }
      document.body.removeChild(ta);
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => showToast("已复制还没买的中英文清单！"),
        fallbackCopy
      );
    } else {
      fallbackCopy();
    }
  }

  // ----- Timeline -----
  function formatClock(min) {
    return `${Math.floor(min / 60)}:${String(min % 60).padStart(2, "0")}`;
  }

  // Ticks belong to one exact combo and stay on this device
  function comboKey() {
    return state.batches.map((b) => SLOT_ORDER.map((s) => b.slots[s]).join("|")).join("/");
  }

  function getTimelineDone() {
    const saved = loadJSON(STORAGE_KEYS.timeline, {});
    return saved.combo === comboKey() && Array.isArray(saved.done) ? saved.done : [];
  }

  function toggleTimelineStep(stepKey) {
    const done = new Set(getTimelineDone());
    if (!done.delete(stepKey)) done.add(stepKey);
    saveJSON(STORAGE_KEYS.timeline, { combo: comboKey(), done: [...done] });
    renderParallelTimeline();
  }

  function thawNames(batch) {
    const names = batchRecipes(batch)
      .flatMap((r) => r.ingredients)
      .filter((i) => INGREDIENT_MAP[i.id]?.rawFridgeDays < DAYS_UNTIL_SECOND_BATCH)
      .map((i) => INGREDIENT_MAP[i.id].name);
    return [...new Set(names)];
  }

  function renderTimelineStep(step, stepKey, isDone, isNext) {
    const app = step.uses ? DATA.appliances[step.uses] : null;
    const timerMin = step.run;
    const timerTag = { soak: "泡发", stove: "焯水/煮蛋", af_prep: "腌制" }[step.id];
    const timerLabel = step.recipe ? (timerTag ? `${step.recipe.name} · ${timerTag}` : step.recipe.name) : "";
    return `
      <li class="timeline-step ${isDone ? "done" : ""} ${isNext ? "next" : ""}">
        <label class="timeline-tick">
          <input type="checkbox" data-timeline-step="${escapeHtml(stepKey)}" ${isDone ? "checked" : ""} />
          <span class="timeline-main">
            <span class="timeline-time">${escapeHtml(step.when || formatClock(step.start))}${app ? ` · ${app.icon} ${app.label}` : ""}</span>
            ${step.recipe ? `<span class="timeline-title">${escapeHtml(step.recipe.name)}</span>` : ""}
            <span class="timeline-desc">${escapeHtml(step.action)}${timerMin ? `（${formatClock(step.end)} 好）` : ""}</span>
          </span>
        </label>
        ${
          step.recipe || timerMin
            ? `<div class="timeline-actions">
                ${timerMin ? `<button type="button" class="shop-action" data-start-timer="${timerMin}" data-timer-label="${escapeHtml(timerLabel)}">⏱ 计时 ${timerMin} 分钟</button>` : ""}
                ${step.recipe ? `<button type="button" class="shop-action" data-cook="${step.recipe.id}">看步骤</button>` : ""}
              </div>`
            : ""
        }
      </li>
    `;
  }

  function renderParallelTimeline() {
    const body = document.getElementById("timeline-body");
    if (!body) return;
    const done = new Set(getTimelineDone());
    const totals = state.batches.map((b) => buildSchedule(b).roundedTotal);
    const sub = document.getElementById("timeline-sub");
    if (sub) sub.textContent = `按这套菜的实际时间排的，约 ${totals.join(" + ")} 分钟；做完一步勾一步`;
    setTabCount("time", `${totals.join("+")}分`);

    body.innerHTML = state.batches
      .map((batch, b) => {
        const steps = buildSchedule(batch).steps.slice();
        const thaw = b === 1 ? thawNames(batch) : [];
        if (thaw.length) {
          steps.unshift({ id: "thaw", when: "前一天 · 周二晚上", recipe: null, run: 0, action: `把冷冻的${thaw.join("、")}移到冷藏室解冻` });
        }
        const keys = steps.map((s) => `${b}:${s.id}`);
        const nextKey = keys.find((k) => !done.has(k));
        const started = keys.some((k) => done.has(k));
        const heading = state.batches.length > 1 ? `<h4 class="timeline-batch-heading">${escapeHtml(batch.title)}</h4>` : "";
        return `
          ${heading}
          <ol class="timeline-list">
            ${steps.map((s, i) => renderTimelineStep(s, keys[i], done.has(keys[i]), started && keys[i] === nextKey)).join("")}
          </ol>
        `;
      })
      .join("");
  }

  // ----- Phone: 搭配 / 采购 / 时间轴 as three tabs instead of one long page -----
  function setTabCount(pane, text) {
    const el = document.getElementById(`tab-count-${pane}`);
    if (el) el.textContent = text;
  }

  function setHomePane(pane, { scroll = true } = {}) {
    const view = document.getElementById("view-generator");
    if (!view) return;
    view.dataset.pane = pane;
    document.querySelectorAll(".home-tab").forEach((b) => {
      b.classList.toggle("active", b.dataset.pane === pane);
      b.setAttribute("aria-pressed", String(b.dataset.pane === pane));
    });
    saveJSON(STORAGE_KEYS.ui, { pane });
    if (scroll) window.scrollTo(0, 0);
  }

  // =========================================================================
  // View 2: Recipe Library & Multi-Facet Filter Engine
  // =========================================================================
  function countRecipesWithIngredient(ingId) {
    return RECIPES.filter((r) => r.ingredients.some((i) => i.id === ingId)).length;
  }

  function countRecipesWithSeasoning(seaId) {
    return RECIPES.filter((r) => r.seasonings.some((s) => s.id === seaId)).length;
  }

  function renderFacetPanels() {
    const ingContainer = document.getElementById("facet-ingredients");
    const seaContainer = document.getElementById("facet-seasonings");

    if (ingContainer) {
      ingContainer.innerHTML = DATA.ingredientGroups
        .map((grp) => {
          const chips = grp.items
            .map((item) => {
              const cnt = countRecipesWithIngredient(item.id);
              if (cnt === 0) return "";
              const sel = state.filters.ingredients.has(item.id);
              return `
                <button
                  class="facet-chip ${sel ? "selected" : ""}"
                  data-facet-type="ingredient"
                  data-facet-id="${item.id}"
                  title="${escapeHtml(item.name)} (${escapeHtml(item.en)})"
                >
                  <span>${escapeHtml(item.name)}</span>
                  <span class="chip-en">${escapeHtml(item.en)}</span>
                  <span class="chip-cnt">${cnt}</span>
                </button>
              `;
            })
            .join("");

          return `
            <div class="facet-group">
              <div class="facet-group-title">${escapeHtml(grp.group)}</div>
              <div class="chip-cloud">${chips}</div>
            </div>
          `;
        })
        .join("");
    }

    if (seaContainer) {
      const chips = DATA.seasoningCatalog
        .map((sea) => {
          const cnt = countRecipesWithSeasoning(sea.id);
          if (cnt === 0) return "";
          const sel = state.filters.seasonings.has(sea.id);
          return `
            <button
              class="facet-chip ${sel ? "selected" : ""}"
              data-facet-type="seasoning"
              data-facet-id="${sea.id}"
              title="${escapeHtml(sea.name)} (${escapeHtml(sea.en)})"
            >
              <span>${escapeHtml(sea.name)}</span>
              <span class="chip-en">${escapeHtml(sea.en)}</span>
              <span class="chip-cnt">${cnt}</span>
            </button>
          `;
        })
        .join("");

      seaContainer.innerHTML = `
        <div class="facet-group">
          <div class="facet-group-title">按家里现有或想用的调料筛选</div>
          <div class="chip-cloud">${chips}</div>
        </div>
      `;
    }

    // Update badge counts on facet tabs
    const ingBadge = document.getElementById("ing-selected-count");
    const seaBadge = document.getElementById("sea-selected-count");
    if (ingBadge) {
      ingBadge.textContent = String(state.filters.ingredients.size);
      ingBadge.classList.toggle("hidden", state.filters.ingredients.size === 0);
    }
    if (seaBadge) {
      seaBadge.textContent = String(state.filters.seasonings.size);
      seaBadge.classList.toggle("hidden", state.filters.seasonings.size === 0);
    }
  }

  function renderFacetToggle() {
    const open = state.filters.facetOpen;
    document.getElementById("facet-body")?.classList.toggle("hidden", !open);
    const btn = document.getElementById("btn-toggle-facet");
    if (btn) {
      btn.innerHTML = `${open ? "收起" : "展开"}<span class="wide-only">筛选</span> ${open ? "▴" : "▾"}`;
      btn.setAttribute("aria-expanded", String(open));
    }
  }

  function getFilteredRecipes() {
    const { search, category, appliance, onlyNotes, ingredients, seasonings, matchMode } = state.filters;
    const q = search.trim().toLowerCase();
    const selIngs = Array.from(ingredients);
    const selSeas = Array.from(seasonings);

    return RECIPES.filter((r) => {
      if (category !== "all" && r.category !== category) return false;
      if (appliance !== "all" && r.appliance !== appliance) return false;
      if (onlyNotes && !hasAnyNote(r.id)) return false;

      if (q) {
        const hay = [
          r.name,
          r.subtitle,
          DATA.appliances[r.appliance]?.label || "",
          ...(r.tags || []),
          ...r.ingredients.flatMap((i) => [i.name, i.en, i.usTip || ""]),
          ...r.seasonings.flatMap((s) => [s.name, SEASONING_MAP[s.id]?.en || ""])
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }

      const rIngIds = new Set(r.ingredients.map((i) => i.id));
      const rSeaIds = new Set(r.seasonings.map((s) => s.id));

      if (selIngs.length || selSeas.length) {
        if (matchMode === "and") {
          if (selIngs.some((id) => !rIngIds.has(id))) return false;
          if (selSeas.some((id) => !rSeaIds.has(id))) return false;
        } else {
          // OR across all selected ingredients & seasonings
          const ingMatch = selIngs.some((id) => rIngIds.has(id));
          const seaMatch = selSeas.some((id) => rSeaIds.has(id));
          if (!ingMatch && !seaMatch) return false;
        }
      }

      return true;
    });
  }

  function renderRecipeLibrary() {
    const list = getFilteredRecipes();
    const grid = document.getElementById("recipe-grid");
    const countEl = document.getElementById("recipe-results-count");
    const activeTagsEl = document.getElementById("active-filter-tags");
    const resetBtn = document.getElementById("btn-reset-all-filters");

    if (countEl) {
      countEl.textContent = `找到 ${list.length} / ${RECIPES.length} 道菜谱`;
    }

    // Active filter tags
    const tags = [];
    state.filters.ingredients.forEach((id) => {
      let label = id;
      DATA.ingredientGroups.forEach((g) => {
        const found = g.items.find((i) => i.id === id);
        if (found) label = `🥬 ${found.name}`;
      });
      tags.push({ type: "ingredient", id, label });
    });
    state.filters.seasonings.forEach((id) => {
      const found = SEASONING_MAP[id];
      tags.push({ type: "seasoning", id, label: `🧂 ${found ? found.name : id}` });
    });

    if (activeTagsEl) {
      activeTagsEl.innerHTML = tags
        .map(
          (t) => `
        <span class="active-tag">
          ${escapeHtml(t.label)}
          <button data-remove-filter-type="${t.type}" data-remove-filter-id="${t.id}" aria-label="移除">✕</button>
        </span>
      `
        )
        .join("");
    }

    const hasAnyFilter =
      Boolean(state.filters.search.trim()) ||
      state.filters.category !== "all" ||
      state.filters.appliance !== "all" ||
      state.filters.onlyNotes ||
      tags.length > 0;
    if (resetBtn) resetBtn.classList.toggle("hidden", !hasAnyFilter);

    if (!grid) return;

    if (!list.length) {
      grid.innerHTML = `
        <div class="empty-state">
          <p style="font-size: 26px; margin: 0 0 8px;">🔍</p>
          <p style="margin: 0 0 12px; font-weight: 700;">当前筛选条件下暂无匹配的菜谱</p>
          <p style="margin: 0 0 16px; font-size: 13px;">如果同时选了多个食材或调料，可以尝试切换为「包含任意 (OR)」或减少部分条件。</p>
          <button class="btn btn-secondary btn-sm" id="btn-empty-reset">清除全部筛选</button>
        </div>
      `;
      return;
    }

    grid.innerHTML = list
      .map((r) => {
        const appInfo = DATA.appliances[r.appliance];
        const noted = hasAnyNote(r.id);

        const ingChips = r.ingredients
          .slice(0, 4)
          .map((ing) => {
            const matched = state.filters.ingredients.has(ing.id);
            return `<span class="mini-ing ${matched ? "matched" : ""}">${escapeHtml(ing.name)} (${escapeHtml(ing.en)})</span>`;
          })
          .join("");

        const matchedSeas = r.seasonings
          .filter((s) => state.filters.seasonings.has(s.id))
          .map((s) => `<span class="mini-ing matched">🧂 ${escapeHtml(SEASONING_MAP[s.id]?.name || s.name)}</span>`)
          .join("");

        return `
          <article class="recipe-card" data-open-recipe="${r.id}" role="button" tabindex="0">
            <div class="recipe-card-badges">
              <span class="badge ${appInfo.colorClass}">${appInfo.icon} ${appInfo.short}</span>
              ${r.eatPriority === "early" ? `<span class="badge badge-early">前2天先吃</span>` : `<span class="badge badge-late">耐放 ${r.shelfLifeDays} 天</span>`}
              ${noted ? `<span class="badge badge-note">${noteBadgeText(r.id)}</span>` : ""}
            </div>
            <h3 class="recipe-card-title">${escapeHtml(r.name)}</h3>
            <p class="recipe-card-sub">${escapeHtml(r.subtitle)}</p>
            <div class="recipe-ing-chips">${ingChips}${matchedSeas}</div>
            <div class="recipe-card-footer">
              <span>⏱️ 备${r.prepTimeMin}m · 烹${r.cookTimeMin}m</span>
              <span>耐复热 <span class="stars-inline">${"★".repeat(r.reheatScore)}</span></span>
            </div>
          </article>
        `;
      })
      .join("");
  }

  // =========================================================================
  // View 3: My Notes Hub & Saved Combos
  // =========================================================================
  function renderNotesHub() {
    const notesList = document.getElementById("my-notes-list");
    const combosList = document.getElementById("saved-combos-list");

    if (notesList) {
      const notedIds = Object.keys(state.notes)
        .filter((id) => RECIPE_MAP[id] && hasAnyNote(id))
        .sort((a, b) => (state.notes[b].updatedAt || "").localeCompare(state.notes[a].updatedAt || ""));

      if (!notedIds.length) {
        notesList.innerHTML = `
          <div class="empty-state" style="padding: 32px 16px;">
            <p style="margin: 0 0 6px; font-weight: 700;">还没有记录任何菜谱笔记</p>
            <p style="margin: 0; font-size: 13px;">点开任意一道菜谱，在底部就能记录你的实操心得、评分和打卡日志！</p>
          </div>
        `;
      } else {
        notesList.innerHTML = notedIds
          .map((id) => {
            const r = RECIPE_MAP[id];
            const n = getRecipeNote(id);
            const appInfo = DATA.appliances[r.appliance];
            const previewText = n.text.trim()
              ? n.text.trim()
              : n.logs.length
              ? `最新打卡 (${n.logs[0].date})：${n.logs[0].text}`
              : "已添加快捷标签 / 评分";
            return `
              <div class="note-summary-card" data-open-recipe="${r.id}" role="button" tabindex="0">
                <div class="note-summary-top">
                  <strong>${escapeHtml(r.name)}</strong>
                  <span class="badge ${appInfo.colorClass}">${appInfo.icon} ${appInfo.short}</span>
                </div>
                <div style="display:flex; flex-wrap:wrap; gap:5px; align-items:center; margin-bottom:4px;">
                  ${n.rating ? `<span class="stars-inline">${"★".repeat(n.rating)}${"☆".repeat(5 - n.rating)}</span>` : ""}
                  ${n.tags.map((t) => `<span class="badge badge-note">${escapeHtml(t)}</span>`).join("")}
                  ${n.logs.length ? `<span class="meta-pill">打卡 ${n.logs.length} 次</span>` : ""}
                </div>
                <p class="note-summary-text">${escapeHtml(previewText)}</p>
              </div>
            `;
          })
          .join("");
      }
    }

    if (combosList) {
      const activeCombos = getActiveSavedCombos();
      if (!activeCombos.length) {
        combosList.innerHTML = `
          <div class="empty-state" style="padding: 32px 16px;">
            <p style="margin: 0 0 6px; font-weight: 700;">还没有收藏过备餐搭配</p>
            <p style="margin: 0; font-size: 13px;">在「随机搭配」里摇到喜欢的一周组合，点「⭐ 收藏这套搭配」即可保存在这里。</p>
          </div>
        `;
      } else {
        combosList.innerHTML = activeCombos
          .map((c) => {
            const dishNames = c.batches
              .flatMap((b) => SLOT_ORDER.map((s) => RECIPE_MAP[b.slots[s]]?.name).filter(Boolean));
            return `
              <div class="saved-combo-card">
                <div class="note-summary-top">
                  <strong>${escapeHtml(c.label)}</strong>
                  <span style="font-size: 12px; color: var(--text-soft);">${escapeHtml(c.createdAt)}</span>
                </div>
                <div class="saved-combo-dishes">
                  ${dishNames.map((n) => `<span class="mini-ing">${escapeHtml(n)}</span>`).join("")}
                </div>
                <div class="saved-combo-actions">
                  <button class="btn btn-primary btn-sm" data-load-combo="${c.id}">载入搭配与清单</button>
                  <button class="btn btn-ghost btn-sm" data-delete-combo="${c.id}">删除</button>
                </div>
              </div>
            `;
          })
          .join("");
      }
    }
  }

  // =========================================================================
  // Recipe Detail Modal & Personal Notes System
  // =========================================================================
  function openRecipeModal(recipeId) {
    const r = RECIPE_MAP[recipeId];
    if (!r) return;
    state.modalRecipeId = recipeId;

    const appInfo = DATA.appliances[r.appliance];
    const slotInfo = DATA.slots[r.slot];
    const note = getRecipeNote(recipeId);

    document.getElementById("modal-recipe-title").textContent = r.name;
    document.getElementById("modal-recipe-subtitle").textContent = r.subtitle;
    document.getElementById("modal-badges").innerHTML = `
      <span class="badge ${appInfo.colorClass}">${appInfo.icon} ${appInfo.label}</span>
      <span class="badge" style="background: var(--surface-soft); color: var(--text-muted); border-color: var(--border);">${escapeHtml(slotInfo.label)}</span>
      ${r.eatPriority === "early" ? `<span class="badge badge-early">前 2 天优先吃完</span>` : `<span class="badge badge-late">冷藏耐放 ${r.shelfLifeDays} 天</span>`}
      ${(r.tags || []).map((t) => `<span class="badge" style="background: var(--surface); border-color: var(--border); color: var(--text-muted);">#${escapeHtml(t)}</span>`).join("")}
    `;

    const ingRows = r.ingredients
      .map(
        (ing) => `
        <tr>
          <td>
            <span class="ing-cn">${escapeHtml(ing.name)}</span>
            <span class="ing-en-tag">${escapeHtml(ing.en)}</span>
            ${ing.usTip ? `<span class="ing-tip">💡 美超贴士：${escapeHtml(ing.usTip)}</span>` : ""}
          </td>
          <td class="ing-amt">${escapeHtml(ing.amount)}</td>
        </tr>
      `
      )
      .join("");

    const seaHtml = r.seasonings.length
      ? `
        <div>
          <h3 class="detail-section-title">🧂 所需调料</h3>
          <div class="seasoning-grid">
            ${r.seasonings
              .map(
                (s) => `
              <div class="seasoning-item">
                <span class="seasoning-name">${escapeHtml(s.name)}</span>
                <span class="seasoning-amt">${escapeHtml(s.amount)}</span>
              </div>
            `
              )
              .join("")}
          </div>
        </div>
      `
      : "";

    const stepsHtml = r.steps
      .map(
        (st, idx) => `
        <li>
          <span class="step-num">${idx + 1}</span>
          <span>${escapeHtml(st)}</span>
        </li>
      `
      )
      .join("");

    const modalBody = document.getElementById("modal-body");
    modalBody.innerHTML = `
      <div class="meta-strip">
        <div class="meta-box">
          <span class="meta-box-label">备菜时间</span>
          <span class="meta-box-val">约 ${r.prepTimeMin} 分钟</span>
        </div>
        <div class="meta-box">
          <span class="meta-box-label">烹饪时间</span>
          <span class="meta-box-val">${r.cookTimeMin === 0 ? "免开火" : `约 ${r.cookTimeMin} 分钟`}</span>
        </div>
        <div class="meta-box">
          <span class="meta-box-label">参考份量</span>
          <span class="meta-box-val">${escapeHtml(r.servings)}</span>
        </div>
        <div class="meta-box">
          <span class="meta-box-label">微波耐复热度</span>
          <span class="meta-box-val"><span class="stars-inline">${"★".repeat(r.reheatScore)}</span></span>
        </div>
      </div>

      <div>
        <h3 class="detail-section-title">🛒 食材清单（附美超英文名）</h3>
        <table class="ing-table"><tbody>${ingRows}</tbody></table>
      </div>

      ${seaHtml}

      <div>
        <h3 class="detail-section-title">👩‍🍳 新手零翻车步骤</h3>
        <ol class="steps-list">${stepsHtml}</ol>
      </div>

      <div class="callout-pair">
        <div class="callout callout-warn">
          <strong>⚠️ 新手避坑要点</strong>
          ${escapeHtml(r.tips)}
        </div>
        <div class="callout callout-reheat">
          <strong>🔥 冷藏与微波复热技巧</strong>
          ${escapeHtml(r.reheatTip)}
        </div>
      </div>

      <!-- Personal Cooking Notes Section -->
      <div class="notes-panel" id="modal-notes-panel">
        <div class="notes-panel-head">
          <h3 class="detail-section-title" style="margin:0;">📝 我的实操笔记与注意事项</h3>
          <span class="save-status" id="note-save-status">本地自动保存</span>
        </div>

        <div class="rating-row">
          <span>我的评分：</span>
          <div class="star-picker" id="note-star-picker">
            ${[1, 2, 3, 4, 5]
              .map(
                (v) => `
              <button type="button" class="star-btn ${note.rating >= v ? "active" : ""}" data-star="${v}" aria-label="${v}星">★</button>
            `
              )
              .join("")}
          </div>
          <span id="note-rating-text" style="font-size:12px;">${note.rating ? `${note.rating} / 5 星` : "还没打分"}</span>
        </div>

        <div class="quick-note-tags" id="note-quick-tags">
          ${QUICK_NOTE_TAGS.map(
            (tag) => `
            <button type="button" class="qtag-btn ${note.tags.includes(tag) ? "active" : ""}" data-qtag="${escapeHtml(tag)}">
              ${note.tags.includes(tag) ? "✓ " : "+ "}${escapeHtml(tag)}
            </button>
          `
          ).join("")}
        </div>

        <textarea
          id="note-textarea"
          class="note-textarea"
          placeholder="记录你实操中的调整：比如某家超市买的肉要不要减时间、生抽多放还是少放、下次想加什么配菜..."
        >${escapeHtml(note.text)}</textarea>

        <div class="cook-log-box">
          <div style="font-size: 13px; font-weight: 700; margin-bottom: 8px; color: var(--text);">📅 实操打卡记录</div>
          <form class="cook-log-form" id="cook-log-form">
            <input
              type="text"
              id="cook-log-input"
              class="cook-log-input"
              placeholder="例如：用Costco牛腩高压25分钟刚好软烂，土豆切大块没化"
            />
            <button type="submit" class="btn btn-secondary btn-sm">➕ 添加一条</button>
          </form>
          <ul class="cook-log-list" id="cook-log-list"></ul>
        </div>
      </div>
    `;

    renderModalCookLogs(recipeId);
    bindModalNoteEvents(recipeId);
    renderModalActions(recipeId);

    openLayer("recipe-modal", {
      onClose: () => {
        noteDraft.flush();
        noteDraft = IDLE_DRAFT;
        state.modalRecipeId = null;
      }
    });
    modalBody.scrollTop = 0;
  }

  function renderModalActions(recipeId) {
    const el = document.getElementById("modal-actions");
    if (!el) return;
    const slotId = RECIPE_MAP[recipeId].slot;
    const addButtons = state.batches
      .map((batch, b) => {
        const label = batchName(b);
        return batch.slots[slotId] === recipeId
          ? `<button type="button" class="btn btn-secondary" disabled>✓ 已在${label}</button>`
          : `<button type="button" class="btn btn-secondary" data-pick="${recipeId}" data-batch="${b}">➕ 放进${label}</button>`;
      })
      .join("");
    el.innerHTML = `${addButtons}<button type="button" class="btn btn-primary" data-cook="${recipeId}">👩‍🍳 开始做</button>`;
  }

  function renderModalCookLogs(recipeId) {
    const listEl = document.getElementById("cook-log-list");
    if (!listEl) return;
    const note = getRecipeNote(recipeId);
    if (!note.logs.length) {
      listEl.innerHTML = `<li style="font-size:12.5px; color: var(--text-soft); padding: 4px 2px;">暂无实操记录，做完这顿来记一笔吧！</li>`;
      return;
    }
    listEl.innerHTML = note.logs
      .map(
        (log) => `
        <li class="cook-log-item">
          <span class="log-date">${escapeHtml(log.date)}</span>
          <span class="log-text">${escapeHtml(log.text)}</span>
          <button type="button" class="log-del" data-del-log="${escapeHtml(log.id)}" title="删除这条记录">✕</button>
        </li>
      `
      )
      .join("");
  }

  const IDLE_DRAFT = { isBusy: () => false, flush() {}, accept() {} };
  let noteDraft = IDLE_DRAFT;

  function refreshModalNoteUI(recipeId) {
    const note = getRecipeNote(recipeId);
    noteDraft.accept(note.text);
    document.querySelectorAll("#note-star-picker .star-btn").forEach((b) => {
      b.classList.toggle("active", Number(b.dataset.star) <= note.rating);
    });
    const txt = document.getElementById("note-rating-text");
    if (txt) txt.textContent = note.rating ? `${note.rating} / 5 星` : "还没打分";
    document.querySelectorAll("#note-quick-tags [data-qtag]").forEach((b) => {
      const on = note.tags.includes(b.dataset.qtag);
      b.classList.toggle("active", on);
      b.textContent = `${on ? "✓ " : "+ "}${b.dataset.qtag}`;
    });
    renderModalCookLogs(recipeId);
  }

  function bindModalNoteEvents(recipeId) {
    const statusEl = document.getElementById("note-save-status");
    const markSaved = () => {
      if (statusEl) {
        statusEl.textContent = "✓ 已自动保存";
      }
      refreshViewsAfterNoteChange();
    };

    // Stars
    const starPicker = document.getElementById("note-star-picker");
    starPicker?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-star]");
      if (!btn) return;
      const val = Number(btn.dataset.star);
      const curr = getRecipeNote(recipeId).rating;
      const nextRating = curr === val ? 0 : val;
      updateRecipeNote(recipeId, { rating: nextRating });
      starPicker.querySelectorAll(".star-btn").forEach((b) => {
        b.classList.toggle("active", Number(b.dataset.star) <= nextRating);
      });
      const txt = document.getElementById("note-rating-text");
      if (txt) txt.textContent = nextRating ? `${nextRating} / 5 星` : "还没打分";
      markSaved();
    });

    // Quick tags
    const quickTagsEl = document.getElementById("note-quick-tags");
    quickTagsEl?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-qtag]");
      if (!btn) return;
      const tag = btn.dataset.qtag;
      const curr = getRecipeNote(recipeId).tags;
      const exists = curr.includes(tag);
      const nextTags = exists ? curr.filter((t) => t !== tag) : [...curr, tag];
      updateRecipeNote(recipeId, { tags: nextTags });
      btn.classList.toggle("active", !exists);
      btn.textContent = `${!exists ? "✓ " : "+ "}${tag}`;
      markSaved();
    });

    // Textarea auto-save
    const textarea = document.getElementById("note-textarea");
    let debounceTimer = null;
    let savedText = textarea ? textarea.value : "";
    let lastInputAt = 0;
    let composing = false;
    const saveText = () => {
      clearTimeout(debounceTimer);
      if (!textarea || textarea.value === savedText) return;
      savedText = textarea.value;
      updateRecipeNote(recipeId, { text: savedText });
      markSaved();
    };
    noteDraft = {
      isBusy: () => composing || Date.now() - lastInputAt < 1200,
      flush: saveText,
      accept: (text) => {
        if (!textarea || textarea.value === text) return;
        const caret = textarea.selectionStart;
        textarea.value = text;
        savedText = text;
        if (document.activeElement === textarea) textarea.setSelectionRange(caret, caret);
      }
    };
    textarea?.addEventListener("compositionstart", () => { composing = true; });
    textarea?.addEventListener("compositionend", () => { composing = false; lastInputAt = Date.now(); });
    textarea?.addEventListener("input", () => {
      lastInputAt = Date.now();
      if (statusEl) statusEl.textContent = "正在保存...";
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(saveText, 220);
    });
    textarea?.addEventListener("blur", saveText);

    // Cook log form
    const logForm = document.getElementById("cook-log-form");
    const logInput = document.getElementById("cook-log-input");
    logForm?.addEventListener("submit", (e) => {
      e.preventDefault();
      const text = (logInput?.value || "").trim();
      if (!text) return;
      const curr = getRecipeNote(recipeId).logs;
      const newLog = {
        id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        date: getTodayDateStr(),
        text
      };
      updateRecipeNote(recipeId, { logs: [newLog, ...curr] });
      logInput.value = "";
      renderModalCookLogs(recipeId);
      markSaved();
    });

    // Delete cook log
    const logList = document.getElementById("cook-log-list");
    logList?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-del-log]");
      if (!btn) return;
      const delId = btn.dataset.delLog;
      const curr = getRecipeNote(recipeId).logs;
      updateRecipeNote(recipeId, { logs: curr.filter((l) => l.id !== delId) });
      renderModalCookLogs(recipeId);
      markSaved();
    });
  }

  function refreshViewsAfterNoteChange() {
    renderComboBatchesOnly();
    renderRecipeLibrary();
    renderNotesHub();
  }

  // =========================================================================
  // Picker: choose a dish for one slot from the full list
  // =========================================================================
  function batchName(batchIdx) {
    return state.batches.length > 1 ? `${WEEK_DAYS[batchIdx]}那批` : "本次搭配";
  }

  function openPicker(batchIdx, slotId) {
    const batch = state.batches[batchIdx];
    if (!batch) return;
    const currentId = batch.slots[slotId];
    const elsewhere = otherDishIds(batchIdx, slotId);
    const rows = RECIPES.filter((r) => r.slot === slotId)
      .map((r) => ({ r, clash: findClashes(r, batch.slots), used: elsewhere.has(r.id) }))
      .sort((a, b) => {
        const cost = (x) => (x.r.id === currentId ? -10 : 0) + (x.used ? 4 : 0) + (x.clash.protein ? 2 : 0) + (x.clash.veggie ? 1 : 0);
        return cost(a) - cost(b) || recipeWeight(b.r) - recipeWeight(a.r);
      });

    document.getElementById("picker-title").textContent = `挑一道：${DATA.slots[slotId].label}`;
    document.getElementById("picker-sub").textContent = `放进${batchName(batchIdx)}，选中后会自动锁定`;
    document.getElementById("picker-list").innerHTML = rows
      .map(({ r, clash, used }) => {
        const isCurrent = r.id === currentId;
        const hits = onHandHits(r).map((id) => INGREDIENT_MAP[id].name);
        const app = DATA.appliances[r.appliance];
        const flags = [
          isCurrent && `<span class="badge badge-late">当前</span>`,
          `<span class="badge ${app.colorClass}">${app.icon} ${app.short}</span>`,
          hasAnyNote(r.id) && `<span class="badge badge-note">${noteBadgeText(r.id)}</span>`,
          hits.length && `<span class="badge badge-late">🧊 用上${escapeHtml(hits.join("、"))}</span>`,
          used && `<span class="badge badge-early">这周已有</span>`,
          clash.protein && `<span class="badge badge-early">和另一道主菜同种肉</span>`,
          clash.veggie && `<span class="badge badge-early">蔬菜有重复</span>`,
          state.prefs.noSeafood && r.hasSeafood && `<span class="badge badge-early">海鲜</span>`,
          state.prefs.noSpicy && r.spicy && `<span class="badge badge-early">辣</span>`
        ].filter(Boolean);
        return `
          <li class="picker-row">
            <button type="button" class="picker-main" data-pick="${r.id}" data-batch="${batchIdx}" ${isCurrent ? "disabled" : ""}>
              <span class="picker-name">${escapeHtml(r.name)}</span>
              <span class="slot-badges">${flags.join("")}</span>
              <span class="picker-time">⏱️ 备 ${r.prepTimeMin} 分 · 烹 ${r.cookTimeMin} 分</span>
            </button>
            <button type="button" class="shop-action" data-open-recipe="${r.id}">看做法</button>
          </li>
        `;
      })
      .join("");
    openLayer("picker-modal");
    document.getElementById("picker-list").scrollTop = 0;
  }

  // =========================================================================
  // 家里有什么: ingredients to use up first
  // =========================================================================
  function renderOnHandPicker() {
    const el = document.getElementById("onhand-groups");
    if (!el) return;
    el.innerHTML = DATA.ingredientGroups
      .map(
        (grp) => `
        <div class="facet-group">
          <div class="facet-group-title">${escapeHtml(grp.group)}</div>
          <div class="chip-cloud">
            ${grp.items
              .filter((item) => countRecipesWithIngredient(item.id) > 0)
              .map((item) => {
                const on = Boolean(state.onHand[item.id]?.on);
                return `
                  <button type="button" class="facet-chip ${on ? "selected" : ""}" data-toggle-on-hand="${item.id}" aria-pressed="${on}">
                    <span>${escapeHtml(item.name)}</span><span class="chip-en">${escapeHtml(item.en)}</span>
                  </button>`;
              })
              .join("")}
          </div>
        </div>`
      )
      .join("");
    const n = getOnHandIds().length;
    const go = document.getElementById("btn-onhand-generate");
    if (go) {
      go.disabled = n === 0;
      go.textContent = n ? `🎲 用这 ${n} 样生成搭配` : "先选几样食材";
    }
  }

  function refreshOnHand() {
    renderOnHandPicker();
    renderOnHandBar();
    renderShoppingList();
  }

  // =========================================================================
  // Kitchen timers: absolute end times, so a reload or a locked screen cannot lose them
  // =========================================================================
  let timers = loadJSON(STORAGE_KEYS.timers, []);
  let timerTick = null;
  let audioCtx = null;

  // Browsers only allow sound after a tap, so this must run inside one
  function unlockAudio() {
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state !== "running") audioCtx.resume();
    } catch {
      // No sound available; the timer still shows and vibrates
    }
  }

  function startTimer(minutes, label, note = "") {
    unlockAudio();
    timers.push({
      id: `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      label,
      note,
      endAt: Date.now() + minutes * 60000
    });
    saveTimers();
  }

  function removeTimer(id) {
    timers = timers.filter((t) => t.id !== id);
    saveTimers();
  }

  function saveTimers() {
    saveJSON(STORAGE_KEYS.timers, timers);
    renderTimers();
    updateWakeLock();
  }

  function beep() {
    if (navigator.vibrate) navigator.vibrate([300, 150, 300]);
    if (!audioCtx) return;
    [0, 0.25, 0.5].forEach((delay) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      const t = audioCtx.currentTime + delay;
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.4, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start(t);
      osc.stop(t + 0.22);
    });
  }

  function formatCountdown(ms) {
    const s = Math.max(0, Math.ceil(ms / 1000));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  }

  function renderTimers() {
    const dock = document.getElementById("timer-dock");
    if (!dock) return;
    clearTimeout(timerTick);
    document.body.classList.toggle("has-timers", timers.length > 0);
    dock.classList.toggle("hidden", !timers.length);
    if (!timers.length) {
      dock.innerHTML = "";
      return;
    }
    const now = Date.now();
    dock.innerHTML = timers
      .slice()
      .sort((a, b) => a.endAt - b.endAt)
      .map((t) => {
        const left = t.endAt - now;
        const over = left <= 0;
        return `
          <div class="timer-pill ${over ? "over" : ""}" ${over ? `role="alert"` : ""}>
            <span class="timer-time">${over ? "到点了" : formatCountdown(left)}</span>
            <span class="timer-label">${escapeHtml(t.label)}${over && t.note ? ` · ${escapeHtml(t.note)}` : ""}</span>
            <button type="button" class="timer-stop" data-stop-timer="${t.id}" aria-label="${over ? "知道了" : "取消计时"}：${escapeHtml(t.label)}">${over ? "知道了" : "✕"}</button>
          </div>`;
      })
      .join("");
    // Ring every 4 s for the first minute after a timer runs out
    const ringing = timers.some((t) => {
      const overSec = Math.floor((now - t.endAt) / 1000);
      return overSec >= 0 && overSec < 60 && overSec % 4 === 0;
    });
    if (ringing) beep();
    timerTick = setTimeout(renderTimers, 1000 - (now % 1000));
  }

  // ----- Keep the screen on while cooking or timing -----
  let wakeLock = null;
  let wakeLockPending = false;
  async function updateWakeLock() {
    const wanted = Boolean(state.cook) || timers.length > 0;
    if (!wanted) {
      wakeLock?.release().catch(() => {});
      wakeLock = null;
    } else if (!wakeLock && !wakeLockPending && navigator.wakeLock && document.visibilityState === "visible") {
      wakeLockPending = true;
      try {
        const lock = await navigator.wakeLock.request("screen");
        lock.addEventListener("release", () => {
          if (wakeLock === lock) wakeLock = null;
          renderWakeStatus();
        });
        wakeLock = lock;
      } catch {
        // Low battery or unsupported: the status line below says so
      }
      wakeLockPending = false;
      if (!state.cook && !timers.length) updateWakeLock(); // closed again while we waited
    }
    renderWakeStatus();
  }

  function renderWakeStatus() {
    const el = document.getElementById("cook-wake");
    if (el) el.textContent = wakeLock ? "☀️ 屏幕会一直亮着" : "屏幕常亮没开成，请把手机自动锁屏调长一点";
  }

  // =========================================================================
  // Cook mode: one step per screen, large type, timers taken from the step text
  // =========================================================================
  function findDurations(text) {
    const found = new Map();
    for (const m of text.matchAll(/(第\s*)?(\d+(?:\.\d+)?)(?:\s*[–-]\s*(\d+(?:\.\d+)?))?\s*分钟/g)) {
      const label = `${m[1] ? "第 " : ""}${m[2]}${m[3] ? `–${m[3]}` : ""} 分钟`;
      // For a range, ring at the low end so there is time to check
      if (!found.has(label)) found.set(label, { label, minutes: Number(m[2]), note: m[3] ? `看看好了没，最多 ${m[3]} 分钟` : "" });
    }
    return [...found.values()];
  }

  function openCookMode(recipeId) {
    if (!RECIPE_MAP[recipeId]) return;
    state.cook = { recipeId, page: 0 };
    renderCookPage();
    openLayer("cook-modal", {
      focus: document.getElementById("btn-cook-next"),
      onClose: () => {
        state.cook = null;
        updateWakeLock();
      }
    });
    updateWakeLock();
  }

  function setCookPage(page) {
    const lastPage = RECIPE_MAP[state.cook.recipeId].steps.length + 1;
    if (page > lastPage) {
      closeLayers();
      return;
    }
    state.cook.page = Math.max(0, page);
    renderCookPage();
    document.getElementById("cook-body").scrollTop = 0;
  }

  function amountRows(r) {
    const row = (name, amount) => `<li><span>${escapeHtml(name)}</span><strong>${escapeHtml(amount)}</strong></li>`;
    return [...r.ingredients, ...r.seasonings].map((x) => row(x.name, x.amount)).join("");
  }

  function renderCookPage() {
    const { recipeId, page } = state.cook;
    const r = RECIPE_MAP[recipeId];
    const n = r.steps.length;
    document.getElementById("cook-title").textContent = r.name;
    document.getElementById("cook-count").textContent = page === 0 ? "备料" : page > n ? "做完了" : `第 ${page} 步，共 ${n} 步`;
    document.getElementById("cook-progress").style.width = `${(page / (n + 1)) * 100}%`;
    document.getElementById("btn-cook-prev").disabled = page === 0;
    document.getElementById("btn-cook-next").textContent = page === 0 ? "开始第 1 步" : page < n ? "下一步" : page === n ? "做完了" : "关闭";

    const body = document.getElementById("cook-body");
    if (page === 0) {
      body.innerHTML = `
        <p class="cook-lead">先把这些拿出来</p>
        <ul class="cook-amounts">${amountRows(r)}</ul>
        <div class="callout callout-warn"><strong>⚠️ 新手避坑</strong>${escapeHtml(r.tips)}</div>`;
    } else if (page <= n) {
      const text = r.steps[page - 1];
      const chips = findDurations(text)
        .map(
          (d) =>
            `<button type="button" class="cook-timer" data-start-timer="${d.minutes}" data-timer-label="${escapeHtml(r.name)}" data-timer-note="${escapeHtml(d.note)}">⏱ ${d.label}</button>`
        )
        .join("");
      body.innerHTML = `
        <p class="cook-step">${escapeHtml(text)}</p>
        ${chips ? `<div class="cook-timers">${chips}</div>` : ""}
        <details class="cook-details"><summary>🧂 看用量</summary><ul class="cook-amounts">${amountRows(r)}</ul></details>`;
    } else {
      const rating = getRecipeNote(recipeId).rating;
      const cookedToday = daysSinceCooked(recipeId) === 0;
      body.innerHTML = `
        <p class="cook-lead">这道做得怎么样？</p>
        <div class="star-picker cook-stars" id="cook-stars">
          ${[1, 2, 3, 4, 5]
            .map((v) => `<button type="button" class="star-btn ${rating >= v ? "active" : ""}" data-cook-star="${v}" aria-label="${v} 星">★</button>`)
            .join("")}
        </div>
        <form id="cook-finish-form" class="cook-finish">
          <input type="text" id="cook-finish-input" class="cook-log-input" placeholder="下次要注意什么？可以不写" autocomplete="off" />
          <button type="submit" class="btn btn-primary">${cookedToday ? "再记一条" : "记一次打卡"}</button>
        </form>
        <p class="cook-hint">打过分和打过卡的菜会影响随机：高分的多出现，低分的和刚做过的少出现。</p>
        <div class="callout callout-reheat"><strong>🔥 冷藏与复热</strong>${escapeHtml(r.reheatTip)}</div>`;
    }
  }

  function addCookLog(recipeId, text) {
    updateRecipeNote(recipeId, {
      logs: [
        { id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, date: getTodayDateStr(), text },
        ...getRecipeNote(recipeId).logs
      ]
    });
    refreshViewsAfterNoteChange();
  }

  function handleCookClick(e) {
    const star = e.target.closest("[data-cook-star]");
    if (!star) return;
    const { recipeId } = state.cook;
    const val = Number(star.dataset.cookStar);
    updateRecipeNote(recipeId, { rating: getRecipeNote(recipeId).rating === val ? 0 : val });
    refreshViewsAfterNoteChange();
    if (state.modalRecipeId === recipeId) refreshModalNoteUI(recipeId);
    const rating = getRecipeNote(recipeId).rating;
    document.querySelectorAll("#cook-stars .star-btn").forEach((b) => b.classList.toggle("active", Number(b.dataset.cookStar) <= rating));
  }

  // =========================================================================
  // GitHub Private Gist Cloud Sync Engine (Zero-Backend Cross-Device Sync)
  // =========================================================================
  function isValidBatchList(batches) {
    return (
      Array.isArray(batches) &&
      batches.length > 0 &&
      batches.every((b) => b && b.slots && SLOT_ORDER.every((s) => RECIPE_MAP[b.slots[s]]))
    );
  }

  function buildLocalSyncPayload() {
    return {
      version: 1,
      app: "备餐小灶 US Meal Prep",
      updatedAt: new Date().toISOString(),
      notes: state.notes || {},
      savedCombos: state.savedCombos || [],
      lastCombo: isValidBatchList(state.batches) ? buildLastComboPayload() : null,
      checkedShop: {
        items: state.checkedShop || {},
        updatedAt: state.checkedShopUpdatedAt || ""
      },
      pantry: state.pantry,
      onHand: state.onHand
    };
  }

  // { [id]: { on, at } } maps: newest change per id wins
  function mergeFlags(l = {}, r = {}) {
    const out = { ...l };
    Object.entries(r).forEach(([id, flag]) => {
      if (!out[id] || toTs(flag.at) > toTs(out[id].at)) out[id] = flag;
    });
    return out;
  }

  function mergeSyncPayloads(local, remote, { lastSyncedAt = "" } = {}) {
    const safeLocal = local || {};
    const safeRemote = remote || {};

    // 1. Merge per-recipe notes by updatedAt (keeps tombstones so deletes propagate)
    const mergedNotes = {};
    const noteKeys = new Set([
      ...Object.keys(safeLocal.notes || {}),
      ...Object.keys(safeRemote.notes || {})
    ]);
    noteKeys.forEach((id) => {
      const l = safeLocal.notes?.[id];
      const r = safeRemote.notes?.[id];
      if (l && r) mergedNotes[id] = mergeNote(l, r, lastSyncedAt);
      else mergedNotes[id] = l || r;
    });

    // 2. Merge saved combos by combo.id + updatedAt
    const comboMap = new Map();
    const putCombo = (c) => {
      if (!c || !c.id) return;
      const existing = comboMap.get(c.id);
      if (!existing) {
        comboMap.set(c.id, c);
        return;
      }
      const cTs = toTs(c.updatedAt || c.createdAt);
      const eTs = toTs(existing.updatedAt || existing.createdAt);
      if (cTs > eTs) comboMap.set(c.id, c);
    };
    (safeLocal.savedCombos || []).forEach(putCombo);
    (safeRemote.savedCombos || []).forEach(putCombo);
    const mergedCombos = Array.from(comboMap.values()).sort(
      (a, b) => toTs(b.updatedAt || b.createdAt) - toTs(a.updatedAt || a.createdAt)
    );

    // 3. Merge lastCombo (newer updatedAt wins, validating recipe IDs)
    const lCombo = safeLocal.lastCombo && isValidBatchList(safeLocal.lastCombo.batches) ? safeLocal.lastCombo : null;
    const rCombo = safeRemote.lastCombo && isValidBatchList(safeRemote.lastCombo.batches) ? safeRemote.lastCombo : null;
    let mergedLastCombo = lCombo;
    if (rCombo && (!lCombo || toTs(rCombo.updatedAt) > toTs(lCombo.updatedAt))) {
      mergedLastCombo = rCombo;
    }

    // 4. Merge shopping checkmarks (newer updatedAt wins)
    const lShop = safeLocal.checkedShop || { items: {}, updatedAt: "" };
    const rShop = safeRemote.checkedShop || { items: {}, updatedAt: "" };
    const mergedCheckedShop = toTs(rShop.updatedAt) > toTs(lShop.updatedAt) ? rShop : lShop;

    const mergedCore = {
      notes: mergedNotes,
      savedCombos: mergedCombos,
      lastCombo: mergedLastCombo,
      checkedShop: mergedCheckedShop,
      pantry: mergeFlags(safeLocal.pantry, safeRemote.pantry),
      onHand: mergeFlags(safeLocal.onHand, safeRemote.onHand)
    };

    const stable = (v) =>
      JSON.stringify(v, (k, x) =>
        x && typeof x === "object" && !Array.isArray(x)
          ? Object.fromEntries(Object.keys(x).sort().map((key) => [key, x[key]]))
          : x
      );
    const localCoreStr = stable({
      notes: safeLocal.notes || {},
      savedCombos: safeLocal.savedCombos || [],
      lastCombo: lCombo,
      checkedShop: lShop,
      pantry: safeLocal.pantry || {},
      onHand: safeLocal.onHand || {}
    });
    const remoteCoreStr = stable({
      notes: safeRemote.notes || {},
      savedCombos: safeRemote.savedCombos || [],
      lastCombo: rCombo,
      checkedShop: rShop,
      pantry: safeRemote.pantry || {},
      onHand: safeRemote.onHand || {}
    });
    const mergedCoreStr = stable(mergedCore);

    return {
      merged: {
        version: 1,
        app: "备餐小灶 US Meal Prep",
        updatedAt: new Date().toISOString(),
        ...mergedCore
      },
      localChanged: mergedCoreStr !== localCoreStr,
      remoteNeedsPush: mergedCoreStr !== remoteCoreStr
    };
  }

  // Expose pure merge helper for automated verification
  window.__MEAL_PREP_SYNC_MERGE__ = mergeSyncPayloads;

  function applyMergedSyncPayload(merged) {
    state.notes = merged.notes || {};
    saveJSON(STORAGE_KEYS.notes, state.notes);

    state.savedCombos = merged.savedCombos || [];
    saveJSON(STORAGE_KEYS.savedCombos, state.savedCombos);

    if (merged.checkedShop) {
      state.checkedShop = merged.checkedShop.items || {};
      state.checkedShopUpdatedAt = merged.checkedShop.updatedAt || "";
      saveJSON(STORAGE_KEYS.checkedShop, {
        items: state.checkedShop,
        updatedAt: state.checkedShopUpdatedAt
      });
    }

    state.pantry = merged.pantry || {};
    saveJSON(STORAGE_KEYS.pantry, state.pantry);
    state.onHand = merged.onHand || {};
    saveJSON(STORAGE_KEYS.onHand, state.onHand);

    if (merged.lastCombo) restoreLastCombo(merged.lastCombo);
    upgradeOldChecks();

    updateNotesNavCount();
    renderComboView();
    renderRecipeLibrary();
    renderNotesHub();

    // Update only the note widgets & action buttons; never rebuild the modal (that would wipe half-typed input)
    if (state.modalRecipeId) {
      refreshModalNoteUI(state.modalRecipeId);
      renderModalActions(state.modalRecipeId);
    }
    if (layers.some((l) => l.id === "onhand-modal")) {
      renderOnHandPicker();
    }
  }

  function restoreLastCombo(combo) {
    if (!isValidBatchList(combo.batches)) return false;
    state.mode = combo.mode === "week" ? "week" : "single";
    state.prefs = { ...state.prefs, ...(combo.prefs || {}) };
    state.batches = combo.batches;
    state.locks = combo.locks || {};
    state.lastComboUpdatedAt = combo.updatedAt || "";
    saveJSON(STORAGE_KEYS.lastCombo, buildLastComboPayload());
    syncGeneratorControls();
    return true;
  }

  async function ghRequest(url, token, options = {}) {
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      const err = new Error("当前处于离线状态，笔记已保存在本机，连网后将自动同步。");
      err.isOffline = true;
      throw err;
    }

    let res;
    try {
      res = await fetch(url, {
        ...options,
        cache: "no-store",
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: `Bearer ${token}`,
          "X-GitHub-Api-Version": "2022-11-28",
          ...(options.body ? { "Content-Type": "application/json" } : {}),
          ...(options.headers || {})
        }
      });
    } catch {
      const err = new Error("无法连接 GitHub（请检查网络或代理状态），笔记已暂存本地。");
      err.isOffline = true;
      throw err;
    }

    if (!res.ok) {
      if (res.status === 401) {
        throw new Error("Token 无效或已过期，请检查是否完整复制了 ghp_ 开头的 Token。");
      }
      if (res.status === 403) {
        throw new Error("Token 权限不足或触发限流，请确认生成 Token 时勾选了 gist 权限。");
      }
      if (res.status === 404) {
        throw new Error("找不到该 Gist ID（可能已被删除），请清空 Gist ID 框后重新连接。");
      }
      throw new Error(`GitHub 接口返回错误 (${res.status})，请稍后重试。`);
    }

    return res.json();
  }

  async function readGistPayload(gistObj, token) {
    const file = gistObj?.files?.[GIST_FILENAME];
    if (!file) return null;
    let content = file.content;
    if (file.truncated && file.raw_url) {
      const rawRes = await fetch(file.raw_url, {
        cache: "no-store",
        headers: { Authorization: `Bearer ${token}` }
      });
      if (rawRes.ok) content = await rawRes.text();
    }
    if (!content) return null;
    try {
      return JSON.parse(content);
    } catch {
      return null;
    }
  }

  async function findOrCreateSyncGist(token, preferredGistId) {
    if (preferredGistId) {
      const fullGist = await ghRequest(`https://api.github.com/gists/${encodeURIComponent(preferredGistId)}`, token);
      return { gist: fullGist, created: false };
    }

    // Auto-discover existing sync Gist across up to 3 pages (300 gists)
    for (let page = 1; page <= 3; page++) {
      const list = await ghRequest(`https://api.github.com/gists?per_page=100&page=${page}`, token);
      if (!Array.isArray(list) || !list.length) break;
      const match = list.find((g) => g.files && Object.prototype.hasOwnProperty.call(g.files, GIST_FILENAME));
      if (match) {
        // List endpoint omits file contents; fetch full gist by ID
        const fullGist = await ghRequest(`https://api.github.com/gists/${encodeURIComponent(match.id)}`, token);
        return { gist: fullGist, created: false };
      }
      if (list.length < 100) break;
    }

    // Create a brand new SECRET (private) Gist
    const initialPayload = buildLocalSyncPayload();
    const createdGist = await ghRequest("https://api.github.com/gists", token, {
      method: "POST",
      body: JSON.stringify({
        description: GIST_DESCRIPTION,
        public: false,
        files: {
          [GIST_FILENAME]: {
            content: JSON.stringify(initialPayload, null, 2)
          }
        }
      })
    });
    return { gist: createdGist, created: true };
  }

  function renderSyncUI() {
    const connected = Boolean(state.syncCfg.token);
    const st = state.syncRuntime.status;

    const pill = document.getElementById("btn-open-sync");
    const pillText = document.getElementById("sync-pill-text");
    const quickBtn = document.getElementById("btn-quick-sync");

    if (pill && pillText) {
      pill.classList.remove("synced", "syncing", "error", "offline");
      if (!connected) {
        pillText.textContent = "☁️ 云同步";
      } else if (st === "syncing") {
        pill.classList.add("syncing");
        pillText.textContent = "同步中...";
      } else if (st === "offline") {
        pill.classList.add("offline");
        pillText.textContent = "离线待同步";
      } else if (st === "error") {
        pill.classList.add("error");
        pillText.textContent = "同步异常";
      } else {
        pill.classList.add("synced");
        const t = formatTimeShort(state.syncCfg.lastSyncedAt);
        pillText.textContent = t ? `已同步 ${t}` : "云同步已开";
      }
    }
    if (quickBtn) {
      quickBtn.classList.toggle("hidden", !connected);
      quickBtn.disabled = st === "syncing";
    }

    // Sync Modal elements
    const badge = document.getElementById("sync-modal-badge");
    const lastTimeEl = document.getElementById("sync-last-time");
    const metaLine = document.getElementById("sync-meta-line");
    const errBox = document.getElementById("sync-error-box");
    const nowBtn = document.getElementById("btn-sync-now-modal");
    const discBtn = document.getElementById("btn-sync-disconnect");
    const guideEl = document.getElementById("sync-guide");

    if (badge) {
      badge.classList.remove("synced", "syncing", "error");
      if (!connected) {
        badge.textContent = "未连接";
      } else if (st === "syncing") {
        badge.classList.add("syncing");
        badge.textContent = "🔄 正在同步...";
      } else if (st === "error" || st === "offline") {
        badge.classList.add("error");
        badge.textContent = st === "offline" ? "⚠️ 离线待同步" : "⚠️ 同步失败";
      } else {
        badge.classList.add("synced");
        badge.textContent = "✓ 已连接私密 Gist";
      }
    }

    if (lastTimeEl) {
      if (!connected) {
        lastTimeEl.textContent = "尚未开启跨设备同步";
      } else if (state.syncCfg.lastSyncedAt) {
        lastTimeEl.textContent = `上次同步：${new Date(state.syncCfg.lastSyncedAt).toLocaleString()}`;
      } else {
        lastTimeEl.textContent = "等待首次同步";
      }
    }

    if (metaLine) {
      if (connected && state.syncCfg.gistId) {
        const userPart = state.syncCfg.username ? `账号：<strong>@${escapeHtml(state.syncCfg.username)}</strong> · ` : "";
        const gistUrl = `https://gist.github.com/${encodeURIComponent(state.syncCfg.gistId)}`;
        metaLine.innerHTML = `${userPart}私密 Gist ID：<code>${escapeHtml(state.syncCfg.gistId)}</code> · <a href="${gistUrl}" target="_blank" rel="noopener noreferrer" class="inline-link">在 GitHub 查看 ↗</a>`;
        metaLine.classList.remove("hidden");
      } else {
        metaLine.classList.add("hidden");
      }
    }

    if (errBox) {
      if (state.syncRuntime.error) {
        errBox.textContent = state.syncRuntime.error;
        errBox.classList.remove("hidden");
      } else {
        errBox.classList.add("hidden");
      }
    }

    if (nowBtn) nowBtn.classList.toggle("hidden", !connected);
    if (discBtn) discBtn.classList.toggle("hidden", !connected);
    if (guideEl && connected && st === "synced") {
      guideEl.open = false;
    }
  }

  async function syncWithGitHub({ silent = true, forceDiscover = false } = {}) {
    const token = (state.syncCfg.token || "").trim();
    if (!token) {
      renderSyncUI();
      return false;
    }

    if (state.syncRuntime.inFlight) {
      state.syncRuntime.pendingAgain = true;
      return false;
    }

    state.syncRuntime.inFlight = true;
    state.syncRuntime.pendingAgain = false;
    state.syncRuntime.status = "syncing";
    state.syncRuntime.error = "";
    state.syncRuntime.lastAttemptAt = Date.now();
    renderSyncUI();
    let mergedAt = new Date().toISOString();

    try {
      const preferredId = forceDiscover ? (state.syncCfg.gistId || "").trim() : (state.syncCfg.gistId || "").trim();
      const { gist, created } = await findOrCreateSyncGist(token, preferredId);

      // Save discovered gistId & owner username
      state.syncCfg.gistId = gist.id;
      if (gist.owner?.login) {
        state.syncCfg.username = gist.owner.login;
      }

      if (!created) {
        const remotePayload = await readGistPayload(gist, token);
        if (noteDraft.isBusy()) {
          // User is mid-sentence: leave both sides alone and retry shortly
          state.syncRuntime.status = "synced";
          renderSyncUI();
          scheduleAutoSync();
          return false;
        }
        noteDraft.flush();
        const localPayload = buildLocalSyncPayload();
        mergedAt = new Date().toISOString();
        const { merged, localChanged, remoteNeedsPush } = mergeSyncPayloads(localPayload, remotePayload, {
          lastSyncedAt: state.syncCfg.lastSyncedAt
        });

        if (localChanged) {
          applyMergedSyncPayload(merged);
        }

        if (remoteNeedsPush || !remotePayload) {
          await ghRequest(`https://api.github.com/gists/${encodeURIComponent(gist.id)}`, token, {
            method: "PATCH",
            body: JSON.stringify({
              description: GIST_DESCRIPTION,
              files: {
                [GIST_FILENAME]: {
                  content: JSON.stringify(merged, null, 2)
                }
              }
            })
          });
        }
      }

      state.syncCfg.lastSyncedAt = mergedAt;
      saveJSON(STORAGE_KEYS.syncCfg, state.syncCfg);
      state.syncRuntime.status = "synced";
      state.syncRuntime.error = "";

      // Keep modal Gist ID field in sync if open
      const gistInput = document.getElementById("sync-gist-input");
      if (gistInput && !gistInput.value.trim()) {
        gistInput.value = state.syncCfg.gistId;
      }

      renderSyncUI();
      if (!silent) {
        showToast(created ? "☁️ 已创建私密 Gist 并完成首次云同步！" : "☁️ 已与 GitHub 完成双向同步！");
      }
      return true;
    } catch (err) {
      state.syncRuntime.status = err?.isOffline ? "offline" : "error";
      state.syncRuntime.error = err?.message || "云同步失败，请稍后重试。";
      renderSyncUI();
      if (!silent) {
        showToast(state.syncRuntime.error);
      }
      return false;
    } finally {
      state.syncRuntime.inFlight = false;
      if (state.syncRuntime.pendingAgain) {
        state.syncRuntime.pendingAgain = false;
        setTimeout(() => syncWithGitHub({ silent: true }), 400);
      }
    }
  }

  let autoSyncTimer = null;
  function scheduleAutoSync() {
    if (!state.syncCfg.token) return;
    clearTimeout(autoSyncTimer);
    autoSyncTimer = setTimeout(() => {
      syncWithGitHub({ silent: true });
    }, 1800);
  }

  function openSyncModal() {
    const tokenInput = document.getElementById("sync-token-input");
    const gistInput = document.getElementById("sync-gist-input");
    if (tokenInput) {
      tokenInput.value = state.syncCfg.token || "";
      tokenInput.type = "password";
    }
    const visBtn = document.getElementById("btn-toggle-token-vis");
    if (visBtn) visBtn.textContent = "显示";
    if (gistInput) gistInput.value = state.syncCfg.gistId || "";
    renderSyncUI();
    openLayer("sync-modal");
  }

  function registerServiceWorker() {
    if (!("serviceWorker" in navigator)) return;
    const isSecure =
      window.location.protocol === "https:" ||
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1";
    if (!isSecure) return;
    navigator.serviceWorker.register("./sw.js").catch(() => {
      // Ignore SW registration errors silently
    });
  }

  // =========================================================================
  // Backup / Restore Modal
  // =========================================================================
  function renderBackupStats() {
    const statsEl = document.getElementById("backup-stats");
    if (statsEl) {
      const noteCount = countNotedRecipes();
      const logCount = Object.values(state.notes).reduce(
        (acc, n) => acc + (!n?.deleted && Array.isArray(n?.logs) ? n.logs.length : 0),
        0
      );
      const comboCount = getActiveSavedCombos().length;
      statsEl.innerHTML = `当前本地已保存：<strong>${noteCount}</strong> 道菜谱笔记（含 <strong>${logCount}</strong> 条打卡记录）· <strong>${comboCount}</strong> 套收藏搭配`;
    }
  }

  function openBackupModal() {
    renderBackupStats();
    openLayer("backup-modal");
  }

  function exportNotesBackup() {
    const payload = {
      app: "备餐小灶 US Meal Prep",
      exportedAt: new Date().toISOString(),
      notes: state.notes,
      savedCombos: state.savedCombos
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `meal-prep-notes-${getTodayDateStr()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast("已导出笔记与收藏备份文件！");
  }

  function importNotesBackup(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || "{}"));
        if (!parsed || (typeof parsed.notes !== "object" && !Array.isArray(parsed.savedCombos))) {
          showToast("备份文件格式不正确");
          return;
        }
        if (parsed.notes && typeof parsed.notes === "object") {
          const now = new Date().toISOString();
          Object.entries(parsed.notes).forEach(([id, raw]) => {
            if (!raw || typeof raw !== "object" || raw.deleted) return;
            const mine = normalizeNote(state.notes[id]);
            const backup = normalizeNote(raw);
            let changed = false;
            NOTE_FIELDS.forEach((f) => {
              const empty = f === "tags" ? !mine.tags.length : f === "text" ? !(mine.text || "").trim() : !mine[f];
              const has = f === "tags" ? backup.tags.length : f === "text" ? Boolean((backup.text || "").trim()) : Boolean(backup[f]);
              if (empty && has) {
                mine[f] = backup[f];
                mine[`${f}At`] = now;
                changed = true;
              }
            });
            const have = new Set(mine.logs.map((l) => l.id));
            const restored = [];
            backup.logs.forEach((l) => {
              if (!l || !l.id) return;
              let logId = l.id;
              while (mine.deletedLogs[logId]) logId += "r"; // new id, so old delete records don't remove it again
              if (!have.has(logId)) restored.push({ ...l, id: logId });
            });
            if (!changed && !restored.length) return;
            mine.logs = [...mine.logs, ...restored].sort((x, y) => `${y.date}|${y.id}`.localeCompare(`${x.date}|${x.id}`));
            mine.deleted = false;
            mine.updatedAt = now;
            state.notes[id] = mine;
          });
          saveJSON(STORAGE_KEYS.notes, state.notes);
        }
        if (Array.isArray(parsed.savedCombos)) {
          const existingIds = new Set(getActiveSavedCombos().map((c) => c.id));
          const now = new Date().toISOString();
          parsed.savedCombos.forEach((c) => {
            if (c && c.id && !c.deleted && !existingIds.has(c.id)) {
              state.savedCombos = state.savedCombos.filter((x) => x.id !== c.id);
              state.savedCombos.unshift({ ...c, deleted: false, updatedAt: now });
            }
          });
          saveJSON(STORAGE_KEYS.savedCombos, state.savedCombos);
        }
        updateNotesNavCount();
        refreshViewsAfterNoteChange();
        renderBackupStats();
        scheduleAutoSync();
        showToast("已成功导入笔记与收藏！");
      } catch {
        showToast("解析 JSON 文件失败，请检查文件");
      }
    };
    reader.readAsText(file);
  }

  // =========================================================================
  // Navigation & Event Wiring
  // =========================================================================
  function switchView(viewName) {
    state.view = viewName;
    document.querySelectorAll(".nav-tab").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.view === viewName);
      if (btn.dataset.view === viewName) btn.setAttribute("aria-current", "page");
      else btn.removeAttribute("aria-current");
    });
    window.scrollTo(0, 0);
    document.querySelectorAll(".view-section").forEach((sec) => {
      sec.classList.toggle("active", sec.id === `view-${viewName}`);
    });
    if (viewName === "recipes") {
      renderFacetPanels();
      renderRecipeLibrary();
    } else if (viewName === "notes") {
      renderNotesHub();
    }
  }

  function resetAllFilters() {
    state.filters.search = "";
    state.filters.category = "all";
    state.filters.appliance = "all";
    state.filters.onlyNotes = false;
    state.filters.ingredients.clear();
    state.filters.seasonings.clear();

    const searchInput = document.getElementById("recipe-search");
    if (searchInput) searchInput.value = "";
    document.getElementById("btn-clear-search")?.classList.add("hidden");

    const onlyNotesEl = document.getElementById("filter-only-notes");
    if (onlyNotesEl) onlyNotesEl.checked = false;

    document.querySelectorAll("#category-pills .filter-pill").forEach((b) => {
      b.classList.toggle("active", b.dataset.category === "all");
    });
    document.querySelectorAll("#appliance-pills .filter-pill").forEach((b) => {
      b.classList.toggle("active", b.dataset.appliance === "all");
    });

    renderFacetPanels();
    renderRecipeLibrary();
  }

  function initEvents() {
    // Top nav
    document.querySelectorAll(".nav-tab").forEach((btn) => {
      btn.addEventListener("click", () => switchView(btn.dataset.view));
    });
    document.getElementById("brand-home")?.addEventListener("click", () => switchView("generator"));

    // Generator mode toggle
    document.querySelectorAll(".seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => setMode(btn.dataset.mode));
    });

    // Generator preference checkboxes
    document.getElementById("pref-no-seafood")?.addEventListener("change", (e) => setPreference("noSeafood", e.target.checked));
    document.getElementById("pref-no-spicy")?.addEventListener("change", (e) => setPreference("noSpicy", e.target.checked));
    document.getElementById("pref-lazy")?.addEventListener("change", (e) => setPreference("lazy", e.target.checked));

    // Generate, undo & save combo buttons
    const generateFresh = () => {
      generateBatches();
      toastWithUndo("已重新生成搭配");
    };
    document.getElementById("btn-generate")?.addEventListener("click", generateFresh);
    document.getElementById("btn-undo-combo")?.addEventListener("click", undoCombo);

    // Ingredients at home
    document.getElementById("btn-open-onhand")?.addEventListener("click", () => {
      renderOnHandPicker();
      openLayer("onhand-modal");
    });
    document.getElementById("onhand-groups")?.addEventListener("click", (e) => {
      const chip = e.target.closest("[data-toggle-on-hand]");
      if (!chip) return;
      const id = chip.dataset.toggleOnHand;
      setFlags("onHand", [id], !state.onHand[id]?.on);
      refreshOnHand();
      document.querySelector(`[data-toggle-on-hand="${id}"]`)?.focus({ preventScroll: true });
    });
    document.getElementById("btn-onhand-clear")?.addEventListener("click", () => {
      setFlags("onHand", getOnHandIds(), false);
      refreshOnHand();
    });
    document.getElementById("btn-onhand-generate")?.addEventListener("click", () => {
      closeLayers(1, () => {
        generateBatches();
        const { used, unused } = splitOnHandByUse(state.batches);
        toastWithUndo(`用上了 ${used.length} 样${unused.length ? `，没用上：${unused.map((id) => INGREDIENT_MAP[id].name).join("、")}` : ""}`);
      });
    });

    // Phone tabs on the home view
    document.querySelectorAll(".home-tab").forEach((btn) => {
      btn.addEventListener("click", () => setHomePane(btn.dataset.pane));
    });

    document.getElementById("btn-save-combo")?.addEventListener("click", () => {
      if (!state.batches.length) return;
      const firstMain = RECIPE_MAP[state.batches[0].slots.ip_main]?.name || "备餐搭配";
      const label =
        state.mode === "week"
          ? `整周搭配 · ${firstMain} 等 (${getTodayDateStr()})`
          : `单次搭配 · ${firstMain} 等 (${getTodayDateStr()})`;
      const now = new Date().toISOString();
      const saved = {
        id: `combo_${Date.now()}`,
        createdAt: getTodayDateStr(),
        updatedAt: now,
        deleted: false,
        mode: state.mode,
        label,
        batches: JSON.parse(JSON.stringify(state.batches))
      };
      state.savedCombos.unshift(saved);
      saveJSON(STORAGE_KEYS.savedCombos, state.savedCombos);
      scheduleAutoSync();
      showToast("已收藏到「我的笔记 → 收藏的搭配」！");
    });

    // Combo slot card actions (lock, swap, open recipe)
    document.getElementById("combo-results")?.addEventListener("click", (e) => {
      const actionBtn = e.target.closest("[data-action]");
      if (actionBtn) {
        const bIdx = Number(actionBtn.dataset.batch);
        const slotId = actionBtn.dataset.slot;
        if (actionBtn.dataset.action === "lock") {
          toggleSlotLock(bIdx, slotId);
        } else if (actionBtn.dataset.action === "pick") {
          openPicker(bIdx, slotId);
        } else if (actionBtn.dataset.action === "swap") {
          swapSingleSlot(bIdx, slotId);
        }
        return;
      }
      const opener = e.target.closest("[data-open-recipe]");
      if (opener) {
        openRecipeModal(opener.dataset.openRecipe);
      }
    });

    // Shopping list checkboxes & buttons
    const shopBody = document.getElementById("shopping-list-body");
    shopBody?.addEventListener("change", (e) => {
      const key = e.target.closest(".shop-item")?.dataset.shopKey;
      const item = buildShoppingItems().find((i) => i.key === key);
      if (!item) return;
      if (e.target.checked) state.checkedShop[key] = item.uses.map((u) => u.recipeId);
      else delete state.checkedShop[key];
      persistCheckedShop();
      renderShoppingList();
      shopBody.querySelector(`[data-shop-key="${key}"] input`)?.focus({ preventScroll: true });
    });
    shopBody?.addEventListener("click", (e) => {
      const btn = e.target.closest(".shop-action");
      if (!btn) return;
      if (btn.dataset.stockOn) {
        setFlags("pantry", [btn.dataset.stockOn], true);
      } else if (btn.dataset.stockOff) {
        setFlags("pantry", [btn.dataset.stockOff], false);
      } else if ("stockAll" in btn.dataset) {
        setFlags("pantry", buildShoppingItems().filter((i) => i.aisle === "pantry" && i.status === "buy").map((i) => i.id), true);
      } else if (btn.dataset.removeOnHand) {
        setFlags("onHand", [btn.dataset.removeOnHand], false);
        renderOnHandBar();
      }
      renderShoppingList();
    });
    document.getElementById("on-hand-bar")?.addEventListener("click", (e) => {
      const chip = e.target.closest("[data-remove-on-hand]");
      if (!chip) return;
      setFlags("onHand", [chip.dataset.removeOnHand], false);
      refreshOnHand();
    });

    // Timeline ticks
    document.getElementById("timeline-body")?.addEventListener("change", (e) => {
      const stepKey = e.target.dataset.timelineStep;
      if (!stepKey) return;
      toggleTimelineStep(stepKey);
      document.querySelector(`[data-timeline-step="${stepKey}"]`)?.focus({ preventScroll: true });
    });

    document.getElementById("btn-copy-shopping")?.addEventListener("click", copyShoppingListToClipboard);
    document.getElementById("btn-reset-checks")?.addEventListener("click", () => {
      state.checkedShop = {};
      persistCheckedShop();
      renderShoppingList();
      showToast("已清空「已买」，家里常备的没动");
    });

    // View 2: Search & Filters
    const searchInput = document.getElementById("recipe-search");
    const clearSearchBtn = document.getElementById("btn-clear-search");
    searchInput?.addEventListener("input", () => {
      state.filters.search = searchInput.value;
      clearSearchBtn?.classList.toggle("hidden", !searchInput.value);
      renderRecipeLibrary();
    });
    clearSearchBtn?.addEventListener("click", () => {
      searchInput.value = "";
      state.filters.search = "";
      clearSearchBtn.classList.add("hidden");
      renderRecipeLibrary();
      searchInput.focus();
    });

    document.getElementById("filter-only-notes")?.addEventListener("change", (e) => {
      state.filters.onlyNotes = e.target.checked;
      renderRecipeLibrary();
    });

    document.getElementById("category-pills")?.addEventListener("click", (e) => {
      const btn = e.target.closest(".filter-pill");
      if (!btn) return;
      state.filters.category = btn.dataset.category;
      document.querySelectorAll("#category-pills .filter-pill").forEach((b) => b.classList.toggle("active", b === btn));
      renderRecipeLibrary();
    });

    document.getElementById("appliance-pills")?.addEventListener("click", (e) => {
      const btn = e.target.closest(".filter-pill");
      if (!btn) return;
      state.filters.appliance = btn.dataset.appliance;
      document.querySelectorAll("#appliance-pills .filter-pill").forEach((b) => b.classList.toggle("active", b === btn));
      renderRecipeLibrary();
    });

    // Facet tabs & toggle
    document.querySelectorAll(".facet-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        state.filters.activeFacet = tab.dataset.facet;
        document.querySelectorAll(".facet-tab").forEach((t) => t.classList.toggle("active", t === tab));
        document.querySelectorAll(".facet-panel").forEach((p) => p.classList.toggle("active", p.id === `facet-${tab.dataset.facet}`));
        if (!state.filters.facetOpen) {
          state.filters.facetOpen = true;
          renderFacetToggle();
        }
      });
    });

    document.getElementById("btn-toggle-facet")?.addEventListener("click", (e) => {
      state.filters.facetOpen = !state.filters.facetOpen;
      renderFacetToggle();
    });

    document.querySelectorAll(".mode-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.filters.matchMode = btn.dataset.match;
        document.querySelectorAll(".mode-pill").forEach((b) => b.classList.toggle("active", b === btn));
        renderRecipeLibrary();
      });
    });

    document.getElementById("facet-body")?.addEventListener("click", (e) => {
      const chip = e.target.closest(".facet-chip");
      if (!chip) return;
      const type = chip.dataset.facetType;
      const id = chip.dataset.facetId;
      const targetSet = type === "ingredient" ? state.filters.ingredients : state.filters.seasonings;
      if (targetSet.has(id)) {
        targetSet.delete(id);
      } else {
        targetSet.add(id);
      }
      renderFacetPanels();
      renderRecipeLibrary();
    });

    document.getElementById("active-filter-tags")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-remove-filter-id]");
      if (!btn) return;
      const type = btn.dataset.removeFilterType;
      const id = btn.dataset.removeFilterId;
      if (type === "ingredient") state.filters.ingredients.delete(id);
      else state.filters.seasonings.delete(id);
      renderFacetPanels();
      renderRecipeLibrary();
    });

    document.getElementById("btn-reset-all-filters")?.addEventListener("click", resetAllFilters);

    // Recipe grid clicks
    document.getElementById("recipe-grid")?.addEventListener("click", (e) => {
      if (e.target.closest("#btn-empty-reset")) {
        resetAllFilters();
        return;
      }
      const card = e.target.closest("[data-open-recipe]");
      if (card) openRecipeModal(card.dataset.openRecipe);
    });

    // View 3: Notes Hub & Saved Combos clicks
    document.getElementById("my-notes-list")?.addEventListener("click", (e) => {
      const card = e.target.closest("[data-open-recipe]");
      if (card) openRecipeModal(card.dataset.openRecipe);
    });

    document.getElementById("saved-combos-list")?.addEventListener("click", (e) => {
      const loadBtn = e.target.closest("[data-load-combo]");
      if (loadBtn) {
        const found = state.savedCombos.find((c) => c.id === loadBtn.dataset.loadCombo);
        if (found && isValidBatchList(found.batches)) {
          rememberCombo();
          state.mode = found.mode || (found.batches.length > 1 ? "week" : "single");
          state.batches = JSON.parse(JSON.stringify(found.batches));
          state.locks = {};
          keepBoughtFor(new Set());
          syncGeneratorControls();
          commitCombo();
          switchView("generator");
          setHomePane("combo");
          toastWithUndo("已载入收藏的搭配");
        } else if (found) {
          showToast("这套里有已经下架的菜，载入不了");
        }
        return;
      }
      const delBtn = e.target.closest("[data-delete-combo]");
      if (delBtn) {
        const delId = delBtn.dataset.deleteCombo;
        const now = new Date().toISOString();
        state.savedCombos = state.savedCombos.map((c) =>
          c.id === delId ? { ...c, deleted: true, updatedAt: now } : c
        );
        saveJSON(STORAGE_KEYS.savedCombos, state.savedCombos);
        scheduleAutoSync();
        renderNotesHub();
        showToast("已删除该收藏搭配");
      }
    });

    // Every dialog: ✕ button or a click on the backdrop
    document.querySelectorAll(".modal-backdrop, .cook-screen").forEach((el) => {
      el.addEventListener("click", (e) => {
        if (e.target === el || e.target.closest(".modal-close")) closeLayers();
      });
    });

    // Buttons that appear in several places: open recipe, pick a dish, cook, timers
    document.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-pick], [data-cook], [data-start-timer], [data-stop-timer], #picker-list [data-open-recipe]");
      if (!btn || btn.disabled) return;
      if (btn.dataset.pick) {
        closeLayers(layers.length, () => pickRecipeForBatch(Number(btn.dataset.batch), btn.dataset.pick));
      } else if (btn.dataset.cook) {
        openCookMode(btn.dataset.cook);
      } else if (btn.dataset.startTimer) {
        startTimer(Number(btn.dataset.startTimer), btn.dataset.timerLabel, btn.dataset.timerNote);
      } else if (btn.dataset.stopTimer) {
        removeTimer(btn.dataset.stopTimer);
      } else if (btn.dataset.openRecipe) {
        openRecipeModal(btn.dataset.openRecipe);
      }
    });

    // After a reload with timers still running, the first tap anywhere brings the sound back
    document.addEventListener("pointerdown", () => {
      if (timers.length) unlockAudio();
    });

    // Cards act as buttons for the keyboard too
    document.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === " ") && e.target.matches("[role='button'][tabindex]")) {
        e.preventDefault();
        e.target.click();
      }
    });

    // Cook mode
    document.getElementById("btn-cook-prev")?.addEventListener("click", () => setCookPage(state.cook.page - 1));
    document.getElementById("btn-cook-next")?.addEventListener("click", () => setCookPage(state.cook.page + 1));
    document.getElementById("cook-body")?.addEventListener("click", handleCookClick);
    document.getElementById("cook-body")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const input = document.getElementById("cook-finish-input");
      addCookLog(state.cook.recipeId, input.value.trim() || "做了一次");
      if (state.modalRecipeId === state.cook.recipeId) refreshModalNoteUI(state.cook.recipeId);
      renderCookPage();
      showToast("已打卡，记在这道菜的笔记里");
    });
    document.addEventListener("keydown", (e) => {
      if (!state.cook || e.target.matches("input, textarea")) return;
      if (e.key === "ArrowRight") setCookPage(state.cook.page + 1);
      if (e.key === "ArrowLeft") setCookPage(state.cook.page - 1);
    });

    // Cloud Sync Modal events
    document.getElementById("btn-open-sync")?.addEventListener("click", openSyncModal);
    document.getElementById("btn-quick-sync")?.addEventListener("click", () => {
      syncWithGitHub({ silent: false });
    });
    document.getElementById("btn-toggle-token-vis")?.addEventListener("click", (e) => {
      const inp = document.getElementById("sync-token-input");
      if (!inp) return;
      const isPwd = inp.type === "password";
      inp.type = isPwd ? "text" : "password";
      e.target.textContent = isPwd ? "隐藏" : "显示";
    });
    document.getElementById("sync-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const token = (document.getElementById("sync-token-input")?.value || "").trim();
      const gistId = (document.getElementById("sync-gist-input")?.value || "").trim();
      if (!token) {
        showToast("请先粘贴 GitHub Token");
        return;
      }
      state.syncCfg = {
        ...state.syncCfg,
        token,
        gistId
      };
      saveJSON(STORAGE_KEYS.syncCfg, state.syncCfg);
      await syncWithGitHub({ silent: false, forceDiscover: true });
    });
    document.getElementById("btn-sync-now-modal")?.addEventListener("click", () => {
      syncWithGitHub({ silent: false });
    });
    document.getElementById("btn-sync-disconnect")?.addEventListener("click", () => {
      state.syncCfg = { token: "", gistId: "", username: "", lastSyncedAt: "" };
      state.syncRuntime = { status: "idle", error: "", inFlight: false, pendingAgain: false, lastAttemptAt: 0 };
      saveJSON(STORAGE_KEYS.syncCfg, state.syncCfg);
      const tInp = document.getElementById("sync-token-input");
      const gInp = document.getElementById("sync-gist-input");
      if (tInp) tInp.value = "";
      if (gInp) gInp.value = "";
      renderSyncUI();
      showToast("已断开本机云同步（本地与云端笔记均已保留）");
    });

    // Auto-pull when returning to tab or coming back online
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState !== "visible") return;
      renderTimers();
      updateWakeLock(); // the system drops the lock whenever the page is hidden
      if (state.syncCfg.token) {
        const elapsed = Date.now() - state.syncRuntime.lastAttemptAt;
        if (elapsed > 20000) {
          syncWithGitHub({ silent: true });
        }
      }
    });
    window.addEventListener("online", () => {
      if (state.syncCfg.token) {
        syncWithGitHub({ silent: true });
      }
    });

    // Backup Modal
    document.getElementById("btn-open-backup")?.addEventListener("click", openBackupModal);
    document.getElementById("btn-export-json")?.addEventListener("click", exportNotesBackup);
    document.getElementById("input-import-json")?.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (file) importNotesBackup(file);
      e.target.value = "";
    });

  }

  // =========================================================================
  // Bootstrap
  // =========================================================================
  function init() {
    document.getElementById("nav-recipe-count").textContent = String(RECIPES.length);
    updateNotesNavCount();
    initEvents();
    renderSyncUI();
    registerServiceWorker();

    initLayers();
    renderFacetToggle();
    setHomePane(loadJSON(STORAGE_KEYS.ui, {}).pane || "combo", { scroll: false });
    renderTimers();
    updateWakeLock();

    // Restore last combo if valid, otherwise generate fresh
    const saved = loadJSON(STORAGE_KEYS.lastCombo, null);
    if (saved && restoreLastCombo(saved)) {
      upgradeOldChecks();
      renderComboView();
    } else {
      generateBatches({ markTimestamp: false });
    }
    renderFacetPanels();
    renderRecipeLibrary();

    // Auto-pull latest notes & combo from GitHub Gist if connected
    if (state.syncCfg.token) {
      syncWithGitHub({ silent: true });
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
