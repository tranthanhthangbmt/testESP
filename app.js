/* =====================================================
   IoT ENV-MONITOR Dashboard — Application Logic
   =====================================================
   API: Open-Meteo (Weather + Air Quality)
   Charts: Chart.js
   Auto-refresh: 60-second polling
   ===================================================== */

// ─── Configuration ───────────────────────────────────
const CONFIG = {
  defaultLat: 12.6667,
  defaultLon: 108.0383,
  pollInterval: 60000, // 60 seconds
  maxChartPoints: 20,
  weatherApiBase: 'https://api.open-meteo.com/v1/forecast',
  airQualityApiBase: 'https://air-quality-api.open-meteo.com/v1/air-quality',
};

// ─── State ───────────────────────────────────────────
const state = {
  lat: CONFIG.defaultLat,
  lon: CONFIG.defaultLon,
  pollTimer: null,
  countdownTimer: null,
  countdown: 60,
  tempChart: null,
  uvChart: null,
  history: {
    labels: [],
    temperature: [],
    humidity: [],
    uv: [],
    radiation: [],
  },
};

// ─── DOM References ──────────────────────────────────
const DOM = {};

function cacheDom() {
  DOM.latInput = document.getElementById('input-lat');
  DOM.lonInput = document.getElementById('input-lon');
  DOM.btnFetch = document.getElementById('btn-fetch');
  DOM.statusDot = document.getElementById('status-dot');
  DOM.statusText = document.getElementById('status-text');
  DOM.countdownText = document.getElementById('countdown-text');
  DOM.toast = document.getElementById('toast');

  // Highlight cards
  DOM.tempValue = document.getElementById('val-temp');
  DOM.tempSub = document.getElementById('sub-temp');
  DOM.tempCard = document.getElementById('card-temp');
  DOM.humidityValue = document.getElementById('val-humidity');
  DOM.humiditySub = document.getElementById('sub-humidity');
  DOM.uvValue = document.getElementById('val-uv');
  DOM.uvSub = document.getElementById('sub-uv');
  DOM.uvCard = document.getElementById('card-uv');
  DOM.aqiValue = document.getElementById('val-aqi');
  DOM.aqiSub = document.getElementById('sub-aqi');
  DOM.aqiCard = document.getElementById('card-aqi');

  // Detail params
  DOM.feelsLike = document.getElementById('val-feels-like');
  DOM.dewPoint = document.getElementById('val-dew-point');
  DOM.radiation = document.getElementById('val-radiation');
  DOM.sunshine = document.getElementById('val-sunshine');
  DOM.sunrise = document.getElementById('val-sunrise');
  DOM.sunset = document.getElementById('val-sunset');
  DOM.pressure = document.getElementById('val-pressure');
  DOM.windSpeed = document.getElementById('val-wind-speed');
  DOM.windDir = document.getElementById('val-wind-dir');
  DOM.windGusts = document.getElementById('val-wind-gusts');
  DOM.visibility = document.getElementById('val-visibility');
  DOM.cloud = document.getElementById('val-cloud');
  DOM.pm25 = document.getElementById('val-pm25');
  DOM.pm10 = document.getElementById('val-pm10');
  DOM.rain = document.getElementById('val-rain');
  DOM.soilTemp0 = document.getElementById('val-soil-temp-0');
  DOM.soilMoist0 = document.getElementById('val-soil-moist-0');
  DOM.soilTemp1 = document.getElementById('val-soil-temp-1');
  DOM.soilMoist1 = document.getElementById('val-soil-moist-1');
  DOM.weatherCode = document.getElementById('val-weather-code');
}

// ─── Utility Functions ───────────────────────────────
function fmt(v, decimals = 1) {
  if (v === null || v === undefined || isNaN(v)) return '--';
  return Number(v).toFixed(decimals);
}

function fmtInt(v) {
  if (v === null || v === undefined || isNaN(v)) return '--';
  return Math.round(Number(v));
}

function nowLabel() {
  return new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function showToast(message, type = 'error') {
  DOM.toast.textContent = message;
  DOM.toast.className = 'toast show' + (type === 'success' ? ' success' : '');
  clearTimeout(DOM.toast._tid);
  DOM.toast._tid = setTimeout(() => {
    DOM.toast.classList.remove('show');
  }, 4000);
}

function setStatus(status) {
  DOM.statusDot.className = 'status-dot ' + status;
  if (status === 'online') {
    DOM.statusText.textContent = 'Đã kết nối';
  } else if (status === 'error') {
    DOM.statusText.textContent = 'Lỗi kết nối';
  } else {
    DOM.statusText.textContent = 'Đang tải...';
  }
}

function animateValue(el) {
  el.classList.remove('value-update');
  void el.offsetWidth; // force reflow
  el.classList.add('value-update');
}

function getWindDirection(degrees) {
  if (degrees === null || degrees === undefined) return '--';
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const idx = Math.round(degrees / 45) % 8;
  return `${dirs[idx]} (${fmtInt(degrees)}°)`;
}

function getWeatherDescription(code) {
  const map = {
    0: '☀️ Trời quang',
    1: '🌤️ Ít mây', 2: '⛅ Mây rải rác', 3: '☁️ Nhiều mây',
    45: '🌫️ Sương mù', 48: '🌫️ Sương muối',
    51: '🌦️ Mưa phùn nhẹ', 53: '🌦️ Mưa phùn', 55: '🌧️ Mưa phùn dày',
    61: '🌧️ Mưa nhẹ', 63: '🌧️ Mưa vừa', 65: '🌧️ Mưa to',
    71: '🌨️ Tuyết nhẹ', 73: '🌨️ Tuyết vừa', 75: '❄️ Tuyết dày',
    80: '🌦️ Mưa rào nhẹ', 81: '🌧️ Mưa rào', 82: '⛈️ Mưa rào lớn',
    95: '⛈️ Giông', 96: '⛈️ Giông có mưa đá nhẹ', 99: '⛈️ Giông có mưa đá',
  };
  return map[code] || `🌐 Mã ${code}`;
}

function getTempClass(temp) {
  if (temp === null || temp === undefined) return '';
  if (temp >= 35) return 'temp-hot';
  if (temp >= 25) return 'temp-warm';
  if (temp >= 15) return 'temp-cool';
  return 'temp-cold';
}

function getAqiClass(aqi) {
  if (aqi === null || aqi === undefined) return '';
  if (aqi <= 50) return 'aqi-good';
  if (aqi <= 100) return 'aqi-moderate';
  if (aqi <= 200) return 'aqi-unhealthy';
  return 'aqi-hazardous';
}

function getAqiLabel(aqi) {
  if (aqi === null || aqi === undefined) return 'N/A';
  if (aqi <= 50) return 'Tốt';
  if (aqi <= 100) return 'Trung bình';
  if (aqi <= 150) return 'Kém (nhạy cảm)';
  if (aqi <= 200) return 'Xấu';
  if (aqi <= 300) return 'Rất xấu';
  return 'Nguy hại';
}

function getUvLabel(uv) {
  if (uv === null || uv === undefined) return 'N/A';
  if (uv <= 2) return 'Thấp';
  if (uv <= 5) return 'Trung bình';
  if (uv <= 7) return 'Cao';
  if (uv <= 10) return 'Rất cao';
  return 'Cực cao';
}

// ─── API Calls ───────────────────────────────────────
async function fetchWeatherData(lat, lon) {
  const params = new URLSearchParams({
    latitude: lat,
    longitude: lon,
    current: [
      'temperature_2m', 'relative_humidity_2m', 'apparent_temperature',
      'weather_code', 'cloud_cover', 'pressure_msl',
      'wind_speed_10m', 'wind_direction_10m', 'wind_gusts_10m',
      'dew_point_2m', 'precipitation', 'visibility',
      'shortwave_radiation', 'direct_radiation',
    ].join(','),
    daily: 'sunrise,sunset,uv_index_max',
    hourly: 'soil_temperature_0cm,soil_temperature_6cm,soil_moisture_0_to_1cm,soil_moisture_1_to_3cm',
    timezone: 'auto',
    forecast_days: 1,
  });

  const res = await fetch(`${CONFIG.weatherApiBase}?${params}`);
  if (!res.ok) throw new Error(`Weather API error: ${res.status}`);
  return res.json();
}

async function fetchAirQualityData(lat, lon) {
  const params = new URLSearchParams({
    latitude: lat,
    longitude: lon,
    current: [
      'european_aqi', 'pm2_5', 'pm10', 'uv_index',
    ].join(','),
    timezone: 'auto',
    forecast_days: 1,
  });

  const res = await fetch(`${CONFIG.airQualityApiBase}?${params}`);
  if (!res.ok) throw new Error(`Air Quality API error: ${res.status}`);
  return res.json();
}

// ─── Update UI ───────────────────────────────────────
function updateUI(weather, airQuality) {
  const wc = weather.current;
  const wd = weather.daily;
  const wh = weather.hourly;
  const aq = airQuality.current;

  // Highlight — Temperature
  DOM.tempValue.textContent = fmt(wc.temperature_2m);
  DOM.tempSub.textContent = `Cảm nhận: ${fmt(wc.apparent_temperature)}°C`;
  animateValue(DOM.tempValue);
  // Dynamic temp color
  DOM.tempCard.className = 'highlight-card card-temp ' + getTempClass(wc.temperature_2m);

  // Highlight — Humidity
  DOM.humidityValue.textContent = fmtInt(wc.relative_humidity_2m);
  DOM.humiditySub.textContent = `Điểm sương: ${fmt(wc.dew_point_2m)}°C`;
  animateValue(DOM.humidityValue);

  // Highlight — UV
  const uvVal = aq.uv_index ?? wd.uv_index_max?.[0] ?? null;
  DOM.uvValue.textContent = fmt(uvVal);
  DOM.uvSub.textContent = getUvLabel(uvVal);
  animateValue(DOM.uvValue);

  // Highlight — AQI
  const aqiVal = aq.european_aqi;
  DOM.aqiValue.textContent = fmtInt(aqiVal);
  DOM.aqiSub.textContent = getAqiLabel(aqiVal);
  animateValue(DOM.aqiValue);
  DOM.aqiCard.className = 'highlight-card card-aqi ' + getAqiClass(aqiVal);

  // Detail — Climate
  DOM.feelsLike.textContent = `${fmt(wc.apparent_temperature)} °C`;
  DOM.dewPoint.textContent = `${fmt(wc.dew_point_2m)} °C`;

  // Detail — Light & Radiation
  DOM.radiation.textContent = `${fmt(wc.shortwave_radiation, 0)} W/m²`;
  DOM.sunshine.textContent = `${fmt(wc.direct_radiation, 0)} W/m²`;
  DOM.sunrise.textContent = wd.sunrise?.[0] ? new Date(wd.sunrise[0]).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '--';
  DOM.sunset.textContent = wd.sunset?.[0] ? new Date(wd.sunset[0]).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '--';

  // Detail — Atmosphere & Wind
  DOM.pressure.textContent = `${fmt(wc.pressure_msl, 0)} hPa`;
  DOM.windSpeed.textContent = `${fmt(wc.wind_speed_10m)} km/h`;
  DOM.windDir.textContent = getWindDirection(wc.wind_direction_10m);
  DOM.windGusts.textContent = `${fmt(wc.wind_gusts_10m)} km/h`;
  DOM.visibility.textContent = `${fmt((wc.visibility || 0) / 1000, 1)} km`;
  DOM.cloud.textContent = `${fmtInt(wc.cloud_cover)} %`;

  // Detail — Air Quality & Soil
  DOM.pm25.textContent = `${fmt(aq.pm2_5)} µg/m³`;
  DOM.pm10.textContent = `${fmt(aq.pm10)} µg/m³`;
  DOM.rain.textContent = `${fmt(wc.precipitation)} mm`;

  // Weather code
  DOM.weatherCode.textContent = getWeatherDescription(wc.weather_code);

  // Soil — take current hour index
  const currentHour = new Date().getHours();
  if (wh && wh.soil_temperature_0cm) {
    DOM.soilTemp0.textContent = `${fmt(wh.soil_temperature_0cm[currentHour])} °C`;
    DOM.soilMoist0.textContent = `${fmt(wh.soil_moisture_0_to_1cm?.[currentHour] * 100)} %`;
    DOM.soilTemp1.textContent = `${fmt(wh.soil_temperature_6cm?.[currentHour])} °C`;
    DOM.soilMoist1.textContent = `${fmt(wh.soil_moisture_1_to_3cm?.[currentHour] * 100)} %`;
  }

  // Update charts
  updateCharts(wc.temperature_2m, wc.relative_humidity_2m, uvVal, wc.shortwave_radiation);
}

// ─── Charts ──────────────────────────────────────────
function initCharts() {
  const commonOptions = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: {
        labels: { color: '#94a3b8', font: { family: 'Inter', size: 11 }, boxWidth: 12, padding: 16 },
      },
      tooltip: {
        backgroundColor: 'rgba(17,24,39,0.9)',
        titleFont: { family: 'Inter' },
        bodyFont: { family: 'Inter' },
        borderColor: 'rgba(255,255,255,0.1)',
        borderWidth: 1,
        padding: 10,
        cornerRadius: 8,
      },
    },
    scales: {
      x: {
        ticks: { color: '#64748b', font: { family: 'Inter', size: 10 }, maxTicksLimit: 10 },
        grid: { color: 'rgba(255,255,255,0.04)' },
      },
      y: {
        ticks: { color: '#64748b', font: { family: 'Inter', size: 10 } },
        grid: { color: 'rgba(255,255,255,0.04)' },
      },
    },
  };

  // Temperature & Humidity Line Chart
  const ctxTemp = document.getElementById('chart-temp-humidity').getContext('2d');
  state.tempChart = new Chart(ctxTemp, {
    type: 'line',
    data: {
      labels: [],
      datasets: [
        {
          label: 'Nhiệt độ (°C)',
          data: [],
          borderColor: '#ef4444',
          backgroundColor: 'rgba(239,68,68,0.1)',
          borderWidth: 2.5,
          tension: 0.4,
          fill: true,
          pointRadius: 3,
          pointBackgroundColor: '#ef4444',
          yAxisID: 'y',
        },
        {
          label: 'Độ ẩm (%)',
          data: [],
          borderColor: '#3b82f6',
          backgroundColor: 'rgba(59,130,246,0.08)',
          borderWidth: 2.5,
          tension: 0.4,
          fill: true,
          pointRadius: 3,
          pointBackgroundColor: '#3b82f6',
          yAxisID: 'y1',
        },
      ],
    },
    options: {
      ...commonOptions,
      scales: {
        ...commonOptions.scales,
        y: {
          ...commonOptions.scales.y,
          position: 'left',
          title: { display: true, text: '°C', color: '#ef4444', font: { family: 'Inter', size: 11 } },
        },
        y1: {
          ticks: { color: '#64748b', font: { family: 'Inter', size: 10 } },
          grid: { drawOnChartArea: false },
          position: 'right',
          title: { display: true, text: '%', color: '#3b82f6', font: { family: 'Inter', size: 11 } },
        },
      },
    },
  });

  // UV & Radiation Bar Chart
  const ctxUV = document.getElementById('chart-uv-radiation').getContext('2d');
  state.uvChart = new Chart(ctxUV, {
    type: 'bar',
    data: {
      labels: [],
      datasets: [
        {
          label: 'UV Index',
          data: [],
          backgroundColor: 'rgba(245,158,11,0.6)',
          borderColor: '#f59e0b',
          borderWidth: 1,
          borderRadius: 4,
          yAxisID: 'y',
        },
        {
          label: 'Bức xạ (W/m²)',
          data: [],
          backgroundColor: 'rgba(139,92,246,0.5)',
          borderColor: '#8b5cf6',
          borderWidth: 1,
          borderRadius: 4,
          yAxisID: 'y1',
        },
      ],
    },
    options: {
      ...commonOptions,
      scales: {
        ...commonOptions.scales,
        y: {
          ...commonOptions.scales.y,
          position: 'left',
          title: { display: true, text: 'UV', color: '#f59e0b', font: { family: 'Inter', size: 11 } },
          beginAtZero: true,
        },
        y1: {
          ticks: { color: '#64748b', font: { family: 'Inter', size: 10 } },
          grid: { drawOnChartArea: false },
          position: 'right',
          title: { display: true, text: 'W/m²', color: '#8b5cf6', font: { family: 'Inter', size: 11 } },
          beginAtZero: true,
        },
      },
    },
  });
}

function updateCharts(temp, humidity, uv, radiation) {
  const label = nowLabel();
  const h = state.history;

  h.labels.push(label);
  h.temperature.push(temp);
  h.humidity.push(humidity);
  h.uv.push(uv);
  h.radiation.push(radiation);

  // Limit points
  if (h.labels.length > CONFIG.maxChartPoints) {
    h.labels.shift();
    h.temperature.shift();
    h.humidity.shift();
    h.uv.shift();
    h.radiation.shift();
  }

  // Temp chart
  state.tempChart.data.labels = [...h.labels];
  state.tempChart.data.datasets[0].data = [...h.temperature];
  state.tempChart.data.datasets[1].data = [...h.humidity];
  state.tempChart.update('none');

  // UV chart
  state.uvChart.data.labels = [...h.labels];
  state.uvChart.data.datasets[0].data = [...h.uv];
  state.uvChart.data.datasets[1].data = [...h.radiation];
  state.uvChart.update('none');
}

// ─── Main Fetch Cycle ────────────────────────────────
async function fetchAll() {
  setStatus('');
  try {
    const [weather, airQuality] = await Promise.all([
      fetchWeatherData(state.lat, state.lon),
      fetchAirQualityData(state.lat, state.lon),
    ]);
    updateUI(weather, airQuality);
    setStatus('online');
    showToast('Cập nhật dữ liệu thành công!', 'success');
  } catch (err) {
    console.error('Fetch error:', err);
    setStatus('error');
    showToast('Lỗi tải dữ liệu: ' + err.message);
  }
}

// ─── Countdown Timer ─────────────────────────────────
function startCountdown() {
  state.countdown = 60;
  clearInterval(state.countdownTimer);
  state.countdownTimer = setInterval(() => {
    state.countdown--;
    if (state.countdown <= 0) state.countdown = 60;
    DOM.countdownText.textContent = `Cập nhật sau: ${state.countdown}s`;
  }, 1000);
}

// ─── Polling ─────────────────────────────────────────
function startPolling() {
  clearInterval(state.pollTimer);
  fetchAll();
  startCountdown();
  state.pollTimer = setInterval(() => {
    fetchAll();
    state.countdown = 60;
  }, CONFIG.pollInterval);
}

// ─── Event Handlers ──────────────────────────────────
function onFetchClick() {
  const lat = parseFloat(DOM.latInput.value);
  const lon = parseFloat(DOM.lonInput.value);
  if (isNaN(lat) || isNaN(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
    showToast('Tọa độ không hợp lệ! Lat: -90~90, Lon: -180~180');
    return;
  }
  state.lat = lat;
  state.lon = lon;

  // Clear chart history on location change
  state.history = { labels: [], temperature: [], humidity: [], uv: [], radiation: [] };

  startPolling();
}

// ─── Init ────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  cacheDom();

  DOM.latInput.value = CONFIG.defaultLat;
  DOM.lonInput.value = CONFIG.defaultLon;

  DOM.btnFetch.addEventListener('click', onFetchClick);

  // Allow Enter key on inputs
  DOM.latInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') onFetchClick(); });
  DOM.lonInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') onFetchClick(); });

  initCharts();
  startPolling();
});
