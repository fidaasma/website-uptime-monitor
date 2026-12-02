# Website Uptime Monitor

A web-based website monitoring system that checks website availability, tracks response times, calculates uptime statistics, and uses AI to explain potential causes of failures in simple language.



## Objectives

- Add and remove websites for monitoring.
- Track website availability and response times.
- Classify website health as UP, SLOW, or DOWN.
- Maintain historical monitoring records.
- Display uptime statistics and response-time charts.
- Detect common errors such as DNS failures, connection errors, timeouts, and TLS certificate problems.
- Use AI to explain technical failures in understandable language.

## Technology Stack

 Frontend: React, JavaScript, Vite
 Backend : Node.js, Express 
 Database: MySQL 
 Database Driver:mysql2 
 Monitoring Scheduler: node-cron
 Charts :Recharts 
 AI Diagnosis :Gemini API / Groq 
 Version Control :Git and GitHub 

## Planned Architecture


- Frontend: user interface and dashboard.
- Backend: APIs, monitoring logic and AI diagnosis.
- Database: website records, monitoring history and incident information.

## Documentation

Detailed technical documentation will be maintained in the `docs/` directory as development progresses.

## Security

- API keys and credentials will be stored in environment variables.
- Environment files containing secrets will not be committed.
- User input and website URLs will be validated.
- Database queries will use parameterised statements.
- Website monitoring will include protections against Server-Side Request Forgery (SSRF).

