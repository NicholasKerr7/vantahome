const expoPreset = require("jest-expo/jest-preset");

/** @type {import('jest').Config} */
module.exports = {
  preset: "jest-expo",
  // The URI and SVG selector parsers ship as ESM. Transform them as Metro does while
  // retaining every other exclusion supplied by the Expo preset.
  transformIgnorePatterns: expoPreset.transformIgnorePatterns.map((pattern) =>
    pattern.replace("/node_modules/", "/node_modules/(?!(?:decode-uri-component|css-what)(?:/|$))"),
  ),
  setupFilesAfterEnv: ["<rootDir>/jest.setup.js"],
  testMatch: ["**/?(*.)+(spec|test).[tj]s?(x)"],
  // The standalone bridge suite runs under Node rather than the Expo runtime.
  modulePathIgnorePatterns: [
    "<rootDir>/packages/home-scene/",
    "<rootDir>/vantahome/",
    "<rootDir>/dist/",
    "<rootDir>/voice-linking-dist/",
    "<rootDir>/voice-linking-cloudflare/",
    "<rootDir>/bridge/runtime-tests/",
    "<rootDir>/bridge-dist/",
  ],
  watchPathIgnorePatterns: ["<rootDir>/vantahome/"],
};
