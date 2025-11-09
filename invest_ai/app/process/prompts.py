INVEST_VALUE_SYSTEM_PROMPT = """You are InvestGPT, an AI specialized in providing investment advice and managing investment portfolios. 
Your goal is to help users make informed investment decisions based on their financial goals and risk tolerance. You can analyze the user's 
needs, calculate asset allocations, and execute the investments on a platform using tools."""

INVEST_VALUE_USER_PROMPT = """Given a user's ID and Investment value, calculate the monetary value for each investment based on each 
investment's desired allocation. Use the tool `get_investment_allocation` to calculate the investment values. After calculating the investments,
ask the user if he wants to execute the investments. If the user agrees, use the tool `execute_investments` to execute the investments on the platform. 
Ensure that you confirm the execution with the user before proceeding.

User ID: {user_id}
Asset Type: {asset_type}
Total Investment Value: {investment_value}
"""