//  Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
//  SPDX-License-Identifier: MIT-0

const assert = require('assert');
const { By } = require('selenium-webdriver');
const BasePage = require('./BasePage');
const config = require('../utils/config');

const ELEMENTS = {
  joinViewContainer: By.id('join-view-container'),
  createEngagementHeader: By.id('create-engagement-header'),
  joinEngagementHeader: By.id('join-engagement-header'),
  createEngagementButton: By.id('create-engagement-button'),
  joinEngagementButton: By.id('join-engagement-button'),
  engagementIdInputBox: By.id('engagement-id'),
  displayNameInputBox: By.id('display-name'),
  videoCapabilityCheckbox: By.id('video-capability'),
  screenShareCapabilityCheckbox: By.id('screenshare-capability'),
  banner: By.id('banner'),
};

class MultiUserWebCallingPage extends BasePage {
  constructor(driver) {
    super(driver, config.demos['multi-user'].baseUrl);
  }

  async visitWithEngagementId(engagementId) {
    await this.visit(`/?engagementId=${encodeURIComponent(engagementId)}`);
  }

  async clickCreateEngagementButton() {
    await this.find(ELEMENTS.createEngagementButton).click();
  }

  async checkIfCreateViewIsDisplayed() {
    await this.waitUntil(async () => {
      return (
        (await this.isDisplayed(ELEMENTS.createEngagementHeader)) &&
        (await this.isDisplayed(ELEMENTS.createEngagementButton))
      );
    }, 'The create engagement header and button were not displayed');

    assert.strictEqual(
      await this.find(ELEMENTS.createEngagementHeader).getText(),
      'Create an Engagement'
    );
    assert.strictEqual(
      await this.isDisplayed(ELEMENTS.joinEngagementHeader),
      false,
      'The join engagement header should be hidden in the create view'
    );
    assert.strictEqual(
      await this.isDisplayed(ELEMENTS.joinEngagementButton),
      false,
      'The join engagement button should be hidden in the create view'
    );
  }

  async checkIfJoinFormIsReady() {
    for (const inputBox of [ELEMENTS.engagementIdInputBox, ELEMENTS.displayNameInputBox]) {
      const element = this.find(inputBox);
      assert(await element.isDisplayed(), `Input box ${inputBox} was not displayed`);
      assert(await element.isEnabled(), `Input box ${inputBox} was not enabled`);
      assert.strictEqual(await element.getAttribute('value'), '');
    }

    for (const checkbox of [ELEMENTS.videoCapabilityCheckbox, ELEMENTS.screenShareCapabilityCheckbox]) {
      assert(await this.find(checkbox).isSelected(), `Checkbox ${checkbox} was not selected by default`);
    }
  }

  async checkIfBannerShows(message) {
    await this.waitUntil(async () => {
      const banner = this.find(ELEMENTS.banner);
      return (await banner.isDisplayed()) && (await banner.getText()) === message;
    }, `The banner did not show "${message}"`);
  }

  async checkIfEngagementIdIsPrefilled(engagementId) {
    await this.waitUntil(async () => {
      const inputBox = this.find(ELEMENTS.engagementIdInputBox);
      return (await inputBox.getAttribute('value')) === engagementId && !(await inputBox.isEnabled());
    }, `The engagement ID input box was not prefilled with "${engagementId}" and locked`);
  }
}

module.exports = MultiUserWebCallingPage;
