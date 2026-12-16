// Local report receiver. Runs on the host computer (outside Docker), listens on 0.0.0.0:5001
// and saves every JSON test report that the Jenkins agent sends to /report.
//   received/test-report.json                 -> latest report
//   received/build-<number>-<status>.json     -> one file per Jenkins build (history)
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const PORT = Number(process.env.PORT || 5001);
const HOST = process.env.HOST || '0.0.0.0';
const TOKEN = process.env.RECEIVER_TOKEN || '';
const OUT_DIR = process.env.REPORT_DIR || path.join(process.cwd(), 'received');
const REQUIRED = ['repository', 'branch', 'commitSha', 'pipelineRunId', 'timestamp', 'tests', 'summary', 'status'];

fs.mkdirSync(OUT_DIR, { recursive: true });

const server = http.createServer((req, res) => {
  const reply = (code, text) => { res.writeHead(code, { 'Content-Type': 'text/plain' }); res.end(text); };

  if (req.method === 'GET' && req.url === '/health') return reply(200, 'ok');
  if (req.method === 'GET' && req.url === '/report') {
    const latest = path.join(OUT_DIR, 'test-report.json');
    if (!fs.existsSync(latest)) return reply(404, 'No report received yet');
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return fs.createReadStream(latest).pipe(res);
  }
  if (req.method !== 'POST' || req.url !== '/report') return reply(404, 'Not found');
  if (TOKEN && req.headers['x-report-token'] !== TOKEN) return reply(401, 'Bad token');

  let data = '';
  req.on('data', (c) => { data += c; if (data.length > 1e6) req.destroy(); });
  req.on('end', () => {
    let report;
    try { report = JSON.parse(data); } catch { return reply(400, 'Invalid JSON'); }
    const missing = REQUIRED.filter((k) => !(k in report));
    if (missing.length) return reply(400, `Missing fields: ${missing.join(', ')}`);

    const json = JSON.stringify(report, null, 2);
    const latest = path.join(OUT_DIR, 'test-report.json');
    fs.writeFileSync(latest + '.tmp', json);
    fs.renameSync(latest + '.tmp', latest);
    const histName = `build-${report.runNumber || 'x'}-${report.status}.json`;
    fs.writeFileSync(path.join(OUT_DIR, histName), json);

    const s = report.summary;
    console.log(`[${new Date().toLocaleString()}] Report received from ${req.socket.remoteAddress}: ` +
      `${report.jobName || ''} #${report.runNumber} -> ${String(report.status).toUpperCase()} ` +
      `(passed ${s.passed}, failed ${s.failed}, total ${s.total}) commit ${String(report.commitSha).slice(0, 7)} -> saved ${histName}`);
    reply(200, `saved ${histName}`);
  });
});

server.listen(PORT, HOST, () => console.log(`Report receiver listening on http://${HOST}:${PORT}/report  (saving to ${OUT_DIR})`));
