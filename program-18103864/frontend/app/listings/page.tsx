// app/listings/page.tsx
"use client";

import React, { useCallback, useEffect, useState } from "react";
import { PublicKey } from "@solana/web3.js";
import { BN } from "@coral-xyz/anchor";
import { useContract } from "@/contexts/ContractProvider";
import { LAMPORTS_PER_SOL } from "@solana/web3.js";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertCircle, ShoppingCart } from "lucide-react";
import Image from "next/image";
import { Badge } from "@/components/ui/badge";
import { fetchNFTMetadata, type NFTMetadata } from "@/lib/metadata";
import { toast } from "react-toastify";

interface Listing {
  publicKey: PublicKey;
  account: {
    seller: PublicKey;
    mint: PublicKey;
    price: BN;
    createdAt: BN;
    isActive: boolean;
  };
}

interface ListingWithMetadata extends Listing {
  metadata: NFTMetadata;
}

export default function ListingsPage() {
  const { program, connection, pub, buyNft } = useContract();
  const [listings, setListings] = useState<ListingWithMetadata[]>([]);
  const [loading, setLoading] = useState(true);
  const [buying, setBuying] = useState<string | null>(null);

  const fetchListings = useCallback(async () => {
    if (!program) {
      console.log("Program not initialized");
      return;
    }

    try {
      setLoading(true);
      console.log("Fetching all listings from blockchain...");

      // Fetch all listing accounts
      const allListings = await program.account.listing.all();
      console.log(`Found ${allListings.length} listings`);

      // Filter active listings and fetch metadata
      const activeListingsWithMetadata = await Promise.all(
        allListings
          .filter(listing => listing.account.isActive)
          .map(async (listing) => {
            const metadata = await fetchNFTMetadata(connection, listing.account.mint);
            
            return {
              ...listing,
              metadata: metadata || {
                name: "Unknown NFT",
                symbol: "???",
                uri: "",
              }
            } as ListingWithMetadata;
          })
      );

      setListings(activeListingsWithMetadata);
      console.log(`Displaying ${activeListingsWithMetadata.length} active listings`);
    } catch (error) {
      console.error("Error fetching listings:", error);
      toast.error("Failed to fetch listings");
    } finally {
      setLoading(false);
    }
  }, [program, connection]);

  useEffect(() => {
    fetchListings();
  }, [fetchListings]);

  const handleBuy = async (listing: ListingWithMetadata) => {
    if (!pub) {
      toast.error("Please connect your wallet");
      return;
    }

    if (listing.account.seller.equals(pub)) {
      toast.error("You cannot buy your own NFT");
      return;
    }

    setBuying(listing.publicKey.toString());

    try {
      const signature = await buyNft({
        mint: listing.account.mint,
        seller: listing.account.seller,
      });

      toast.success("NFT purchased successfully!", {
        data: `Transaction: ${signature.slice(0, 8)}...`,
      });

      // Refresh listings
      await fetchListings();
    } catch (error) {
      console.error("Error buying NFT:", error);
      toast.error("Failed to buy NFT");
    } finally {
      setBuying(null);
    }
  };

  const formatPrice = (price: BN) => {
    return (price.toNumber() / LAMPORTS_PER_SOL).toFixed(4);
  };

  const formatDate = (timestamp: BN) => {
    return new Date(timestamp.toNumber() * 1000).toLocaleDateString();
  };

  if (loading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <h1 className="text-3xl font-bold mb-8">NFT Marketplace</h1>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {[...Array(8)].map((_, i) => (
            <Card key={i}>
              <CardHeader>
                <Skeleton className="h-48 w-full rounded-md" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-4 w-3/4 mb-2" />
                <Skeleton className="h-4 w-1/2" />
              </CardContent>
              <CardFooter>
                <Skeleton className="h-10 w-full" />
              </CardFooter>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (listings.length === 0) {
    return (
      <div className="container mx-auto px-4 py-8">
        <h1 className="text-3xl font-bold mb-8">NFT Marketplace</h1>
        <div className="text-center py-12">
          <AlertCircle className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <p className="text-lg text-muted-foreground">No active listings found</p>
          <p className="text-sm text-muted-foreground mt-2">
            Check back later or create your own listing!
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold">NFT Marketplace</h1>
        <Badge variant="secondary" className="text-lg px-3 py-1">
          {listings.length} Active Listings
        </Badge>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {listings.map((listing) => (
          <Card key={listing.publicKey.toString()} className="overflow-hidden hover:shadow-lg transition-shadow">
            <CardHeader className="p-0">
              <div className="aspect-square relative bg-muted">
                {listing.metadata.image ? (
                  <Image
                    src={listing.metadata.image}
                    alt={listing.metadata.name}
                    fill
                    className="object-cover"
                    sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                    onError={(e) => {
                      e.currentTarget.src = "/placeholder-nft.png";
                    }}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <AlertCircle className="w-12 h-12 text-muted-foreground" />
                  </div>
                )}
              </div>
            </CardHeader>
            <CardContent className="p-4">
              <CardTitle className="text-lg mb-2">{listing.metadata.name}</CardTitle>
              {listing.metadata.description && (
                <p className="text-sm text-muted-foreground line-clamp-2 mb-3">
                  {listing.metadata.description}
                </p>
              )}
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Price</span>
                  <span className="font-semibold">{formatPrice(listing.account.price)} SOL</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Listed</span>
                  <span className="text-sm">{formatDate(listing.account.createdAt)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Seller</span>
                  <span className="text-sm font-mono">
                    {listing.account.seller.toString().slice(0, 4)}...
                    {listing.account.seller.toString().slice(-4)}
                  </span>
                </div>
              </div>
            </CardContent>
            <CardFooter className="p-4 pt-0">
              <Button
                className="w-full"
                onClick={() => handleBuy(listing)}
                disabled={buying === listing.publicKey.toString() || listing.account.seller.equals(pub || PublicKey.default)}
              >
                {buying === listing.publicKey.toString() ? (
                  <>Processing...</>
                ) : listing.account.seller.equals(pub || PublicKey.default) ? (
                  <>Your Listing</>
                ) : (
                  <>
                    <ShoppingCart className="w-4 h-4 mr-2" />
                    Buy Now
                  </>
                )}
              </Button>
            </CardFooter>
          </Card>
        ))}
      </div>
    </div>
  );
}