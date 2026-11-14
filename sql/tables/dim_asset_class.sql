CREATE TABLE invest_ai.dim_asset_class (
    asset_class_id BIGSERIAL PRIMARY KEY,
    asset_class_name VARCHAR(80) NOT NULL UNIQUE
);