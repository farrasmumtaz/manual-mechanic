// Isolated mocked agent suites: deliberately no database global setup or teardown.
module.exports = {
  rootDir: '..',
  testRegex: 'test/(phase-v.*|phase-o-multi-agent|phase-u.*|phase-m-adaptive-agent|agent-h1-evidence|agent-h2-observation-mode)\\.spec\\.ts$',
  transform: { '^.+\\.ts$': 'ts-jest' },
  testEnvironment: 'node',
  testPathIgnorePatterns: ['/phase-v04-policy-eval.spec.ts$'],
};
