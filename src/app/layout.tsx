import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Alerta Clara",
  description: "Reportes de emergencia ciudadanos con análisis de IA — demo DevFest CDMX 2026",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="es"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-zinc-50 text-zinc-900 font-sans">
        <div className="bg-red-700 text-white text-center text-xs sm:text-sm font-semibold px-3 py-2" role="note">
          DEMO · DevFest CDMX 2026 · Datos ficticios. No es un servicio real de emergencias: en una emergencia real llama al 911.
        </div>
        {children}
      </body>
    </html>
  );
}
