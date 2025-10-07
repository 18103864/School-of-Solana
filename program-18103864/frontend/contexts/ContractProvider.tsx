// contexts/ContractProvider.tsx
"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { AnchorProvider, BN, Program } from "@coral-xyz/anchor";
import { useAnchorWallet, useWallet } from "@solana/wallet-adapter-react";
import { ASSOCIATED_TOKEN_PROGRAM_ID, getAssociatedTokenAddressSync } from "@solana/spl-token";
import {
  Connection,
  Keypair,
  PublicKey,
  SystemProgram,
  SYSVAR_RENT_PUBKEY
} from "@solana/web3.js";
import type { NftMarketplaceV2 } from "@/lib/idl/nft_marketplace_v2";
import idlJson from "@/lib/idl/nft_marketplace_v2.json";
import { DEFAULT_RPC, PDA, TOKEN_METADATA_PROGRAM_ID, TOKEN_PROGRAM_ID } from "@/lib/solana";

type CreateNftParams = {
  name: string;
  symbol: string;
  uri: string;
  sellerFeeBasisPoints: number;
};

type CreateListingParams = {
  mint: PublicKey;
  priceLamports: BN | number | string;
};

type UpdateListingPriceParams = {
  mint: PublicKey;
  newPriceLamports: BN | number | string;
};

type BuyNftParams = {
  mint: PublicKey;
  seller?: PublicKey;
};

type ContractContextType = {
  connection: Connection;
  program?: Program<NftMarketplaceV2>;
  pub?: PublicKey;
  initializeMarketplace: (feePercent: BN | number | string) => Promise<string>;
  updateMarketplaceFee: (newFeePercent: BN | number | string) => Promise<string>;
  createNft: (params: CreateNftParams) => Promise<{ signature: string; mint: PublicKey }>;
  createListing: (params: CreateListingParams) => Promise<string>;
  updateListingPrice: (params: UpdateListingPriceParams) => Promise<string>;
  cancelListing: (mint: PublicKey) => Promise<string>;
  buyNft: (params: BuyNftParams) => Promise<string>;
};

const ContractContext = createContext<ContractContextType | null>(null);

export function useContract() {
  const ctx = useContext(ContractContext);
  if (!ctx) {
    throw new Error("useContract must be used within ContractProvider");
  }
  return ctx;
}

export const ContractProvider = ({ children }: { children: React.ReactNode }) => {
  const wallet = useAnchorWallet();
  const { publicKey, connected } = useWallet();
  const [program, setProgram] = useState<Program<NftMarketplaceV2> | undefined>();
  const connection = useMemo(() => new Connection(DEFAULT_RPC, "confirmed"), []);

  // Create a read-only provider for when wallet is not connected
  const readOnlyProvider = useMemo(() => {
    // Create a dummy wallet for read-only operations
    const dummyWallet = {
      publicKey: Keypair.generate().publicKey,
      signTransaction: async (tx: any) => tx,
      signAllTransactions: async (txs: any[]) => txs,
    };
    
    return new AnchorProvider(connection, dummyWallet as any, {
      commitment: "confirmed",
      preflightCommitment: "confirmed"
    });
  }, [connection]);

  useEffect(() => {
    try {
      const idl = idlJson as unknown as NftMarketplaceV2;
      
      if (wallet && publicKey && connected) {
        // Create a full provider when wallet is connected
        const provider = new AnchorProvider(connection, wallet, { 
          commitment: "confirmed",
          preflightCommitment: "confirmed"
        });
        
        const programInstance = new Program<NftMarketplaceV2>(idl, provider);
        setProgram(programInstance);
        console.log("Full program initialized with wallet");
      } else {
        // Create a read-only program when wallet is not connected
        const programInstance = new Program<NftMarketplaceV2>(idl, readOnlyProvider);
        setProgram(programInstance);
        console.log("Read-only program initialized");
      }
    } catch (error) {
      console.error("Error initializing program:", error);
    }
  }, [wallet, publicKey, connected, connection, readOnlyProvider]);

  const toBN = (v: BN | number | string) => (BN.isBN(v) ? v : new BN(v.toString()));

  const initializeMarketplace = useCallback(async (feePercent: BN | number | string) => {
    if (!program || !publicKey) throw new Error("Wallet not connected");
    
    const [marketplacePda] = PDA.marketplace();
    
    const sig = await program.methods
      .initializeMarketplace(toBN(feePercent))
      .accountsPartial({
        marketplace: marketplacePda,
        authority: publicKey,
        systemProgram: SystemProgram.programId
      })
      .rpc();
    
    return sig;
  }, [program, publicKey]);

  const updateMarketplaceFee = useCallback(async (newFeePercent: BN | number | string) => {
    if (!program || !publicKey) throw new Error("Wallet not connected");
    
    const [marketplacePda] = PDA.marketplace();
    
    const sig = await program.methods
      .updateMarketplaceFee(toBN(newFeePercent))
      .accountsPartial({
        marketplace: marketplacePda,
        authority: publicKey
      })
      .rpc();
    
    return sig;
  }, [program, publicKey]);

  const createNft = useCallback(async ({ name, symbol, uri, sellerFeeBasisPoints }: CreateNftParams) => {
    if (!program || !publicKey || !wallet) {
      console.error("Wallet check failed:", { program: !!program, publicKey: !!publicKey, wallet: !!wallet });
      throw new Error("Wallet not connected");
    }

    const mintKp = Keypair.generate();
    const mint = mintKp.publicKey;

    const [metadataPda] = PDA.metadata(mint);
    const tokenAccount = getAssociatedTokenAddressSync(mint, publicKey, false);

    console.log("Creating NFT with accounts:", {
      metadata: metadataPda.toBase58(),
      mint: mint.toBase58(),
      tokenAccount: tokenAccount.toBase58(),
      creator: publicKey.toBase58()
    });

    try {
      const signature = await program.methods
        .createNft(name, symbol, uri, sellerFeeBasisPoints)
        .accountsPartial({
          metadata: metadataPda,
          mint,
          tokenAccount,
          creator: publicKey,
          rent: SYSVAR_RENT_PUBKEY,
          systemProgram: SystemProgram.programId,
          tokenProgram: TOKEN_PROGRAM_ID,
          associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
          tokenMetadataProgram: TOKEN_METADATA_PROGRAM_ID
        })
        .signers([mintKp])
        .rpc();

      return { signature, mint };
    } catch (error) {
      console.error("Error creating NFT:", error);
      throw error;
    }
  }, [program, publicKey, wallet]);

  const createListing = useCallback(async ({ mint, priceLamports }: CreateListingParams) => {
  if (!program || !publicKey) throw new Error("Wallet not connected");

  const mintPubkey = new PublicKey(mint);
  const [listingPda] = PDA.listing(mintPubkey);
  const [metadataPda] = PDA.metadata(mintPubkey);
  const sellerTokenAccount = getAssociatedTokenAddressSync(mintPubkey, publicKey);
  const escrowToken = getAssociatedTokenAddressSync(mintPubkey, listingPda, true);

  console.log("Creating listing with accounts:", {
    listing: listingPda.toBase58(),
    mint: mintPubkey.toBase58(),
    metadata: metadataPda.toBase58(),
    sellerTokenAccount: sellerTokenAccount.toBase58(),
    escrowTokenAccount: escrowToken.toBase58(),
  });

  const sig = await program.methods
    .createListing(toBN(priceLamports))
    .accountsPartial({
      listing: listingPda,
      seller: publicKey,
      mint: mintPubkey, // Make sure this is the mint account, not metadata
      sellerTokenAccount,
      escrowTokenAccount: escrowToken,
      metadata: metadataPda,
      systemProgram: SystemProgram.programId,
      tokenProgram: TOKEN_PROGRAM_ID,
      associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
      tokenMetadataProgram: TOKEN_METADATA_PROGRAM_ID
    })
    .rpc();

  return sig;
}, [program, publicKey]);

  const updateListingPrice = useCallback(async ({ mint, newPriceLamports }: UpdateListingPriceParams) => {
    if (!program || !publicKey) throw new Error("Wallet not connected");
    
    const [listingPda] = PDA.listing(mint);

    const sig = await program.methods
      .updateListingPrice(toBN(newPriceLamports))
      .accountsPartial({
        listing: listingPda,
        seller: publicKey,
        mint
      })
      .rpc();

    return sig;
  }, [program, publicKey]);

  const cancelListing = useCallback(async (mint: PublicKey) => {
    if (!program || !publicKey) throw new Error("Wallet not connected");

    const [listingPda] = PDA.listing(mint);
    const escrowToken = getAssociatedTokenAddressSync(mint, listingPda, true);
    const sellerToken = getAssociatedTokenAddressSync(mint, publicKey);

    const sig = await program.methods
      .cancelListing()
      .accountsPartial({
        listing: listingPda,
        seller: publicKey,
        mint,
        escrowTokenAccount: escrowToken,
        sellerTokenAccount: sellerToken,
        tokenProgram: TOKEN_PROGRAM_ID
      })
      .rpc();

    return sig;
  }, [program, publicKey]);

  const buyNft = useCallback(async ({ mint, seller }: BuyNftParams) => {
    if (!program || !publicKey) throw new Error("Wallet not connected");

    const [listingPda] = PDA.listing(mint);
    const [marketplacePda] = PDA.marketplace();
    const buyerToken = getAssociatedTokenAddressSync(mint, publicKey);
    const escrowToken = getAssociatedTokenAddressSync(mint, listingPda, true);
    const [metadataPda] = PDA.metadata(mint);

    let sellerPk = seller;
    if (!sellerPk) {
      try {
        const listingAcc = await program.account.listing.fetch(listingPda);
        sellerPk = listingAcc.seller as PublicKey;
      } catch {
        throw new Error("Unable to fetch listing; please provide seller");
      }
    }

    const marketplaceAcc = await program.account.marketplace.fetch(marketplacePda);
    const marketplaceAuthority = marketplaceAcc.authority as PublicKey;

    const sig = await program.methods
      .buyNft()
      .accountsPartial({
        listing: listingPda,
        marketplace: marketplacePda,
        buyer: publicKey,
        seller: sellerPk!,
        marketplaceAuthority,
        mint,
        escrowTokenAccount: escrowToken,
        buyerTokenAccount: buyerToken,
        metadata: metadataPda,
        tokenProgram: TOKEN_PROGRAM_ID,
        associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
        tokenMetadataProgram: TOKEN_METADATA_PROGRAM_ID
      })
      .rpc();

    return sig;
  }, [program, publicKey]);

  const value: ContractContextType = {
    connection,
    program,
    pub: publicKey ?? undefined,
    initializeMarketplace,
    updateMarketplaceFee,
    createNft,
    createListing,
    updateListingPrice,
    cancelListing,
    buyNft
  };

  return <ContractContext.Provider value={value}>{children}</ContractContext.Provider>;
};