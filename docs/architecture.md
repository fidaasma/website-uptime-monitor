# System Architecture

## 1. Architecture Overview

The Website Uptime Monitor follows a modular monolithic architecture.

The application consists of three main layers:

1. Frontend: React application.
2. Backend: Node.js and Express application.
3. Database: MySQL.

## 2. Communication Flow

The frontend communicates with the backend through REST APIs.

The backend handles business logic, monitoring operations and database access.

The frontend never connects directly to the database.

## 3. Backend Organisation

The backend is organised into feature modules.

- Websites: website management.
- Monitoring: availability and response-time checks.
- Incidents: outage tracking.
- Diagnoses: AI-generated failure explanations.
- Dashboard: aggregated monitoring information.

Each module separates HTTP routing, controllers, business logic, database operations and validation where appropriate.

## 4. Background Monitoring

Scheduled jobs trigger monitoring operations independently of frontend requests.

The monitoring service performs the actual checks and stores their results.

## 5. Security Principles

- Store secrets in environment variables.
- Validate incoming requests.
- Use parameterised SQL queries.
- Protect against Server-Side Request Forgery (SSRF).
- Keep database credentials and AI API keys on the backend.

## 6. Extensibility

New functionality should be introduced as independent modules wherever practical.

Monitoring logic, AI diagnosis and dashboard presentation should remain separate.
