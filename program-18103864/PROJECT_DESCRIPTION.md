# Project Description

**Deployed Frontend URL:** http://156.67.216.82 (deployed on a vps)

**Solana Program ID:** Gyp5WVc2fB8XL1YbZSJJuWP6SXXXZQuy9p3W8iQ462QJ

## Project Overview

### Description
A curated NFT marketplace built on Solana that combines creation and trading functionality. Users can mint new NFTs directly through the platform and list them for sale, creating a closed-loop ecosystem for digital art. The marketplace operates on a "creation-first" model where only NFTs minted through the platform can be listed, ensuring quality control and metadata consistency. This approach provides creators with an integrated workflow from minting to selling while maintaining marketplace integrity and technical reliability through standardized NFT formats.

### Key Features
- **NFT Creation:** Mint new NFTs with custom metadata using Metaplex Token Metadata standard, including name, symbol, URI, and royalty settings
- **Marketplace Listing:** List platform-created NFTs for sale with custom pricing and automatic escrow protection
- **Secure Trading:** Buy NFTs with automatic payment distribution, marketplace fee collection, and secure escrow transfer
- **Price Management:** Update listing prices or cancel listings at any time while maintaining escrow security
- **Profile Dashboard:** View owned NFTs, manage active listings, and track sales history in a comprehensive user interface
- **Fee Configuration:** Configurable marketplace fees (max 10%) with transparent distribution to platform authority
- **Quality Assurance:** Curated ecosystem ensuring all listed NFTs follow platform standards and metadata consistency
  
### How to Use the dApp
1. **Connect Wallet** - Connect your Phantom or Solflare wallet to access all marketplace features
2. **Create NFTs:** Navigate to the creation page and mint new NFTs with custom name, symbol, metadata URI, and royalty percentages
3. **Browse Marketplace:** Explore all active listings with detailed metadata, images, pricing, and seller information
4. **List for Sale:** Visit your profile page to list your platform-created NFTs at your desired price with automatic escrow
5. **Purchase NFTs:** Buy any listed NFT with one-click purchasing, automatic payment distribution, and immediate ownership transfer
6. **Manage Portfolio:** Update listing prices, cancel active listings, or view your complete NFT collection from your profile dashboard

## Program Architecture
The NFT Marketplace implements a sophisticated multi-account architecture with secure escrow mechanisms, configurable fee structures, and comprehensive ownership validation. The program leverages Solana's Program Derived Addresses for deterministic account management and integrates seamlessly with Metaplex Token Metadata standards for NFT creation and validation.

### PDA Usage
The program uses Program Derived Addresses to create predictable, secure account addresses for marketplace infrastructure and individual NFT listings, ensuring deterministic addressing and preventing account collisions.

**PDAs Used:**
- **Marketplace PDA:** Derived from seeds `["marketplace"]` - stores global marketplace configuration including authority, fee percentages, total sales, and trading volume statistics
- **Listing PDA:** Derived from seeds `["listing", mint_pubkey]` - creates unique listing accounts for each NFT with deterministic addressing, preventing duplicate listings and ensuring secure escrow management
- **Metadata PDA:** Derived from Metaplex seeds `["metadata", token_metadata_program_id, mint_pubkey]` - follows standard Metaplex metadata account derivation for NFT metadata storage and validation

### Program Instructions
The marketplace implements seven core instructions covering the complete NFT lifecycle from creation to trading, with comprehensive security validation and error handling throughout.

**Instructions Implemented:**
- **Initialize Marketplace:** Sets up the global marketplace with designated authority and initial fee structure (one-time setup)
- **Create NFT:** Mints new NFTs with Metaplex metadata integration including creator verification, royalty settings, and metadata URI
- **Create Listing:** Lists platform NFTs for sale with automatic escrow transfer, price validation, and listing account creation
- **Buy NFT:** Purchases listed NFTs with secure payment distribution, marketplace fee collection, and automatic escrow release
- **Cancel Listing:** Allows sellers to remove active listings and reclaim their NFTs from secure escrow storage
- **Update Listing Price:** Enables price modifications for active listings without requiring re-escrow or additional fees
- **Update Marketplace Fee:** Administrative function for fee adjustments (authority only, maximum 10% limit enforced)

### Account Structure
The program uses two primary account structures to manage marketplace state and individual listing information with comprehensive data validation and security constraints.

```rust
#[account]
pub struct Marketplace {
    pub authority: Pubkey,      // Platform authority for fee collection and administrative functions
    pub fee_percent: u64,       // Marketplace fee in basis points (max 1000 = 10%)
    pub total_sales: u64,       // Total number of completed sales for platform statistics
    pub total_volume: u64,      // Total trading volume in lamports for revenue tracking
    pub bump: u8,               // PDA bump seed for secure account derivation
}

#[account]
pub struct Listing {
    pub seller: Pubkey,         // NFT owner who created the listing (verified ownership)
    pub mint: Pubkey,           // The NFT mint address being sold (unique identifier)
    pub price: u64,             // Sale price in lamports (validated > 0)
    pub created_at: i64,        // Unix timestamp of listing creation for sorting/filtering
    pub is_active: bool,        // Whether the listing is currently active and purchasable
    pub bump: u8,               // PDA bump seed for secure account derivation
}

## Testing

### Test Coverage
Comprehensive test suite covering all instructions with both successful operations and error conditions to ensure program security and reliability.

**Happy Path Tests:**
- **Initialize Marketplace**: Successfully creates marketplace with proper authority assignment and fee configuration
- **Create NFT**: Mints NFTs with complete Metaplex metadata integration and creator verification
- **Create Listing**: Lists NFTs with automatic escrow transfer and proper account initialization
- **Buy NFT**: Completes purchases with accurate payment distribution and NFT ownership transfer
- **Cancel Listing**: Returns NFTs to sellers and properly deactivates listing accounts
- **Update Listing Price**: Modifies pricing while maintaining listing integrity and escrow security
- **Update Marketplace Fee**: Administrative fee adjustments with proper authority validation

**Unhappy Path Tests:**
- **Double Initialization**: Fails when trying to initialize marketplace that already exists
- **Unauthorized Operations**: Fails when non-owners try to list, cancel, or update others NFTs
- **Invalid Pricing**: Fails when attempting zero, negative, or unreasonable pricing
- **Insufficient Funds**: Fails when buyers attempt purchase without adequate balance
- **Inactive Listing Operations**: Fails when trying to operate on cancelled or completed listings
- **Excessive Fee Setting**: Fails when trying to set marketplace fees above 10% maximum
- **Ownership Validation**: Fails when trying to list NFTs not owned by the seller

### Running Tests
```bash
yarn install    # install dependencies
anchor test     # run tests
```

### Additional Notes for Evaluators

This was an ambitious first Solana project that pushed me deep into the complexities of on-chain program architecture! The biggest challenges were implementing secure escrow mechanisms (preventing reentrancy attacks while maintaining usability) and integrating with Metaplex's metadata standards (dealing with cross-program invocations and account derivations). The "creation-first" marketplace design was a conscious architectural decision after encountering compatibility issues with external NFTs - rather than building complex validation for arbitrary formats, I chose a curated approach that ensures technical reliability and quality control.