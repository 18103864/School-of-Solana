// app/api/metadata/route.ts
import { NextRequest, NextResponse } from 'next/server';

const PINATA_JWT = process.env.PINATA_JWT!;

export async function POST(request: NextRequest) {
  try {
    const metadata = await request.json();

    const pinataResponse = await fetch('https://api.pinata.cloud/pinning/pinJSONToIPFS', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${PINATA_JWT}`, // Use JWT token here
      },
      body: JSON.stringify({
        pinataContent: metadata,
        pinataMetadata: {
          name: `${metadata.name}-metadata`,
        },
      }),
    });

    const responseText = await pinataResponse.text();
    console.log('Pinata metadata response:', pinataResponse.status, responseText);

    if (!pinataResponse.ok) {
      throw new Error(`Failed to upload metadata to Pinata: ${responseText}`);
    }

    const pinataData = JSON.parse(responseText);
    const metadataUrl = `https://gateway.pinata.cloud/ipfs/${pinataData.IpfsHash}`;

    return NextResponse.json({ url: metadataUrl });
  } catch (error) {
    console.error('Metadata upload error:', error);
    return NextResponse.json(
      { error: 'Failed to upload metadata', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}