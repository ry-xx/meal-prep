# AGENTS.md — 备餐小灶 (US Home Meal Prep Assistant)

This repository contains a static, zero-build personal web app (**备餐小灶**) designed for a cooking beginner living in the United States who meal-preps Chinese home-cooked food twice a week (~2 hours per batch, 5–6 boxes per batch, 1–2 prepped meals/day).

- **Live Site (GitHub Pages):** https://ry-xx.github.io/meal-prep/
- **Repository:** `ry-xx/meal-prep` (`main` branch, deployed from `/`)
- **Language:** UI & recipe copy in Simplified Chinese (`zh-CN`), with US English grocery names (`en`) and US cooking conventions (`°F / °C`, Instant Pot panel labels).

---

## 1. User & Kitchen Context

Keep all future recipes, timelines, and features aligned with this setup unless the user states otherwise:

- **Appliances:** Instant Pot, Air Fryer, Induction Cooktop (电磁炉), Microwave. *(No separate rice cooker — when a carb uses Instant Pot, the parallel timeline sequences rice/grains first, then stew/braise.)*
- **Skill Level:** Cooking beginner — prioritize forgiving, low-oil, reheat-friendly recipes (`耐复热`), minimal knife work, and hands-off parallel cooking.
- **Location:** United States — ingredients must be easy to buy at Costco, Trader Joe's, standard US supermarkets, or Asian groceries (H Mart / 99 Ranch).
- **Dietary Preferences:** **Does NOT eat Brussels sprouts (不吃抱子甘蓝)**; no other general restrictions; avoid delicate leafy greens for 3–4 day reheating; schedule seafood/tofu (`eatPriority: "early"`) for Days 1–2 and stews/braises (`eatPriority: "late"`) for Days 3–4.

---

## 2. Hard Architectural Rules (Do Not Break)

1. **Zero Build Step & `file://` Compatibility:**
   - Pure vanilla HTML, CSS, and JavaScript.
   - Use classic `<script src="...">` tags and globals (`window.MEAL_PREP_DATA`). Do **not** switch to `<script type="module">` or runtime `fetch('./recipes.json')`, because double-clicking `index.html` locally via `file://` must continue to work with zero server and zero CORS errors.
2. **Public Repo Security — Never Commit Secrets:**
   - `ry-xx/meal-prep` is a **public** repository.
   - Never hardcode GitHub tokens, Gist IDs, or personal note backups into source files.
   - GitHub sync credentials live strictly in browser `localStorage` (`mealprep_us_sync_cfg_v1`).
   - `.gitignore` excludes `meal-prep-notes-*.json`.
3. **Stable Recipe IDs:**
   - User notes, ratings, cook logs, and saved combos in `localStorage` and the user's private GitHub Gist are keyed by `recipe.id`.
   - **Never rename or delete existing `recipe.id` values** unless explicitly requested (and if removing a recipe, keep `isValidBatchList()` / notes lookup resilient against missing IDs).
4. **XSS & Rendering Safety:**
   - Always sanitize any user-supplied text (notes, cook logs, combo labels, search queries) with `escapeHtml()` before inserting into `innerHTML`.
5. **PWA Offline Cache (`sw.js`):**
   - `sw.js` uses **Network-First with Cache Fallback** for same-origin static assets and **never intercepts** cross-origin requests (especially `api.github.com`).
   - Service Worker registers only on `https:`, `localhost`, or `127.0.0.1` (skipped on `file://`).
   - Whenever adding/removing static assets, update `APP_ASSETS` and bump `CACHE_NAME` in `sw.js`.

---

## 3. Repository Structure

| File | Responsibility |
| :--- | :--- |
| `index.html` | Page layout, 3 views (`#view-generator`, `#view-recipes`, `#view-notes`), 3 modals (`#recipe-modal`, `#sync-modal`, `#backup-modal`), PWA `<head>` tags. |
| `styles.css` | Warm culinary editorial design system (CSS custom properties in `:root`), responsive grids, badge styles, modal & sync UI styles. |
| `recipes.js` | Exposes `window.MEAL_PREP_DATA`: `appliances`, `slots`, `aisleLabels`, `ingredientGroups`, `seasoningCatalog`, and `recipes` (30 curated dishes). |
| `app.js` | Single IIFE containing state, Balanced Combo Generator, US Grocery List aggregator, Dynamic 2-Hour Parallel Timeline, Multi-Facet Filter Engine, Per-Recipe Notes/Cook-Log system, JSON Backup/Import, and GitHub Private Gist auto-sync + merge engine. |
| `manifest.json` | PWA web app manifest (`display: standalone`, icons, theme color `#c6532c`). |
| `sw.js` | Offline Service Worker (Network-First for app shell, pass-through for GitHub API). |
| `icon.svg`, `icon-192.png`, `icon-512.png` | Custom bento app icons (`icon-192.png` is also used for iOS `apple-touch-icon`). |
| `README.md` | Repo summary & live URL. |
| `.gitignore` | Ignores OS junk and exported note backups. |

---

## 4. Data Contracts & Sync Schema

### 4.1 Recipe Schema (`recipes.js`)

Each entry in `window.MEAL_PREP_DATA.recipes` follows:

```js
{
  id: "ip_tomato_beef",            // Unique, stable snake_case ID
  name: "番茄土豆炖牛腩",
  subtitle: "...",
  slot: "ip_main",                 // "ip_main" | "af_main" | "ind_veg" | "af_cold_veg" | "carb"
  category: "main",                // "main" | "veg" | "carb"
  appliance: "instant_pot",        // "instant_pot" | "air_fryer" | "induction" | "microwave_cold"
  proteinGroup: "beef",            // "beef" | "chicken" | "pork" | "seafood" | "tofu" | "none"
  veggieKeys: ["tomato", "potato"],// Used by combo generator to avoid duplicate veggies
  spicy: false,
  hasSeafood: false,
  prepTimeMin: 12,
  cookTimeMin: 35,
  servings: "约 3 盒主菜量",
  shelfLifeDays: 4,
  eatPriority: "late",             // "early" (Days 1-2) | "late" (Days 3-4) | "any"
  reheatScore: 5,                  // 1-5
  difficulty: "新手零翻车",
  tags: ["高蛋白", "下饭神器"],
  ingredients: [
    {
      id: "beef_chuck",            // MUST exist in ingredientGroups[*].items
      name: "牛腩 / 牛肩肉块",
      en: "Beef Chuck Roast / Stew Meat", // Required US grocery English name
      amount: "500g (约 1.1 lb)",
      aisle: "protein",            // "protein" | "produce" | "tofu_grain" | "pantry"
      usTip: "..."                 // Optional US supermarket tip
    }
  ],
  seasonings: [
    {
      id: "soy_sauce",             // MUST exist in seasoningCatalog
      name: "生抽",
      amount: "2 大勺 (2 tbsp)"
    }
  ],
  steps: ["..."],                  // Include °F (°C) and exact Instant Pot button names
  tips: "...",                     // Beginner pitfall warning (e.g., Instant Pot BURN prevention)
  reheatTip: "..."                 // Microwave reheating guidance
}
```

**Referential Integrity Requirements:**
- Every `ingredient.id` in every recipe MUST be registered in `ingredientGroups[*].items` with a concise, complete English label (`en`).
- Every `seasoning.id` in every recipe MUST be registered in `seasoningCatalog`.
- Every `appliance` and `slot` MUST match keys in `DATA.appliances` and `DATA.slots`.

### 4.2 Persistence & GitHub Private Gist Sync (`app.js`)

**`localStorage` keys (`STORAGE_KEYS`):**
- `mealprep_us_notes_v1` — `{ [recipeId]: { text, rating, tags, logs: [{ id, date, text }], deleted, updatedAt } }`
- `mealprep_us_saved_combos_v1` — `[{ id, createdAt, updatedAt, deleted, mode, label, batches }]`
- `mealprep_us_checked_shop_v1` — `{ items: { [aisle:id]: true }, updatedAt }`
- `mealprep_us_last_combo_v1` — `{ mode, prefs, batches, updatedAt }`
- `mealprep_us_sync_cfg_v1` — `{ token, gistId, username, lastSyncedAt }` *(device-local only, never uploaded)*

**Private Gist Sync (`meal-prep-sync-data.json`):**
- Stored in a **Secret (`public: false`)** GitHub Gist auto-discovered by filename `meal-prep-sync-data.json`.
- **Conflict-safe merge (`mergeSyncPayloads(local, remote)`):**
  - Notes merge per `recipeId` by `updatedAt`; deletions use tombstones (`deleted: true`) so deletes propagate across devices instead of resurrecting.
  - Saved combos merge per `combo.id` by `updatedAt`, also using tombstones.
  - `lastCombo` and `checkedShop` use newer `updatedAt` wins. Fresh-device boot combos intentionally use `updatedAt: ""` (`markTimestamp: false`) so real synced combos from another device win on first connection.
  - Sync always runs **pull → merge → conditional PATCH** (no unnecessary `PATCH` when remote already matches merged state).
- If you add a new user-persisted feature that should sync across Phone and PC:
  1. Include it in `buildLocalSyncPayload()`, `mergeSyncPayloads()`, and `applyMergedSyncPayload()` in `app.js`.
  2. Default gracefully when syncing with an older remote JSON that does not yet have the new field.
  3. Call `scheduleAutoSync()` after local mutations.

---

## 5. Verification Checklist Before Deploying

Run these checks from the project root before pushing changes:

### 5.1 JS Syntax & Recipe Data Integrity
```powershell
node --check recipes.js && node --check app.js && node --check sw.js
```

```powershell
node -e "
const fs = require('fs'), vm = require('vm');
const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync('recipes.js', 'utf8'), ctx);
const D = ctx.window.MEAL_PREP_DATA;
const ingIds = new Set(D.ingredientGroups.flatMap(g => g.items.map(i => i.id)));
const seaIds = new Set(D.seasoningCatalog.map(s => s.id));
const ids = new Set(), errs = [];
for (const r of D.recipes) {
  if (ids.has(r.id)) errs.push('Duplicate recipe id: ' + r.id);
  ids.add(r.id);
  if (!D.appliances[r.appliance]) errs.push('Invalid appliance: ' + r.id);
  if (!D.slots[r.slot]) errs.push('Invalid slot: ' + r.id);
  for (const i of r.ingredients) {
    if (!ingIds.has(i.id)) errs.push('Missing ingredient catalog id: ' + i.id + ' (' + r.id + ')');
    if (!i.en || !i.en.trim()) errs.push('Missing English name: ' + i.id + ' (' + r.id + ')');
  }
  for (const s of r.seasonings) {
    if (!seaIds.has(s.id)) errs.push('Missing seasoning catalog id: ' + s.id + ' (' + r.id + ')');
  }
}
if (errs.length) { console.error(errs); process.exit(1); }
console.log('OK:', D.recipes.length, 'recipes validated');
"
```

### 5.2 Local Visual Preview
```powershell
python -m http.server 18423 --bind 127.0.0.1
```
Then open `http://127.0.0.1:18423/index.html` (avoid port `8765` on this machine, as AnkiConnect may occupy it) and verify:
- Zero browser console or network errors.
- Random combo generator (Single & Week mode, lock/swap, shopping list, parallel timeline).
- Ingredient & seasoning filters (AND/OR mode + Chinese/English search).
- Recipe modal, notes persistence across reload, and mobile viewport layout.
- If `mergeSyncPayloads` was modified, test `window.__MEAL_PREP_SYNC_MERGE__` for cross-device merge and tombstone behavior.

---

## 6. Deployment to GitHub Pages

- Pushing to `ry-xx/meal-prep` (`main` branch) automatically triggers the `pages-build-deployment` workflow and updates https://ry-xx.github.io/meal-prep/ within ~30–60 seconds.
- Verify live deployment via `gh api repos/ry-xx/meal-prep/pages --jq .status` (expects `"built"`) or `curl -sI https://ry-xx.github.io/meal-prep/`.
- Remember to update `README.md` or `AGENTS.md` if you add major new features, views, or storage keys.
