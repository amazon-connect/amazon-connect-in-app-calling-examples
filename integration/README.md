# Integration tests for the web samples

These tests open the web samples of this repository in a real browser. They are written with [Mocha](https://mochajs.org/) and [Selenium WebDriver](https://www.selenium.dev/).

```plaintext
integration
  ├── pages                   # one class per sample page, holding its locators and checks
  ├── script                  # run-test.js, which serves the samples and runs the suites
  ├── test                    # the Mocha suites
  └── utils                   # settings and the browser driver setup
```

Each suite runs against one sample, served by that sample's own development server:

| Test | Sample | Served at |
| --- | --- | --- |
| `multi-user` | `Web/amazon-connect-multi-user-web-calling-sample/client` | `http://127.0.0.1:8000` |
| `ccp` | `Web/amazon-connect-ccp-web-calling-example` | `http://localhost:5500` |

The current tests only check that each sample loads and that its page works before a call starts. They do not need an AWS account, an Amazon Connect instance, or any change to the samples' configuration.

## Prerequisites

- A current release of Node.js 22 or 24 (the LTS lines). The exact range is in the `engines` field of `package.json`.
- Google Chrome. If Chrome is not installed, Selenium downloads a copy of Chrome for Testing into its own cache folder the first time the tests run.
- Ports 5500 and 8000 must be free.

## Run everything

```plaintext
npm install
npm run test
```

`npm run test` calls `script/run-test.js`, which does the following:

1. checks that the ports are free
2. runs `npm ci` in each sample folder and launches the sample's development server
3. waits until every sample answers
4. runs the suites with Mocha
5. stops the development servers and exits with a non-zero code if a test failed

Things to know before you run it:

- `npm ci` deletes and reinstalls the `node_modules` folder of each sample on every run.
- While the tests run, the development server of the multi-user sample listens on all network interfaces, not only on `localhost`.

The browser window is visible by default. To hide it, set `HEADLESS_MODE`:

```plaintext
HEADLESS_MODE=true npm run test
```

To run a single suite, name it with `--test`. For example, for the `ccp` suite:

```plaintext
npm run test -- --test=ccp --host=chrome
```

## Options

```plaintext
Usage: npm run test -- [--test=<suite>] [--host=<browser>]

  -t, --test   Suite to run. Defaults to all.
      all  every suite in the test folder
      multi-user  test/multi_user_web_calling_test.js
      ccp  test/ccp_web_calling_test.js
  -h, --host   Browser to drive. Defaults to chrome, which is the only choice for now.
  --help       Print this text.

Set HEADLESS_MODE=true to run the browser in headless mode.
```

## Run the suites against samples that are already up

If the samples are already being served at the addresses in the table above, skip `run-test.js` and call Mocha directly:

```plaintext
npm run test:fast
```
