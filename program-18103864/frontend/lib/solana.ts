// lib/solana.ts
import { PublicKey } from "@solana/web3.js";

export const PROGRAM_ID = new PublicKey(process.env.NEXT_PUBLIC_PROGRAM_ID!);
export const TOKEN_PROGRAM_ID = new PublicKey("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
export const ASSOCIATED_TOKEN_PROGRAM_ID = new PublicKey("ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL");
export const SYSTEM_PROGRAM_ID = new PublicKey("11111111111111111111111111111111");
export const TOKEN_METADATA_PROGRAM_ID = new PublicKey("metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s");

export const DEFAULT_RPC = process.env.NEXT_PUBLIC_SOLANA_RPC_URL || "https://api.devnet.solana.com";

// lib/solana.ts
export const PDA = {
  marketplace: () => 
    PublicKey.findProgramAddressSync(
      [Buffer.from("marketplace")],
      PROGRAM_ID
    ),
  
  listing: (mint: PublicKey) =>
    PublicKey.findProgramAddressSync(
      [Buffer.from("listing"), mint.toBuffer()],
      PROGRAM_ID
    ),
  
  metadata: (mint: PublicKey) =>
    PublicKey.findProgramAddressSync(
      [
        Buffer.from("metadata"),
        TOKEN_METADATA_PROGRAM_ID.toBuffer(),
        mint.toBuffer()
      ],
      TOKEN_METADATA_PROGRAM_ID // Note: This PDA is owned by Token Metadata Program
    ),
};