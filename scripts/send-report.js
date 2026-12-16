// Jenkins "Send Report" stage: POSTs the JSON report to the local report receiver.
// Usage: node scripts/send-report.js [reports/test-report.json]
const fs = require('node:fs');

(async () => {
  const url = process.env.RECEIVER_URL || 'http://host.docker.internal:5001/report';
  const file = process.argv[2] || 'reports/test-report.json';
  const body = fs.readFileSync(file, 'utf8');
  const headers = { 'Content-Type': 'application/json' };
  if (process.env.RECEIVER_TOKEN) headers['X-Report-Token'] = process.env.RECEIVER_TOKEN;

  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, { method: 'POST', headers, body });
      const text = await res.text();
      if (res.ok) return console.log(`Report delivered to ${url} (${res.status} ${text})`);
      console.error(`Receiver responded ${res.status}: ${text}`);
    } catch (err) {
      console.error(`Attempt ${attempt} failed: ${err.message}`);
    }
    await new Promise((r) => setTimeout(r, 2000 * attempt));
  }
  console.error('Could not deliver report to receiver');
  process.exit(1);
})();
