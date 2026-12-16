# Assignment Submission Portal – Jenkins CI (CSC418 Assignment 3)

**Student:** Maryam Fatima  **Registration No.:** FA23-BSE-007  **Course:** CSC418 DevOps for Cloud Computing

This repository reuses the Midterm **Assignment Submission Portal** and builds its Continuous Integration with **Jenkins** instead of GitHub Actions.
A Jenkins **Controller** and a Jenkins **Agent** run in separate Docker containers. Every push to `main` is picked up by SCM polling, then tested on the agent. The JSON test report is archived in Jenkins and sent to a local report receiver.

## Repository contents

| Path | Purpose |
|---|---|
| `src/server.js`, `src/store.js` | Portal web server (Node.js, no external packages) and JSON-file store |
| `public/index.html`, `public/validation.js` | Submission form and shared validation (required fields, http/https URL) |
| `test/portal.test.js` | Automated tests (3 required test cases) |
| `scripts/report-reporter.js` | Test reporter that writes the real results to `test-report.json` |
| `scripts/finalize-report.js` | Jenkins *Generate Report* stage, writes `reports/test-report.json` |
| `scripts/send-report.js` | Jenkins *Send Report* stage, POSTs the report to the receiver |
| `receiver/receiver.js` | Local report receiver (host computer, `0.0.0.0:5001`) |
| `Jenkinsfile` | Declarative pipeline (7 stages) |
| `jenkins/` | Docker setup: controller image + Configuration as Code, agent image, `docker-compose.yml` |

## 1. Run the application locally

Requirements: Node.js 20 or newer.

```powershell
npm install           # no external dependencies, just checks package.json
npm start             # http://localhost:3000   ($env:PORT=3005 to change the port)
npm test              # run the 3 tests
npm run test:report   # run the tests and write test-report.json + report.txt
```

The portal accepts name, registration number, assignment title and submission URL. It rejects missing fields and invalid URLs, saves valid submissions to `data/submissions.json` and lists them on the page.

| Test case | Expected result |
|---|---|
| Complete details and a valid submission URL | Saved (HTTP 201) and shown in the list |
| Missing registration number | Rejected (HTTP 400) |
| Invalid submission URL | Rejected (HTTP 400) and not saved |

## 2. Start the local report receiver (before running the pipeline)

```powershell
node receiver/receiver.js
# Report receiver listening on http://0.0.0.0:5001/report
```

The receiver runs on the host computer, outside Docker. Each report is saved as `received/test-report.json` (latest) and `received/build-<number>-<status>.json` (history). The agent reaches it at `http://host.docker.internal:5001/report`.

## 3. Start Jenkins (Controller + Agent) with Docker

```powershell
cd jenkins
Copy-Item .env.example .env      # set JENKINS_ADMIN_PASSWORD and REPO_URL
docker compose --env-file .env build
docker compose --env-file .env up -d controller
# after http://localhost:8081 is up, read the agent secret:
#   http://localhost:8081/computer/fa23-bse-007-linux/  (or jenkins-agent.jnlp)
# put it in .env as AGENT_SECRET=..., then:
docker compose --env-file .env up -d agent
```

| Component | Name |
|---|---|
| Controller container | `fa23-bse-007-jenkins-controller` (2 CPUs, 2 GB RAM, port 127.0.0.1:8081) |
| Agent container | `fa23-bse-007-jenkins-agent` (1.5 CPUs, 1.5 GB RAM) |
| Agent node / label | `fa23-bse-007-linux` / `fa23-bse-007-linux`, `linux` (1 executor, WebSocket inbound) |
| Pipeline job | `fa23-bse-007-assignment-pipeline` |
| Controller volume | `fa23-bse-007-jenkins-home` → `/var/jenkins_home` |
| Agent workspace volume | `fa23-bse-007-agent-workspace` → `/home/jenkins/agent` |
| Docker network | `fa23-bse-007-jenkins-network` |

The controller is configured by **Jenkins Configuration as Code** (`jenkins/controller/jenkins.yaml`). It sets 0 executors on the built-in node, creates the admin user, creates the permanent agent node and creates the pipeline job, which polls SCM every minute.

## 4. Pipeline stages (`Jenkinsfile`)

1. **Checkout** – checks out the commit that triggered the build.
2. **Environment Check** – prints the job name, build number and agent name.
3. **Install Dependencies** – `npm install`.
4. **Test** – `npm run test:report`. A failed test marks the build **FAILURE** through `catchError`, and the next stages still run.
5. **Generate Report** – writes `reports/test-report.json` with the real passed and failed counts.
6. **Archive Artifacts** – `archiveArtifacts reports/**`.
7. **Send Report** – POSTs the JSON to `http://host.docker.internal:5001/report`. This happens after every build, including failed ones.

**Trigger:** Jenkins SCM polling (`* * * * *`). A push to GitHub starts a build within about one minute.

## 5. Useful commands

```powershell
docker ps --filter name=fa23-bse-007
docker stats --no-stream fa23-bse-007-jenkins-controller fa23-bse-007-jenkins-agent
docker stop fa23-bse-007-jenkins-agent     # new builds wait in the queue
docker start fa23-bse-007-jenkins-agent    # queued build runs
docker exec fa23-bse-007-jenkins-agent ls -la /home/jenkins/agent/workspace/fa23-bse-007-assignment-pipeline
```

## 6. Clean up (after the demonstration only)

```powershell
cd jenkins
docker compose --env-file .env down            # keeps the volumes (jobs, history, workspace)
docker compose --env-file .env down --volumes  # also deletes Jenkins data and the agent workspace
```
