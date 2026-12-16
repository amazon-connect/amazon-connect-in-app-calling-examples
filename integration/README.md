# Integration tests for the web samples

These [Playwright](https://playwright.dev/) tests open the two web samples of this repository in Chromium:

| Project | Sample | Served at |
| --- | --- | --- |
| `ccp` | `Web/amazon-connect-ccp-web-calling-example` | `http://localhost:5500` |
| `multi-user` | `Web/amazon-connect-multi-user-web-calling-sample/client` | `http://127.0.0.1:8000` |

They check that each sample loads and that its page works before a call starts. They do not need an AWS account, an Amazon Connect instance, or any change to the samples' configuration.

A separate test makes a real call and needs an AWS account. It only runs when you ask for it, see [Run the real-call test](#run-the-real-call-test).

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

## Run the real-call test

`SAMPLE=multi-user-e2e` runs one more test, which is never part of the default run. It opens the multi-user sample as one customer and starts a real web calling contact in your Amazon Connect instance. Then it mutes and unmutes the microphone, starts and stops the camera, leaves, and opens the join page of the same engagement. Chromium uses a fake camera and microphone, and no agent has to answer.

The test starts the sample's API server on port 3000 with the AWS credentials of your shell. You need:

- An Amazon Connect instance and a contact flow that accepts web calling contacts. Use a flow that does not send the contact to real agents.
- AWS credentials in your shell, in any form the AWS SDK for JavaScript reads, with the permissions below. `dynamodb:CreateTable` is only used when the table does not exist yet.
- The environment variables `AWS_REGION`, `CONNECT_INSTANCE_ID` and `CONNECT_CONTACT_FLOW_ID`. The run stops before it starts anything if one is missing.

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": "connect:StartWebRTCContact",
      "Resource": "arn:aws:connect:<region>:<account-id>:instance/<instance-id>/contact-flow/<contact-flow-id>"
    },
    {
      "Effect": "Allow",
      "Action": [
        "dynamodb:DescribeTable",
        "dynamodb:CreateTable",
        "dynamodb:GetItem",
        "dynamodb:PutItem",
        "dynamodb:UpdateItem"
      ],
      "Resource": "arn:aws:dynamodb:<region>:<account-id>:table/engagements"
    }
  ]
}
```

```plaintext
export AWS_REGION=<region>
export CONNECT_INSTANCE_ID=<instance-id>
export CONNECT_CONTACT_FLOW_ID=<contact-flow-id>
npm ci
npm ci --prefix ../Web/amazon-connect-multi-user-web-calling-sample
npm ci --prefix ../Web/amazon-connect-multi-user-web-calling-sample/client
SAMPLE=multi-user-e2e npm test
```

The API server prints the tokens of the call, so its output goes to `multi-user-api-server.log` in this folder and not to the console. Git ignores that file. Look there first when the call does not start. During the test the API server only accepts connections from your own machine, and no trace is recorded.

Each run leaves these behind in your account:

- A DynamoDB table named `engagements` with on-demand billing, created by the API server the first time it starts. The test waits up to 60 seconds for the table to become active before it starts the call.
- One item in that table, which holds the participant token of the call and has no expiry.
- One web calling contact. The sample does not end the contact when the customer leaves, so your contact flow decides when it ends.

Delete the table when you no longer need it, unless you also run the sample by hand, which uses the same table:

```plaintext
aws dynamodb delete-table --table-name engagements --region <region>
```

### Set up the GitHub workflow

`.github/workflows/web-calling-e2e.yml` runs this test on pull requests to `main`. It is skipped for pull requests from forks and from Dependabot, which get no secrets. It uploads no report, because a report of a real call can hold tokens. The repository needs these settings:

| Name | Kind | Value |
| --- | --- | --- |
| `AWS_ROLE_TO_ASSUME` | secret | ARN of the IAM role below |
| `CONNECT_INSTANCE_ID` | secret | ID of the Connect instance |
| `CONNECT_CONTACT_FLOW_ID` | secret | ID of the contact flow |
| `AWS_REGION` | variable | Region of the Connect instance |

The workflow gets short-lived credentials through GitHub's OIDC provider, so no access key is stored. In the AWS account, add `token.actions.githubusercontent.com` as an IAM OIDC identity provider with the audience `sts.amazonaws.com`. Create the `engagements` table (partition key `engagement_id` of type String, on-demand billing). Then create a role with the policy above without `dynamodb:CreateTable`, and with this trust policy, which only lets pull request runs of this repository assume it:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {
        "Federated": "arn:aws:iam::<account-id>:oidc-provider/token.actions.githubusercontent.com"
      },
      "Action": "sts:AssumeRoleWithWebIdentity",
      "Condition": {
        "StringEquals": {
          "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
          "token.actions.githubusercontent.com:sub": "repo:<owner>/<repository>:pull_request"
        }
      }
    }
  ]
}
```
