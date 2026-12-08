import mongoose from 'mongoose';

const weatherPreferenceSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'default',
      unique: true,
    },
    unit: {
      type: String,
      enum: ['celsius', 'fahrenheit'],
      default: 'celsius',
    },
    windUnit: {
      type: String,
      enum: ['kmh', 'mph'],
      default: 'kmh',
    },
    autoRefresh: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

export default mongoose.model('WeatherPreference', weatherPreferenceSchema);
