use anchor_lang::prelude::*;
use anchor_spl::token::Mint;
use crate::{state::*, errors::*};

#[derive(Accounts)]
pub struct UpdateListingPrice<'info> {
    #[account(
        mut,
        seeds = [b"listing", mint.key().as_ref()],
        bump = listing.bump,
        constraint = listing.seller == seller.key() @ MarketplaceError::UnauthorizedSeller
    )]
    pub listing: Account<'info, Listing>,
    
    pub seller: Signer<'info>,
    pub mint: Account<'info, Mint>,
}

pub fn handler(
    ctx: Context<UpdateListingPrice>,
    new_price: u64,
) -> Result<()> {
    let listing = &mut ctx.accounts.listing;
    
    require!(listing.is_active, MarketplaceError::ListingNotActive);
    require!(
        listing.seller == ctx.accounts.seller.key(),
        MarketplaceError::UnauthorizedSeller
    );
    require!(new_price > 0, MarketplaceError::InvalidPrice);

    let old_price = listing.price;
    listing.price = new_price;
    
    msg!("Listing price updated from {} to {} lamports", old_price, new_price);
    Ok(())
}