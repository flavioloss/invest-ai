CREATE TABLE invest_ai.weekly_user_reports (
    user_id INT,
    week_start DATE,
    week_end DATE,
    covered_assets TEXT[],
    user_report TEXT,

    PRIMARY KEY (user_id, week_start),
    FOREIGN KEY (user_id) REFERENCES invest_ai.dim_user(user_id)
      ON DELETE RESTRICT
)