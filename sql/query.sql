CREATE TABLE invest_ai.dim_user (
    user_id BIGSERIAL PRIMARY KEY,
    user_name VARCHAR(100),
    user_email TEXT NOT NULL UNIQUE,
    user_phone VARCHAR(20),
    user_password TEXT NOT NULL,
    investor_profile VARCHAR(50), -- 'Conservative', 'Moderate', 'Aggressive', etc.
    investment_goals VARCHAR(255), -- retirement savings, buying a home, funding education, generating income
    time_horizon VARCHAR(50), -- 'Short-term', 'Medium-term', 'Long-term'
    risk_tolerance VARCHAR(50), -- 'Low', 'Medium', 'High'
    investment_experience VARCHAR(50), -- 'Beginner', 'Intermediate', 'Advanced'
    role VARCHAR(20) NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'administrator'))
);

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

CREATE TABLE invest_ai.fact_asset_class_allocation (
    user_id BIGINT NOT NULL,
    asset_class VARCHAR(50) NOT NULL,
    current_alloc NUMERIC(5, 2) NOT NULL DEFAULT 0.00,  -- Assumes percentage
    desired_alloc NUMERIC(5, 2) NOT NULL DEFAULT 0.00,  -- Assumes percentage
    investment_value NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    
    PRIMARY KEY (user_id, asset_class),
    FOREIGN KEY (user_id) REFERENCES invest_ai.dim_user(user_id)
      ON DELETE CASCADE -- Optional: remove user's distribution if user is deleted
);

CREATE TABLE invest_ai.fact_asset_allocation (
    user_id BIGINT NOT NULL,
    asset_id BIGINT NOT NULL,
    current_alloc NUMERIC(5, 2) NOT NULL DEFAULT 0.00, -- Assumes percentage
    desired_alloc NUMERIC(5, 2) NOT NULL DEFAULT 0.00, -- Assumes percentage
    investment_value NUMERIC(12, 2) NOT NULL DEFAULT 0.00,

    PRIMARY KEY (user_id, asset_id),
    FOREIGN KEY (user_id) REFERENCES invest_ai.dim_user(user_id)
      ON DELETE CASCADE, -- Optional
    FOREIGN KEY (asset_id) REFERENCES invest_ai.dim_asset(asset_id)
      ON DELETE RESTRICT -- Optional: prevent deleting an asset if a user owns it
);


UPDATE invest_ai.dim_user
SET
    investor_profile = 'Moderate',
    investment_goals = 'Retirement savings',
    time_horizon = 'Long-term',
    risk_tolerance = 'Medium',
    investment_experience = 'Intermediate'
WHERE user_email = 'flavioploss@gmail.com';

INSERT INTO invest_ai.fact_asset_class_allocation (
    user_id, asset_class, current_alloc, desired_alloc, investment_value
  ) VALUES
    (1, 'Fixed Income', 0.03, 0.54, 100000.00),
    (1, 'BDR', 0.3, 0.06, 100000.00),
    (1, 'ETF', 0.3, 0.38, 160000.00),
    (1, 'FII', 0.37, 0.0, 100000.00),
    (1, 'Stock', 0.00, 0.0, 0.00),
    (1, 'Gold', 0.00, 0.02, 0.00),
    (1, 'Cripto', 0.00, 0.0, 0.00);

INSERT INTO invest_ai.dim_asset (asset_class, tick_code, asset_name, currency) VALUES
    ('Fixed Income', 'Pos-Fixado', 'Titulo CDB Pós-Fixado', 'BRL'),
    ('Fixed Income', 'Pre-Fixado', 'Titulo CDB Pré-Fixado', 'BRL'),
    ('Fixed Income', 'CDI', 'Titulo Indexado ao CDI', 'BRL'),
    ('Fixed Income', 'IPCA+', 'Titulo Indexado ao IPCA', 'BRL');

INSERT INTO invest_ai.dim_asset (asset_class, tick_code, asset_name, region, sector, company_size, current_price, currency) VALUES
    ('Stock', 'AAPL', 'Apple Inc.', 'U.S.', 'Technology', 'Large Cap', 269.00, 'USD'),
    ('Stock', 'MSFT', 'Microsoft Corporation', 'U.S.', 'Technology', 'Large Cap', 280.00, 'USD'),
    ('Stock', 'AMZN', 'Amazon.com, Inc.', 'U.S.', 'Consumer Discretionary', 'Large Cap', 229.00, 'USD'),
    ('Stock', 'GOOGL', 'Alphabet Inc.', 'U.S.', 'Communication Services', 'Large Cap', 267.00, 'USD'),
    ('Stock', 'TSLA', 'Tesla, Inc.', 'U.S.', 'Consumer Discretionary', 'Large Cap', 460.00, 'USD'),
    ('Stock', 'FB', 'Meta Platforms, Inc.', 'U.S.', 'Communication Services', 'Large Cap', 350.00, 'USD'),
    ('Stock', 'NVDA', 'NVIDIA Corporation', 'U.S.', 'Technology', 'Large Cap', 220.00, 'USD'),
    ('Stock', 'JPM', 'JPMorgan Chase & Co.', 'U.S.', 'Financials', 'Large Cap', 160.00, 'USD'),
    ('Stock', 'V', 'Visa Inc.', 'U.S.', 'Information Technology', 'Large Cap', 230.00, 'USD'),
    ('Stock', 'DIS', 'The Walt Disney Company', 'U.S.', 'Communication Services', 'Large Cap', 180.00, 'USD');

INSERT INTO invest_ai.dim_asset (asset_class, tick_code, asset_name, current_price, currency) VALUES
    ('Cripto', 'BTC', 'Bitcoin', 30000.00, 'USD'),
    ('Cripto', 'ETH', 'Ethereum', 2000.00, 'USD'),
    ('Cripto', 'ADA', 'Cardano', 0.50, 'USD'),
    ('Cripto', 'SOL', 'Solana', 25.00, 'USD'),
    ('Cripto', 'XRP', 'Ripple', 0.75, 'USD');

INSERT INTO invest_ai.dim_asset (asset_class, tick_code, asset_name, region, sector, category, asset_manager, current_price, currency) VALUES
    ('FII', 'RBRY11', 'BR Credito Imobiliario Estruturado', 'Brazil', 'Real Estate', 'Tijolo', 'TRX Asset Management', 102.95, 'BRL'),
    ('FII', 'TRXF11', 'TRX Real Estate FII Closed Fund', 'Brazil', 'Real Estate', 'Tijolo', 'TRX Asset Management', 102.95, 'BRL'),
    ('FII', 'XPML11', 'XP Malls FII', 'Brazil', 'Real Estate', 'Tijolo', 'XP Asset Management', 106.30, 'BRL'),
    ('FII', 'VRTA11', 'Fator Verita Fundo de Investimento Imobiliario - FII', 'Brazil', 'Real Estate', 'Papel', 'Fator Gestão de Recursos', 83.28, 'BRL'),
    ('FII', 'RECR11', 'FII REC Recebíveis Imobiliários', 'Brazil', 'Real Estate', 'Papel', 'REC Gestão de Recursos', 84.00, 'BRL'),
    ('FII', 'BTLG11', 'BTG PACTUAL LOGÍSTICA FUNDO DE INVESTIMENTO IMOBILIÁRIO', 'Brazil', 'Real Estate', 'Tijolo', 'BTG Pactual', 101.00, 'BRL'),
    ('FII', 'HGRU11', 'Patria Renda Urbana FII RL Unica', 'Brazil', 'Real Estate', 'Tijolo', 'Patria Investimentos', 122.04, 'BRL'),
    ('FII', 'KNUQ11', 'Kinea Unique Hy Cdi Fundo De Investimento Imobiliario', 'Brazil', 'Real Estate', 'Papel', 'Kinea Investimentos', 103.68, 'BRL'),
    ('FII', 'LVBI11', 'Fundo de Investimento Imobiliario - VBI Logistico', 'Brazil', 'Real Estate', 'Tijolo', 'VBI', 102.18, 'BRL'),
    ('FII', 'PMLL11', 'Patria Malls Fundo de Investimento Imobiliário', 'Brazil', 'Real Estate', 'Tijolo', 'Patria Investimentos', 102.67, 'BRL');


INSERT INTO invest_ai.dim_asset (asset_class, tick_code, asset_name, region, sector, company_size, current_price, currency) VALUES
    ('BDR', 'SIMH3', 'Simpar', 'Brazil', 'Transportation', 'Large Cap', 25.30, 'BRL'),
    ('BDR', 'EZTC3', 'Eztec', 'Brazil', 'Real Estate', 'Mid Cap', 18.75, 'BRL'),
    ('BDR', 'FIQE3', 'Unifique', 'Brazil', 'Telecommunications', 'Small Cap', 12.40, 'BRL'),
    ('BDR', 'VIVA3', 'Vivara', 'Brazil', 'Retail', 'Mid Cap', 22.10, 'BRL'),
    ('BDR', 'PNVL3', 'Dimed (Panvel)', 'Brazil', 'Healthcare', 'Mid Cap', 30.50, 'BRL'),
    ('BDR', 'PRIO3', 'PetroRio (Prio)', 'Brazil', 'Energy', 'Mid Cap', 45.60, 'BRL'),
    ('BDR', 'BRBI11', 'BR Advisory Partners', 'Brazil', 'Financials', 'Small Cap', 15.20, 'BRL'),
    ('BDR', 'VAMO3', 'Vamos Localização', 'Brazil', 'Transportation', 'Mid Cap', 28.90, 'BRL'),
    ('BDR', 'WIZC3', 'Wiz Co', 'Brazil', 'Financials', 'Mid Cap', 35.40, 'BRL'),
    ('BDR', 'AXIA6', 'Axia Energia', 'Brazil', 'Utilities', 'Large Cap', 10.80, 'BRL'),
    ('BDR', 'EGIE3', 'Engie', 'Brazil', 'Utilities', 'Large Cap', 14.60, 'BRL'),
    ('BDR', 'BBSE3', 'BB Seguridade', 'Brazil', 'Financials', 'Large Cap', 18.20, 'BRL'),
    ('BDR', 'BBAS3', 'Banco do Brasil', 'Brazil', 'Financials', 'Large Cap', 22.50, 'BRL'),
    ('BDR', 'AGRO3', 'Brasil Agro', 'Brazil', 'Agriculture', 'Small Cap', 16.30, 'BRL'),
    ('BDR', 'UNIP6', 'Unipar', 'Brazil', 'Chemicals', 'Mid Cap', 20.70, 'BRL'),
    ('BDR', 'VALE3', 'Vale', 'Brazil', 'Materials', 'Large Cap', 90.15, 'BRL'),
    ('BDR', 'B3SA3', 'B3', 'Brazil', 'Financials', 'Large Cap', 75.00, 'BRL'),
    ('BDR', 'PETR4', 'Petrobras', 'Brazil', 'Energy', 'Large Cap', 28.40, 'BRL');


INSERT INTO invest_ai.dim_asset (asset_class, tick_code, asset_name, region, expense_ratio, asset_manager, current_price, currency) VALUES
    ('ETF', 'IVV', 'iShares Core S&P 500 ETF', 'U.S.', 0.0003, 'BlackRock', 690.34, 'USD'),
    ('ETF', 'VOO', 'Vanguard S&P 500 ETF', 'U.S.', 0.0003, 'Vanguard', 650.12, 'USD'),
    ('ETF', 'VTI', 'Vanguard Total Stock Market ETF', 'U.S.', 0.0003, 'Vanguard', 300.45, 'USD'),
    ('ETF', 'VEU', 'FTSE All World Ex-US', 'World', 0.0004, 'Vanguard', 150.67, 'USD'),
    ('ETF', 'VGT', 'Vanguard Information Technology ETF', 'U.S.', 0.0009, 'Vanguard', 200.89, 'USD'),
    ('ETF', 'MCHI', 'iShares MSCI China ETF', 'China', 0.0059, 'BlackRock', 100.23, 'USD'),
    ('ETF', 'SLYV', 'SPDR S&P 600 Small Cap Value ETF', 'U.S.', 0.0015, 'State Street Global Advisors', 250.34, 'USD'),
    ('ETF', 'SMH', 'VanEck Vectors Semiconductor', 'World', 0.0035, 'VanEck', 150.00, 'USD'),
    ('ETF', 'ARTY', 'iShares Future AI & Tech', 'World', 0.0047, 'BlackRock', 120.00, 'USD');
