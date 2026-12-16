// Jenkins "Generate Report" stage.
// Takes the JSON written by the test reporter (the real test results), checks it and
// copies it into reports/ so Jenkins can archive it. If the tests could not run at all,
// it writes a failed report instead, so a report always exists.
const fs = require('node:fs');
const path = require('node:path');

const env = process.env;
const outDir = path.join(process.cwd(), 'reports');
fs.mkdirSync(outDir, { recursive: true });

let report;
try {
  report = JSON.parse(fs.readFileSync('test-report.json', 'utf8'));
} catch (err) {
  report = {
    repository: env.GIT_URL || 'local',
    branch: env.GIT_BRANCH || 'local',
    commitSha: env.GIT_COMMIT || 'local',
    pipelineRunId: env.BUILD_TAG || 'local',
    runNumber: env.BUILD_NUMBER || 'local',
    jobName: env.JOB_NAME || 'local',
    agentName: env.NODE_NAME || 'local',
    buildUrl: env.BUILD_URL || 'local',
    timestamp: new Date().toISOString(),
    tests: [],
    summary: { total: 0, passed: 0, failed: 0 },
    status: 'failed',
    error: `Tests did not produce a report: ${err.message}`,
  };
}

report.reportGeneratedBy = 'Jenkins Generate Report stage';
report.registrationNo = 'FA23-BSE-007';

const json = JSON.stringify(report, null, 2);
fs.writeFileSync(path.join(outDir, 'test-report.json'), json);
fs.writeFileSync(path.join(outDir, `test-report-build-${report.runNumber}.json`), json);
if (fs.existsSync('report.txt')) fs.copyFileSync('report.txt', path.join(outDir, 'report.txt'));

const s = report.summary;
console.log(`JSON report: status=${report.status} total=${s.total} passed=${s.passed} failed=${s.failed}`);
for (const t of report.tests) console.log(`  ${t.result.toUpperCase().padEnd(6)} ${t.name}`);
