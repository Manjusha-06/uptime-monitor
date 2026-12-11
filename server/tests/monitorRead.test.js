process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-for-read-tests';
process.env.NODE_ENV = 'test';

const request = require('supertest');
const jwt = require('jsonwebtoken');
const User = require('../src/models/User');
const Monitor = require('../src/models/Monitor');
const CheckResult = require('../src/models/CheckResult');
const Incident = require('../src/models/Incident');
const app = require('../src/app');

const userId = '64b000000000000000000011';
const monitorId = '64b000000000000000000012';
const token = jwt.sign({ id: userId }, process.env.JWT_SECRET);
const authorization = { Authorization: `Bearer ${token}` };

const mockUser = () => {
  jest.spyOn(User, 'findById').mockReturnValue({
    select: jest.fn().mockResolvedValue({ _id: userId }),
  });
};

describe('monitor read endpoints', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    mockUser();
  });

  test('returns checks newest-first with the requested bounded limit', async () => {
    jest.spyOn(Monitor, 'findOne').mockResolvedValue({ _id: monitorId });
    const sorted = jest.fn().mockReturnThis();
    const limited = jest.fn().mockResolvedValue([{ status: 'UP' }]);
    jest.spyOn(CheckResult, 'find').mockReturnValue({ sort: sorted, limit: limited });

    const response = await request(app)
      .get(`/api/monitors/${monitorId}/checks?limit=25`)
      .set(authorization);

    expect(response.status).toBe(200);
    expect(response.body.checks).toEqual([{ status: 'UP' }]);
    expect(CheckResult.find).toHaveBeenCalledWith({ monitor: monitorId });
    expect(sorted).toHaveBeenCalledWith({ checkedAt: -1 });
    expect(limited).toHaveBeenCalledWith(25);
  });

  test('rejects limits above 200', async () => {
    const response = await request(app)
      .get(`/api/monitors/${monitorId}/checks?limit=201`)
      .set(authorization);

    expect(response.status).toBe(400);
    expect(response.body.errors).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: 'limit' })])
    );
  });

  test('returns 404 for another user monitor and computes 24-hour stats via aggregation', async () => {
    jest.spyOn(Monitor, 'findOne')
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ _id: monitorId });
    const aggregate = jest.spyOn(CheckResult, 'aggregate').mockResolvedValue([
      { totalChecks: 4, upChecks: 3, averageResponseTimeMs: 120 },
    ]);

    const hiddenMonitor = await request(app)
      .get(`/api/monitors/${monitorId}/stats`)
      .set(authorization);
    expect(hiddenMonitor.status).toBe(404);

    const stats = await request(app)
      .get(`/api/monitors/${monitorId}/stats`)
      .set(authorization);
    expect(stats.status).toBe(200);
    expect(stats.body.stats).toEqual({
      uptimePercentage: 75,
      averageResponseTimeMs: 120,
      totalChecks: 4,
    });
    expect(aggregate).toHaveBeenCalledWith(
      expect.arrayContaining([expect.objectContaining({ $match: expect.any(Object) })])
    );
  });

  test('lists only incidents for the current user monitors', async () => {
    const select = jest.fn().mockResolvedValue([{ _id: monitorId }]);
    jest.spyOn(Monitor, 'find').mockReturnValue({ select });
    const sort = jest.fn().mockResolvedValue([{ monitor: monitorId }]);
    jest.spyOn(Incident, 'find').mockReturnValue({ sort });

    const response = await request(app).get('/api/incidents').set(authorization);

    expect(response.status).toBe(200);
    expect(Monitor.find).toHaveBeenCalledWith({ user: userId });
    expect(Incident.find).toHaveBeenCalledWith({ monitor: { $in: [monitorId] } });
    expect(sort).toHaveBeenCalledWith({ startedAt: -1 });
  });

  test('requires a token for read endpoints', async () => {
    const response = await request(app).get('/api/incidents');
    expect(response.status).toBe(401);
  });
});
