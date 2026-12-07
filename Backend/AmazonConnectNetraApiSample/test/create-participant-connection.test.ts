//  Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
//  SPDX-License-Identifier: MIT-0

// The handler creates its client when the module is loaded, so the client
// factory has to be mocked before the handler is required.
const mockSend = jest.fn();
jest.mock('../lambda/src/service-client-factory', () => ({
  createConnectParticipantClient: () => ({ send: mockSend }),
}));

const { handler } = require('../lambda/src/create-participant-connection');

const invoke = (body: unknown) =>
  new Promise<any>((resolve) => {
    handler({ body: JSON.stringify(body) }, {}, (_err, response) => resolve(response));
  });

describe('create-participant-connection handler', () => {
  beforeEach(() => {
    mockSend.mockReset();
    mockSend.mockResolvedValue({});
    jest.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('rejects a request without ParticipantToken', async () => {
    const response = await invoke({});

    expect(Number(response.statusCode)).toBe(400);
    expect(response.body).toBe(JSON.stringify('Missing ParticipantToken'));
    expect(mockSend).not.toHaveBeenCalled();
  });

  test('rejects a null request body', async () => {
    const response = await invoke(null);

    expect(Number(response.statusCode)).toBe(400);
    expect(response.body).toBe(JSON.stringify('Missing ParticipantToken'));
    expect(mockSend).not.toHaveBeenCalled();
  });

  test('sends CreateParticipantConnectionCommand with the participant token', async () => {
    await invoke({ ParticipantToken: 'participant-token' });

    expect(mockSend).toHaveBeenCalledTimes(1);
    const command = mockSend.mock.calls[0][0];
    expect(command.constructor.name).toBe('CreateParticipantConnectionCommand');
    expect(command.input).toEqual({
      Type: ['CONNECTION_CREDENTIALS'],
      ParticipantToken: 'participant-token',
    });
  });

  test('returns a 200 response with the result on success', async () => {
    const result = { ConnectionCredentials: { ConnectionToken: 'connection-token' } };
    mockSend.mockResolvedValue(result);

    const response = await invoke({ ParticipantToken: 'participant-token' });

    expect(response.statusCode).toBe(200);
    expect(response.body).toBe(JSON.stringify(result));
  });

  test('returns the error status code and message on failure', async () => {
    mockSend.mockRejectedValue(Object.assign(new Error('boom'), { statusCode: 500 }));

    const response = await invoke({ ParticipantToken: 'participant-token' });

    expect(response.statusCode).toBe(500);
    expect(response.body).toBe(JSON.stringify('boom'));
  });
});

export {};
