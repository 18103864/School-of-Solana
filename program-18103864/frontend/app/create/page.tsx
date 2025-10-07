// app/create/page.tsx
"use client";

import React, { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useContract } from '@/contexts/ContractProvider';
import { useWallet } from '@solana/wallet-adapter-react';
import { LAMPORTS_PER_SOL } from '@solana/web3.js';
import { BN } from '@coral-xyz/anchor';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, CheckCircle, XCircle } from 'lucide-react';
import Image from 'next/image';
import { toast } from 'react-toastify';

export default function CreatePage() {
  const router = useRouter();
  const { createNft, createListing, program } = useContract();
  const { connected } = useWallet();
  const [uploading, setUploading] = useState(false);
  const [mintingStatus, setMintingStatus] = useState<'idle' | 'uploading' | 'minting' | 'listing' | 'success' | 'error'>('idle');
  const [showMintingModal, setShowMintingModal] = useState(false);
  
  const [nft, setNft] = useState({
    name: '',
    description: '',
    image: '',
    price: '',
    royalty: '5'
  });

  const [imagePreview, setImagePreview] = useState<string | null>(null);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      // Create a preview
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);

      // Upload to Pinata
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        throw new Error('Failed to upload image');
      }

      const data = await response.json();
      setNft({ ...nft, image: data.url });
      
      toast.success('Image uploaded successfully!');
    } catch (error) {
      console.error('Upload error:', error);
      toast.error('Failed to upload image');
    } finally {
      setUploading(false);
    }
  };

  const handleMintAndList = useCallback(async () => {
    if (!nft.name || !nft.description || !nft.image || !nft.price) {
      toast.error('Please fill in all fields');
      return;
    }

    if (!program) {
      toast.error('Please connect your wallet first');
      return;
    }

    setMintingStatus('uploading');
    setShowMintingModal(true);

    try {
      // Create metadata JSON
      const metadata = {
        name: nft.name,
        description: nft.description,
        image: nft.image,
        attributes: [
          {
            trait_type: "Creator Royalty",
            value: `${nft.royalty}%`
          }
        ],
        properties: {
          category: "image",
          creators: [{
            share: 100
          }]
        }
      };

      // Upload metadata to Pinata
      const metadataResponse = await fetch('/api/metadata', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(metadata),
      });

      if (!metadataResponse.ok) {
        throw new Error('Failed to upload metadata');
      }

      const { url: metadataUri } = await metadataResponse.json();
      console.log('Metadata uploaded to:', metadataUri);

      setMintingStatus('minting');
      
      // Mint NFT
      const { signature: mintSig, mint } = await createNft({
        name: nft.name,
        symbol: 'NFT',
        uri: metadataUri,
        sellerFeeBasisPoints: parseInt(nft.royalty) * 100 // Convert percentage to basis points
      });

      console.log('NFT minted:', mintSig);
      toast.success('NFT minted successfully!');

      setMintingStatus('listing');

      // Create listing
      const priceLamports = new BN(parseFloat(nft.price) * LAMPORTS_PER_SOL);
      const listingSig = await createListing({
        mint,
        priceLamports
      });

      console.log('Listing created:', listingSig);
      
      setMintingStatus('success');
      toast.success('NFT listed successfully!');
      
      // Redirect to listings page after success
      setTimeout(() => {
        router.push('/listings');
      }, 2000);

    } catch (error) {
      console.error('Minting error:', error);
      setMintingStatus('error');
      toast.error(`Failed to mint NFT: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }, [nft, createNft, createListing, router, program]);

  const getMintingStatusMessage = () => {
    switch (mintingStatus) {
      case 'uploading':
        return 'Uploading metadata to IPFS...';
      case 'minting':
        return 'Minting your NFT...';
      case 'listing':
        return 'Creating marketplace listing...';
      case 'success':
        return 'NFT minted and listed successfully!';
      case 'error':
        return 'An error occurred. Please try again.';
      default:
        return '';
    }
  };

  if (!connected) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="text-center py-12">
          <h2 className="text-2xl font-bold mb-4">Connect Your Wallet</h2>
          <p className="text-muted-foreground">Please connect your wallet to create NFTs</p>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-2xl">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">Create New NFT</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div>
            <Label htmlFor="name">NFT Name</Label>
            <Input
              id="name"
              value={nft.name}
              onChange={(e) => setNft({ ...nft, name: e.target.value })}
              placeholder="Enter NFT name"
              className="mt-1"
            />
          </div>

          <div>
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={nft.description}
              onChange={(e) => setNft({ ...nft, description: e.target.value })}
              placeholder="Describe your NFT"
              className="mt-1"
              rows={4}
            />
          </div>

          <div>
            <Label htmlFor="image">Image</Label>
            <div className="mt-1 space-y-2">
              <Input
                id="image"
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                disabled={uploading}
                className="cursor-pointer"
              />
              {imagePreview && (
                <div className="relative w-full h-64 rounded-lg overflow-hidden bg-muted">
                  <Image
                    src={imagePreview}
                    alt="NFT Preview"
                    fill
                    className="object-contain"
                  />
                </div>
              )}
            </div>
          </div>

          <div>
            <Label htmlFor="price">Price (SOL)</Label>
            <Input
              id="price"
              type="number"
              step="0.01"
              value={nft.price}
              onChange={(e) => setNft({ ...nft, price: e.target.value })}
              placeholder="0.00"
              className="mt-1"
            />
          </div>

          <div>
            <Label htmlFor="royalty">Royalty (%)</Label>
            <Input
              id="royalty"
              type="number"
              min="0"
              max="50"
              value={nft.royalty}
              onChange={(e) => setNft({ ...nft, royalty: e.target.value })}
              placeholder="5"
              className="mt-1"
            />
            <p className="text-sm text-muted-foreground mt-1">
              Percentage of secondary sales that go to the creator
            </p>
          </div>

          <Button
            onClick={handleMintAndList}
            disabled={!nft.name || !nft.description || !nft.image || !nft.price || uploading}
            className="w-full"
            size="lg"
          >
            {uploading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Uploading...
              </>
            ) : (
              'Mint & List NFT'
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Minting Status Modal */}
      {showMintingModal && (
        <div className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <Card className="max-w-md w-full">
            <CardContent className="pt-6">
              <div className="flex flex-col items-center space-y-4">
                {mintingStatus === 'success' ? (
                  <CheckCircle className="w-16 h-16 text-green-500 animate-in zoom-in" />
                ) : mintingStatus === 'error' ? (
                  <XCircle className="w-16 h-16 text-red-500 animate-in zoom-in" />
                ) : (
                  <Loader2 className="w-16 h-16 animate-spin text-primary" />
                )}
                
                <h3 className="text-xl font-semibold text-center">
                  {mintingStatus === 'success' ? 'Success!' : mintingStatus === 'error' ? 'Error' : 'Processing...'}
                </h3>
                
                <p className="text-center text-muted-foreground">
                  {getMintingStatusMessage()}
                </p>

                {mintingStatus === 'error' && (
                  <Button onClick={() => setShowMintingModal(false)} variant="outline">
                    Close
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}