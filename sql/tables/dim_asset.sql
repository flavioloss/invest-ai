CREATE TABLE invest_ai.dim_asset (
    asset_id BIGSERIAL PRIMARY KEY,
    asset_class VARCHAR(20) NOT NULL, -- 'ETF', 'Stock', 'FII', 'BDR', 'Fixed Income'
    tick_code VARCHAR(10) NOT NULL,
    asset_name TEXT,
    region VARCHAR(50),
    sector VARCHAR(50),
    category VARCHAR(50),
    company_size VARCHAR(20), -- 'Large Cap', 'Mid Cap', 'Small Cap', etc.
    currency VARCHAR(10),
    asset_manager VARCHAR(100),
    expense_ratio NUMERIC(5, 4), -- NULL for stocks, etc.
    current_price NUMERIC(10, 2), -- NULL for fixed income
    yearly_rentability NUMERIC(5, 2), -- NULL for non-income assets
    dividend_yield NUMERIC(5, 2), -- NULL for non-dividend assets
    maturity_date DATE, -- NULL for non-fixed income assets    
    UNIQUE(asset_class, tick_code) -- Ensures you don't have two 'Stock' assets with code 'AAPL'
);