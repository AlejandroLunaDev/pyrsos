import type { Metadata, Viewport } from "next";
import { Baloo_2, Nunito } from "next/font/google";
import "./globals.css";
import { Install } from "@/shared/ui/install";

const baloo = Baloo_2({ variable: "--font-baloo", subsets: ["latin"], weight: ["600", "700", "800"] });
const nunito = Nunito({ variable: "--font-nunito", subsets: ["latin"], weight: ["500", "600", "700", "800"] });

export const metadata: Metadata = {
  title: "Pyrsos · Fogo à Vista",
  description: "Focos de calor do INPE por prioridade, para brigadas municipais.",
};

export const viewport: Viewport = { themeColor: "#3e5c3a" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${baloo.variable} ${nunito.variable} h-full antialiased`}>
      {/* Mobile only (installable PWA, no desktop layout): on a wide screen the app stays a phone-width column. */}
      <body className="min-h-full font-medium">
        <div className="relative mx-auto flex min-h-dvh w-full max-w-[440px] flex-col bg-bg shadow-[0_0_40px_rgba(38,34,28,.12)]">
          {children}
          <Install />
        </div>
      </body>
    </html>
  );
}
