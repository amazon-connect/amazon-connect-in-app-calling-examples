//  Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
//  SPDX-License-Identifier: MIT-0

const { test, expect } = require('./fixtures');

// This test starts a real web calling contact in Amazon Connect. It is one test,
// because every step needs the call that the first step starts.
test.describe('Multi-User Web Calling Sample E2E', () => {
  test('should complete a call as one customer', async ({ page }) => {
    test.setTimeout(120_000);

    const engagementId = `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const displayName = 'e2e-customer';

    const form = page.locator('#join-view-container');
    const banner = page.locator('#banner');
    const sessionView = page.locator('#session-view-container');
    const muteLabel = page.locator('#mute-button span');
    const videoLabel = page.locator('#video-button span');
    const localVideoContainer = page.locator('#local-video-container');
    const localVideo = page.locator('#local-video');

    await test.step('create an engagement and start the call', async () => {
      await page.goto('/');
      await page.locator('#engagement-id').fill(engagementId);
      await page.locator('#display-name').fill(displayName);
      await page.locator('#create-engagement-button').click();

      // The sample reports a failed call in the banner, so there is no need to wait for the timeout.
      await expect(sessionView.or(banner).filter({ visible: true }).first()).toBeVisible({ timeout: 60_000 });
      if (await banner.isVisible()) {
        throw new Error(`The sample showed this message: ${await banner.textContent()}`);
      }
      await expect(sessionView).toBeVisible();
      await expect(form).toBeAttached();
      await expect(form).toBeHidden();
    });

    await test.step('mute and unmute the microphone', async () => {
      await expect(muteLabel).toHaveText('Mute');
      await page.locator('#mute-button').click();
      await expect(muteLabel).toHaveText('Unmute');
      await page.locator('#mute-button').click();
      await expect(muteLabel).toHaveText('Mute');
    });

    await test.step('start and stop the local video', async () => {
      await expect(videoLabel).toHaveText('Start Video');
      await expect(localVideoContainer).toBeAttached();
      await expect(localVideoContainer).toBeHidden();

      await page.locator('#video-button').click();
      await expect(videoLabel).toHaveText('Stop Video');
      await expect(localVideo).toBeVisible();
      await expect(page.locator('#local-participant-name')).toHaveText(displayName);
      // The fake camera of Chromium has to deliver frames to the video element.
      await expect
        .poll(() => localVideo.evaluate((video) => video.videoWidth > 0 && video.readyState >= 2 && !video.paused))
        .toBe(true);

      await page.locator('#video-button').click();
      await expect(videoLabel).toHaveText('Start Video');
      await expect(localVideoContainer).toBeAttached();
      await expect(localVideoContainer).toBeHidden();
    });

    await test.step('leave the engagement', async () => {
      // Leaving reloads the page, which shows the form again.
      await page.locator('#leave-button').click();
      await expect(form).toBeVisible();
      await expect(sessionView).toBeAttached();
      await expect(sessionView).toBeHidden();
    });

    await test.step('open the join view of the engagement', async () => {
      await page.goto(`/?engagementId=${engagementId}`);
      await expect(page.locator('#join-engagement-header')).toBeVisible();
      await expect(page.locator('#join-engagement-header')).toHaveText('Join an Engagement');
      await expect(page.locator('#join-engagement-button')).toBeVisible();
      await expect(page.locator('#create-engagement-header')).toBeAttached();
      await expect(page.locator('#create-engagement-header')).toBeHidden();
      await expect(page.locator('#create-engagement-button')).toBeAttached();
      await expect(page.locator('#create-engagement-button')).toBeHidden();
      await expect(page.locator('#engagement-id')).toHaveValue(engagementId);
      await expect(page.locator('#engagement-id')).toBeDisabled();
    });
  });
});
