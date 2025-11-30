// app/layout.tsx
import "./globals.css";
import Link from "next/link";
import { Providers } from "./providers";

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        {/* Navigation */}
        <nav className="bg-gray-800 text-white p-4">
          <div className="container mx-auto flex gap-6">
            <Link href="/" className="hover:text-blue-400">
              Home
            </Link>
            <Link href="/analysis" className="hover:text-blue-400">
              Analysis
            </Link>
            <Link href="/clustering" className="hover:text-blue-400">
              Clustering
            </Link>
          </div>
        </nav>

        {/* Page content */}
        <Providers>
          <main>{children}</main>
        </Providers>
      </body>
    </html>
  );
}
