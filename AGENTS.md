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
- **Dietary Preferences:** **Does NOT eat Brussels sprouts (不吃抱子甘蓝) or fish (基本不吃鱼，尤其巴沙鱼/龙利鱼柳; shrimp/shellfish is fine)**; avoid delicate leafy greens for 3–4 day reheating; schedule shrimp/tofu (`eatPriority: "early"`) for Days 1–2 and stews/braises (`eatPriority: "late"`) for Days 3–4.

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
| `index.html` | Page layout, 3 views (`#view-generator`, `#view-recipes`, `#view-notes`), dialogs (`#recipe-modal`, `#picker-modal`, `#onhand-modal`, `#sync-modal`, `#backup-modal`), full-screen `#cook-modal`, `#timer-dock`, PWA `<head>` tags. |
| `styles.css` | Warm culinary editorial design system (CSS custom properties in `:root`), responsive grids, badge styles, modal & sync UI styles. |
| `recipes.js` | Exposes `window.MEAL_PREP_DATA`: `appliances`, `slots`, `aisleLabels`, `ingredientGroups`, `seasoningCatalog`, and `recipes` (30 curated dishes). |
| `app.js` | Single IIFE containing state, dialog layers, Balanced Combo Generator (weighted by ratings / recent cooking / on-hand ingredients) with undo, US Grocery List aggregator, parallel schedule simulation, cook mode & kitchen timers, Multi-Facet Filter Engine, Per-Recipe Notes/Cook-Log system, JSON Backup/Import, and GitHub Private Gist auto-sync + merge engine. |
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
  cookTimeMin: 35,                 // Instant Pot mains: pressure + release, WITHOUT heat-up (the scheduler adds 8 min).
                                   // Instant Pot rice: everything included.
  marinateMin: 15,                 // Optional, air-fryer mains: unattended marinating after prep
  stovePrep: { label: "牛肉冷水下锅焯水", min: 10 }, // Optional, Instant Pot mains: blanching / boiling eggs on the induction cooktop first
  soak: { label: "干腐竹掰段，温水泡软", min: 20 },   // Optional, Instant Pot mains: soaking before cooking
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
      amount: "500g (约 1.1 lb)",  // Must start with a number (or 半) + g / ml / 个 / 根 / 包 / 袋 / 罐 / 盒 / 量杯, so the shopping list can add it up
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
- Every raw meat / seafood item in `ingredientGroups` MUST have `rawFridgeDays` (USDA low end: poultry, ground meat, stew meat, seafood = 2; whole cuts = 3). Week mode tells the user to freeze anything below 3 that is meant for the Wednesday batch.
- Pantry-stable dry ingredients that should be toggleable as `家里常备` belong in `DRY_GOODS` in `app.js` (currently `white_rice`, `quinoa`, `brown_rice`, `yuba`).

**Schedule (`buildTasks()` / `simulateTasks()`):** the timeline and the "约 N 分钟" label both come from one simulation of one cook plus four appliances. Never hard-code times in the timeline; change recipe data or task rules instead. All current combos finish within 120 minutes.

### 4.2 Persistence & GitHub Private Gist Sync (`app.js`)

**`localStorage` keys (`STORAGE_KEYS`):**
- `mealprep_us_notes_v1` — `{ [recipeId]: { text, textAt, rating, ratingAt, tags, tagsAt, logs: [{ id, date, text }], deletedLogs: { [logId]: deletedAt }, deleted, updatedAt } }` *(older notes may lack the `*At` / `deletedLogs` fields; always read through `normalizeNote()`, which falls back to `updatedAt`)*
- `mealprep_us_saved_combos_v1` — `[{ id, createdAt, updatedAt, deleted, mode, label, batches }]`
- `mealprep_us_checked_shop_v1` — 已买: `{ items: { [aisle:id]: [recipeIds it was bought for] }, updatedAt }`. An item counts as bought only while every dish that needs it is in that list, so new combos never inherit old ticks. Legacy `true` values are converted by `upgradeOldChecks()`.
- `mealprep_us_pantry_v1` — 家里常备: `{ [id]: { on, at } }`, survives new combos
- `mealprep_us_on_hand_v1` — 冰箱里要先用掉的: `{ [ingredientId]: { on, at } }`
- `mealprep_us_last_combo_v1` — `{ mode, prefs, batches, locks, updatedAt }`
- `mealprep_us_sync_cfg_v1` — `{ token, gistId, username, lastSyncedAt }` *(device-local only, never uploaded)*
- `mealprep_us_undo_v1`, `mealprep_us_timeline_v1`, `mealprep_us_timers_v1`, `mealprep_us_ui_v1` — undo stack (last 10), timeline ticks, running timers, last phone tab *(device-local only, never uploaded)*

**Private Gist Sync (`meal-prep-sync-data.json`):**
- Stored in a **Secret (`public: false`)** GitHub Gist auto-discovered by filename `meal-prep-sync-data.json`.
- **Conflict-safe merge (`mergeSyncPayloads(local, remote, { lastSyncedAt })`):**
  - Notes merge **per field, never as a whole object** (`mergeNote()`): `text` / `rating` / `tags` each use their own `*At` timestamp (newer wins); `logs` are a union by `log.id` minus `deletedLogs`; `deleted` is derived from the merged note being empty.
  - If both devices changed the same note's `text` since this device's `lastSyncedAt` (or it has never synced), both versions are kept, separated by `—— 另一台设备上的版本 ——`.
  - `updateRecipeNote()` must stay a no-op when nothing changed. Bumping timestamps on focus/blur lets an empty or stale note overwrite a real one.
  - Syncing never rebuilds an open recipe modal (`refreshModalNoteUI()` + `renderModalActions()` update in place), and a merge is postponed while the user is typing in the note textarea.
  - `pantry` and `onHand` merge per id by `at` (`mergeFlags()`).
  - Saved combos merge per `combo.id` by `updatedAt`, also using tombstones.
  - `lastCombo` and `checkedShop` use newer `updatedAt` wins. Fresh-device boot combos intentionally use `updatedAt: ""` (`markTimestamp: false`) so real synced combos from another device win on first connection.
  - Sync always runs **pull → merge → conditional PATCH** (no unnecessary `PATCH` when remote already matches merged state).
- **Backup import** only fills gaps: it never overwrites existing text/rating/tags, and it can restore notes, logs and combos that were deleted after the backup was made.
- If you add a new user-persisted feature that should sync across Phone and PC:
  1. Include it in `buildLocalSyncPayload()`, `mergeSyncPayloads()`, and `applyMergedSyncPayload()` in `app.js`.
  2. Default gracefully when syncing with an older remote JSON that does not yet have the new field.
  3. Call `scheduleAutoSync()` after local mutations.

### 4.3 UI Conventions

- **Dialogs** open with `openLayer(id)` and close with `closeLayers()`. Each one is a browser-history entry, so the phone's back button closes the top dialog. Never toggle a dialog's `hidden` class directly; to act after closing, pass a callback to `closeLayers(n, then)`. `openLayer()` ignores duplicate open calls and `closeLayers()` ignores re-entrant calls while `history.go()` is in flight.
- **Combo changes** call `rememberCombo()` first and `commitCombo()` after, so every change can be undone. Changing a preference replaces only conflicting, unlocked dishes; switching 单次 / 整周 keeps the first batch.
- **Phone layout (≤ 640px):** navigation is a fixed bottom bar, and the home view is split into 搭配 / 采购 / 时间轴 through `#view-generator[data-pane]`. Keep `backdrop-filter: none` on `.site-header` under `≤ 640px` (otherwise `backdrop-filter` traps the fixed bottom `.main-nav` inside the top header), and avoid `transition: all` on responsive nav/buttons so crossing the 640px breakpoint does not animate layout properties. Use `.wide-only` for text that phones should drop. Touch targets are at least 40px, text inputs at least 16px (smaller ones make iOS zoom).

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
const amtRe = /^(半|\d+(?:\.\d+)?)(?:\s*[–-]\s*(\d+(?:\.\d+)?))?\s*(量杯|g|ml|个|根|包|袋|罐|盒)/;
const ids = new Set(), errs = [];
for (const item of D.ingredientGroups[0].items) {
  if (item.id !== 'eggs' && typeof item.rawFridgeDays !== 'number') {
    errs.push('Missing rawFridgeDays on protein: ' + item.id);
  }
}
for (const r of D.recipes) {
  if (ids.has(r.id)) errs.push('Duplicate recipe id: ' + r.id);
  ids.add(r.id);
  if (!D.appliances[r.appliance]) errs.push('Invalid appliance: ' + r.id);
  if (!D.slots[r.slot]) errs.push('Invalid slot: ' + r.id);
  for (const i of r.ingredients) {
    if (!ingIds.has(i.id)) errs.push('Missing ingredient catalog id: ' + i.id + ' (' + r.id + ')');
    if (!i.en || !i.en.trim()) errs.push('Missing English name: ' + i.id + ' (' + r.id + ')');
    if (!amtRe.test(i.amount.trim())) errs.push('Unparseable amount: ' + i.amount + ' (' + r.id + ':' + i.id + ')');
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
- Random combo generator (Single & Week mode, lock/pick/swap/undo, on-hand ingredients, shopping list, parallel timeline).
- Cook mode: step navigation, two timers at once, back button, rating and log on the last page.
- Ingredient & seasoning filters (AND/OR mode + Chinese/English search).
- Recipe modal, notes persistence across reload, and mobile viewport layout.
- If `mergeSyncPayloads` was modified, test `window.__MEAL_PREP_SYNC_MERGE__` for cross-device merge and tombstone behavior.

---

## 6. Deployment to GitHub Pages

- The workspace is a Git checkout tracking `origin/main` (`https://github.com/ry-xx/meal-prep.git`). Pushing to `main` automatically triggers the `pages-build-deployment` workflow and updates https://ry-xx.github.io/meal-prep/ within ~30–60 seconds.
- Verify live deployment via `gh api repos/ry-xx/meal-prep/pages --jq .status` (expects `"built"`) or `curl -sI https://ry-xx.github.io/meal-prep/`.
- Remember to update `README.md` or `AGENTS.md` if you add major new features, views, or storage keys.
