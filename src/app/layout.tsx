import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Kantumruy_Pro, Noto_Sans_Khmer } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const kantumruyPro = Kantumruy_Pro({
  variable: "--font-khmer-sans",
  subsets: ["khmer"],
  weight: "variable",
  display: "swap",
});

const notoSansKhmer = Noto_Sans_Khmer({
  variable: "--font-khmer-noto",
  subsets: ["khmer"],
  weight: "variable",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Report Studio — Multi-Property PMS Analytics",
  description:
    "Customizable hospitality report builder, multi-property admin console, and client export portal for InnGenius PMS.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const COLOR_SCHEME_INIT_SCRIPT = `(function(){try{var m=document.querySelector('meta[name="color-scheme"]');var s=localStorage.getItem("color-scheme");if(!m)return;if(s==="system"){m.content="light dark";}else if(s==="dark"){m.content="dark";}else{m.content="light";}}catch(e){}})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${kantumruyPro.variable} ${notoSansKhmer.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <meta name="color-scheme" content="light" />
        <script dangerouslySetInnerHTML={{ __html: COLOR_SCHEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
