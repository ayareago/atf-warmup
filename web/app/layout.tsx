import type { Metadata, Viewport } from "next";
import { Inter, Zalando_Sans } from "next/font/google";
import "./globals.css";

// Type pairing chosen by Ayodeji: Zalando Sans for headings, Inter for everything else.
const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const zalando = Zalando_Sans({ variable: "--font-zalando", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Team 64 to-do", template: "%s | Team 64 to-do" },
  description: "To-do lists with your own account.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#d9ebff" },
    { media: "(prefers-color-scheme: dark)", color: "#1b2a45" },
  ],
};

// Runs before the first paint so a saved Light/Dark choice never flashes the wrong theme.
const themeScript = `try{var t=localStorage.getItem("theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${zalando.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full bg-page-gradient bg-no-repeat font-sans text-body text-ink">
        {children}
      </body>
    </html>
  );
}
