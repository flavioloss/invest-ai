import os
import datetime
from datetime import timedelta
from typing import Dict, List
import yfinance as yf
from selenium import webdriver
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
from selenium.common.exceptions import TimeoutException
from serpapi import GoogleSearch

from app.process.db_conn import DatabaseConnection
from app.process.llm import LLM
from app.process.prompts import (
    CHOOSE_BEST_NEWS_SYSTEM_PROMPT,
    CHOOSE_BEST_NEWS_USER_PROMPT,
    BUILD_FINANCIAL_REPORT_SYSTEM_PROMPT,
    BUILD_FINANCIAL_REPORT_USER_PROMPT,
)


class FinancialReportBuilder:
    def __init__(
        self,
        model_name: str = "gemini/gemini-2.5-flash",
        temperature: float = 0.1,
        api_key: str = None,
    ):
        self.model_name = model_name
        self.temperature = temperature
        self.api_key = api_key or os.getenv("GEMINI_API_KEY")
        self.llm = LLM(
            model_name=self.model_name,
            api_key=self.api_key,
            temperature=self.temperature,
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

        options = webdriver.ChromeOptions()
        driver = webdriver.Chrome(options=options)
        news_report = ""

        try:
            for news in news_list:
                try:
                    driver.get(news['link'])
                    wait = WebDriverWait(driver, 20)
                    news_body = wait.until(EC.presence_of_element_located((By.CLASS_NAME, "news-body--content")))
                    news_report += f"""\nTitle: {news['title']}\nContent: {news_body.text}\n\n"""
                except TimeoutException:
                    driver.execute_script("window.stop();")
                except Exception as e:
                    print(f"Error scraping news link {news['link']}: {e}")
        finally:
            driver.quit()
        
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


    def build_financial_report(self, user_id: int, asset_class: str) -> str:
        user_allocation = self.get_user_allocation(user_id, asset_class)
        user_allocation_context = self.build_user_allocation_context(user_allocation)
        open_date = (datetime.date.today() - timedelta(days=datetime.date.today().weekday())).strftime("%Y-%m-%d")
        asset_report = ""
        for values in user_allocation:
            asset_id = values[0]
            tick = values[1]
            with DatabaseConnection() as db:
                asset_result = db.execute_query("""
                    SELECT 
                        price_open, 
                        price_close, 
                        week_start, 
                        week_end, 
                        news_context
                    FROM invest_ai.weekly_asset_reports
                    WHERE asset_id = %(asset_id)s
                    AND week_start = %(open_date)s
                """, {"asset_id": asset_id, "open_date": open_date})
            if asset_result:
                asset_price_context = f"""
                Ticker: {tick}
                Open Price on {asset_result[0][2]}: {asset_result[0][0]:.2f}
                Close Price on {asset_result[0][3]}: {asset_result[0][1]:.2f}
                """
                asset_news_context = asset_result[0][4]
            else:
                asset_price_result = self.build_asset_price_context(tick)
                asset_price_context = f"""
                Ticker: {tick}
                Open Price on {asset_price_result['week_open_date']}: {asset_price_result['week_open_price']:.2f}
                Close Price on {asset_price_result['week_close_date']}: {asset_price_result['week_close_price']:.2f}
                """
                news_links = self.get_asset_news_links(tick)
                asset_news_context = self.web_scrap_news(news_links)
                self.insert_weekly_asset_report(
                    asset_id=asset_id,
                    week_start=asset_price_result['week_open_date'],
                    week_end=asset_price_result['week_close_date'],
                    price_open=asset_price_result['week_open_price'],
                    price_close=asset_price_result['week_close_price'],
                    news_context=asset_news_context
                )
            
            messages = [
                {
                    "role": "system",
                    "content": BUILD_FINANCIAL_REPORT_SYSTEM_PROMPT
                },
                {
                    "role": "user",
                    "content":  BUILD_FINANCIAL_REPORT_USER_PROMPT.format(
                        user_allocation_context=user_allocation_context,
                        asset_price_context=asset_price_context,
                        asset_news_context=asset_news_context
                    )
                }
            ]
            financial_report_response = self.llm.complete(user_message=messages)
            if financial_report_response and "message" in financial_report_response:
                asset_report += financial_report_response["message"] + "\n\n"

        return asset_report
