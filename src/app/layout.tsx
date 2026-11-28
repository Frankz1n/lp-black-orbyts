import type { Metadata, Viewport } from "next";
import { Manrope, Plus_Jakarta_Sans } from "next/font/google";
import { MetaPixel } from "@/components/MetaPixel";
import "./globals.css";

const display = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-body",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Black Friday Orbyts | Seu sistema, do seu jeito",
  description:
    "Organize a operação da sua empresa com um sistema sob medida. Conheça a condição de Black Friday da Orbyts e solicite uma avaliação.",
  icons: {
    icon: [{ url: "/favicon.svg", type: "image/svg+xml" }],
  },
  openGraph: {
    title: "Black Friday Orbyts | Seu sistema, do seu jeito",
    description:
      "Sistema ou aplicativo sob medida para organizar sua operação. Condição especial até 27/11.",
    locale: "pt_BR",
    type: "website",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffffff",
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${display.variable} ${manrope.variable}`}>
      <body>
        {/* Pixel base da Meta — injetado no <head> via next/script (beforeInteractive) */}
        <MetaPixel />
        {children}
      </body>
    </html>
  );
}
