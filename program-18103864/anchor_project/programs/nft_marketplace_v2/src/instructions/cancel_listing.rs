use anchor_lang::prelude::*;
use anchor_spl::token::{Token, TokenAccount, Transfer, transfer, Mint};
use crate::{state::*, errors::*};

#[derive(Accounts)]
pub struct CancelListing<'info> {
    #[account(
        mut,
        seeds = [b"listing", mint.key().as_ref()],
        bump = listing.bump,
        constraint = listing.seller == seller.key() @ MarketplaceError::UnauthorizedSeller
    )]
    pub listing: Account<'info, Listing>,
    
    pub seller: Signer<'info>,
    pub mint: Account<'info, Mint>,

    #[account(
        mut,
        associated_token::mint = mint,
        associated_token::authority = listing,
    )]
    pub escrow_token_account: Account<'info, TokenAccount>,

    #[account(
        mut,
        associated_token::mint = mint,
        associated_token::authority = seller,
    )]
    pub seller_token_account: Account<'info, TokenAccount>,

    pub token_program: Program<'info, Token>,
}

pub fn handler(ctx: Context<CancelListing>) -> Result<()> {
    // Extract authority account info before mutable borrow
    let listing_authority = ctx.accounts.listing.to_account_info();
    
    let listing = &mut ctx.accounts.listing;
    
    require!(listing.is_active, MarketplaceError::ListingNotActive);
    require!(
        listing.seller == ctx.accounts.seller.key(),
        MarketplaceError::UnauthorizedSeller
    );

    // Transfer NFT back to seller from escrow
    let mint_key = ctx.accounts.mint.key();
    let bump = listing.bump;
    let seeds = &[
        b"listing",
        mint_key.as_ref(),
        &[bump],
    ];
    let signer = &[&seeds[..]];

    let cpi_accounts = Transfer {
        from: ctx.accounts.escrow_token_account.to_account_info(),
        to: ctx.accounts.seller_token_account.to_account_info(),
        authority: listing_authority,
    };
    let cpi_program = ctx.accounts.token_program.to_account_info();
    let cpi_ctx = CpiContext::new_with_signer(cpi_program, cpi_accounts, signer);
    transfer(cpi_ctx, 1)?;

    listing.is_active = false;
    
    msg!("Listing cancelled");
    Ok(())
}