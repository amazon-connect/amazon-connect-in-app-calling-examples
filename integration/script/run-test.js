#!/usr/bin/env node
//  Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
//  SPDX-License-Identifier: MIT-0

// Stop on an old Node.js before anything is installed or started.
if (Number(process.versions.node.split('.')[0]) < 22) {
  console.error(`The integration tests need Node.js 22 or newer, but this is Node.js ${process.versions.node}.`);
  process.exit(1);
}

const { spawn, spawnSync } = require('child_process');
const http = require('http');
const path = require('path');
const minimist = require('minimist');
const config = require('../utils/config');

const integrationFolder = path.resolve(__dirname, '..');
const mocha = path.join(integrationFolder, 'node_modules', '.bin', 'mocha');

const info = (message) => console.log('\x1b[32m%s\x1b[0m', message);
const fail = (message) => console.log('\x1b[31m%s\x1b[0m', message);
const sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

// Test suites by name, with the demos each one needs.
const testSuites = {
  'multi-user': { file: 'test/multi_user_web_calling_test.js', demos: ['multi-user'] },
  ccp: { file: 'test/ccp_web_calling_test.js', demos: ['ccp'] },
};

// Demos started by this script, with the process that serves each one.
const startedDemos = [];

const usage = () => {
  const suiteLines = Object.entries(testSuites).map(([name, suite]) => `      ${name}  ${suite.file}`);
  console.log(
    [
      'Usage: npm run test -- [--test=<suite>] [--host=<browser>]',
      '',
      '  -t, --test   Suite to run. Defaults to all.',
      '      all  every suite in the test folder',
      ...suiteLines,
      '  -h, --host   Browser to drive. Defaults to chrome, which is the only choice for now.',
      '  --help       Print this text.',
      '',
      'Set HEADLESS_MODE=true to run the browser in headless mode.',
    ].join('\n')
  );
};

const parseArgs = () => {
  const options = minimist(process.argv.slice(2), {
    string: ['test', 'host'],
    boolean: ['help'],
    alias: { test: 't', host: 'h' },
    default: { test: 'all' },
    unknown: (argument) => {
      fail(`Unknown argument ${argument}`);
      usage();
      process.exit(1);
    },
  });

  if (options.help) {
    usage();
    process.exit(0);
  }
  if (options.test !== 'all' && !testSuites[options.test]) {
    fail(`Unknown test ${options.test}`);
    usage();
    process.exit(1);
  }
  if (options.host) {
    process.env.HOST = options.host;
  }
  return options;
};

// Resolves with the HTTP status code of the URL, 0 if something accepts the
// connection without answering, or null if nothing is listening.
const getStatusCode = (url) =>
  new Promise((resolve) => {
    const request = http.get(url, (response) => {
      response.resume();
      resolve(response.statusCode);
    });
    request.on('error', () => resolve(null));
    request.setTimeout(2000, () => {
      resolve(0);
      request.destroy();
    });
  });

const checkPortsAreFree = async (demos) => {
  for (const demo of demos) {
    if ((await getStatusCode(demo.baseUrl)) !== null) {
      throw new Error(`Port ${demo.port} is busy. Stop whatever is listening on ${demo.baseUrl} and try again.`);
    }
  }
};

const startDemos = async (demos) => {
  for (const demo of demos) {
    info(`Running npm ci for ${demo.name}`);
    const install = spawnSync('npm', ['ci'], { cwd: demo.folder, stdio: 'inherit' });
    if (install.status !== 0) {
      throw new Error(`npm ci did not succeed for ${demo.name}`);
    }

    info(`Launching the dev server of ${demo.name}`);
    // The dev server runs until it is stopped, so it is not awaited. It gets its
    // own process group so that it can be stopped together with what it spawns.
    const child = spawn('npm', ['run', demo.startScript], { cwd: demo.folder, stdio: 'inherit', detached: true });
    child.on('error', (error) => fail(`The dev server of ${demo.name} could not be launched: ${error.code}`));
    startedDemos.push({ demo, child });
  }
};

const waitUntilDemosStart = async () => {
  for (const { demo, child } of startedDemos) {
    info(`Checking ${demo.baseUrl} until ${demo.name} answers`);
    let isUp = false;
    for (let attempt = 0; attempt < 60 && !isUp && child.exitCode === null; attempt += 1) {
      isUp = (await getStatusCode(demo.baseUrl)) === 200;
      if (!isUp) {
        await sleep(1000);
      }
    }
    if (!isUp) {
      throw new Error(`${demo.name} is not being served at ${demo.baseUrl}`);
    }
    info(`${demo.name} is up`);
  }
};

const runTests = (suites) => {
  info('Starting mocha');
  const files = suites.map((suite) => suite.file);
  return spawnSync(mocha, files, { cwd: integrationFolder, stdio: 'inherit' }).status;
};

const stopDemos = () => {
  for (const { demo, child } of startedDemos.splice(0)) {
    try {
      // A negative pid addresses the whole process group of the dev server.
      process.kill(-child.pid, 'SIGKILL');
    } catch (error) {
      // Nothing to stop: the dev server is already gone.
    }
    info(`Stopped ${demo.name}`);
  }
};

for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  process.on(signal, () => {
    stopDemos();
    process.exit(1);
  });
}

const main = async () => {
  const options = parseArgs();
  const suites = options.test === 'all' ? Object.values(testSuites) : [testSuites[options.test]];
  const demos = [...new Set(suites.flatMap((suite) => suite.demos))].map((name) => config.demos[name]);

  try {
    await checkPortsAreFree(demos);
    await startDemos(demos);
    await waitUntilDemosStart();
    return runTests(suites);
  } finally {
    stopDemos();
  }
};

main().then(
  (status) => {
    if (status === 0) {
      info('Every test passed');
    } else {
      fail('At least one test failed');
    }
    process.exit(status === 0 ? 0 : 1);
  },
  (error) => {
    fail(error.message);
    process.exit(1);
  }
);
