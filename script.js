const DEFAULT_CITY = 'Buenos Aires';
const GEO_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const WX_URL = 'https://api.open-meteo.com/v1/forecast';
const DAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

const WMO = {
    0: { icon: 'wb_sunny', color: '#fbbf24', desc: 'Cielo despejado' },
    1: { icon: 'partly_cloudy_day', color: '#fbbf24', desc: 'Mayormente despejado' },
    2: { icon: 'partly_cloudy_day', color: '#85adff', desc: 'Parcialmente nublado' },
    3: { icon: 'cloud', color: '#a6abb9', desc: 'Nublado' },
    45: { icon: 'foggy', color: '#a6abb9', desc: 'Niebla' },
    48: { icon: 'foggy', color: '#a6abb9', desc: 'Niebla con escarcha' },
    51: { icon: 'water', color: '#60a5fa', desc: 'Llovizna ligera' },
    53: { icon: 'water', color: '#60a5fa', desc: 'Llovizna moderada' },
    55: { icon: 'water', color: '#60a5fa', desc: 'Llovizna intensa' },
    61: { icon: 'rainy', color: '#60a5fa', desc: 'Lluvia ligera' },
    63: { icon: 'rainy', color: '#60a5fa', desc: 'Lluvia moderada' },
    65: { icon: 'rainy', color: '#60a5fa', desc: 'Lluvia intensa' },
    71: { icon: 'weather_snowy', color: '#e1e5f4', desc: 'Nevada ligera' },
    73: { icon: 'weather_snowy', color: '#e1e5f4', desc: 'Nevada moderada' },
    75: { icon: 'weather_snowy', color: '#e1e5f4', desc: 'Nevada intensa' },
    77: { icon: 'ac_unit', color: '#e1e5f4', desc: 'Granizo fino' },
    80: { icon: 'rainy', color: '#60a5fa', desc: 'Chubascos ligeros' },
    81: { icon: 'rainy', color: '#60a5fa', desc: 'Chubascos moderados' },
    82: { icon: 'rainy', color: '#60a5fa', desc: 'Chubascos fuertes' },
    85: { icon: 'weather_snowy', color: '#e1e5f4', desc: 'Chubascos de nieve' },
    86: { icon: 'weather_snowy', color: '#e1e5f4', desc: 'Chubascos de nieve fuertes' },
    95: { icon: 'thunderstorm', color: '#00e3fd', desc: 'Tormenta eléctrica' },
    96: { icon: 'thunderstorm', color: '#00e3fd', desc: 'Tormenta con granizo' },
    99: { icon: 'thunderstorm', color: '#00e3fd', desc: 'Tormenta con granizo intenso' },
};

function getWMO(code) {
    return WMO[code] || WMO[Math.floor(code / 10) * 10] || { icon: 'cloud', color: '#a6abb9', desc: 'Desconocido' };
}

function showState(s) {
    document.getElementById('state-loading').classList.toggle('hidden', s !== 'loading');
    document.getElementById('state-error').classList.toggle('hidden', s !== 'error');
    document.getElementById('dash-content').classList.toggle('hidden', s !== 'content');
}

function showError(title, msg) {
    document.getElementById('error-title').textContent = title;
    document.getElementById('error-msg').textContent = msg;
    showState('error');
}

function fmtTime(isoStr) {
    if (!isoStr) return '—';
    const d = new Date(isoStr);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function uvLabel(v) {
    if (v <= 2) return '(Bajo)';
    if (v <= 5) return '(Mod.)';
    if (v <= 7) return '(Alto)';
    if (v <= 10) return '(Muy Alto)';
    return '(Extremo)';
}

function visLabel(meters) {
    if (meters >= 10000) return 'Excelente';
    if (meters >= 5000) return 'Buena';
    if (meters >= 1000) return 'Moderada';
    return 'Baja densidad de niebla';
}

function setIcon(el, icon, color) {
    el.textContent = icon;
    el.style.color = color;
}

function renderForecast(daily) {
    const { time, temperature_2m_max, temperature_2m_min, weather_code } = daily;
    const grid = document.getElementById('forecast-grid');
    grid.innerHTML = time.slice(0, 6).map((dateStr, i) => {
        const day = i === 0 ? 'Hoy' : DAYS[new Date(dateStr + 'T12:00').getDay()];
        const info = getWMO(weather_code[i]);
        return `
      <div class="fc-card ${i === 0 ? 'fc-today' : ''}">
        <span class="fc-day">${day}</span>
        <span class="material-symbols-outlined fc-icon" style="color:${info.color};font-variation-settings:'FILL' 1">${info.icon}</span>
        <div class="fc-temps">
          <span class="fc-max">${Math.round(temperature_2m_max[i])}°</span>
          <span class="fc-min">${Math.round(temperature_2m_min[i])}°</span>
        </div>
      </div>`;
    }).join('');
}

async function fetchWeather(city) {
    showState('loading');

    try {
        const geoRes = await fetch(`${GEO_URL}?name=${encodeURIComponent(city)}&count=1&language=es&format=json`);
        if (!geoRes.ok) { showError('Error de red', 'No se pudo conectar con el servicio de geolocalización.'); return; }

        const geoData = await geoRes.json();
        if (!geoData.results?.length) {
            showError(`"${city}" no encontrado`, 'Verificá el nombre de la ciudad e intentá de nuevo.');
            return;
        }

        const { latitude, longitude, name, country, timezone } = geoData.results[0];

        const params = new URLSearchParams({
            latitude, longitude,
            current: 'temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,surface_pressure,visibility,uv_index',
            daily: 'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset',
            timezone: timezone || 'auto',
            forecast_days: 6,
            wind_speed_unit: 'kmh',
        });

        const wxRes = await fetch(`${WX_URL}?${params}`);
        if (!wxRes.ok) { showError('Error del servicio', 'No se pudieron obtener los datos del clima.'); return; }

        const wx = await wxRes.json();
        const c = wx.current;
        const d = wx.daily;

        const info = getWMO(c.weather_code);
        const now = new Date();
        const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        const visM = c.visibility ?? 0;
        const visKm = visM >= 1000 ? `${(visM / 1000).toFixed(1)} km` : `${visM} m`;

        document.getElementById('topbar-city').textContent = name;
        document.getElementById('condition-text').textContent = info.desc;
        document.getElementById('temp-big').textContent = `${Math.round(c.temperature_2m)}°C`;
        document.getElementById('feels-like-text').textContent = `Sensación ${Math.round(c.apparent_temperature)}°C`;
        document.getElementById('local-time-text').textContent = `Local: ${timeStr}`;
        document.getElementById('humidity').textContent = `${c.relative_humidity_2m}%`;
        document.getElementById('wind').textContent = `${Math.round(c.wind_speed_10m)} km/h`;
        document.getElementById('pressure').textContent = `${Math.round(c.surface_pressure)} hPa`;
        document.getElementById('uv').textContent = c.uv_index != null ? `${c.uv_index.toFixed(1)} ${uvLabel(c.uv_index)}` : '—';
        document.getElementById('visibility').textContent = visKm;
        document.getElementById('visibility-label').textContent = visLabel(visM);
        document.getElementById('sunrise').textContent = fmtTime(d.sunrise[0]);
        document.getElementById('sunset').textContent = fmtTime(d.sunset[0]);

        const smallIcon = document.getElementById('condition-icon-sm');
        const bgIcon = document.getElementById('temp-card-bg-icon');
        setIcon(smallIcon, info.icon, info.color);
        setIcon(bgIcon, info.icon, 'rgba(255,255,255,0.05)');

        renderForecast(d);
        showState('content');

    } catch {
        showError('Sin conexión', 'Verificá tu conexión a internet e intentá de nuevo.');
    }
}

document.getElementById('search-form').addEventListener('submit', e => {
    e.preventDefault();
    const val = document.getElementById('search-input').value.trim();
    if (val) { fetchWeather(val); document.getElementById('search-input').blur(); }
});

fetchWeather(DEFAULT_CITY);
