//  Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
//  SPDX-License-Identifier: MIT-0

const { until } = require('selenium-webdriver');

class BasePage {
  constructor(driver, baseUrl) {
    this.driver = driver;
    this.baseUrl = baseUrl;
  }

  async visit(route = '/') {
    await this.driver.get(this.baseUrl + route);
  }

  find(locator) {
    return this.driver.findElement(locator);
  }

  // Waits until the condition returns a truthy value, and fails with the message otherwise.
  async waitUntil(condition, message, timeout = 10000) {
    return await this.driver.wait(condition, timeout, message);
  }

  async waitUntilLocated(locator, timeout = 10000) {
    return await this.driver.wait(until.elementLocated(locator), timeout);
  }

  async isDisplayed(locator) {
    return await this.find(locator).isDisplayed();
  }
}

module.exports = BasePage;
