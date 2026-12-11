const axios = require('axios');
const CheckResult = require('../src/models/CheckResult');
const incidentService = require('../src/services/incidentService');
const { checkMonitor } = require('../src/services/checkService');

describe('checkMonitor', () => {
  const monitor = {
    _id: 'monitor-id',
    url: 'https://example.com',
    currentStatus: 'UNKNOWN',
    save: jest.fn().mockResolvedValue(undefined),
  };

  beforeEach(() => {
    monitor.currentStatus = 'UNKNOWN';
    monitor.save.mockClear();
    jest.spyOn(CheckResult, 'create').mockImplementation(async (result) => result);
    jest.spyOn(incidentService, 'handleStatusChange').mockResolvedValue(undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    process.env.NODE_ENV = 'test';
  });

  test('records a successful response as UP', async () => {
    jest.spyOn(axios, 'get').mockResolvedValue({ status: 302 });

    const result = await checkMonitor(monitor);

    expect(result.status).toBe('UP');
    expect(result.statusCode).toBe(302);
    expect(result.responseTimeMs).toEqual(expect.any(Number));
    expect(axios.get).toHaveBeenCalledWith(monitor.url, {
      timeout: 10000,
      validateStatus: expect.any(Function),
      maxRedirects: 5,
      headers: { 'User-Agent': 'UptimeMonitor/1.0' },
    });
    expect(monitor.currentStatus).toBe('UP');
    expect(monitor.lastCheckedAt).toBeInstanceOf(Date);
    expect(incidentService.handleStatusChange).toHaveBeenCalledWith(
      monitor,
      'UNKNOWN',
      'UP',
      'HTTP 302'
    );
  });

  test('records an HTTP 500 response as DOWN with its status code and reason', async () => {
    jest.spyOn(axios, 'get').mockResolvedValue({ status: 500 });

    const result = await checkMonitor(monitor);

    expect(result).toMatchObject({ status: 'DOWN', statusCode: 500, error: 'HTTP 500' });
    expect(monitor.currentStatus).toBe('DOWN');
    expect(incidentService.handleStatusChange).toHaveBeenCalledWith(
      monitor,
      'UNKNOWN',
      'DOWN',
      'HTTP 500'
    );
  });

  test('records a timeout as DOWN with the network error', async () => {
    jest.spyOn(axios, 'get').mockRejectedValue(new Error('timeout of 10000ms exceeded'));

    const result = await checkMonitor(monitor);

    expect(result).toMatchObject({
      status: 'DOWN',
      error: 'timeout of 10000ms exceeded',
    });
    expect(result.statusCode).toBeUndefined();
  });

  test('blocks loopback targets in production before making the request', async () => {
    process.env.NODE_ENV = 'production';
    monitor.url = 'http://127.0.0.1';
    const get = jest.spyOn(axios, 'get');

    const result = await checkMonitor(monitor);

    expect(get).not.toHaveBeenCalled();
    expect(result.status).toBe('DOWN');
    expect(result.error).toMatch(/private IP/i);
    monitor.url = 'https://example.com';
  });
});
