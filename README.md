# Website Uptime Monitor

A full-stack web application that monitors website availability, tracks response times, detects incidents, and uses AI to explain website failures in simple language.

## Features

- Add and manage websites to monitor.
- Automatically check website availability at configured intervals.
- Classify websites as **UP**, **SLOW**, or **DOWN**.
- Track response times and uptime.
- Detect and track incidents.
- View monitoring history and dashboard statistics.
- Generate AI-powered incident explanations using Groq.
- Store monitoring checks, incidents, and AI diagnoses in MySQL.

## Tech Stack



Frontend: React, Vite, JavaScript, CSS, Recharts
Backend: Node.js, Express.js
Database: MySQL 8, mysql2
Scheduling:node-cron
AI :Groq API, groq-sdk

## Project Structure

```text
website-uptime-monitor/
├── frontend/
├── backend/
├── database/
│   └── schema.sql
├── README.md
└── .gitignore
```

## Setup and Installation

### 1. Clone the repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd website-uptime-monitor
```

### 2. Set up the database

1. Open MySQL Workbench.
2. Execute `database/schema.sql`.
3. This creates the `website_monitor` database and required tables.

### 3. Configure the backend

Navigate to the backend directory:

```bash
cd backend
npm install
```

Create a `.env` file inside `backend/`:

```env
NODE_ENV=development
PORT=5000
CORS_ORIGIN=http://localhost:5173

DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=website_monitor
DB_CONNECTION_LIMIT=10

MONITOR_CRON_SCHEDULE=*/10 * * * * *
MONITOR_CONCURRENCY=5
INCIDENT_FAILURE_THRESHOLD=2

GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=openai/gpt-oss-20b
GROQ_TIMEOUT_MS=15000
```

Start the backend:

```bash
npm run dev
```

### 4. Configure the frontend

Open a new terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the application at:

`http://localhost:5173`

## How Monitoring Works

- Websites are checked automatically using a background scheduler.
- Response time and HTTP status are recorded for each check.
- Monitoring results are classified as UP, SLOW, or DOWN.
- Consecutive failures can trigger an incident.
- Recovery checks update the incident status.
- Monitoring history is stored in MySQL.

## AI Incident Diagnosis

The application uses Groq AI to explain detected incidents.

When requested, the AI analyzes monitoring information and provides:

- A simple explanation of what happened.
- A possible cause of the failure.
- Suggested troubleshooting actions.

AI diagnosis is generated on demand and does not control website status classification.

## Environment Variables

Never commit `.env` files, database passwords, or API keys to GitHub.

Use `.env.example` as a reference for required configuration.


## How Monitoring Checks Work

### Check Scheduling

- A `node-cron` background job runs every **10 seconds** (`*/10 * * * * *`).
- Each scheduler tick checks only active websites (`is_active = TRUE`) whose individual `check_interval_seconds` has elapsed since their previous check. The default interval is **60 seconds**.
- Up to **5 checks** run concurrently (`MONITOR_CONCURRENCY=5`).
- Overlapping checks for the same website are skipped.
- Every check validates the URL and resolved IP address using SSRF protection. This blocks localhost, private, loopback, link-local and cloud metadata IP addresses, as well as unsafe redirects. Connection-level IP pinning helps prevent DNS rebinding attacks.

### Status Classification

Each monitoring check sends an HTTP `GET` request with a **5-second timeout** and measures response time using `performance.now()`.


 `UP` : HTTP response below 500 in less than 1000 ms |
`SLOW` : HTTP response below 500 in 1000 ms or more |
`DOWN` : Request timeout, DNS or connection failure, more than 5 redirects, or HTTP 5xx response |
`PENDING` : Website has not completed its first monitoring check |

HTTP 4xx responses are considered reachable because the server successfully responded.

### Uptime Calculation and Incident Detection

- **Time-based uptime:** Calculated as `(available_duration / observed_duration) × 100` over the selected reporting period: `1h`, `6h`, `24h`, `7d`, or `30d`.
- **Monitoring gaps:** Gaps longer than `2 × check_interval_seconds + 15 seconds` are treated as unknown rather than available or unavailable.
- **Incident creation:** An `OPEN` incident is created after **2 consecutive DOWN checks** (`INCIDENT_FAILURE_THRESHOLD=2`).
- **Incident recovery:** An incident is automatically marked `RESOLVED` when the website responds with either `UP` or `SLOW`.

## AI-Powered Incident Diagnosis

AI diagnosis is generated manually and on demand when the user clicks **AI Diagnose** on an incident.

1. The backend retrieves the incident and its recent monitoring evidence from MySQL.
2. Relevant evidence includes HTTP status codes, response times, error types and error messages.
3. The evidence is sent to **Groq AI** using the `openai/gpt-oss-20b` model.
4. The AI generates three beginner-friendly outputs