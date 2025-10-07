use anchor_lang::prelude::*;

pub mod constants;
pub mod errors;
pub mod instructions;
pub mod state;

pub use constants::*;
pub use errors::*;
pub use instructions::*;
pub use state::*;

declare_id!("DUGqfbeHwK329yehJmQKsHjAU7Sp4Bh3DuW1SpKRksGu");

#[program]
pub mod nft_marketplace_v2 {
    use super::*;

    pub fn initialize_marketplace(
        ctx: Context<InitializeMarketplace>,
        fee_percent: u64,
    ) -> Result<()> {
        instructions::initialize_marketplace::handler(ctx, fee_percent)
    }

    pub fn create_nft(
        ctx: Context<CreateNft>,
        name: String,
        symbol: String,
        uri: String,
        seller_fee_basis_points: u16,
    ) -> Result<()> {
        instructions::create_nft::handler(ctx, name, symbol, uri, seller_fee_basis_points)
    }

    pub fn create_listing(
        ctx: Context<CreateListing>,
        price: u64,
    ) -> Result<()> {
        instructions::create_listing::handler(ctx, price)
    }

    pub fn buy_nft(ctx: Context<BuyNft>) -> Result<()> {
        instructions::buy_nft::handler(ctx)
    }

    pub fn cancel_listing(ctx: Context<CancelListing>) -> Result<()> {
        instructions::cancel_listing::handler(ctx)
    }

    pub fn update_listing_price(
        ctx: Context<UpdateListingPrice>,
        new_price: u64,
    ) -> Result<()> {
        instructions::update_listing_price::handler(ctx, new_price)
    }

    pub fn update_marketplace_fee(
        ctx: Context<UpdateMarketplaceFee>,
        new_fee_percent: u64,
    ) -> Result<()> {
        instructions::update_marketplace_fee::handler(ctx, new_fee_percent)
    }
}