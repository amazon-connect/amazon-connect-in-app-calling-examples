//  Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
//  SPDX-License-Identifier: MIT-0

const base = require('@playwright/test');

// Logs browser console warnings and errors, and fails the test on an uncaught page error.
exports.test = base.test.extend({
  // A project can set this to false to keep the console of the page out of the test output.
  logBrowserConsole: [true, { option: true }],
  failOnPageErrors: [
    async ({ page, logBrowserConsole }, use) => {
      const errors = [];
      page.on('console', (msg) => {
        if (logBrowserConsole && ['error', 'warning'].includes(msg.type())) {
          console.log(`[browser:${msg.type()}] ${msg.text()}`);
        }
      });
      page.on('pageerror', (e) => {
        console.log(`[browser:pageerror] ${e.message}`);
        errors.push(e.message);
      });
      await use();
      base.expect(errors, 'uncaught page errors').toEqual([]);
    },
    { auto: true },
  ],
});
exports.expect = base.expect;
