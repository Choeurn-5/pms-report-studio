export interface ClassifiedProductAccounts {
  account_group_1: string;
  account_group_2: string;
  account_group_3: string;
  tags: string;
  allTypes: string;
}

/**
 * Multi-type hospitality POS classifier.
 * Maps any POS product to primary department, granular type, cost bucket,
 * and searchable multi-type tags (e.g. Coffee -> Beverage, Drink, Coffee, Cafe).
 */
export function classifyPosProduct(input: {
  product_name?: unknown;
  category_name?: unknown;
  product_code?: unknown;
  pms_account_code?: unknown;
}): ClassifiedProductAccounts {
  const cat = String(input.category_name ?? "").trim();
  const catU = cat.toUpperCase();
  const name = String(input.product_name ?? "").trim();
  const nameL = name.toLowerCase();
  const codeU = String(input.product_code ?? "").trim().toUpperCase();
  const pmsAcc = String(input.pms_account_code ?? "").trim().toUpperCase();

  const tags = new Set<string>();
  const add = (...list: string[]) => {
    for (const item of list) {
      const clean = item.trim();
      if (clean) tags.add(clean);
    }
  };

  const finish = (g1: string, g2: string, g3: string): ClassifiedProductAccounts => {
    const tagList = Array.from(tags);
    const allSet = new Set<string>([
      ...(pmsAcc ? [String(input.pms_account_code ?? "").trim()] : []),
      g1,
      g2,
      g3,
      ...tagList,
    ]);
    return {
      account_group_1: g1,
      account_group_2: g2,
      account_group_3: g3,
      tags: tagList.join(", "),
      allTypes: Array.from(allSet).filter(Boolean).join(", "),
    };
  };

  // 1. Service Charge / Tip / Test
  if (/service\s*charge/i.test(cat) || /service\s*charge/i.test(name)) {
    add("Service & Fee", "Service Charge", "Fee", "Charge");
    return finish("Service & Fee", "Service Charge", "Service / Fee");
  }
  if (/^tip$/i.test(cat) || /^tip$/i.test(name)) {
    add("Service & Fee", "Tip", "Staff Gratuity");
    return finish("Service & Fee", "Tip", "Service / Fee");
  }
  if (catU === "TEST" && nameL === "test") {
    add("Other", "Test");
    return finish("Other / Test", "Test Item", "Other / Test");
  }

  // 2. Product-level overrides (catches mixed menus like KIDS MENU or mis-tagged PMS items)
  if (
    /beer|singha|angkor|tiger|heineken|hieneken|stout|anchor|cambodia.*330|cambodia.*premium|cambodia.*supreme/i.test(
      nameL
    ) &&
    !/steamed|fried|curry|salad/i.test(nameL)
  ) {
    add("Beverage", "Drink", "Beer", "Alcohol", "Bar");
    if (/bottle/i.test(nameL)) add("Bottle");
    return finish("Beverage", "Beer", "Alcohol");
  }

  if (
    /\bwine\b|cabernet|merlot|chardonnay|sauvignon|bordeaux|prosecco|bayanegra|bayangregra|balduzzi|conosur|cono sur|bouteilley|maison castel|frontera|de bortoli|tricoud|gerart|shiraz|pinot|riesling|malbec/i.test(
      nameL
    ) ||
    catU.includes("WINE")
  ) {
    add("Beverage", "Drink", "Wine", "Alcohol", "Bar");
    if (/glass/i.test(nameL)) add("By Glass");
    if (/btl|bottle|75cl|750ml/i.test(nameL) || catU === "WINE BY BOTTLE" || catU === "HOUSE WINE") {
      add("By Bottle");
    }
    if (/blanc|sauvignon blanc|chardonnay|vedejo|verdejo|white/i.test(nameL)) add("White Wine");
    if (/cabernet|merlot|rouge|red|bordeaux|shiraz|malbec/i.test(nameL)) add("Red Wine");
    if (/ros[eé\uFFFD]/i.test(nameL)) add("Rose Wine");
    if (/prosecco|sparkling|brut|champagne/i.test(nameL)) add("Sparkling Wine");
    return finish("Beverage", "Wine", "Alcohol");
  }

  if (/congee/i.test(nameL) && catU === "BREAKFAST") {
    add("Food", "Kitchen", "Breakfast", "Morning", "Rice & Porridge");
    return finish("Food", "Breakfast", "Kitchen");
  }
  if (/congee/i.test(nameL)) {
    add("Food", "Kitchen", "Kids Meal", "Breakfast", "Rice & Porridge");
    return finish("Food", "Kids Meal", "Kitchen");
  }

  // 3. Beverages by category or keywords
  if (catU === "FRAPPE") {
    if (/coffee/i.test(nameL)) {
      add("Beverage", "Drink", "Coffee", "Frappe", "Cold Drink", "Blended", "Non-Alcoholic", "Cafe");
      return finish("Beverage", "Coffee", "Non-Alcoholic");
    }
    if (/tea/i.test(nameL)) {
      add("Beverage", "Drink", "Tea", "Frappe", "Cold Drink", "Blended", "Non-Alcoholic", "Cafe");
      return finish("Beverage", "Tea", "Non-Alcoholic");
    }
    add("Beverage", "Drink", "Frappe", "Cold Drink", "Blended", "Non-Alcoholic", "Cafe");
    if (/chocolate/i.test(nameL)) add("Chocolate");
    if (/vanilla/i.test(nameL)) add("Vanilla");
    return finish("Beverage", "Frappe & Blended", "Non-Alcoholic");
  }

  if (
    catU === "COFFEE" ||
    catU === "TEA & COFFEE" ||
    catU.includes("TEA") ||
    /coffee|latte|espresso|cappuccino|americano|mocha|macchiato/i.test(nameL) ||
    /perre 330ml|hot latte/i.test(nameL)
  ) {
    if (/perre|perrier|water|kulen/i.test(nameL)) {
      add("Beverage", "Drink", "Water", "Non-Alcoholic");
      if (/perre|perrier|sparkling/i.test(nameL)) add("Sparkling Water");
      return finish("Beverage", "Water", "Non-Alcoholic");
    }
    if (
      /tea|lipton|pandan|ginger|jasmine|chamomile|earl grey|peppermint/i.test(nameL) &&
      !/coffee|latte|espresso|cappuccino|americano|mocha/i.test(nameL)
    ) {
      add("Beverage", "Drink", "Tea", "Non-Alcoholic", "Cafe");
      add(/iced|cold/i.test(nameL) ? "Cold Drink" : "Hot Drink");
      return finish("Beverage", "Tea", "Non-Alcoholic");
    }
    if (
      /chocolate|cocoa|matcha/i.test(nameL) &&
      !/coffee|latte|espresso|cappuccino|americano|mocha/i.test(nameL)
    ) {
      add("Beverage", "Drink", "Chocolate", "Cafe", "Non-Alcoholic");
      if (/hot/i.test(nameL)) add("Hot Drink");
      if (/cold|iced/i.test(nameL)) add("Cold Drink");
      return finish("Beverage", "Specialty Drink", "Non-Alcoholic");
    }
    add("Beverage", "Drink", "Coffee", "Espresso Bar", "Non-Alcoholic", "Cafe");
    if (/iced|cold/i.test(nameL)) add("Cold Drink", "Iced Coffee");
    else add("Hot Drink");
    return finish("Beverage", "Coffee", "Non-Alcoholic");
  }

  if (catU === "WATERS" || /\bwater\b|perrier|kulen/i.test(nameL)) {
    add("Beverage", "Drink", "Water", "Non-Alcoholic", "Soft & Water");
    add(/perre|perrier|sparkling/i.test(nameL) ? "Sparkling Water" : "Still Water");
    return finish("Beverage", "Water", "Non-Alcoholic");
  }

  if (
    catU === "SOFT DRINKS" ||
    catU === "RIVERTREE SODAS" ||
    /coca cola|coke|fanta|sprite|pepsi|tonic|ginger ale|soda water/i.test(nameL)
  ) {
    const g2 = catU.includes("SODA") && !catU.includes("SOFT") ? "Craft Soda" : "Soft Drink";
    add("Beverage", "Drink", "Soft Drink", "Soda", "Cold Drink", "Non-Alcoholic");
    return finish("Beverage", g2, "Non-Alcoholic");
  }

  if (catU === "FRESH JUICES" || /\bjuice\b/i.test(nameL)) {
    add("Beverage", "Drink", "Fresh Juice", "Juice", "Healthy", "Cold Drink", "Non-Alcoholic");
    return finish("Beverage", "Fresh Juice", "Non-Alcoholic");
  }

  if (catU === "SMOOTHIE" || catU === "FRUIT SHANKES" || /smoothie|shake/i.test(nameL)) {
    add("Beverage", "Drink", "Smoothie", "Fruit Shake", "Blended", "Cold Drink", "Non-Alcoholic");
    return finish("Beverage", "Smoothie & Shake", "Non-Alcoholic");
  }

  if (catU === "MOCKTAIL" || /mocktail/i.test(nameL)) {
    add("Beverage", "Drink", "Mocktail", "Bar", "Cold Drink", "Non-Alcoholic");
    return finish("Beverage", "Mocktail", "Non-Alcoholic");
  }

  if (catU === "CLASSIC COCKTAILS" || catU === "MOJITO SELECTION" || catU === "SIGNATURE" || /mojito|margarita|cocktail|spritz/i.test(nameL)) {
    add("Beverage", "Drink", "Cocktail", "Alcohol", "Bar");
    if (catU.includes("MOJITO") || /mojito/i.test(nameL)) add("Mojito");
    if (catU === "SIGNATURE") add("Signature Cocktail");
    return finish("Beverage", "Cocktail", "Alcohol");
  }

  if (catU.startsWith("WHISKEY") || /whiskey|whisky|macallan|glenfiddich|johnnie|johnie|jameson|hennessy|jim beam/i.test(nameL)) {
    add("Beverage", "Drink", "Whiskey", "Spirits", "Alcohol", "Bar");
    if (catU.includes("SINGLE MALT")) add("Single Malt");
    if (catU.includes("BLENDS")) add("Blended Whiskey");
    return finish("Beverage", "Whiskey", "Alcohol");
  }

  if (catU.startsWith("APERITIFS")) {
    add("Beverage", "Drink", "Spirits", "Liqueur", "Alcohol", "Bar");
    if (/gin/i.test(nameL)) add("Gin");
    if (/vodka/i.test(nameL)) add("Vodka");
    if (/rum/i.test(nameL)) add("Rum");
    if (/tequila/i.test(nameL)) add("Tequila");
    if (/martini|campari|ricard|aperol|vermouth/i.test(nameL)) add("Aperitif");
    if (/baileys|cointreau|kahlua|jager|amaretto|sambuca|liqueur|creme/i.test(nameL)) add("Liqueur");
    return finish("Beverage", "Spirits & Liqueur", "Alcohol");
  }

  if (catU === "OPEN BEVERAGE") {
    add("Beverage", "Drink", "Open Item", "Bar");
    return finish("Beverage", "Open Beverage", "Beverage (Open)");
  }

  // 4. Food categories
  const isSeafoodName =
    /prawn|shrimp|fish|crab|lobster|salmon|seabass|squid|calamari|octopus|seafood|amok|stingray/i.test(
      nameL
    );
  const isBeefName =
    /beef|steak|tenderloin|tenderlion|ribeye|rump|fillet mignon|lok lak/i.test(nameL);
  const isPorkName = /pork|bacon|ham|sausage/i.test(nameL);
  const isChickenName = /chicken|wing|nugget/i.test(nameL);

  if (catU === "BREAKFAST") {
    add("Food", "Kitchen", "Breakfast", "Morning");
    if (/rice/i.test(nameL)) add("Rice");
    if (/noodle/i.test(nameL)) add("Noodle");
    if (/egg|omelet|omelette|benedict|pancake|waffle|toast|continental|american/i.test(nameL)) {
      add("Western Breakfast");
    }
    if (isChickenName) add("Chicken");
    if (isBeefName) add("Beef");
    if (isPorkName) add("Pork");
    if (isSeafoodName) add("Seafood");
    return finish("Food", "Breakfast", "Kitchen");
  }

  if (catU === "DESSERT" || /cake|ice[- ]?cream|tiramisu|brownie|panna cotta/i.test(nameL)) {
    add("Food", "Dessert", "Sweet", "Pastry & Dessert", "Kitchen");
    if (/ice[- ]?cream/i.test(nameL)) add("Ice Cream");
    if (/fruit|mango|banana/i.test(nameL)) add("Fruit");
    return finish("Food", "Dessert", "Pastry & Dessert");
  }

  if (catU === "FRESH SEAFOOD MENU") {
    add("Food", "Kitchen", "Fresh Seafood", "Seafood", "Khmer Food", "BBQ / Grill");
    return finish("Food", "Seafood", "Kitchen");
  }

  if (catU === "KHMER SALAD" || catU === "KHMER SOUP" || catU === "MAIN COURSE") {
    const g2 =
      catU === "KHMER SALAD"
        ? "Khmer Salad"
        : catU === "KHMER SOUP"
          ? "Khmer Soup"
          : "Khmer & Asian Main";
    add(
      "Food",
      "Kitchen",
      "Khmer Food",
      catU === "KHMER SALAD" ? "Salad" : catU === "KHMER SOUP" ? "Soup" : "Main Course"
    );
    if (isSeafoodName) add("Seafood");
    if (isBeefName) add("Beef");
    if (isPorkName) add("Pork");
    if (isChickenName) add("Chicken");
    return finish("Food", g2, "Kitchen");
  }

  if (catU === "EXTRA MENU" || catU === "BANQUET") {
    add("Food", "Kitchen", "Extra Menu", "Platter / Sharing", "Banquet / Group");
    if (isSeafoodName) add("Seafood");
    if (isBeefName) add("Beef");
    if (isChickenName) add("Chicken");
    if (/soup/i.test(nameL)) add("Soup");
    return finish("Food", "Set Menu & Platter", "Kitchen");
  }

  if (catU === "PIZZA" || /pizza/i.test(nameL)) {
    add("Food", "Kitchen", "Western Food", "Pizza");
    if (isSeafoodName) add("Seafood");
    if (/veggie|vegetarian|margarita/i.test(nameL)) add("Vegetarian");
    return finish("Food", "Pizza", "Kitchen");
  }

  if (catU === "RICE & NOODLE") {
    add("Food", "Kitchen", "Asian Food", "Rice & Noodle", "Main Course");
    if (/rice/i.test(nameL)) add("Fried Rice", "Rice");
    if (/noodle|hor-fun/i.test(nameL)) add("Noodle");
    if (isSeafoodName) add("Seafood");
    if (isBeefName) add("Beef");
    return finish("Food", "Rice & Noodle", "Kitchen");
  }

  if (catU === "SALAD & APPETIZER" || catU === "STARTERS & SNACKS") {
    add("Food", "Kitchen", "Appetizer", "Starter");
    if (/salad/i.test(nameL)) add("Salad");
    if (isSeafoodName) add("Seafood");
    if (isBeefName) add("Beef");
    if (isChickenName) add("Chicken");
    return finish("Food", "Salad & Appetizer", "Cold / Starter Kitchen");
  }

  if (catU === "SANWICH BURGER & PASTA") {
    const g2 = /pasta|spaghetti/i.test(nameL)
      ? "Pasta"
      : /burger/i.test(nameL)
        ? "Burger"
        : "Sandwich";
    add("Food", "Kitchen", "Western Food", g2);
    if (isSeafoodName) add("Seafood");
    if (isBeefName) add("Beef");
    if (isPorkName) add("Pork");
    return finish("Food", g2, "Kitchen");
  }

  if (catU === "SOUP" || /\bsoup\b/i.test(nameL)) {
    add("Food", "Kitchen", "Soup", "Starter");
    if (isSeafoodName) add("Seafood");
    if (/pumpkin|onion/i.test(nameL)) add("Western Soup", "Vegetarian");
    return finish("Food", "Soup", "Kitchen");
  }

  if (catU === "STEAK" || catU === "GRILL BBQ") {
    add("Food", "Kitchen", "Western Food", "Steak", "Beef", "Grill", "Main Course");
    return finish("Food", "Steak & Grill", "Kitchen");
  }

  if (catU === "VEGETARIAN DISH") {
    add("Food", "Kitchen", "Vegetarian", "Plant-Based", "Healthy");
    return finish("Food", "Vegetarian", "Kitchen");
  }

  if (catU === "WESTERN FOOD") {
    add("Food", "Kitchen", "Western Food", "Main Course");
    if (isSeafoodName) add("Seafood");
    if (isBeefName) add("Beef");
    if (isChickenName) add("Chicken");
    return finish("Food", "Western Main", "Kitchen");
  }

  if (catU === "KIDS MENU") {
    add("Food", "Kitchen", "Kids Meal", "Snack & Fast Food");
    if (isSeafoodName) add("Seafood");
    if (isChickenName) add("Chicken");
    return finish("Food", "Kids Meal", "Kitchen");
  }

  if (catU === "OPEN FOOD") {
    add("Food", "Kitchen", "Open Item");
    return finish("Food", "Open Food", "Kitchen");
  }

  // Fallback by PMS account code / SKU code prefix
  if (pmsAcc === "BEVERAGE" || codeU.startsWith("KB") || codeU.startsWith("GB")) {
    add("Beverage", "Drink", cat || "Beverage");
    return finish("Beverage", cat || "Other Beverage", "Non-Alcoholic");
  }

  add("Food", "Kitchen", cat || "Food");
  if (isSeafoodName) add("Seafood");
  if (isBeefName) add("Beef");
  if (isPorkName) add("Pork");
  if (isChickenName) add("Chicken");
  return finish("Food", cat || "Other Food", "Kitchen");
}
