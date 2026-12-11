//  Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
//  SPDX-License-Identifier: MIT-0

const base = require('@playwright/test');

// Logs browser console warnings and errors, and fails the test on an uncaught page error.
exports.test = base.test.extend({
  failOnPageErrors: [
    async ({ page }, use) => {
      const errors = [];
      page.on('console', (msg) => {
        if (['error', 'warning'].includes(msg.type())) {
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
