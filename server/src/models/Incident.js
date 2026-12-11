const mongoose = require('mongoose');

const incidentSchema = new mongoose.Schema(
  {
    monitor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Monitor',
      required: true,
    },
    startedAt: {
      type: Date,
      default: Date.now,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: ['OPEN', 'RESOLVED'],
      default: 'OPEN',
    },
    reason: String,
  },
  { timestamps: true }
);

incidentSchema.index({ monitor: 1, status: 1 });

module.exports = mongoose.model('Incident', incidentSchema);
