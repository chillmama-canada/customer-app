// The first render of a screen is slow when every suite runs in parallel
// (cold module graph + font/icon mocks); RNTL's default 1s findBy* timeout
// made the first test of a suite flaky. 5s still fails fast on real bugs.
const { configure } = require('@testing-library/react-native');

configure({ asyncUtilTimeout: 5000 });
jest.setTimeout(15000);
