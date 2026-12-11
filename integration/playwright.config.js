//  Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
//  SPDX-License-Identifier: MIT-0

const path = require('path');
const { defineConfig } = require('@playwright/test');

const webFolder = path.resolve(__dirname, '../Web');

// The samples under test. Each one has its own spec file and its own development server.
const samples = {
  ccp: {
    testMatch: 'ccp-web-calling.spec.js',
    url: 'http://localhost:5500',
    command: 'npm run start',
    cwd: path.join(webFolder, 'amazon-connect-ccp-web-calling-example'),
  },
  'multi-user': {
    testMatch: 'multi-user-web-calling.spec.js',
    url: 'http://127.0.0.1:8000',
    command: 'npm run dev',
    cwd: path.join(webFolder, 'amazon-connect-multi-user-web-calling-sample', 'client'),
  },
};

// Set SAMPLE to the name of one sample to start and test only that sample. Without it, all samples run.
const selected = process.env.SAMPLE;
if (selected && !samples[selected]) {
  throw new Error(`Unknown SAMPLE "${selected}". Use one of: ${Object.keys(samples).join(', ')}.`);
}
const names = selected ? [selected] : Object.keys(samples);

module.exports = defineConfig({
  testDir: './tests',
  forbidOnly: !!process.env.CI,
  // On CI the github reporter adds annotations for failed tests to the pull request,
  // and the html report is uploaded by the workflow when a test fails.
  reporter: process.env.CI ? [['list'], ['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    browserName: 'chromium',
    launchOptions: {
      // Use a fake camera and microphone, and skip the permission prompt.
      args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
    },
    // Keep a picture and a trace of the page for a failed test. Both show up in the html report.
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  // One project per sample, so that each spec file gets the address of its sample.
  projects: names.map((name) => ({
    name,
    testMatch: samples[name].testMatch,
    use: { baseURL: samples[name].url },
  })),
  // The dependencies of a sample have to be installed before its development server can start.
  webServer: names.map((name) => ({
    command: samples[name].command,
    cwd: samples[name].cwd,
    url: samples[name].url,
    reuseExistingServer: !process.env.CI,
  })),
});
