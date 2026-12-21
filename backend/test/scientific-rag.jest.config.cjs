module.exports = {
  rootDir: '..',
  testRegex: 'test/(scientific-rag-pilot|rag-baseline-correctness|rag-g2-knowledge-exploration)\\.spec\\.ts$',
  transform: { '^.+\\.ts$': 'ts-jest' },
  testEnvironment: 'node',
};
