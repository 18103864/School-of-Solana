// lib/actions.ts - Add this function and update createListing
import { Connection, PublicKey } from '@solana/web3.js'
import { AnchorWallet } from '@solana/wallet-adapter-react'
import { AnchorProvider, BN, Program } from '@coral-xyz/anchor'
import { Metaplex, Nft, Sft, Metadata } from '@metaplex-foundation/js'
import { getAssociatedTokenAddressSync } from '@solana/spl-token'
import type { NftMarketplaceV2 } from './idl/nft_marketplace_v2'
import idlJson from './idl/nft_marketplace_v2.json'
import { PDA } from './solana'

export type OwnedNft = { 
  mint: string; 
  name?: string; 
  image?: string; 
  symbol?: string; 
  uri?: string 
}

export type ListingItem = {
  mint: string
  seller: string
  price: string
  createdAt: number
  isActive: boolean
  image?: string
  name?: string
  symbol?: string
}

export async function getOwnedNftsWithMetadata(
  connection: Connection,
  publicKey: PublicKey
): Promise<OwnedNft[]> {
  try {
    const metaplex = Metaplex.make(connection)
    const nfts = await metaplex.nfts().findAllByOwner({ owner: publicKey })

    const results: OwnedNft[] = []
    
    for (const item of nfts) {
      try {
        let nftData: Nft | Sft | null = null
        
        if ('mintAddress' in item) {
          nftData = await metaplex.nfts().load({ metadata: item as Metadata })
        } else {
          nftData = item as Nft | Sft
        }

        if (nftData) {
          const mintAddress = ('mintAddress' in nftData ? nftData.mintAddress : nftData.address) as PublicKey
          
          results.push({
            mint: mintAddress.toBase58(),
            name: nftData.name || 'Untitled',
            symbol: nftData.symbol || '',
            uri: nftData.uri || '',
            image: nftData.json?.image || ''
          })
        }
      } catch (error) {
        console.warn('Failed to load NFT metadata:', error)
        if ('mintAddress' in item) {
          const mintAddress = (item as any).mintAddress as PublicKey
          results.push({
            mint: mintAddress.toBase58(),
            name: 'Unknown NFT',
            symbol: '',
            uri: '',
            image: ''
          })
        }
      }
    }

    return results
  } catch (error) {
    console.error('Error fetching owned NFTs:', error)
    return []
  }
}

export async function checkExistingListing(
  connection: Connection,
  wallet: AnchorWallet,
  mint: string
): Promise<{ exists: boolean; listing?: any }> {
  try {
    const provider = new AnchorProvider(connection, wallet, { commitment: 'confirmed' })
    const idl = idlJson as unknown as NftMarketplaceV2
    const program = new Program<NftMarketplaceV2>(idl, provider)

    const mintPk = new PublicKey(mint)
    const [listingPda] = PDA.listing(mintPk)
    
    try {
      const listing = await program.account.listing.fetch(listingPda)
      return { exists: true, listing }
    } catch (error) {
      // Account doesn't exist
      return { exists: false }
    }
  } catch (error) {
    console.error('Error checking existing listing:', error)
    return { exists: false }
  }
}

export async function getListingForMint(program: Program<NftMarketplaceV2>, mint: PublicKey) {
  try {
    const [listingPda] = PDA.listing(mint)
    const listing = await program.account.listing.fetch(listingPda)
    return listing
  } catch {
    return null
  }
}

export async function initializeMarketplace({
  connection,
  wallet,
  feePercent
}: {
  connection: Connection
  wallet: AnchorWallet
  feePercent: bigint
}) {
  const provider = new AnchorProvider(connection, wallet, { commitment: 'confirmed' })
  const idl = idlJson as unknown as NftMarketplaceV2
  const program = new Program<NftMarketplaceV2>(idl, provider)

  const [marketplacePda] = PDA.marketplace()
  
  const sig = await program.methods
    .initializeMarketplace(new BN(feePercent.toString()))
    .accountsPartial({
      marketplace: marketplacePda,
      authority: wallet.publicKey,
    })
    .rpc()
    
  return sig
}

export async function createListing({
  connection,
  wallet,
  mint,
  priceLamports
}: {
  connection: Connection
  wallet: AnchorWallet
  mint: string
  priceLamports: bigint
}) {
  // First check if listing already exists
  const { exists, listing } = await checkExistingListing(connection, wallet, mint)
  
  if (exists) {
    if (listing.isActive && listing.seller.toBase58() === wallet.publicKey.toBase58()) {
      throw new Error('This NFT is already listed by you. Cancel the existing listing first or update the price.')
    } else if (exists && listing.isActive) {
      throw new Error('This NFT is already listed by someone else.')
    } else if (exists && !listing.isActive) {
      throw new Error('This NFT has an inactive listing. Please contact support to resolve this issue.')
    }
  }

  const provider = new AnchorProvider(connection, wallet, { commitment: 'confirmed' })
  const idl = idlJson as unknown as NftMarketplaceV2
  const program = new Program<NftMarketplaceV2>(idl, provider)

  const mintPk = new PublicKey(mint)
  const [listingPda] = PDA.listing(mintPk)
  const [metadataPda] = PDA.metadata(mintPk)
  const sellerTokenAccount = getAssociatedTokenAddressSync(mintPk, wallet.publicKey)
  const escrowToken = getAssociatedTokenAddressSync(mintPk, listingPda, true)

  const sig = await program.methods
    .createListing(new BN(priceLamports.toString()))
    .accountsPartial({
      listing: listingPda,
      seller: wallet.publicKey,
      mint: mintPk,
      sellerTokenAccount,
      escrowTokenAccount: escrowToken,
      metadata: metadataPda,
    })
    .rpc()

  return sig
}

export async function cancelListing({
  connection,
  wallet,
  mint
}: {
  connection: Connection
  wallet: AnchorWallet
  mint: string
}) {
  const provider = new AnchorProvider(connection, wallet, { commitment: 'confirmed' })
  const idl = idlJson as unknown as NftMarketplaceV2
  const program = new Program<NftMarketplaceV2>(idl, provider)

  const mintPk = new PublicKey(mint)
  const [listingPda] = PDA.listing(mintPk)
  const escrowToken = getAssociatedTokenAddressSync(mintPk, listingPda, true)
  const sellerToken = getAssociatedTokenAddressSync(mintPk, wallet.publicKey)

  const sig = await program.methods
    .cancelListing()
    .accountsPartial({
      listing: listingPda,
      seller: wallet.publicKey,
      mint: mintPk,
      escrowTokenAccount: escrowToken,
      sellerTokenAccount: sellerToken,
    })
    .rpc()

  return sig
}

export async function updateListingPrice({
  connection,
  wallet,
  mint,
  newPriceLamports
}: {
  connection: Connection
  wallet: AnchorWallet
  mint: string
  newPriceLamports: bigint
}) {
  const provider = new AnchorProvider(connection, wallet, { commitment: 'confirmed' })
  const idl = idlJson as unknown as NftMarketplaceV2
  const program = new Program<NftMarketplaceV2>(idl, provider)

  const mintPk = new PublicKey(mint)
  const [listingPda] = PDA.listing(mintPk)

  const sig = await program.methods
    .updateListingPrice(new BN(newPriceLamports.toString()))
    .accountsPartial({
      listing: listingPda,
      seller: wallet.publicKey,
      mint: mintPk,
    })
    .rpc()

  return sig
}