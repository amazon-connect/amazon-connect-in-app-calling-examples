//  Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
//  SPDX-License-Identifier: MIT-0

const { test, expect } = require('@playwright/test');

test.describe('CCP Web Calling Example', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test.describe('Load the example', () => {
    test('should load the example successfully', async ({ page }) => {
      await expect(page.locator('#my-app')).toBeAttached();
      await expect(page).toHaveTitle('Amazon Connect Web Calling');
    });

    test('should show the Connect Streams CCP panel', async ({ page }) => {
      await expect(page.locator('#connect-streams-ccp-title')).toBeVisible();
      await expect(page.locator('#connect-streams-ccp-title')).toContainText('Connect Streams CCP');
      await expect(page.locator('#connect-streams-ccp')).toBeVisible();
    });

    test('should show the My Custom CCP panel', async ({ page }) => {
      await expect(page.locator('my-custom-ccp > h1')).toBeVisible();
      await expect(page.locator('my-custom-ccp > h1')).toHaveText('My Custom CCP');
      await expect(page.locator('#my-custom-ccp')).toBeVisible();
      await expect(page.locator('#conference-view')).toBeAttached();
      await expect(page.locator('#preferences-view')).toBeAttached();
    });
  });

  test.describe('Toggle the Connect Streams CCP', () => {
    test('should be shown at first', async ({ page }) => {
      await expect(page.locator('#connect-streams-ccp')).toBeVisible();
      await expect(page.locator('#toggle-ccp-button')).toHaveText('Hide');
    });

    test('should hide the Connect Streams CCP', async ({ page }) => {
      await page.locator('#toggle-ccp-button').click();
      await expect(page.locator('#connect-streams-ccp')).toBeAttached();
      await expect(page.locator('#connect-streams-ccp')).toBeHidden();
      await expect(page.locator('#toggle-ccp-button')).toHaveText('Display');
    });

    test('should display the Connect Streams CCP again', async ({ page }) => {
      await page.locator('#toggle-ccp-button').click();
      await expect(page.locator('#toggle-ccp-button')).toHaveText('Display');
      await page.locator('#toggle-ccp-button').click();
      await expect(page.locator('#connect-streams-ccp')).toBeVisible();
      await expect(page.locator('#toggle-ccp-button')).toHaveText('Hide');
    });
  });
});
