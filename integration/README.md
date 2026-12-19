# Integration tests for the web samples

These [Playwright](https://playwright.dev/) tests open the two web samples of this repository in Chromium:

| Project | Sample | Served at |
| --- | --- | --- |
| `ccp` | `Web/amazon-connect-ccp-web-calling-example` | `http://localhost:5500` |
| `multi-user` | `Web/amazon-connect-multi-user-web-calling-sample/client` | `http://127.0.0.1:8000` |

They check that each sample loads and that its page works before a call starts. They do not need an AWS account, an Amazon Connect instance, or any change to the samples' configuration.

A separate test makes a real call between two customers and an agent, and needs an Amazon Connect instance. It only runs when you ask for it, see [Run the real-call test](#run-the-real-call-test).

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

`SAMPLE=web-calling-e2e` runs one more test, which is never part of the default run. It makes a real web call in your Amazon Connect instance with three people, each in a browser of its own:

1. An agent signs in to the CCP example and becomes available.
2. The first customer creates an engagement in the multi-user sample. The CCP example accepts the contact for the agent.
3. The second customer opens the join page of the engagement and joins.
4. Everyone starts the camera. Each customer has to see the video and the name of the other customer and of the agent, and the agent has to see a customer.
5. The agent shares the screen, and both customers have to see it.
6. Both customers leave, and the agent ends the contact.

On the way the test also uses the camera preview, the camera list and background blur of the CCP example, and its microphone and video buttons.

Chromium uses a fake camera, microphone and screen capture. The test starts the multi-user sample, its API server on port 3000 with the AWS credentials of your shell, and the CCP example.

### Prepare the Amazon Connect instance

Use an instance for tests, with a test agent that no person uses:

- **Approved origin.** In the AWS console of Amazon Connect, open the instance, choose **Approved origins**, and add `http://localhost:5500`. The CCP example runs at that address.
- **Queue and routing profile.** Create a queue for the test, and a routing profile that has the Voice channel and only this queue.
- **Agent.** Create a user with a password that Amazon Connect manages, with this routing profile and a security profile that has **Contact Control Panel (CCP) - Access** and **Video calls - Access**, which the agent needs for video and for screen sharing. Sign in as the user once by hand, in case Amazon Connect asks for a new password.
- **Contact flow.** Use a flow that sends the web calling contact to the test queue, and to no other queue.

One agent takes one call at a time, so only one run can use the instance at a time.

### Run it

You need AWS credentials in your shell, in any form the AWS SDK for JavaScript reads, with the permissions below. `dynamodb:CreateTable` is only used when the table does not exist yet.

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
      "Action": ["connect:DescribeContact", "connect:CreateParticipant"],
      "Resource": [
        "arn:aws:connect:<region>:<account-id>:instance/<instance-id>",
        "arn:aws:connect:<region>:<account-id>:instance/<instance-id>/contact/*"
      ]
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

Set these environment variables. The run stops before it starts anything if one is missing:

| Variable | Value |
| --- | --- |
| `AWS_REGION` | Region of the instance |
| `CONNECT_INSTANCE_ID` | ID of the instance |
| `CONNECT_CONTACT_FLOW_ID` | ID of the contact flow |
| `CONNECT_CCP_URL` | CCP address of the instance, which ends in `/ccp-v2/` |
| `CONNECT_AGENT_USERNAME` | Sign-in name of the test agent |
| `CONNECT_AGENT_PASSWORD` | Password of the test agent |

```plaintext
npm ci
npm run install:samples
npm ci --prefix ../Web/amazon-connect-multi-user-web-calling-sample
npx playwright install chromium
read -rs CONNECT_AGENT_PASSWORD && export CONNECT_AGENT_PASSWORD
SAMPLE=web-calling-e2e npm test
```

`read -rs` takes the password without showing it or storing it in the history of the shell. The `-r` keeps a backslash in the password as it is. The test puts the CCP address into the CCP example while the browser loads it, so no file of the example changes.

The API server prints the tokens of the call, so its output goes to `multi-user-api-server.log` in this folder and not to the console. Git ignores that file. Look there first when a call does not start. During the test the API server only accepts connections from your own machine, and no trace is recorded. After a failure, the screenshots in `test-results` can show the sign-in name of the agent.

Each run leaves these behind in your account:

- A DynamoDB table named `engagements` with on-demand billing, created by the API server the first time it starts. The test waits up to 60 seconds for the table to become active before it starts the call.
- One item in that table, which holds the participant tokens of the call and has no expiry.
- One ended contact in the contact records of the instance. The agent ends the contact at the end of the test, also after a failure where that is still possible, and goes offline.

Delete the table when you no longer need it, unless you also run the sample by hand, which uses the same table:

```plaintext
aws dynamodb delete-table --table-name engagements --region <region>
```

### Set up the GitHub workflow

`.github/workflows/web-calling-e2e.yml` runs this test on pull requests to `main`, one run at a time. It is skipped for pull requests from forks and from Dependabot, which get no secrets. It uploads no report, because a report of a real call can hold tokens. The repository needs these settings:

| Name | Kind | Value |
| --- | --- | --- |
| `AWS_ROLE_TO_ASSUME` | secret | ARN of the IAM role below |
| `CONNECT_INSTANCE_ID` | secret | ID of the Connect instance |
| `CONNECT_CONTACT_FLOW_ID` | secret | ID of the contact flow |
| `CONNECT_CCP_URL` | secret | CCP address of the instance |
| `CONNECT_AGENT_USERNAME` | secret | Sign-in name of the test agent |
| `CONNECT_AGENT_PASSWORD` | secret | Password of the test agent |
| `AWS_REGION` | variable | Region of the Connect instance |

Give the test agent nothing but the two permissions above, because its password is stored as a secret.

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
