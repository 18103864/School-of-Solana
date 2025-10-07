// app/page.tsx
"use client";

import React, { useCallback, useEffect, useState } from "react";
import { PublicKey } from "@solana/web3.js";
import { BN } from "@coral-xyz/anchor";
import { useContract } from "@/contexts/ContractProvider";
import { LAMPORTS_PER_SOL } from "@solana/web3.js";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertCircle, ShoppingCart, TrendingUp, Users, Package } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { fetchNFTMetadata, type NFTMetadata } from "@/lib/metadata";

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

export default function HomePage() {
  const { program, connection } = useContract();
  const [recentListings, setRecentListings] = useState<ListingWithMetadata[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalListings: 0,
    activeListings: 0,
    totalVolume: 0,
  });

  const fetchRecentListings = useCallback(async () => {
    if (!program) {
      console.log("Program not initialized");
      return;
    }

    try {
      setLoading(true);
      console.log("Fetching recent listings from blockchain...");

      // Fetch all listing accounts
      const allListings = await program.account.listing.all();
      
      // Calculate stats
      const activeListings = allListings.filter(l => l.account.isActive);
      setStats({
        totalListings: allListings.length,
        activeListings: activeListings.length,
        totalVolume: 0, // Would need to track sales for this
      });

      // Sort by creation date and take the 8 most recent active listings
      const sortedActiveListings = activeListings
        .sort((a, b) => b.account.createdAt.toNumber() - a.account.createdAt.toNumber())
        .slice(0, 8);

      // Fetch metadata for recent listings
      const listingsWithMetadata = await Promise.all(
        sortedActiveListings.map(async (listing) => {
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

      setRecentListings(listingsWithMetadata);
    } catch (error) {
      console.error("Error fetching listings:", error);
    } finally {
      setLoading(false);
    }
  }, [program, connection]);

  useEffect(() => {
    fetchRecentListings();
  }, [fetchRecentListings]);

  const formatPrice = (price: BN) => {
    return (price.toNumber() / LAMPORTS_PER_SOL).toFixed(4);
  };

  return (
    <div className="space-y-8">
      {/* Hero Section */}
      <section className="text-center py-12 space-y-4">
        <h1 className="text-4xl font-bold bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-transparent">
          Solana NFT Marketplace
        </h1>
        <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
          Discover, collect, and trade unique digital assets on the Solana blockchain
        </p>
        <div className="flex gap-4 justify-center pt-4">
          <Link href="/listings">
            <Button size="lg">
              Explore Marketplace
            </Button>
          </Link>
          <Link href="/create">
            <Button size="lg" variant="outline">
              Create NFT
            </Button>
          </Link>
        </div>
      </section>

      {/* Stats Section */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Listings</CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalListings}</div>
            <p className="text-xs text-muted-foreground">All time listings</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Listings</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.activeListings}</div>
            <p className="text-xs text-muted-foreground">Available now</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Volume</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalVolume} SOL</div>
            <p className="text-xs text-muted-foreground">Trading volume</p>
          </CardContent>
        </Card>
      </section>

      {/* Recent Listings Section */}
      <section>
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold">Recent Listings</h2>
          <Link href="/listings">
            <Button variant="ghost">
              View All →
            </Button>
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[...Array(4)].map((_, i) => (
              <Card key={i}>
                <CardHeader className="p-0">
                  <Skeleton className="h-48 w-full" />
                </CardHeader>
                <CardContent className="p-4">
                  <Skeleton className="h-4 w-3/4 mb-2" />
                  <Skeleton className="h-4 w-1/2" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : recentListings.length === 0 ? (
          <Card className="p-12">
            <div className="text-center">
              <AlertCircle className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-lg text-muted-foreground">No listings yet</p>
              <p className="text-sm text-muted-foreground mt-2">
                Be the first to create an NFT!
              </p>
              <Link href="/create">
                <Button className="mt-4">Create First NFT</Button>
              </Link>
            </div>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {recentListings.map((listing) => (
              <Card key={listing.publicKey.toString()} className="overflow-hidden hover:shadow-lg transition-shadow">
                <CardHeader className="p-0">
                  <div className="aspect-square relative bg-muted">
                    {listing.metadata.image ? (
                      <Image
                        src={listing.metadata.image}
                        alt={listing.metadata.name}
                        fill
                        className="object-cover"
                        sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 25vw"
                        onError={(e) => {
                          e.currentTarget.src = "/placeholder-nft.png";
                        }}
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <AlertCircle className="w-12 h-12 text-muted-foreground" />
                      </div>
                    )}
                    <Badge className="absolute top-2 right-2">New</Badge>
                  </div>
                </CardHeader>
                <CardContent className="p-4">
                  <h3 className="font-semibold truncate">{listing.metadata.name}</h3>
                  <p className="text-lg font-bold mt-2">{formatPrice(listing.account.price)} SOL</p>
                </CardContent>
                <CardFooter className="p-4 pt-0">
                  <Link href="/listings" className="w-full">
                    <Button className="w-full" size="sm">
                      <ShoppingCart className="w-4 h-4 mr-2" />
                      View Details
                    </Button>
                  </Link>
                </CardFooter>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}