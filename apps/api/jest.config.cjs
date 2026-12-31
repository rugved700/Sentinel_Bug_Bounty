/** @type {import('jest').Config} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src'],
  testMatch: ['**/*.spec.ts'],
  moduleNameMapper: {
    '^@sentinel/contracts$': '<rootDir>/../../packages/contracts/src/index.ts',
    '^@sentinel/domain$': '<rootDir>/../../packages/domain/src/index.ts',
  },
};
