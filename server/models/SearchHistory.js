import mongoose from 'mongoose';

const searchHistorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    admin1: {
      type: String,
      default: '',
      trim: true,
    },
    country: {
      type: String,
      default: '',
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
    lastTemp: {
      type: Number,
      default: null,
    },
    condition: {
      type: String,
      default: '',
    },
    searchedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

searchHistorySchema.index({ searchedAt: -1 });

export default mongoose.model('SearchHistory', searchHistorySchema);
