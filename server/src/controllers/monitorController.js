const monitorService = require('../services/monitorService');

const create = async (req, res) => {
  const monitor = await monitorService.createMonitor(req.user._id, req.body);
  res.status(201).json({ success: true, monitor });
};

const list = async (req, res) => {
  const monitors = await monitorService.listMonitors(req.user._id);
  res.json({ success: true, monitors });
};

const get = async (req, res) => {
  const monitor = await monitorService.getMonitor(req.user._id, req.params.id);
  res.json({ success: true, monitor });
};

const update = async (req, res) => {
  const monitor = await monitorService.updateMonitor(
    req.user._id,
    req.params.id,
    req.body
  );
  res.json({ success: true, monitor });
};

const remove = async (req, res) => {
  await monitorService.deleteMonitor(req.user._id, req.params.id);
  res.json({ success: true, message: 'Monitor deleted' });
};

const toggle = async (req, res) => {
  const monitor = await monitorService.toggleMonitor(req.user._id, req.params.id);
  res.json({ success: true, monitor });
};

module.exports = { create, list, get, update, remove, toggle };
