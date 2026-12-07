//  Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
//  SPDX-License-Identifier: MIT-0

// The handler creates its client when the module is loaded, so the client
// factory has to be mocked before the handler is required.
const mockSend = jest.fn();
jest.mock('../lambda/src/service-client-factory', () => ({
  createConnectParticipantClient: () => ({ send: mockSend }),
}));

const { handler } = require('../lambda/src/send-message');

const invoke = (body: unknown) =>
  new Promise<any>((resolve) => {
    handler({ body: JSON.stringify(body) }, {}, (_err, response) => resolve(response));
  });

describe('send-message handler', () => {
  beforeEach(() => {
    mockSend.mockReset();
    mockSend.mockResolvedValue({});
    jest.spyOn(console, 'log').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('rejects a request without ConnectionToken', async () => {
    const response = await invoke({ Digits: '1' });

    expect(Number(response.statusCode)).toBe(400);
    expect(response.body).toBe(JSON.stringify('Missing ConnectionToken'));
    expect(mockSend).not.toHaveBeenCalled();
  });

  test('reports the missing ConnectionToken first when both fields are missing', async () => {
    const response = await invoke({});

    expect(Number(response.statusCode)).toBe(400);
    expect(response.body).toBe(JSON.stringify('Missing ConnectionToken'));
    expect(mockSend).not.toHaveBeenCalled();
  });

  test('rejects a request with missing or empty Digits', async () => {
    const missing = await invoke({ ConnectionToken: 'connection-token' });
    const empty = await invoke({ ConnectionToken: 'connection-token', Digits: '' });

    for (const response of [missing, empty]) {
      expect(Number(response.statusCode)).toBe(400);
      expect(response.body).toBe(JSON.stringify('Missing DTMF digits'));
    }
    expect(mockSend).not.toHaveBeenCalled();
  });

  test('sends SendMessageCommand with the digits as audio/dtmf content', async () => {
    await invoke({ ConnectionToken: 'connection-token', Digits: '123#' });

    expect(mockSend).toHaveBeenCalledTimes(1);
    const command = mockSend.mock.calls[0][0];
    expect(command.constructor.name).toBe('SendMessageCommand');
    expect(command.input).toEqual({
      ConnectionToken: 'connection-token',
      ContentType: 'audio/dtmf',
      Content: '123#',
    });
  });

  test('returns a 200 response with the result on success', async () => {
    const result = { Id: 'message-id', AbsoluteTime: '2025-01-01T00:00:00.000Z' };
    mockSend.mockResolvedValue(result);

    const response = await invoke({ ConnectionToken: 'connection-token', Digits: '1' });

    expect(response.statusCode).toBe(200);
    expect(response.body).toBe(JSON.stringify(result));
  });

  test('returns the error status code and message on failure', async () => {
    mockSend.mockRejectedValue(Object.assign(new Error('boom'), { statusCode: 500 }));

    const response = await invoke({ ConnectionToken: 'connection-token', Digits: '1' });

    expect(response.statusCode).toBe(500);
    expect(response.body).toBe(JSON.stringify('boom'));
  });
});

export {};
