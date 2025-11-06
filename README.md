## Invest AI

Invest AI is a data-driven investment analysis platform. It models users, assets, and their allocations to support portfolio management and optimization. The project uses a PostgreSQL database with a schema designed for flexibility and extensibility.

### Database Model (Mermaid ER Diagram)

```mermaid
erDiagram
  dim_user {
    bigint user_id
    text user_email
    varchar user_phone
  }
  dim_asset {
    bigint asset_id
    varchar asset_type
    varchar tick_code
    text asset_name
    varchar region
    varchar sector
    varchar category
    varchar company_size
    varchar currency
    varchar asset_manager
    numeric expense_ratio
    numeric current_price
    numeric yearly_rentability
    numeric dividend_yield
    date maturity_date
    varchar ceo_name
  }
  fact_distribution {
    bigint user_id
    varchar investment_type
    numeric current_alloc
    numeric desired_alloc
    numeric investment_value
  }
  fact_allocation {
    bigint user_id
    bigint asset_id
    numeric current_alloc
    numeric desired_alloc
    numeric investment_value
  }

  dim_user ||--o{ fact_distribution : "has"
  dim_user ||--o{ fact_allocation : "allocates"
  dim_asset ||--o{ fact_allocation : "is allocated"
```

### Project Structure

- `invest_ai/`
	- `app.py`: Main application entry point
	- `docker-compose.yaml`: Container orchestration
	- `init-data.sh`: Database initialization script
	- `mcp.py`: Model Context Protocol logic
	- `pyproject.toml`: Python project configuration
	- `table_pop.ipynb`: Data population notebook
	- `process/`: Data processing modules
		- `llm.py`: Language model integration
		- `tools.py`: Utility tools
	- `utils/`: Utility functions
		- `db_conn.py`: Database connection logic
	- `sql/`
		- `query.sql`: Database schema and seed data

### Key Features

- Flexible asset modeling (stocks, ETFs, FIIs, BDRs, crypto, etc.)
- User-centric portfolio allocation and distribution tracking
- Extensible schema for new asset types and investment categories
- Ready for integration with data science and AI modules

### Getting Started

1. Clone the repository
2. Set up PostgreSQL and run the schema in `sql/query.sql`
3. Use `init-data.sh` to populate initial data
4. Run the application with `app.py` or via Docker Compose

### License

MIT License
