(() => {
  "use strict";

  const DATA = window.MEAL_PREP_DATA;
  const RECIPES = DATA.recipes;
  const RECIPE_MAP = Object.fromEntries(RECIPES.map((r) => [r.id, r]));
  const SEASONING_MAP = Object.fromEntries(DATA.seasoningCatalog.map((s) => [s.id, s]));

  const STORAGE_KEYS = {
    notes: "mealprep_us_notes_v1",
    savedCombos: "mealprep_us_saved_combos_v1",
    checkedShop: "mealprep_us_checked_shop_v1",
    lastCombo: "mealprep_us_last_combo_v1",
    syncCfg: "mealprep_us_sync_cfg_v1"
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

  function pickRandom(arr) {
    if (!arr.length) return null;
    return arr[Math.floor(Math.random() * arr.length)];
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
    checkedShop: initialCheckedShop.items,
    checkedShopUpdatedAt: initialCheckedShop.updatedAt,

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
      facetOpen: true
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
    modalRecipeId: null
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

  function updateRecipeNote(recipeId, patch) {
    const prev = getRecipeNote(recipeId);
    const now = new Date().toISOString();
    const merged = {
      text: patch.text !== undefined ? patch.text : prev.text,
      rating: patch.rating !== undefined ? patch.rating : prev.rating,
      tags: patch.tags !== undefined ? patch.tags : prev.tags,
      logs: patch.logs !== undefined ? patch.logs : prev.logs
    };
    const isEmpty = !merged.text.trim() && !merged.rating && merged.tags.length === 0 && merged.logs.length === 0;
    if (isEmpty) {
      if (state.syncCfg.token || state.notes[recipeId]) {
        state.notes[recipeId] = {
          text: "",
          rating: 0,
          tags: [],
          logs: [],
          deleted: true,
          updatedAt: now
        };
      } else {
        delete state.notes[recipeId];
      }
    } else {
      state.notes[recipeId] = {
        ...merged,
        deleted: false,
        updatedAt: now
      };
    }
    saveJSON(STORAGE_KEYS.notes, state.notes);
    updateNotesNavCount();
    scheduleAutoSync();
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
  function showToast(msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add("hidden"), 2400);
  }

  // =========================================================================
  // Balanced Combo Generator Engine
  // =========================================================================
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

  function chooseRecipeForSlot(slotId, currentSlots, crossBatchIds) {
    const usedIds = new Set(crossBatchIds);
    Object.values(currentSlots).forEach((id) => {
      if (id) usedIds.add(id);
    });

    let candidates = getEligibleForSlot(slotId, usedIds);
    if (!candidates.length) {
      candidates = getEligibleForSlot(slotId, new Set());
    }

    // Collect existing protein groups & veggie keys in this batch
    const usedProteins = new Set();
    const usedVeggies = new Set();
    Object.entries(currentSlots).forEach(([s, id]) => {
      if (!id || s === slotId) return;
      const r = RECIPE_MAP[id];
      if (!r) return;
      if (r.proteinGroup && r.proteinGroup !== "none") usedProteins.add(r.proteinGroup);
      (r.veggieKeys || []).forEach((v) => usedVeggies.add(v));
    });

    // Preference 1: avoid duplicate protein group for main dishes
    if (slotId === "ip_main" || slotId === "af_main") {
      const noDupProtein = candidates.filter((r) => !usedProteins.has(r.proteinGroup));
      if (noDupProtein.length) candidates = noDupProtein;
    }

    // Preference 2: avoid duplicate vegetables
    if (slotId === "ind_veg" || slotId === "af_cold_veg") {
      const noDupVeg = candidates.filter((r) => !(r.veggieKeys || []).some((v) => usedVeggies.has(v)));
      if (noDupVeg.length) candidates = noDupVeg;
    }

    // Preference 3: Lazy mode biases
    if (state.prefs.lazy) {
      if (slotId === "af_cold_veg") {
        const cold = candidates.filter((r) => r.appliance === "microwave_cold");
        if (cold.length && Math.random() < 0.75) candidates = cold;
      }
      if (slotId === "carb") {
        const nonIp = candidates.filter((r) => r.appliance !== "instant_pot");
        if (nonIp.length) candidates = nonIp;
      }
      if (slotId === "ip_main") {
        const faster = candidates.filter((r) => r.cookTimeMin <= 25);
        if (faster.length) candidates = faster;
      }
    }

    return pickRandom(candidates);
  }

  function generateBatches({ markTimestamp = true } = {}) {
    const targetCount = state.mode === "week" ? 2 : 1;
    const prevBatches = state.batches;
    const newBatches = [];
    const crossBatchIds = new Set();

    // First collect all locked IDs across batches so unlocked slots don't clash with them
    for (let b = 0; b < targetCount; b++) {
      const prev = prevBatches[b];
      if (!prev) continue;
      SLOT_ORDER.forEach((slotId) => {
        if (state.locks[`${b}:${slotId}`] && prev.slots[slotId]) {
          crossBatchIds.add(prev.slots[slotId]);
        }
      });
    }

    for (let b = 0; b < targetCount; b++) {
      const title =
        targetCount === 1
          ? "本次备餐搭配（3–4 天 · 5–6 盒）"
          : b === 0
          ? "第一批 · 周日晚上备餐（周一～周三 · 5–6 盒）"
          : "第二批 · 周三晚上备餐（周四～周六/日 · 5–6 盒）";
      const subtitle =
        targetCount === 1
          ? "2 道主菜 + 2 道耐放蔬菜 + 1 种主食，交叉装盒不重样"
          : b === 0
          ? "上半周组合：周日一次搞定 3 天午餐/晚餐"
          : "下半周组合：与周日完全换口味，不重样不吃腻";

      const slots = {};
      const prev = prevBatches[b];

      // Preserve locked slots first
      SLOT_ORDER.forEach((slotId) => {
        if (state.locks[`${b}:${slotId}`] && prev?.slots?.[slotId]) {
          slots[slotId] = prev.slots[slotId];
        }
      });

      // Fill unlocked slots in smart order
      SLOT_ORDER.forEach((slotId) => {
        if (slots[slotId]) return;
        const chosen = chooseRecipeForSlot(slotId, slots, crossBatchIds);
        if (chosen) {
          slots[slotId] = chosen.id;
          crossBatchIds.add(chosen.id);
        }
      });

      newBatches.push({ title, subtitle, slots });
    }

    state.batches = newBatches;
    persistLastCombo(markTimestamp);
    renderComboView();
  }

  function swapSingleSlot(batchIdx, slotId) {
    const batch = state.batches[batchIdx];
    if (!batch) return;
    const currentId = batch.slots[slotId];

    // Exclude current dish + dishes in other batches so swap always changes dish
    const crossIds = new Set();
    if (currentId) crossIds.add(currentId);
    state.batches.forEach((b, idx) => {
      if (idx !== batchIdx) {
        Object.values(b.slots).forEach((id) => id && crossIds.add(id));
      }
    });

    const tempSlots = { ...batch.slots };
    delete tempSlots[slotId];
    const replacement = chooseRecipeForSlot(slotId, tempSlots, crossIds);
    if (replacement) {
      batch.slots[slotId] = replacement.id;
      delete state.locks[`${batchIdx}:${slotId}`];
      persistLastCombo();
      renderComboView();
      showToast(`已更换为：${replacement.name}`);
    }
  }

  function toggleSlotLock(batchIdx, slotId) {
    const key = `${batchIdx}:${slotId}`;
    if (state.locks[key]) {
      delete state.locks[key];
    } else {
      state.locks[key] = true;
    }
    renderComboBatchesOnly();
  }

  function persistLastCombo(markTimestamp = true) {
    state.lastComboUpdatedAt = markTimestamp ? new Date().toISOString() : "";
    saveJSON(STORAGE_KEYS.lastCombo, {
      mode: state.mode,
      prefs: state.prefs,
      batches: state.batches,
      updatedAt: state.lastComboUpdatedAt
    });
    if (markTimestamp) scheduleAutoSync();
  }

  function estimateBatchMinutes(batch) {
    const ipMain = RECIPE_MAP[batch.slots.ip_main];
    const afMain = RECIPE_MAP[batch.slots.af_main];
    const indVeg = RECIPE_MAP[batch.slots.ind_veg];
    const afColdVeg = RECIPE_MAP[batch.slots.af_cold_veg];
    const carb = RECIPE_MAP[batch.slots.carb];

    const ipNeedsRiceFirst = carb && carb.appliance === "instant_pot";
    const prepTotal =
      (ipMain?.prepTimeMin || 10) +
      (afMain?.prepTimeMin || 8) +
      (indVeg?.prepTimeMin || 5) +
      (afColdVeg?.prepTimeMin || 4);

    // Parallel cooking phase length: max of IP stew vs Air Fryer queue vs Induction
    const afQueue =
      (afMain?.cookTimeMin || 15) +
      (afColdVeg?.appliance === "air_fryer" ? afColdVeg.cookTimeMin + 3 : 0) +
      (carb?.appliance === "air_fryer" ? carb.cookTimeMin + 3 : 0);
    const ipCook = (ipMain?.cookTimeMin || 25) + 8; // +8 min pressurize
    const parallelPhase = Math.max(ipCook, afQueue, (indVeg?.cookTimeMin || 8) + 5);

    const ricePhase = ipNeedsRiceFirst ? Math.max(carb.cookTimeMin + 6, prepTotal) : Math.max(18, Math.round(prepTotal * 0.75));
    const coolAndBox = 20;
    const total = Math.round((ricePhase + parallelPhase + coolAndBox) / 5) * 5;
    return Math.min(120, Math.max(70, total));
  }

  // =========================================================================
  // Render View 1: Combo Batches, Shopping List & Parallel Timeline
  // =========================================================================
  function renderComboView() {
    renderComboBatchesOnly();
    renderShoppingList();
    renderParallelTimeline();
  }

  function renderComboBatchesOnly() {
    const container = document.getElementById("combo-results");
    if (!container) return;

    container.innerHTML = state.batches
      .map((batch, bIdx) => {
        const dishes = SLOT_ORDER.map((s) => RECIPE_MAP[batch.slots[s]]).filter(Boolean);
        const estMin = estimateBatchMinutes(batch);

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
          const lockKey = `${bIdx}:${slotId}`;
          const isLocked = Boolean(state.locks[lockKey]);
          const noted = hasAnyNote(r.id);
          const noteObj = getRecipeNote(r.id);

          const ingPreview = r.ingredients
            .slice(0, 3)
            .map((i) => `${i.name} (${i.en})`)
            .join(" · ");

          return `
            <article class="slot-card ${isLocked ? "locked" : ""}">
              <div class="slot-top">
                <span class="slot-role">${escapeHtml(slotInfo.role)}</span>
                <div class="slot-actions">
                  <button
                    class="icon-btn ${isLocked ? "locked" : ""}"
                    data-action="lock"
                    data-batch="${bIdx}"
                    data-slot="${slotId}"
                    title="${isLocked ? "点击解锁" : "锁定这道菜，随机时保留"}"
                  >${isLocked ? "🔒" : "🔓"}</button>
                  <button
                    class="icon-btn"
                    data-action="swap"
                    data-batch="${bIdx}"
                    data-slot="${slotId}"
                    title="单独换一道同类菜"
                  >🔄</button>
                </div>
              </div>

              <div class="slot-clickable" data-open-recipe="${r.id}">
                <div>
                  <span class="badge ${appInfo.colorClass}">${appInfo.icon} ${appInfo.short}</span>
                  ${r.eatPriority === "early" ? `<span class="badge badge-early">前2天先吃</span>` : ""}
                  ${noted ? `<span class="badge badge-note">📝 笔记${noteObj.rating ? ` ★${noteObj.rating}` : ""}</span>` : ""}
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
                  <span class="meta-pill">⏱️ 并行预计约 ${estMin} 分钟</span>
                  <span class="meta-pill">🥩 蛋白搭配：${escapeHtml(proteinLabels.join(" + ") || "均衡")}</span>
                  <span class="meta-pill">🍱 冷藏 3–4 天 · 耐复热</span>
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

  function buildAggregatedShoppingData() {
    const aisles = {
      protein: new Map(),
      produce: new Map(),
      tofu_grain: new Map(),
      pantry: new Map()
    };

    state.batches.forEach((batch) => {
      SLOT_ORDER.forEach((slotId) => {
        const r = RECIPE_MAP[batch.slots[slotId]];
        if (!r) return;

        r.ingredients.forEach((ing) => {
          const aisleKey = aisles[ing.aisle] ? ing.aisle : "produce";
          const bucket = aisles[aisleKey];
          if (!bucket.has(ing.id)) {
            bucket.set(ing.id, {
              id: ing.id,
              name: ing.name,
              en: ing.en,
              usTip: ing.usTip || "",
              uses: []
            });
          }
          bucket.get(ing.id).uses.push({ amount: ing.amount, dish: r.name });
        });

        r.seasonings.forEach((sea) => {
          const bucket = aisles.pantry;
          const meta = SEASONING_MAP[sea.id];
          if (!bucket.has(sea.id)) {
            bucket.set(sea.id, {
              id: sea.id,
              name: meta ? meta.name : sea.name,
              en: meta ? meta.en : "",
              uses: []
            });
          }
          bucket.get(sea.id).uses.push({ amount: sea.amount, dish: r.name });
        });
      });
    });

    return aisles;
  }

  function renderShoppingList() {
    const body = document.getElementById("shopping-list-body");
    if (!body) return;
    const aisles = buildAggregatedShoppingData();
    const order = ["protein", "produce", "tofu_grain", "pantry"];

    body.innerHTML = order
      .map((aisleKey) => {
        const map = aisles[aisleKey];
        if (!map || map.size === 0) return "";
        const itemsHtml = Array.from(map.values())
          .map((item) => {
            const checkKey = `${aisleKey}:${item.id}`;
            const isChecked = Boolean(state.checkedShop[checkKey]);
            const detailText =
              aisleKey === "pantry"
                ? `用于：${item.uses.map((u) => u.dish).join("、")}`
                : item.uses.map((u) => `${u.amount}（${u.dish}）`).join(" + ");

            return `
              <li class="shop-item ${isChecked ? "checked" : ""}" data-shop-key="${escapeHtml(checkKey)}">
                <input type="checkbox" ${isChecked ? "checked" : ""} aria-label="${escapeHtml(item.name)}" />
                <div class="shop-item-main">
                  <strong>${escapeHtml(item.name)}</strong>
                  ${item.en ? `<span class="shop-en">${escapeHtml(item.en)}</span>` : ""}
                  <span class="shop-amount">${escapeHtml(detailText)}</span>
                </div>
              </li>
            `;
          })
          .join("");

        return `
          <div class="aisle-group">
            <h4 class="aisle-title">${DATA.aisleLabels[aisleKey]}</h4>
            <ul class="shop-items">${itemsHtml}</ul>
          </div>
        `;
      })
      .join("");
  }

  function copyShoppingListToClipboard() {
    const aisles = buildAggregatedShoppingData();
    const order = ["protein", "produce", "tofu_grain", "pantry"];
    const lines = ["【备餐小灶 · 美国超市采购清单】"];
    const hasUnchecked = order.some((k) =>
      Array.from(aisles[k].values()).some((item) => !state.checkedShop[`${k}:${item.id}`])
    );

    order.forEach((aisleKey) => {
      const items = Array.from(aisles[aisleKey].values()).filter((item) => {
        if (!hasUnchecked) return true;
        return !state.checkedShop[`${aisleKey}:${item.id}`];
      });
      if (!items.length) return;
      lines.push(`\n${DATA.aisleLabels[aisleKey]}`);
      items.forEach((item) => {
        const enPart = item.en ? ` (${item.en})` : "";
        const amtPart =
          aisleKey === "pantry"
            ? ""
            : ` — ${item.uses.map((u) => u.amount).join(" + ")}`;
        lines.push(`☐ ${item.name}${enPart}${amtPart}`);
      });
    });

    const text = lines.join("\n");
    const fallbackCopy = () => {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
        showToast("已复制未勾选的中英文采购清单！");
      } catch {
        showToast("复制失败，请手动选中清单复制");
      }
      document.body.removeChild(ta);
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => showToast("已复制未勾选的中英文采购清单！"),
        fallbackCopy
      );
    } else {
      fallbackCopy();
    }
  }

  function renderParallelTimeline() {
    const body = document.getElementById("timeline-body");
    if (!body) return;

    body.innerHTML = state.batches
      .map((batch) => {
        const ipMain = RECIPE_MAP[batch.slots.ip_main];
        const afMain = RECIPE_MAP[batch.slots.af_main];
        const indVeg = RECIPE_MAP[batch.slots.ind_veg];
        const afColdVeg = RECIPE_MAP[batch.slots.af_cold_veg];
        const carb = RECIPE_MAP[batch.slots.carb];
        const ipNeedsRice = carb && carb.appliance === "instant_pot";

        const steps = [];

        if (ipNeedsRice) {
          steps.push({
            time: "0:00 – 0:25",
            title: `启动主食「${carb.name}」+ 同步洗切腌菜`,
            bullets: [
              `Instant Pot 先下锅煮「${carb.name}」（高压 + 自然泄压约 ${carb.cookTimeMin} 分钟）。`,
              `趁煮饭期间切完所有配菜，把「${afMain.name}」拌料腌上。`,
              `若「${ipMain.name}」需要焯水/煮蛋，直接用电磁炉顺手搞定。`
            ]
          });
          steps.push({
            time: "0:25 – 0:30",
            title: "盛饭进饭盒底部，清空 Instant Pot",
            bullets: [
              "杂粮饭均分盛进 5–6 个玻璃饭盒底部（摊开散热更快），Instant Pot 内胆随手冲一下。"
            ]
          });
          const parallelBullets = [
            `🍲 Instant Pot：下锅托管「${ipMain.name}」（高压+泄压约 ${ipMain.cookTimeMin} 分钟）。`,
            `🔥 空气炸锅第 1 锅：垫油纸烤「${afMain.name}」（约 ${afMain.cookTimeMin} 分钟）。`
          ];
          if (afColdVeg.appliance === "air_fryer") {
            parallelBullets.push(`🔥 空气炸锅第 2 锅：主菜出锅后顺手接力烤「${afColdVeg.name}」（约 ${afColdVeg.cookTimeMin} 分钟）。`);
          } else {
            parallelBullets.push(`🥗 免煮冷配：洗净擦干「${afColdVeg.name}」，装进小冷配盒。`);
          }
          parallelBullets.push(`🍳 电磁炉：抽空花 ${indVeg.cookTimeMin + 3} 分钟快手完成「${indVeg.name}」。`);

          steps.push({
            time: "0:30 – 1:15",
            title: "三线并行托管期（最省力阶段！）",
            bullets: parallelBullets
          });
          steps.push({
            time: "1:15 – 1:45",
            title: "收汁散热 + 顺手洗锅 + 装盒冷藏",
            bullets: [
              `Instant Pot 开盖收汁或加咖喱块，趁热菜摊开散热 15 分钟把砧板和电磁炉锅洗完。`,
              `降到不烫手时盖盖进冰箱冷藏（${afMain.eatPriority === "early" ? `先吃「${afMain.name}」，` : ""}炖菜放第 3–4 天越吃越香）。`
            ]
          });
        } else {
          // Non-IP carb! Zero IP conflict -> even faster!
          steps.push({
            time: "0:00 – 0:20",
            title: "集中备菜 + 腌制主菜",
            bullets: [
              `把「${afMain.name}」拌料腌好静置；切完「${ipMain.name}」「${indVeg.name}」与主食所需食材。`,
              `若「${ipMain.name}」需焯水/煮蛋，用电磁炉顺手完成。`
            ]
          });
          const parallelBullets = [
            `🍲 Instant Pot（无需等煮饭！）：直接下锅托管「${ipMain.name}」（约 ${ipMain.cookTimeMin} 分钟）。`,
            `🔥 空气炸锅第 1 锅：垫纸烤「${afMain.name}」（约 ${afMain.cookTimeMin} 分钟）。`
          ];
          if (carb.appliance === "air_fryer") {
            parallelBullets.push(`🔥 空气炸锅第 2 锅：接力烤主食「${carb.name}」（约 ${carb.cookTimeMin} 分钟）。`);
          } else if (carb.appliance === "microwave_cold") {
            parallelBullets.push(`⚡ 微波炉同步：10 分钟极速蒸熟主食「${carb.name}」，不占任何主锅！`);
          }
          if (afColdVeg.appliance === "air_fryer") {
            parallelBullets.push(`🔥 空气炸锅接力：烤「${afColdVeg.name}」（约 ${afColdVeg.cookTimeMin} 分钟）。`);
          } else {
            parallelBullets.push(`🥗 免煮冷配：洗净擦干「${afColdVeg.name}」单独装袋/盒。`);
          }
          parallelBullets.push(`🍳 电磁炉：花 ${indVeg.cookTimeMin + 3} 分钟快手完成「${indVeg.name}」。`);

          steps.push({
            time: "0:20 – 1:05",
            title: "全厨具并行托管期（无 IP 冲突，快 25 分钟！）",
            bullets: parallelBullets
          });
          steps.push({
            time: "1:05 – 1:30",
            title: "散热洗锅 + 分装入冰箱",
            bullets: [
              "Instant Pot 开盖收汁，菜摊开略散热 15 分钟顺手把锅具洗完。",
              "按 5–6 盒交叉装盘，不烫手即可盖盖入冷藏。"
            ]
          });
        }

        const heading = state.batches.length > 1 ? `<h4 class="timeline-batch-heading">${escapeHtml(batch.title)}</h4>` : "";
        return `
          ${heading}
          <div class="timeline-list">
            ${steps
              .map(
                (st) => `
              <div class="timeline-step">
                <div class="timeline-time">${escapeHtml(st.time)}</div>
                <div class="timeline-title">${escapeHtml(st.title)}</div>
                <ul class="timeline-desc">
                  ${st.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join("")}
                </ul>
              </div>
            `
              )
              .join("")}
          </div>
        `;
      })
      .join("");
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
        const noteObj = getRecipeNote(r.id);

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
          <article class="recipe-card" data-open-recipe="${r.id}">
            <div class="recipe-card-badges">
              <span class="badge ${appInfo.colorClass}">${appInfo.icon} ${appInfo.short}</span>
              ${r.eatPriority === "early" ? `<span class="badge badge-early">前2天先吃</span>` : `<span class="badge badge-late">耐放 ${r.shelfLifeDays} 天</span>`}
              ${noted ? `<span class="badge badge-note">📝 已有笔记${noteObj.rating ? ` ★${noteObj.rating}` : ""}</span>` : ""}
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
              <div class="note-summary-card" data-open-recipe="${r.id}">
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

    const modal = document.getElementById("recipe-modal");
    modal.classList.remove("hidden");
    document.body.style.overflow = "hidden";
    modalBody.scrollTop = 0;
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
    textarea?.addEventListener("input", () => {
      if (statusEl) statusEl.textContent = "正在保存...";
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        updateRecipeNote(recipeId, { text: textarea.value });
        markSaved();
      }, 220);
    });
    textarea?.addEventListener("blur", () => {
      clearTimeout(debounceTimer);
      updateRecipeNote(recipeId, { text: textarea.value });
      markSaved();
    });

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

  function closeRecipeModal() {
    document.getElementById("recipe-modal")?.classList.add("hidden");
    state.modalRecipeId = null;
    document.body.style.overflow = "";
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
      lastCombo: isValidBatchList(state.batches)
        ? {
            mode: state.mode,
            prefs: state.prefs,
            batches: state.batches,
            updatedAt: state.lastComboUpdatedAt || ""
          }
        : null,
      checkedShop: {
        items: state.checkedShop || {},
        updatedAt: state.checkedShopUpdatedAt || ""
      }
    };
  }

  function mergeSyncPayloads(local, remote) {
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
      if (l && !r) mergedNotes[id] = l;
      else if (r && !l) mergedNotes[id] = r;
      else if (l && r) {
        mergedNotes[id] = toTs(r.updatedAt) > toTs(l.updatedAt) ? r : l;
      }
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
      checkedShop: mergedCheckedShop
    };

    const localCoreStr = JSON.stringify({
      notes: safeLocal.notes || {},
      savedCombos: safeLocal.savedCombos || [],
      lastCombo: lCombo,
      checkedShop: lShop
    });
    const remoteCoreStr = JSON.stringify({
      notes: safeRemote.notes || {},
      savedCombos: safeRemote.savedCombos || [],
      lastCombo: rCombo,
      checkedShop: rShop
    });
    const mergedCoreStr = JSON.stringify(mergedCore);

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

    if (merged.lastCombo && isValidBatchList(merged.lastCombo.batches)) {
      state.mode = merged.lastCombo.mode === "week" ? "week" : "single";
      if (merged.lastCombo.prefs) {
        state.prefs = { ...state.prefs, ...merged.lastCombo.prefs };
      }
      state.batches = merged.lastCombo.batches;
      state.lastComboUpdatedAt = merged.lastCombo.updatedAt || "";
      saveJSON(STORAGE_KEYS.lastCombo, merged.lastCombo);

      // Sync mode & preference controls in DOM
      document.querySelectorAll(".seg-btn").forEach((b) =>
        b.classList.toggle("active", b.dataset.mode === state.mode)
      );
      const noSea = document.getElementById("pref-no-seafood");
      const noSpi = document.getElementById("pref-no-spicy");
      const lazy = document.getElementById("pref-lazy");
      if (noSea) noSea.checked = Boolean(state.prefs.noSeafood);
      if (noSpi) noSpi.checked = Boolean(state.prefs.noSpicy);
      if (lazy) lazy.checked = Boolean(state.prefs.lazy);
    }

    updateNotesNavCount();
    renderComboView();
    renderRecipeLibrary();
    renderNotesHub();

    // If recipe modal is open and user isn't actively editing textarea, refresh modal note UI
    if (state.modalRecipeId && document.activeElement?.id !== "note-textarea") {
      openRecipeModal(state.modalRecipeId);
    }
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
        const localPayload = buildLocalSyncPayload();
        const { merged, localChanged, remoteNeedsPush } = mergeSyncPayloads(localPayload, remotePayload);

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

      state.syncCfg.lastSyncedAt = new Date().toISOString();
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
    document.getElementById("sync-modal")?.classList.remove("hidden");
    document.body.style.overflow = "hidden";
  }

  function closeSyncModal() {
    document.getElementById("sync-modal")?.classList.add("hidden");
    document.body.style.overflow = "";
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
  function openBackupModal() {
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
    document.getElementById("backup-modal")?.classList.remove("hidden");
    document.body.style.overflow = "hidden";
  }

  function closeBackupModal() {
    document.getElementById("backup-modal")?.classList.add("hidden");
    document.body.style.overflow = "";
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
          Object.entries(parsed.notes).forEach(([id, n]) => {
            if (n && typeof n === "object") {
              state.notes[id] = { ...n, updatedAt: n.updatedAt || now };
            }
          });
          saveJSON(STORAGE_KEYS.notes, state.notes);
        }
        if (Array.isArray(parsed.savedCombos)) {
          const existingIds = new Set(state.savedCombos.map((c) => c.id));
          const now = new Date().toISOString();
          parsed.savedCombos.forEach((c) => {
            if (c && c.id && !existingIds.has(c.id)) {
              state.savedCombos.unshift({ ...c, updatedAt: c.updatedAt || now });
            }
          });
          saveJSON(STORAGE_KEYS.savedCombos, state.savedCombos);
        }
        updateNotesNavCount();
        refreshViewsAfterNoteChange();
        openBackupModal();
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
    });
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
      btn.addEventListener("click", () => {
        const nextMode = btn.dataset.mode;
        if (nextMode === state.mode) return;
        state.mode = nextMode;
        state.locks = {};
        document.querySelectorAll(".seg-btn").forEach((b) => b.classList.toggle("active", b.dataset.mode === nextMode));
        generateBatches();
      });
    });

    // Generator preference checkboxes
    document.getElementById("pref-no-seafood")?.addEventListener("change", (e) => {
      state.prefs.noSeafood = e.target.checked;
      generateBatches();
    });
    document.getElementById("pref-no-spicy")?.addEventListener("change", (e) => {
      state.prefs.noSpicy = e.target.checked;
      generateBatches();
    });
    document.getElementById("pref-lazy")?.addEventListener("change", (e) => {
      state.prefs.lazy = e.target.checked;
      generateBatches();
    });

    // Generate & Save Combo buttons
    document.getElementById("btn-generate")?.addEventListener("click", () => {
      generateBatches();
      showToast("已重新生成均衡备餐搭配！");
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
    document.getElementById("shopping-list-body")?.addEventListener("click", (e) => {
      const li = e.target.closest(".shop-item");
      if (!li) return;
      const key = li.dataset.shopKey;
      const cb = li.querySelector("input[type='checkbox']");
      const nextVal = e.target === cb ? cb.checked : !state.checkedShop[key];
      if (nextVal) {
        state.checkedShop[key] = true;
      } else {
        delete state.checkedShop[key];
      }
      if (cb) cb.checked = nextVal;
      li.classList.toggle("checked", nextVal);
      persistCheckedShop();
    });

    document.getElementById("btn-copy-shopping")?.addEventListener("click", copyShoppingListToClipboard);
    document.getElementById("btn-reset-checks")?.addEventListener("click", () => {
      state.checkedShop = {};
      persistCheckedShop();
      renderShoppingList();
      showToast("已重置采购清单勾选状态");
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
          document.getElementById("facet-body")?.classList.remove("hidden");
          const tBtn = document.getElementById("btn-toggle-facet");
          if (tBtn) tBtn.textContent = "收起筛选 ▴";
        }
      });
    });

    document.getElementById("btn-toggle-facet")?.addEventListener("click", (e) => {
      state.filters.facetOpen = !state.filters.facetOpen;
      document.getElementById("facet-body")?.classList.toggle("hidden", !state.filters.facetOpen);
      e.target.textContent = state.filters.facetOpen ? "收起筛选 ▴" : "展开筛选 ▾";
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
        if (found) {
          state.mode = found.mode || (found.batches.length > 1 ? "week" : "single");
          state.batches = JSON.parse(JSON.stringify(found.batches));
          state.locks = {};
          document.querySelectorAll(".seg-btn").forEach((b) => b.classList.toggle("active", b.dataset.mode === state.mode));
          persistLastCombo();
          renderComboView();
          switchView("generator");
          showToast("已载入收藏的备餐搭配！");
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

    // Recipe Modal close
    document.getElementById("btn-close-modal")?.addEventListener("click", closeRecipeModal);
    document.getElementById("recipe-modal")?.addEventListener("click", (e) => {
      if (e.target.id === "recipe-modal") closeRecipeModal();
    });

    // Cloud Sync Modal events
    document.getElementById("btn-open-sync")?.addEventListener("click", openSyncModal);
    document.getElementById("btn-close-sync")?.addEventListener("click", closeSyncModal);
    document.getElementById("sync-modal")?.addEventListener("click", (e) => {
      if (e.target.id === "sync-modal") closeSyncModal();
    });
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
      if (document.visibilityState === "visible" && state.syncCfg.token) {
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
    document.getElementById("btn-close-backup")?.addEventListener("click", closeBackupModal);
    document.getElementById("backup-modal")?.addEventListener("click", (e) => {
      if (e.target.id === "backup-modal") closeBackupModal();
    });
    document.getElementById("btn-export-json")?.addEventListener("click", exportNotesBackup);
    document.getElementById("input-import-json")?.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (file) importNotesBackup(file);
      e.target.value = "";
    });

    // Escape key closes modals
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (state.modalRecipeId) closeRecipeModal();
        else if (!document.getElementById("sync-modal")?.classList.contains("hidden")) closeSyncModal();
        else closeBackupModal();
      }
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

    // Restore last combo if valid, otherwise generate fresh
    const saved = loadJSON(STORAGE_KEYS.lastCombo, null);
    if (saved && isValidBatchList(saved.batches)) {
      state.mode = saved.mode === "week" ? "week" : "single";
      if (saved.prefs) {
        state.prefs = { ...state.prefs, ...saved.prefs };
      }
      state.batches = saved.batches;
      state.lastComboUpdatedAt = saved.updatedAt || "";
      document.querySelectorAll(".seg-btn").forEach((b) => b.classList.toggle("active", b.dataset.mode === state.mode));
      const noSea = document.getElementById("pref-no-seafood");
      const noSpi = document.getElementById("pref-no-spicy");
      const lazy = document.getElementById("pref-lazy");
      if (noSea) noSea.checked = Boolean(state.prefs.noSeafood);
      if (noSpi) noSpi.checked = Boolean(state.prefs.noSpicy);
      if (lazy) lazy.checked = Boolean(state.prefs.lazy);
      renderComboView();
      renderFacetPanels();
      renderRecipeLibrary();
    } else {
      generateBatches({ markTimestamp: false });
      renderFacetPanels();
      renderRecipeLibrary();
    }

    // Auto-pull latest notes & combo from GitHub Gist if connected
    if (state.syncCfg.token) {
      syncWithGitHub({ silent: true });
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
