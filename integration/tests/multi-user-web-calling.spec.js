//  Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
//  SPDX-License-Identifier: MIT-0

const { test, expect } = require('@playwright/test');

// Only the client is served for these tests. The API server of the sample is not running.
test.describe('Multi-User Web Calling Sample', () => {
  test.describe('Load the sample', () => {
    test.beforeEach(async ({ page }) => {
      await page.goto('/');
    });

    test('should show the create engagement view by default', async ({ page }) => {
      await expect(page.locator('#create-engagement-header')).toBeVisible();
      await expect(page.locator('#create-engagement-header')).toHaveText('Create an Engagement');
      await expect(page.locator('#create-engagement-button')).toBeVisible();
      await expect(page.locator('#join-engagement-header')).toBeAttached();
      await expect(page.locator('#join-engagement-header')).toBeHidden();
      await expect(page.locator('#join-engagement-button')).toBeAttached();
      await expect(page.locator('#join-engagement-button')).toBeHidden();
    });

    test('should show an empty form with video and screen share selected', async ({ page }) => {
      for (const id of ['#engagement-id', '#display-name']) {
        await expect(page.locator(id)).toBeVisible();
        await expect(page.locator(id)).toBeEnabled();
        await expect(page.locator(id)).toHaveValue('');
      }
      await expect(page.locator('#video-capability')).toBeChecked();
      await expect(page.locator('#screenshare-capability')).toBeChecked();
    });
  });

  test.describe('Create an engagement without a display name', () => {
    test('should ask for a name', async ({ page }) => {
      await page.goto('/');
      await page.locator('#create-engagement-button').click();
      await expect(page.locator('#banner')).toBeVisible();
      await expect(page.locator('#banner')).toHaveText('Please enter your name');
    });
  });

  test.describe('Load the sample with an engagement ID in the URL', () => {
    test('should prefill and lock the engagement ID', async ({ page }) => {
      const engagementId = 'integration-test-engagement';
      await page.goto(`/?engagementId=${engagementId}`);
      await expect(page.locator('#engagement-id')).toHaveValue(engagementId);
      await expect(page.locator('#engagement-id')).toBeDisabled();
    });
  });
});
