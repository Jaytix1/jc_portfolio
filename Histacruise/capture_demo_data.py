"""
Saves the data files used by the browser demo in portfolio/demos/histacruise.

    python capture_demo_data.py

reference.json  cruise lines, ships, regions and ports from reference_data.py
industry.json   a dated copy of real stock prices and news headlines
"""

import json
import sys
from datetime import date, datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(HERE.parent))

import feedparser
import requests
import yfinance as yf

from HC_Pipeline.config import NEWS_FEEDS
from reference_data import CRUISE_LINES, PORTS, REGIONS, SHIPS

OUT = HERE.parent / 'portfolio' / 'demos' / 'histacruise' / 'data'
SYMBOLS = {
    'CCL': 'Carnival',
    'RCL': 'Royal Caribbean',
    'NCLH': 'Norwegian',
}


def save(name, data):
    OUT.mkdir(parents=True, exist_ok=True)
    text = json.dumps(data, ensure_ascii=False, separators=(',', ':'))
    (OUT / name).write_text(text, encoding='utf-8')
    print(f'Saved {name}: {len(text):,} characters')


def reference():
    ports = []
    seen = set()
    for name, city, country, lat, lon in PORTS:
        if name not in seen:
            seen.add(name)
            ports.append([name, city, country, lat, lon])
    return {'lines': CRUISE_LINES, 'ships': SHIPS, 'regions': REGIONS, 'ports': ports}


def stocks():
    result = []
    for symbol, name in SYMBOLS.items():
        closes = yf.Ticker(symbol).history(period='3mo')['Close'].dropna()
        if closes.empty:
            raise RuntimeError(f'No prices returned for {symbol}')
        result.append({
            'symbol': symbol,
            'name': name,
            'prices': [[d.date().isoformat(), round(float(p), 2)] for d, p in closes.items()],
        })
    return result


def news(per_source=5):
    items = []
    for feed in NEWS_FEEDS:
        try:
            response = requests.get(feed['url'], timeout=15,
                                    headers={'User-Agent': 'Mozilla/5.0 (compatible; RSS reader)'})
            response.raise_for_status()
            entries = feedparser.parse(response.content).entries
        except requests.RequestException as error:
            print(f"Skipped {feed['name']}: {error}")
            continue
        print(f"{feed['name']}: {len(entries)} headlines")
        for entry in entries[:per_source]:
            when = entry.get('published_parsed')
            if entry.get('title') and entry.get('link', '').startswith('https://'):
                items.append({
                    'title': entry.title.strip(),
                    'url': entry.link,
                    'source': feed['name'],
                    'date': datetime(*when[:6], tzinfo=timezone.utc).date().isoformat() if when else None,
                })
    return sorted(items, key=lambda n: n['date'] or '', reverse=True)


if __name__ == '__main__':
    save('reference.json', reference())
    save('industry.json', {'saved': date.today().isoformat(), 'stocks': stocks(), 'news': news()})
