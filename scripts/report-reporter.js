// Custom node:test reporter: collects the real results and writes test-report.json + report.txt.
// Build metadata comes from Jenkins environment variables when the tests run in the pipeline.
const fs = require('node:fs');

function failureMessage(error) {
  if (!error) return null;
  const cause = error.cause || error;
  const msg = String(cause.message || error.message || error).split('\n')[0].replace(/:$/, '');
  return 'expected' in cause ? `${msg} (expected ${JSON.stringify(cause.expected)}, got ${JSON.stringify(cause.actual)})` : msg;
}

module.exports = async function* reporter(source) {
  const tests = [];
  for await (const event of source) {
    if (event.type !== 'test:pass' && event.type !== 'test:fail') continue;
    if (event.data.details && event.data.details.type === 'suite') continue;
    const failed = event.type === 'test:fail';
    tests.push({
      name: event.data.name,
      result: failed ? 'failed' : 'passed',
      durationMs: Math.round((event.data.details && event.data.details.duration_ms) || 0),
      failureMessage: failed ? failureMessage(event.data.details.error) : null,
    });
  }

  const passed = tests.filter((t) => t.result === 'passed').length;
  const failed = tests.length - passed;
  const env = process.env;
  const report = {
    repository: env.GIT_URL || 'local',
    branch: env.GIT_BRANCH || 'local',
    commitSha: env.GIT_COMMIT || 'local',
    pipelineRunId: env.BUILD_TAG || 'local',
    runNumber: env.BUILD_NUMBER || 'local',
    jobName: env.JOB_NAME || 'local',
    agentName: env.NODE_NAME || 'local',
    buildUrl: env.BUILD_URL || 'local',
    timestamp: new Date().toISOString(),
    tests,
    summary: { total: tests.length, passed, failed },
    status: failed === 0 && tests.length > 0 ? 'passed' : 'failed',
  };
  fs.writeFileSync('test-report.json', JSON.stringify(report, null, 2));

  const lines = [
    `Job: ${report.jobName}  Build: #${report.runNumber}  Agent: ${report.agentName}`,
    `Repository: ${report.repository}  Branch: ${report.branch}`,
    `Commit: ${report.commitSha}`,
    `Overall status: ${report.status.toUpperCase()}  (total ${tests.length}, passed ${passed}, failed ${failed})`,
    '',
    ...tests.map((t) => `${t.result === 'passed' ? 'PASS' : 'FAIL'}  ${t.name}${t.failureMessage ? `\n      ${t.failureMessage}` : ''}`),
  ];
  fs.writeFileSync('report.txt', lines.join('\n') + '\n');
};
