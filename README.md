# Smart Bonafide Certificate System

**Smart Bonafide Certificate System with Intelligent Error Detection and Certificate Reuse**

A complete multi-role college management web application built for **Students**, **Class Incharges**, and **Administrators** to manage Bonafide Certificate applications, catch input errors using deterministic validation rules, prevent duplicate certificate issuance, and generate print-ready official certificates.

---

## Live Preview vs. Windows Flask + MySQL Setup

This repository includes:
1. **Live Full-Stack Web App (`src/` + `server.ts`)**: Runs directly in the live preview using React, Vite, Tailwind CSS, and an Express backend with scrypt password hashing, CSRF tokens, role-based access control, persistent JSON storage mirroring the 5 SQL tables, and printable A4 certificates.
2. **Windows 11 Python Flask + MySQL Package (`flask_backend/`)**: Contains the complete `schema.sql`, `app.py`, `config.py`, `database.py`, `seed_demo.py`, `requirements.txt`, and `.env.example` targeting your existing MySQL 8 database named `smart_bonafide`.

---

## Roles & Workflow

1. **Student** submits a Bonafide application -> status becomes **`Pending Incharge`**.
2. **Class Incharge** checks student details and letter info -> approves (**`Pending Admin`**) or rejects with mandatory remarks (**`Rejected`**).
3. **Administrator** verifies the request and checks duplicate records -> approves and generates a unique certificate (**`Issued`**) or rejects with remarks (**`Rejected`**).
4. **Students** can track status, view rejection remarks, re-apply after rejection, or preview/print/save issued certificates as PDF.

---

## Rule-Based Intelligent Error Detection

The validation engine runs **real deterministic rules** (no fake AI or machine-learning claims) on both frontend and backend:
- Rejects empty required fields.
- Validates student full name format (letters, spaces, initials only).
- Validates register number format (`6-16` uppercase alphanumeric characters, e.g., `22CSE045`).
- Cross-checks register number and department against the student profile.
- Validates consecutive academic year format (`YYYY-YYYY`, e.g., `2026-2027`).
- Blocks vague/incomplete purposes and placeholder letter text.
- Shows contextual suggestions when bank/branch, scholarship scheme, or passport authority details are missing.
- Blocks duplicate active requests and already-issued certificates with the message:
  > **"Certificate already issued for this purpose and academic year."**

---

## Windows 11 Setup (Python + Flask + MySQL 8)

### Step 1: Open PowerShell inside `flask_backend`
```powershell
cd flask_backend
python -m venv venv
.\venv\Scripts\activate
pip install -r requirements.txt
```

### Step 2: Import Database Schema into `smart_bonafide`
Open **MySQL Command Line Client** or **MySQL Workbench** and run `flask_backend/schema.sql`. This creates all 5 tables (`users`, `student_profiles`, `bonafide_requests`, `certificates`, `audit_logs`) inside the existing `smart_bonafide` database without dropping any existing database.

### Step 3: Create your local `.env` file
```powershell
copy .env.example .env
```
Open `.env` in Notepad and enter your own MySQL password next to `DB_PASSWORD=` and a random string next to `FLASK_SECRET_KEY=`.

### Step 4: Create Demo Accounts
```powershell
python seed_demo.py
```
Enter passwords when prompted for:
- `student@college.edu`
- `incharge@college.edu`
- `admin@college.edu`

### Step 5: Run Flask
```powershell
python app.py
```
Verify database connection in your browser at `http://127.0.0.1:5000/api/health`.

---

## Deploying to Vercel

1. Push this project to a GitHub repository.
2. Open [vercel.com/new](https://vercel.com/new) and import that repository.
3. Keep the default Vite settings (`Build Command: npm run build`, `Output Directory: dist`).
4. Note: Vercel hosts the static frontend cleanly (`vercel.json` is already included). Because the Express backend uses a persistent local file store (`data/smart_bonafide_store.json`), deploy the full-stack server via **Publish** (Cloud Run) or connect a hosted database (MySQL/Postgres/Firestore) before moving backend API routes to Vercel Serverless Functions.

---

## Testing Checklist

1. Student login & new student registration.
2. Submit application with invalid register number / short letter details -> verify error messages.
3. Submit duplicate request for `Education Loan` (`2026-2027`) as `22CSE045` -> verify duplicate block and reuse shortcut.
4. Class Incharge login -> approve or reject with remarks.
5. Admin login -> approve `Pending Admin` request to generate certificate.
6. Preview & Print / Save as PDF from the Certificate Preview modal.
7. Verify Admin Duplicate Check, Reports CSV export, and Audit Logs.
