/*
 * Quick-label dictionary (Plan §6 quick-label.ts, D24). Terms are matched as whole words in the
 * page address, title and description, singular or plural ("hob" matches "hobs"). Multi-word
 * terms count once. Parent terms say only which parent a page belongs to; sub terms also say
 * which subcategory. Topic names must match data/categories.ts exactly.
 */
export type DictionaryEntry = { parent: string; sub?: string; terms: string[] }

export const DICTIONARY: DictionaryEntry[] = [
  // Home & Garden
  { parent: "Home & Garden", terms: ["home", "house", "garden", "homeowner", "diy"] },
  {
    parent: "Home & Garden",
    sub: "Home Improvement",
    terms: [
      "kitchen", "bathroom", "renovation", "renovate", "extension", "loft", "conversion", "worktop", "tiling", "tile",
      "plumbing", "boiler", "heat pump", "insulation", "flooring", "roof", "builder", "plaster", "damp", "radiator",
      "windows", "fitted", "wardrobe", "decking", "paint", "drill", "tools", "induction hob", "hob", "oven", "extractor",
    ],
  },
  {
    parent: "Home & Garden",
    sub: "Interior Decorating",
    terms: ["interior", "decor", "decorating", "sofa", "furniture", "living room", "bedroom", "rug", "lighting", "curtains", "wallpaper", "cushion", "colour scheme", "styling"],
  },
  {
    parent: "Home & Garden",
    sub: "Gardening",
    terms: ["gardening", "lawn", "plants", "plant", "shrub", "seeds", "compost", "greenhouse", "allotment", "mower", "hedge", "patio", "flower", "vegetable patch", "pruning"],
  },

  // Personal Finance
  { parent: "Personal Finance", terms: ["money", "finance", "financial", "budget", "budgeting", "bank", "banking", "tax", "pension", "salary", "bills", "cost of living"] },
  {
    parent: "Personal Finance",
    sub: "Mortgages",
    terms: ["mortgage", "remortgage", "remortgaging", "first time buyer", "deposit", "lender", "fixed rate", "tracker", "equity release", "conveyancing", "stamp duty"],
  },
  {
    parent: "Personal Finance",
    sub: "Insurance",
    terms: ["insurance", "insurer", "premium", "cover", "policy", "home insurance", "car insurance", "travel insurance", "life insurance", "pet insurance", "excess", "claim"],
  },
  {
    parent: "Personal Finance",
    sub: "Savings & Investing",
    terms: ["savings", "saving", "isa", "invest", "investing", "investment", "shares", "stocks", "fund", "funds", "interest rate", "easy access", "premium bonds", "dividend"],
  },
  {
    parent: "Personal Finance",
    sub: "Credit & Debt",
    terms: ["credit", "credit card", "credit score", "debt", "loan", "loans", "overdraft", "borrowing", "consolidation", "bankruptcy", "arrears", "repayment", "bnpl", "buy now pay later"],
  },

  // Automotive
  {
    parent: "Automotive",
    terms: [
      "car", "cars", "motoring", "vehicle", "driving", "driver", "motor", "sports car", "supercar", "4x4", "pickup",
      // Makes: a page named after a model is about cars.
      "audi", "bmw", "mercedes", "porsche", "volkswagen", "vw", "ford", "vauxhall", "toyota", "honda", "nissan", "mazda",
      "hyundai", "kia", "volvo", "skoda", "seat", "cupra", "peugeot", "renault", "citroen", "fiat", "lexus", "jaguar",
      "land rover", "range rover", "mini", "tesla", "polestar", "rivian", "byd", "mg", "chevy", "chevrolet", "corvette",
      "ferrari", "lamborghini", "mclaren", "subaru", "suzuki", "jeep", "dacia", "genesis",
    ],
  },
  {
    parent: "Automotive",
    sub: "Car Buying",
    terms: ["used car", "new car", "dealer", "dealership", "lease", "leasing", "pcp", "car finance", "test drive", "part exchange", "hatchback", "saloon", "estate", "coupe", "convertible", "suv", "hybrid", "trim"],
  },
  {
    parent: "Automotive",
    sub: "Electric Vehicles",
    terms: ["ev", "evs", "electric", "electric car", "charging", "charger", "charge point", "battery", "batteries", "range", "plug in", "kwh", "solid state", "phev", "e tron", "ioniq", "model 3", "model y", "model x"],
  },
  {
    parent: "Automotive",
    sub: "Car Maintenance",
    terms: ["mot", "service", "servicing", "tyres", "tyre", "brakes", "oil change", "mechanic", "garage", "breakdown", "repair", "wipers", "battery jump"],
  },

  // Food & Drink
  { parent: "Food & Drink", terms: ["food", "drink", "eat", "eating", "meal", "dinner", "lunch", "breakfast", "restaurant"] },
  {
    parent: "Food & Drink",
    sub: "Recipes",
    terms: ["recipe", "recipes", "bake", "baking", "roast", "curry", "pasta", "soup", "salad", "vegan", "vegetarian", "dessert", "cake", "bread", "traybake"],
  },
  {
    parent: "Food & Drink",
    sub: "Cooking Equipment",
    terms: ["air fryer", "slow cooker", "blender", "pan", "pans", "knife", "knives", "stand mixer", "coffee machine", "kettle", "toaster", "cookware", "bakeware"],
  },

  // Travel
  { parent: "Travel", terms: ["travel", "holiday", "holidays", "trip", "abroad", "tourist", "tourism"] },
  {
    parent: "Travel",
    sub: "Destinations",
    terms: ["beach", "city break", "island", "things to do", "where to stay", "itinerary", "europe", "spain", "france", "italy", "greece", "portugal", "cornwall", "scotland", "lake district"],
  },
  {
    parent: "Travel",
    sub: "Travel Planning",
    terms: ["flight", "flights", "airport", "hotel", "hotels", "booking", "packing", "luggage", "visa", "passport", "airline", "cruise", "package holiday", "car hire"],
  },

  // Technology & Computing
  { parent: "Technology & Computing", terms: ["tech", "technology", "gadget", "gadgets", "app", "apps", "software", "computer"] },
  {
    parent: "Technology & Computing",
    sub: "Consumer Electronics",
    terms: ["laptop", "laptops", "phone", "phones", "smartphone", "iphone", "android", "tablet", "headphones", "earbuds", "tv", "camera", "monitor", "console", "smartwatch"],
  },
  {
    parent: "Technology & Computing",
    sub: "Smart Home",
    terms: ["smart home", "smart speaker", "alexa", "thermostat", "smart plug", "doorbell", "security camera", "wifi", "router", "mesh", "smart lighting"],
  },

  // Single-level categories
  { parent: "Family & Parenting", terms: ["baby", "babies", "toddler", "parenting", "parent", "parents", "kids", "children", "child", "pregnancy", "school", "nursery", "pushchair", "family"] },
  { parent: "Health & Fitness", terms: ["health", "fitness", "workout", "exercise", "gym", "diet", "weight loss", "running", "yoga", "nutrition", "sleep", "symptoms", "doctor", "nhs", "mental health", "medication"] },
  { parent: "News & Politics", terms: ["news", "politics", "election", "government", "parliament", "minister", "policy", "budget statement", "breaking"] },
]

/** Credit and debt terms make a page sensitive whatever its topic (PRD §6 suitability). */
export const SENSITIVE_TERMS = ["debt", "debts", "bankruptcy", "arrears", "payday", "insolvency", "iva", "bailiff", "repossession", "gambling"]

/** Adult terms make a page restricted: no ads at all. */
export const RESTRICTED_TERMS = ["porn", "xxx", "adult content", "escort", "nsfw", "explicit"]
