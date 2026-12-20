import { makeBuilders, type ExampleSite } from "./helpers"

const DOMAIN = "moneyharbour.example"
const { full, quick } = makeBuilders(DOMAIN)

const PF = "Personal Finance"
const MORT = "Personal Finance > Mortgages"
const INS = "Personal Finance > Insurance"
const SAVE = "Personal Finance > Savings & Investing"
const DEBT = "Personal Finance > Credit & Debt"
const NEWS = "News & Politics"

export const finance: ExampleSite = {
  domain: DOMAIN,
  chip: "Personal finance site",
  startUrl: `https://www.${DOMAIN}`,
  found: 18,
  full: [
    full("/mortgages/fixed-vs-tracker-mortgage", "Fixed or tracker mortgage: which should you choose?", MORT, "comparing", 0.9,
      ["fixed rate mortgage", "tracker mortgage", "interest rates", "remortgage", "mortgage deals"]),
    full("/insurance/best-home-insurance-2026", "Best home insurance for 2026", INS, "comparing", 0.87,
      ["home insurance", "buildings insurance", "contents insurance", "policy comparison", "premiums"],
      { sentiment: "positive" }),
    full("/savings/best-easy-access-savings-accounts", "Best easy-access savings accounts this month", SAVE, "ready_to_buy", 0.88,
      ["easy access savings", "savings rates", "best buy tables", "interest", "savings account"]),
    full("/debt/how-to-consolidate-debt", "How to consolidate debt, and when not to", DEBT, "researching", 0.85,
      ["debt consolidation", "personal loans", "credit score", "debt advice", "repayments"],
      { suitability: "sensitive" }),
    full("/pensions/how-much-to-save-for-retirement", "How much should you save for retirement?", SAVE, "researching", 0.82,
      ["pension", "retirement savings", "workplace pension", "state pension", "retirement planning"]),
  ],
  quick: [
    quick("/mortgages/first-time-buyer-guide", "First time buyer guide", MORT, "researching", 0.46,
      ["first time buyer", "mortgage", "guide"]),
    quick("/mortgages/remortgage-calculator", "Remortgage calculator", MORT, "unknown", 0.44,
      ["remortgage", "calculator"]),
    quick("/insurance/car-insurance-tips", "Car insurance tips", INS, "researching", 0.42,
      ["car insurance", "tips"]),
    quick("/savings/isa-allowance-explained", "ISA allowance explained", SAVE, "researching", 0.43,
      ["isa allowance", "savings"]),
    quick("/investing/index-funds-for-beginners", "Index funds for beginners", SAVE, "researching", 0.41,
      ["index funds", "investing", "beginners"]),
    quick("/credit-cards/best-balance-transfer-cards", "Best balance transfer cards", DEBT, "comparing", 0.44,
      ["balance transfer", "credit cards"], { suitability: "sensitive" }),
    quick("/budgeting/how-to-budget", "How to budget", PF, "researching", 0.37,
      ["budget", "money"]),
    quick("/tax/self-assessment-deadline", "Self assessment deadline", PF, "unknown", 0.36,
      ["self assessment", "tax", "deadline"]),
    quick("/pensions/state-pension-age", "State pension age", SAVE, "researching", 0.4,
      ["state pension", "pension age"]),
    quick("/news/interest-rate-decision", "Interest rate decision", NEWS, "unknown", 0.35,
      ["interest rates", "bank of england"]),
  ],
  pool: [
    {
      quick: quick("/mortgages/best-mortgage-rates-today", "Best mortgage rates today", MORT, "comparing", 0.47,
        ["mortgage rates", "best buy"]),
      full: full("/mortgages/best-mortgage-rates-today", "Best mortgage rates today: two and five-year fixes", MORT, "ready_to_buy", 0.91,
        ["mortgage rates", "two-year fix", "five-year fix", "lender comparison", "arrangement fees"]),
    },
    {
      quick: quick("/insurance/pet-insurance-compared", "Pet insurance compared", INS, "comparing", 0.45,
        ["pet insurance", "compared"]),
      full: full("/insurance/pet-insurance-compared", "Pet insurance compared: lifetime, annual and accident-only", INS, "comparing", 0.86,
        ["pet insurance", "lifetime cover", "vet bills", "policy types", "excess"]),
    },
    {
      quick: quick("/investing/stocks-and-shares-isa-guide", "Stocks and shares ISA guide", SAVE, "researching", 0.43,
        ["stocks and shares isa", "guide"]),
      full: full("/investing/stocks-and-shares-isa-guide", "Stocks and shares ISAs: a plain-English guide", SAVE, "comparing", 0.84,
        ["stocks and shares isa", "investment platforms", "fees", "fund choice", "isa allowance"]),
    },
  ],
  estimatedUplift: { low: 6, high: 12 },
}
