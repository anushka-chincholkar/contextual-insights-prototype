import type { Metadata } from "next"
import { TopBar } from "@/components/shell/TopBar"
import { PageContent, CardGrid } from "@/components/shell/PageContent"
import { Card, CardHeader, CardTitle } from "@/components/ui/card"

export const metadata: Metadata = { title: "Contextual Insights" }

/*
 * Screen 1 placeholder for P0: the console's numbered "first steps" card (Brief §3), with no
 * controls yet. P1 replaces it with the URL input card and labelling flow.
 */
const STEPS = [
  { title: "Paste a page", text: "Any page from your site: your homepage or a single article." },
  { title: "We label your pages", text: "Each page gets a topic, keywords, an intent stage and a suitability rating." },
  { title: "See how buyers see them", text: "Watch what is added to each ad request for readers without a user ID." },
]

export default function InsightsPage() {
  return (
    <>
      <TopBar title="Contextual Insights" />
      <PageContent>
        <CardGrid>
          <Card hero className="col-span-12">
            <CardHeader>
              <CardTitle className="text-title-section">Get more from readers without a user ID</CardTitle>
            </CardHeader>
            <ol className="mt-4 grid gap-4 md:grid-cols-3">
              {STEPS.map((step, i) => (
                <li key={step.title} className="flex gap-3">
                  <span
                    aria-hidden="true"
                    className="flex size-6 shrink-0 items-center justify-center rounded-full bg-action-tint text-caption text-action-hover"
                  >
                    {i + 1}
                  </span>
                  <div>
                    <p className="text-body font-medium text-primary">{step.title}</p>
                    <p className="mt-0.5 text-body-sm text-secondary">{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        </CardGrid>
      </PageContent>
    </>
  )
}
