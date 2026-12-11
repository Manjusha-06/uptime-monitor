const Monitor = require('../models/Monitor');
const CheckResult = require('../models/CheckResult');
const Incident = require('../models/Incident');
const AppError = require('../utils/AppError');

const notFound = () => new AppError('Monitor not found', 404);

const createMonitor = async (userId, data) =>
  Monitor.create({ user: userId, name: data.name, url: data.url, intervalMinutes: data.intervalMinutes });

const listMonitors = async (userId) => Monitor.find({ user: userId });

const getMonitor = async (userId, id) => {
  const monitor = await Monitor.findOne({ _id: id, user: userId });
  if (!monitor) {
    throw notFound();
  }
  return monitor;
};

const updateMonitor = async (userId, id, data) => {
  const updates = {};
  for (const field of ['name', 'url', 'intervalMinutes']) {
    if (data[field] !== undefined) {
      updates[field] = data[field];
    }
  }

  const monitor = await Monitor.findOneAndUpdate(
    { _id: id, user: userId },
    { $set: updates },
    { new: true, runValidators: true }
  );
  if (!monitor) {
    throw notFound();
  }
  return monitor;
};

const deleteMonitor = async (userId, id) => {
  const monitor = await Monitor.findOne({ _id: id, user: userId });
  if (!monitor) {
    throw notFound();
  }

  await Promise.all([
    CheckResult.deleteMany({ monitor: monitor._id }),
    Incident.deleteMany({ monitor: monitor._id }),
  ]);
  const result = await Monitor.deleteOne({ _id: id, user: userId });
  if (!result.deletedCount) {
    throw notFound();
  }
};

const toggleMonitor = async (userId, id) => {
  const monitor = await Monitor.findOne({ _id: id, user: userId });
  if (!monitor) {
    throw notFound();
  }

  monitor.isActive = !monitor.isActive;
  await monitor.save();
  return monitor;
};

module.exports = {
  createMonitor,
  listMonitors,
  getMonitor,
  updateMonitor,
  deleteMonitor,
  toggleMonitor,
};
