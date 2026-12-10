//  Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
//  SPDX-License-Identifier: MIT-0

const path = require('path');
const { defineConfig } = require('@playwright/test');

const webFolder = path.resolve(__dirname, '../Web');
const ccpUrl = 'http://localhost:5500';
const multiUserUrl = 'http://127.0.0.1:8000';

module.exports = defineConfig({
  testDir: './tests',
  forbidOnly: !!process.env.CI,
  // On CI the github reporter adds annotations for failed tests to the pull request.
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: {
    browserName: 'chromium',
    launchOptions: {
      // Use a fake camera and microphone, and skip the permission prompt.
      args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
    },
  },
  // One project per sample, so that each spec file gets the address of its sample.
  projects: [
    { name: 'ccp', testMatch: 'ccp-web-calling.spec.js', use: { baseURL: ccpUrl } },
    { name: 'multi-user', testMatch: 'multi-user-web-calling.spec.js', use: { baseURL: multiUserUrl } },
  ],
  // Each sample is served by its own development server. Their dependencies have to be installed first.
  webServer: [
    {
      command: 'npm run start',
      cwd: path.join(webFolder, 'amazon-connect-ccp-web-calling-example'),
      url: ccpUrl,
      reuseExistingServer: !process.env.CI,
    },
    {
      command: 'npm run dev',
      cwd: path.join(webFolder, 'amazon-connect-multi-user-web-calling-sample', 'client'),
      url: multiUserUrl,
      reuseExistingServer: !process.env.CI,
    },
  ],
});
