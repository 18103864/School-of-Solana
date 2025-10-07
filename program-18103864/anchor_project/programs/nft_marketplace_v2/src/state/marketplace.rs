use anchor_lang::prelude::*;

#[account]
pub struct Marketplace {
    pub authority: Pubkey,
    pub fee_percent: u64,
    pub total_sales: u64,
    pub total_volume: u64,
    pub bump: u8,
}

impl Marketplace {
    pub const LEN: usize = 8 + 32 + 8 + 8 + 8 + 1;
}