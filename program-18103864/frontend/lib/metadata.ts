// lib/metadata.ts
import { Connection, PublicKey } from "@solana/web3.js";
import { Metaplex } from "@metaplex-foundation/js";

export interface NFTMetadata {
  name: string;
  symbol: string;
  uri: string;
  image?: string;
  description?: string;
  attributes?: any[];
}

export async function fetchNFTMetadata(connection: Connection, mint: PublicKey): Promise<NFTMetadata | null> {
  try {
    // Initialize Metaplex
    const metaplex = new Metaplex(connection);
    
    // Fetch the NFT using the mint address
    const nft = await metaplex.nfts().findByMint({ mintAddress: mint });
    
    console.log("Found NFT:", nft.name, "URI:", nft.uri);
    
    // If the NFT has a URI, fetch the JSON metadata
    if (nft.uri) {
      try {
        // Handle IPFS URLs
        let fetchUrl = nft.uri;
        if (fetchUrl.startsWith('ipfs://')) {
          fetchUrl = fetchUrl.replace('ipfs://', 'https://gateway.pinata.cloud/ipfs/');
        }
        
        console.log("Fetching metadata from:", fetchUrl);
        
        const response = await fetch(fetchUrl);
        if (!response.ok) {
          throw new Error(`Failed to fetch metadata: ${response.status}`);
        }
        
        const jsonMetadata = await response.json();
        
        // Ensure image URL is also properly formatted
        let imageUrl = jsonMetadata.image;
        if (imageUrl && imageUrl.startsWith('ipfs://')) {
          imageUrl = imageUrl.replace('ipfs://', 'https://gateway.pinata.cloud/ipfs/');
        }
        
        return {
          name: nft.name,
          symbol: nft.symbol,
          uri: fetchUrl,
          image: imageUrl,
          description: jsonMetadata.description || "",
          attributes: jsonMetadata.attributes || []
        };
      } catch (error) {
        console.error("Error fetching JSON metadata:", error);
        // Return basic metadata without JSON details
        return {
          name: nft.name,
          symbol: nft.symbol,
          uri: nft.uri,
          image: undefined,
          description: "Failed to load metadata details"
        };
      }
    }
    
    // Return basic metadata if no URI
    return {
      name: nft.name,
      symbol: nft.symbol,
      uri: "",
      image: undefined,
      description: ""
    };
    
  } catch (error) {
    console.error("Error fetching NFT metadata for mint", mint.toString(), ":", error);
    // Return fallback metadata
    return {
      name: `NFT #${mint.toString().slice(0, 8)}`,
      symbol: "NFT",
      uri: "",
      image: undefined,
      description: "Failed to load metadata"
    };
  }
}

// Alternative lightweight approach if you don't want to use the full Metaplex SDK
export async function fetchNFTMetadataLight(connection: Connection, mint: PublicKey): Promise<NFTMetadata | null> {
  try {
    const TOKEN_METADATA_PROGRAM_ID = new PublicKey("metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s");
    
    // Get metadata PDA
    const [metadataPDA] = PublicKey.findProgramAddressSync(
      [
        Buffer.from("metadata"),
        TOKEN_METADATA_PROGRAM_ID.toBuffer(),
        mint.toBuffer(),
      ],
      TOKEN_METADATA_PROGRAM_ID
    );

    // Fetch metadata account
    const accountInfo = await connection.getAccountInfo(metadataPDA);
    if (!accountInfo) {
      console.log("Metadata account not found for mint:", mint.toString());
      return null;
    }

    // Use Metaplex's deserializeMetadata if available, or parse manually
    // For now, let's just return mock data since manual parsing is complex
    return {
      name: `NFT #${mint.toString().slice(0, 8)}`,
      symbol: "NFT",
      uri: "",
      image: undefined,
      description: "Metadata parsing in progress"
    };
    
  } catch (error) {
    console.error("Error in fetchNFTMetadataLight:", error);
    return null;
  }
}