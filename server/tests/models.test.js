const mongoose = require('mongoose');
const CheckResult = require('../src/models/CheckResult');
const Incident = require('../src/models/Incident');
const Monitor = require('../src/models/Monitor');
const User = require('../src/models/User');

describe('Mongoose models', () => {
  test('User requires name, email, and passwordHash', async () => {
    await expect(new User({}).validate()).rejects.toMatchObject({
      name: 'ValidationError',
    });
  });

  test('Monitor applies defaults and validates status and interval bounds', async () => {
    const monitor = new Monitor({
      user: new mongoose.Types.ObjectId(),
      name: '  API  ',
      url: 'https://example.com',
    });

    expect(monitor.name).toBe('API');
    expect(monitor.intervalMinutes).toBe(5);
    expect(monitor.isActive).toBe(true);
    expect(monitor.currentStatus).toBe('UNKNOWN');
    expect(monitor.lastCheckedAt).toBeNull();
    await expect(monitor.validate()).resolves.toBeUndefined();
    await expect(
      new Monitor({
        user: new mongoose.Types.ObjectId(),
        name: 'API',
        url: 'https://example.com',
        intervalMinutes: 61,
      }).validate()
    ).rejects.toMatchObject({ name: 'ValidationError' });
  });

  test('CheckResult requires a valid result status and has its history index', async () => {
    const monitor = new mongoose.Types.ObjectId();

    await expect(
      new CheckResult({ monitor, status: 'UNKNOWN' }).validate()
    ).rejects.toMatchObject({ name: 'ValidationError' });
    expect(CheckResult.schema.indexes()).toContainEqual([
      { monitor: 1, checkedAt: -1 },
      {},
    ]);
  });

  test('Incident defaults to OPEN and has its monitor-status index', async () => {
    const incident = new Incident({ monitor: new mongoose.Types.ObjectId() });

    expect(incident.status).toBe('OPEN');
    expect(incident.resolvedAt).toBeNull();
    await expect(incident.validate()).resolves.toBeUndefined();
    expect(Incident.schema.indexes()).toContainEqual([
      { monitor: 1, status: 1 },
      {},
    ]);
  });
});
