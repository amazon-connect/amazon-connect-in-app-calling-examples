//  Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
//  SPDX-License-Identifier: MIT-0

const assert = require('assert');
const { By } = require('selenium-webdriver');
const BasePage = require('./BasePage');
const config = require('../utils/config');

const ELEMENTS = {
  app: By.id('my-app'),
  connectStreamsCCPTitle: By.id('connect-streams-ccp-title'),
  connectStreamsCCP: By.id('connect-streams-ccp'),
  toggleCCPButton: By.id('toggle-ccp-button'),
  myCustomCCPTitle: By.css('my-custom-ccp > h1'),
  myCustomCCP: By.id('my-custom-ccp'),
  conferenceView: By.id('conference-view'),
  preferencesView: By.id('preferences-view'),
};

class CcpWebCallingPage extends BasePage {
  constructor(driver) {
    super(driver, config.demos.ccp.baseUrl);
  }

  async clickToggleCCPButton() {
    await this.find(ELEMENTS.toggleCCPButton).click();
  }

  async checkIfAppHasLoaded() {
    await this.waitUntilLocated(ELEMENTS.app);
    assert.strictEqual(await this.driver.getTitle(), 'Amazon Connect Web Calling');
  }

  async checkIfConnectStreamsCCPPanelIsDisplayed() {
    const title = this.find(ELEMENTS.connectStreamsCCPTitle);
    assert(await title.isDisplayed(), 'The Connect Streams CCP title was not displayed');
    assert((await title.getText()).startsWith('Connect Streams CCP'));
    assert(await this.isDisplayed(ELEMENTS.connectStreamsCCP), 'The Connect Streams CCP container was not displayed');
  }

  async checkIfMyCustomCCPPanelIsDisplayed() {
    const title = this.find(ELEMENTS.myCustomCCPTitle);
    assert(await title.isDisplayed(), 'The My Custom CCP title was not displayed');
    assert.strictEqual(await title.getText(), 'My Custom CCP');
    assert(await this.isDisplayed(ELEMENTS.myCustomCCP), 'The My Custom CCP container was not displayed');
    await this.find(ELEMENTS.conferenceView);
    await this.find(ELEMENTS.preferencesView);
  }

  async checkIfConnectStreamsCCPIsShown(buttonLabel = 'Hide') {
    await this.waitUntil(async () => {
      return (
        (await this.isDisplayed(ELEMENTS.connectStreamsCCP)) &&
        (await this.find(ELEMENTS.toggleCCPButton).getText()) === buttonLabel
      );
    }, `The Connect Streams CCP was not shown with a "${buttonLabel}" button`);
  }

  async checkIfConnectStreamsCCPIsHidden(buttonLabel = 'Display') {
    await this.waitUntil(async () => {
      return (
        !(await this.isDisplayed(ELEMENTS.connectStreamsCCP)) &&
        (await this.find(ELEMENTS.toggleCCPButton).getText()) === buttonLabel
      );
    }, `The Connect Streams CCP was not hidden with a "${buttonLabel}" button`);
  }
}

module.exports = CcpWebCallingPage;
