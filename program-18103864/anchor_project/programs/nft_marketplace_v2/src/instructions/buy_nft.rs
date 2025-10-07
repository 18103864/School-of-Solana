use anchor_lang::prelude::*;
use anchor_spl::{
    associated_token::AssociatedToken,
    metadata::Metadata as Metaplex,
    token::{Token, TokenAccount, Transfer, transfer, Mint},
};
use crate::{state::*, errors::*, constants::*};

#[derive(Accounts)]
pub struct BuyNft<'info> {
    #[account(
        mut,
        seeds = [b"listing", mint.key().as_ref()],
        bump = listing.bump,
        constraint = listing.is_active @ MarketplaceError::ListingNotActive
    )]
    pub listing: Account<'info, Listing>,
    
    #[account(
        mut,
        seeds = [b"marketplace"],
        bump = marketplace.bump
    )]
    pub marketplace: Account<'info, Marketplace>,
    
    #[account(mut)]
    pub buyer: Signer<'info>,
    
    /// CHECK: This is the seller account from the listing
    #[account(
        mut,
        constraint = seller.key() == listing.seller
    )]
    pub seller: UncheckedAccount<'info>,
    
    /// CHECK: This is the marketplace authority
    #[account(
        mut,
        constraint = marketplace_authority.key() == marketplace.authority
    )]
    pub marketplace_authority: UncheckedAccount<'info>,
    
    pub mint: Account<'info, Mint>,
    
    #[account(
        mut,
        associated_token::mint = mint,
        associated_token::authority = listing,
    )]
    pub escrow_token_account: Account<'info, TokenAccount>,
    
    #[account(
        init_if_needed,
        payer = buyer,
        associated_token::mint = mint,
        associated_token::authority = buyer
    )]
    pub buyer_token_account: Account<'info, TokenAccount>,

    /// CHECK: This is not dangerous because we don't read or write from this account
    #[account(
        seeds = [
            b"metadata",
            token_metadata_program.key().as_ref(),
            mint.key().as_ref(),
        ],
        bump,
        seeds::program = token_metadata_program.key(),
    )]
    pub metadata: UncheckedAccount<'info>,
    
    pub token_program: Program<'info, Token>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
    /// CHECK: This is the Metaplex token metadata program
    pub token_metadata_program: Program<'info, Metaplex>,
}

pub fn handler(ctx: Context<BuyNft>) -> Result<()> {
    // Extract authority account info before mutable borrow
    let listing_authority = ctx.accounts.listing.to_account_info();
    
    let listing = &mut ctx.accounts.listing;
    let marketplace = &mut ctx.accounts.marketplace;
    
    require!(listing.is_active, MarketplaceError::ListingNotActive);

    let price = listing.price;
    let marketplace_fee = price
        .checked_mul(marketplace.fee_percent)
        .unwrap()
        .checked_div(FEE_DENOMINATOR)
        .unwrap();
    let seller_proceeds = price.checked_sub(marketplace_fee).unwrap();

    // Transfer payment to seller
    let cpi_context = CpiContext::new(
        ctx.accounts.system_program.to_account_info(),
        anchor_lang::system_program::Transfer {
            from: ctx.accounts.buyer.to_account_info(),
            to: ctx.accounts.seller.to_account_info(),
        },
    );
    anchor_lang::system_program::transfer(cpi_context, seller_proceeds)?;

    // Transfer marketplace fee to authority
    let cpi_context = CpiContext::new(
        ctx.accounts.system_program.to_account_info(),
        anchor_lang::system_program::Transfer {
            from: ctx.accounts.buyer.to_account_info(),
            to: ctx.accounts.marketplace_authority.to_account_info(),
        },
    );
    anchor_lang::system_program::transfer(cpi_context, marketplace_fee)?;

    // Transfer NFT from escrow to buyer using PDA as authority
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
        to: ctx.accounts.buyer_token_account.to_account_info(),
        authority: listing_authority,
    };
    let cpi_program = ctx.accounts.token_program.to_account_info();
    let cpi_ctx = CpiContext::new_with_signer(cpi_program, cpi_accounts, signer);
    transfer(cpi_ctx, 1)?;

    // Update marketplace stats
    marketplace.total_sales = marketplace.total_sales.checked_add(1).unwrap();
    marketplace.total_volume = marketplace.total_volume.checked_add(price).unwrap();

    // Deactivate listing
    listing.is_active = false;

    msg!("NFT sold for {} lamports (fee: {} lamports)", price, marketplace_fee);
    Ok(())
}