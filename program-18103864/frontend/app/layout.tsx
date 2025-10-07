// app/layout.tsx
import "./globals.css";
import WalletContextProvider from "@/components/wallet/WalletContextProvider";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import Link from "next/link";
import { ConnectWalletButton } from "@/components/ConnectWalletButton";

export const metadata = {
  title: "NFT Marketplace",
  description: "Solana NFT Marketplace (Anchor)"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <WalletContextProvider>
          <header className="sticky top-0 z-50 border-b border-slate-800 bg-foreground backdrop-blur">
            <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 text-background">
              <Link href="/" className="text-xl font-semibold hover:text-purple-500 transition-colors">
                NFT Market
              </Link>
              <nav className="flex gap-6">
                <Link className="hover:text-purple-500 transition-colors" href="/">
                  Home
                </Link>
                <Link className="hover:text-purple-500 transition-colors" href="/listings">
                  Marketplace
                </Link>
                <Link className="hover:text-purple-500 transition-colors" href="/create">
                  Create
                </Link>
                <Link className="hover:text-purple-500 transition-colors" href="/profile">
                  Profile
                </Link>
                {/* <Link className="hover:text-purple-500 transition-colors" href="/admin">
                  Admin
                </Link> */}
              </nav>
              <ConnectWalletButton />
            </div>
          </header>
          <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
          <ToastContainer theme="dark" position="bottom-right" />
        </WalletContextProvider>
      </body>
    </html>
  );
}