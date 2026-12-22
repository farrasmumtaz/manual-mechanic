module.exports = {
  rootDir: '..',
  testRegex: 'test/(scalable-c3|scientific-rag-pilot|scientific-multi-agent)\\.spec\\.ts$',
  transform: { '^.+\\.ts$': 'ts-jest' },
  testEnvironment: 'node',
};
