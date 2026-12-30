# Histacruise — Full-Stack Cruise Tracking Application

A full-stack web application for tracking personal cruise history with analytics dashboards, interactive port maps, a social community layer, and a live data pipeline collecting cruise industry stocks, news, and deals on scheduled intervals.

**Live Demo:** https://jc-portfolio-r63w.onrender.com/demos/histacruise/index.html  
**Demo login for the Python app:** `cruise_explorer` / `Demo1234!` (the live demo needs no login)

---

## Features

- **Interactive Port Map** — Leaflet.js map with markers for every port visited across all cruises
- **Spending Analytics** — Chart.js dashboards breaking down spending by cruise line, region, cabin type, and year
- **Live Data Pipeline** — HC_Pipeline collects cruise stock prices (CCL, RCL, NCLH), industry news, and deals on a schedule via APScheduler
- **Social Community** — add friends, share posts, react and comment, earn badges, and discover new users
- **User Authentication** — Flask-Login accounts with hashed passwords, sign-in limits and per-cruise privacy (see Account Security)
- **Friend & Block System** — send/accept friend requests, control cruise visibility per entry
- **Photo Galleries** — upload cruise and profile photos stored as BLOBs in the database
- **Badges & Milestones** — achievement system for cruise milestones (first voyage, globe trotter, days at sea, etc.)
- **Notifications** — notifications for friend requests, reactions, and comments

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | Python 3.13, Flask 3.0 |
| Database | PostgreSQL (Supabase), SQLAlchemy ORM, Alembic Migrations |
| Auth | Flask-Login, Flask-WTF, Werkzeug password hashing |
| Pipeline | APScheduler, yfinance, feedparser, BeautifulSoup4 |
| Frontend | Leaflet.js, Chart.js, Jinja2, JavaScript |
| Deployment | Render (Gunicorn), Supabase |

## Pipeline Architecture

The HC_Pipeline runs as a background daemon thread at startup and on a schedule:

| Collector | Interval | Data |
|---|---|---|
| Stock Collector | Every 2 hours | CCL, RCL, NCLH share prices via yfinance |
| News Collector | Every 3 hours | Headlines from cruise industry RSS feeds |
| Deals Collector | Every 6 hours | Promotions from major cruise lines, or labeled samples when none can be read |
| Ship Collector | Every 24 hours | Ship details from Wikipedia, starting with ships members have sailed on |

## Account Security

- Passwords need 10 or more characters, can't contain the username or email, and are stored as salted hashes
- Five wrong passwords for an account from one address pause sign-in for 15 minutes, with wider limits per account and per address
- Changing a password signs out every other device. The Account page can also do that on its own
- Every form and in-page change carries a CSRF token, including login and logout
- One rule decides who sees a cruise. It covers profiles, shared posts and photos, and it respects blocks
- Uploads are checked by their contents, and pictures only open for signed-in members who may see them
- Session cookies are HTTP-only, and HTTPS-only when hosted. A hosted app won't start without a real `SECRET_KEY`

There is no email service, so the app can't verify email addresses or reset a forgotten password.

Run the tests with `python -m unittest discover tests`. They cover security, cruises, the homepage and the data pipeline.

## Local Setup

1. Navigate to the Histacruise directory:
   ```bash
   cd Histacruise
   ```

2. Create and activate a virtual environment:
   ```bash
   python -m venv venv
   source venv/Scripts/activate  # Windows
   source venv/bin/activate      # Mac/Linux
   ```

3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```

4. Set environment variables if you need them. None are required on your own computer:

   | Name | What it does |
   |---|---|
   | `DATABASE_URL` | PostgreSQL connection. Without it, the app uses a local SQLite file |
   | `SECRET_KEY` | Signs sessions. **Required when hosted**: use a random value of at least 32 characters |
   | `ADMIN_USERNAMES` | Members who can start a data update, separated by commas. Register the name before you list it |
   | `HISTACRUISE_PIPELINE` | Set to `off` to stop collecting industry data |

5. Run the app:
   ```bash
   python app.py
   ```

6. Open http://localhost:5000

> **Database:** Production uses Supabase PostgreSQL via `DATABASE_URL`. Locally it falls back to SQLite automatically if `DATABASE_URL` is not set.
