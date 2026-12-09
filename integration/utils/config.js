//  Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
//  SPDX-License-Identifier: MIT-0

const path = require('path');

const pathToWebFolder = path.resolve(__dirname, '../../Web');

const config = {
  host: process.env.HOST || 'chrome',
  // The sample apps under test. Each one is served by its own dev server.
  demos: {
    'multi-user': {
      name: 'Multi-User Web Calling Sample',
      folder: path.join(pathToWebFolder, 'amazon-connect-multi-user-web-calling-sample', 'client'),
      startScript: 'dev',
      baseUrl: 'http://127.0.0.1:8000',
      port: 8000,
    },
    ccp: {
      name: 'CCP Web Calling Example',
      folder: path.join(pathToWebFolder, 'amazon-connect-ccp-web-calling-example'),
      startScript: 'start',
      baseUrl: 'http://localhost:5500',
      port: 5500,
    },
  },
  chromeOptions: {
    browserName: 'chrome',
    'goog:chromeOptions': {
      args: [
        // Use a fake camera and microphone, and skip the permission prompt.
        '--use-fake-device-for-media-stream',
        '--use-fake-ui-for-media-stream',
        '--window-size=1280,720',
        ...(process.env.HEADLESS_MODE === 'true' ? ['--headless=new'] : []),
      ],
    },
  },
};

module.exports = config;
