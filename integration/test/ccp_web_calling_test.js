//  Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
//  SPDX-License-Identifier: MIT-0

const { describe, before, after, it } = require('mocha');
const CcpWebCallingPage = require('../pages/CcpWebCallingPage');
const DriverFactory = require('../utils/DriverFactory');

describe('CCP Web Calling Example Test', function () {
  const driverFactory = new DriverFactory();
  let page;

  before(async function () {
    await driverFactory.build();
    page = new CcpWebCallingPage(driverFactory.driver);
  });

  after(async function () {
    await driverFactory.quit();
  });

  describe('Load the example', function () {
    it('should load the example successfully', async function () {
      await page.visit('/');
      await page.checkIfAppHasLoaded();
    });

    it('should show the Connect Streams CCP panel', async function () {
      await page.checkIfConnectStreamsCCPPanelIsDisplayed();
    });

    it('should show the My Custom CCP panel', async function () {
      await page.checkIfMyCustomCCPPanelIsDisplayed();
    });
  });

  describe('Toggle the Connect Streams CCP', function () {
    it('should be shown at first', async function () {
      await page.checkIfConnectStreamsCCPIsShown();
    });

    it('should hide the Connect Streams CCP', async function () {
      await page.clickToggleCCPButton();
      await page.checkIfConnectStreamsCCPIsHidden();
    });

    it('should display the Connect Streams CCP again', async function () {
      await page.clickToggleCCPButton();
      await page.checkIfConnectStreamsCCPIsShown();
    });
  });
});
