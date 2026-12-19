//  Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
//  SPDX-License-Identifier: MIT-0

const { test, expect } = require('./fixtures');
const agent = require('./ccp-agent');
const { expectVideoPlaying } = require('./media');

const firstName = 'e2e-customer-1';
const secondName = 'e2e-customer-2';

// Waits for the call of a customer to start. The sample reports a failed call in the banner,
// so there is no need to wait for the timeout then.
const expectCallStarted = async (page) => {
  const sessionView = page.locator('#session-view-container');
  const banner = page.locator('#banner');

  await expect(sessionView.or(banner).filter({ visible: true }).first()).toBeVisible({ timeout: 60_000 });
  if (await banner.isVisible()) {
    throw new Error(`The sample showed this message: ${await banner.textContent()}`);
  }
  await expect(sessionView).toBeVisible();
  await expect(page.locator('#join-view-container')).toBeAttached();
  await expect(page.locator('#join-view-container')).toBeHidden();
};

const startVideo = async (page, displayName) => {
  await expect(page.locator('#video-button span')).toHaveText('Start Video');
  await page.locator('#video-button').click();
  await expect(page.locator('#video-button span')).toHaveText('Stop Video');
  await expect(page.locator('#local-participant-name')).toHaveText(displayName);
  await expectVideoPlaying(page.locator('#local-video'), `the own video of ${displayName}`);
};

// The sample shows another participant only while that participant sends video,
// in a tile with the name of the participant. It calls the agent "Agent".
const expectRemoteVideo = async (page, displayName) => {
  const tile = page.locator('.remote-videos-grid .video-container').filter({ hasText: displayName });
  await expectVideoPlaying(tile.locator('video'), `the video of ${displayName} on the page of another participant`);
};

const leave = async (page) => {
  // Leaving reloads the page, which shows the form again.
  await page.locator('#leave-button').click();
  await expect(page.locator('#join-view-container')).toBeVisible();
  await expect(page.locator('#session-view-container')).toBeAttached();
  await expect(page.locator('#session-view-container')).toBeHidden();
};

// This test starts a real web calling contact in Amazon Connect. It is one test,
// because every step needs the call that the first steps start.
test.describe('Web Calling E2E', () => {
  test('should complete a call between two customers and an agent', async ({ page, browser, watchPage }) => {
    test.setTimeout(300_000);

    const engagementId = `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    // The agent and the second customer get their own browser context, like separate people.
    watchPage(page, 'first customer');
    const agentContext = await browser.newContext();
    const secondContext = await browser.newContext();
    let agentPage;
    let meetingId;

    try {
      await test.step('sign in the agent and make the agent available', async () => {
        agentPage = await agent.signIn(agentContext);
        watchPage(agentPage, 'agent');
        // An earlier run that was cut off can have left a contact with the agent.
        await agent.cleanUp(agentPage);
        await agent.expectVideoPreferences(agentPage);
        await agent.setState(agentPage, 'routable');
      });

      await test.step('create an engagement as the first customer', async () => {
        await page.goto('/');
        await page.locator('#engagement-id').fill(engagementId);
        await page.locator('#display-name').fill(firstName);
        // The answer of the API of the sample names the meeting of the call. Only that name is read from it.
        const [response] = await Promise.all([
          page.waitForResponse('**/api/join'),
          page.locator('#create-engagement-button').click(),
        ]);
        await expectCallStarted(page);
        meetingId = (await response.json()).connectionData.Meeting.MeetingId;
      });

      await test.step('connect the agent to the contact', async () => {
        await agent.expectContactConnected(agentPage, meetingId);
      });

      await test.step('use the microphone and the camera of the agent', async () => {
        await agent.muteAndUnmute(agentPage);
        await agent.startVideo(agentPage);
        await expectRemoteVideo(page, 'Agent');
      });

      await test.step('mute and unmute the microphone of the first customer', async () => {
        const muteLabel = page.locator('#mute-button span');
        await expect(muteLabel).toHaveText('Mute');
        await page.locator('#mute-button').click();
        await expect(muteLabel).toHaveText('Unmute');
        await page.locator('#mute-button').click();
        await expect(muteLabel).toHaveText('Mute');
      });

      const secondPage = await secondContext.newPage();
      watchPage(secondPage, 'second customer');

      await test.step('join the engagement as the second customer', async () => {
        await secondPage.goto(`/?engagementId=${engagementId}`);
        await expect(secondPage.locator('#join-engagement-header')).toBeVisible();
        await expect(secondPage.locator('#join-engagement-header')).toHaveText('Join an Engagement');
        await expect(secondPage.locator('#create-engagement-button')).toBeAttached();
        await expect(secondPage.locator('#create-engagement-button')).toBeHidden();
        await expect(secondPage.locator('#engagement-id')).toHaveValue(engagementId);
        await expect(secondPage.locator('#engagement-id')).toBeDisabled();
        await secondPage.locator('#display-name').fill(secondName);

        // Amazon Connect can take a moment to show the agent on the contact. The sample refuses
        // to join until then, before it adds a participant, so it is safe to try again.
        await expect(async () => {
          const [response] = await Promise.all([
            secondPage.waitForResponse('**/api/join'),
            secondPage.locator('#join-engagement-button').click(),
          ]);
          expect(response.status() === 400 ? await response.text() : '').not.toContain('Agent not connected');
        }).toPass({ intervals: [3_000], timeout: 30_000 });
        await expectCallStarted(secondPage);
      });

      await test.step('show the video of each participant to the others', async () => {
        await expectRemoteVideo(secondPage, 'Agent');
        await startVideo(page, firstName);
        await expectRemoteVideo(secondPage, firstName);
        await agent.expectRemoteVideo(agentPage);
        await startVideo(secondPage, secondName);
        await expectRemoteVideo(page, secondName);
      });

      await test.step('share the screen of the agent', async () => {
        // With the CCP example as the agent, the customers get no share button, so only the agent shares.
        await agent.shareScreen(agentPage);
        for (const [customerPage, name] of [[page, firstName], [secondPage, secondName]]) {
          await expectVideoPlaying(customerPage.locator('#screen-share-viewer'), `the screen of the agent on the page of ${name}`);
          await expect(customerPage.locator('#screen-sharer-name')).toHaveText('Agent');
        }

        await agent.stopSharingScreen(agentPage);
        for (const [customerPage, name] of [[page, firstName], [secondPage, secondName]]) {
          const sharerName = customerPage.locator('#screen-sharer-name');
          await expect(sharerName, `the share of the agent should be gone for ${name}`).toBeAttached();
          await expect(sharerName).toBeHidden();
        }
        await agent.stopVideo(agentPage);
      });

      await test.step('leave the engagement as both customers', async () => {
        await leave(secondPage);
        // The tile of the second customer goes away for the first customer.
        await expect(page.locator('.remote-videos-grid .video-container').filter({ hasText: secondName })).toHaveCount(0);
        await leave(page);
      });

      await test.step('end the contact as the agent', async () => {
        await agent.endContact(agentPage);
      });
    } finally {
      // After a failure the agent can still have the contact. End it, so that the next run gets a free agent.
      if (agentPage) {
        await agent.cleanUp(agentPage);
      }
      await agentContext.close();
      await secondContext.close();
    }
  });
});
