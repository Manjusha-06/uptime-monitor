const monitorReadService = require('../services/monitorReadService');

const checks = async (req, res) => {
  const limit = Number.parseInt(req.query.limit, 10) || 50;
  const results = await monitorReadService.listChecks(
    req.user._id,
    req.params.id,
    limit
  );
  res.json({ success: true, checks: results });
};

const stats = async (req, res) => {
  const result = await monitorReadService.getStats(req.user._id, req.params.id);
  res.json({ success: true, stats: result });
};

const monitorIncidents = async (req, res) => {
  const incidents = await monitorReadService.listMonitorIncidents(
    req.user._id,
    req.params.id
  );
  res.json({ success: true, incidents });
};

const incidents = async (req, res) => {
  const results = await monitorReadService.listUserIncidents(req.user._id);
  res.json({ success: true, incidents: results });
};

module.exports = { checks, stats, monitorIncidents, incidents };
