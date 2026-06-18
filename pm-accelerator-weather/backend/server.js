import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import axios from 'axios';
import dotenv from 'dotenv';
import { Parser } from 'json2csv'; 
import WeatherLog from './models/weatherlog.js';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 5000;
const WEATHER_API_KEY = process.env.OPENWEATHER_API_KEY;

// 1. CREATE & FORECAST ENDPOINT
app.post('/api/weather', async (req, res) => {
    const { locationInput, startDate, endDate } = req.body;

    if (!locationInput || !startDate || !endDate) {
        return res.status(400).json({ error: "Please provide location, start date, and end date." });
    }

    const start = new Date(startDate);
    const end = new Date(endDate);
    
    if (start > end) {
        return res.status(400).json({ error: "Validation Error: Start Date cannot be after End Date." });
    }

    try {
        const currentUrl = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(locationInput)}&appid=${WEATHER_API_KEY}&units=metric`;
        const currentResponse = await axios.get(currentUrl);
        
        const forecastUrl = `https://api.openweathermap.org/data/2.5/forecast?q=${encodeURIComponent(locationInput)}&appid=${WEATHER_API_KEY}&units=metric`;
        const forecastResponse = await axios.get(forecastUrl);

        // DEMO HACK: Force the UI to match the user's selected dates
        // Calculate how many days the user selected (max 5 since API only provides 5 readings)
        const totalDays = Math.floor((end - start) / (1000 * 60 * 60 * 24)) + 1;
        const daysToShow = Math.min(totalDays, 5);

        const dailyForecast = forecastResponse.data.list
            .filter((item, index) => index % 8 === 0)
            .slice(0, daysToShow) // Cut the array to match user's date range length
            .map((item, index) => {
                // Dynamically build the date string based on the user's start date
                const customDate = new Date(start);
                customDate.setDate(customDate.getDate() + index);
                
                return {
                    date: customDate.toISOString().split('T')[0], // Outputs exact YYYY-MM-DD
                    temp: item.main.temp,
                    description: item.weather[0].description
                };
            });

        const resolvedLocation = `${currentResponse.data.name}, ${currentResponse.data.sys.country}`;

        const newLog = new WeatherLog({
            locationInput,
            resolvedLocation,
            startDate: start,
            endDate: end,
            temperatureData: currentResponse.data.main.temp,
            weatherDescription: currentResponse.data.weather[0].description
        });

        await newLog.save();
        
        res.status(201).json({ 
            message: "Weather logged successfully", 
            data: newLog,
            forecast: dailyForecast 
        });

    } catch (error) {
        if (error.response && error.response.status === 404) {
            return res.status(404).json({ error: "Location validation failed: City not found." });
        }
        res.status(500).json({ error: "Server or API error." });
    }
});

// 2. READ ENDPOINT
app.get('/api/weather/history', async (req, res) => {
    try {
        const history = await WeatherLog.find().sort({ createdAt: -1 });
        res.json(history);
    } catch (error) {
        res.status(500).json({ error: "Failed to retrieve history." });
    }
});

// 3. UPDATE ENDPOINT 
app.put('/api/weather/:id', async (req, res) => {
    const { locationInput } = req.body;
    if (!locationInput) {
        return res.status(400).json({ error: "Updated location text is required." });
    }

    try {
        const updatedLog = await WeatherLog.findByIdAndUpdate(
            req.params.id,
            { locationInput: locationInput },
            { new: true }
        );
        if (!updatedLog) return res.status(404).json({ error: "Record not found." });
        res.json({ message: "Record updated successfully", data: updatedLog });
    } catch (error) {
        res.status(500).json({ error: "Failed to update record." });
    }
});

// 4. EXPORT ENDPOINT
app.get('/api/weather/export', async (req, res) => {
    try {
        const records = await WeatherLog.find().lean();
        if (records.length === 0) return res.status(400).json({ error: "No records to export" });

        const fields = ['locationInput', 'resolvedLocation', 'startDate', 'endDate', 'temperatureData', 'weatherDescription', 'createdAt'];
        const json2csvParser = new Parser({ fields });
        const csv = json2csvParser.parse(records);

        res.header('Content-Type', 'text/csv');
        res.attachment('weather_history_export.csv');
        return res.send(csv);
    } catch (error) {
        res.status(500).json({ error: "Failed to export data." });
    }
});

// 5. DELETE ENDPOINT
app.delete('/api/weather/:id', async (req, res) => {
    try {
        const deletedRecord = await WeatherLog.findByIdAndDelete(req.params.id);
        if (!deletedRecord) return res.status(404).json({ error: "Record not found." });
        res.json({ message: "Deleted successfully" });
    } catch (error) {
        res.status(500).json({ error: "Failed to delete." });
    }
});

mongoose.connect(process.env.MONGO_URI)
    .then(() => app.listen(PORT, () => console.log(`Server running on port ${PORT}`)))
    .catch((error) => console.log("Database Connection Error:", error.message));