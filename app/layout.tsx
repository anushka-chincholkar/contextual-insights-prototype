import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Sidebar } from "@/components/shell/Sidebar";
import { LiveRegion } from "@/components/common/LiveRegion";
import { Providers } from "@/components/shell/Providers";
import "./globals.css";

// Brief §4: Inter stands in for the console's sans-serif; JetBrains Mono for JSON, URLs and timings.
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Publisher Console",
    template: "%s · Publisher Console",
  },
  description: "Concept prototype: contextual targeting for readers without a user ID.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-GB" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body>
        <Providers>
          <TooltipProvider>
            <div className="flex min-h-screen">
              <Sidebar />
              <div className="flex min-w-0 flex-1 flex-col">{children}</div>
            </div>
          </TooltipProvider>
        </Providers>
        <LiveRegion />
      </body>
    </html>
  );
}
