# Uptime Monitor

A MERN stack application that automatically checks the health of websites and APIs, records response times, and opens and closes incidents when a service goes down or recovers.

## Problem statement

Teams often find out a service is down only when users complain. Checking each service by hand is slow, and there is usually no record of when an outage started or how long it lasted.

Uptime Monitor solves this. A user registers the URLs or APIs they depend on. The system checks them on a schedule, records whether each one is UP or DOWN and how fast it responds, and opens an incident when a service fails. When the service recovers, the incident closes automatically, so there is a clear history of outages and their duration.

**Who it helps:** developers, DevOps engineers and small teams who need quick visibility into the health of their services.

## Features

### Authentication

- Register and log in with email and password.
- Passwords are hashed with bcrypt. Sessions use JWT.
- Login returns the same generic error for an unknown email and a wrong password.

### Monitor management

- Create, list, view, update, delete, pause and resume monitors.
- Each monitor has a name, a URL (http or https) and a check interval of 1 to 60 minutes.
- Users can only see and change their own monitors. Another user's monitor returns 404.
- Deleting a monitor also deletes its check history and incidents.

### Automated checks

- A scheduler runs every minute and checks each active monitor that is due.
- A check has a 10 second timeout. A 2xx or 3xx response is UP. Errors, timeouts, 4xx and 5xx responses are DOWN.
- Each result stores the status, response time, status code and error text.
- Checks run with limited concurrency (5 at a time). One failing check never stops the job, and overlapping runs are skipped.

### Incident tracking

- An incident opens when a monitor changes from UP (or UNKNOWN) to DOWN.
- Further DOWN checks do not create duplicates.
- The incident resolves automatically when the monitor recovers, and stores the start time, end time and reason.

### Dashboard and detail page

- Dashboard with UP, DOWN and UNKNOWN badges, last response time, last checked time and interval. It refreshes every 30 seconds.
- Detail page with a response-time chart for the last 50 checks, 24-hour uptime percentage, average response time and the incident history with durations ("Ongoing" for open incidents).
- Loading, empty and error states on every page.

### Validation and error handling

- Request validation with express-validator (URL must be http or https, interval 1 to 60, and so on).
- One central error handler returns clean JSON with correct status codes (400, 401, 404, 409, 500). Stack traces are logged on the server only and never sent to the client.

## Screenshots
![Login](image-4.png)
![Dashboard](image-5.png)
![Monitor](image-6.png)
![Test results](image-3.png)


## Technologies Used

| Layer | Technology |
|---|---|
| Frontend | React (Vite), React Router, Axios, Recharts |
| Backend | Node.js, Express 5 |
| Database | MongoDB (Atlas), Mongoose 9 |
| Scheduling | node-cron |
| Security | bcryptjs, jsonwebtoken, helmet, cors |
| Validation | express-validator |
| HTTP Checks | axios |
| Testing | Jest, Supertest |
| Dev Tools | nodemon, Code0 VS Code extension |

## Project Architecture

```text
uptime-monitor/
├── server/
│   ├── src/
│   │   ├── config/        database connection
│   │   ├── models/        User, Monitor, CheckResult, Incident
│   │   ├── routes/        auth, monitors
│   │   ├── controllers/   request and response handling
│   │   ├── services/      authService, monitorService, checkService, incidentService
│   │   ├── validators/    express-validator rules
│   │   ├── middleware/    auth, validate, errorHandler
│   │   ├── jobs/          scheduler (node-cron)
│   │   ├── utils/         AppError
│   │   ├── app.js         Express app (no listen, so tests can import it)
│   │   └── server.js      connects to the database, starts the scheduler, listens
│   ├── tests/
│   └── .env.example
└── client/
    ├── src/
    │   ├── api/           axios instance with token and 401 handling
    │   ├── context/       AuthContext
    │   ├── components/    monitor card, status badge, chart, incident list
    │   └── pages/         Login, Register, Dashboard, MonitorDetail
    └── .env.example
```

## Data Models

| **Model** | **Main Fields** |
|---|---|
| User | name, email (unique), passwordHash |
| Monitor | user, name, url, intervalMinutes, isActive, currentStatus (UP, DOWN, UNKNOWN), lastCheckedAt |
| CheckResult | monitor, status, responseTimeMs, statusCode, error, checkedAt |
| Incident | monitor, startedAt, resolvedAt, status (OPEN, RESOLVED), reason |

### Indexes
- CheckResult { monitor: 1, checkedAt: -1 } speeds up loading the latest checks for one monitor, which the chart uses.
- Incident { monitor: 1, status: 1 } speeds up the question "does this monitor already have an OPEN incident?", which prevents duplicate incidents

### How a check works

```text
every minute
  -> find active monitors that are due
  -> check each URL (10s timeout, max 5 at once)
  -> save a CheckResult and update the monitor status
  -> compare old and new status -> incident service
```

## Setup and installation
### Prerequisites
- Node.js 18 or newer (developed on Node 24)
- npm
- A MongoDB database. The free MongoDB Atlas M0 tier is enough.
- Git

### 1. Clone the repository
```
git clone https://github.com/Manjusha-06/uptime-monitor.git
cd uptime-monitor
```

### 2. Set Up the Database

1. Create a free cluster on MongoDB Atlas.
2. Create a database user (Database Access).
3. Allow your IP address (Network Access).
4. Copy the connection string (Connect → Drivers). Add the database name `uptime-monitor` after the host.

### 3. Configure the backend

```bash
cd server
npm install
cp .env.example .env
```
On Windows PowerShell, use copy .env.example .env. Then edit server/.env:

```env
PORT=5000
MONGO_URI=mongodb+srv://USERNAME:PASSWORD@cluster0.xxxxx.mongodb.net/uptime-monitor?retryWrites=true&w=majority
JWT_SECRET=use-a-long-random-string
JWT_EXPIRES_IN=7d
NODE_ENV=development
```

**Note:** Replace `USERNAME`, `PASSWORD`, and the MongoDB cluster hostname with your actual MongoDB Atlas credentials and connection details. Use a strong random string for `JWT_SECRET`.
The server refuses to start if JWT_SECRET is missing.

### 4. Configure the frontend
```
cd ../client
npm install
cp .env.example .env
```
Create `client/.env`:

```env
VITE_API_URL=http://localhost:5000
```

## Running the application
Open two terminals.
### Terminal 1: backend
```
cd server
npm run dev
```
You should see ```MongoDB connected``` and then ```Server running on port 5000.```

### Terminal 2: frontend
```
cd client
npm run dev
```
Open the address Vite prints, usually http://localhost:5173.
### Try it
1. Register an account and log in.
2. Add a monitor, for example `https://github.com`, with an interval of 1 or 5 minutes.
3. To simulate an incident, run a small local server and monitor it:

```bash
npx http-server -p 8080
```
Add a monitor for http://localhost:8080 with a 1 minute interval and wait for UP. Stop the server with Ctrl + C and wait for DOWN, which opens one incident. Start it again and the incident resolves.

Other URLs that fail on purpose: http://localhost:9999 (closed port) and https://httpbin.org/status/500 (HTTP 500).

## Known Limitations
- Only HTTP and HTTPS endpoints can be monitored, not databases.
- The scheduler runs inside the server process, so checks stop if the server stops.
- There are no email or Slack alerts.
- Monitors cannot be edited in the UI (the API supports it).
- Old check results are not deleted automatically.

## AI development experience (Code0)
I used the **Code0 VS Code extension** as a coding assistant while building this project. I decided the idea, architecture, data models and incident rules myself. Code0 helped me implement parts of it, and I reviewed, tested and corrected everything it produced before committing.

My approach for each task: give Code0 a specific prompt, review its plan, read the generated code, then test it myself and fix any problems.

## Tasks Where I Used Code0
### 1. Authentication and error handling
- **Used Code0 for:** register, login and /me endpoints, JWT middleware, validation and a central error handler.
- **What I verified:** tested every case in Postman and confirmed in MongoDB Atlas that passwords are stored as bcrypt hashes.
- **What I fixed:** the error handler returned stack traces in API responses. I changed it to log them on the server only, and updated the tests to match.

### 2. Monitor CRUD with ownership checks
- **Used Code0 for:** create, list, update, delete and pause endpoints where each user only sees their own monitors.
- **What I verified:** tested with two accounts to confirm one user gets 404 for the other's monitor, plus invalid URLs and intervals.
- **What I fixed:** the URL validator rejected http://localhost:8080, so I changed its require_tld setting.

### 3. Health checker and incident logic
- **Used Code0 for:** the check service, the scheduler and the incident service, based on the transition rules I wrote.
- **What I verified:** stopped a local server and confirmed exactly one incident opened, stayed at one across several failed checks, and resolved after I restarted the server.

### 4. Database models and tests

- **Used Code0 for:** the four Mongoose models with indexes, and Jest tests for the models, auth, monitors and incident transitions.
- **What I verified:** read each model against my design, ran npm test, and checked the database directly. The tests mock the database, so I verified real storage manually.