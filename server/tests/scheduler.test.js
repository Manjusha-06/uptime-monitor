jest.mock('../src/services/checkService', () => ({
  checkMonitor: jest.fn(),
}));

const Monitor = require('../src/models/Monitor');
const { checkMonitor } = require('../src/services/checkService');
const { runChecks, startScheduler } = require('../src/jobs/scheduler');

describe('monitor scheduler', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    checkMonitor.mockReset();
  });

  test('queries active monitors due by interval and caps concurrency at five', async () => {
    const monitors = Array.from({ length: 12 }, (_, index) => ({ _id: `m${index}` }));
    jest.spyOn(Monitor, 'find').mockResolvedValue(monitors);
    let active = 0;
    let maxActive = 0;
    checkMonitor.mockImplementation(async (monitor) => {
      active += 1;
      maxActive = Math.max(maxActive, active);
      await new Promise((resolve) => setTimeout(resolve, 2));
      active -= 1;
      if (monitor._id === 'm0') {
        throw new Error('one monitor failed');
      }
    });
    const errorLog = jest.spyOn(console, 'error').mockImplementation(() => {});

    await runChecks(new Date('2026-01-01T00:00:00Z'));

    const query = Monitor.find.mock.calls[0][0];
    expect(query.isActive).toBe(true);
    expect(query.$or).toHaveLength(2);
    expect(checkMonitor).toHaveBeenCalledTimes(12);
    expect(maxActive).toBe(5);
    expect(errorLog).toHaveBeenCalled();
  });

  test('skips overlapping runs and does not schedule in test environment', async () => {
    let resolveFind;
    jest.spyOn(Monitor, 'find').mockReturnValue(
      new Promise((resolve) => {
        resolveFind = resolve;
      })
    );

    const firstRun = runChecks();
    await runChecks();
    expect(Monitor.find).toHaveBeenCalledTimes(1);
    resolveFind([]);
    await firstRun;
    expect(startScheduler()).toBeNull();
  });
});
