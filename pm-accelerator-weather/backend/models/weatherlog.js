import mongoose from 'mongoose';

const weatherLogSchema = new mongoose.Schema({
  locationInput: { 
    type: String, 
    required: true 
  }, // Exactly what the user typed (City, Zip, etc.)
  resolvedLocation: { 
    type: String, 
    required: true 
  }, // The verified location name returned from the API
  startDate: { 
    type: Date, 
    required: true 
  },
  endDate: { 
    type: Date, 
    required: true 
  },
  temperatureData: { 
    type: Number, 
    required: true 
  }, // Temperature or brief summary log
  weatherDescription: { 
    type: String 
  },
  createdAt: { 
    type: Date, 
    default: Date.now 
  }
});

const WeatherLog = mongoose.model('WeatherLog', weatherLogSchema);
export default WeatherLog;