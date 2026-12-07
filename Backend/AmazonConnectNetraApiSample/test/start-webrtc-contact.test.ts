//  Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
//  SPDX-License-Identifier: MIT-0

// The handler creates its client when the module is loaded, so the client
// factory has to be mocked before the handler is required.
const mockStartWebRTCContact = jest.fn();
jest.mock('../lambda/src/service-client-factory', () => ({
  createConnectClient: () => ({ startWebRTCContact: mockStartWebRTCContact }),
}));

const { handler } = require('../lambda/src/start-webrtc-contact');

const invoke = (body: unknown) =>
  new Promise<any>((resolve) => {
    handler({ body: JSON.stringify(body) }, {}, (_err, response) => resolve(response));
  });

const sentInput = () => mockStartWebRTCContact.mock.calls[0][0];

describe('start-webrtc-contact handler', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = {
      ...originalEnv,
      CONTACT_FLOW_ID: 'env-contact-flow-id',
      INSTANCE_ID: 'env-instance-id',
    };
    mockStartWebRTCContact.mockReset();
    mockStartWebRTCContact.mockResolvedValue({ ContactId: 'contact-id' });
    jest.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => {
    process.env = originalEnv;
    jest.restoreAllMocks();
  });

  test('uses ContactFlowId and ConnectInstanceId from the request body over the environment', async () => {
    await invoke({ ContactFlowId: 'body-contact-flow-id', ConnectInstanceId: 'body-instance-id' });

    expect(mockStartWebRTCContact).toHaveBeenCalledTimes(1);
    expect(sentInput().ContactFlowId).toBe('body-contact-flow-id');
    expect(sentInput().InstanceId).toBe('body-instance-id');
  });

  test('falls back to the environment when the request body has no ids', async () => {
    await invoke({});

    expect(sentInput().ContactFlowId).toBe('env-contact-flow-id');
    expect(sentInput().InstanceId).toBe('env-instance-id');
  });

  test('defaults DisplayName to "Unknown caller"', async () => {
    await invoke({});

    expect(sentInput().ParticipantDetails).toEqual({ DisplayName: 'Unknown caller' });
  });

  test('uses DisplayName from the request body', async () => {
    await invoke({ DisplayName: 'Jane Doe' });

    expect(sentInput().ParticipantDetails).toEqual({ DisplayName: 'Jane Doe' });
  });

  test('passes Attributes through and defaults them to an empty object', async () => {
    await invoke({ Attributes: { topic: 'billing' } });
    expect(sentInput().Attributes).toEqual({ topic: 'billing' });

    mockStartWebRTCContact.mockClear();
    await invoke({});
    expect(sentInput().Attributes).toEqual({});
  });

  test('allows Video and ScreenShare SEND for both Customer and Agent', async () => {
    await invoke({});

    expect(sentInput().AllowedCapabilities).toEqual({
      Customer: { Video: 'SEND', ScreenShare: 'SEND' },
      Agent: { Video: 'SEND', ScreenShare: 'SEND' },
    });
  });

  test('returns a 200 response with the result and CORS headers on success', async () => {
    const result = { ContactId: 'contact-id', ParticipantToken: 'participant-token' };
    mockStartWebRTCContact.mockResolvedValue(result);

    const response = await invoke({});

    expect(response.statusCode).toBe(200);
    expect(response.body).toBe(JSON.stringify(result));
    expect(response.headers['Access-Control-Allow-Origin']).toBe('*');
    expect(response.headers['Content-Type']).toBe('application/json');
  });

  test('returns the error status code and message on failure', async () => {
    mockStartWebRTCContact.mockRejectedValue(Object.assign(new Error('boom'), { statusCode: 500 }));

    const response = await invoke({});

    expect(response.statusCode).toBe(500);
    expect(response.body).toBe(JSON.stringify('boom'));
  });
});

export {};
