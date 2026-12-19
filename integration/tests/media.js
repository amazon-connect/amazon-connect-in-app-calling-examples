//  Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
//  SPDX-License-Identifier: MIT-0

const { expect } = require('./fixtures');

// What a video element is doing. The values go into the message of a failed check.
const readState = (element) => {
  const track = element.srcObject?.getVideoTracks()[0];
  return {
    videoWidth: element.videoWidth,
    videoHeight: element.videoHeight,
    readyState: element.readyState,
    paused: element.paused,
    ended: element.ended,
    currentTime: element.currentTime,
    frames: element.getVideoPlaybackQuality().totalVideoFrames,
    stream: element.srcObject ? 'set' : 'none',
    track: track ? `${track.readyState}, muted ${track.muted}, enabled ${track.enabled}` : 'none',
  };
};

// A video element plays when it is visible and keeps showing new frames. In the real-call test the frames
// come from the fake camera and the fake screen capture of Chromium.
exports.expectVideoPlaying = async (video, name) => {
  await expect(video, `${name} should be visible`).toBeVisible({ timeout: 30_000 });
  // Chromium pauses a muted video that plays by itself while it is scrolled out of view, so look at it first.
  await video.scrollIntoViewIfNeeded();

  let framesBefore;
  await expect(async () => {
    const state = await video.evaluate(readState);
    const newFrames = framesBefore !== undefined && state.frames > framesBefore;
    framesBefore = state.frames;
    expect(
      state.videoWidth > 0 && newFrames,
      `${name} should be playing, but it shows no new frames: ${JSON.stringify(state)}`
    ).toBe(true);
  }).toPass({ intervals: [500], timeout: 30_000 });
};
