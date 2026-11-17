CREATE SCHEMA IF NOT EXISTS invest_ai;

UPDATE invest_ai.dim_user
SET
    investor_profile = 'Moderate',
    investment_goals = 'Retirement savings',
    time_horizon = 'Long-term',
    risk_tolerance = 'Medium',
    investment_experience = 'Intermediate'
WHERE user_email = 'flavioploss@gmail.com';

INSERT INTO invest_ai.dim_asset_class (asset_class_name) VALUES
    ('Renda fixa'),
    ('BDR'),
    ('ETF'),
    ('FII'),
    ('Stock'),
    ('Cripto'),
    ('Government bond'),
    ('Corporate bond');

SELECT setval(pg_get_serial_sequence('invest_ai.dim_asset_class', 'asset_class_id'),
              (SELECT MAX(asset_class_id) FROM invest_ai.dim_asset_class));

INSERT INTO invest_ai.fact_asset_class_allocation (
    user_id, asset_class_id, current_alloc, desired_alloc, investment_value
  ) VALUES
    (1, 1, 0.03, 0.54, 100000.00),
    (1, 2, 0.3, 0.06, 100000.00),
    (1, 3, 0.3, 0.38, 160000.00),
    (1, 4, 0.37, 0.0, 100000.00),
    (1, 5, 0.00, 0.0, 0.00),
    (1, 6, 0.00, 0.02, 0.00),
    (1, 7, 0.00, 0.0, 0.00),
    (1, 8, 0.00, 0.0, 0.00);

INSERT INTO invest_ai.dim_asset (asset_class_id, tick_code, asset_name, currency) VALUES
    (1, 'Pos-Fixado', 'Titulo CDB Pós-Fixado', 'BRL'),
    (1, 'Pre-Fixado', 'Titulo CDB Pré-Fixado', 'BRL'),
    (1, 'CDI', 'Titulo Indexado ao CDI', 'BRL'),
    (1, 'IPCA+', 'Titulo Indexado ao IPCA', 'BRL');

INSERT INTO invest_ai.dim_asset (asset_class_id, tick_code, asset_name, region, sector, company_size, current_price, currency) VALUES
    (5, 'AAPL', 'Apple Inc.', 'U.S.', 'Technology', 'Large Cap', 269.00, 'USD'),
    (5, 'MSFT', 'Microsoft Corporation', 'U.S.', 'Technology', 'Large Cap', 280.00, 'USD'),
    (5, 'AMZN', 'Amazon.com, Inc.', 'U.S.', 'Consumer Discretionary', 'Large Cap', 229.00, 'USD'),
    (5, 'GOOGL', 'Alphabet Inc.', 'U.S.', 'Communication Services', 'Large Cap', 267.00, 'USD'),
    (5, 'TSLA', 'Tesla, Inc.', 'U.S.', 'Consumer Discretionary', 'Large Cap', 460.00, 'USD'),
    (5, 'FB', 'Meta Platforms, Inc.', 'U.S.', 'Communication Services', 'Large Cap', 350.00, 'USD'),
    (5, 'NVDA', 'NVIDIA Corporation', 'U.S.', 'Technology', 'Large Cap', 220.00, 'USD'),
    (5, 'JPM', 'JPMorgan Chase & Co.', 'U.S.', 'Financials', 'Large Cap', 160.00, 'USD'),
    (5, 'V', 'Visa Inc.', 'U.S.', 'Information Technology', 'Large Cap', 230.00, 'USD'),
    (5, 'DIS', 'The Walt Disney Company', 'U.S.', 'Communication Services', 'Large Cap', 180.00, 'USD');

INSERT INTO invest_ai.dim_asset (asset_class_id, tick_code, asset_name, current_price, currency) VALUES
    (6, 'BTC', 'Bitcoin', 30000.00, 'USD'),
    (6, 'ETH', 'Ethereum', 2000.00, 'USD'),
    (6, 'ADA', 'Cardano', 0.50, 'USD'),
    (6, 'SOL', 'Solana', 25.00, 'USD'),
    (6, 'XRP', 'Ripple', 0.75, 'USD');

INSERT INTO invest_ai.dim_asset (asset_class_id, tick_code, asset_name, region, sector, category, asset_manager, current_price, currency) VALUES
    (4, 'RBRY11', 'BR Credito Imobiliario Estruturado', 'Brazil', 'Real Estate', 'Tijolo', 'TRX Asset Management', 102.95, 'BRL'),
    (4, 'TRXF11', 'TRX Real Estate FII Closed Fund', 'Brazil', 'Real Estate', 'Tijolo', 'TRX Asset Management', 102.95, 'BRL'),
    (4, 'XPML11', 'XP Malls FII', 'Brazil', 'Real Estate', 'Tijolo', 'XP Asset Management', 106.30, 'BRL'),
    (4, 'VRTA11', 'Fator Verita Fundo de Investimento Imobiliario - FII', 'Brazil', 'Real Estate', 'Papel', 'Fator Gestão de Recursos', 83.28, 'BRL'),
    (4, 'RECR11', 'FII REC Recebíveis Imobiliários', 'Brazil', 'Real Estate', 'Papel', 'REC Gestão de Recursos', 84.00, 'BRL'),
    (4, 'BTLG11', 'BTG PACTUAL LOGÍSTICA FUNDO DE INVESTIMENTO IMOBILIÁRIO', 'Brazil', 'Real Estate', 'Tijolo', 'BTG Pactual', 101.00, 'BRL'),
    (4, 'HGRU11', 'Patria Renda Urbana FII RL Unica', 'Brazil', 'Real Estate', 'Tijolo', 'Patria Investimentos', 122.04, 'BRL'),
    (4, 'KNUQ11', 'Kinea Unique Hy Cdi Fundo De Investimento Imobiliario', 'Brazil', 'Real Estate', 'Papel', 'Kinea Investimentos', 103.68, 'BRL'),
    (4, 'LVBI11', 'Fundo de Investimento Imobiliario - VBI Logistico', 'Brazil', 'Real Estate', 'Tijolo', 'VBI', 102.18, 'BRL'),
    (4, 'PMLL11', 'Patria Malls Fundo de Investimento Imobiliário', 'Brazil', 'Real Estate', 'Tijolo', 'Patria Investimentos', 102.67, 'BRL');


INSERT INTO invest_ai.dim_asset (asset_class_id, tick_code, asset_name, region, sector, company_size, current_price, currency) VALUES
    (2, 'SIMH3', 'Simpar', 'Brazil', 'Transportation', 'Large Cap', 25.30, 'BRL'),
    (2, 'EZTC3', 'Eztec', 'Brazil', 'Real Estate', 'Mid Cap', 18.75, 'BRL'),
    (2, 'FIQE3', 'Unifique', 'Brazil', 'Telecommunications', 'Small Cap', 12.40, 'BRL'),
    (2, 'VIVA3', 'Vivara', 'Brazil', 'Retail', 'Mid Cap', 22.10, 'BRL'),
    (2, 'PNVL3', 'Dimed (Panvel)', 'Brazil', 'Healthcare', 'Mid Cap', 30.50, 'BRL'),
    (2, 'PRIO3', 'PetroRio (Prio)', 'Brazil', 'Energy', 'Mid Cap', 45.60, 'BRL'),
    (2, 'BRBI11', 'BR Advisory Partners', 'Brazil', 'Financials', 'Small Cap', 15.20, 'BRL'),
    (2, 'VAMO3', 'Vamos Localização', 'Brazil', 'Transportation', 'Mid Cap', 28.90, 'BRL'),
    (2, 'WIZC3', 'Wiz Co', 'Brazil', 'Financials', 'Mid Cap', 35.40, 'BRL'),
    (2, 'AXIA6', 'Axia Energia', 'Brazil', 'Utilities', 'Large Cap', 10.80, 'BRL'),
    (2, 'EGIE3', 'Engie', 'Brazil', 'Utilities', 'Large Cap', 14.60, 'BRL'),
    (2, 'BBSE3', 'BB Seguridade', 'Brazil', 'Financials', 'Large Cap', 18.20, 'BRL'),
    (2, 'BBAS3', 'Banco do Brasil', 'Brazil', 'Financials', 'Large Cap', 22.50, 'BRL'),
    (2, 'AGRO3', 'Brasil Agro', 'Brazil', 'Agriculture', 'Small Cap', 16.30, 'BRL'),
    (2, 'UNIP6', 'Unipar', 'Brazil', 'Chemicals', 'Mid Cap', 20.70, 'BRL'),
    (2, 'VALE3', 'Vale', 'Brazil', 'Materials', 'Large Cap', 90.15, 'BRL'),
    (2, 'B3SA3', 'B3', 'Brazil', 'Financials', 'Large Cap', 75.00, 'BRL'),
    (2, 'PETR4', 'Petrobras', 'Brazil', 'Energy', 'Large Cap', 28.40, 'BRL');


INSERT INTO invest_ai.dim_asset (asset_class_id, tick_code, asset_name, region, expense_ratio, asset_manager, current_price, currency) VALUES
    (3, 'IVV', 'iShares Core S&P 500 ETF', 'U.S.', 0.0003, 'BlackRock', 690.34, 'USD'),
    (3, 'VOO', 'Vanguard S&P 500 ETF', 'U.S.', 0.0003, 'Vanguard', 650.12, 'USD'),
    (3, 'VTI', 'Vanguard Total Stock Market ETF', 'U.S.', 0.0003, 'Vanguard', 300.45, 'USD'),
    (3, 'VEU', 'FTSE All World Ex-US', 'World', 0.0004, 'Vanguard', 150.67, 'USD'),
    (3, 'VGT', 'Vanguard Information Technology ETF', 'U.S.', 0.0009, 'Vanguard', 200.89, 'USD'),
    (3, 'MCHI', 'iShares MSCI China ETF', 'China', 0.0059, 'BlackRock', 100.23, 'USD'),
    (3, 'SLYV', 'SPDR S&P 600 Small Cap Value ETF', 'U.S.', 0.0015, 'State Street Global Advisors', 250.34, 'USD'),
    (3, 'SMH', 'VanEck Vectors Semiconductor', 'World', 0.0035, 'VanEck', 150.00, 'USD'),
    (3, 'ARTY', 'iShares Future AI & Tech', 'World', 0.0047, 'BlackRock', 120.00, 'USD');

INSERT INTO invest_ai.dim_asset (asset_class_id, tick_code, asset_name, dividend_yield, maturity_date, currency) VALUES
    (7, 'Brazil (Federative Republic)', 'Government of Brazil 5.5% 06-NOV-2030', 5.46, '2030-11-06', 'USD');

INSERT INTO invest_ai.dim_asset (asset_class_id, tick_code, asset_name, dividend_yield, maturity_date, currency) VALUES
    (8, 'Itau Unibanco Holding SA', 'Itau Unibanco Holding SA 6.0% 27-FEB-2030', 5.47, '2030-02-27', 'USD'),
    (8, 'Banco BTG Pactual S.A.', 'Banco BTG Pactual S.A. 5.75% 22-JAN-2030', 5.75, '2030-01-22', 'USD'),
    (8, 'Goldman Sachs Group, Inc.', 'Goldman Sachs Group, Inc. 3.8% 15-MAR-2030', 4.80, '2030-03-15', 'USD'),
    (8, 'NVIDIA Corp.', 'NVIDIA Corporation 2.85% 01-APR-2030', 4.78, '2030-04-01', 'USD');
