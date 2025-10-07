use anchor_lang::prelude::*;
use anchor_spl::{
    associated_token::AssociatedToken,
    metadata::{
        create_metadata_accounts_v3, mpl_token_metadata::types::DataV2, CreateMetadataAccountsV3,
        Metadata as Metaplex, mpl_token_metadata::types::Creator,
    },
    token::{mint_to, Mint, MintTo, Token, TokenAccount},
};

#[derive(Accounts)]
pub struct CreateNft<'info> {
    /// CHECK: This is not dangerous because we don't read or write from this account
    #[account(
        mut,
        seeds = [
            b"metadata",
            token_metadata_program.key().as_ref(),
            mint.key().as_ref(),
        ],
        bump,
        seeds::program = token_metadata_program.key(),
    )]
    pub metadata: UncheckedAccount<'info>,

    #[account(
        init,
        payer = creator,
        mint::decimals = 0,
        mint::authority = creator,
        mint::freeze_authority = creator,
    )]
    pub mint: Account<'info, Mint>,

    #[account(
        init,
        payer = creator,
        associated_token::mint = mint,
        associated_token::authority = creator,
    )]
    pub token_account: Account<'info, TokenAccount>,

    #[account(mut)]
    pub creator: Signer<'info>,

    pub rent: Sysvar<'info, Rent>,
    pub system_program: Program<'info, System>,
    pub token_program: Program<'info, Token>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    /// CHECK: This is the Metaplex token metadata program
    pub token_metadata_program: Program<'info, Metaplex>,
}

pub fn handler(
    ctx: Context<CreateNft>,
    name: String,
    symbol: String,
    uri: String,
    seller_fee_basis_points: u16,
) -> Result<()> {
    // Mint 1 token to the creator
    let mint_accounts = MintTo {
        mint: ctx.accounts.mint.to_account_info(),
        to: ctx.accounts.token_account.to_account_info(),
        authority: ctx.accounts.creator.to_account_info(),
    };
    let mint_ctx = CpiContext::new(ctx.accounts.token_program.to_account_info(), mint_accounts);
    mint_to(mint_ctx, 1)?;

    // Create metadata account
    let creators = vec![Creator {
        address: ctx.accounts.creator.key(),
        verified: true,
        share: 100,
    }];

    let metadata = DataV2 {
        name: name.clone(),
        symbol: symbol.clone(),
        uri: uri.clone(),
        seller_fee_basis_points,
        creators: Some(creators),
        collection: None,
        uses: None,
    };

    let metadata_accounts = CreateMetadataAccountsV3 {
        metadata: ctx.accounts.metadata.to_account_info(),
        mint: ctx.accounts.mint.to_account_info(),
        mint_authority: ctx.accounts.creator.to_account_info(),
        update_authority: ctx.accounts.creator.to_account_info(),
        payer: ctx.accounts.creator.to_account_info(),
        system_program: ctx.accounts.system_program.to_account_info(),
        rent: ctx.accounts.rent.to_account_info(),
    };

    let metadata_ctx = CpiContext::new(
        ctx.accounts.token_metadata_program.to_account_info(),
        metadata_accounts,
    );

    create_metadata_accounts_v3(
        metadata_ctx,
        metadata,
        true, // is_mutable
        true, // update_authority_is_signer
        None, // collection_details
    )?;

    msg!("NFT created: {} ({})", name, symbol);
    Ok(())
}