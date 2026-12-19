//  Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
//  SPDX-License-Identifier: MIT-0

const base = require('@playwright/test');

// Logs browser console warnings and errors, and fails the test on an uncaught page error.
exports.test = base.test.extend({
  // A project can set this to false to keep the console of the page out of the test output.
  logBrowserConsole: [true, { option: true }],
  // Watches one page. A test calls this for every page that it opens itself, and can give
  // the page a name, which is then put in front of its uncaught errors.
  watchPage: async ({ logBrowserConsole }, use) => {
    const errors = [];
    const names = new Map();
    await use((page, name) => {
      const isWatched = names.has(page);
      names.set(page, name || names.get(page));
      if (isWatched) {
        return;
      }
      page.on('console', (msg) => {
        if (logBrowserConsole && ['error', 'warning'].includes(msg.type())) {
          console.log(`[browser:${msg.type()}] ${msg.text()}`);
        }
      });
      page.on('pageerror', (e) => {
        console.log(`[browser:pageerror] ${e.message}`);
        errors.push(names.get(page) ? `${names.get(page)}: ${e.message}` : e.message);
      });
    });
    base.expect(errors, 'uncaught page errors').toEqual([]);
  },
  failOnPageErrors: [
    async ({ page, watchPage }, use) => {
      watchPage(page);
      await use();
    },
    { auto: true },
  ],
});
exports.expect = base.expect;
