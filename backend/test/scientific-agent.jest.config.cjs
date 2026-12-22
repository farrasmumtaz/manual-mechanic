module.exports = {
  rootDir: '..',
  testRegex: 'test/(scientific-multi-agent|scientific-rag-pilot|phase-o-multi-agent|phase-u1-llm-centric|phase-v03-budget)\\.spec\\.ts$',
  transform: { '^.+\\.ts$': 'ts-jest' },
  testEnvironment: 'node',
};
