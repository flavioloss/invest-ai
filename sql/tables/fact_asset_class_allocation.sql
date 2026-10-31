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