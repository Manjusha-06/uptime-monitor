process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-for-monitor-tests';
process.env.NODE_ENV = 'test';

const request = require('supertest');
const jwt = require('jsonwebtoken');
const User = require('../src/models/User');
const Monitor = require('../src/models/Monitor');
const CheckResult = require('../src/models/CheckResult');
const Incident = require('../src/models/Incident');
const app = require('../src/app');

const userId = '64b000000000000000000001';
const monitorId = '64b000000000000000000002';
const token = jwt.sign({ id: userId }, process.env.JWT_SECRET);
const authHeader = { Authorization: `Bearer ${token}` };
const input = { name: 'Example site', url: 'https://example.com' };

const authenticateUser = () => {
  jest.spyOn(User, 'findById').mockReturnValue({
    select: jest.fn().mockResolvedValue({ _id: userId, email: 'user@example.com' }),
  });
};

describe('monitor API', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
  });

  test('creates a monitor for the authenticated user', async () => {
    authenticateUser();
    jest.spyOn(Monitor, 'create').mockResolvedValue({ _id: monitorId, ...input, user: userId });

    const response = await request(app)
      .post('/api/monitors')
      .set(authHeader)
      .send(input);

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ success: true, monitor: { _id: monitorId } });
    expect(Monitor.create).toHaveBeenCalledWith({
      user: userId,
      name: input.name,
      url: input.url,
      intervalMinutes: undefined,
    });
  });

  test('lists only monitors owned by the authenticated user', async () => {
    authenticateUser();
    const ownMonitors = [{ _id: monitorId, user: userId }];
    jest.spyOn(Monitor, 'find').mockResolvedValue(ownMonitors);

    const response = await request(app).get('/api/monitors').set(authHeader);

    expect(response.status).toBe(200);
    expect(response.body.monitors).toEqual(ownMonitors);
    expect(Monitor.find).toHaveBeenCalledWith({ user: userId });
  });

  test('returns 404 when a monitor is not owned by the user', async () => {
    authenticateUser();
    jest.spyOn(Monitor, 'findOne').mockResolvedValue(null);

    const response = await request(app)
      .get(`/api/monitors/${monitorId}`)
      .set(authHeader);

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({ success: false });
    expect(Monitor.findOne).toHaveBeenCalledWith({ _id: monitorId, user: userId });
  });

  test.each([
    [{ ...input, url: 'ftp://example.com' }, 'url'],
    [{ ...input, intervalMinutes: 0 }, 'intervalMinutes'],
    [{ ...input, intervalMinutes: 61 }, 'intervalMinutes'],
  ])('rejects invalid monitor input (%s)', async (body, field) => {
    authenticateUser();
    const create = jest.spyOn(Monitor, 'create').mockResolvedValue({});

    const response = await request(app)
      .post('/api/monitors')
      .set(authHeader)
      .send(body);

    expect(response.status).toBe(400);
    expect(response.body.message).toBe('Validation failed');
    expect(response.body.errors).toEqual(
      expect.arrayContaining([expect.objectContaining({ field })])
    );
    expect(create).not.toHaveBeenCalled();
  });

  test('rejects invalid monitor IDs', async () => {
    authenticateUser();

    const response = await request(app)
      .get('/api/monitors/not-an-object-id')
      .set(authHeader);

    expect(response.status).toBe(400);
    expect(response.body.errors).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: 'id' })])
    );
  });

  test('ignores protected fields during updates', async () => {
    authenticateUser();
    jest.spyOn(Monitor, 'findOneAndUpdate').mockResolvedValue({ _id: monitorId });

    const response = await request(app)
      .put(`/api/monitors/${monitorId}`)
      .set(authHeader)
      .send({
        ...input,
        intervalMinutes: 10,
        user: 'other-user',
        currentStatus: 'DOWN',
        lastCheckedAt: '2025-01-01',
        isActive: false,
      });

    expect(response.status).toBe(200);
    expect(Monitor.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: monitorId, user: userId },
      { $set: { name: input.name, url: input.url, intervalMinutes: 10 } },
      { new: true, runValidators: true }
    );
  });

  test('deletes related check results and incidents', async () => {
    authenticateUser();
    jest.spyOn(Monitor, 'findOne').mockResolvedValue({ _id: monitorId });
    jest.spyOn(CheckResult, 'deleteMany').mockResolvedValue({ deletedCount: 2 });
    jest.spyOn(Incident, 'deleteMany').mockResolvedValue({ deletedCount: 1 });
    jest.spyOn(Monitor, 'deleteOne').mockResolvedValue({ deletedCount: 1 });

    const response = await request(app)
      .delete(`/api/monitors/${monitorId}`)
      .set(authHeader);

    expect(response.status).toBe(200);
    expect(CheckResult.deleteMany).toHaveBeenCalledWith({ monitor: monitorId });
    expect(Incident.deleteMany).toHaveBeenCalledWith({ monitor: monitorId });
    expect(Monitor.deleteOne).toHaveBeenCalledWith({ _id: monitorId, user: userId });
  });

  test('toggles isActive and requires authentication', async () => {
    authenticateUser();
    const monitor = { _id: monitorId, isActive: true, save: jest.fn().mockResolvedValue(undefined) };
    jest.spyOn(Monitor, 'findOne').mockResolvedValue(monitor);

    const response = await request(app)
      .patch(`/api/monitors/${monitorId}/toggle`)
      .set(authHeader);
    const unauthorized = await request(app).get('/api/monitors');

    expect(response.status).toBe(200);
    expect(response.body.monitor.isActive).toBe(false);
    expect(monitor.save).toHaveBeenCalled();
    expect(unauthorized.status).toBe(401);
  });
});
