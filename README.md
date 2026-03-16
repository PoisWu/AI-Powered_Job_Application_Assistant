<!-- back to top anchor -->
<a id="readme-top"></a>

<!-- PROJECT SHIELDS -->
[![Contributors][contributors-shield]][contributors-url]
[![Forks][forks-shield]][forks-url]
[![Stargazers][stars-shield]][stars-url]
[![Issues][issues-shield]][issues-url]
[![License][license-shield]][license-url]
[![LinkedIn][linkedin-shield]][linkedin-url]

<!-- PROJECT HEADER -->
<br />
<div align="center">

<h3 align="center">AI-Powered Job Application Assistant</h3>

  <p align="center">
    Automate your entire job hunt — from parsing postings to generating tailored resumes and cover letters — through a clean React dashboard.
    <br />
    <a href="https://github.com/PoisWu/job-application-automator"><strong>Explore the docs »</strong></a>
    <br />
    <br />
    <a href="https://github.com/PoisWu/job-application-automator/issues/new?labels=bug&template=bug-report---.md">Report Bug</a>
    &middot;
    <a href="https://github.com/PoisWu/job-application-automator/issues/new?labels=enhancement&template=feature-request---.md">Request Feature</a>
  </p>
</div>

---

<!-- TABLE OF CONTENTS -->
<details>
  <summary>Table of Contents</summary>
  <ol>
    <li>
      <a href="#about-the-project">About The Project</a>
      <ul>
        <li><a href="#built-with">Built With</a></li>
      </ul>
    </li>
    <li>
      <a href="#getting-started">Getting Started</a>
      <ul>
        <li><a href="#prerequisites">Prerequisites</a></li>
        <li><a href="#installation">Installation</a></li>
      </ul>
    </li>
    <li><a href="#usage">Usage</a></li>
    <li><a href="#architecture">Architecture</a></li>
    <li><a href="#roadmap">Roadmap</a></li>
    <li><a href="#contributing">Contributing</a></li>
    <li><a href="#license">License</a></li>
    <li><a href="#contact">Contact</a></li>
    <li><a href="#acknowledgments">Acknowledgments</a></li>
  </ol>
</details>

---

<!-- ABOUT THE PROJECT -->
## About The Project

**AI-Powered Job Application Assistant** is a full-stack web application that automates the end-to-end job hunt workflow:

1. **Ingest** job postings from a live URL (Selenium scraping), an uploaded file (HTML / PDF / plain-text / screenshot), or manual entry.
2. **Parse** each posting with GPT-4 via LangChain into structured fields — role, company, required skills, salary range, experience level, and more.
3. **Generate** a tailored resume and cover letter as PDF for each job, with an LLM aligning your profile to the specific job description.
4. **Track** every application and its generated documents in a persistent SQLite database.
5. **Manage** everything through a React + TypeScript dashboard with live task-status polling.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

### Built With

[![Python][Python-badge]][Python-url]
[![FastAPI][FastAPI-badge]][FastAPI-url]
[![LangChain][LangChain-badge]][LangChain-url]
[![OpenAI][OpenAI-badge]][OpenAI-url]
[![SQLAlchemy][SQLAlchemy-badge]][SQLAlchemy-url]
[![Selenium][Selenium-badge]][Selenium-url]
[![React][React.js]][React-url]
[![TypeScript][TypeScript-badge]][TypeScript-url]
[![Vite][Vite-badge]][Vite-url]
[![TailwindCSS][Tailwind-badge]][Tailwind-url]

<p align="right">(<a href="#readme-top">back to top</a>)</p>

---

<!-- GETTING STARTED -->
## Getting Started

### Prerequisites

| Tool | Version | Purpose |
|------|---------|---------|
| Python | ≥ 3.11, < 3.14 | Backend runtime |
| [uv](https://github.com/astral-sh/uv) | latest | Python dependency manager |
| Node.js | ≥ 18 | Frontend build toolchain |
| Google Chrome | latest | Headless PDF rendering & URL scraping |
| OpenAI API key | — | LLM job parsing & document generation |

### Installation

1. **Clone the repo**
   ```sh
   git clone https://github.com/PoisWu/job-application-automator.git
   cd job-application-automator
   ```

2. **Install Python dependencies**
   ```sh
   uv sync
   ```

3. **Install frontend dependencies**
   ```sh
   make install-frontend
   # equivalent: cd frontend && npm install
   ```

4. **Configure your data folder**

   Copy the example folder and fill in your details:
   ```sh
   cp -r data_folder_example data_folder
   ```

   | File | What to edit |
   |------|-------------|
   | `data_folder/secrets.yaml` | Add your `llm_api_key` (OpenAI key) |
   | `data_folder/plain_text_resume.yaml` | Fill in your personal info, experience, and projects |
   | `data_folder/work_preferences.yaml` | Set your job-type, location, and experience-level filters |

   **`data_folder/secrets.yaml`** minimum:
   ```yaml
   llm_api_key: 'sk-...'
   ```

5. **Start the application**
   ```sh
   # Start both backend and frontend in parallel (recommended)
   make dev

   # Or start them separately:
   make backend    # FastAPI on http://localhost:8000
   make frontend   # Vite on http://localhost:5173
   ```

<p align="right">(<a href="#readme-top">back to top</a>)</p>

---

<!-- USAGE -->
## Usage

Open [http://localhost:5173](http://localhost:5173) in your browser.

### Adding a job

The dashboard offers three ways to add a job posting:

- **By URL** — paste any job posting URL; the backend launches a headless Chrome session, scrapes the page, and runs GPT-4 to extract structured fields.
- **By file upload** — upload an `.html`, `.pdf`, `.txt`, or image screenshot of a job posting.
- **Manually** — fill in the role, company, description, and other fields directly in the form.

### Generating documents

From the **Jobs** list, select any parsed job and click:

- **Generate Resume** — GPT-4 tailors your YAML profile to the job description, renders the result as an HTML resume, and converts it to PDF via headless Chrome.
- **Generate Cover Letter** — same pipeline, cover-letter variant.

Generated PDFs are persisted under `data_folder/output/` and immediately downloadable from the dashboard.

### CLI mode

A lightweight CLI is also available for batch resume/cover letter generation without the web UI:

```sh
uv run python main.py
```

<p align="right">(<a href="#readme-top">back to top</a>)</p>

---

<!-- ARCHITECTURE -->
## Architecture

```
┌─────────────────────────────────────────────────────────┐
│  React + TypeScript + Vite  (port 5173)                 │
│  Components: JobForm | AddJobByLink | AddJobByFile |     │
│              DatabaseJobsList                           │
└───────────────────────┬─────────────────────────────────┘
                        │ HTTP / REST
┌───────────────────────▼─────────────────────────────────┐
│  FastAPI  (port 8000)                                   │
│  Routers: /api/jobs  /api/tasks  /api/documents         │
│  Task Store: thread-safe in-memory registry             │
└──────────┬──────────────────────┬───────────────────────┘
           │                      │
┌──────────▼──────────┐  ┌───────▼──────────────────────┐
│  JobService          │  │  ResumeService               │
│  ├─ LLMParser        │  │  ├─ ResumeGenerator (LLM)   │
│  │  (LangChain/GPT4) │  │  ├─ StyleManager            │
│  └─ Selenium scraper │  │  └─ html_to_pdf (Selenium)  │
└──────────┬──────────┘  └───────┬──────────────────────┘
           │                      │
┌──────────▼──────────────────────▼───────────────────────┐
│  JobStore  — SQLAlchemy / SQLite                        │
│  data_folder/output/  — generated PDFs                  │
└─────────────────────────────────────────────────────────┘
```

The backend follows a **Clean Architecture** layering:

| Layer | Responsibility |
|-------|---------------|
| **Routers** | HTTP request/response; spawns background tasks |
| **Services** | Orchestrate LLM, scraping, and PDF-rendering logic |
| **Stores** | Persist/retrieve data via SQLAlchemy; no business logic |
| **LLMProvider** | Single injection point for credentials and the `ChatOpenAI` instance |

<p align="right">(<a href="#readme-top">back to top</a>)</p>

---

<!-- ROADMAP -->
## Roadmap

- [x] Job ingestion from URL, file upload, and manual entry
- [x] GPT-4 structured parsing (role, skills, salary, experience level)
- [x] Tailored resume PDF generation
- [x] Tailored cover letter PDF generation
- [x] Application tracking dashboard
- [ ] Multi-LLM provider selector in the UI (Anthropic, Gemini, Ollama)
- [ ] Direct job-board integration (LinkedIn, Indeed)
- [ ] Automated one-click application submission
- [ ] Export application history to CSV

See the [open issues](https://github.com/PoisWu/job-application-automator/issues) for a full list of proposed features and known issues.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

---

<!-- CONTRIBUTING -->
## Contributing

Contributions are what make the open-source community such an amazing place to learn, inspire, and create. Any contributions you make are **greatly appreciated**.

1. Fork the project
2. Create your feature branch
   ```sh
   git checkout -b feature/AmazingFeature
   ```
3. Commit your changes
   ```sh
   git commit -m 'Add some AmazingFeature'
   ```
4. Push to the branch
   ```sh
   git push origin feature/AmazingFeature
   ```
5. Open a Pull Request

<p align="right">(<a href="#readme-top">back to top</a>)</p>

---

<!-- LICENSE -->
## License

Distributed under the GNU Affero General Public License v3.0. See [`LICENSE`](LICENSE) for more information.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

---

<!-- CONTACT -->
## Contact

**Cheng-Yen Wu** — [linkedin.com/in/cheng-yen-wu](https://linkedin.com/in/cheng-yen-wu) — wu.chgyen@gmail.com

Project Link: [https://github.com/PoisWu/job-application-automator](https://github.com/PoisWu/job-application-automator)

<p align="right">(<a href="#readme-top">back to top</a>)</p>

---

<!-- ACKNOWLEDGMENTS -->
## Acknowledgments

* [AIHawk](https://github.com/AIHawk-FOSS/Auto_Jobs_Applier_AI_Agent) — the open-source project this work is forked from
* [LangChain](https://github.com/langchain-ai/langchain) — LLM orchestration framework
* [Best-README-Template](https://github.com/othneildrew/Best-README-Template) — README structure
* [Shields.io](https://shields.io) — badges
* [contrib.rocks](https://contrib.rocks) — contributor image

<p align="right">(<a href="#readme-top">back to top</a>)</p>

---

<!-- MARKDOWN LINKS & IMAGES -->
[contributors-shield]: https://img.shields.io/github/contributors/PoisWu/job-application-automator.svg?style=for-the-badge
[contributors-url]: https://github.com/PoisWu/job-application-automator/graphs/contributors
[forks-shield]: https://img.shields.io/github/forks/PoisWu/job-application-automator.svg?style=for-the-badge
[forks-url]: https://github.com/PoisWu/job-application-automator/network/members
[stars-shield]: https://img.shields.io/github/stars/PoisWu/job-application-automator.svg?style=for-the-badge
[stars-url]: https://github.com/PoisWu/job-application-automator/stargazers
[issues-shield]: https://img.shields.io/github/issues/PoisWu/job-application-automator.svg?style=for-the-badge
[issues-url]: https://github.com/PoisWu/job-application-automator/issues
[license-shield]: https://img.shields.io/github/license/PoisWu/job-application-automator.svg?style=for-the-badge
[license-url]: https://github.com/PoisWu/job-application-automator/blob/master/LICENSE
[linkedin-shield]: https://img.shields.io/badge/-LinkedIn-black.svg?style=for-the-badge&logo=linkedin&colorB=555
[linkedin-url]: https://linkedin.com/in/cheng-yen-wu

[Python-badge]: https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white
[Python-url]: https://python.org
[FastAPI-badge]: https://img.shields.io/badge/FastAPI-005571?style=for-the-badge&logo=fastapi
[FastAPI-url]: https://fastapi.tiangolo.com
[LangChain-badge]: https://img.shields.io/badge/LangChain-1C3C3C?style=for-the-badge&logo=langchain&logoColor=white
[LangChain-url]: https://langchain.com
[OpenAI-badge]: https://img.shields.io/badge/OpenAI-412991?style=for-the-badge&logo=openai&logoColor=white
[OpenAI-url]: https://openai.com
[SQLAlchemy-badge]: https://img.shields.io/badge/SQLAlchemy-D71F00?style=for-the-badge&logo=sqlalchemy&logoColor=white
[SQLAlchemy-url]: https://sqlalchemy.org
[Selenium-badge]: https://img.shields.io/badge/Selenium-43B02A?style=for-the-badge&logo=selenium&logoColor=white
[Selenium-url]: https://selenium.dev
[React.js]: https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB
[React-url]: https://reactjs.org
[TypeScript-badge]: https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white
[TypeScript-url]: https://typescriptlang.org
[Vite-badge]: https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white
[Vite-url]: https://vitejs.dev
[Tailwind-badge]: https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white
[Tailwind-url]: https://tailwindcss.com
