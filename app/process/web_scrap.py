from selenium import webdriver
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC

from selenium import webdriver
from selenium.common.exceptions import TimeoutException
from serpapi import GoogleSearch
import os

ticker = "PETR4"

params = {
  "engine": "google_news",
  "q": ticker,
  "api_key": "f9b1a7f474664f26e5a9497022e92a4c0aad7cd55d7b01e81235768ff545c8a7",
  "gl": "br",
  "hl": "pt-br"
}

search = GoogleSearch(params)
results = search.get_dict()
news_results = results["news_results"]

options = webdriver.ChromeOptions()
driver = webdriver.Chrome(options=options)

try:
    driver.get(news_results[0]['link'])
    wait = WebDriverWait(driver, 10)
    # Wait for the news content container to be located
    news_body = wait.until(EC.presence_of_element_located((By.CLASS_NAME, "news-body--content")))
    print(news_body.text)

except TimeoutException:
    print("Page took too long to load. Stopping execution to proceed...")
    driver.execute_script("window.stop();")

finally:
    driver.quit()