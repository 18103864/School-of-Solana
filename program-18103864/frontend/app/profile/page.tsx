// app/profile/page.tsx - Update the imports at the top
"use client";

import React, { useCallback, useEffect, useState } from "react";
import { PublicKey } from "@solana/web3.js";
import { BN } from "@coral-xyz/anchor";
import { useAnchorWallet } from "@solana/wallet-adapter-react";
import { LAMPORTS_PER_SOL } from "@solana/web3.js";
import { TOKEN_PROGRAM_ID } from "@solana/spl-token";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertCircle, Package, Tag, Trash2, Edit3 } from "lucide-react";
import Image from "next/image";
import { Badge } from "@/components/ui/badge";
import { toast } from "react-toastify";
import { useContract } from "@/contexts/ContractProvider";
import { 
  getOwnedNftsWithMetadata, 
  createListing, 
  cancelListing, 
  updateListingPrice, 
  type OwnedNft, 
  type ListingItem, 
  checkExistingListing
} from "@/lib/actions";
import { fetchActiveListingsBySeller } from "@/lib/rpc";

export default function ProfilePage() {
  const wallet = useAnchorWallet();
  const { connection } = useContract();
  const [unlisted, setUnlisted] = useState<OwnedNft[]>([]);
  const [listed, setListed] = useState<ListingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [listPrice, setListPrice] = useState("1");
  const [listActionLoading, setListActionLoading] = useState("");
  const [editingPrice, setEditingPrice] = useState("");
  const [newPrice, setNewPrice] = useState("");

  // Add this to your profile page
const filterAlreadyListedNfts = async (nfts: OwnedNft[]) => {
  if (!wallet) return nfts;
  
  const filteredNfts = [];
  
  for (const nft of nfts) {
    try {
      const { exists, listing } = await checkExistingListing(connection, wallet, nft.mint);
      
      // Only include NFTs that don't have active listings
      if (!exists || (listing && !listing.isActive)) {
        filteredNfts.push(nft);
      }
    } catch (error) {
      // If we can't check, include the NFT
      filteredNfts.push(nft);
    }
  }
  
  return filteredNfts;
};

// Update your loadUserData function
const loadUserData = useCallback(async () => {
  if (!wallet?.publicKey) return;
  
  setLoading(true);
  try {
    const [allOwnedItems, activeListings] = await Promise.all([
      getOwnedNftsWithMetadata(connection, wallet.publicKey),
      fetchActiveListingsBySeller(wallet.publicKey.toBase58())
    ]);

    // Filter out items that are already listed
    const listedMints = new Set(activeListings.map((l: ListingItem) => l.mint));
    const unlistedCandidates = allOwnedItems.filter(item => !listedMints.has(item.mint));
    
    // Further filter to remove NFTs with existing listing accounts
    const unlistedItems = await filterAlreadyListedNfts(unlistedCandidates);

    setUnlisted(unlistedItems);
    setListed(activeListings);
  } catch (error) {
    console.error("Error loading user data:", error);
    toast.error("Failed to load NFTs");
  } finally {
    setLoading(false);
  }
}, [wallet?.publicKey, connection]);

  

  useEffect(() => {
    loadUserData();
  }, [loadUserData]);

  const solToLamports = (sol: number) => BigInt(Math.floor(sol * LAMPORTS_PER_SOL));

  

  // Update the onList function in your profile page
const onList = async (mint: string) => {
  if (!wallet) return;
  try {
    setListActionLoading(mint);
    const lamports = solToLamports(Number(listPrice));
    
    const sig = await createListing({ 
      connection, 
      wallet, 
      mint, 
      priceLamports: lamports 
    });
    
    toast.success(`Listed successfully! Tx: ${sig.slice(0, 8)}...`);
    await loadUserData();
  } catch (e: any) {
    console.error(e);
    
    if (e.message?.includes('already listed')) {
      toast.error('This NFT is already listed. Cancel the existing listing first.');
    } else if (e.message?.includes('already in use')) {
      toast.error('This NFT has a listing conflict. Try canceling any existing listing first.');
    } else if (e.message?.includes('AccountOwnedByWrongProgram')) {
      toast.error('This NFT is not compatible with this marketplace.');
    } else if (e.message?.includes('insufficient funds')) {
      toast.error('Insufficient SOL for transaction fees');
    } else if (e.message?.includes('User rejected')) {
      toast.error('Transaction cancelled by user');
    } else {
      toast.error(e.message || 'Failed to list NFT');
    }
  } finally {
    setListActionLoading('');
  }
};

  const onCancel = async (mint: string) => {
    if (!wallet) return;
    try {
      setListActionLoading(mint);
      const sig = await cancelListing({ connection, wallet, mint });
      toast.success(`Listing cancelled. Tx: ${sig}`);
      await loadUserData();
    } catch (e: any) {
      console.error(e);
      toast.error(e.message || 'Failed to cancel listing');
    } finally {
      setListActionLoading('');
    }
  };

  const onUpdatePrice = async (mint: string) => {
    if (!wallet || !newPrice) return;
    try {
      setListActionLoading(mint);
      const lamports = solToLamports(Number(newPrice));
      const sig = await updateListingPrice({ 
        connection, 
        wallet, 
        mint, 
        newPriceLamports: lamports 
      });
      toast.success(`Price updated. Tx: ${sig}`);
      setEditingPrice('');
      setNewPrice('');
      await loadUserData();
    } catch (e: any) {
      console.error(e);
      toast.error(e.message || 'Failed to update price');
    } finally {
      setListActionLoading('');
    }
  };

  const formatPrice = (priceString: string) => {
    return (Number(priceString) / LAMPORTS_PER_SOL).toFixed(4);
  };

  if (!wallet) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="text-center py-12">
          <AlertCircle className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <p className="text-lg text-muted-foreground">Please connect your wallet to view your profile</p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <h1 className="text-3xl font-bold mb-8">My Profile</h1>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {[...Array(8)].map((_, i) => (
            <Card key={i}>
              <CardHeader className="p-0">
                <Skeleton className="h-48 w-full" />
              </CardHeader>
              <CardContent className="p-4">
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

  return (
    <div className="container mx-auto px-4 py-8 space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">My Profile</h1>
        <div className="flex gap-4">
          <Badge variant="secondary" className="text-sm px-3 py-1">
            <Package className="w-4 h-4 mr-1" />
            {unlisted.length} Owned
          </Badge>
          <Badge variant="secondary" className="text-sm px-3 py-1">
            <Tag className="w-4 h-4 mr-1" />
            {listed.length} Listed
          </Badge>
        </div>
      </div>

      {/* Unlisted NFTs Section */}
      <section>
        <h2 className="text-2xl font-semibold mb-4">Owned NFTs</h2>
        
        <div className="mb-4 flex items-center gap-2">
          <Label htmlFor="listPrice">List Price (SOL):</Label>
          <Input
            id="listPrice"
            type="number"
            step="0.1"
            min="0"
            value={listPrice}
            onChange={(e) => setListPrice(e.target.value)}
            className="w-32"
            placeholder="1.0"
          />
        </div>

        {unlisted.length === 0 ? (
          <Card className="p-8">
            <div className="text-center">
              <Package className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-lg text-muted-foreground">No unlisted NFTs</p>
              <p className="text-sm text-muted-foreground mt-2">
                Create some NFTs or they might all be listed already!
              </p>
            </div>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {unlisted.map((nft) => (
              <Card key={nft.mint} className="overflow-hidden">
                <CardHeader className="p-0">
                  <div className="aspect-square relative bg-muted">
                    {nft.image ? (
                      <Image
                        src={nft.image}
                        alt={nft.name || "NFT"}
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
                  </div>
                </CardHeader>
                <CardContent className="p-4">
                  <CardTitle className="text-lg mb-2">{nft.name || "Untitled"}</CardTitle>
                  <p className="text-sm text-muted-foreground">{nft.symbol}</p>
                </CardContent>
                <CardFooter className="p-4 pt-0">
                  
                </CardFooter>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Listed NFTs Section */}
      <section>
        <h2 className="text-2xl font-semibold mb-4">Listed NFTs</h2>
        
        {listed.length === 0 ? (
          <Card className="p-8">
            <div className="text-center">
              <Tag className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-lg text-muted-foreground">No active listings</p>
              <p className="text-sm text-muted-foreground mt-2">
                List some NFTs above to start selling!
              </p>
            </div>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {listed.map((listing) => (
              <Card key={listing.mint} className="overflow-hidden">
                <CardHeader className="p-0">
                  <div className="aspect-square relative bg-muted">
                    {listing.image ? (
                      <Image
                        src={listing.image}
                        alt={listing.name || "NFT"}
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
                    <Badge className="absolute top-2 right-2 bg-green-600">Listed</Badge>
                  </div>
                </CardHeader>
                <CardContent className="p-4">
                  <CardTitle className="text-lg mb-2">{listing.name || "Untitled"}</CardTitle>
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-muted-foreground">Price</span>
                      <span className="font-semibold">{formatPrice(listing.price)} SOL</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-muted-foreground">Listed</span>
                      <span className="text-sm">
                        {new Date(listing.createdAt * 1000).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                </CardContent>
                <CardFooter className="p-4 pt-0 space-y-2">
                  {editingPrice === listing.mint ? (
                    <div className="w-full space-y-2">
                      <Input
                        type="number"
                        step="0.1"
                        min="0"
                        value={newPrice}
                        onChange={(e) => setNewPrice(e.target.value)}
                        placeholder="New price in SOL"
                      />
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          onClick={() => onUpdatePrice(listing.mint)}
                          disabled={listActionLoading === listing.mint || !newPrice}
                          className="flex-1"
                        >
                          {listActionLoading === listing.mint ? "Updating..." : "Update"}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setEditingPrice('');
                            setNewPrice('');
                          }}
                          className="flex-1"
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="w-full flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setEditingPrice(listing.mint);
                          setNewPrice(formatPrice(listing.price));
                        }}
                        disabled={listActionLoading === listing.mint}
                        className="flex-1"
                      >
                        <Edit3 className="w-4 h-4 mr-1" />
                        Edit Price
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => onCancel(listing.mint)}
                        disabled={listActionLoading === listing.mint}
                        className="flex-1"
                      >
                        {listActionLoading === listing.mint ? (
                          "Cancelling..."
                        ) : (
                          <>
                            <Trash2 className="w-4 h-4 mr-1" />
                            Cancel
                          </>
                        )}
                      </Button>
                    </div>
                  )}
                </CardFooter>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}