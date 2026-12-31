# Joshua Cundiff — Portfolio

Software engineer and data analyst, CS graduate (USF, May 2026), Google Data Analytics certified. This repository contains all of my portfolio projects, ranging from AI-powered tools to full-stack web applications and data analytics work.

**Portfolio:** https://jc-portfolio-r63w.onrender.com  
**LinkedIn:** https://linkedin.com/in/jc137  
**Email:** joshuacundiff321@gmail.com

---

## Projects

### [FlakkAi](./FlakkAi) — AI Code Analysis Platform
An AI-powered code analysis platform that detects bugs, security vulnerabilities, and performance issues across 13+ languages. Powered by the Claude API (Anthropic).

**Live Demo:** https://jc-portfolio-r63w.onrender.com/demos/flakkai/index.html  
`Python` `Flask` `Claude API` `JavaScript`

---

### [FlakkOps](./FlakkOps) — Operational Intelligence Dashboard
Built while I was Operations Manager at Skechers to automate weekly shipment manifest processing, track hundreds of SKUs, detect new products before arrival, and surface AI-powered insights. Reduced manual processing time by ~80%.

**Live Demo:** https://jc-portfolio-r63w.onrender.com/demos/flakkops/index.html  
`Python` `Flask` `SQLite` `pdfplumber` `Pandas`

---

### [Histacruise](./Histacruise) — Full-Stack Cruise Tracking Application
A full-stack web application for tracking personal cruise history with analytics dashboards, interactive port maps, a social community layer, and a live data pipeline collecting cruise industry stocks, news, and deals.

**Live Demo:** https://jc-portfolio-r63w.onrender.com/demos/histacruise/index.html  
`Python` `Flask` `PostgreSQL` `Supabase` `SQLAlchemy` `Chart.js` `Leaflet.js` `APScheduler`

---

### [Data & ML Projects](./CustomerData_Analysis) — Analytics & Machine Learning
Focused analytical projects including a Customer Segmentation Analysis (2,000 records, 5 personas) and a Cruise Price Predictor ML model (R² of 0.935 with Gradient Boosting on 5,000 synthetic records).

`Python` `Pandas` `NumPy` `Scikit-learn` `Matplotlib`

---

### [Home Lab](./portfolio/projects/home-lab) — Windows Server and Active Directory
A Windows Server 2025 domain built in VirtualBox, with DNS, users, security groups, and group-based file share permissions. Used to practice help desk tasks such as password resets, account unlocks, and offboarding.

`Windows Server 2025` `Active Directory` `DNS` `VirtualBox`

---

## Tech Stack Overview

| Area | Technologies |
|---|---|
| Languages | Python, JavaScript, SQL, R, Ruby, C, C++, C#, HTML/CSS |
| Frameworks | Flask, SQLAlchemy, Pandas, NumPy, Scikit-learn, Chart.js, Leaflet.js |
| AI & ML | Claude API, OpenAI API, Gradient Boosting, Feature Engineering, Computer Vision |
| Databases | PostgreSQL, SQLite, MySQL |
| Tools | Git, Supabase, Render, Tableau, pdfplumber |

---

## Setup After Cloning / Pulling

### FlakkOps

```bash
cd FlakkOps
python seed.py
```

### Histacruise

The `instance/` directory is gitignored and must be created manually before seeding:

```bash
mkdir -p Histacruise/instance
cd Histacruise
pip install -r requirements.txt
python seed.py
```

Demo login for the Python app: `demo@histacruise.com` / `Demo1234!`
