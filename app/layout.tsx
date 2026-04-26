import Link from "next/link";
import "./globals.css";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500&family=JetBrains+Mono:wght@400;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <nav className="app-nav" aria-label="Primary navigation">
          <Link href="/chat">Chat</Link>
          <Link href="/eval">Behavior tests</Link>
          <Link href="/learning">Learning</Link>
          <Link href="/api/auth/logout">Logout</Link>
        </nav>
        {children}
      </body>
    </html>
  );
}
