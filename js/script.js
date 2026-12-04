const searchForm = document.getElementById("searchForm");
const cityInput = document.getElementById("cityInput");
const searchResults = document.getElementById("searchResults");
const message = document.getElementById("message");
const searchButton = searchForm.querySelector("button");
const currentWeather = document.getElementById("currentWeather");
const forecast = document.getElementById("forecast");
const CACHE_DURATION = 30 * 60 * 1000;
const WEATHER_CACHE_PREFIX = "weather_";
const recentCities = document.getElementById("recentCities");
// بازیابی واحد دمای انتخاب‌شده از LocalStorage
let temperatureUnit = localStorage.getItem("temperatureUnit") || "C";
// نگهداری آخرین شهر و اطلاعات آب‌وهوا
let selectedCityData = null;
let selectedWeatherData = null;
const unitToggle = document.getElementById("unitToggle");

async function searchCity(cityName) {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cityName)}&count=5&language=fa`;
    // const url = "data/search.json";
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error("HTTP Error: " + response.status);
    }
    const data = await response.json();
    return data.results || [];

}


// دریافت اطلاعات آب‌وهوا از API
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
    // const url = "data/forecast.json";
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`Weather API Error: ${response.status}`);
    }
    const data = await response.json();

    return data;
}

// نمایش فهرست شهرهای پیدا شده در نتایج جست‌وجو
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


// انتخاب شهر و دریافت اطلاعات آب‌وهوا
async function selectCity(city) {
    searchResults.innerHTML = "";
    saveRecentCity(city);
    displayRecentCities();
    message.textContent = "در حال دریافت اطلاعات هوا...";
    const cityKey = `${city.name}_${city.latitude}_${city.longitude}`.toLowerCase();

    try {
        // مرحله اول: بررسی حافظه موقت
        let weather = getWeatherFromCache(cityKey);
        if (weather) {
            console.log("Weather loaded from LocalStorage");

        } else {
            // مرحله دوم: تلاش برای دریافت اطلاعات از API
            try {
                weather = await getWeather(
                    city.latitude,
                    city.longitude
                );
                saveWeatherToCache(cityKey, weather);

            } catch (apiError) {
                console.error("API Error:", apiError);
                weather = getStaleWeatherFromCache(cityKey);

                if (weather) {
                    message.textContent =
                        "اتصال برقرار نشد؛ اطلاعات قدیمی نمایش داده می‌شود.";
                } else {
                    //  دریافت اطلاعات از فایل جایگزین
                    weather = await getFallbackWeather(city);
                    if (weather) {
                        message.textContent =
                            "سرویس در دسترس نیست؛ اطلاعات ذخیره‌شده نمایش داده می‌شود.";
                    }
                }
            }
        }
        if (!weather) {
            throw new Error("No weather data available");
        }

        selectedCityData = city;
        selectedWeatherData = weather;
        displayCurrentWeather(city, weather);
        displayForecast(weather);
        if (message.textContent === "در حال دریافت اطلاعات هوا...") {
            message.textContent = "";
        }

    } catch (error) {
        console.error("Weather Error:", error);
        message.textContent = "اطلاعات آب‌وهوا در دسترس نیست. لطفاً بعداً تلاش کنید.";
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

// تبدیل کد وضعیت آب‌وهوا به توضیحات متنی فارسی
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

// نمایش وضعیت آب‌وهوای فعلی
function displayCurrentWeather(city, weather) {

    const current = weather.current;
    document.getElementById("cityName").textContent =
        `${city.name}، ${city.country || ""}`;

    document.getElementById("currentTemp").textContent =
        `${convertTemperature(current.temperature_2m)}°${temperatureUnit}`;

    document.getElementById("weatherDescription").textContent =
        getWeatherDescription(current.weather_code);

    document.getElementById("feelsLike").textContent =
        `${convertTemperature(current.apparent_temperature)}°${temperatureUnit}`;

    document.getElementById("humidity").textContent =
        `${current.relative_humidity_2m}%`;

    document.getElementById("windSpeed").textContent =
        `${current.wind_speed_10m} km/h`;

    unitToggle.textContent =
        temperatureUnit === "C"
            ? "تغییر به °F"
            : "تغییر به °C";

    currentWeather.hidden = false;
}

// نمایش پیش‌بینی وضعیت آب‌وهوا برای هفت روز آینده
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
        const maxTemp = convertTemperature(
            daily.temperature_2m_max[i]
        );
        const minTemp = convertTemperature(
            daily.temperature_2m_min[i]
        );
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

// دریافت اطلاعات معتبر از حافظه موقت
function getWeatherFromCache(cityKey) {
    const cachedData = localStorage.getItem(
        WEATHER_CACHE_PREFIX + cityKey
    );
    if (!cachedData) return null;
    try {
        const parsedData = JSON.parse(cachedData);
        const age = Date.now() - parsedData.timestamp;
        if (age > CACHE_DURATION) {
            return null;
        }
        return parsedData.weather;

    } catch (error) {
        console.error("Cache Error:", error);
        return null;
    }
}

// دریافت اطلاعات قدیمی ذخیره‌شده برای استفاده هنگام قطعی سرویس
function getStaleWeatherFromCache(cityKey) {
    const cachedData = localStorage.getItem(
        WEATHER_CACHE_PREFIX + cityKey
    );
    if (!cachedData) return null;
    try {
        const parsedData = JSON.parse(cachedData);
        return parsedData.weather;

    } catch (error) {
        console.error("Stale Cache Error:", error);
        return null;
    }
}

// دریافت اطلاعات جایگزین از فایل JSON
async function getFallbackWeather(city) {
    const response = await fetch("data/forecast.json");
    if (!response.ok) {
        throw new Error("Fallback file not found");
    }
    const data = await response.json();
    const sameCity =
        data.city.name === city.name &&
        Math.abs(data.city.latitude - city.latitude) < 0.01 &&
        Math.abs(data.city.longitude - city.longitude) < 0.01;

    if (!sameCity || !data.weather?.current || !data.weather?.daily) {
        return null;
    }
    return data.weather;
}

// ذخیره شهرهای اخیر در LocalStorage
function saveRecentCity(city) {
    let cities = [];

    try {
        cities = JSON.parse(
            localStorage.getItem("recentCities")
        ) || [];
    } catch (error) {
        console.error("Recent Cities Error:", error);
    }
    cities = cities.filter(item =>
        item.latitude !== city.latitude ||
        item.longitude !== city.longitude
    );
    cities.unshift({
        name: city.name,
        country: city.country,
        latitude: city.latitude,
        longitude: city.longitude
    });
    cities = cities.slice(0, 5);

    localStorage.setItem(
        "recentCities",
        JSON.stringify(cities)
    );
}

// نمایش دکمه‌های شهرهای اخیر
function displayRecentCities() {
    recentCities.innerHTML = "";
    let cities = [];
    try {
        cities = JSON.parse(
            localStorage.getItem("recentCities")
        ) || [];
    } catch (error) {
        console.error("Recent Cities Error:", error);
    }

    cities.forEach(city => {
        const button = document.createElement("button");
        button.className = "recent-city-button";
        button.textContent = city.name;
        button.addEventListener("click", () => {selectCity(city);});
        recentCities.appendChild(button);
    });
}

// تبدیل دما بر اساس واحد انتخاب‌شده
function convertTemperature(celsius) {
    if (temperatureUnit === "F") {
        return Math.round((celsius * 9 / 5) + 32);
    }
    return Math.round(celsius);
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


displayRecentCities();

// تغییر واحد دما بدون ارسال درخواست جدید به API
unitToggle.addEventListener("click", function () {

    temperatureUnit = temperatureUnit === "C" ? "F" : "C";
    localStorage.setItem("temperatureUnit", temperatureUnit);
    if (selectedCityData && selectedWeatherData) {
        displayCurrentWeather(
            selectedCityData,
            selectedWeatherData
        );
        displayForecast(selectedWeatherData);
    }
});


