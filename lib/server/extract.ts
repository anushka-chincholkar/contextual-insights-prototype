import * as cheerio from "cheerio"
import { Readability } from "@mozilla/readability"
import { parseHTML } from "linkedom"

/*
 * Page extraction (Plan §6 extract.ts): title, description, language and headings with
 * cheerio; the main text with Readability over linkedom, trimmed to PAGE_TEXT_WORD_LIMIT words.
 * Page text is passed to the classifier and stored nowhere (PRD §8).
 */
export const THIN_WORDS = 150

export type Extracted = {
  title: string
  description: string
  /** Primary language subtag, lowercased ("en" for "en-GB"); "" when the page doesn't say. */
  language: string
  headings: string[]
  text: string
  wordCount: number
  thin: boolean
  links: { url: string; text: string }[]
}

const squash = (s: string) => s.replace(/\s+/g, " ").trim()

function words(text: string, limit: number): { text: string; count: number } {
  const all = squash(text).split(" ").filter(Boolean)
  return { text: all.slice(0, limit).join(" "), count: all.length }
}

/*
 * Readability's textContent and cheerio's text() join neighbouring blocks with no space
 * ("Cost FirstTreat the car's…"), which runs words together. A space before each closing
 * opening and closing block tag (and <br>) keeps them apart; the markup is otherwise unchanged.
 */
const BLOCK_TAG = /<\/?(p|h[1-6]|li|dt|dd|div|section|article|aside|header|footer|blockquote|figcaption|td|th|tr|pre|br)\b[^>]*>/gi
export function spaceBlocks(html: string): string {
  return html.replace(BLOCK_TAG, " $&")
}

export function extract(html: string, pageUrl: string, wordLimit = 600): Extracted {
  const $ = cheerio.load(html)
  const title = squash($("meta[property='og:title']").attr("content") || $("title").first().text() || $("h1").first().text())
  const description = squash($("meta[name='description']").attr("content") || $("meta[property='og:description']").attr("content") || "")
  const language = ($("html").attr("lang") || "").trim().toLowerCase().split(/[-_]/)[0]
  const headings = $("h1, h2, h3")
    .map((_, el) => squash($(el).text()))
    .get()
    .filter((h) => h.length > 0 && h.length < 200)
    .slice(0, 20)

  const base = new URL(pageUrl)
  const links: Extracted["links"] = []
  const seen = new Set<string>()
  $("a[href]").each((_, el) => {
    const href = $(el).attr("href")
    if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("javascript:")) return
    try {
      const url = new URL(href, base)
      url.hash = ""
      if (url.hostname.replace(/^www\./, "") !== base.hostname.replace(/^www\./, "")) return
      const key = url.toString()
      if (seen.has(key)) return
      seen.add(key)
      links.push({ url: key, text: squash($(el).text()).slice(0, 120) })
    } catch {
      // ignore malformed hrefs
    }
  })

  let main = ""
  try {
    const { document } = parseHTML(spaceBlocks(html))
    const article = new Readability(document as unknown as Document, { charThreshold: 200 }).parse()
    main = article?.textContent ?? ""
  } catch {
    main = ""
  }
  if (squash(main).length < 200) {
    const $text = cheerio.load(spaceBlocks(html))
    $text("script, style, noscript, nav, header, footer, aside, form").remove()
    main = $text("main").text() || $text("article").text() || $text("body").text()
  }

  const { text, count } = words(main, wordLimit)
  return { title, description, language, headings, text, wordCount: count, thin: count < THIN_WORDS, links: links.slice(0, 500) }
}
