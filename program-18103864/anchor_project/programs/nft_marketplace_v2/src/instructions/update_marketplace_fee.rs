use anchor_lang::prelude::*;
use crate::{state::*, errors::*};

#[derive(Accounts)]
pub struct UpdateMarketplaceFee<'info> {
    #[account(
        mut,
        seeds = [b"marketplace"],
        bump = marketplace.bump,
        constraint = marketplace.authority == authority.key() @ MarketplaceError::UnauthorizedAuthority
    )]
    pub marketplace: Account<'info, Marketplace>,
    
    pub authority: Signer<'info>,
}

pub fn handler(
    ctx: Context<UpdateMarketplaceFee>,
    new_fee_percent: u64,
) -> Result<()> {
    require!(new_fee_percent <= 1000, MarketplaceError::FeeTooHigh); // Max 10%
    
    let marketplace = &mut ctx.accounts.marketplace;
    marketplace.fee_percent = new_fee_percent;
    
    msg!("Marketplace fee updated to {}%", new_fee_percent as f64 / 100.0);
    Ok(())
}