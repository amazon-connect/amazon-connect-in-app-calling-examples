//  Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
//  SPDX-License-Identifier: MIT-0

const { describe, before, after, it } = require('mocha');
const MultiUserWebCallingPage = require('../pages/MultiUserWebCallingPage');
const DriverFactory = require('../utils/DriverFactory');

describe('Multi-User Web Calling Sample Test', function () {
  const driverFactory = new DriverFactory();
  let page;

  before(async function () {
    await driverFactory.build();
    page = new MultiUserWebCallingPage(driverFactory.driver);
  });

  after(async function () {
    await driverFactory.quit();
  });

  describe('Load the sample', function () {
    it('should show the create engagement view by default', async function () {
      await page.visit('/');
      await page.checkIfCreateViewIsDisplayed();
    });

    it('should show an empty form with video and screen share selected', async function () {
      await page.checkIfJoinFormIsReady();
    });
  });

  describe('Create an engagement without a display name', function () {
    it('should ask for a name', async function () {
      await page.clickCreateEngagementButton();
      await page.checkIfBannerShows('Please enter your name');
    });
  });

  describe('Load the sample with an engagement ID in the URL', function () {
    it('should prefill and lock the engagement ID', async function () {
      const engagementId = 'integration-test-engagement';
      await page.visitWithEngagementId(engagementId);
      await page.checkIfEngagementIdIsPrefilled(engagementId);
    });
  });
});
