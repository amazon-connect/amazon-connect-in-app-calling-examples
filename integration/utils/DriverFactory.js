//  Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
//  SPDX-License-Identifier: MIT-0

const { Builder } = require('selenium-webdriver');
const config = require('./config');

// Capabilities for each supported host. Chrome is the only one for now.
const capabilitiesByHost = {
  chrome: config.chromeOptions,
};

class DriverFactory {
  async build(host = config.host) {
    if (!capabilitiesByHost[host]) {
      console.log(`Host "${host}" is not supported, running the tests in local Chrome.`);
    }
    const capabilities = capabilitiesByHost[host] || capabilitiesByHost.chrome;
    this.driver = await new Builder().withCapabilities(capabilities).build();
  }

  async quit() {
    if (this.driver) {
      await this.driver.quit();
    }
  }
}

module.exports = DriverFactory;
