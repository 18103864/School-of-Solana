// lib/rpc.ts
import { Connection, PublicKey } from '@solana/web3.js'
import { AnchorProvider, Program } from '@coral-xyz/anchor'
import type { NftMarketplaceV2 } from './idl/nft_marketplace_v2'
import idlJson from './idl/nft_marketplace_v2.json'
import { fetchNFTMetadata } from './metadata'
import { DEFAULT_RPC } from './solana'
import type { ListingItem } from './actions'

export async function fetchActiveListingsBySeller(sellerAddress: string): Promise<ListingItem[]> {
  try {
    const connection = new Connection(DEFAULT_RPC, 'confirmed')
    
    // Create a dummy wallet for read-only operations
    const dummyWallet = {
      publicKey: new PublicKey(sellerAddress),
      signTransaction: async () => { throw new Error('Read-only') },
      signAllTransactions: async () => { throw new Error('Read-only') }
    }
    
    const provider = new AnchorProvider(connection, dummyWallet as any, { commitment: 'confirmed' })
    const idl = idlJson as unknown as NftMarketplaceV2
    const program = new Program<NftMarketplaceV2>(idl, provider)

    // Fetch all listings
    const allListings = await program.account.listing.all()
    
    // Filter by seller and active status
    const sellerListings = allListings.filter(listing => 
      listing.account.seller.toBase58() === sellerAddress && 
      listing.account.isActive
    )

    // Fetch metadata for each listing
    const listingsWithMetadata = await Promise.all(
      sellerListings.map(async (listing) => {
        const metadata = await fetchNFTMetadata(connection, listing.account.mint)
        
        return {
          mint: listing.account.mint.toBase58(),
          seller: listing.account.seller.toBase58(),
          price: listing.account.price.toString(),
          createdAt: listing.account.createdAt.toNumber(),
          isActive: listing.account.isActive,
          image: metadata?.image,
          name: metadata?.name,
          symbol: metadata?.symbol
        }
      })
    )

    return listingsWithMetadata
  } catch (error) {
    console.error('Error fetching seller listings:', error)
    return []
  }
}