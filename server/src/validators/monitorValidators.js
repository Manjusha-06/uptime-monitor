const { body, param } = require('express-validator');

const idValidator = param('id').isMongoId().withMessage('ID must be a valid ObjectId');

const monitorBodyValidators = [
  body('name')
    .exists({ checkFalsy: true })
    .withMessage('Name is required')
    .bail()
    .isString()
    .withMessage('Name must be text')
    .bail()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Name must be between 2 and 100 characters'),
  body('url')
    .exists({ checkFalsy: true })
    .withMessage('URL is required')
    .bail()
    .isURL({ protocols: ['http', 'https'], require_protocol: true , require_tld: false})
    .withMessage('URL must be a valid HTTP or HTTPS URL'),
  body('intervalMinutes')
    .optional()
    .isInt({ min: 1, max: 60 })
    .withMessage('Interval must be an integer between 1 and 60')
    .toInt(),
];

module.exports = { idValidator, monitorBodyValidators };
