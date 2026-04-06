// ─────────────────────────────────────────
// CONFIG — paste your API key here
// Get it from openweathermap.org → API Keys
// ─────────────────────────────────────────
const API_KEY = '97d34030a0215f786a79f7949fd3211a';
const BASE_URL = 'https://api.openweathermap.org/data/2.5/weather';

// ─────────────────────────────────────────
// STATE
// ─────────────────────────────────────────
let currentTempC = null;  // always store Celsius, convert for display
let currentUnit = 'C';
let recentSearches = JSON.parse(localStorage.getItem('recentCities') || '[]');

// ─────────────────────────────────────────
// FETCH WEATHER BY CITY NAME
//
// This is the core of the app.
// async/await lets us write async code that
// reads like normal top-to-bottom code.
// ─────────────────────────────────────────
async function fetchWeather(city) {
  showSpinner(true);
  hideError();
  hideCard();

  try {
    // Build the URL with query parameters
    // q = city name, units = metric (Celsius), appid = your key
    const url = `${BASE_URL}?q=${encodeURIComponent(city)}&units=metric&appid=${API_KEY}`;

    // fetch() sends an HTTP GET request to the URL
    // await pauses here until the response arrives
    const response = await fetch(url);

    // The API returns status 404 if city not found
    // We must check this BEFORE reading the body
    if (!response.ok) {
      if (response.status === 404) {
        throw new Error(`City "${city}" not found. Check the spelling and try again.`);
      }
      throw new Error('Something went wrong. Please try again.');
    }

    // .json() parses the response body from a string into a JS object
    // await again because this is also async
    const data = await response.json();

    // Pass the data object to our display function
    displayWeather(data);
    saveRecentSearch(city);

  } catch (error) {
    // Any error (network failure, 404, etc.) lands here
    showError(error.message);
  } finally {
    // finally runs no matter what — success OR error
    // Always hide the spinner when done
    showSpinner(false);
  }
}

// ─────────────────────────────────────────
// FETCH WEATHER BY GPS COORDINATES
// Uses the browser's Geolocation API
// ─────────────────────────────────────────
async function fetchWeatherByCoords(lat, lon) {
  showSpinner(true);
  hideError();
  hideCard();

  try {
    const url = `${BASE_URL}?lat=${lat}&lon=${lon}&units=metric&appid=${API_KEY}`;
    const response = await fetch(url);
    if (!response.ok) throw new Error('Could not get weather for your location.');
    const data = await response.json();
    displayWeather(data);
  } catch (error) {
    showError(error.message);
  } finally {
    showSpinner(false);
  }
}

// ─────────────────────────────────────────
// DISPLAY WEATHER
// Takes the raw API data object and updates
// every element on the page
// ─────────────────────────────────────────
function displayWeather(data) {
  // Store the Celsius temperature globally so we can convert later
  currentTempC = data.main.temp;

  // Update city and country
  document.getElementById('cityName').textContent = data.name;
  document.getElementById('country').textContent = data.sys.country;

  // Format current date and time
  const now = new Date();
  document.getElementById('dateTime').textContent = now.toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });

  // Set temperature and colour based on how hot/cold it is
  updateTempDisplay();

  // Description (e.g. "light rain", "clear sky")
  document.getElementById('description').textContent = data.weather[0].description;

  // Weather icon — OpenWeatherMap gives us an icon code
  document.getElementById('weatherIcon').textContent = getWeatherEmoji(data.weather[0].id);

  // Stats
  document.getElementById('feelsLike').textContent  = formatTemp(data.main.feels_like);
  document.getElementById('humidity').textContent   = `${data.main.humidity}%`;
  document.getElementById('wind').textContent       = `${Math.round(data.wind.speed)} m/s`;
  document.getElementById('visibility').textContent = data.visibility
    ? `${(data.visibility / 1000).toFixed(1)} km` : 'N/A';
  document.getElementById('pressure').textContent   = `${data.main.pressure} hPa`;
  document.getElementById('uvIndex').textContent    = '—'; // needs separate API call

  showCard();
}

// ─────────────────────────────────────────
// TEMPERATURE HELPERS
// ─────────────────────────────────────────
function celsiusToFahrenheit(c) {
  return (c * 9/5) + 32;
}

function formatTemp(celsius) {
  if (currentUnit === 'C') {
    return `${Math.round(celsius)}°C`;
  } else {
    return `${Math.round(celsiusToFahrenheit(celsius))}°F`;
  }
}

function updateTempDisplay() {
  if (currentTempC === null) return;

  const tempEl = document.getElementById('temp');
  const displayTemp = currentUnit === 'C'
    ? Math.round(currentTempC)
    : Math.round(celsiusToFahrenheit(currentTempC));

  tempEl.textContent = `${displayTemp}°${currentUnit}`;

  // Colour the temperature based on how warm it is (always in Celsius)
  tempEl.classList.remove('hot', 'mild', 'cold');
  if (currentTempC >= 28)      tempEl.classList.add('hot');
  else if (currentTempC >= 15) tempEl.classList.add('mild');
  else                         tempEl.classList.add('cold');

  // Also update feels like
  if (document.getElementById('feelsLike').textContent !== '—') {
    const rawFeelsLike = parseFloat(
      document.getElementById('feelsLike').textContent
    );
  }
}

// ─────────────────────────────────────────
// WEATHER EMOJI
// Maps OpenWeatherMap condition codes to emoji
// Full code list: openweathermap.org/weather-conditions
// ─────────────────────────────────────────
function getWeatherEmoji(code) {
  if (code >= 200 && code < 300) return '⛈️';   // thunderstorm
  if (code >= 300 && code < 400) return '🌦️';   // drizzle
  if (code >= 500 && code < 600) return '🌧️';   // rain
  if (code >= 600 && code < 700) return '❄️';   // snow
  if (code >= 700 && code < 800) return '🌫️';   // atmosphere (fog etc)
  if (code === 800)              return '☀️';   // clear
  if (code === 801)              return '🌤️';   // few clouds
  if (code === 802)              return '⛅';   // scattered clouds
  if (code >= 803)               return '☁️';   // overcast
  return '🌡️';
}

// ─────────────────────────────────────────
// RECENT SEARCHES
// ─────────────────────────────────────────
function saveRecentSearch(city) {
  // Capitalise first letter for consistency
  const formatted = city.charAt(0).toUpperCase() + city.slice(1).toLowerCase();

  // Remove if already exists (avoid duplicates)
  recentSearches = recentSearches.filter(c => c.toLowerCase() !== city.toLowerCase());

  // Add to front of array
  recentSearches.unshift(formatted);

  // Keep only the last 6
  recentSearches = recentSearches.slice(0, 6);

  localStorage.setItem('recentCities', JSON.stringify(recentSearches));
  renderRecentSearches();
}

function renderRecentSearches() {
  const list = document.getElementById('recentList');
  const section = document.getElementById('recentSection');

  if (recentSearches.length === 0) {
    section.style.display = 'none';
    return;
  }

  section.style.display = 'block';
  list.innerHTML = recentSearches.map(city => `
    <button class="recent-chip" onclick="searchCity('${city}')">${city}</button>
  `).join('');
}

function searchCity(city) {
  document.getElementById('cityInput').value = city;
  fetchWeather(city);
}

// ─────────────────────────────────────────
// UI HELPERS — show/hide elements
// ─────────────────────────────────────────
function showSpinner(show) {
  document.getElementById('spinner').classList.toggle('visible', show);
}
function showCard() {
  document.getElementById('weatherCard').classList.add('visible');
}
function hideCard() {
  document.getElementById('weatherCard').classList.remove('visible');
}
function showError(msg) {
  document.getElementById('errorMsg').textContent = msg;
}
function hideError() {
  document.getElementById('errorMsg').textContent = '';
}

// ─────────────────────────────────────────
// EVENT LISTENERS
// ─────────────────────────────────────────

// Search button
document.getElementById('searchBtn').addEventListener('click', () => {
  const city = document.getElementById('cityInput').value.trim();
  if (city) fetchWeather(city);
});

// Press Enter to search
document.getElementById('cityInput').addEventListener('keydown', e => {
  if (e.key === 'Enter') {
    const city = e.target.value.trim();
    if (city) fetchWeather(city);
  }
});

// GPS location button
document.getElementById('locationBtn').addEventListener('click', () => {
  if (!navigator.geolocation) {
    showError('Geolocation is not supported by your browser.');
    return;
  }
  // Browser asks user for permission, then calls our callback with coords
  navigator.geolocation.getCurrentPosition(
    position => fetchWeatherByCoords(
      position.coords.latitude,
      position.coords.longitude
    ),
    () => showError('Location access denied. Please search manually.')
  );
});

// °C / °F toggle
document.getElementById('celsiusBtn').addEventListener('click', () => {
  currentUnit = 'C';
  document.getElementById('celsiusBtn').classList.add('active');
  document.getElementById('fahrenheitBtn').classList.remove('active');
  updateTempDisplay();
});

document.getElementById('fahrenheitBtn').addEventListener('click', () => {
  currentUnit = 'F';
  document.getElementById('fahrenheitBtn').classList.add('active');
  document.getElementById('celsiusBtn').classList.remove('active');
  updateTempDisplay();
});

// Dark mode
const themeBtn = document.getElementById('themeBtn');
if (localStorage.getItem('theme') === 'dark') {
  document.documentElement.setAttribute('data-theme', 'dark');
  themeBtn.textContent = 'Light';
}
themeBtn.addEventListener('click', () => {
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  document.documentElement.setAttribute('data-theme', isDark ? 'light' : 'dark');
  themeBtn.textContent = isDark ? 'Dark' : 'Light';
  localStorage.setItem('theme', isDark ? 'light' : 'dark');
});

// ─────────────────────────────────────────
// INIT — load recent searches on page load
// and auto-load last searched city if any
// ─────────────────────────────────────────
renderRecentSearches();
if (recentSearches.length > 0) {
  fetchWeather(recentSearches[0]);
}