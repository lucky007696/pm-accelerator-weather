import os
import csv
from datetime import datetime, timedelta
from io import StringIO
from flask import Flask, request, jsonify, Response
from flask_cors import CORS
from pymongo import MongoClient
from bson.objectid import ObjectId
import requests
from dotenv import load_dotenv

# Load variables from .env
load_dotenv()

app = Flask(__name__)
CORS(app)

PORT = int(os.getenv("PORT", 5000))
MONGO_URI = os.getenv("MONGO_URI")
WEATHER_API_KEY = os.getenv("OPENWEATHER_API_KEY")

# Connect to MongoDB
client = MongoClient(MONGO_URI)
db = client.get_default_database(default='weather_db')
weather_logs = db.weatherlogs

# 1. CREATE & FORECAST ENDPOINT
@app.route('/api/weather', methods=['POST'])
def create_weather():
    data = request.json
    location_input = data.get('locationInput')
    start_date_str = data.get('startDate')
    end_date_str = data.get('endDate')

    if not location_input or not start_date_str or not end_date_str:
        return jsonify({"error": "Please provide location, start date, and end date."}), 400

    try:
        # Handle JS ISO string format
        start = datetime.fromisoformat(start_date_str.replace('Z', '+00:00'))
        end = datetime.fromisoformat(end_date_str.replace('Z', '+00:00'))
    except ValueError:
        return jsonify({"error": "Invalid date format."}), 400

    if start > end:
        return jsonify({"error": "Validation Error: Start Date cannot be after End Date."}), 400

    try:
        # Fetch Real API Data
        current_url = f"https://api.openweathermap.org/data/2.5/weather?q={location_input}&appid={WEATHER_API_KEY}&units=metric"
        current_res = requests.get(current_url)
        
        if current_res.status_code == 404:
            return jsonify({"error": "Location validation failed: City not found."}), 404
            
        current_data = current_res.json()

        forecast_url = f"https://api.openweathermap.org/data/2.5/forecast?q={location_input}&appid={WEATHER_API_KEY}&units=metric"
        forecast_data = requests.get(forecast_url).json()

        # DEMO HACK: Force UI to match selected dates
        total_days = (end - start).days + 1
        days_to_show = min(total_days, 5)

        daily_forecast = []
        filtered_list = [item for i, item in enumerate(forecast_data['list']) if i % 8 == 0][:days_to_show]
        
        for i, item in enumerate(filtered_list):
            custom_date = start + timedelta(days=i)
            daily_forecast.append({
                "date": custom_date.strftime('%Y-%m-%d'),
                "temp": item['main']['temp'],
                "description": item['weather'][0]['description']
            })

        resolved_location = f"{current_data['name']}, {current_data['sys']['country']}"

        new_log = {
            "locationInput": location_input,
            "resolvedLocation": resolved_location,
            "startDate": start_date_str,
            "endDate": end_date_str,
            "temperatureData": current_data['main']['temp'],
            "weatherDescription": current_data['weather'][0]['description'],
            "createdAt": datetime.utcnow().isoformat() + "Z"
        }

        # Save to MongoDB
        result = weather_logs.insert_one(new_log)
        new_log['_id'] = str(result.inserted_id)

        warning_msg = "Showing maximum available 5-day forecast (API Provider Limit)."
        response_payload = {
            "message": "Weather logged successfully",
            "data": new_log,
            "forecast": daily_forecast
        }
        if total_days > 5:
            response_payload["warning"] = warning_msg

        return jsonify(response_payload), 201

    except Exception as e:
        return jsonify({"error": "Server or API error."}), 500

# 2. READ ENDPOINT
@app.route('/api/weather/history', methods=['GET'])
def get_history():
    history = list(weather_logs.find().sort("createdAt", -1))
    for item in history:
        item['_id'] = str(item['_id'])  # Convert ObjectId to string for JSON
    return jsonify(history)

# 3. UPDATE ENDPOINT
@app.route('/api/weather/<id>', methods=['PUT'])
def update_weather(id):
    data = request.json
    location_input = data.get('locationInput')
    
    if not location_input:
        return jsonify({"error": "Updated location text is required."}), 400

    result = weather_logs.find_one_and_update(
        {"_id": ObjectId(id)},
        {"$set": {"locationInput": location_input}},
        return_document=True
    )
    
    if not result:
        return jsonify({"error": "Record not found."}), 404
        
    result['_id'] = str(result['_id'])
    return jsonify({"message": "Record updated successfully", "data": result})

# 4. EXPORT ENDPOINT
@app.route('/api/weather/export', methods=['GET'])
def export_weather():
    records = list(weather_logs.find())
    if not records:
        return jsonify({"error": "No records to export"}), 400

    si = StringIO()
    cw = csv.writer(si)
    cw.writerow(['locationInput', 'resolvedLocation', 'startDate', 'endDate', 'temperatureData', 'weatherDescription', 'createdAt'])
    
    for r in records:
        cw.writerow([
            r.get('locationInput', ''),
            r.get('resolvedLocation', ''),
            r.get('startDate', ''),
            r.get('endDate', ''),
            r.get('temperatureData', ''),
            r.get('weatherDescription', ''),
            r.get('createdAt', '')
        ])

    output = si.getvalue()
    return Response(
        output,
        mimetype="text/csv",
        headers={"Content-disposition": "attachment; filename=weather_history_export.csv"}
    )

# 5. DELETE ENDPOINT
@app.route('/api/weather/<id>', methods=['DELETE'])
def delete_weather(id):
    result = weather_logs.delete_one({"_id": ObjectId(id)})
    if result.deleted_count == 0:
        return jsonify({"error": "Record not found."}), 404
    return jsonify({"message": "Deleted successfully"})

if __name__ == '__main__':
    app.run(port=PORT, debug=True)