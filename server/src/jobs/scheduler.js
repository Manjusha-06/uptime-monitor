const cron = require('node-cron');
const Monitor = require('../models/Monitor');
const { checkMonitor } = require('../services/checkService');

let isRunning = false;

const runChecks = async (now = new Date()) => {
  if (isRunning) {
    return;
  }

  isRunning = true;
  try {
    const monitors = await Monitor.find({
      isActive: true,
      $or: [
        { lastCheckedAt: null },
        {
          $expr: {
            $gte: [
              { $subtract: [now, '$lastCheckedAt'] },
              { $multiply: ['$intervalMinutes', 60000] },
            ],
          },
        },
      ],
    });

    let nextIndex = 0;
    const workers = Array.from(
      { length: Math.min(5, monitors.length) },
      async () => {
        while (nextIndex < monitors.length) {
          const monitor = monitors[nextIndex];
          nextIndex += 1;
          try {
            await checkMonitor(monitor);
          } catch (error) {
            console.error(`Monitor check failed for ${monitor._id}: ${error.message}`);
          }
        }
      }
    );
    await Promise.all(workers);
  } catch (error) {
    console.error(`Monitor scheduler run failed: ${error.message}`);
  } finally {
    isRunning = false;
  }
};

const startScheduler = () => {
  if (process.env.NODE_ENV === 'test') {
    return null;
  }
  return cron.schedule('* * * * *', () => runChecks());
};

module.exports = { startScheduler, runChecks };
