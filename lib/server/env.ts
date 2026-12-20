/*
 * Server settings (PRD §8, Plan §12 environment variables). Read on each call so a changed
 * Netlify variable applies on the next deploy without code changes. Secrets never leave the server.
 */
function num(name: string, fallback: number): number {
  const raw = process.env[name]
  const value = raw === undefined || raw === "" ? NaN : Number(raw)
  return Number.isFinite(value) ? value : fallback
}

export function env() {
  return {
    groqApiKey: process.env.GROQ_API_KEY ?? "",
    groqModel: process.env.GROQ_MODEL || "openai/gpt-oss-20b",
    groqFallbackModel: process.env.GROQ_FALLBACK_MODEL || "",
    dailyCap: num("LLM_DAILY_CAP", 90),
    minSpacingMs: num("LLM_MIN_SPACING_MS", 6500),
    tpmBudget: num("LLM_TPM_BUDGET", 6500),
    pageWordLimit: num("PAGE_TEXT_WORD_LIMIT", 600),
  }
}

export type Env = ReturnType<typeof env>
