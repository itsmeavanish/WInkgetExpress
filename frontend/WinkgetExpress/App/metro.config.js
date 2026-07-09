const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Limit workers to 1 to prevent spawn UNKNOWN / jest-worker crashes on Windows
config.maxWorkers = 1;

module.exports = config;
