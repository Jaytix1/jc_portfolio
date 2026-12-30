# Portfolio update log

Source of truth for content: `resumes/resume_main.md` (started from the Nov 8, 2026 resume).
When something changes: edit the `.md` files, run `resumes/build.ps1` to rebuild the PDFs, update the site, then add an entry here.

## 2026-12-30

Status: committed and pushed to GitHub on 2026-12-30.

### Synced from GitHub (this folder was one commit behind, `4b86f0b4`)
- `portfolio/resume.pdf`: April version replaced with the Nov 8 version
- `portfolio/images/self-photo.jpg`: replaced with the Nov 8 headshot

### Homepage (`portfolio/index.html`, `portfolio/js/main.js`)
- Page title and rotating headline now match the resume: Software Engineer, Data Analyst, AI Developer, Operations Leader
- About: "available upon graduation" changed to graduated May 2026, available immediately
- Skills: added OpenAI API, Matplotlib, REST APIs (all from the resume)
- FlakkAi: added the missing link to its case study
- Histacruise: description now mentions the social layer and data pipeline
- Cruise Price Predictor: "93.5% accuracy" changed to "R² of 0.935" (the training script measures R², not accuracy)
- Experience: USF marked completed; Skechers bullets match the resume; Google Data Analytics certificate added (May 2026, date from the July resume)
- Fixed a script error when clicking the nav link on the FlakkOps and Histacruise case studies

### Other pages
- `projects/flakkops`: "Expected Impact" is now "Impact", since the resume says it is in production
- `projects/cruise-price-predictor`: same R² wording fix in three places
- `resume.html`: summary, skills, experience and education brought in line with the Nov 8 resume
- `README.md`: intro, R² wording, OpenAI API

### Left Skechers (December 2026)
- End date changed from "Present" to Dec 2026 on the homepage, `resume.html`, and all resumes
- FlakkOps wording moved to past tense where it described the job (homepage, case study, `resume.html`, both READMEs)

### Resumes and cover letter
- New `resumes/resume_main.md`: editable source for the website resume; `portfolio/resume.pdf` is now built from it
- All three tailored resumes: Skechers end date, Google certificate and Computer Networks coursework added, R² wording
- AI/ML resume PDF: fixed garbled characters. The old PDF showed "Â·" instead of dots and dashes
- PPRG cover letter: Skechers in past tense, R² wording
- New `resumes/build.ps1` builds all five PDFs from the `.md` files; the two old Python scripts are marked outdated

### New look: "Current" (chosen by Joshua)
- Homepage rebuilt: flowing line background, headshot at the top, wave section edges, a line linking the projects. Navy, teal and sea-foam colors, Outfit font
- Headline is now fixed text, "Software Engineer and Data Analyst"; the typing animation is gone
- Experience: Skechers listed first
- All five case studies restyled to match (`css/case-study.css`); their wording is unchanged
- `resume.html`: new font and teal accent. `resume.pdf` is unchanged
- `js/flow.js` is new; `css/style.css` and `js/main.js` rewritten
- Fixed: the case study back link was hidden on phones
- Checked at desktop and phone width: no broken local links or images, no sideways scrolling, menu and animation work. The contact form was not test-sent

### Open items
- [x] Anthropic API key from `FlakkAi/.env` revoked by Joshua (2026-12-30); FlakkAi needs a new key, kept out of GitHub
- [x] Removed from GitHub tracking (still on this PC, and in older history): `FlakkAi/.env`, `cookies.txt`, `.claude/settings.local.json`, `Histacruise/.claude/settings.local.json`, `tmpclaude-d2ce-cwd`
- [ ] `FlakkAi/.claude/settings.local.json` is still tracked too
- [ ] Resume the three demo services on Render (all suspended, returning 503)
- [ ] On hold, circle back: decide whether the Cruise Price Predictor page should say its data is synthetic
- [ ] Retire old copies: `jcResume.pdf` (July), `Joshua Cundiff — Resume(C).pdf` (April)
- [x] Pick a new look for the site (Current)
- [ ] FlakkAi case study: the picture captioned as the app's interface is really the logo; needs a real screenshot
- [x] Install Git on this PC (2.56.1)
- [x] Commit and push
