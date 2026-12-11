const Incident = require('../models/Incident');

const handleStatusChange = async (
  monitor,
  previousStatus,
  newStatus,
  reason
) => {
  if (newStatus === 'DOWN' && previousStatus !== 'DOWN') {
    const openIncident = await Incident.findOne({
      monitor: monitor._id,
      status: 'OPEN',
    });
    if (!openIncident) {
      await Incident.create({
        monitor: monitor._id,
        reason: reason || 'Monitor is down',
      });
    }
    return;
  }

  if (previousStatus === 'DOWN' && newStatus === 'UP') {
    const openIncident = await Incident.findOne({
      monitor: monitor._id,
      status: 'OPEN',
    });
    if (openIncident) {
      openIncident.status = 'RESOLVED';
      openIncident.resolvedAt = new Date();
      await openIncident.save();
    }
  }
};

module.exports = { handleStatusChange };
