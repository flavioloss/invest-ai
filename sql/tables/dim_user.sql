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