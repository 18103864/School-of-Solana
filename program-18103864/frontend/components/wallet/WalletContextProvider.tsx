// components/solana/WalletContextProvider.tsx
"use client";

import { FC, PropsWithChildren, useMemo } from "react";
import { ConnectionProvider, WalletProvider } from "@solana/wallet-adapter-react";
import { PhantomWalletAdapter } from "@solana/wallet-adapter-phantom";
import { SolflareWalletAdapter } from "@solana/wallet-adapter-solflare";
import { DEFAULT_RPC } from "@/lib/solana";
import { ContractProvider } from "@/contexts/ContractProvider";

const ProvidersInner: FC<PropsWithChildren> = ({ children }) => {
  const endpoint = DEFAULT_RPC;
  const wallets = useMemo(
    () => [
      new PhantomWalletAdapter(),
      new SolflareWalletAdapter(),
    ],
    []
  );


  return (
    <ConnectionProvider endpoint={endpoint}>
      <WalletProvider wallets={wallets} autoConnect>
        <ContractProvider>
          {children}
        </ContractProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
};

const WalletContextProvider: FC<PropsWithChildren> = ({ children }) => {
  return (
      <ProvidersInner>{children}</ProvidersInner>
  );
};

export default WalletContextProvider;