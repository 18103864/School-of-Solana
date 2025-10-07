use anchor_lang::prelude::*;

#[error_code]
pub enum MarketplaceError {
    #[msg("Invalid price provided")]
    InvalidPrice,
    #[msg("Listing is not active")]
    ListingNotActive,
    #[msg("Unauthorized seller")]
    UnauthorizedSeller,
    #[msg("Unauthorized authority")]
    UnauthorizedAuthority,
    #[msg("Fee percentage too high")]
    FeeTooHigh,
}