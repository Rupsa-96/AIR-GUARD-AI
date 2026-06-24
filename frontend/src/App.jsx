import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { 
  Wind, 
  Map as MapIcon, 
  Satellite, 
  TrendingUp, 
  Activity, 
  Shield, 
  Lightbulb, 
  MessageSquare, 
  BarChart3, 
  FileText, 
  Menu, 
  X, 
  Search, 
  Layers, 
  MapPin, 
  ChevronDown, 
  ChevronUp,
  Clock,
  AlertTriangle,
  Leaf,
  Thermometer,
  Droplets,
  Zap,
  Factory,
  Car,
  HardHat,
  Flame,
  Globe,
  Download,
  Locate
} from 'lucide-react';
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  BarChart, 
  Bar, 
  Cell, 
  PieChart, 
  Pie, 
  Legend 
} from 'recharts';
import axios from 'axios';
import { jsPDF } from 'jspdf';

function App() {
  const [activeModule, setActiveModule] = useState('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [city, setCity] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [aqiData, setAqiData] = useState(null);
  const [forecastData, setForecastData] = useState(null);
  const [sourcesData, setSourcesData] = useState(null);
  const [healthData, setHealthData] = useState(null);
  const [interventionsData, setInterventionsData] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [chatLanguage, setChatLanguage] = useState('English');
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [activeMapLayer, setActiveMapLayer] = useState('osm');
  const [expandedCards, setExpandedCards] = useState({});
  const [mapLocation, setMapLocation] = useState({ lat: null, lng: null });
  const [loading, setLoading] = useState(false);
  const [satelliteData, setSatelliteData] = useState(null);
  const [searchError, setSearchError] = useState(null);
  const [isSearching, setIsSearching] = useState(false);

  const loadCityData = async (lat, lng, cityName) => {
    setLoading(true);
    try {
      console.log('Loading city data for:', cityName, 'at', lat, lng);

      const [aqiRes, forecastRes, satelliteRes] = await Promise.all([
        axios.get('/api/aqi', { params: { lat, lon: lng, city: cityName } }),
        axios.get('/api/forecast', { params: { lat, lon: lng, city: cityName } }),
        axios.get('/api/satellite', { params: { lat, lon: lng, city: cityName } })
      ]);

      console.log('AQI Data:', aqiRes.data);
      console.log('Forecast Data:', forecastRes.data);
      console.log('Satellite Data:', satelliteRes.data);

      setAqiData(aqiRes.data);
      setForecastData(forecastRes.data);
      setSatelliteData(satelliteRes.data);

      // Fetch health and interventions with actual AQI value
      const [healthRes, interventionsRes] = await Promise.all([
        axios.get('/api/health-advisory', { params: { aqi: aqiRes.data.aqi, city: cityName } }),
        axios.get('/api/interventions', { params: { aqi: aqiRes.data.aqi, city: cityName } })
      ]);

      console.log('Health Data:', healthRes.data);
      console.log('Interventions Data:', interventionsRes.data);

      setHealthData(healthRes.data);
      setInterventionsData(interventionsRes.data);

      // Fetch sources with enhanced data
      const sourcesRes = await axios.get('/api/sources', {
        params: {
          lat,
          lon: lng,
          city: cityName,
          aqi: aqiRes.data.aqi,
          pm25: aqiRes.data.pollutants?.pm25,
          pm10: aqiRes.data.pollutants?.pm10,
          no2: aqiRes.data.pollutants?.no2,
          so2: aqiRes.data.pollutants?.so2,
          co: aqiRes.data.pollutants?.co,
          o3: aqiRes.data.pollutants?.o3,
          temperature: satelliteRes.data.satellite?.surfaceTemperature,
          humidity: satelliteRes.data.satellite?.humidity,
          windSpeed: satelliteRes.data.satellite?.windSpeed,
          ndvi: satelliteRes.data.satellite?.ndvi,
          landCover: satelliteRes.data.satellite?.landCover
        }
      });
      console.log('Sources Data:', sourcesRes.data);
      setSourcesData(sourcesRes.data);
    } catch (error) {
      console.error('Error loading data:', error);
      console.error('Error details:', error.response?.data || error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) {
      setSearchError('Please enter a city name');
      return;
    }
    
    setIsSearching(true);
    setSearchError(null);
    
    try {
      const response = await axios.get(`/api/geocode/${searchQuery}`);
      if (response.data && response.data.length > 0) {
        setSearchResults(response.data);
        setShowSearchResults(true);
        // Auto-select first result when pressing Enter
        await selectLocation(response.data[0]);
      } else {
        setSearchError('City not found. Please try a different search term.');
        setSearchResults([]);
      }
    } catch (error) {
      console.error('Search error:', error);
      setSearchError('Failed to search for city. Please try again.');
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  const selectLocation = async (location) => {
    setSearchQuery('');
    setShowSearchResults(false);
    setSearchError(null);
    const cityName = location.name.split(',')[0];
    setCity(cityName);
    setMapLocation({ lat: location.lat, lng: location.lon });
    setChatMessages([]);
    await loadCityData(location.lat, location.lon, cityName);
  };

  const toggleCard = (cardId) => {
    setExpandedCards(prev => ({
      ...prev,
      [cardId]: !prev[cardId]
    }));
  };

  const handleSendMessage = async () => {
    if (!chatInput.trim()) return;

    const userMessage = { role: 'user', content: chatInput };
    setChatMessages(prev => [...prev, userMessage]);
    setChatInput('');
    setIsChatLoading(true);

    try {
      const response = await axios.post('/api/chat', {
        message: chatInput,
        language: chatLanguage,
        city: city,
        aqiData: aqiData,
        forecastData: forecastData,
        sourcesData: sourcesData
      });

      const aiMessage = { role: 'assistant', content: response.data.response };
      setChatMessages(prev => [...prev, aiMessage]);
    } catch (error) {
      const errorMessage = { role: 'assistant', content: 'Sorry, I encountered an error. Please try again.' };
      setChatMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsChatLoading(false);
    }
  };

  const generateReport = async () => {
    const doc = new jsPDF();
    let yPos = 30;
    
    // Header
    doc.setFontSize(24);
    doc.setTextColor(59, 130, 246);
    doc.text('AirGuard AI Report', 20, yPos);
    yPos += 15;
    
    doc.setFontSize(12);
    doc.setTextColor(100, 100, 100);
    doc.text(`City: ${city}`, 20, yPos);
    yPos += 10;
    doc.text(`Date: ${new Date().toLocaleDateString()}`, 20, yPos);
    yPos += 10;
    doc.text(`Generated: ${new Date().toLocaleString()}`, 20, yPos);
    yPos += 20;
    
    // AQI Section
    if (aqiData) {
      doc.setFillColor(59, 130, 246);
      doc.rect(20, yPos - 5, 170, 8, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(14);
      doc.text('Air Quality Index', 25, yPos);
      yPos += 15;
      
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(12);
      doc.text(`Current AQI: ${aqiData.aqi} (${aqiData.level?.label})`, 20, yPos);
      yPos += 10;
      doc.text(`PM2.5: ${aqiData.pollutants?.pm25} μg/m³`, 20, yPos);
      yPos += 8;
      doc.text(`PM10: ${aqiData.pollutants?.pm10} μg/m³`, 20, yPos);
      yPos += 8;
      doc.text(`NO2: ${aqiData.pollutants?.no2} μg/m³`, 20, yPos);
      yPos += 8;
      doc.text(`SO2: ${aqiData.pollutants?.so2} μg/m³`, 20, yPos);
      yPos += 8;
      doc.text(`CO: ${aqiData.pollutants?.co} mg/m³`, 20, yPos);
      yPos += 8;
      doc.text(`O3: ${aqiData.pollutants?.o3} μg/m³`, 20, yPos);
      yPos += 15;
    }
    
    // Forecast Section
    if (forecastData?.forecasts) {
      doc.setFillColor(16, 185, 129);
      doc.rect(20, yPos - 5, 170, 8, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(14);
      doc.text('AQI Forecast', 25, yPos);
      yPos += 15;
      
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(12);
      forecastData.forecasts.forEach(f => {
        doc.text(`${f.hours}h Forecast: AQI ${f.aqi} (Confidence: ${(f.confidence * 100).toFixed(0)}%)`, 20, yPos);
        yPos += 8;
        if (f.temperature) {
          doc.text(`  Temperature: ${f.temperature}°C`, 25, yPos);
          yPos += 8;
        }
      });
      yPos += 10;
    }
    
    // Satellite Analysis Section
    if (satelliteData?.satellite) {
      const sat = satelliteData.satellite;
      doc.setFillColor(139, 92, 246);
      doc.rect(20, yPos - 5, 170, 8, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(14);
      doc.text('Satellite Intelligence', 25, yPos);
      yPos += 15;
      
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(12);
      doc.text(`NDVI Index: ${sat.ndvi} (${sat.ndviTrend})`, 20, yPos);
      yPos += 8;
      doc.text(`Surface Temperature: ${sat.surfaceTemperature}°C`, 20, yPos);
      yPos += 8;
      doc.text(`Humidity: ${sat.humidity}%`, 20, yPos);
      yPos += 8;
      doc.text(`Land Cover: ${sat.landCover}`, 20, yPos);
      yPos += 8;
      doc.text(`Heat Island Index: ${sat.heatIslandIndex}/10`, 20, yPos);
      yPos += 8;
      doc.text(`Risk Score: ${sat.riskScore}/10`, 20, yPos);
      yPos += 8;
      doc.text(`Data Source: ${sat.dataSource}`, 20, yPos);
      yPos += 15;
    }
    
    // Source Attribution Section
    if (sourcesData?.sources) {
      doc.setFillColor(245, 158, 11);
      doc.rect(20, yPos - 5, 170, 8, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(14);
      doc.text('Pollution Source Attribution', 25, yPos);
      yPos += 15;
      
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(12);
      sourcesData.sources.forEach(s => {
        doc.text(`${s.name}: ${s.percentage}% (Confidence: ${(s.confidence * 100).toFixed(0)}%)`, 20, yPos);
        yPos += 8;
      });
      yPos += 10;
    }
    
    // Health Advisory Section
    if (healthData) {
      doc.setFillColor(239, 68, 68);
      doc.rect(20, yPos - 5, 170, 8, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(14);
      doc.text('Health Advisory', 25, yPos);
      yPos += 15;
      
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(12);
      doc.text(healthData.advisory, 20, yPos, { maxWidth: 170 });
      yPos += 25;
      
      doc.setFontSize(11);
      doc.setTextColor(100, 100, 100);
      doc.text('Recommendations:', 20, yPos);
      yPos += 8;
      healthData.recommendations?.forEach((rec, i) => {
        doc.text(`${i + 1}. ${rec}`, 25, yPos);
        yPos += 7;
      });
      yPos += 10;
      
      doc.text(`Vulnerable Groups: ${healthData.vulnerable}`, 20, yPos, { maxWidth: 170 });
      yPos += 20;
    }
    
    // Interventions Section
    if (interventionsData?.interventions) {
      doc.setFillColor(6, 182, 212);
      doc.rect(20, yPos - 5, 170, 8, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(14);
      doc.text('Smart Interventions', 25, yPos);
      yPos += 15;
      
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(12);
      interventionsData.interventions.forEach((int, i) => {
        doc.text(`${i + 1}. ${int.action} [${int.priority}]`, 20, yPos);
        yPos += 7;
        doc.setFontSize(10);
        doc.text(int.rationale, 25, yPos, { maxWidth: 165 });
        yPos += 10;
        doc.setFontSize(12);
      });
    }
    
    // Footer
    doc.setFontSize(10);
    doc.setTextColor(150, 150, 150);
    doc.text('Generated by AirGuard AI - Urban Air Quality Intelligence Platform', 20, 280);
    
    doc.save(`AirGuard_Report_${city}_${new Date().toISOString().split('T')[0]}.pdf`);
    
    // Save report data to Supabase
    try {
      const reportData = {
        aqi: aqiData,
        forecast: forecastData,
        satellite: satelliteData,
        sources: sourcesData,
        health: healthData,
        interventions: interventionsData,
        generatedAt: new Date().toISOString()
      };
      await axios.post('/api/db/report', { city, reportData });
      console.log('Report saved to database');
    } catch (error) {
      console.error('Failed to save report to database:', error);
    }
  };

  const modules = [
    { id: 'dashboard', label: 'Command Center', icon: Wind },
    { id: 'map', label: 'Geospatial Map', icon: MapIcon },
    { id: 'satellite', label: 'Satellite Intel', icon: Satellite },
    { id: 'sources', label: 'Source Attribution', icon: TrendingUp },
    { id: 'forecast', label: 'AQI Forecast', icon: Activity },
    { id: 'health', label: 'Health Protection', icon: Shield },
    { id: 'interventions', label: 'Smart Interventions', icon: Lightbulb },
    { id: 'chat', label: 'AI Assistant', icon: MessageSquare },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'reports', label: 'Reports', icon: FileText },
  ];

  const mapLayers = [
    { id: 'osm', label: 'OpenStreetMap', color: '#3b82f6' },
    { id: 'satellite', label: 'Satellite', color: '#10b981' },
    { id: 'dark', label: 'Dark Mode', color: '#6366f1' }
  ];

  const COLORS = ['#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6', '#10b981'];

  const getAQIColor = (aqi) => {
    if (aqi <= 50) return '#22c55e';
    if (aqi <= 100) return '#eab308';
    if (aqi <= 150) return '#f97316';
    if (aqi <= 200) return '#ef4444';
    if (aqi <= 300) return '#a855f7';
    return '#dc2626';
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950">
      <div className="flex">
        <AnimatePresence>
          {isSidebarOpen && (
            <motion.aside 
              initial={{ x: -300 }}
              animate={{ x: 0 }}
              exit={{ x: -300 }}
              className="fixed lg:static z-40 w-72 h-screen glass border-r border-slate-700/50"
            >
              <div className="p-6">
                <div className="flex items-center gap-3 mb-8">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center">
                    <Wind className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h1 className="text-xl font-bold bg-gradient-to-r from-blue-400 to-cyan-400 bg-clip-text text-transparent">
                      AirGuard AI
                    </h1>
                    <p className="text-xs text-slate-400">Urban Intelligence</p>
                  </div>
                </div>

                <nav className="space-y-2">
                  {modules.map((module) => {
                    const Icon = module.icon;
                    return (
                      <button
                        key={module.id}
                        onClick={() => setActiveModule(module.id)}
                        className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${
                          activeModule === module.id
                            ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
                            : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
                        }`}
                      >
                        <Icon className="w-5 h-5" />
                        <span className="font-medium">{module.label}</span>
                      </button>
                    );
                  })}
                </nav>
              </div>
            </motion.aside>
          )}
        </AnimatePresence>

        <main className="flex-1 min-h-screen">
          <header className="sticky top-0 z-30 glass border-b border-slate-700/50 px-6 py-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <button 
                  onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                  className="p-2 rounded-lg hover:bg-slate-800/50 transition-colors"
                >
                  {isSidebarOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
                </button>
                <div className="hidden sm:block">
                  <h2 className="text-xl font-bold">
                    {modules.find(m => m.id === activeModule)?.label}
                  </h2>
                  <p className="text-sm text-slate-400">{city}</p>
                </div>
              </div>

              <form onSubmit={handleSearch} className="flex-1 max-w-md relative">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onFocus={() => searchResults.length > 0 && setShowSearchResults(true)}
                    placeholder="Search city or location..."
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-900/50 border border-slate-700/50 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition-all"
                  />
                  {isSearching && (
                    <div className="absolute right-3 top-1/2 -translate-y-1/2">
                      <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                    </div>
                  )}
                </div>
                {searchError && (
                  <div className="absolute top-full left-0 right-0 mt-2 glass rounded-xl p-3 z-50">
                    <p className="text-sm text-red-400 flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4" />
                      {searchError}
                    </p>
                  </div>
                )}
                {showSearchResults && searchResults.length > 0 && !searchError && (
                  <div className="absolute top-full left-0 right-0 mt-2 glass rounded-xl p-2 max-h-80 overflow-y-auto z-50">
                    {searchResults.map((location, idx) => (
                      <button
                        key={idx}
                        onClick={() => selectLocation(location)}
                        className="w-full text-left px-4 py-3 rounded-lg hover:bg-slate-800/50 flex items-center gap-3"
                      >
                        <MapPin className="w-4 h-4 text-blue-400 flex-shrink-0" />
                        <span className="text-sm truncate">{location.name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </form>
            </div>
          </header>

          <div className="p-6">
            {!city && !loading && (
              <div className="flex flex-col items-center justify-center h-96 glass rounded-2xl">
                <Search className="w-16 h-16 text-slate-500 mb-4" />
                <h3 className="text-xl font-semibold text-slate-300 mb-2">Search for a city to view air quality data</h3>
                <p className="text-slate-500 text-center max-w-md">
                  Enter a city name in the search bar above to get started with real-time air quality monitoring, forecasts, and health advisories.
                </p>
              </div>
            )}

            {loading && city && (
              <div className="flex items-center justify-center h-40">
                <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
              </div>
            )}
            
            {!loading && city && (
              <AnimatePresence mode="wait">
                {activeModule === 'dashboard' && (
                  <Dashboard 
                    key="dashboard"
                    aqiData={aqiData}
                    city={city}
                    toggleCard={toggleCard}
                    expandedCards={expandedCards}
                  />
                )}

                {activeModule === 'map' && (
                  <MapModule 
                    key="map"
                    activeMapLayer={activeMapLayer}
                    setActiveMapLayer={setActiveMapLayer}
                    city={city}
                    aqiData={aqiData}
                    mapLocation={mapLocation}
                    mapLayers={mapLayers}
                    getAQIColor={getAQIColor}
                  />
                )}

                {activeModule === 'satellite' && (
                  <SatelliteModule key="satellite" city={city} satelliteData={satelliteData} />
                )}

                {activeModule === 'sources' && (
                  <SourcesModule key="sources" sourcesData={sourcesData} COLORS={COLORS} />
                )}

                {activeModule === 'forecast' && (
                  <ForecastModule key="forecast" forecastData={forecastData} COLORS={COLORS} />
                )}

                {activeModule === 'health' && (
                  <HealthModule key="health" healthData={healthData} aqiData={aqiData} />
                )}

                {activeModule === 'interventions' && (
                  <InterventionsModule key="interventions" interventionsData={interventionsData} />
                )}

                {activeModule === 'chat' && (
                  <ChatModule 
                    key="chat"
                    chatMessages={chatMessages}
                    chatInput={chatInput}
                    setChatInput={setChatInput}
                    handleSendMessage={handleSendMessage}
                    isChatLoading={isChatLoading}
                    chatLanguage={chatLanguage}
                    setChatLanguage={setChatLanguage}
                  />
                )}

                {activeModule === 'analytics' && (
                  <AnalyticsModule 
                    key="analytics"
                    aqiData={aqiData}
                    forecastData={forecastData}
                    sourcesData={sourcesData}
                    COLORS={COLORS}
                  />
                )}

                {activeModule === 'reports' && (
                  <ReportsModule 
                    key="reports"
                    generateReport={generateReport}
                    city={city}
                    aqiData={aqiData}
                    healthData={healthData}
                  />
                )}
              </AnimatePresence>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

function Dashboard({ aqiData, city, toggleCard, expandedCards }) {
  if (!aqiData) {
    return (
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -20 }}
        className="space-y-6"
      >
        <div className="flex flex-col items-center justify-center h-96 glass rounded-2xl">
          <Activity className="w-16 h-16 text-slate-500 mb-4" />
          <h3 className="text-xl font-semibold text-slate-300 mb-2">Search for a city to view dashboard</h3>
          <p className="text-slate-500 text-center max-w-md">
            Enter a city name in the search bar to view the air quality dashboard with real-time data.
          </p>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="space-y-6"
    >
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <AQICard aqiData={aqiData} />
        <PollutantCard 
          icon={Wind} 
          label="PM2.5" 
          value={aqiData?.pollutants?.pm25} 
          unit="μg/m³" 
          color="text-blue-400"
        />
        <PollutantCard 
          icon={Activity} 
          label="PM10" 
          value={aqiData?.pollutants?.pm10} 
          unit="μg/m³" 
          color="text-orange-400"
        />
        <PollutantCard 
          icon={Zap} 
          label="O3" 
          value={aqiData?.pollutants?.o3} 
          unit="μg/m³" 
          color="text-yellow-400"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <GlassCard 
          title="Pollutant Breakdown"
          icon={BarChart3}
          expandable
          isExpanded={expandedCards.pollutants}
          onToggle={() => toggleCard('pollutants')}
        >
          <div className="space-y-4">
            {Object.entries(aqiData.pollutants).map(([key, value]) => (
              key !== 'uv_index' && (
                <div key={key} className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-400 uppercase">{key}</span>
                    <span className="font-semibold">{value} {key === 'co' ? 'mg/m³' : 'μg/m³'}</span>
                  </div>
                  <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                    <motion.div 
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min((parseFloat(value) / 200) * 100, 100)}%` }}
                      transition={{ duration: 1, delay: 0.2 }}
                      className="h-full bg-gradient-to-r from-blue-500 to-cyan-500"
                    />
                  </div>
                </div>
              )
            ))}
          </div>
        </GlassCard>

        <GlassCard 
          title="24-Hour Trend"
          icon={TrendingUp}
          expandable
          isExpanded={expandedCards.trend}
          onToggle={() => toggleCard('trend')}
        >
          <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={aqiData.historical}>
                  <defs>
                    <linearGradient id="colorAqi" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="hour" stroke="#64748b" fontSize={12} label={{ value: 'Hours ago', position: 'insideBottom', offset: -5 }} />
                  <YAxis stroke="#64748b" fontSize={12} />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: '#0f172a', 
                      border: '1px solid #334155',
                      borderRadius: '8px' 
                    }} 
                  />
                  <Line 
                    type="monotone" 
                    dataKey="aqi" 
                    stroke="#3b82f6" 
                    strokeWidth={3}
                    fill="url(#colorAqi)"
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
        </GlassCard>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <QuickStat 
          icon={Clock} 
          label="Last Updated" 
          value={aqiData ? new Date(aqiData.lastUpdated).toLocaleString() : '--'} 
        />
        <QuickStat 
          icon={MapPin} 
          label="City" 
          value={city} 
        />
        <QuickStat 
          icon={Globe} 
          label="Status" 
          value="Live Monitoring" 
        />
      </div>
    </motion.div>
  );
}

function MapModule({ activeMapLayer, setActiveMapLayer, city, aqiData, mapLocation, mapLayers, getAQIColor }) {
  const mapContainer = useRef(null);
  const map = useRef(null);
  const markerRef = useRef(null);

  const getMapStyle = (layerId) => {
    switch (layerId) {
      case 'osm':
        return {
          version: 8,
          sources: {
            'osm': {
              type: 'raster',
              tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
              tileSize: 256,
              attribution: '© OpenStreetMap contributors'
            }
          },
          layers: [{
            id: 'osm-layer',
            type: 'raster',
            source: 'osm',
            minzoom: 0,
            maxzoom: 19
          }]
        };
      case 'satellite':
        return {
          version: 8,
          sources: {
            'satellite': {
              type: 'raster',
              tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
              tileSize: 256,
              attribution: '© Esri'
            }
          },
          layers: [{
            id: 'satellite-layer',
            type: 'raster',
            source: 'satellite',
            minzoom: 0,
            maxzoom: 19
          }]
        };
      case 'dark':
        return {
          version: 8,
          sources: {
            'dark': {
              type: 'raster',
              tiles: ['https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png'],
              tileSize: 256,
              attribution: '© CartoDB'
            }
          },
          layers: [{
            id: 'dark-layer',
            type: 'raster',
            source: 'dark',
            minzoom: 0,
            maxzoom: 19
          }]
        };
      default:
        return {
          version: 8,
          sources: {
            'osm': {
              type: 'raster',
              tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
              tileSize: 256,
              attribution: '© OpenStreetMap contributors'
            }
          },
          layers: [{
            id: 'osm-layer',
            type: 'raster',
            source: 'osm',
            minzoom: 0,
            maxzoom: 19
          }]
        };
    }
  };

  useEffect(() => {
    if (!mapContainer.current || !mapLocation.lat || !mapLocation.lng) return;
    
    if (!map.current) {
      map.current = new maplibregl.Map({
        container: mapContainer.current,
        style: getMapStyle(activeMapLayer),
        center: [mapLocation.lng, mapLocation.lat],
        zoom: 10
      });
      
      map.current.addControl(new maplibregl.NavigationControl(), 'top-right');
      map.current.addControl(new maplibregl.GeolocateControl({
        positionOptions: { enableHighAccuracy: true },
        trackUserLocation: true
      }), 'top-right');
    } else {
      map.current.setStyle(getMapStyle(activeMapLayer));
      map.current.setCenter([mapLocation.lng, mapLocation.lat]);
    }

    // Remove existing marker
    if (markerRef.current) {
      markerRef.current.remove();
    }

    // Add AQI marker
    if (aqiData && map.current) {
      markerRef.current = new maplibregl.Marker({ color: getAQIColor(aqiData.aqi) })
        .setLngLat([mapLocation.lng, mapLocation.lat])
        .setPopup(new maplibregl.Popup({ offset: 25 }).setHTML(`
          <div style="padding: 10px;">
            <h3 style="margin: 0 0 5px 0;">${city}</h3>
            <p style="margin: 0;">AQI: <strong>${aqiData.aqi}</strong> (${aqiData.level?.label})</p>
            <p style="margin: 5px 0 0 0; font-size: 12px;">PM2.5: ${aqiData.pollutants?.pm25} μg/m³</p>
          </div>
        `))
        .addTo(map.current);
    }

    return () => {
      if (markerRef.current) {
        markerRef.current.remove();
      }
    };
  }, [mapLocation, aqiData, city, activeMapLayer]);

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="space-y-6"
    >
      <div className="glass rounded-2xl p-4 flex flex-wrap gap-3 items-center">
        <Layers className="w-5 h-5 text-slate-400" />
        {mapLayers.map((layer) => (
          <button
            key={layer.id}
            onClick={() => setActiveMapLayer(layer.id)}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
              activeMapLayer === layer.id
                ? 'bg-blue-500 text-white shadow-lg shadow-blue-500/25'
                : 'bg-slate-800/50 text-slate-400 hover:bg-slate-700/50'
            }`}
          >
            {layer.label}
          </button>
        ))}
      </div>

      <div className="glass rounded-2xl overflow-hidden">
        {city && mapLocation.lat && mapLocation.lng ? (
          <>
            <div ref={mapContainer} style={{ height: '600px' }} />
            <div className="p-6 border-t border-slate-700/50">
              {aqiData && (
                <div className="flex items-center gap-6">
                  <div>
                    <p className="text-sm text-slate-400 mb-2">Current {city} AQI</p>
                    <p className={`text-4xl font-bold ${aqiData.level?.color}`}>{aqiData.aqi}</p>
                    <p className={`text-sm mt-1 ${aqiData.level?.color}`}>{aqiData.level?.label}</p>
                  </div>
                  <div className="flex-1" />
                  <div className="text-right">
                    <p className="text-sm text-slate-400">Location</p>
                    <p className="font-semibold">{mapLocation.lat.toFixed(4)}, {mapLocation.lng.toFixed(4)}</p>
                  </div>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center h-96">
            <MapIcon className="w-16 h-16 text-slate-500 mb-4" />
            <h3 className="text-xl font-semibold text-slate-300 mb-2">Search for a city to view the map</h3>
            <p className="text-slate-500 text-center max-w-md">
              Enter a city name in the search bar to view the geospatial map with air quality data.
            </p>
          </div>
        )}
      </div>
    </motion.div>
  );
}

function SatelliteModule({ city, satelliteData }) {
  const data = satelliteData?.satellite;
  
  if (!city) {
    return (
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -20 }}
        className="space-y-6"
      >
        <div className="flex flex-col items-center justify-center h-96 glass rounded-2xl">
          <Satellite className="w-16 h-16 text-slate-500 mb-4" />
          <h3 className="text-xl font-semibold text-slate-300 mb-2">Search for a city to view satellite data</h3>
          <p className="text-slate-500 text-center max-w-md">
            Enter a city name in the search bar to view satellite intelligence and environmental data.
          </p>
        </div>
      </motion.div>
    );
  }
  
  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="space-y-6"
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <GlassCard title="Satellite Intelligence" icon={Satellite}>
          {data ? (
            <div className="h-80 bg-gradient-to-br from-indigo-900 via-purple-900 to-slate-900 rounded-xl flex items-center justify-center relative overflow-hidden">
              <div className="absolute inset-0 opacity-30">
                <div className="absolute top-4 left-4 w-32 h-32 border border-green-400/30 rounded-full animate-pulse" />
                <div className="absolute bottom-4 right-4 w-48 h-48 border border-blue-400/30 rounded-full animate-pulse" style={{ animationDelay: '1s' }} />
              </div>
              <div className="text-center relative z-10">
                <Satellite className="w-16 h-16 text-indigo-300 mx-auto mb-4" />
                <p className="text-indigo-200 mb-2 font-semibold">NASA MODIS Data</p>
                <p className="text-sm text-slate-400">Real-time satellite analysis</p>
                <div className="mt-4 text-xs text-slate-500">
                  Source: {data.dataSource}
                </div>
              </div>
            </div>
          ) : (
            <div className="h-80 bg-gradient-to-br from-indigo-900 via-purple-900 to-slate-900 rounded-xl flex items-center justify-center">
              <div className="text-center">
                <Satellite className="w-16 h-16 text-indigo-300 mx-auto mb-4 animate-pulse" />
                <p className="text-indigo-200 mb-2 font-semibold">Loading satellite data...</p>
                <p className="text-sm text-slate-400">Please wait</p>
              </div>
            </div>
          )}
        </GlassCard>
        
        <div className="space-y-6">
          {data ? (
            <>
              <SatelliteMetric 
                icon={Leaf} 
                label="NDVI Index" 
                value={data.ndvi.toFixed(2)} 
                trend={data.ndviTrend}
                color="text-green-400"
              />
              <SatelliteMetric 
                icon={Thermometer} 
                label="Surface Temp" 
                value={`${data.surfaceTemperature}°C`} 
                trend={`Range: ${data.temperatureRange.min}°C - ${data.temperatureRange.max}°C`}
                color="text-orange-400"
              />
              <SatelliteMetric 
                icon={Droplets} 
                label="Humidity" 
                value={`${data.humidity}%`} 
                trend={`Precip: ${data.precipitation}mm`}
                color="text-blue-400"
              />
              <SatelliteMetric 
                icon={AlertTriangle} 
                label="Risk Score" 
                value={data.riskScore.toFixed(1)} 
                trend={data.riskScore > 7 ? 'High' : data.riskScore > 4 ? 'Moderate' : 'Low'}
                color={data.riskScore > 7 ? 'text-red-400' : data.riskScore > 4 ? 'text-yellow-400' : 'text-green-400'}
              />
            </>
          ) : (
            <div className="text-center py-12 text-slate-400">
              Loading satellite data...
            </div>
          )}
        </div>
      </div>

      {data && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <GlassCard title="Land Cover" icon={Globe}>
            <div className="text-center">
              <p className="text-2xl font-bold text-blue-400 mb-2">{data.landCover}</p>
              <p className="text-sm text-slate-400">Confidence: {(data.landCoverConfidence * 100).toFixed(0)}%</p>
            </div>
          </GlassCard>
          
          <GlassCard title="Heat Island Index" icon={Thermometer}>
            <div className="text-center">
              <p className="text-2xl font-bold text-orange-400 mb-2">{data.heatIslandIndex.toFixed(1)}/10</p>
              <p className="text-sm text-slate-400">Urban heat intensity</p>
            </div>
          </GlassCard>
          
          <GlassCard title="Wind Speed" icon={Wind}>
            <div className="text-center">
              <p className="text-2xl font-bold text-cyan-400 mb-2">{data.windSpeed.toFixed(1)} m/s</p>
              <p className="text-sm text-slate-400">Max wind speed</p>
            </div>
          </GlassCard>
        </div>
      )}
    </motion.div>
  );
}

function SourcesModule({ sourcesData, COLORS }) {
  if (!sourcesData) {
    return (
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -20 }}
        className="space-y-6"
      >
        <div className="flex flex-col items-center justify-center h-96 glass rounded-2xl">
          <TrendingUp className="w-16 h-16 text-slate-500 mb-4" />
          <h3 className="text-xl font-semibold text-slate-300 mb-2">Search for a city to view pollution sources</h3>
          <p className="text-slate-500 text-center max-w-md">
            Enter a city name in the search bar to view pollution source attribution data.
          </p>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="space-y-6"
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <GlassCard title="Pollution Source Attribution" icon={TrendingUp}>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={sourcesData.sources}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  outerRadius={100}
                  fill="#8884d8"
                  dataKey="percentage"
                >
                  {sourcesData.sources?.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: '#0f172a', 
                    border: '1px solid #334155',
                    borderRadius: '8px' 
                  }} 
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>

        <div className="space-y-6">
          {sourcesData?.sources?.map((source, index) => (
            <SourceCard 
              key={source.name}
              source={source}
              color={COLORS[index % COLORS.length]}
              icon={getSourceIcon(source.name)}
            />
          ))}
        </div>
      </div>
    </motion.div>
  );
}

function ForecastModule({ forecastData, COLORS }) {
  if (!forecastData) {
    return (
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -20 }}
        className="space-y-6"
      >
        <div className="flex flex-col items-center justify-center h-96 glass rounded-2xl">
          <Activity className="w-16 h-16 text-slate-500 mb-4" />
          <h3 className="text-xl font-semibold text-slate-300 mb-2">Search for a city to view AQI forecast</h3>
          <p className="text-slate-500 text-center max-w-md">
            Enter a city name in the search bar to view air quality forecast data.
          </p>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="space-y-6"
    >
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {forecastData?.forecasts?.map((forecast, index) => (
          <ForecastCard 
            key={forecast.hours}
            forecast={forecast}
            color={COLORS[index % COLORS.length]}
          />
        ))}
      </div>

      <GlassCard title="Forecast Trend" icon={TrendingUp}>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={forecastData.forecasts}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="hours" stroke="#64748b" fontSize={12} tickFormatter={(h) => `${h}h`} />
              <YAxis stroke="#64748b" fontSize={12} />
              <Tooltip 
                contentStyle={{ 
                  backgroundColor: '#0f172a', 
                  border: '1px solid #334155',
                  borderRadius: '8px' 
                }} 
              />
              <Bar dataKey="aqi" radius={[8, 8, 0, 0]}>
                {forecastData.forecasts?.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </GlassCard>
    </motion.div>
  );
}

function HealthModule({ healthData, aqiData }) {
  if (!healthData) {
    return (
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -20 }}
        className="space-y-6"
      >
        <div className="flex flex-col items-center justify-center h-96 glass rounded-2xl">
          <Shield className="w-16 h-16 text-slate-500 mb-4" />
          <h3 className="text-xl font-semibold text-slate-300 mb-2">Search for a city to view health advisory</h3>
          <p className="text-slate-500 text-center max-w-md">
            Enter a city name in the search bar to view health protection recommendations.
          </p>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="space-y-6"
    >
      <GlassCard title="Health Advisory" icon={Shield}>
        <div className="space-y-6">
          <div className="p-6 rounded-xl bg-red-500/10 border border-red-500/30">
            <p className="text-lg">{healthData.advisory}</p>
          </div>

          <div>
            <h4 className="text-lg font-semibold mb-4">Recommendations</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {healthData.recommendations?.map((rec, index) => (
                <div key={index} className="flex items-start gap-3 p-4 glass-light rounded-xl">
                  <AlertTriangle className="w-5 h-5 text-yellow-400 mt-0.5 flex-shrink-0" />
                  <p>{rec}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="p-6 rounded-xl bg-purple-500/10 border border-purple-500/30">
            <h5 className="font-semibold text-purple-400 mb-2">Vulnerable Population Alert</h5>
            <p>{healthData.vulnerable}</p>
          </div>
        </div>
      </GlassCard>
    </motion.div>
  );
}

function InterventionsModule({ interventionsData }) {
  if (!interventionsData) {
    return (
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -20 }}
        className="space-y-6"
      >
        <div className="flex flex-col items-center justify-center h-96 glass rounded-2xl">
          <Lightbulb className="w-16 h-16 text-slate-500 mb-4" />
          <h3 className="text-xl font-semibold text-slate-300 mb-2">Search for a city to view smart interventions</h3>
          <p className="text-slate-500 text-center max-w-md">
            Enter a city name in the search bar to view smart intervention recommendations.
          </p>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="space-y-6"
    >
      <div className="grid gap-6">
        {interventionsData?.interventions?.map((intervention, index) => (
          <InterventionCard key={index} intervention={intervention} index={index} />
        ))}
      </div>
    </motion.div>
  );
}

function ChatModule({ chatMessages, chatInput, setChatInput, handleSendMessage, isChatLoading, chatLanguage, setChatLanguage }) {
  const languages = ['English', 'Bengali', 'Hindi'];

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="h-[calc(100vh-180px)] flex flex-col"
    >
      <div className="glass rounded-2xl flex-1 flex flex-col overflow-hidden">
        <div className="p-4 border-b border-slate-700/50 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center">
              <MessageSquare className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="font-semibold">AirGuard AI Assistant</h3>
              <p className="text-sm text-slate-400">Multilingual Support</p>
            </div>
          </div>
          <select
            value={chatLanguage}
            onChange={(e) => setChatLanguage(e.target.value)}
            className="px-3 py-2 rounded-lg bg-slate-800/50 border border-slate-700/50 text-sm outline-none"
          >
            {languages.map(lang => (
              <option key={lang} value={lang}>{lang}</option>
            ))}
          </select>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {chatMessages.length === 0 && (
            <div className="text-center py-12">
              <MessageSquare className="w-16 h-16 text-slate-600 mx-auto mb-4" />
              <p className="text-slate-400">Ask about air quality, pollution sources, or recommendations!</p>
            </div>
          )}
          
          {chatMessages.map((msg, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div className={`max-w-[80%] p-4 rounded-2xl ${
                msg.role === 'user'
                  ? 'bg-blue-500 text-white rounded-tr-sm'
                  : 'glass rounded-tl-sm'
              }`}>
                <p className="whitespace-pre-wrap">{msg.content}</p>
              </div>
            </motion.div>
          ))}
          
          {isChatLoading && (
            <div className="flex justify-start">
              <div className="glass p-4 rounded-2xl rounded-tl-sm">
                <div className="flex gap-2">
                  <span className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" />
                  <span className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }} />
                  <span className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }} />
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="p-4 border-t border-slate-700/50">
          <div className="flex gap-3">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
              placeholder="Ask AirGuard AI..."
              className="flex-1 px-4 py-3 rounded-xl bg-slate-900/50 border border-slate-700/50 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition-all"
            />
            <button
              onClick={handleSendMessage}
              disabled={isChatLoading}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-blue-500 to-cyan-500 text-white font-semibold hover:shadow-lg hover:shadow-blue-500/25 transition-all disabled:opacity-50"
            >
              Send
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function AnalyticsModule({ aqiData, forecastData, sourcesData, COLORS }) {
  if (!aqiData) {
    return (
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -20 }}
        className="space-y-6"
      >
        <div className="flex flex-col items-center justify-center h-96 glass rounded-2xl">
          <BarChart3 className="w-16 h-16 text-slate-500 mb-4" />
          <h3 className="text-xl font-semibold text-slate-300 mb-2">Search for a city to view analytics</h3>
          <p className="text-slate-500 text-center max-w-md">
            Enter a city name in the search bar to view air quality analytics and trends.
          </p>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="space-y-6"
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <GlassCard title="AQI Historical Trend" icon={TrendingUp}>
          {aqiData && (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={aqiData.historical}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="hour" stroke="#64748b" fontSize={12} />
                  <YAxis stroke="#64748b" fontSize={12} />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: '#0f172a', 
                      border: '1px solid #334155',
                      borderRadius: '8px' 
                    }} 
                  />
                  <Line type="monotone" dataKey="aqi" stroke="#3b82f6" strokeWidth={3} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </GlassCard>

        <GlassCard title="Source Distribution" icon={PieChart}>
          {sourcesData && (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={sourcesData.sources}
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    dataKey="percentage"
                  >
                    {sourcesData.sources?.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Legend />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: '#0f172a', 
                      border: '1px solid #334155',
                      borderRadius: '8px' 
                    }} 
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </GlassCard>

        <GlassCard title="Forecast Projection" icon={BarChart3}>
          {forecastData && (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={forecastData.forecasts}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="hours" stroke="#64748b" fontSize={12} tickFormatter={(h) => `${h}h`} />
                  <YAxis stroke="#64748b" fontSize={12} />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: '#0f172a', 
                      border: '1px solid #334155',
                      borderRadius: '8px' 
                    }} 
                  />
                  <Bar dataKey="aqi" fill="#3b82f6" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </GlassCard>

        <GlassCard title="Pollutant Levels" icon={Activity}>
          {aqiData && (
            <div className="space-y-4">
              {Object.entries(aqiData.pollutants).map(([key, value]) => (
                key !== 'uv_index' && (
                  <div key={key} className="flex items-center gap-4">
                    <span className="w-16 text-sm text-slate-400 uppercase">{key}</span>
                    <div className="flex-1 h-3 bg-slate-800 rounded-full overflow-hidden">
                      <motion.div 
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.min((parseFloat(value) / 200) * 100, 100)}%` }}
                        transition={{ duration: 1 }}
                        className="h-full bg-gradient-to-r from-blue-500 to-cyan-500"
                      />
                    </div>
                    <span className="w-20 text-right font-semibold">
                      {value} {key === 'co' ? 'mg/m³' : 'μg/m³'}
                    </span>
                  </div>
                )
              ))}
            </div>
          )}
        </GlassCard>
      </div>
    </motion.div>
  );
}

function ReportsModule({ generateReport, city, aqiData, healthData }) {
  if (!city) {
    return (
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -20 }}
        className="space-y-6"
      >
        <div className="flex flex-col items-center justify-center h-96 glass rounded-2xl">
          <FileText className="w-16 h-16 text-slate-500 mb-4" />
          <h3 className="text-xl font-semibold text-slate-300 mb-2">Search for a city to generate reports</h3>
          <p className="text-slate-500 text-center max-w-md">
            Enter a city name in the search bar to generate comprehensive air quality reports.
          </p>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="space-y-6"
    >
      <GlassCard title="Generate Report" icon={FileText}>
        <div className="space-y-6">
          <div className="p-6 rounded-xl glass-light">
            <h4 className="font-semibold mb-4">Report Details</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-slate-400">City</p>
                <p className="text-lg font-semibold">{city}</p>
              </div>
              <div>
                <p className="text-sm text-slate-400">Date</p>
                <p className="text-lg font-semibold">{new Date().toLocaleDateString()}</p>
              </div>
              {aqiData && (
                <>
                  <div>
                    <p className="text-sm text-slate-400">Current AQI</p>
                    <p className={`text-lg font-semibold ${aqiData.level?.color}`}>{aqiData.aqi} - {aqiData.level?.label}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-400">PM2.5</p>
                    <p className="text-lg font-semibold">{aqiData.pollutants?.pm25} μg/m³</p>
                  </div>
                </>
              )}
            </div>
          </div>

          <button
            onClick={generateReport}
            className="w-full py-4 rounded-xl bg-gradient-to-r from-blue-500 to-cyan-500 text-white font-semibold text-lg hover:shadow-lg hover:shadow-blue-500/25 transition-all flex items-center justify-center gap-3"
          >
            <Download className="w-6 h-6" />
            Download PDF Report
          </button>
        </div>
      </GlassCard>
    </motion.div>
  );
}

function GlassCard({ title, icon: Icon, children, expandable, isExpanded, onToggle }) {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass rounded-2xl p-6"
    >
      {(title || Icon) && (
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            {Icon && <Icon className="w-6 h-6 text-blue-400" />}
            {title && <h3 className="text-xl font-semibold">{title}</h3>}
          </div>
          {expandable && (
            <button onClick={onToggle} className="p-2 hover:bg-slate-800/50 rounded-lg transition-colors">
              {isExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
            </button>
          )}
        </div>
      )}
      {children}
    </motion.div>
  );
}

function AQICard({ aqiData }) {
  if (!aqiData) return null;

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      className="glass rounded-2xl p-6"
    >
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className={`w-12 h-12 rounded-xl ${aqiData.level?.bg} flex items-center justify-center`}>
            <Wind className={`w-6 h-6 ${aqiData.level?.color}`} />
          </div>
          <div>
            <p className="text-sm text-slate-400">AQI</p>
            <p className={`text-3xl font-bold ${aqiData.level?.color}`}>{aqiData.aqi}</p>
          </div>
        </div>
      </div>
      <div className={`inline-block px-3 py-1 rounded-full text-sm font-semibold ${aqiData.level?.bg} ${aqiData.level?.color}`}>
        {aqiData.level?.label}
      </div>
    </motion.div>
  );
}

function PollutantCard({ icon: Icon, label, value, unit, color }) {
  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: 0.1 }}
      className="glass rounded-2xl p-6"
    >
      <div className="flex items-center gap-3 mb-2">
        <Icon className={`w-6 h-6 ${color}`} />
        <p className="text-sm text-slate-400">{label}</p>
      </div>
      <p className="text-3xl font-bold">
        {value !== undefined ? value : '--'} <span className="text-sm font-normal text-slate-400">{unit}</span>
      </p>
    </motion.div>
  );
}

function QuickStat({ icon: Icon, label, value }) {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass rounded-2xl p-6 text-center"
    >
      <Icon className="w-8 h-8 text-slate-400 mx-auto mb-3" />
      <p className="text-sm text-slate-400 mb-1">{label}</p>
      <p className="text-lg font-semibold">{value}</p>
    </motion.div>
  );
}

function SatelliteMetric({ icon: Icon, label, value, trend, color }) {
  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      className="glass rounded-2xl p-6"
    >
      <div className="flex items-center gap-3 mb-4">
        <Icon className={`w-6 h-6 ${color}`} />
        <p className="text-sm text-slate-400">{label}</p>
      </div>
      <p className={`text-3xl font-bold ${color}`}>{value}</p>
      <p className="text-sm text-slate-400 mt-1">{trend}</p>
    </motion.div>
  );
}

function SourceCard({ source, color, icon: Icon }) {
  return (
    <motion.div 
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      className="glass rounded-2xl p-6"
    >
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl flex items-center justify-center" style={{ backgroundColor: `${color}20` }}>
            <Icon className="w-6 h-6" style={{ color }} />
          </div>
          <div>
            <p className="font-semibold">{source.name}</p>
            <p className="text-sm text-slate-400">Confidence: {(source.confidence * 100).toFixed(0)}%</p>
          </div>
        </div>
        <p className="text-3xl font-bold" style={{ color }}>{source.percentage}%</p>
      </div>
      <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
        <motion.div 
          initial={{ width: 0 }}
          animate={{ width: `${source.percentage}%` }}
          transition={{ duration: 1 }}
          className="h-full rounded-full"
          style={{ backgroundColor: color }}
        />
      </div>
    </motion.div>
  );
}

function ForecastCard({ forecast, color }) {
  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      className="glass rounded-2xl p-6 text-center"
    >
      <p className="text-sm text-slate-400 mb-2">{forecast.hours} Hours</p>
      <p className="text-4xl font-bold mb-2" style={{ color }}>{forecast.aqi}</p>
      {forecast.temperature && (
        <p className="text-sm text-slate-400">Temp: {forecast.temperature}°C</p>
      )}
      <div className="flex items-center justify-center gap-2 text-sm mt-2">
        <span className="text-slate-400">Confidence:</span>
        <span className="font-semibold text-green-400">{(forecast.confidence * 100).toFixed(0)}%</span>
      </div>
    </motion.div>
  );
}

function InterventionCard({ intervention, index }) {
  return (
    <motion.div 
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.1 }}
      className="glass rounded-2xl p-6"
    >
      <div className="flex items-start justify-between gap-6">
        <div className="flex items-start gap-4">
          <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${
            intervention.priority === 'High' ? 'bg-red-500/20' : 
            intervention.priority === 'Medium' ? 'bg-yellow-500/20' : 'bg-green-500/20'
          }`}>
            <Lightbulb className={`w-6 h-6 ${
              intervention.priority === 'High' ? 'text-red-400' : 
              intervention.priority === 'Medium' ? 'text-yellow-400' : 'text-green-400'
            }`} />
          </div>
          <div>
            <h4 className="text-xl font-semibold mb-2">{intervention.action}</h4>
            <p className="text-slate-400">{intervention.rationale}</p>
          </div>
        </div>
        <span className={`px-4 py-2 rounded-lg text-sm font-semibold flex-shrink-0 ${
          intervention.priority === 'High' ? 'bg-red-500/20 text-red-400' : 
          intervention.priority === 'Medium' ? 'bg-yellow-500/20 text-yellow-400' : 
          'bg-green-500/20 text-green-400'
        }`}>
          {intervention.priority}
        </span>
      </div>
    </motion.div>
  );
}

function getSourceIcon(name) {
  const icons = {
    'Traffic': Car,
    'Industry': Factory,
    'Construction': HardHat,
    'Biomass Burning': Flame
  };
  return icons[name] || Activity;
}

export default App;
