const Monitor = require('../models/Monitor');
const CheckResult = require('../models/CheckResult');
const Incident = require('../models/Incident');
const AppError = require('../utils/AppError');

const findOwnedMonitor = async (userId, id) => {
  const monitor = await Monitor.findOne({ _id: id, user: userId });
  if (!monitor) {
    throw new AppError('Monitor not found', 404);
  }
  return monitor;
};

const listChecks = async (userId, monitorId, limit) => {
  const monitor = await findOwnedMonitor(userId, monitorId);
  return CheckResult.find({ monitor: monitor._id })
    .sort({ checkedAt: -1 })
    .limit(limit);
};

const getStats = async (userId, monitorId) => {
  const monitor = await findOwnedMonitor(userId, monitorId);
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [stats] = await CheckResult.aggregate([
    { $match: { monitor: monitor._id, checkedAt: { $gte: since } } },
    {
      $group: {
        _id: null,
        totalChecks: { $sum: 1 },
        upChecks: { $sum: { $cond: [{ $eq: ['$status', 'UP'] }, 1, 0] } },
        averageResponseTimeMs: { $avg: '$responseTimeMs' },
      },
    },
  ]);
  const totalChecks = stats ? stats.totalChecks : 0;
  return {
    uptimePercentage: totalChecks ? (stats.upChecks / totalChecks) * 100 : 0,
    averageResponseTimeMs: stats ? stats.averageResponseTimeMs || 0 : 0,
    totalChecks,
  };
};

const listMonitorIncidents = async (userId, monitorId) => {
  const monitor = await findOwnedMonitor(userId, monitorId);
  return Incident.find({ monitor: monitor._id }).sort({ startedAt: -1 });
};

const listUserIncidents = async (userId) => {
  const monitors = await Monitor.find({ user: userId }).select('_id');
  return Incident.find({ monitor: { $in: monitors.map(({ _id }) => _id) } })
    .sort({ startedAt: -1 });
};

module.exports = { listChecks, getStats, listMonitorIncidents, listUserIncidents };
