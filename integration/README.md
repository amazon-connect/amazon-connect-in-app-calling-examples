# Integration tests for the web samples

These [Playwright](https://playwright.dev/) tests open the two web samples of this repository in Chromium:

| Project | Sample | Served at |
| --- | --- | --- |
| `ccp` | `Web/amazon-connect-ccp-web-calling-example` | `http://localhost:5500` |
| `multi-user` | `Web/amazon-connect-multi-user-web-calling-sample/client` | `http://127.0.0.1:8000` |

They check that each sample loads and that its page works before a call starts. They do not need an AWS account, an Amazon Connect instance, or any change to the samples' configuration.

## Run the tests

You need Node.js 22 or newer, and ports 5500 and 8000 must be free.

```plaintext
npm ci
npm run install:samples
npx playwright install chromium
npm test
```

`npm run install:samples` runs `npm ci` in both sample folders, which reinstalls their `node_modules`. `npx playwright install chromium` downloads the browser into Playwright's own cache folder. Both are only needed the first time and after dependency changes.

`npm test` starts the development server of each sample, runs the tests in headless Chromium, and stops the servers. While it runs, the development server of the multi-user sample listens on all network interfaces, not only on `localhost`.

If a sample is already being served at its address, the tests use that server and leave it running. On CI (`CI` is set) they always start their own servers and fail if a port is taken.

To start and test one sample only, set `SAMPLE` to `ccp` or `multi-user`. Then only that sample's dependencies have to be installed. To watch the browser, add `--headed`:

```plaintext
SAMPLE=ccp npm test
npx playwright test --headed
```

## Look at a failed CI run

When a test fails in the CI workflow, the job uploads an HTML report with the error, a screenshot and a trace of the page. Download `playwright-report-ccp` or `playwright-report-multi-user` from the Artifacts section of the workflow run, unzip it, and open it:

```plaintext
npx playwright show-report <unzipped folder>
```
