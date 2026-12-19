//  Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
//  SPDX-License-Identifier: MIT-0

// The agent of the real-call test, played by the CCP web calling example.
// The sign-in name, the password and the CCP URL come from the environment. This file never prints them,
// and the real-call test writes no html report or trace, which would record what is typed.
const { expect } = require('./fixtures');
const { expectVideoPlaying } = require('./media');

// The address of the CCP example in playwright.config.js. It has to be an approved origin of the instance.
const ccpExampleUrl = 'http://localhost:5500';
const ccpUrlPlaceholder = '<your-ccp-url>';

// Types a secret into a field. A failure is reported without the value.
const fillSecret = async (locator, value, stage) => {
  try {
    await locator.fill(value, { timeout: 30_000 });
  } catch {
    throw new Error(`Sign-in of the agent failed: could not type ${stage}.`);
  }
};

// Opens the CCP example as the agent and signs in. Returns the page of the agent.
exports.signIn = async (context) => {
  const page = await context.newPage();

  // The example has its CCP URL in its source code, so it is put into the script on its way to the browser.
  await page.route('**/dist/main.js', async (route) => {
    const response = await route.fetch();
    const script = await response.text();
    if (!script.includes(ccpUrlPlaceholder)) {
      throw new Error(`The CCP example no longer contains ${ccpUrlPlaceholder}.`);
    }
    await route.fulfill({ response, body: script.replace(ccpUrlPlaceholder, () => process.env.CONNECT_CCP_URL) });
  });

  // The example opens the sign-in page of Amazon Connect in a new window and closes it after the sign-in.
  const signInWindow = context.waitForEvent('page', { timeout: 60_000 });
  await page.goto(ccpExampleUrl);
  const signInPage = await signInWindow;
  // The sign-in page asks for the user name first and for the password after "Next".
  // A page that shows both at once has no such button, so it is only pressed when the password is not there yet.
  const password = signInPage.locator('input[type="password"]');
  const nextButton = signInPage.getByRole('button', { name: 'Next' });
  await fillSecret(signInPage.getByRole('textbox').first(), process.env.CONNECT_AGENT_USERNAME, 'the user name on the first screen');
  try {
    await expect(password.or(nextButton).first()).toBeVisible({ timeout: 30_000 });
    if (!(await password.isVisible())) {
      await nextButton.click({ timeout: 30_000 });
    }
  } catch {
    throw new Error('Sign-in of the agent failed: could not press "Next" on the user name screen.');
  }
  try {
    await expect(password).toBeVisible({ timeout: 30_000 });
  } catch {
    throw new Error('Sign-in of the agent failed: the password screen did not appear after the user name.');
  }
  await fillSecret(password, process.env.CONNECT_AGENT_PASSWORD, 'the password on the password screen');
  // The password is submitted exactly once, so that a wrong password costs one attempt.
  const signInButton = signInPage.getByRole('button', { name: 'Sign in' });
  if (await signInButton.isVisible()) {
    await signInButton.click();
  } else {
    await password.press('Enter');
  }

  // The example shows "Pending" until the CCP has signed in. A refused sign-in shows an alert on the sign-in page.
  const alert = signInPage
    .getByRole('alert')
    .or(signInPage.getByText(/verify your sign-in credentials/i))
    .filter({ hasText: /\S/ })
    .first();
  const outcome = await Promise.race([
    expect(page.locator('#agent-status'))
      .not.toContainText('Pending', { timeout: 60_000 })
      .then(() => 'signed in', () => 'timeout'),
    // The sign-in window closes itself after a sign-in, which ends this wait without a result.
    alert.waitFor({ state: 'visible', timeout: 60_000 }).then(() => 'rejected', () => new Promise(() => {})),
  ]);
  if (outcome === 'rejected') {
    throw new Error(
      'Amazon Connect rejected the user name or password of the agent. ' +
        'Check CONNECT_AGENT_USERNAME and CONNECT_AGENT_PASSWORD.'
    );
  }
  if (outcome === 'timeout') {
    throw new Error(
      'Sign-in of the agent did not complete after the password was submitted. ' +
        'Look at the screenshot of the sign-in window in test-results, it may ask for something more.'
    );
  }
  return page;
};

// Puts the agent into its first state of the given type, "routable" or "offline", with Amazon Connect Streams.
// The example has no button for this.
exports.setState = async (page, type) => {
  const name = await page.evaluate(
    (type) =>
      new Promise((resolve, reject) => {
        connect.agent((agent) => {
          const state = agent.getAgentStates().find((state) => state.type === type);
          if (!state) {
            reject(new Error(`The agent has no state of the type ${type}.`));
            return;
          }
          agent.setState(state, {
            success: () => resolve(state.name),
            failure: () => reject(new Error(`The agent state could not be set to ${type}.`)),
          });
        });
      }),
    type
  );
  await expect(page.locator('#agent-status')).toContainText(name);
};

// The "Video Preferences" of the example: the camera preview, the camera list and background blur.
// They appear after the sign-in, for an agent who is allowed to have video calls.
exports.expectVideoPreferences = async (page) => {
  const preview = page.locator('#video-preview');
  const blur = page.locator('#background-blur-checkbox');

  await expectVideoPlaying(preview, 'the camera preview of the agent');
  await expect(page.locator('#video-select option'), 'the camera list of the agent should not be empty').not.toHaveCount(0);

  // The example only tells through the checkbox whether blur is on, so the checks are
  // the checkbox and that the preview keeps playing after each change.
  await expect(blur, 'background blur should be on at first').toBeChecked();
  await blur.uncheck();
  await expect(blur).not.toBeChecked();
  await expectVideoPlaying(preview, 'the camera preview without background blur');
  await blur.check();
  await expect(blur).toBeChecked();
  await expectVideoPlaying(preview, 'the camera preview with background blur');
};

// The example accepts an incoming contact by itself and then shows the buttons of a connected contact.
// The contact has to be the one of the given meeting, and not one that an earlier run left in the queue.
exports.expectContactConnected = async (page, meetingId) => {
  await expect(page.locator('#hang-up-button'), 'the agent should be connected to the contact').toBeVisible({
    timeout: 60_000,
  });
  const agentMeetingId = await page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        connect.agent((agent) => {
          agent
            .getContacts()[0]
            .getAgentConnection()
            .getVideoConnectionInfo()
            .then(({ meeting }) => resolve(meeting.MeetingId ?? meeting.meetingId), reject);
        });
      })
  );
  expect(agentMeetingId === meetingId, 'the agent should be in the call of the first customer, not in another one').toBe(true);
};

exports.muteAndUnmute = async (page) => {
  const micButton = page.locator('#mic-button');
  await expect(micButton, 'the agent should be unmuted at first').toHaveText('Mute');
  await micButton.click();
  await expect(micButton).toHaveText('Unmute');
  await micButton.click();
  await expect(micButton).toHaveText('Mute');
};

// The video button only exists for a video contact and an agent who is allowed to send video.
exports.startVideo = async (page) => {
  const videoButton = page.locator('#video-button');
  await expect(videoButton, 'the agent should have a video button').toHaveText('Start video');
  await videoButton.click();
  await expect(videoButton).toHaveText('Stop video');
  await expectVideoPlaying(page.locator('#local-video'), 'the own video of the agent');
};

exports.stopVideo = async (page) => {
  await page.locator('#video-button').click();
  await expect(page.locator('#video-button')).toHaveText('Start video');
};

// The example shows the video of one other participant.
exports.expectRemoteVideo = async (page) => {
  await expectVideoPlaying(page.locator('#remote-video'), 'the video of a customer on the page of the agent');
};

// Screen sharing has two steps in the example: start a sharing session on the contact, then share the screen.
exports.shareScreen = async (page) => {
  const sessionButton = page.locator('#screen-sharing-session-button');
  const shareButton = page.locator('#screen-share-button');

  await expect(sessionButton).toHaveText('Start sharing session');
  await sessionButton.click();
  await expect(sessionButton, 'the sharing session should start').toHaveText('End sharing session', { timeout: 30_000 });
  await expect(shareButton).toHaveText('Share screen');
  await shareButton.click();
  await expect(shareButton, 'the agent should be sharing the screen').toHaveText('Stop share', { timeout: 30_000 });
};

// Stops the share and ends the sharing session.
exports.stopSharingScreen = async (page) => {
  const sessionButton = page.locator('#screen-sharing-session-button');

  await page.locator('#screen-share-button').click();
  await expect(page.locator('#screen-share-button')).toHaveText('Share screen');
  await sessionButton.click();
  await expect(sessionButton, 'the sharing session should end').toHaveText('Start sharing session', { timeout: 30_000 });
};

// Hangs up if the contact is still connected, then clears the contact with "End contact".
exports.endContact = async (page) => {
  const hangUpButton = page.locator('#hang-up-button');
  const endContactButton = page.locator('#end-contact-button');

  await expect(hangUpButton.or(endContactButton).first()).toBeVisible({ timeout: 30_000 });
  if (await hangUpButton.isVisible()) {
    // The contact can end by itself at this moment, which removes the button.
    await hangUpButton.click({ timeout: 5_000 }).catch(() => {});
  }
  await expect(endContactButton).toBeVisible({ timeout: 30_000 });
  await endContactButton.click();
  await expect(page.locator('#control-bar'), 'the contact should be cleared').toHaveCount(0, { timeout: 30_000 });
};

// Presses a button of the example if it is there and shows the given label. Tells whether it did.
const pressIfLabelled = async (button, label) => {
  if ((await button.isVisible()) && (await button.textContent()).trim() === label) {
    await button.click({ timeout: 5_000 });
    return true;
  }
  return false;
};

// Ends whatever the agent still has and sets the agent offline. It runs after every test, also a failed one,
// and right after the sign-in, in case an earlier run was cut off and left a contact with the agent.
// It never throws, and it gives up when the agent is not signed in.
exports.cleanUp = async (page) => {
  // The example expects its own screen share, sharing session and video to be over before the contact
  // goes away, so they are ended with its buttons first, in that order.
  const sessionButton = page.locator('#screen-sharing-session-button');
  await pressIfLabelled(page.locator('#screen-share-button'), 'Stop share').catch(() => {});
  await pressIfLabelled(sessionButton, 'End sharing session')
    .then((pressed) => pressed && expect(sessionButton).not.toHaveText('End sharing session', { timeout: 10_000 }))
    .catch(() => {});
  await pressIfLabelled(page.locator('#video-button'), 'Stop video').catch(() => {});

  await page
    .evaluate(
      () =>
        new Promise((resolve) => {
          setTimeout(resolve, 15_000);
          connect.agent((agent) => {
            const contacts = agent.getContacts();
            contacts.forEach((contact) => contact.getAgentConnection()?.destroy());
            // A contact needs a moment to end before it can be cleared.
            setTimeout(() => {
              contacts.forEach((contact) => contact.clear());
              const offline = agent.getAgentStates().find((state) => state.type === 'offline');
              agent.setState(offline, { success: resolve, failure: resolve });
            }, contacts.length > 0 ? 3_000 : 0);
          });
        })
    )
    .catch(() => {});
};
