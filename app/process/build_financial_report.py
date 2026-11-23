import os
import datetime
import re
from datetime import timedelta
from zoneinfo import ZoneInfo
from typing import Dict, List
import yfinance as yf
from serpapi import GoogleSearch
import trafilatura
from app.process.db_conn import DatabaseConnection
from app.process.llm import LLM
from app.process.prompts import (
    CHOOSE_BEST_NEWS_SYSTEM_PROMPT,
    CHOOSE_BEST_NEWS_USER_PROMPT,
    BUILD_FINANCIAL_REPORT_SYSTEM_PROMPT,
    BUILD_USER_FINANCIAL_REPORT_USER_PROMPT,
    BUILD_ASSET_FINANCIAL_REPORT_USER_PROMPT,
)


class FinancialReportBuilder:
    MONTH_NAMES_PT = (
        "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
        "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
    )

    def __init__(
        self,
        model_name: str = "gemini/gemini-2.5-flash",
        api_key: str = None,
    ):
        self.model_name = model_name
        self.api_key = api_key or os.getenv("GEMINI_API_KEY")
        self.llm = LLM(
            model_name=self.model_name,
            api_key=self.api_key
        )

    def get_user_allocation(self, user_id: int, asset_class: str) -> list:
        with DatabaseConnection() as db:
            return db.execute_query("""
                SELECT 
                    da.asset_id,
                    da.tick_code, 
                    da.asset_name, 
                    da.sector, 
                    fa.current_alloc::float
                FROM invest_ai.dim_asset da
                INNER JOIN invest_ai.fact_asset_allocation fa
                    ON da.asset_id = fa.asset_id
                WHERE fa.current_alloc > 0
                AND da.asset_class = %(asset_class)s
                AND fa.user_id = %(user_id)s
            """, {"user_id": user_id, "asset_class": asset_class})

    def build_user_allocation_context(self, user_allocation_results: list) -> str:
        if not user_allocation_results:
            return "No active allocations found."

        html_table = [
            "<table>",
            "  <thead>",
            "    <tr>",
            "      <th>Tick Code</th>",
            "      <th>Asset Name</th>",
            "      <th>Sector</th>",
            "      <th>Current Allocation</th>",
            "    </tr>",
            "  </thead>",
            "  <tbody>"
        ]
        for _, tick_code, asset_name, sector, current_alloc in user_allocation_results:
            formatted_alloc = f"{float(current_alloc) * 100:.2f}%" if current_alloc is not None else "0.00%"
            html_table.append("    <tr>")
            html_table.append(f"      <td>{tick_code}</td>")
            html_table.append(f"      <td>{asset_name}</td>")
            html_table.append(f"      <td>{sector}</td>")
            html_table.append(f"      <td>{formatted_alloc}</td>")
            html_table.append("    </tr>")
        html_table.append("  </tbody>")
        html_table.append("</table>")

        return "\n".join(html_table)

    def build_asset_price_context(self, tick_code: str) -> Dict:
        ticker = f"{tick_code.upper()}.SA"
        dat = yf.Ticker(ticker)
        info = dat.info
        cot = yf.download(ticker, period="5d", interval="1d")
        
        open_val = cot['Open'].iloc[0]
        if hasattr(open_val, "values"):
            open_price = float(open_val.values[0])
        else:
            open_price = float(open_val)

        close_val = cot['Close'].iloc[-1]
        if hasattr(close_val, "values"):
            close_price = float(close_val.values[0])
        else:
            close_price = float(close_val)

        return {
            "week_open_price": open_price,
            "week_close_price": close_price,
            "week_open_date": cot.index[0].strftime("%Y-%m-%d"),
            "week_close_date": cot.index[-1].strftime("%Y-%m-%d")
        }

    def build_asset_market_context(
        self, asset: dict, week_start: datetime.date, week_end: datetime.date
    ) -> Dict:
        """Fetch recent daily prices and calculate the observed gain or loss."""
        tick_code = asset["tick_code"].upper()
        asset_class = (asset.get("asset_class") or "").lower()
        region = (asset.get("region") or "").lower()
        if asset_class in {"cripto", "crypto"}:
            ticker = f"{tick_code}-USD"
        elif region in {"brazil", "brasil"}:
            ticker = f"{tick_code}.SA"
        else:
            ticker = tick_code

        history = yf.Ticker(ticker).history(period="1mo", interval="1d", auto_adjust=False)
        if history.empty:
            return {"ticker": ticker, "rows": []}

        history = history.loc[
            [week_start <= index.date() <= week_end for index in history.index]
        ]
        if history.empty:
            return {"ticker": ticker, "rows": []}
        history = history.dropna(subset=["Open", "Close"])
        rows = [
            {
                "date": index.strftime("%Y-%m-%d"),
                "open": float(row["Open"]),
                "close": float(row["Close"]),
                "high": float(row["High"]) if "High" in history else None,
                "low": float(row["Low"]) if "Low" in history else None,
            }
            for index, row in history.iterrows()
        ]
        if not rows:
            return {"ticker": ticker, "rows": []}

        first_open = rows[0]["open"]
        last_close = rows[-1]["close"]
        change = last_close - first_open
        return {
            "ticker": ticker,
            "rows": rows,
            "week_open_price": first_open,
            "week_close_price": last_close,
            "week_open_date": rows[0]["date"],
            "week_close_date": rows[-1]["date"],
            "price_change": change,
            "price_change_pct": (change / first_open * 100) if first_open else None,
            "high": max((row["high"] for row in rows if row["high"] is not None), default=None),
            "low": min((row["low"] for row in rows if row["low"] is not None), default=None),
        }

    def build_current_asset_price(self, ticker: str) -> Dict:
        """Return the latest intraday quote available when a report is requested."""
        try:
            history = yf.Ticker(ticker).history(
                period="5d", interval="1m", auto_adjust=False
            )
            if history.empty or "Close" not in history:
                return {"current_price": None, "current_price_as_of": None}

            prices = history["Close"].dropna()
            if prices.empty:
                return {"current_price": None, "current_price_as_of": None}

            quote_time = prices.index[-1]
            if getattr(quote_time, "tzinfo", None) is not None:
                quote_time = quote_time.tz_convert(ZoneInfo("America/Sao_Paulo"))
            return {
                "current_price": float(prices.iloc[-1]),
                "current_price_as_of": quote_time.isoformat(),
            }
        except Exception:
            # A current quote is helpful but should not prevent a cached or weekly report.
            return {"current_price": None, "current_price_as_of": None}

    @classmethod
    def format_report_date(cls, value: datetime.date) -> str:
        return f"{value.day} de {cls.MONTH_NAMES_PT[value.month - 1]} de {value.year}"

    @classmethod
    def format_report_period(cls, start: datetime.date, end: datetime.date) -> str:
        if start.year == end.year and start.month == end.month:
            return (
                f"{start.day} a {end.day} de "
                f"{cls.MONTH_NAMES_PT[end.month - 1]} de {end.year}"
            )
        if start.year == end.year:
            return (
                f"{start.day} de {cls.MONTH_NAMES_PT[start.month - 1]} a "
                f"{end.day} de {cls.MONTH_NAMES_PT[end.month - 1]} de {end.year}"
            )
        return (
            f"{start.day} de {cls.MONTH_NAMES_PT[start.month - 1]} de {start.year} a "
            f"{end.day} de {cls.MONTH_NAMES_PT[end.month - 1]} de {end.year}"
        )

    @classmethod
    def enforce_report_dates(
        cls, report: str, report_date: datetime.date,
        week_start: datetime.date, week_end: datetime.date,
    ) -> str:
        date_line = f"**Data:** {cls.format_report_date(report_date)}"
        period_line = (
            f"**Período do relatório:** "
            f"{cls.format_report_period(week_start, week_end)}"
        )
        report = re.sub(
            r"(?m)^\*\*(?:Data|Período do relatório):\*\*.*(?:\n|$)",
            "",
            report,
        ).strip()
        title_match = re.search(r"(?m)^## .+$", report)
        metadata = "\n".join((date_line, period_line))
        if title_match:
            return report[:title_match.end()] + "\n\n" + metadata + report[title_match.end():]
        return metadata + "\n\n" + report

    def build_asset_financial_report(self, asset_id: int) -> Dict:
        """Get this week's report for an asset, generating and saving it if needed."""
        today = datetime.datetime.now(ZoneInfo("America/Sao_Paulo")).date()
        current_monday = today - timedelta(days=today.weekday())
        # Monday is the first day of a new reporting week, so show the last
        # complete Monday-Friday period. Other days use the current week.
        week_start = current_monday - timedelta(days=7) if today.weekday() == 0 else current_monday
        week_end = week_start + timedelta(days=4)

        with DatabaseConnection() as db:
            assets = db.execute_query(
                """
                SELECT da.asset_id, da.tick_code, da.asset_name, da.region,
                       da.sector, da.currency, ac.asset_class_name
                FROM invest_ai.dim_asset AS da
                INNER JOIN invest_ai.dim_asset_class AS ac
                    ON ac.asset_class_id = da.asset_class_id
                WHERE da.asset_id = %(asset_id)s
                """,
                {"asset_id": asset_id},
            )
        if not assets:
            raise LookupError("Asset not found")

        asset = dict(zip(
            ("asset_id", "tick_code", "asset_name", "region", "sector", "currency", "asset_class"),
            assets[0],
        ))
        tick_code = asset["tick_code"].upper()
        if (asset.get("asset_class") or "").lower() in {"cripto", "crypto"}:
            quote_ticker = f"{tick_code}-USD"
        elif (asset.get("region") or "").lower() in {"brazil", "brasil"}:
            quote_ticker = f"{tick_code}.SA"
        else:
            quote_ticker = tick_code
        current_quote = self.build_current_asset_price(quote_ticker)

        with DatabaseConnection() as db:
            cached = db.execute_query(
                """
                SELECT asset_report, week_end, tick_code
                FROM invest_ai.weekly_asset_reports AS wr
                INNER JOIN invest_ai.dim_asset AS da ON da.asset_id = wr.asset_id
                WHERE wr.asset_id = %(asset_id)s AND wr.week_start = %(week_start)s
                """,
                {"asset_id": asset_id, "week_start": week_start},
            )
        expected_period = self.format_report_period(week_start, week_end)
        if cached and cached[0][0] and expected_period in cached[0][0]:
            return {
                "asset_id": asset_id,
                "tick_code": cached[0][2],
                "week_start": week_start.isoformat(),
                "week_end": week_end.isoformat(),
                "report": cached[0][0],
                "cached": True,
                **current_quote,
                "currency": asset.get("currency"),
            }
        price_data = self.build_asset_market_context(asset, week_start, week_end)
        if price_data["rows"]:
            change = price_data["price_change"]
            outcome = "gain" if change >= 0 else "loss"
            price_lines = [
                f"Symbol: {price_data['ticker']}",
                f"Currency: {asset.get('currency') or 'unknown'}",
                f"Reporting week: {week_start.isoformat()} to {week_end.isoformat()}",
                f"First available trading day open ({price_data['week_open_date']}): {price_data['week_open_price']:.4f}",
                f"Latest available trading day close ({price_data['week_close_date']}): {price_data['week_close_price']:.4f}",
                f"Observed change: {change:.4f} ({price_data['price_change_pct']:.2f}%), a {outcome}",
                f"Observed high: {price_data['high']}; low: {price_data['low']}",
                f"Daily OHLC rows: {price_data['rows']}",
            ]
        else:
            price_lines = [
                f"Symbol: {price_data['ticker']}",
                "No price history was returned by the market data source.",
            ]
        asset_price_context = "\n".join(price_lines)

        news_links = self.get_asset_news_links(asset['tick_code'])
        asset_news_context = self.web_scrap_news(news_links)
        if news_links and not asset_news_context:
            asset_news_context = "\n".join(
                f"Title: {news.get('title')}\nLink: {news.get('link')}"
                for news in news_links
            )
        asset_context = "\n".join([
            f"Report date: {self.format_report_date(today)}",
            f"Reporting period: {self.format_report_period(week_start, week_end)}",
            f"Ticker: {asset['tick_code']}",
            f"Name: {asset.get('asset_name') or 'Unknown'}",
            f"Asset class: {asset.get('asset_class') or 'Unknown'}",
            f"Sector: {asset.get('sector') or 'Unknown'}",
            f"Region: {asset.get('region') or 'Unknown'}",
        ])

        response = self.llm.complete(user_message=[
            {"role": "system", "content": BUILD_FINANCIAL_REPORT_SYSTEM_PROMPT},
            {
                "role": "user",
                "content": BUILD_ASSET_FINANCIAL_REPORT_USER_PROMPT.format(
                    asset_context=asset_context,
                    asset_price_context=asset_price_context,
                    asset_news_context=asset_news_context or "No scraped articles were available.",
                ),
            },
        ])
        if not response or "message" not in response or not response["message"]:
            raise RuntimeError((response or {}).get("error", "The report could not be generated."))
        report = self.enforce_report_dates(
            response["message"], today, week_start, week_end
        )
        open_price = price_data.get("week_open_price")
        close_price = price_data.get("week_close_price")
        actual_week_end = week_end.isoformat()
        news_urls = [news.get("link") for news in news_links if news.get("link")]

        with DatabaseConnection() as db:
            db.execute_query(
                """
                INSERT INTO invest_ai.weekly_asset_reports
                    (asset_id, week_start, week_end, price_open, price_close,
                     news_links, news_context, asset_report)
                VALUES
                    (%(asset_id)s, %(week_start)s, %(week_end)s, %(price_open)s,
                     %(price_close)s, %(news_links)s, %(news_context)s, %(asset_report)s)
                ON CONFLICT (asset_id, week_start) DO UPDATE
                SET week_end = EXCLUDED.week_end,
                    price_open = EXCLUDED.price_open,
                    price_close = EXCLUDED.price_close,
                    news_links = EXCLUDED.news_links,
                    news_context = EXCLUDED.news_context,
                    asset_report = EXCLUDED.asset_report
                """,
                {
                    "asset_id": asset_id,
                    "week_start": week_start,
                    "week_end": actual_week_end,
                    "price_open": open_price,
                    "price_close": close_price,
                    "news_links": news_urls,
                    "news_context": asset_news_context,
                    "asset_report": report,
                },
            )
            saved = db.execute_query(
                """
                SELECT asset_report, week_end
                FROM invest_ai.weekly_asset_reports
                WHERE asset_id = %(asset_id)s AND week_start = %(week_start)s
                """,
                {"asset_id": asset_id, "week_start": week_start},
            )
        return {
            "asset_id": asset_id,
            "tick_code": asset["tick_code"],
            "week_start": week_start.isoformat(),
            "week_end": week_end.isoformat(),
            "report": saved[0][0],
            "cached": saved[0][0] != report,
            **current_quote,
            "currency": asset.get("currency"),
        }

    def get_asset_news_links(self, tick_code: str, n_news: int = 3) -> List[Dict[str, str]]:
        params = {
            "engine": "google_news",
            "q": tick_code,
            "api_key": os.getenv("SERPAPI_SECRET_KEY"),
            "gl": "br",
            "hl": "pt-br"
        }

        search = GoogleSearch(params)
        results = search.get_dict()
        news_results = results.get("news_results", [])
        all_news_titles = ""
        for news in news_results:
            all_news_titles += f"Position: {news.get('position')}\n"
            all_news_titles += f"Title: {news.get('title')}\n"
            all_news_titles += "\n"
        
        messages = [
            {
                "role": "system",
                "content": CHOOSE_BEST_NEWS_SYSTEM_PROMPT
            },
            {
                "role": "user",
                "content": CHOOSE_BEST_NEWS_USER_PROMPT.format(
                    n_news=n_news,
                    news_list=all_news_titles
                )
            }
        ]
        positions_response = self.llm.complete(user_message=messages)
        try:
            chosen_news_list = eval(positions_response["message"])
        except Exception:
            chosen_news_list = []
            
        if not chosen_news_list or not isinstance(chosen_news_list, list):
            return []
            
        return [
            {
                "title": news.get('title'), "link": news.get('link')
            } for news in news_results if news.get('position') in chosen_news_list
        ]

    def web_scrap_news(self, news_list: List[Dict[str, str]]) -> str:
        if not news_list:
            return ""

        news_report = ""
        for news in news_list:
            try:
                downloaded = trafilatura.fetch_url(news['link'])
                text = trafilatura.extract(downloaded)
                
                news_report += (
                    f"\nTitle: {news['title']}\n"
                    f"Link: {news['link']}\n"
                    f"Content: {text}\n\n"
                )

            except Exception as e:
                print(f"Error scraping news link {news['link']}: {e}")
        
        return news_report

    def insert_weekly_asset_report(
        self,
        asset_id: int,
        week_start: str,
        week_end: str,
        price_open: float,
        price_close: float,
        news_context: str
    ):
        with DatabaseConnection() as db:
            db.execute_query("""
                INSERT INTO invest_ai.weekly_asset_reports(
                    asset_id,
                    week_start,
                    week_end,
                    price_open,
                    price_close,
                    news_context
                )
                VALUES(
                    %(asset_id)s,
                    %(week_start)s,
                    %(week_end)s,
                    %(price_open)s,
                    %(price_close)s,
                    %(news_context)s
                )
            """, {
                "asset_id": asset_id,
                "week_start": week_start,
                "week_end": week_end,
                "price_open": price_open,
                "price_close": price_close,
                "news_context": news_context
            })


    def build_financial_report(self, user_id: int, asset_class: str) -> Dict:
        """Return or build the signed-in user's report for one class and week."""
        supported_classes = {"bdr": "BDR", "stock": "Stock"}
        asset_class = supported_classes.get(asset_class.strip().casefold(), "")
        if not asset_class:
            raise ValueError("Reports are currently available for BDR and Stock.")

        today = datetime.datetime.now(ZoneInfo("America/Sao_Paulo")).date()
        current_monday = today - timedelta(days=today.weekday())
        week_start = current_monday - timedelta(days=7) if today.weekday() == 0 else current_monday
        week_end = week_start + timedelta(days=4)

        with DatabaseConnection() as db:
            cached = db.execute_query(
                """
                SELECT week_end, covered_assets, user_report
                FROM invest_ai.weekly_user_reports
                WHERE user_id = %(user_id)s AND asset_class = %(asset_class)s
                  AND week_start = %(week_start)s
                """,
                {"user_id": user_id, "asset_class": asset_class, "week_start": week_start},
            )
        if cached and cached[0][2]:
            return {
                "user_id": user_id,
                "asset_class": asset_class,
                "week_start": week_start.isoformat(),
                "week_end": cached[0][0].isoformat(),
                "covered_assets": list(cached[0][1] or []),
                "report": cached[0][2],
                "cached": True,
            }

        with DatabaseConnection() as db:
            user_rows = db.execute_query(
                """
                SELECT investor_profile, investment_goals, time_horizon,
                       risk_tolerance, investment_experience
                FROM invest_ai.dim_user WHERE user_id = %(user_id)s
                """,
                {"user_id": user_id},
            )
            allocation_rows = db.execute_query(
                """
                SELECT da.asset_id, da.tick_code, da.asset_name, da.sector,
                       fa.desired_alloc::float, fca.desired_alloc::float
                FROM invest_ai.fact_asset_allocation AS fa
                INNER JOIN invest_ai.dim_asset AS da ON da.asset_id = fa.asset_id
                INNER JOIN invest_ai.dim_asset_class AS ac ON ac.asset_class_id = da.asset_class_id
                LEFT JOIN invest_ai.fact_asset_class_allocation AS fca
                    ON fca.user_id = fa.user_id AND fca.asset_class_id = da.asset_class_id
                WHERE fa.user_id = %(user_id)s
                  AND lower(ac.asset_class_name) = lower(%(asset_class)s)
                  AND fa.desired_alloc > 0
                ORDER BY da.tick_code
                """,
                {"user_id": user_id, "asset_class": asset_class},
            )
        if not user_rows:
            raise LookupError("User not found")
        if not allocation_rows:
            raise LookupError("No assets with a desired allocation were found for this asset class.")

        profile_fields = (
            "Investor profile", "Investment goals", "Time horizon",
            "Risk tolerance", "Investment experience",
        )
        user_profile_context = "\n".join(
            f"{label}: {value or 'Not specified'}"
            for label, value in zip(profile_fields, user_rows[0])
        )
        allocation_table = [
            "| Ticker | Asset | Sector | Asset class | Desired asset allocation | Desired class allocation |",
            "| --- | --- | --- | --- | ---: | ---: |",
        ]
        asset_reports = []
        covered_assets = []
        for asset_id, tick, name, sector, desired_alloc, class_alloc in allocation_rows:
            asset_fraction = float(desired_alloc or 0)
            class_fraction = float(class_alloc or 0)
            allocation_table.append(
                f"| {tick} | {name or '—'} | {sector or '—'} | {asset_class} | "
                f"{asset_fraction * 100:.2f}% | {class_fraction * 100:.2f}% |"
            )
            result = self.build_asset_financial_report(asset_id=int(asset_id))
            asset_reports.append(f"### {tick}\n{result['report']}")
            covered_assets.append(tick)

        prompt = BUILD_USER_FINANCIAL_REPORT_USER_PROMPT.format(
            user_profile_context=user_profile_context,
            user_allocation_context="\n".join(allocation_table),
            asset_reports_context="\n\n---\n\n".join(asset_reports),
        )
        response = self.llm.complete(user_message=[
            {"role": "system", "content": BUILD_FINANCIAL_REPORT_SYSTEM_PROMPT},
            {"role": "user", "content": prompt},
        ])
        if not response or not response.get("message"):
            raise RuntimeError((response or {}).get("error", "The report could not be generated."))
        report = self.enforce_report_dates(response["message"], today, week_start, week_end)

        with DatabaseConnection() as db:
            db.execute_query(
                """
                INSERT INTO invest_ai.weekly_user_reports
                    (user_id, asset_class, week_start, week_end, covered_assets, user_report)
                VALUES
                    (%(user_id)s, %(asset_class)s, %(week_start)s, %(week_end)s,
                     %(covered_assets)s, %(user_report)s)
                ON CONFLICT (user_id, asset_class, week_start) DO NOTHING
                """,
                {
                    "user_id": user_id,
                    "asset_class": asset_class,
                    "week_start": week_start,
                    "week_end": week_end,
                    "covered_assets": covered_assets,
                    "user_report": report,
                },
            )
            saved = db.execute_query(
                """
                SELECT week_end, covered_assets, user_report
                FROM invest_ai.weekly_user_reports
                WHERE user_id = %(user_id)s AND asset_class = %(asset_class)s
                  AND week_start = %(week_start)s
                """,
                {"user_id": user_id, "asset_class": asset_class, "week_start": week_start},
            )
        return {
            "user_id": user_id,
            "asset_class": asset_class,
            "week_start": week_start.isoformat(),
            "week_end": saved[0][0].isoformat(),
            "covered_assets": list(saved[0][1] or []),
            "report": saved[0][2],
            "cached": saved[0][2] != report,
        }
