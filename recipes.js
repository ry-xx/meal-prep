// 30 US-Supermarket-Friendly Chinese Meal-Prep Recipes
// Tailored for: Instant Pot + Air Fryer + Induction Cooktop + Microwave
// Every ingredient includes accurate US grocery English names & practical shopping tips.

window.MEAL_PREP_DATA = {
  appliances: {
    instant_pot: { id: "instant_pot", label: "Instant Pot", short: "IP 高压锅", icon: "🍲", colorClass: "badge-ip" },
    air_fryer: { id: "air_fryer", label: "空气炸锅", short: "空气炸锅", icon: "🔥", colorClass: "badge-af" },
    induction: { id: "induction", label: "电磁炉", short: "电磁炉", icon: "🍳", colorClass: "badge-ind" },
    microwave_cold: { id: "microwave_cold", label: "微波 / 免煮", short: "免煮/微波", icon: "🥗", colorClass: "badge-cold" }
  },

  slots: {
    ip_main: { id: "ip_main", label: "Instant Pot 炖卤主菜", role: "主菜 · 托管炖煮", category: "main" },
    af_main: { id: "af_main", label: "空气炸锅烤主菜", role: "主菜 · 高蛋白烤制", category: "main" },
    ind_veg: { id: "ind_veg", label: "电磁炉耐放蔬菜", role: "蔬菜 · 10分钟快手", category: "veg" },
    af_cold_veg: { id: "af_cold_veg", label: "烤菜 / 免煮爽口菜", role: "蔬菜 · 零灶台占用", category: "veg" },
    carb: { id: "carb", label: "优质主食", role: "主食 · 稳血糖碳水", category: "carb" }
  },

  aisleLabels: {
    protein: "🥩 肉蛋海鲜 Meat & Seafood",
    produce: "🥦 蔬菜菌菇 Produce",
    tofu_grain: "🌾 豆制品与主食 Tofu & Grains",
    pantry: "🧂 调料与干货 Pantry & Seasonings"
  },

  // Canonical ingredient catalog for clean filtering (grouped for UI)
  // rawFridgeDays: how long it is safe raw in the fridge (USDA low end: poultry / ground / stew meat /
  // seafood 1-2 days, whole cuts 3-5). Week mode uses it to flag what to freeze for the Wednesday batch.
  ingredientGroups: [
    {
      group: "肉蛋海鲜 Meat & Seafood",
      items: [
        { id: "chicken_thigh", name: "去骨鸡腿肉", en: "Boneless Chicken Thighs", rawFridgeDays: 2 },
        { id: "beef_chuck", name: "牛腩 / 牛肩肉", en: "Beef Chuck", rawFridgeDays: 2 },
        { id: "ground_beef", name: "瘦牛肉末", en: "Ground Beef", rawFridgeDays: 2 },
        { id: "steak_cubes", name: "牛排肉块", en: "Sirloin Steak", rawFridgeDays: 3 },
        { id: "pork_shoulder", name: "猪梅花肉", en: "Pork Shoulder", rawFridgeDays: 3 },
        { id: "pork_tenderloin", name: "猪里脊", en: "Pork Tenderloin", rawFridgeDays: 3 },
        { id: "ground_pork", name: "瘦猪肉末", en: "Ground Pork", rawFridgeDays: 2 },
        { id: "shrimp", name: "去壳大虾仁", en: "Peeled Shrimp", rawFridgeDays: 2 },
        { id: "eggs", name: "鸡蛋", en: "Eggs" }
      ]
    },
    {
      group: "蔬菜菌菇 Produce",
      items: [
        { id: "tomato", name: "番茄 / 罐装番茄", en: "Tomatoes" },
        { id: "potato", name: "黄心土豆", en: "Yukon Potatoes" },
        { id: "carrot", name: "胡萝卜", en: "Carrots" },
        { id: "onion", name: "洋葱", en: "Onion" },
        { id: "daikon", name: "白萝卜", en: "Daikon Radish" },
        { id: "broccoli", name: "西兰花", en: "Broccoli" },
        { id: "cauliflower", name: "花菜", en: "Cauliflower" },
        { id: "shiitake", name: "香菇", en: "Shiitake" },
        { id: "cremini", name: "口蘑 / 白蘑菇", en: "Cremini Mushrooms" },
        { id: "king_oyster", name: "杏鲍菇", en: "King Oyster" },
        { id: "bell_pepper", name: "彩椒", en: "Bell Peppers" },
        { id: "green_beans", name: "四季豆", en: "Green Beans" },
        { id: "snow_peas", name: "荷兰豆", en: "Snow Peas" },
        { id: "zucchini", name: "西葫芦", en: "Zucchini" },
        { id: "brussels_asparagus", name: "芦笋", en: "Asparagus" },
        { id: "cherry_tomato", name: "圣女果", en: "Cherry Tomatoes" },
        { id: "mini_cucumber", name: "水果黄瓜", en: "Persian Cucumbers" },
        { id: "corn", name: "甜玉米 / 玉米粒", en: "Sweet Corn" },
        { id: "chestnut", name: "熟板栗仁", en: "Chestnuts" }
      ]
    },
    {
      group: "豆制品与主食 Tofu & Grains",
      items: [
        { id: "firm_tofu", name: "老豆腐", en: "Extra-Firm Tofu" },
        { id: "pressed_tofu", name: "五香豆干", en: "Pressed Tofu" },
        { id: "yuba", name: "腐竹", en: "Beancurd Sticks" },
        { id: "edamame", name: "即食毛豆仁", en: "Shelled Edamame" },
        { id: "white_rice", name: "大米", en: "White Rice" },
        { id: "quinoa", name: "藜麦", en: "Quinoa" },
        { id: "brown_rice", name: "糙米 / 燕麦米", en: "Brown Rice / Oats" },
        { id: "sweet_potato", name: "红薯 / 紫薯", en: "Sweet Potato" },
        { id: "kabocha", name: "贝贝南瓜", en: "Kabocha Squash" }
      ]
    }
  ],

  seasoningCatalog: [
    { id: "soy_sauce", name: "生抽", en: "Light Soy Sauce" },
    { id: "dark_soy", name: "老抽", en: "Dark Soy Sauce" },
    { id: "oyster_sauce", name: "蚝油", en: "Oyster Sauce" },
    { id: "cooking_wine", name: "料酒", en: "Shaoxing Wine" },
    { id: "garlic", name: "蒜 / 蒜粉", en: "Garlic" },
    { id: "ginger", name: "生姜", en: "Ginger" },
    { id: "scallion", name: "小葱", en: "Scallions" },
    { id: "black_pepper", name: "黑胡椒", en: "Black Pepper" },
    { id: "curry_block", name: "日式咖喱块", en: "Curry Roux" },
    { id: "braising_pack", name: "卤料包 / 八角桂皮", en: "Braising Spices" },
    { id: "tomato_paste", name: "番茄膏", en: "Tomato Paste" },
    { id: "honey_sugar", name: "蜂蜜 / 冰糖", en: "Honey / Sugar" },
    { id: "cumin", name: "孜然粉", en: "Cumin" },
    { id: "paprika_chili", name: "辣椒粉 / 红椒粉", en: "Paprika / Chili" },
    { id: "cornstarch", name: "玉米淀粉", en: "Cornstarch" },
    { id: "sesame_oil", name: "香油 / 芝麻", en: "Sesame Oil" },
    { id: "olive_oil", name: "橄榄油 / 食用油", en: "Cooking Oil" }
  ],

  recipes: [
    // =========================================================================
    // SLOT A: INSTANT POT 托管主菜 (8 recipes)
    // =========================================================================
    {
      id: "ip_tomato_beef",
      name: "番茄土豆炖牛腩",
      subtitle: "越放越入味的备餐之王，连汤带菜拌饭绝杀",
      slot: "ip_main",
      category: "main",
      appliance: "instant_pot",
      proteinGroup: "beef",
      veggieKeys: ["tomato", "potato", "carrot", "onion"],
      spicy: false,
      hasSeafood: false,
      prepTimeMin: 12,
      cookTimeMin: 35,
      stovePrep: { label: "牛肉冷水下锅焯水", min: 10 },
      servings: "约 3 盒主菜量",
      shelfLifeDays: 4,
      eatPriority: "late",
      reheatScore: 5,
      difficulty: "新手零翻车",
      tags: ["高蛋白", "下饭神器", "第3-4天依然超香"],
      ingredients: [
        { id: "beef_chuck", name: "牛腩 / 牛肩肉块", en: "Beef Chuck Roast / Stew Meat", amount: "500g (约 1.1 lb)", aisle: "protein", usTip: "Costco / Trader Joe's 买 Chuck Roast 自己切块更嫩" },
        { id: "tomato", name: "大番茄（或1罐切丁番茄）", en: "Roma Tomatoes or Canned Diced Tomatoes", amount: "3 个 (或 1 罐 14.5oz)", aisle: "produce", usTip: "美国普通番茄味淡，配 1 罐 Diced Tomatoes 更浓郁" },
        { id: "potato", name: "黄心土豆", en: "Yukon Gold Potatoes", amount: "2 个中等", aisle: "produce", usTip: "选 Yukon Gold，高压不易炖成泥" },
        { id: "carrot", name: "胡萝卜", en: "Carrots", amount: "1 根", aisle: "produce" },
        { id: "onion", name: "黄洋葱", en: "Yellow Onion", amount: "半个", aisle: "produce" }
      ],
      seasonings: [
        { id: "soy_sauce", name: "生抽", amount: "2 大勺 (2 tbsp)" },
        { id: "oyster_sauce", name: "蚝油", amount: "1 大勺 (1 tbsp)" },
        { id: "cooking_wine", name: "料酒", amount: "1 大勺（焯水用）" },
        { id: "tomato_paste", name: "番茄膏", amount: "2 大勺（可选，强烈推荐）" },
        { id: "ginger", name: "生姜", amount: "3–4 片" },
        { id: "scallion", name: "小葱", amount: "2 根" },
        { id: "honey_sugar", name: "冰糖或白糖", amount: "1 小勺（中和酸味）" }
      ],
      steps: [
        "牛肉切 3cm 见方大块，冷水放电磁炉锅中加料酒、姜片，大火煮开撇净浮沫，煮 3 分钟捞出用温水冲净。",
        "土豆切 4–5cm 大块（切大点才不会化），胡萝卜切滚刀块，洋葱和番茄切块。",
        "Instant Pot 内胆底层先倒入 150ml 清水、生抽、蚝油、半小勺盐和糖，接着铺入洋葱、牛肉、胡萝卜、土豆。",
        "最后把番茄块和番茄膏铺在【最顶层】，千万不要搅到底部（防糊底报 BURN）。",
        "盖盖锁阀，按 Pressure Cook (High) 25 分钟，结束后 Natural Release（自然泄压）10 分钟，再手动放气开盖。",
        "开盖搅匀尝一下咸淡；如果汤汁偏多，按 Sauté 大火收汁 3 分钟即可。"
      ],
      tips: "⚠️ 防 BURN 秘诀：番茄膏/浓番茄酱一定铺在最上面不搅拌，等压完开盖再拌匀！",
      reheatTip: "微波炉高火 2.5–3 分钟，盖子留一条缝；番茄汤汁加热后拌杂粮饭超级润，不会干。"
    },
    {
      id: "ip_japanese_curry",
      name: "日式咖喱鸡腿肉",
      subtitle: "全靠咖喱块兜底的零失误菜，新手自信心神器",
      slot: "ip_main",
      category: "main",
      appliance: "instant_pot",
      proteinGroup: "chicken",
      veggieKeys: ["potato", "carrot", "onion"],
      spicy: false,
      hasSeafood: false,
      prepTimeMin: 10,
      cookTimeMin: 20,
      servings: "约 3 盒主菜量",
      shelfLifeDays: 4,
      eatPriority: "late",
      reheatScore: 5,
      difficulty: "零失败",
      tags: ["极速托管", "零调味难度", "拌饭绝配"],
      ingredients: [
        { id: "chicken_thigh", name: "去骨去皮鸡腿肉", en: "Boneless Skinless Chicken Thighs", amount: "500g (约 1.1 lb)", aisle: "protein", usTip: "比鸡胸肉嫩得多，复热完全不柴" },
        { id: "potato", name: "黄心土豆", en: "Yukon Gold Potatoes", amount: "2 个中等", aisle: "produce" },
        { id: "carrot", name: "胡萝卜", en: "Carrots", amount: "1 根", aisle: "produce" },
        { id: "onion", name: "黄洋葱", en: "Yellow Onion", amount: "半个", aisle: "produce" }
      ],
      seasonings: [
        { id: "curry_block", name: "日式咖喱块（如 Golden Curry / Vermont）", amount: "半盒（3–4 小块）" },
        { id: "olive_oil", name: "食用油", amount: "1 大勺" },
        { id: "black_pepper", name: "黑胡椒", amount: "少许" }
      ],
      steps: [
        "鸡腿肉切一口大小的块，土豆、胡萝卜切大块，洋葱切条。",
        "Instant Pot 按 Sauté，放 1 勺油把洋葱和鸡腿肉翻炒 2 分钟至表面变白，按 Cancel 关掉 Sauté。",
        "放入土豆和胡萝卜，倒入清水至刚好没过食材 2/3（约 400ml）。",
        "盖盖按 Pressure Cook (High) 10 分钟 + Natural Release 5 分钟后放气开盖。",
        "【关火状态】下放入 3–4 块咖喱块，静置 1 分钟后搅拌至完全融化；再按 Sauté 小火边搅边煮 2 分钟至浓稠即可。"
      ],
      tips: "⚠️ 绝对不要把咖喱块放进去高压！淀粉类浓酱高压 100% 糊底报 BURN，一定等压完开盖再放。",
      reheatTip: "冷藏后咖喱会变稠，微波加热前在表面滴 1–2 勺清水，高火 2.5 分钟立刻恢复顺滑。"
    },
    {
      id: "ip_five_spice_braise",
      name: "一锅万能五香卤味（鸡腿+卤蛋+豆干+白萝卜）",
      subtitle: "一次搞定 4 种高蛋白食材，冷吃热吃都绝绝子",
      slot: "ip_main",
      category: "main",
      appliance: "instant_pot",
      proteinGroup: "chicken",
      veggieKeys: ["daikon"],
      spicy: false,
      hasSeafood: false,
      prepTimeMin: 10,
      cookTimeMin: 25,
      stovePrep: { label: "煮鸡蛋，鸡腿肉焯水", min: 15 },
      servings: "约 3–4 盒主菜量",
      shelfLifeDays: 4,
      eatPriority: "late",
      reheatScore: 5,
      difficulty: "新手零翻车",
      tags: ["超高蛋白", "冷热双吃", "一锅多菜"],
      ingredients: [
        { id: "chicken_thigh", name: "去骨鸡腿肉（或鸡翅根）", en: "Boneless Chicken Thighs or Drumsticks", amount: "450g (约 1 lb)", aisle: "protein" },
        { id: "eggs", name: "鸡蛋（先煮熟剥壳）", en: "Large Eggs (Hard-Boiled & Peeled)", amount: "4–6 个", aisle: "protein", usTip: "电磁炉水开煮 8 分钟过冷水最好剥壳" },
        { id: "pressed_tofu", name: "五香豆干", en: "Five-Spice Pressed Tofu", amount: "1 包 (约 200g)", aisle: "tofu_grain", usTip: "H Mart / 99 Ranch 冷藏豆腐区常备" },
        { id: "daikon", name: "白萝卜", en: "Daikon Radish", amount: "半根", aisle: "produce" }
      ],
      seasonings: [
        { id: "braising_pack", name: "卤料包（或八角2颗+桂皮1段+香叶2片）", amount: "1 小包" },
        { id: "soy_sauce", name: "生抽", amount: "3 大勺" },
        { id: "dark_soy", name: "老抽", amount: "1 大勺（上色）" },
        { id: "cooking_wine", name: "料酒", amount: "2 大勺" },
        { id: "honey_sugar", name: "冰糖", amount: "1 大勺" },
        { id: "ginger", name: "生姜", amount: "4 片" },
        { id: "scallion", name: "小葱", amount: "2 根" }
      ],
      steps: [
        "电磁炉顺手煮 4–6 个水煮蛋（沸水 8 分钟捞出泡冷水剥壳）；鸡腿肉冷水焯水 2 分钟洗净。",
        "白萝卜去皮切厚块，五香豆干切三角形或厚片，熟鸡蛋表面划两刀更入味。",
        "所有食材放进 Instant Pot，加入卤料包、葱姜、生抽、老抽、料酒、冰糖和半小勺盐，加清水至刚没过食材 2/3。",
        "按 Pressure Cook (High) 12 分钟 + Natural Release 10 分钟。",
        "开盖后让食材在卤汁里多泡 15 分钟再捞出分装，更入味！（剩的卤汁可以过滤冷冻，下次继续用）"
      ],
      tips: "白萝卜吸满卤汁后非常解腻，卤蛋和豆干是上班/健身随时加餐的超级蛋白质。",
      reheatTip: "鸡腿和萝卜淋两勺卤汁微波 2 分钟即可；卤蛋建议切半再微波，避免整蛋爆开！"
    },
    {
      id: "ip_daikon_beef",
      name: "红烧白萝卜炖牛腩",
      subtitle: "中式经典家常硬菜，萝卜软甜牛肉脱骨",
      slot: "ip_main",
      category: "main",
      appliance: "instant_pot",
      proteinGroup: "beef",
      veggieKeys: ["daikon"],
      spicy: false,
      hasSeafood: false,
      prepTimeMin: 10,
      cookTimeMin: 35,
      stovePrep: { label: "牛肉冷水下锅焯水", min: 10 },
      servings: "约 3 盒主菜量",
      shelfLifeDays: 4,
      eatPriority: "late",
      reheatScore: 5,
      difficulty: "新手零翻车",
      tags: ["经典中餐", "暖胃", "耐放"],
      ingredients: [
        { id: "beef_chuck", name: "牛腩 / 牛肩肉块", en: "Beef Chuck Roast / Stew Meat", amount: "500g (约 1.1 lb)", aisle: "protein" },
        { id: "daikon", name: "白萝卜", en: "Daikon Radish", amount: "1 根中等 (约 450g)", aisle: "produce", usTip: "亚超或 Whole Foods / Kroger 都有卖 Daikon" }
      ],
      seasonings: [
        { id: "soy_sauce", name: "生抽", amount: "2.5 大勺" },
        { id: "dark_soy", name: "老抽", amount: "1 大勺" },
        { id: "oyster_sauce", name: "蚝油", amount: "1 大勺" },
        { id: "cooking_wine", name: "料酒", amount: "2 大勺" },
        { id: "braising_pack", name: "八角 + 香叶（或卤料包）", amount: "2 颗八角 + 2 片香叶" },
        { id: "ginger", name: "生姜", amount: "4 片" },
        { id: "scallion", name: "小葱", amount: "2 根" },
        { id: "honey_sugar", name: "冰糖", amount: "1 小勺" }
      ],
      steps: [
        "牛肉切块，冷水下电磁炉锅加料酒、姜片焯水 3 分钟，捞出温水冲净。",
        "白萝卜去皮切 4cm 大块（不用太小，炖出来口感才饱满）。",
        "Instant Pot 内加入焯好的牛肉、萝卜块、全部调料、香料和 250ml 清水（萝卜会出水，水不要太多）。",
        "按 Pressure Cook (High) 25 分钟 + Natural Release 10 分钟。",
        "开盖挑出八角葱姜，若汤多按 Sauté 大火收汁 3–5 分钟至汤汁油亮挂肉。"
      ],
      tips: "白萝卜自带大量水分，锅里水放到食材一半高度就足够，不要加太满。",
      reheatTip: "带一点原汤装盒，微波高火 2.5 分钟，萝卜热透后超级多汁。"
    },
    {
      id: "ip_shiitake_chestnut_chicken",
      name: "香菇板栗焖鸡腿",
      subtitle: "粉糯板栗吸饱香菇鸡汁，咸甜微鲜超治愈",
      slot: "ip_main",
      category: "main",
      appliance: "instant_pot",
      proteinGroup: "chicken",
      veggieKeys: ["shiitake"],
      spicy: false,
      hasSeafood: false,
      prepTimeMin: 10,
      cookTimeMin: 20,
      servings: "约 3 盒主菜量",
      shelfLifeDays: 4,
      eatPriority: "late",
      reheatScore: 5,
      difficulty: "新手零翻车",
      tags: ["咸甜下饭", "零剥壳", "低脂高蛋白"],
      ingredients: [
        { id: "chicken_thigh", name: "去骨鸡腿肉", en: "Boneless Skinless Chicken Thighs", amount: "500g (约 1.1 lb)", aisle: "protein" },
        { id: "shiitake", name: "鲜香菇（或干香菇泡发）", en: "Fresh or Dried Shiitake Mushrooms", amount: "200g (约 8–10 朵)", aisle: "produce", usTip: "Trader Joe's / Costco / 亚超都常有鲜香菇" },
        { id: "chestnut", name: "即食熟板栗仁", en: "Roasted Shelled Chestnuts", amount: "1 袋 (约 150g)", aisle: "produce", usTip: "Costco / Trader Joe's / 亚超的袋装剥好熟板栗，超省事！" }
      ],
      seasonings: [
        { id: "soy_sauce", name: "生抽", amount: "2.5 大勺" },
        { id: "dark_soy", name: "老抽", amount: "0.5 大勺" },
        { id: "oyster_sauce", name: "蚝油", amount: "1 大勺" },
        { id: "cooking_wine", name: "料酒", amount: "1 大勺" },
        { id: "ginger", name: "生姜", amount: "4 片" },
        { id: "garlic", name: "蒜瓣", amount: "4 瓣" },
        { id: "honey_sugar", name: "冰糖", amount: "1 小勺" },
        { id: "olive_oil", name: "食用油", amount: "1 大勺" }
      ],
      steps: [
        "鸡腿肉切块，加 1 勺生抽和 1 勺料酒抓匀腌 5 分钟；鲜香菇洗净切半或改十字花刀。",
        "Instant Pot 按 Sauté 放 1 勺油，下姜片、蒜瓣和鸡腿肉翻炒 2 分钟至变色，按 Cancel 关掉 Sauté。",
        "加入香菇、熟板栗仁、剩余生抽、老抽、蚝油、冰糖和 150ml 清水（若用干香菇，用泡香菇的水更鲜）。",
        "盖盖按 Pressure Cook (High) 10 分钟 + Natural Release 5 分钟后放气开盖。",
        "按 Sauté 大火收汁 2–3 分钟，让酱汁包裹在鸡肉和板栗上即可出锅。"
      ],
      tips: "用现成剥好的熟板栗仁直接省掉 30 分钟剥栗子时间，而且自带清甜，压 10 分钟不会碎。",
      reheatTip: "微波 2 分钟即可，板栗复热后依旧粉糯不硬。"
    },
    {
      id: "ip_yuba_pork",
      name: "香菇腐竹焖猪梅花肉",
      subtitle: "腐竹吸饱肉汁比肉还香，浓油赤酱拌饭一流",
      slot: "ip_main",
      category: "main",
      appliance: "instant_pot",
      proteinGroup: "pork",
      veggieKeys: ["shiitake", "carrot"],
      spicy: false,
      hasSeafood: false,
      prepTimeMin: 12,
      cookTimeMin: 28,
      stovePrep: { label: "猪肉冷水下锅焯水", min: 8 },
      soak: { label: "干腐竹掰段，温水泡软", min: 20 },
      servings: "约 3 盒主菜量",
      shelfLifeDays: 4,
      eatPriority: "late",
      reheatScore: 5,
      difficulty: "新手零翻车",
      tags: ["动植物双蛋白", "酱香下饭", "耐复热"],
      ingredients: [
        { id: "pork_shoulder", name: "猪梅花肉", en: "Pork Shoulder / Pork Butt", amount: "450g (约 1 lb)", aisle: "protein", usTip: "美国超市选 Boneless Pork Shoulder / Country-Style Pork Ribs，带少许油花炖着不柴" },
        { id: "yuba", name: "干腐竹（提前温水泡发）", en: "Dried Beancurd Sticks (Yuba)", amount: "80g 干重（泡发后一大碗）", aisle: "tofu_grain", usTip: "亚超干货区常备，没买到可用切块老豆腐代替" },
        { id: "shiitake", name: "鲜香菇", en: "Shiitake Mushrooms", amount: "150g", aisle: "produce" },
        { id: "carrot", name: "胡萝卜", en: "Carrots", amount: "1 根", aisle: "produce" }
      ],
      seasonings: [
        { id: "soy_sauce", name: "生抽", amount: "2.5 大勺" },
        { id: "dark_soy", name: "老抽", amount: "1 大勺" },
        { id: "oyster_sauce", name: "蚝油", amount: "1 大勺" },
        { id: "cooking_wine", name: "料酒", amount: "1.5 大勺" },
        { id: "ginger", name: "生姜", amount: "4 片" },
        { id: "garlic", name: "蒜瓣", amount: "3 瓣" },
        { id: "honey_sugar", name: "冰糖", amount: "1 小勺" }
      ],
      steps: [
        "备菜前先把干腐竹掰段，用温水加一撮盐泡 20 分钟至完全变软（无硬芯）。",
        "猪梅花肉切 3cm 块，冷水下电磁炉焯水 2 分钟捞出洗净；香菇、胡萝卜切块。",
        "Instant Pot 放入猪肉、香菇、胡萝卜、全部调料和 220ml 清水，把泡好的腐竹铺在最上层。",
        "按 Pressure Cook (High) 15 分钟 + Natural Release 10 分钟。",
        "开盖搅匀，若汤多按 Sauté 收汁 2 分钟即可。"
      ],
      tips: "腐竹放最上层不容易炖烂，还能吸收满满汤汁，每一口都爆汁。",
      reheatTip: "带少许汤汁装盒，微波高火 2.5 分钟，腐竹依旧柔韧多汁。"
    },
    {
      id: "ip_taiwanese_lurou",
      name: "低脂版台式香菇卤肉（配卤蛋）",
      subtitle: "用瘦肉末替代五花肉，解馋不腻的超级下饭神器",
      slot: "ip_main",
      category: "main",
      appliance: "instant_pot",
      proteinGroup: "pork",
      veggieKeys: ["shiitake", "onion"],
      spicy: false,
      hasSeafood: false,
      prepTimeMin: 10,
      cookTimeMin: 22,
      stovePrep: { label: "煮 4 个水煮蛋", min: 12 },
      servings: "约 3–4 盒主菜量",
      shelfLifeDays: 4,
      eatPriority: "late",
      reheatScore: 5,
      difficulty: "新手零翻车",
      tags: ["减脂解馋", "超级下饭", "极省刀工"],
      ingredients: [
        { id: "ground_pork", name: "瘦猪肉末（85%-90%瘦）", en: "Lean Ground Pork", amount: "450g (1 lb)", aisle: "protein", usTip: "Trader Joe's / 普通美超都有 1 lb 盒装 Ground Pork，完全免切肉" },
        { id: "shiitake", name: "香菇（切小丁）", en: "Shiitake Mushrooms", amount: "150g", aisle: "produce" },
        { id: "onion", name: "紫洋葱（或红葱头）", en: "Red Onion or Shallots", amount: "半个", aisle: "produce", usTip: "用红葱头 Shallots 更正宗，紫洋葱也完全 OK" },
        { id: "eggs", name: "水煮剥壳鸡蛋", en: "Hard-Boiled Eggs", amount: "4 个", aisle: "protein" }
      ],
      seasonings: [
        { id: "soy_sauce", name: "生抽", amount: "3 大勺" },
        { id: "dark_soy", name: "老抽", amount: "1 大勺" },
        { id: "cooking_wine", name: "料酒", amount: "2 大勺" },
        { id: "braising_pack", name: "五香粉或八角 1 颗", amount: "半小勺五香粉 / 1 颗八角" },
        { id: "garlic", name: "蒜末", amount: "3 瓣" },
        { id: "honey_sugar", name: "冰糖", amount: "1 大勺" },
        { id: "black_pepper", name: "白胡椒或黑胡椒", amount: "半小勺" },
        { id: "olive_oil", name: "食用油", amount: "1 大勺" }
      ],
      steps: [
        "洋葱/红葱头切碎丁，香菇切小丁；提前煮好 4 个水煮蛋剥壳。",
        "Instant Pot 按 Sauté，放 1 勺油把洋葱丁炒软炒香（约 3 分钟至微焦），再下猪肉末炒散变白。",
        "加入香菇丁、蒜末翻炒 1 分钟，按 Cancel 关掉 Sauté。",
        "加入生抽、老抽、料酒、冰糖、五香粉/八角、胡椒粉和 250ml 清水，把水煮蛋放进去。",
        "盖盖按 Pressure Cook (High) 12 分钟 + Natural Release 8 分钟，开盖稍微收汁即可。"
      ],
      tips: "洋葱丁炒到微焦黄（类似油葱酥的香气）是台式卤肉的灵魂！因为用肉末，备菜几乎零刀工。",
      reheatTip: "把卤肉连汤浇在杂粮饭上一起微波 2 分钟，卤蛋切半一起热，香气扑鼻。"
    },
    {
      id: "ip_tomato_beef_ragu",
      name: "番茄胡萝卜慢炖牛肉末酱",
      subtitle: "免切肉、超高蛋白，拌杂粮饭和意面都一绝",
      slot: "ip_main",
      category: "main",
      appliance: "instant_pot",
      proteinGroup: "beef",
      veggieKeys: ["tomato", "carrot", "onion", "cremini"],
      spicy: false,
      hasSeafood: false,
      prepTimeMin: 8,
      cookTimeMin: 20,
      servings: "约 3–4 盒主菜量",
      shelfLifeDays: 4,
      eatPriority: "late",
      reheatScore: 5,
      difficulty: "零失败",
      tags: ["免切肉", "高蛋白", "中餐胃也能吃"],
      ingredients: [
        { id: "ground_beef", name: "瘦牛肉末（90%瘦）", en: "90/10 Lean Ground Beef", amount: "450g (1 lb)", aisle: "protein", usTip: "美超最容易买且性价比超高的牛肉选择" },
        { id: "tomato", name: "罐装切丁番茄", en: "Canned Diced Tomatoes", amount: "1 罐 (14.5 oz)", aisle: "produce" },
        { id: "onion", name: "黄洋葱", en: "Yellow Onion", amount: "半个", aisle: "produce" },
        { id: "carrot", name: "胡萝卜（切小丁）", en: "Carrots", amount: "1 根", aisle: "produce" },
        { id: "cremini", name: "口蘑（切小丁）", en: "Cremini Mushrooms", amount: "150g", aisle: "produce" }
      ],
      seasonings: [
        { id: "soy_sauce", name: "生抽", amount: "1.5 大勺（中式提鲜秘诀）" },
        { id: "oyster_sauce", name: "蚝油", amount: "1 大勺" },
        { id: "tomato_paste", name: "番茄膏", amount: "2 大勺" },
        { id: "garlic", name: "蒜末", amount: "4 瓣" },
        { id: "black_pepper", name: "黑胡椒", amount: "1 小勺" },
        { id: "olive_oil", name: "橄榄油", amount: "1 大勺" }
      ],
      steps: [
        "洋葱、胡萝卜、口蘑全部切小丁。",
        "Instant Pot 按 Sauté 放油，下洋葱蒜末炒香，下牛肉末炒散至变色，再加胡萝卜丁、口蘑丁拌炒 1 分钟后按 Cancel。",
        "加入生抽、蚝油、黑胡椒、半小勺盐和 120ml 清水拌匀（刮干净锅底避免粘锅）。",
        "把罐装切丁番茄和番茄膏铺在【最顶层】不搅拌。",
        "按 Pressure Cook (High) 10 分钟 + Natural Release 5 分钟，开盖拌匀即可。"
      ],
      tips: "加一勺生抽和蚝油代替传统西式盐调味，特别符合中国胃，配米饭毫无违和感！",
      reheatTip: "微波 2 分钟，拌饭拌面都很湿润。"
    },

    // =========================================================================
    // SLOT B: 空气炸锅烤主菜 (8 recipes)
    // =========================================================================
    {
      id: "af_teriyaki_chicken",
      name: "照烧黑椒烤鸡腿肉",
      subtitle: "微焦多汁不发柴，新手闭眼做的 Top 1 备餐肉",
      slot: "af_main",
      category: "main",
      appliance: "air_fryer",
      proteinGroup: "chicken",
      veggieKeys: [],
      spicy: false,
      hasSeafood: false,
      prepTimeMin: 8,
      marinateMin: 15,
      cookTimeMin: 16,
      servings: "约 3 盒主菜量",
      shelfLifeDays: 4,
      eatPriority: "any",
      reheatScore: 5,
      difficulty: "零失败",
      tags: ["嫩滑不柴", "免看火", "零油烟"],
      ingredients: [
        { id: "chicken_thigh", name: "去骨去皮鸡腿肉", en: "Boneless Skinless Chicken Thighs", amount: "500g (约 1.1 lb)", aisle: "protein", usTip: "Costco 6连包冷冻/冷藏去骨鸡腿排性价比最高" }
      ],
      seasonings: [
        { id: "soy_sauce", name: "生抽", amount: "2 大勺" },
        { id: "oyster_sauce", name: "蚝油", amount: "1 大勺" },
        { id: "cooking_wine", name: "料酒", amount: "1 大勺" },
        { id: "honey_sugar", name: "蜂蜜", amount: "1 大勺" },
        { id: "garlic", name: "蒜末或蒜粉", amount: "1 小勺" },
        { id: "black_pepper", name: "现磨黑胡椒", amount: "1 小勺" },
        { id: "olive_oil", name: "食用油", amount: "1 小勺" },
        { id: "sesame_oil", name: "熟白芝麻（出锅撒）", amount: "少许" }
      ],
      steps: [
        "鸡腿肉切 3–4cm 块（或整块划两刀），用厨房纸稍微吸干表面水分。",
        "放入所有调料抓匀，静置腌制 15 分钟（正好趁这段时间切其他菜）。",
        "空气炸锅铺一张打孔油纸/锡纸，鸡块平铺不要重叠太厚。",
        "设 375°F (190°C) 烤 15 分钟，中途第 8 分钟翻面一次；若是整块大鸡腿排烤 18 分钟，出锅切条撒白芝麻。"
      ],
      tips: "空气炸锅纸一定要用，酱汁含蜂蜜容易焦粘锅，垫纸烤完直接一扔，0 洗锅负担！",
      reheatTip: "微波 1.5–2 分钟即可，别转太久，鸡腿肉放第 3 天依然很嫩。"
    },
    {
      id: "af_orleans_chicken",
      name: "新奥尔良风味烤鸡腿肉",
      subtitle: "甜辣咸香绝妙平衡，美国超市调料也能轻松复刻",
      slot: "af_main",
      category: "main",
      appliance: "air_fryer",
      proteinGroup: "chicken",
      veggieKeys: [],
      spicy: true,
      hasSeafood: false,
      prepTimeMin: 8,
      marinateMin: 15,
      cookTimeMin: 16,
      servings: "约 3 盒主菜量",
      shelfLifeDays: 4,
      eatPriority: "any",
      reheatScore: 5,
      difficulty: "零失败",
      tags: ["微辣开胃", "高蛋白", "免看火"],
      ingredients: [
        { id: "chicken_thigh", name: "去骨去皮鸡腿肉", en: "Boneless Skinless Chicken Thighs", amount: "500g (约 1.1 lb)", aisle: "protein" }
      ],
      seasonings: [
        { id: "paprika_chili", name: "甜椒粉 Paprika + 少许辣椒粉（或现成新奥尔良腌料）", amount: "1.5 大勺 Paprika + 0.5 小勺辣椒粉" },
        { id: "garlic", name: "蒜粉（Garlic Powder）", amount: "1 小勺" },
        { id: "soy_sauce", name: "生抽", amount: "1.5 大勺" },
        { id: "oyster_sauce", name: "蚝油", amount: "1 大勺" },
        { id: "honey_sugar", name: "蜂蜜", amount: "1 大勺" },
        { id: "black_pepper", name: "黑胡椒", amount: "0.5 小勺" },
        { id: "olive_oil", name: "食用油", amount: "1 大勺" }
      ],
      steps: [
        "鸡腿肉切块吸干水分，把所有调料混合抓匀（如果有亚超买的新奥尔良烤翅腌料，直接放 35g 腌料 + 35ml 水即可）。",
        "腌制 15–20 分钟。",
        "空气炸锅垫油纸平铺，375°F (190°C) 烤 15 分钟，中途翻面一次至表面金红焦香。"
      ],
      tips: "美超调料架的 Smoked Paprika + Garlic Powder + Honey + 生抽，还原度高达 95%！怕辣可不放辣椒粉。",
      reheatTip: "微波 1.5–2 分钟，香气能飘满整个茶水间。"
    },
    {
      id: "af_garlic_shrimp",
      name: "蒜香黑椒烤大虾仁",
      subtitle: "8 分钟出锅的极速高蛋白，免剥壳免去虾线",
      slot: "af_main",
      category: "main",
      appliance: "air_fryer",
      proteinGroup: "seafood",
      veggieKeys: [],
      spicy: false,
      hasSeafood: true,
      prepTimeMin: 6,
      marinateMin: 5,
      cookTimeMin: 8,
      servings: "约 2–3 盒主菜量",
      shelfLifeDays: 2,
      eatPriority: "early",
      reheatScore: 4,
      difficulty: "零失败",
      tags: ["极速8分钟", "低脂高蛋白", "前2天优先吃"],
      ingredients: [
        { id: "shrimp", name: "冷冻去壳去线大虾仁", en: "Raw Peeled & Deveined Large Shrimp (21-25 ct)", amount: "450g (1 lb)", aisle: "protein", usTip: "一定买生的 Raw（灰青色），别买熟的 Cooked！Costco/TJ 都有冷冻大袋" }
      ],
      seasonings: [
        { id: "garlic", name: "蒜末（或蒜粉）", amount: "1 大勺" },
        { id: "olive_oil", name: "橄榄油", amount: "1 大勺" },
        { id: "black_pepper", name: "现磨黑胡椒", amount: "1 小勺" },
        { id: "cooking_wine", name: "料酒", amount: "1 大勺" },
        { id: "paprika_chili", name: "甜椒粉（可选，增色增香）", amount: "半小勺" }
      ],
      steps: [
        "冷冻生虾仁提前用冷水泡 5 分钟快速解冻，沥干后【务必用厨房纸彻底吸干水分】。",
        "拌入橄榄油、蒜末、黑胡椒、料酒、半小勺盐抓匀静置 5 分钟。",
        "空气炸锅铺油纸，虾仁单层平铺，375°F (190°C) 烤 7–8 分钟（中途第 4 分钟晃动一次），虾身变红卷成 C 字形立刻出锅！"
      ],
      tips: "⚠️ 虾仁不要烤超过 9 分钟，否则会缩水发硬；海鲜类建议安排在备餐后的第 1–2 天吃完。",
      reheatTip: "虾仁微波复热时间要短！高火 1–1.5 分钟热透即可，避免过度加热变老。"
    },
    {
      id: "af_char_siu_pork",
      name: "蒜香蜜汁叉烧烤猪梅花肉",
      subtitle: "微焦咸甜、汁水锁得牢，广式叉烧风味的零失败空气炸锅版",
      slot: "af_main",
      category: "main",
      appliance: "air_fryer",
      proteinGroup: "pork",
      veggieKeys: [],
      spicy: false,
      hasSeafood: false,
      prepTimeMin: 8,
      marinateMin: 15,
      cookTimeMin: 16,
      servings: "约 3 盒主菜量",
      shelfLifeDays: 4,
      eatPriority: "any",
      reheatScore: 5,
      difficulty: "零失败",
      tags: ["咸甜下饭", "嫩滑不柴", "超耐复热"],
      ingredients: [
        { id: "pork_shoulder", name: "猪梅花肉（带少量油花）", en: "Boneless Pork Shoulder / Country-Style Pork Ribs", amount: "500g (约 1.1 lb)", aisle: "protein", usTip: "选 Boneless Country-Style Pork Ribs 或 Pork Shoulder，切厚片烤出来外焦里嫩绝不柴" }
      ],
      seasonings: [
        { id: "soy_sauce", name: "生抽", amount: "2 大勺" },
        { id: "dark_soy", name: "老抽", amount: "0.5 大勺（上色）" },
        { id: "oyster_sauce", name: "蚝油", amount: "1.5 大勺" },
        { id: "cooking_wine", name: "料酒", amount: "1 大勺" },
        { id: "honey_sugar", name: "蜂蜜", amount: "1.5 大勺" },
        { id: "garlic", name: "蒜末或蒜粉", amount: "1 小勺" },
        { id: "braising_pack", name: "五香粉（可选，增广式香气）", amount: "半小勺" }
      ],
      steps: [
        "猪梅花肉顺纹切成约 1.5–2cm 厚的长条或厚片，用厨房纸吸干表面水分。",
        "放入生抽、老抽、蚝油、料酒、蜂蜜、蒜末和五香粉抓匀，静置腌制 15 分钟（如果有李锦记叉烧酱，直接用 3 大勺叉烧酱 + 1 勺料酒 + 蒜末更省事）。",
        "空气炸锅垫油纸平铺肉条（不要叠在一起），375°F (190°C) 烤 16 分钟，中途第 8 分钟翻面一次，烤至边缘焦红微亮即可出锅切片。"
      ],
      tips: "⚠️ 蜂蜜含糖容易焦，温度别超过 375°F (190°C)，务必垫空气炸锅纸，烤完直接扔纸零洗锅！",
      reheatTip: "切片装盒，微波高火 1.5–2 分钟即可，放第 4 天依然柔嫩多汁。"
    },
    {
      id: "af_asian_beef_meatballs",
      name: "葱姜酱烤嫩牛肉丸",
      subtitle: "零刀工免切肉！一碗拌匀团球进炸锅，高蛋白又多汁",
      slot: "af_main",
      category: "main",
      appliance: "air_fryer",
      proteinGroup: "beef",
      veggieKeys: [],
      spicy: false,
      hasSeafood: false,
      prepTimeMin: 8,
      cookTimeMin: 13,
      servings: "约 3 盒主菜量（约 15–18 颗）",
      shelfLifeDays: 4,
      eatPriority: "any",
      reheatScore: 5,
      difficulty: "零失败",
      tags: ["免切肉", "高蛋白", "性价比之王"],
      ingredients: [
        { id: "ground_beef", name: "瘦牛肉末（85%–90%瘦）", en: "Lean Ground Beef (85/15 or 90/10)", amount: "450g (1 lb)", aisle: "protein", usTip: "全美超市必有且价格亲民，85/15 比 93/7 烤完更多汁不干" },
        { id: "eggs", name: "鸡蛋", en: "Large Egg", amount: "1 个", aisle: "protein" }
      ],
      seasonings: [
        { id: "soy_sauce", name: "生抽", amount: "2 大勺" },
        { id: "oyster_sauce", name: "蚝油", amount: "1 大勺" },
        { id: "cooking_wine", name: "料酒", amount: "1 大勺" },
        { id: "scallion", name: "小葱（切葱花）", amount: "2 根" },
        { id: "ginger", name: "姜末（或姜粉）", amount: "1 小勺" },
        { id: "garlic", name: "蒜末（或蒜粉）", amount: "1 小勺" },
        { id: "black_pepper", name: "黑胡椒", amount: "1 小勺" },
        { id: "cornstarch", name: "玉米淀粉", amount: "1.5 大勺（锁汁嫩滑关键）" },
        { id: "sesame_oil", name: "香油", amount: "1 小勺" }
      ],
      steps: [
        "大碗里放入牛肉末、打入 1 个鸡蛋，加入全部调料和 2 大勺清水，顺着同一个方向用力搅拌 1 分钟至肉馅上劲发粘。",
        "手上稍微沾点水或油（防粘），把肉馅团成乒乓球大小的丸子（约 15–18 颗）。",
        "空气炸锅垫油纸，丸子留空隙平铺，380°F (195°C) 烤 12–13 分钟，中途第 6 分钟翻面或晃动一次至表面焦香即可。"
      ],
      tips: "加 1 个鸡蛋 + 2 勺水 + 1.5 勺玉米淀粉是牛肉丸复热不干柴的秘密！完全不用切肉，新手 8 分钟就能送进炸锅。",
      reheatTip: "非常耐放，第 3–4 天微波高火 1.5–2 分钟依旧弹嫩爆汁。"
    },
    {
      id: "af_cumin_pork",
      name: "孜然黑椒烤猪里脊条",
      subtitle: "零油烟复刻中式烧烤摊风味，超高蛋白超低脂",
      slot: "af_main",
      category: "main",
      appliance: "air_fryer",
      proteinGroup: "pork",
      veggieKeys: [],
      spicy: true,
      hasSeafood: false,
      prepTimeMin: 8,
      marinateMin: 15,
      cookTimeMin: 12,
      servings: "约 3 盒主菜量",
      shelfLifeDays: 4,
      eatPriority: "any",
      reheatScore: 4,
      difficulty: "新手零翻车",
      tags: ["烧烤风味", "低脂高蛋白", "香到停不下"],
      ingredients: [
        { id: "pork_tenderloin", name: "猪里脊（或猪梅花肉）", en: "Pork Tenderloin (or Pork Shoulder)", amount: "500g (约 1.1 lb)", aisle: "protein", usTip: "Costco / 美超 Pork Tenderloin 几乎纯瘦肉，便宜又嫩" }
      ],
      seasonings: [
        { id: "cumin", name: "孜然粉（+孜然粒更佳）", amount: "1.5 小勺" },
        { id: "soy_sauce", name: "生抽", amount: "2 大勺" },
        { id: "oyster_sauce", name: "蚝油", amount: "1 大勺" },
        { id: "cooking_wine", name: "料酒", amount: "1 大勺" },
        { id: "cornstarch", name: "玉米淀粉", amount: "1 大勺（锁水嫩肉关键！）" },
        { id: "garlic", name: "蒜粉或蒜末", amount: "1 小勺" },
        { id: "paprika_chili", name: "辣椒粉（不吃辣可省）", amount: "0.5 小勺" },
        { id: "olive_oil", name: "食用油", amount: "1 大勺" },
        { id: "sesame_oil", name: "白芝麻", amount: "少许" }
      ],
      steps: [
        "猪里脊逆着纹理切成手指粗细的长条或厚片。",
        "先加生抽、蚝油、料酒、蒜粉、孜然粉、辣椒粉抓匀，再加 1 勺玉米淀粉抓匀，最后淋 1 大勺油封住水分腌 15 分钟。",
        "空气炸锅垫油纸平铺，380°F (195°C) 烤 11–12 分钟，中途第 6 分钟翻面，出锅再撒一点孜然和白芝麻。"
      ],
      tips: "加 1 勺玉米淀粉 + 1 勺油是猪里脊不干不柴的秘密武器！不要烤太久。",
      reheatTip: "微波 1.5 分钟即可，放第 3 天依然很香。"
    },
    {
      id: "af_garlic_steak_bites",
      name: "黑椒蒜香烤牛排粒",
      subtitle: "8 分钟出锅的豪华高蛋白，比外卖香十倍",
      slot: "af_main",
      category: "main",
      appliance: "air_fryer",
      proteinGroup: "beef",
      veggieKeys: [],
      spicy: false,
      hasSeafood: false,
      prepTimeMin: 6,
      marinateMin: 10,
      cookTimeMin: 8,
      servings: "约 2–3 盒主菜量",
      shelfLifeDays: 3,
      eatPriority: "early",
      reheatScore: 4,
      difficulty: "新手零翻车",
      tags: ["8分钟出锅", "优质牛肉", "增肌必备"],
      ingredients: [
        { id: "steak_cubes", name: "西冷或肋眼牛排切粒", en: "Top Sirloin or Ribeye Steak", amount: "450g (1 lb)", aisle: "protein", usTip: "选 Top Sirloin 性价比高且瘦，Ribeye 更嫩更香" }
      ],
      seasonings: [
        { id: "oyster_sauce", name: "蚝油", amount: "1 大勺" },
        { id: "soy_sauce", name: "生抽", amount: "1 大勺" },
        { id: "black_pepper", name: "粗粒黑胡椒", amount: "1.5 小勺" },
        { id: "garlic", name: "蒜瓣（切厚片）", amount: "5 瓣" },
        { id: "cornstarch", name: "玉米淀粉", amount: "1 小勺" },
        { id: "olive_oil", name: "橄榄油", amount: "1 大勺" }
      ],
      steps: [
        "牛排用厨房纸吸干血水，切 2.5cm 见方大粒。",
        "加生抽、蚝油、黑胡椒、1 小勺淀粉、1 大勺橄榄油抓匀腌 10 分钟。",
        "空气炸锅预热 2 分钟，放入牛肉粒和蒜片单层平铺，400°F (200°C) 烤 7–8 分钟，中途第 4 分钟晃动翻面。"
      ],
      tips: "高温短烤（400°F / 7–8 分钟）才能外焦里嫩！别烤到全干。",
      reheatTip: "微波 1–1.5 分钟即可，避免过久导致牛肉变老。"
    },
    {
      id: "af_crispy_tofu",
      name: "照烧脆皮烤老豆腐",
      subtitle: "外酥里嫩吸满照烧汁，性价比最高的植物蛋白",
      slot: "af_main",
      category: "main",
      appliance: "air_fryer",
      proteinGroup: "tofu",
      veggieKeys: [],
      spicy: false,
      hasSeafood: false,
      prepTimeMin: 8,
      cookTimeMin: 16,
      servings: "约 2–3 盒主菜量",
      shelfLifeDays: 3,
      eatPriority: "early",
      reheatScore: 4,
      difficulty: "零失败",
      tags: ["高植物蛋白", "低成本", "清淡解腻"],
      ingredients: [
        { id: "firm_tofu", name: "特硬老豆腐", en: "Extra-Firm or Super-Firm Tofu", amount: "1 盒 (14–16 oz / 约 420g)", aisle: "tofu_grain", usTip: "Trader Joe's 的 High Protein Super-Firm Tofu 不用压水，蛋白质超高！" }
      ],
      seasonings: [
        { id: "soy_sauce", name: "生抽", amount: "2 大勺" },
        { id: "oyster_sauce", name: "蚝油（素食可用素蚝油）", amount: "1 大勺" },
        { id: "honey_sugar", name: "蜂蜜或枫糖浆", amount: "1 小勺" },
        { id: "garlic", name: "蒜粉或蒜末", amount: "半小勺" },
        { id: "cornstarch", name: "玉米淀粉", amount: "1.5 大勺" },
        { id: "olive_oil", name: "食用油", amount: "1 大勺" },
        { id: "sesame_oil", name: "香油 + 白芝麻", amount: "少许" }
      ],
      steps: [
        "老豆腐用厨房纸压出多余水分，切 2.5cm 见方块。",
        "豆腐块先拌 1 大勺油和少许盐，再撒 1.5 大勺玉米淀粉轻轻翻匀，让每块裹薄粉。",
        "空气炸锅垫油纸平铺，380°F (195°C) 烤 15 分钟，中途晃动翻面至表面金黄微脆。",
        "烤好后直接把调匀的照烧汁（生抽+蚝油+蜂蜜+蒜粉+1勺温水）淋在热豆腐上拌匀，撒白芝麻即可。"
      ],
      tips: "先裹薄淀粉烤脆再拌酱汁，放冰箱两天后复热也不散不烂。",
      reheatTip: "微波 1.5–2 分钟即可，软韧入味。"
    },

    // =========================================================================
    // SLOT C1: 电磁炉 10 分钟耐放蔬菜 (5 recipes)
    // =========================================================================
    {
      id: "ind_broccoli_oyster",
      name: "蒜蓉蚝油白灼西兰花",
      subtitle: "复热依旧翠绿爽脆，健身与健康餐万年常青树",
      slot: "ind_veg",
      category: "veg",
      appliance: "induction",
      proteinGroup: "none",
      veggieKeys: ["broccoli"],
      spicy: false,
      hasSeafood: false,
      prepTimeMin: 5,
      cookTimeMin: 5,
      servings: "约 3–4 盒蔬菜量",
      shelfLifeDays: 3,
      eatPriority: "early",
      reheatScore: 5,
      difficulty: "零失败",
      tags: ["几乎零油", "复热不发黄", "5分钟搞定"],
      ingredients: [
        { id: "broccoli", name: "西兰花（推荐买洗好切好的袋装）", en: "Broccoli Florets", amount: "450g (1 lb)", aisle: "produce", usTip: "Costco / TJ / 普通美超都有切好洗好的 Broccoli Florets 袋装，超省时间" }
      ],
      seasonings: [
        { id: "garlic", name: "蒜末", amount: "3 瓣" },
        { id: "oyster_sauce", name: "蚝油", amount: "1.5 大勺" },
        { id: "soy_sauce", name: "生抽", amount: "1 大勺" },
        { id: "olive_oil", name: "食用油", amount: "1 小勺（焯水防发黄）" },
        { id: "sesame_oil", name: "香油", amount: "半小勺" }
      ],
      steps: [
        "电磁炉烧一锅开水，水里加半小勺盐和 1 小勺食用油（锁住翠绿的关键）。",
        "下西兰花焯水 1.5–2 分钟（别煮烂，保持脆感，因为后面还要微波复热），捞出控干水分。",
        "小碗调匀：蚝油 + 生抽 + 蒜末 + 1 勺开水 + 半小勺香油，直接淋在控干的西兰花上拌匀即可。"
      ],
      tips: "西兰花焯到 8 分熟就捞出，微波复热时刚好 10 分熟，口感最脆最绿！",
      reheatTip: "随主菜一起微波 2 分钟，翠绿不发黄不出水。"
    },
    {
      id: "ind_king_oyster_pepper",
      name: "彩椒蒜香炒杏鲍菇",
      subtitle: "杏鲍菇自带肉感、彩椒补满维C，复热口感稳如泰山",
      slot: "ind_veg",
      category: "veg",
      appliance: "induction",
      proteinGroup: "none",
      veggieKeys: ["king_oyster", "bell_pepper"],
      spicy: false,
      hasSeafood: false,
      prepTimeMin: 6,
      cookTimeMin: 7,
      servings: "约 3 盒蔬菜量",
      shelfLifeDays: 4,
      eatPriority: "any",
      reheatScore: 5,
      difficulty: "新手零翻车",
      tags: ["高维C", "脆嫩耐放", "颜值超高"],
      ingredients: [
        { id: "king_oyster", name: "杏鲍菇", en: "King Oyster Mushrooms", amount: "2 根 (约 300g)", aisle: "produce", usTip: "亚超常备；如果去普通美超，可用厚切 Portobello 或 Cremini 蘑菇替代" },
        { id: "bell_pepper", name: "红/黄彩椒", en: "Red & Yellow Bell Peppers", amount: "2 个", aisle: "produce" }
      ],
      seasonings: [
        { id: "garlic", name: "蒜片", amount: "3 瓣" },
        { id: "soy_sauce", name: "生抽", amount: "1.5 大勺" },
        { id: "oyster_sauce", name: "蚝油", amount: "1 大勺" },
        { id: "black_pepper", name: "黑胡椒", amount: "半小勺" },
        { id: "olive_oil", name: "食用油", amount: "1 大勺" }
      ],
      steps: [
        "杏鲍菇切片或滚刀块，彩椒去籽切菱形块。",
        "电磁炉平底锅放少许油，中大火先把杏鲍菇煎炒 3 分钟至表面微黄出水收干。",
        "放入蒜片和彩椒块翻炒 2 分钟，加生抽、蚝油、黑胡椒翻匀立刻出锅。"
      ],
      tips: "先干煸杏鲍菇把水汽逼出来，不仅巨鲜，而且放饭盒里不会出水湿哒哒。",
      reheatTip: "微波 2 分钟，彩椒依然清甜、杏鲍菇弹牙。"
    },
    {
      id: "ind_green_beans",
      name: "家常快手焖炒四季豆",
      subtitle: "免油炸版的干煸风味，放 4 天都不塌不烂",
      slot: "ind_veg",
      category: "veg",
      appliance: "induction",
      proteinGroup: "none",
      veggieKeys: ["green_beans"],
      spicy: false,
      hasSeafood: false,
      prepTimeMin: 6,
      cookTimeMin: 9,
      servings: "约 3 盒蔬菜量",
      shelfLifeDays: 4,
      eatPriority: "late",
      reheatScore: 5,
      difficulty: "新手零翻车",
      tags: ["超耐放", "高纤维", "少油版干煸"],
      ingredients: [
        { id: "green_beans", name: "四季豆（买剪好头的袋装最省事）", en: "Trimmed Green Beans / French Beans", amount: "450g (1 lb)", aisle: "produce", usTip: "Trader Joe's / Costco 有洗好剪头袋装 French Green Beans，拆袋就能下锅" }
      ],
      seasonings: [
        { id: "garlic", name: "蒜末", amount: "4 瓣" },
        { id: "soy_sauce", name: "生抽", amount: "1.5 大勺" },
        { id: "oyster_sauce", name: "蚝油", amount: "0.5 大勺" },
        { id: "paprika_chili", name: "干辣椒或辣椒碎（可选）", amount: "少许" },
        { id: "olive_oil", name: "食用油", amount: "1 大勺" }
      ],
      steps: [
        "四季豆洗净掰成 5cm 长段。",
        "电磁炉放 1 勺油中大火煸炒四季豆 3 分钟至表面起微微虎皮。",
        "沿锅边淋入 4 大勺清水，盖锅盖中火焖 3 分钟（⚠️ 务必确保四季豆彻底熟透，不可生吃）。",
        "开盖收干水分，放入蒜末、生抽、蚝油（及可选辣椒碎），翻炒 1 分钟出锅。"
      ],
      tips: "⚠️ 四季豆一定要加一点水焖透确保全熟！细长的 French Green Beans 比粗豆角更容易熟透入味。",
      reheatTip: "极耐复热，微波 2–3 分钟依旧有嚼劲。"
    },
    {
      id: "ind_snow_peas_carrot",
      name: "蒜蓉蚝油荷兰豆胡萝卜",
      subtitle: "清甜爽脆、配色清爽，搭配重口炖肉最解腻",
      slot: "ind_veg",
      category: "veg",
      appliance: "induction",
      proteinGroup: "none",
      veggieKeys: ["snow_peas", "carrot"],
      spicy: false,
      hasSeafood: false,
      prepTimeMin: 6,
      cookTimeMin: 5,
      servings: "约 3 盒蔬菜量",
      shelfLifeDays: 3,
      eatPriority: "early",
      reheatScore: 4,
      difficulty: "零失败",
      tags: ["清甜解腻", "5分钟快炒", "配色好看"],
      ingredients: [
        { id: "snow_peas", name: "荷兰豆（或甜豆）", en: "Snow Peas or Sugar Snap Peas", amount: "340g (12 oz)", aisle: "produce", usTip: "美超 Produce 区盒装/袋装 Snow Peas 或 Sugar Snap Peas 很常见" },
        { id: "carrot", name: "胡萝卜（切薄片）", en: "Carrots", amount: "半根", aisle: "produce" }
      ],
      seasonings: [
        { id: "garlic", name: "蒜末", amount: "3 瓣" },
        { id: "oyster_sauce", name: "蚝油", amount: "1 大勺" },
        { id: "olive_oil", name: "食用油", amount: "1 大勺" }
      ],
      steps: [
        "荷兰豆掐掉两头老筋洗净，胡萝卜切薄片。",
        "电磁炉放油爆香蒜末，先下胡萝卜片炒 1 分钟。",
        "下荷兰豆大火快炒 2 分钟，加 1 勺蚝油和少许盐、2 勺清水炒匀即可出锅。"
      ],
      tips: "大火快炒 2 分钟保持断生微脆即可，冷藏后复热不会变老变黄。",
      reheatTip: "微波 1.5–2 分钟即可，脆甜解腻。"
    },
    {
      id: "ind_zucchini_mushrooms",
      name: "蒜香黑椒西葫芦炒口蘑",
      subtitle: "全美任意超市必买组合，6 分钟搞定鲜嫩蔬菜",
      slot: "ind_veg",
      category: "veg",
      appliance: "induction",
      proteinGroup: "none",
      veggieKeys: ["zucchini", "cremini"],
      spicy: false,
      hasSeafood: false,
      prepTimeMin: 5,
      cookTimeMin: 6,
      servings: "约 3 盒蔬菜量",
      shelfLifeDays: 3,
      eatPriority: "early",
      reheatScore: 4,
      difficulty: "零失败",
      tags: ["极易买到", "低卡鲜美", "6分钟搞定"],
      ingredients: [
        { id: "zucchini", name: "西葫芦", en: "Zucchini", amount: "2 根中等", aisle: "produce" },
        { id: "cremini", name: "口蘑 / 褐蘑菇", en: "Cremini / Baby Bella Mushrooms", amount: "225g (8 oz 1盒)", aisle: "produce", usTip: "Baby Bella / Cremini 比纯白蘑菇更鲜香" }
      ],
      seasonings: [
        { id: "garlic", name: "蒜末", amount: "3 瓣" },
        { id: "oyster_sauce", name: "蚝油", amount: "1 大勺" },
        { id: "black_pepper", name: "黑胡椒", amount: "半小勺" },
        { id: "olive_oil", name: "橄榄油", amount: "1 大勺" }
      ],
      steps: [
        "西葫芦对半切再切厚片（半厘米厚，太薄易烂），口蘑切片。",
        "电磁炉热锅放油，先炒口蘑 2 分钟炒出香气。",
        "下蒜末和西葫芦片大火快炒 2–3 分钟，加蚝油、黑胡椒和一小撮盐炒匀出锅（出锅前再放盐，减少出水）。"
      ],
      tips: "西葫芦切厚一点、出锅前最后放盐，能大大减少出水！",
      reheatTip: "微波 1.5–2 分钟即可。"
    },

    // =========================================================================
    // SLOT C2: 空气炸锅烤菜 / 免煮爽口菜 (5 recipes)
    // =========================================================================
    {
      id: "af_mushroom_pepper",
      name: "空气炸锅黑椒烤口蘑彩椒",
      subtitle: "肉烤完顺手丢进去，零灶台占用、鲜到爆汁",
      slot: "af_cold_veg",
      category: "veg",
      appliance: "air_fryer",
      proteinGroup: "none",
      veggieKeys: ["cremini", "bell_pepper"],
      spicy: false,
      hasSeafood: false,
      prepTimeMin: 4,
      cookTimeMin: 11,
      servings: "约 3 盒蔬菜量",
      shelfLifeDays: 4,
      eatPriority: "any",
      reheatScore: 5,
      difficulty: "零失败",
      tags: ["零灶台", "接力烤制", "爆汁鲜甜"],
      ingredients: [
        { id: "cremini", name: "口蘑 / 褐蘑菇", en: "Cremini / Baby Bella Mushrooms", amount: "225g (8 oz)", aisle: "produce" },
        { id: "bell_pepper", name: "彩椒", en: "Bell Peppers", amount: "2 个", aisle: "produce" }
      ],
      seasonings: [
        { id: "olive_oil", name: "橄榄油", amount: "1 大勺" },
        { id: "garlic", name: "蒜粉", amount: "半小勺" },
        { id: "black_pepper", name: "黑胡椒", amount: "半小勺" }
      ],
      steps: [
        "口蘑对半切，彩椒切大块。",
        "大碗里拌入橄榄油、蒜粉、黑胡椒和半小勺盐抓匀。",
        "空气炸锅 375°F (190°C) 烤 10–12 分钟，中途晃动一次即可。"
      ],
      tips: "刚好接在空气炸锅烤主菜肉之后放进去，利用余热甚至不用预热！",
      reheatTip: "烤过的蘑菇和彩椒复热不软塌，微波 2 分钟依然清甜。"
    },
    {
      id: "af_garlic_cauliflower",
      name: "空气炸锅蒜香孜然烤花菜",
      subtitle: "边缘焦香带坚果味，彻底告别水煮花菜的寡淡",
      slot: "af_cold_veg",
      category: "veg",
      appliance: "air_fryer",
      proteinGroup: "none",
      veggieKeys: ["cauliflower"],
      spicy: false,
      hasSeafood: false,
      prepTimeMin: 5,
      cookTimeMin: 13,
      servings: "约 3 盒蔬菜量",
      shelfLifeDays: 4,
      eatPriority: "any",
      reheatScore: 5,
      difficulty: "零失败",
      tags: ["焦香解馋", "高纤维", "低卡"],
      ingredients: [
        { id: "cauliflower", name: "花菜（白花菜）", en: "Cauliflower Florets", amount: "450g (1 lb 切小朵)", aisle: "produce", usTip: "美超常有切好的袋装 Cauliflower Florets" }
      ],
      seasonings: [
        { id: "olive_oil", name: "橄榄油", amount: "1.5 大勺" },
        { id: "garlic", name: "蒜粉", amount: "1 小勺" },
        { id: "cumin", name: "孜然粉（或甜椒粉）", amount: "半小勺" },
        { id: "black_pepper", name: "黑胡椒", amount: "半小勺" }
      ],
      steps: [
        "花菜掰成均匀小朵，洗净尽量沥干或甩干水分。",
        "拌入橄榄油、蒜粉、孜然粉、黑胡椒和半小勺盐抓匀。",
        "空气炸锅 380°F (195°C) 烤 12–14 分钟，中途晃动一次，表面边缘微焦即出锅。"
      ],
      tips: "花菜和咖喱、炖牛肉简直是绝配，还能吸附盘底酱汁。",
      reheatTip: "微波 2 分钟即可，完全没有讨厌的闷菜味。"
    },
    {
      id: "af_brussels_asparagus",
      name: "空气炸锅蒜香黑椒烤芦笋",
      subtitle: "美国超市全年便宜又嫩的宝藏绿菜，8 分钟脆嫩鲜甜",
      slot: "af_cold_veg",
      category: "veg",
      appliance: "air_fryer",
      proteinGroup: "none",
      veggieKeys: ["asparagus"],
      spicy: false,
      hasSeafood: false,
      prepTimeMin: 4,
      cookTimeMin: 8,
      servings: "约 3 盒蔬菜量",
      shelfLifeDays: 3,
      eatPriority: "early",
      reheatScore: 4,
      difficulty: "零失败",
      tags: ["美超必买", "8分钟出锅", "脆嫩低卡"],
      ingredients: [
        { id: "brussels_asparagus", name: "鲜芦笋", en: "Fresh Asparagus", amount: "450g (1 lb / 约 1 大把)", aisle: "produce", usTip: "选茎部饱满、中等粗细的比极细的更耐复热；Costco / Trader Joe's 都很便宜" }
      ],
      seasonings: [
        { id: "olive_oil", name: "橄榄油", amount: "1 大勺" },
        { id: "garlic", name: "蒜粉或蒜末", amount: "半小勺" },
        { id: "black_pepper", name: "现磨黑胡椒", amount: "半小勺" },
        { id: "soy_sauce", name: "生抽（出锅轻淋提鲜，可选）", amount: "1 小勺" }
      ],
      steps: [
        "芦笋洗净擦干，用手轻弯底部会自动在嫩老交界处折断（去掉最下面 2–3cm 老根），其余切成 5–6cm 长段。",
        "大碗里拌入橄榄油、蒜粉、黑胡椒和半小勺盐抓匀。",
        "空气炸锅 380°F (195°C) 烤 7–8 分钟（偏粗的芦笋可加到 9 分钟），中途晃动一次，出锅可轻淋 1 小勺生抽提鲜。"
      ],
      tips: "芦笋不要烤太久，保持微微脆感就出锅，这样放冰箱第 2–3 天微波复热后口感依然清脆不软烂！",
      reheatTip: "随主菜微波 1.5–2 分钟即可，建议安排在前 2–3 天吃完口感最佳。"
    },
    {
      id: "af_zucchini_corn",
      name: "空气炸锅黑椒烤西葫芦玉米粒",
      subtitle: "甜玉米配焦香西葫芦，5 分钟免切快手烤菜",
      slot: "af_cold_veg",
      category: "veg",
      appliance: "air_fryer",
      proteinGroup: "none",
      veggieKeys: ["zucchini", "corn"],
      spicy: false,
      hasSeafood: false,
      prepTimeMin: 4,
      cookTimeMin: 10,
      servings: "约 3 盒蔬菜量",
      shelfLifeDays: 3,
      eatPriority: "early",
      reheatScore: 4,
      difficulty: "零失败",
      tags: ["清甜爽口", "免盯锅", "零失误"],
      ingredients: [
        { id: "zucchini", name: "西葫芦", en: "Zucchini", amount: "2 根", aisle: "produce" },
        { id: "corn", name: "冷冻/罐装甜玉米粒", en: "Frozen or Canned Sweet Corn Kernels", amount: "150g (约 1 cup)", aisle: "produce", usTip: "Trader Joe's 冷冻 Roasted Corn 烤玉米粒直接用更香！" }
      ],
      seasonings: [
        { id: "olive_oil", name: "橄榄油", amount: "1 大勺" },
        { id: "garlic", name: "蒜粉", amount: "半小勺" },
        { id: "black_pepper", name: "黑胡椒", amount: "半小勺" }
      ],
      steps: [
        "西葫芦切滚刀厚块，玉米粒沥干水分。",
        "拌入橄榄油、蒜粉、黑胡椒和半小勺盐抓匀。",
        "空气炸锅 380°F (195°C) 烤 10 分钟，中途晃动一次即可。"
      ],
      tips: "冷冻玉米粒不用提前解冻，直接拌油下炸锅，烤完微焦特别甜！",
      reheatTip: "微波 1.5–2 分钟即可。"
    },
    {
      id: "cold_fresh_crunch",
      name: "免煮爽口冷配（圣女果 + 水果黄瓜 + 即食毛豆）",
      subtitle: "零烹饪零洗锅！补满鲜活维C和植物蛋白，解腻神器",
      slot: "af_cold_veg",
      category: "veg",
      appliance: "microwave_cold",
      proteinGroup: "none",
      veggieKeys: ["cherry_tomato", "mini_cucumber"],
      spicy: false,
      hasSeafood: false,
      prepTimeMin: 5,
      cookTimeMin: 0,
      servings: "约 3–4 盒冷配量",
      shelfLifeDays: 4,
      eatPriority: "any",
      reheatScore: 5,
      difficulty: "零烹饪",
      tags: ["零开火", "维C满分", "周中减负神器"],
      ingredients: [
        { id: "cherry_tomato", name: "圣女果 / 小番茄", en: "Cherry / Grape Tomatoes", amount: "1 盒 (10–12 oz)", aisle: "produce" },
        { id: "mini_cucumber", name: "迷你水果黄瓜", en: "Persian / Mini Cucumbers", amount: "4–5 根", aisle: "produce", usTip: "Trader Joe's / Costco 的 Persian Cucumbers 脆甜无籽免削皮" },
        { id: "edamame", name: "冷冻去壳即食毛豆仁", en: "Frozen Shelled Edamame", amount: "150g (约 1 cup)", aisle: "tofu_grain", usTip: "TJ 冷藏/冷冻区都有煮熟的 Shelled Edamame，微波 1 分钟即食" }
      ],
      seasonings: [
        { id: "black_pepper", name: "海盐 + 黑胡椒（可选）", amount: "少许" }
      ],
      steps: [
        "圣女果和水果黄瓜洗净，【用厨房纸彻底擦干表面水分】（保持 4 天爽脆不腐的关键）。",
        "即食毛豆仁若为冷冻生/熟，微波炉高火 1.5 分钟解冻沥干，撒一点点盐拌匀。",
        "单独装进小保鲜盒或保鲜袋，每天随主餐饭盒带走，热饭时拿出来直接凉吃！"
      ],
      tips: "周三晚上累了不想多洗锅，选这个直接把蔬菜烹饪时间砍半！",
      reheatTip: "冷吃不进微波炉，搭配热腾腾的主菜超级爽口解腻。"
    },

    // =========================================================================
    // SLOT D: 优质主食 (4 recipes)
    // =========================================================================
    {
      id: "carb_quinoa_rice",
      name: "二米藜麦杂粮饭（Instant Pot）",
      subtitle: "免浸泡、22 分钟搞定，比纯白米控糖稳精力",
      slot: "carb",
      category: "carb",
      appliance: "instant_pot",
      proteinGroup: "none",
      veggieKeys: [],
      spicy: false,
      hasSeafood: false,
      prepTimeMin: 3,
      cookTimeMin: 22,
      servings: "约 5–6 盒主食量（每盒 ~120g 熟饭）",
      shelfLifeDays: 4,
      eatPriority: "any",
      reheatScore: 5,
      difficulty: "零失败",
      tags: ["免浸泡", "稳血糖", "蛋白加分"],
      ingredients: [
        { id: "white_rice", name: "茉莉香米或东北大米", en: "Jasmine or Short-Grain White Rice", amount: "1 量杯 (约 190g)", aisle: "tofu_grain" },
        { id: "quinoa", name: "三色或白藜麦", en: "Tri-Color or White Quinoa", amount: "0.5 量杯 (约 85g)", aisle: "tofu_grain", usTip: "Costco / TJ 有机预洗藜麦，再用细网筛冲 2 遍去微苦" }
      ],
      seasonings: [],
      steps: [
        "大米和藜麦分别淘洗干净，沥干水分倒入 Instant Pot 内胆。",
        "加入 1.6 量杯清水（米水比约 1:1.05–1:1.1）。",
        "按 Pressure Cook (High) 4 分钟 + Natural Release（自然泄压）10 分钟，开盖用饭勺打散即可。"
      ],
      tips: "先用 Instant Pot 煮饭，同时备菜和腌肉；22 分钟饭盛进饭盒底部，冲一下锅立刻接着炖主菜！",
      reheatTip: "微波加热前在米饭表面洒 1 大勺清水，盖子留缝高火 2 分钟，松软得像刚出锅！"
    },
    {
      id: "carb_brown_oat_rice",
      name: "高纤糙米燕麦饭（Instant Pot）",
      subtitle: "饱腹感超强，减脂控碳水首选主食",
      slot: "carb",
      category: "carb",
      appliance: "instant_pot",
      proteinGroup: "none",
      veggieKeys: [],
      spicy: false,
      hasSeafood: false,
      prepTimeMin: 3,
      cookTimeMin: 35,
      servings: "约 5–6 盒主食量",
      shelfLifeDays: 4,
      eatPriority: "any",
      reheatScore: 5,
      difficulty: "零失败",
      tags: ["高膳食纤维", "超强饱腹", "低GI"],
      ingredients: [
        { id: "brown_rice", name: "糙米（可混一半燕麦米）", en: "Brown Rice (or Steel-Cut / Whole Oat Groats)", amount: "1 量杯 (约 190g)", aisle: "tofu_grain", usTip: "Trader Joe's 也有冷冻盒装熟糙米（微波 3 分钟），偷懒神器！" },
        { id: "white_rice", name: "大米", en: "White Rice", amount: "0.5 量杯 (约 95g)", aisle: "tofu_grain" }
      ],
      seasonings: [],
      steps: [
        "糙米和大米淘洗干净放入 Instant Pot（不用提前泡一整夜）。",
        "加入 1.8 量杯清水（米水比约 1:1.2）。",
        "按 Pressure Cook (High) 18 分钟 + Natural Release 10 分钟，开盖拌松即可。"
      ],
      tips: "糙米和白米按 2:1 混煮，既有嚼劲又不会扎嘴，炖菜汤汁一拌超香。",
      reheatTip: "表面洒 1 勺清水再微波 2 分钟，Q 弹不发硬。"
    },
    {
      id: "carb_roasted_sweet_potato_kabocha",
      name: "空气炸锅烤红薯 / 贝贝南瓜块",
      subtitle: "完全不占 Instant Pot！香甜粉糯、天然优质碳水",
      slot: "carb",
      category: "carb",
      appliance: "air_fryer",
      proteinGroup: "none",
      veggieKeys: [],
      spicy: false,
      hasSeafood: false,
      prepTimeMin: 5,
      cookTimeMin: 18,
      servings: "约 5–6 盒主食量",
      shelfLifeDays: 4,
      eatPriority: "any",
      reheatScore: 5,
      difficulty: "零失败",
      tags: ["不占IP", "天然清甜", "低GI减脂"],
      ingredients: [
        { id: "sweet_potato", name: "日本紫皮红薯（或红心红薯）", en: "Japanese Sweet Potatoes (Murasaki)", amount: "2 根中等 (约 500g)", aisle: "produce", usTip: "Trader Joe's / 亚超的紫皮白心 Japanese Sweet Potato 烤完像板栗一样香！" },
        { id: "kabocha", name: "贝贝南瓜（可选，全用红薯也行）", en: "Kabocha Squash", amount: "半个 (约 400g)", aisle: "produce" }
      ],
      seasonings: [
        { id: "olive_oil", name: "橄榄油（可选，喷一点更香）", amount: "1 小勺" }
      ],
      steps: [
        "红薯和贝贝南瓜刷净外皮（贝贝南瓜皮可直接吃），切 3cm 厚块或大丁。",
        "表面薄喷或拌 1 小勺橄榄油（也可纯干烤零油）。",
        "空气炸锅 380°F (195°C) 烤 16–20 分钟，中途翻面一次，用筷子轻松戳透即熟。"
      ],
      tips: "选这个主食，Instant Pot 从第 1 分钟就能直接开炖肉，全程再省 25 分钟！",
      reheatTip: "微波 1.5–2 分钟即可，外皮微香内里粉甜。"
    },
    {
      id: "carb_microwave_corn_sweet_potato",
      name: "微波极速蒸甜玉米段 + 紫薯/小土豆",
      subtitle: "10 分钟免开火搞定主食，彻底解放锅具",
      slot: "carb",
      category: "carb",
      appliance: "microwave_cold",
      proteinGroup: "none",
      veggieKeys: ["corn"],
      spicy: false,
      hasSeafood: false,
      prepTimeMin: 4,
      cookTimeMin: 10,
      servings: "约 5–6 盒主食量",
      shelfLifeDays: 4,
      eatPriority: "any",
      reheatScore: 5,
      difficulty: "零烹饪",
      tags: ["10分钟极速", "零洗锅", "不占任何主厨具"],
      ingredients: [
        { id: "corn", name: "新鲜甜玉米（或冷冻玉米段）", en: "Sweet Corn on the Cob (or Frozen Corn Cobbettes)", amount: "3 根（切 6 段）", aisle: "produce" },
        { id: "sweet_potato", name: "紫薯 / 小红薯", en: "Purple / Japanese Sweet Potatoes", amount: "2 根中等", aisle: "produce" }
      ],
      seasonings: [],
      steps: [
        "玉米剥皮洗净切半段；红薯洗净用叉子在表面扎 6–8 个小孔（防爆）。",
        "用打湿的厨房纸分别包裹红薯和玉米（或放进可微波带盖玻璃碗里加 2 大勺水，盖子留缝）。",
        "微波炉高火 8–10 分钟（中途第 5 分钟翻一次面），捏着变软即可出炉分装。"
      ],
      tips: "微波炉不只是用来热饭的！用来“蒸”玉米和红薯比水煮更甜、水分保留得更好，还少洗一口锅。",
      reheatTip: "随主菜一起微波 2 分钟即可。"
    }
  ]
};
