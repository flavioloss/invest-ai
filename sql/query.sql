CREATE TABLE dim_user (
    user_id BIGSERIAL PRIMARY KEY,
    user_email TEXT NOT NULL UNIQUE,
    user_phone VARCHAR(20)
    -- Other columns like user_name, etc. could be added here
);

CREATE TABLE dim_asset (
    asset_id BIGSERIAL PRIMARY KEY,
    asset_type VARCHAR(20) NOT NULL, -- 'ETF', 'Stock', 'FII', 'BDR', 'Fixed Income'
    tick_code VARCHAR(10) NOT NULL,
    tick_name TEXT,
    region VARCHAR(50),
    sector VARCHAR(50),
    company_size VARCHAR(20), -- 'Large Cap', 'Mid Cap', 'Small Cap', etc.
    -- add a field to let know the company responsible for managing the asset
    asset_manager VARCHAR(100),
    expense_ratio NUMERIC(5, 4), -- NULL for stocks, etc.
    current_price NUMERIC(10, 2), -- NULL for fixed income
    yearly_rentability NUMERIC(5, 2), -- NULL for non-income assets
    dividend_yield NUMERIC(5, 2), -- NULL for non-dividend assets
    maturity_date DATE, -- NULL for non-fixed income assets
    -- 'ceo_name' for stocks (NULL for others)
    
    UNIQUE(asset_type, tick_code) -- Ensures you don't have two 'Stock' assets with code 'AAPL'
);

CREATE TABLE fact_distribution (
    user_id BIGINT NOT NULL,
    investment_type VARCHAR(50) NOT NULL,
    current_alloc NUMERIC(5, 2) NOT NULL DEFAULT 0.00,  -- Assumes percentage
    desired_alloc NUMERIC(5, 2) NOT NULL DEFAULT 0.00,  -- Assumes percentage
    investment_value NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    
    PRIMARY KEY (user_id, investment_type),
    FOREIGN KEY (user_id) REFERENCES dim_user(user_id)
      ON DELETE CASCADE -- Optional: remove user's distribution if user is deleted
);

CREATE TABLE fact_allocation (
    user_id BIGINT NOT NULL,
    asset_id BIGINT NOT NULL,
    current_alloc NUMERIC(5, 2) NOT NULL DEFAULT 0.00, -- Assumes percentage
    desired_alloc NUMERIC(5, 2) NOT NULL DEFAULT 0.00, -- Assumes percentage
    investment_value NUMERIC(12, 2) NOT NULL DEFAULT 0.00,

    PRIMARY KEY (user_id, asset_id),
    FOREIGN KEY (user_id) REFERENCES dim_user(user_id)
      ON DELETE CASCADE, -- Optional
    FOREIGN KEY (asset_id) REFERENCES dim_asset(asset_id)
      ON DELETE RESTRICT -- Optional: prevent deleting an asset if a user owns it
);