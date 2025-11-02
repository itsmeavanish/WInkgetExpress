#!/usr/bin/env node

/**
 * Cross-platform script to start Expo in offline mode
 * Works on Windows, macOS, and Linux
 */

const { spawn } = require('child_process');
const os = require('os');

// Set environment variables
process.env.EXPO_NO_TELEMETRY = '1';

// Start Expo with offline flag
const expoProcess = spawn('npx', ['expo', 'start', '--offline'], {
  stdio: 'inherit',
  shell: os.platform() === 'win32'
});

expoProcess.on('close', (code) => {
  process.exit(code);
});

