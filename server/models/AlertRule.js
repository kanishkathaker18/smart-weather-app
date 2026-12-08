import mongoose from 'mongoose';

const alertRuleSchema = new mongoose.Schema(
  {
    cityName: {
      type: String,
      required: true,
      trim: true,
    },
    latitude: {
      type: Number,
      required: true,
    },
    longitude: {
      type: Number,
      required: true,
    },
    metric: {
      type: String,
      enum: ['rainProb', 'aqi', 'tempHigh', 'tempLow', 'windSpeed'],
      required: true,
    },
    threshold: {
      type: Number,
      required: true,
    },
    enabled: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

alertRuleSchema.index({ createdAt: -1 });

export default mongoose.model('AlertRule', alertRuleSchema);
