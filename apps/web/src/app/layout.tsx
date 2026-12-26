import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.MINERVA_BASE_URL || "http://localhost:3000"),
  title: "Minerva — AuronForge · Publicação de Artefatos de IA",
  description:
    "Publique, renderize e compartilhe artefatos HTML/CSS/JS e Markdown gerados com IA, com MCP nativo para Claude, Gemini, Antigravity e ChatGPT.",
};

const themeInitScript = `
(function() {
  try {
    var saved = localStorage.getItem('minerva-theme');
    var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    var theme = saved === 'dark' || saved === 'light' ? saved : (prefersDark ? 'dark' : 'light');
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.documentElement.dataset.theme = theme;
  } catch (e) {}
})();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-screen bg-[var(--bg)] text-[var(--fg)] font-sans antialiased selection:bg-[var(--accent-soft)] selection:text-[var(--accent)]">
        {children}
      </body>
    </html>
  );
}
