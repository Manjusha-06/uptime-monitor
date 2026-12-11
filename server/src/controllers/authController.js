const authService = require('../services/authService');

const register = async (req, res) => {
  const user = await authService.registerUser(req.body);
  res.status(201).json({ user });
};

const login = async (req, res) => {
  const result = await authService.loginUser(req.body);
  res.json(result);
};

const me = (req, res) => {
  res.json({ user: req.user });
};

module.exports = { register, login, me };
