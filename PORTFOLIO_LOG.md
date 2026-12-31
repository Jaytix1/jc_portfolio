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

### FlakkOps browser demo
- New `portfolio/demos/flakkops/`: FlakkOps rebuilt to run in the browser, so it needs no Render service. Sample data, saved only in the visitor's browser
- Look: "Current" (option 1 of 4, chosen by Joshua), matching the portfolio. Samples are in `design-samples/flakkops/`
- Reads PDF and CSV manifests, including multi-page PDFs. Excel is not supported
- Fixed compared with the Python app: items lost on later PDF pages, CSV files coming in empty, charts fixed to 2025/2026, high-priority tasks sorting last
- The assistant uses built-in rules, not AI, and says so on screen
- The Python app in `FlakkOps/` is unchanged and still has those problems
- Sample products use made-up names and codes
- Live demo links on the homepage, case study and both READMEs now open this version
- Case study: added a line explaining the browser version. "Powered by FlakkAi" now says Claude, because the code calls Claude directly (homepage too)

### FlakkAi browser demo
- New `portfolio/demos/flakkai/`: five code examples (Python x2, JavaScript, Java, SQL), each with a review to compare against. Shares FlakkOps' style file, so both demos look the same
- The reviews are real: collected 2026-12-30 from Claude Haiku 4.5 with FlakkAi's own prompt, wording unedited
- Each was checked against its code. Four have a short fact check underneath where the AI was wrong or missed something
- Live demo links on the homepage and both READMEs point to this version, and the case study now has demo and source buttons
- New `FlakkAi/capture_demo_reviews.ps1`: collects the real reviews using FlakkAi's own prompt and model
- Python 3.13.17 reinstalled after the PC reset

### Histacruise browser demo and account security
- New `portfolio/demos/histacruise/`: add, edit, search and map cruises, statistics, badges, budget, compare two cruises, cost estimate, spreadsheet import and export, sample community feed. No login or server
- Look: On Board, chosen by Joshua. Histacruise has its own brand, separate from the portfolio
- The six cruises are sample data. Share prices and headlines are real, saved 2026-12-30 by the new `Histacruise/capture_demo_data.py`
- Python app, accounts: sign-in limits, 10-character passwords, form forgery protection, an Account page to change the password and sign out other devices, safer cookies
- Python app, privacy: private photos and cruises stay private, and blocking covers profiles and posts
- Python app: a port or username can no longer run code on other members' pages
- Everyone has to sign in again once. Hosting it needs a real `SECRET_KEY`
- No password reset or email verification, because the app has no email service
- New `Histacruise/tests/test_security.py`: 19 tests, all passing
- Live demo links on the homepage, case study and both READMEs point to this version
- Case study: four real screenshots of the demo, and corrected claims about being live, privacy, notifications, deals and ship details

### Histacruise Python app fixes
- Round trips keep their return port. Only the same port twice in a row is dropped
- Stock chart shows the newest 30 days, not the oldest
- Deleting a cruise first clears its countdown and anything else that points at it
- Pages fit phones. Pictures went from about 14 MB to under 1 MB (smaller WebP copies; the originals are still in the folder)
- Sample deals say "Sample, not a real offer", don't link anywhere, and only appear when no real deals were found
- Ship details come in from Wikipedia and show in the cruise details window. Wikipedia limits lookups, so ships people sailed on go first
- Map routes follow the sea, using the same code as the browser demo
- Also fixed: a script error on a post's first reaction, "$Not specified" as a cost, and the squeezed "No photos yet" message
- New `Histacruise/tests/test_features.py`: 10 tests. All 29 tests pass

### Histacruise Python app: On Board look
- The full app now matches the browser demo: white pages, blue, navy and orange, Nunito Sans, the same logo and header
- The homepage ship lights one window for every night the member has sailed. Visitors see it fully lit
- Light and dark mode both redone, in the new `Histacruise/static/css/onboard.css` and recolored `style.css`
- Chart and map colors chosen to stay distinct for color-blind readers. Map colors no longer shuffle between visits
- Stock chart shows percent change on one scale, instead of prices on two
- Checked in both modes at phone and desktop width. 30 tests pass

### Cruise Price Predictor wording
- The case study, homepage card, web resume and README now say the 5,000 records are synthetic, not real prices
- Removed travel advice and market claims the generated data can't support, and the "industry data" wording
- Scores are shown as R² (0.935), not percentages. Per-night and booking-window statements corrected against the data
- `resume.pdf` and the other resumes and cover letter were not changed

### Contact form
- One labeled test message sent from the live site on Dec 30, 2026. The site showed "Message sent!" and Formspree returned 200. Inbox delivery still to be confirmed

### Home lab project
- New case study `portfolio/projects/home-lab/`: Windows Server 2025 and Active Directory in VirtualBox, with a diagram. Content comes from Joshua's home lab write-up
- Homepage: new project card, and an "IT and systems" skills group. README: new project entry
- A marked "In progress" section holds Group Policy (account lockout), the Windows client and the PowerShell bulk user scripts. Move each one up only after Joshua confirms it is finished, and update the homepage card too
- The resumes were not changed

### Open items
- [x] Home lab: Joshua confirmed on Dec 31 that the lockout policy, domain-joined client and bulk user script are finished. Moved them into the case study's completed lists, removed the "In progress" section and updated the homepage card
- [x] Histacruise demo, security changes and corrected case study published
- [x] Histacruise: old uploaded files removed, and new uploads are ignored by Git
- [x] Histacruise: remaining Python app fixes (return port, stock chart, countdown delete, phone layout and others)
- [ ] FlakkOps demo: try a real manifest (private test only, keep it off GitHub)
- [x] FlakkAi demo published
- [x] Anthropic API key from `FlakkAi/.env` revoked by Joshua (2026-12-30); FlakkAi needs a new key, kept out of GitHub
- [x] Removed from GitHub tracking (still on this PC, and in older history): `FlakkAi/.env`, `cookies.txt`, `.claude/settings.local.json`, `Histacruise/.claude/settings.local.json`, `tmpclaude-d2ce-cwd`
- [ ] `FlakkAi/.claude/settings.local.json` is still tracked too
- [ ] Resume the three demo services on Render (all suspended, returning 503)
- [x] Cruise Price Predictor page now says its data is synthetic
- [ ] Retire old copies: `jcResume.pdf` (July), `Joshua Cundiff — Resume(C).pdf` (April)
- [x] Pick a new look for the site (Current)
- [x] FlakkAi case study: real screenshots of the current app added, and outdated wording fixed (dark theme, Ctrl+Enter, highlighting in the editor)
- [x] Install Git on this PC (2.56.1)
- [x] Commit and push
