const { validationResult } = require('express-validator');

const validate = (req, res, next) => {
  const result = validationResult(req);
  if (result.isEmpty()) {
    return next();
  }

  const errors = result.array().map(({ path, msg }) => ({
    field: path,
    message: msg,
  }));
  return res.status(400).json({ message: 'Validation failed', errors });
};

module.exports = validate;
