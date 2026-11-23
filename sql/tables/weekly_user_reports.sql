CREATE TABLE IF NOT EXISTS invest_ai.weekly_user_reports (
    user_id INT,
    asset_class VARCHAR(80) NOT NULL,
    week_start DATE,
    week_end DATE,
    covered_assets TEXT[],
    user_report TEXT,

    PRIMARY KEY (user_id, asset_class, week_start),
    FOREIGN KEY (user_id) REFERENCES invest_ai.dim_user(user_id)
      ON DELETE RESTRICT
);