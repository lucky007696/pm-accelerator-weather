import { useState, useEffect } from 'react';
import axios from 'axios';
import { FaSearch, FaCloudSun, FaExclamationTriangle, FaCheckCircle, FaTrash, FaEdit, FaMapMarkerAlt } from 'react-icons/fa';

function App() {
  const [location, setLocation] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [weatherData, setWeatherData] = useState(null);
  const [forecast, setForecast] = useState([]); 
  const [history, setHistory] = useState([]);
  const [error, setError] = useState('');
  const [warning, setWarning] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchHistory();
  }, []);

  const fetchHistory = async () => {
    try {
      const res = await axios.get('http://localhost:5000/api/weather/history');
      setHistory(res.data);
    } catch (err) {
      console.error("Could not fetch history");
    }
  };

  const handleGetCurrentLocation = () => {
    if ("geolocation" in navigator) {
      setLoading(true);
      navigator.geolocation.getCurrentPosition(async (position) => {
        try {
          const { latitude, longitude } = position.coords;
          const res = await axios.get(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`);
          setLocation(res.data.city || res.data.locality);
          setError('');
        } catch (err) {
          setError("Could not determine city from coordinates.");
        } finally {
          setLoading(false);
        }
      }, () => {
        setError("Location access denied by user.");
        setLoading(false);
      });
    } else {
      setError("Geolocation is not supported by your browser.");
    }
  };

  const handleSearch = async (e) => {
    e.preventDefault();
    setError('');
    setWarning('');
    setWeatherData(null);
    setForecast([]);
    setLoading(true);

    try {
      const response = await axios.post('http://localhost:5000/api/weather', {
        locationInput: location,
        startDate: startDate,
        endDate: endDate
      });

      setWeatherData(response.data.data);
      if (response.data.warning) {
        setWarning(response.data.warning);
      }
      if (response.data.forecast) {
        setForecast(response.data.forecast);
      }
      fetchHistory(); 
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to fetch weather data. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await axios.delete(`http://localhost:5000/api/weather/${id}`);
      fetchHistory();
    } catch (err) {
      setError('Failed to delete record.');
    }
  };

  const handleUpdate = async (id, currentLocationText) => {
    const newTag = prompt("Update the location tag for this record:", currentLocationText);
    if (!newTag) return;

    try {
      await axios.put(`http://localhost:5000/api/weather/${id}`, { locationInput: newTag });
      fetchHistory();
    } catch (err) {
      setError('Failed to update record.');
    }
  };

  return (
    <div style={styles.container}>
      <header style={styles.header}>
        <h1><FaCloudSun style={{ marginRight: '10px' }} /> PM Accelerator Weather</h1>
        <p style={styles.candidateText}>Candidate: <strong>Lakshmi Narayana Gudi</strong></p>
        <p style={styles.descriptionText}>
          The Product Manager Accelerator is a premier program designed to help professionals transition into and accelerate their careers in product management through mentorship and hands-on experience.
        </p>
      </header>

      <main style={styles.mainGrid}>
        <div style={styles.card}>
          <h2 style={styles.sectionTitle}>Check Weather & Log Data</h2>
          <form onSubmit={handleSearch} style={styles.form}>
            <div style={{ display: 'flex', gap: '10px' }}>
              <input 
                type="text" 
                placeholder="Enter City, Zip Code..." 
                value={location} 
                onChange={(e) => setLocation(e.target.value)} 
                style={{...styles.input, flex: 1}}
                required
              />
              <button type="button" onClick={handleGetCurrentLocation} style={styles.geoButton} title="Use My Location">
                <FaMapMarkerAlt />
              </button>
            </div>
            
            <div style={styles.dateRow}>
              <div style={styles.dateInputWrapper}>
                <label style={styles.label}>Start Date</label>
                <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} style={styles.input} required />
              </div>
              <div style={styles.dateInputWrapper}>
                <label style={styles.label}>End Date</label>
                <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} style={styles.input} required />
              </div>
            </div>
            <button type="submit" style={styles.button} disabled={loading}>
              {loading ? 'Searching...' : <><FaSearch /> Search Location</>}
            </button>
          </form>

          {error && <div style={styles.errorBox}><FaExclamationTriangle /> {error}</div>}

          {warning && (
            <div style={styles.warningBox}>
              <FaExclamationTriangle /> {warning}
            </div>
          )}

          {weatherData && (
            <div style={styles.successBox}>
              <h3><FaCheckCircle style={{ color: 'green' }}/> Current Conditions: {weatherData.resolvedLocation}</h3>
              <p><strong>Temp:</strong> {weatherData.temperatureData}°C | <strong>Sky:</strong> {weatherData.weatherDescription}</p>
              
              <div style={{ marginTop: '15px', borderRadius: '8px', overflow: 'hidden' }}>
                <iframe 
                  width="100%" 
                  height="200" 
                  frameBorder="0" 
                  scrolling="no" 
                  marginHeight="0" 
                  marginWidth="0" 
                  src={`https://maps.google.com/maps?q=${encodeURIComponent(weatherData.resolvedLocation)}&t=&z=13&ie=UTF8&iwloc=&output=embed`}
                  title="Google Maps Location"
                ></iframe>
              </div>
            </div>
          )}

          {/* REVERTED: Always display the forecast grid if data exists */}
          {forecast.length > 0 && (
            <div style={{ marginTop: '20px' }}>
              <h3>5-Day Forecast</h3>
              <div style={styles.forecastGrid}>
                {forecast.map((day, i) => (
                  <div key={i} style={styles.forecastCard}>
                    <div style={{ fontSize: '0.8rem', fontWeight: 'bold' }}>{day.date}</div>
                    <div style={{ fontSize: '1.1rem', margin: '5px 0', color: '#2980b9' }}>{day.temp}°C</div>
                    <div style={{ fontSize: '0.75rem', color: '#555' }}>{day.description}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div style={styles.card}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
            <h2 style={styles.sectionTitle}>Database History (CRUD)</h2>
            <a href="http://localhost:5000/api/weather/export" download style={styles.exportBtn}>
              Export to CSV
            </a>
          </div>
          
          <div style={styles.historyList}>
            {history.length === 0 ? <p>No records found in database.</p> : history.map((item) => (
              <div key={item._id} style={styles.historyItem}>
                <div>
                  <strong>{item.locationInput}</strong> <span style={{fontSize: '0.8rem', color: 'gray'}}>({item.resolvedLocation})</span>
                  <div style={{ fontSize: '0.85rem', color: '#666' }}>
                    {new Date(item.startDate).toLocaleDateString()} - {new Date(item.endDate).toLocaleDateString()}
                  </div>
                  <div style={{ fontSize: '0.9rem' }}>{item.temperatureData}°C | {item.weatherDescription}</div>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button onClick={() => handleUpdate(item._id, item.locationInput)} style={styles.updateBtn} title="Edit Tag">
                    <FaEdit />
                  </button>
                  <button onClick={() => handleDelete(item._id)} style={styles.deleteBtn} title="Delete Record">
                    <FaTrash />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}

const styles = {
  container: { fontFamily: 'system-ui, sans-serif', backgroundColor: '#e6edf0', minHeight: '100vh', padding: '20px' },
  header: { textAlign: 'center', marginBottom: '30px', padding: '20px', backgroundColor: '#33475b', color: '#f8fbff', borderRadius: '8px' },
  candidateText: { fontSize: '1.2rem', margin: '10px 0', color: '#f0f4f8' },
  descriptionText: { fontSize: '0.9rem', maxWidth: '800px', margin: '0 auto', color: '#c3d0dc' },
  mainGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px', maxWidth: '1000px', margin: '0 auto' },
  card: { backgroundColor: '#f2f6f8', padding: '25px', borderRadius: '8px', boxShadow: '0 4px 12px rgba(0,0,0,0.08)' },
  form: { display: 'flex', flexDirection: 'column', gap: '15px' },
  input: { padding: '10px', fontSize: '1rem', borderRadius: '5px', border: '1px solid #b8c6ce', backgroundColor: '#eef4f7', boxSizing: 'border-box', color: '#2f3f4d' },
  geoButton: { padding: '10px 15px', backgroundColor: '#ba6e35', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer' },
  dateRow: { display: 'flex', gap: '15px' },
  dateInputWrapper: { flex: 1 },
  label: { display: 'block', fontSize: '0.85rem', marginBottom: '5px', fontWeight: 'bold', color: '#3c4f5f' },
  button: { padding: '12px', fontSize: '1rem', backgroundColor: '#4a82a8', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' },
  errorBox: { marginTop: '20px', padding: '15px', backgroundColor: '#f6d7d7', color: '#a33b3b', borderRadius: '5px', display: 'flex', alignItems: 'center', gap: '10px' },
  warningBox: { marginTop: '20px', padding: '15px', backgroundColor: '#fff3cd', color: '#856404', borderRadius: '5px', display: 'flex', alignItems: 'center', gap: '10px', borderLeft: '4px solid #ffc107', fontWeight: '500' },
  successBox: { marginTop: '20px', padding: '15px', backgroundColor: '#dbe8dd', color: '#20663d', borderRadius: '5px' },
  historyList: { maxHeight: '400px', overflowY: 'auto', paddingRight: '5px' },
  historyItem: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '15px', borderBottom: '1px solid #d7dee3' },
  updateBtn: { backgroundColor: '#9b7f3f', color: 'white', border: 'none', padding: '8px 12px', borderRadius: '5px', cursor: 'pointer' },
  deleteBtn: { backgroundColor: '#b54848', color: 'white', border: 'none', padding: '8px 12px', borderRadius: '5px', cursor: 'pointer' },
  forecastGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(80px, 1fr))', gap: '10px', marginTop: '10px' },
  forecastCard: { backgroundColor: '#e9eff2', border: '1px solid #c9d7e0', borderRadius: '6px', padding: '10px', textAlign: 'center' },
  exportBtn: { backgroundColor: '#4f7e63', color: 'white', textDecoration: 'none', padding: '8px 12px', borderRadius: '5px', fontSize: '0.85rem', fontWeight: 'bold' },
  sectionTitle: { color: '#22303d', fontWeight: 700, margin: 0 }
};

export default App;