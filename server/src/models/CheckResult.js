const mongoose = require('mongoose');

const checkResultSchema = new mongoose.Schema(
  {
    monitor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Monitor',
      required: true,
    },
    status: {
      type: String,
      enum: ['UP', 'DOWN'],
      required: true,
    },
    responseTimeMs: Number,
    statusCode: Number,
    error: String,
    checkedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

checkResultSchema.index({ monitor: 1, checkedAt: -1 });

module.exports = mongoose.model('CheckResult', checkResultSchema);
