//  Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
//  SPDX-License-Identifier: MIT-0

const path = require('path');
const { defineConfig } = require('@playwright/test');

const webFolder = path.resolve(__dirname, '../Web');
const multiUserFolder = path.join(webFolder, 'amazon-connect-multi-user-web-calling-sample');

const ccpServer = {
  url: 'http://localhost:5500',
  command: 'npm run start',
  cwd: path.join(webFolder, 'amazon-connect-ccp-web-calling-example'),
};
const multiUserServer = {
  url: 'http://127.0.0.1:8000',
  command: 'npm run dev',
  cwd: path.join(multiUserFolder, 'client'),
};
// The API server of the multi-user sample. It calls Amazon Connect and Amazon DynamoDB with the
// AWS credentials of the environment. The preload keeps it reachable from this machine only.
// It prints the tokens of the call, so its output goes to a file and not to the console.
const multiUserApiServer = {
  // This address answers with 400 without calling AWS, which is enough to know that the server is up.
  url: 'http://127.0.0.1:3000/api/attendee',
  command: `node --require "${path.join(__dirname, 'listen-on-loopback.js')}" server/index.js > "${path.join(__dirname, 'multi-user-api-server.log')}" 2>&1`,
  cwd: multiUserFolder,
};

// The samples under test. Each one has its own spec file and its own development server.
// A sample with requiredEnv makes a real call, so it only runs when SAMPLE names it.
const samples = {
  ccp: {
    testMatch: 'ccp-web-calling.spec.js',
    servers: [ccpServer],
  },
  'multi-user': {
    testMatch: 'multi-user-web-calling.spec.js',
    servers: [multiUserServer],
  },
  'multi-user-e2e': {
    testMatch: 'multi-user-web-calling-e2e.spec.js',
    servers: [multiUserServer, multiUserApiServer],
    requiredEnv: ['AWS_REGION', 'CONNECT_INSTANCE_ID', 'CONNECT_CONTACT_FLOW_ID'],
    // Runs after the servers have started and before the test.
    globalSetup: path.join(__dirname, 'wait-for-engagements-table.js'),
    // A trace of a real call holds the tokens of the call, so none is recorded.
    // On CI the console of the page is not printed either, because the job log is public.
    use: { trace: 'off', logBrowserConsole: !process.env.CI },
  },
};

// Set SAMPLE to the name of one sample to start and test only that sample.
// Without it, all samples that need no AWS account run.
const selected = process.env.SAMPLE;
if (selected && !samples[selected]) {
  throw new Error(`Unknown SAMPLE "${selected}". Use one of: ${Object.keys(samples).join(', ')}.`);
}
// Run the entry that SAMPLE names, otherwise run every entry that has no requiredEnv.
const names = selected ? [selected] : Object.keys(samples).filter((name) => !samples[name].requiredEnv);

// If the entry is selected and a required variable is missing, the file stops with a message
// listing the missing variables.
const missingEnv = names.flatMap((name) => samples[name].requiredEnv || []).filter((name) => !process.env[name]);
if (missingEnv.length > 0) {
  throw new Error(`SAMPLE "${selected}" needs these environment variables: ${missingEnv.join(', ')}. See README.md.`);
}

module.exports = defineConfig({
  testDir: './tests',
  globalSetup: names.map((name) => samples[name].globalSetup).filter(Boolean),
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
    use: { baseURL: samples[name].servers[0].url, ...samples[name].use },
  })),
  // The dependencies of a sample have to be installed before its development server can start.
  webServer: names
    .flatMap((name) => samples[name].servers)
    .map((server) => ({ ...server, reuseExistingServer: !process.env.CI })),
});
