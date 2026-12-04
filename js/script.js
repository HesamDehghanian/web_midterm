const searchForm = document.getElementById("searchForm");
const cityInput = document.getElementById("cityInput");
const searchResults = document.getElementById("searchResults");
const message = document.getElementById("message");
const searchButton = searchForm.querySelector("button");
const currentWeather = document.getElementById("currentWeather");
const forecast = document.getElementById("forecast");
const CACHE_DURATION = 30 * 60 * 1000;
const WEATHER_CACHE_PREFIX = "weather_";

async function searchCity(cityName) {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cityName)}&count=5&language=fa`;
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error("HTTP Error: " + response.status);
    }
    const data = await response.json();
    return data.results || [];

}


async function getWeather(latitude, longitude) {

    const params = new URLSearchParams({
        latitude: latitude,
        longitude: longitude,
        current: "temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,is_day",
        daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
        timezone: "auto",
        forecast_days: "7"
    });

    const url = `https://api.open-meteo.com/v1/forecast?${params}`;

    try {
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error("HTTP Error: " + response.status);
        }
        const data = await response.json();
        console.log("Weather Data:", data);
        return data;

    } catch (error) {
        console.error("Weather Error:", error);
    }
}


function displayCities(cities) {

    searchResults.innerHTML = "";
    cities.forEach((city, index) => {
        const button = document.createElement("button");
        button.className = "city-option";
        button.textContent =
            `${city.name} - ${city.country || ""}`;

        button.addEventListener("click", () => {
            selectCity(city);
        });
        searchResults.appendChild(button);
    });

}


// دریافت آب‌وهوا از حافظه یا API و نمایش آن
async function selectCity(city) {
    searchResults.innerHTML = "";
    message.textContent = "در حال دریافت اطلاعات هوا...";

    try {
        const cityKey = city.name.toLowerCase();
        let weather = getWeatherFromCache(cityKey);

        if (weather) {
            console.log("Weather loaded from LocalStorage");
        } else {
            console.log("Fetching weather from API");

            weather = await getWeather(city.latitude, city.longitude);
            if (!weather) {
                throw new Error("Weather data unavailable");
            }
            saveWeatherToCache(cityKey, weather);
        }
        displayCurrentWeather(city, weather);
        displayForecast(weather);
        message.textContent = "";

    } catch (error) {
        console.error(error);
        message.textContent = "دریافت اطلاعات آب‌وهوا با مشکل مواجه شد.";
    }
}


searchForm.addEventListener("submit", async function(event) {

    event.preventDefault();
    const cityName = cityInput.value.trim();

    if (!cityName) {
        message.textContent = "لطفاً نام شهر را وارد کنید.";
        return;
    }
    searchResults.innerHTML = "";
    message.textContent = "در حال جست‌وجوی شهر...";
    searchButton.disabled = true;

    try {
        const cities = await searchCity(cityName);
        if (cities.length === 0) {
            message.textContent = "شهری با این نام پیدا نشد.";
            return;
        }
        message.textContent = "یک شهر را انتخاب کنید:";
        displayCities(cities);

    } catch (error) {
        console.error(error);
        message.textContent = "ارتباط با سرویس جست‌وجو برقرار نشد.";

    } finally {
        searchButton.disabled = false;
    }

});

function getWeatherDescription(code) {
    const weatherCodes = {
        0: "آسمان صاف",
        1: "عمدتاً صاف",
        2: "نیمه‌ابری",
        3: "ابری",
        45: "مه",
        48: "مه یخ‌زده",
        51: "نم‌نم باران",
        53: "نم‌نم باران",
        55: "نم‌نم باران شدید",
        56: "باران یخ‌زده",
        57: "باران یخ‌زده شدید",
        61: "باران خفیف",
        63: "باران",
        65: "باران شدید",
        66: "باران یخ‌زده",
        67: "باران یخ‌زده شدید",
        71: "برف خفیف",
        73: "برف",
        75: "برف شدید",
        77: "دانه‌های برف",
        80: "رگبار خفیف",
        81: "رگبار",
        82: "رگبار شدید",
        85: "رگبار برف خفیف",
        86: "رگبار برف شدید",
        95: "رعدوبرق",
        96: "رعدوبرق همراه تگرگ",
        99: "رعدوبرق و تگرگ شدید"
    };

    return weatherCodes[code] || "وضعیت نامشخص";
}

function displayCurrentWeather(city, weather) {
    const current = weather.current;

    document.getElementById("cityName").textContent =
        `${city.name}، ${city.country || ""}`;

    document.getElementById("currentTemp").textContent =
        `${Math.round(current.temperature_2m)}°`;

    document.getElementById("weatherDescription").textContent =
        getWeatherDescription(current.weather_code);

    document.getElementById("feelsLike").textContent =
        `${Math.round(current.apparent_temperature)}°`;

    document.getElementById("humidity").textContent =
        `${current.relative_humidity_2m}%`;

    document.getElementById("windSpeed").textContent =
        `${current.wind_speed_10m} km/h`;

    currentWeather.hidden = false;
}

function displayForecast(weather) {
    const daily = weather.daily;

    const forecastContainer =
        document.getElementById("forecastContainer");

    forecastContainer.innerHTML = "";

    for (let i = 0; i < daily.time.length; i++) {
        const date = new Date(daily.time[i]);

        const dayName = date.toLocaleDateString("fa-IR", {
            weekday: "long"
        });

        const description = getWeatherDescription(daily.weather_code[i]);

        const maxTemp = Math.round(daily.temperature_2m_max[i]);

        const minTemp = Math.round(daily.temperature_2m_min[i]);

        const rainProbability = daily.precipitation_probability_max[i];

        const card = document.createElement("div");
        card.className = "forecast-card";

        card.innerHTML = `
            <h3>${dayName}</h3>
            <p>${description}</p>
            <p>بیشینه: ${maxTemp}°</p>
            <p>کمینه: ${minTemp}°</p>
            <p>احتمال بارش: ${rainProbability ?? "نامشخص"}٪</p>
        `;

        forecastContainer.appendChild(card);
    }

    forecast.hidden = false;
}

// ذخیره اطلاعات آب‌وهوا در LocalStorage
function saveWeatherToCache(cityKey, weather) {
    const cacheData = {
        weather: weather,
        timestamp: Date.now()
    };
    localStorage.setItem(
        WEATHER_CACHE_PREFIX + cityKey,
        JSON.stringify(cacheData)
    );
}

// خواندن اطلاعات آب‌وهوا از LocalStorage
function getWeatherFromCache(cityKey) {
    const cachedData = localStorage.getItem(
        WEATHER_CACHE_PREFIX + cityKey
    );
    if (!cachedData) {
        return null;
    }
    try {
        const parsedData = JSON.parse(cachedData);
        const age = Date.now() - parsedData.timestamp;

        if (age > CACHE_DURATION) {
            localStorage.removeItem(
                WEATHER_CACHE_PREFIX + cityKey
            );
            return null;
        }
        return parsedData.weather;

    } catch (error) {
        console.error("Cache Error:", error);
        return null;
    }
}

async function main() {

    const cities = await searchCity("تبریز");
    if (!cities) {
        return;
    }

    const selectedCity = cities[0];
    console.log("Selected City:", selectedCity.name);

    const latitude = selectedCity.latitude;
    const longitude = selectedCity.longitude;

    const weather = await getWeather(latitude, longitude);
    if (!weather) {
        return;
    }
    console.log("Current Temperature:",
        weather.current.temperature_2m);

    console.log("Humidity:",
        weather.current.relative_humidity_2m);

    console.log("7-Day Forecast:",
        weather.daily);

}


