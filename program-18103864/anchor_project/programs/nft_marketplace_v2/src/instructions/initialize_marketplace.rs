use anchor_lang::prelude::*;
use crate::state::*;

#[derive(Accounts)]
pub struct InitializeMarketplace<'info> {
    #[account(
        init,
        payer = authority,
        space = Marketplace::LEN,
        seeds = [b"marketplace"],
        bump
    )]
    pub marketplace: Account<'info, Marketplace>,
    
    #[account(mut)]
    pub authority: Signer<'info>,
    
    pub system_program: Program<'info, System>,
}

pub fn handler(
    ctx: Context<InitializeMarketplace>,
    fee_percent: u64,
) -> Result<()> {
    let marketplace = &mut ctx.accounts.marketplace;
    marketplace.authority = ctx.accounts.authority.key();
    marketplace.fee_percent = fee_percent;
    marketplace.total_sales = 0;
    marketplace.total_volume = 0;
    marketplace.bump = ctx.bumps.marketplace;
    
    msg!("Marketplace initialized with fee: {}%", fee_percent as f64 / 100.0);
    Ok(())
}