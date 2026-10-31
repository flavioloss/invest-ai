CREATE TABLE invest_ai.weekly_asset_reports (
    asset_id INT,
    week_start DATE,
    week_end DATE,
    price_open NUMERIC(10,2),
    price_close NUMERIC(10,2),
    news_links TEXT[],
    news_context TEXT,

    PRIMARY KEY (asset_id, week_start),
    FOREIGN KEY (asset_id) REFERENCES invest_ai.dim_asset(asset_id)
      ON DELETE RESTRICT
)

INSERT INTO invest_ai.weekly_asset_reports (
    asset_id, 
    week_start, 
    week_end, 
    price_open, 
    price_close, 
    news_links, 
    news_context
)
VALUES (
    1, 
    '2026-06-22', 
    '2026-06-28', 
    100.00, 
    110.00, 
    ARRAY['https://www.google.com', 'https://www.bing.com'], 
    'News context'  
)