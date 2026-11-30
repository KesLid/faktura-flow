# FakturaFlow — Automatyzacja faktur PDF i CRM zapytań dla małych firm

[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-0F6259?style=for-the-badge)](https://keslid.github.io/faktura-flow/)
[![Python](https://img.shields.io/badge/FastAPI-Python%203.12-3776AB?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/React%2019-TypeScript-3178C6?logo=react&logoColor=white)](https://react.dev/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)](https://www.docker.com/)

> **Live Demo (bez instalacji / no setup required):** https://keslid.github.io/faktura-flow/
>
> *English version below / Wersja polska poniżej.*

---

## 🇵🇱 Opis projektu (Polski)

**FakturaFlow** to aplikacja webowa dla małych firm i biur usługowych, która automatyzuje obieg faktur kosztowych PDF oraz obsługę zapytań ofertowych w lekkim CRM.

### Główne funkcje
- **Automatyczne pobieranie faktur PDF z poczty (IMAP):** konektor `imaplib` skanuje skrzynkę pod kątem nowych wiadomości z załącznikami PDF (w trybie bez poświadczeń udostępnia bezpieczną skrzynkę demonstracyjną).
- **Ekstrakcja danych z plików PDF:** parser w Pythonie (`pypdf` + reguły dopasowania dla polskich faktur VAT) wyodrębnia numer faktury, nazwę sprzedawcy, NIP, datę wystawienia, termin płatności, kwoty netto / VAT / brutto, stawkę VAT i automatyczną kategorię kosztu wraz ze wskaźnikiem pewności odczytu.
- **Uproszczony interfejs weryfikacji (UX):** po iteracjach i prezentacjach wersji demonstracyjnych z użytkownikami końcowymi cały proces przeglądu faktury został skrócony do wysuwanego panelu bocznego — bez zagnieżdżonych okien modalnych i zbędnych formularzy.
- **Eksport do arkuszy (Excel `.xlsx`, `.csv`, Google Sheets webhook):** jednym kliknięciem generowany jest wieloarkuszowy skoroszyt Excel (*Faktury*, *Zapytania CRM*, *Kontrahenci*) lub plik CSV z kodowaniem UTF-8 BOM dla polskiego Excela.
- **Mini-CRM zapytań i kontrahentów:** tablica Kanban i widok listy z etapami sprzedaży (*Nowe → Wycena → Wysłano ofertę → Wygrane / Utracone*) oraz automatyczne wiązanie dostawców i klientów po numerze NIP lub nazwie.
- **Konteneryzacja Docker pod serwer VPS:** gotowy zestaw `docker-compose.yml` z bazą **PostgreSQL 16**, backendem **FastAPI** i serwerem **Nginx** dla frontendu SPA.

### Architektura

```text
┌─────────────────────────────┐         HTTP / JSON          ┌──────────────────────────────┐
│  React + TypeScript (Vite)  │ ◄──────────────────────────► │      FastAPI (Python 3.12)   │
│  • Pulpit, Faktury, CRM     │   (lub lokalny tryb Demo     │  • Parser faktur PDF (pypdf) │
│  • Panel weryfikacji PDF    │    na GitHub Pages)          │  • Konektor poczty IMAP      │
│  • Eksport .xlsx / .csv     │                              │  • Eksport openpyxl / CSV    │
└─────────────────────────────┘                              └──────────────┬───────────────┘
                                                                            │ SQLAlchemy 2.0
                                                                            ▼
                                                             ┌──────────────────────────────┐
                                                             │        PostgreSQL 16         │
                                                             │  invoices • inquiries        │
                                                             │  contractors • sync_logs     │
                                                             └──────────────────────────────┘
```

### Jak działa Live Demo na GitHub Pages?
Wersja pod adresem **https://keslid.github.io/faktura-flow/** jest opublikowana na gałęzi `gh-pages` z flagą `VITE_DEMO_MODE=true` (gotowe pliki automatyzacji GitHub Actions znajdują się również w katalogu `docs/github-workflows/`). Działa w 100% po stronie przeglądarki (`localStorage`) — nie wymaga uruchamiania serwera na lokalnym komputerze, a jednocześnie pozwala:
- pobrać przykładowe faktury PDF z symulowanej skrzynki pocztowej,
- wgrać własny lub wygenerowany jednym kliknięciem plik PDF i przetestować ekstrakcję pól,
- zarządzać tablicą Kanban zapytań ofertowych oraz bazą kontrahentów,
- pobrać prawdziwy wieloarkuszowy plik **Excel (`.xlsx`)** oraz **CSV**.

### Wdrożenie pełnej wersji (FastAPI + PostgreSQL + Docker) na VPS

1. Skopiuj repozytorium na serwer VPS z zainstalowanym Dockerem:
   ```bash
   git clone https://github.com/KesLid/faktura-flow.git
   cd faktura-flow
   cp .env.example .env
   ```
2. Ustaw w `.env` silne hasło `POSTGRES_PASSWORD` oraz opcjonalnie dane skrzynki `IMAP_HOST`, `IMAP_USERNAME`, `IMAP_PASSWORD` (np. hasło aplikacji Gmail/OVH) i `SHEETS_WEBHOOK_URL`.
3. Uruchom kontenery:
   ```bash
   docker compose up -d --build
   ```
4. Aplikacja jest dostępna na porcie `8080` (zalecane wystawienie przez reverse proxy np. Caddy/Nginx z certyfikatem HTTPS Let's Encrypt), a dokumentacja Swagger API pod `/api/docs`.

### Uruchomienie testów (bez uruchamiania serwera)
```bash
# Testy backendu (FastAPI + parser PDF + eksport XLSX/CSV)
cd backend
python -m venv .venv
.venv/Scripts/activate   # Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
pytest -v

# Weryfikacja typów i build frontendu
cd ../frontend
npm ci
npm run typecheck
npm run build
```

---

## 🇬🇧 Project Overview (English)

**FakturaFlow** is a full-stack web application built with **Python (FastAPI), TypeScript, React, PostgreSQL, and Docker** for automating PDF invoice processing and client inquiry management in small businesses.

### Key Capabilities
- **Automated Email PDF Ingestion (IMAP):** Connects via `imaplib` to fetch incoming PDF invoice attachments (includes a built-in safe demo inbox when IMAP credentials are not set).
- **Structured PDF Data Extraction:** Parses Polish VAT invoice fields (invoice number, vendor name, tax ID / NIP, issue & due dates, net/VAT/gross totals, cost category) with confidence scoring and a streamlined slide-over review drawer.
- **Spreadsheet Export & Sync:** Generates formatted multi-sheet Excel workbooks (`.xlsx` via `openpyxl`), Excel-friendly UTF-8 BOM `.csv` exports, and supports pushing rows to Google Sheets via webhook.
- **CRM Pipeline & Contractor Directory:** Kanban & list views for client inquiries (`New → Quoting → Offer Sent → Won / Lost`) with automatic contractor linking across invoices and inquiries.
- **Production-Ready Docker Setup:** Containerized PostgreSQL 16, FastAPI (`uvicorn`), and Nginx SPA reverse proxy ready for one-command VPS deployment (`docker compose up -d --build`), backed by automated GitHub Actions CI (`pytest`, `tsc`, `vite build`) and GitHub Pages Live Demo deployment.

### Tech Stack
| Layer | Technologies |
| --- | --- |
| **Backend** | Python 3.12, FastAPI, SQLAlchemy 2.0, Pydantic v2, `pypdf`, `openpyxl`, `pytest` |
| **Frontend** | React 19, TypeScript 5.7, Vite 6, SheetJS (`xlsx`), Lucide Icons |
| **Database** | PostgreSQL 16 (`psycopg3`) |
| **DevOps & Deployment** | Docker, Docker Compose, Nginx, GitHub Actions CI & GitHub Pages |

## License
MIT — see [LICENSE](./LICENSE).
