// ============ CẤU HÌNH ============
const GEO_API = 'https://geocoding-api.open-meteo.com/v1/search';
const WEATHER_API = 'https://api.open-meteo.com/v1/forecast';

// Mã WMO → icon + mô tả tiếng Việt
const WMO_MAP = {
    0: { icon: '☀️', desc: 'Trời quang' },
    1: { icon: '🌤️', desc: 'Ít mây' },
    2: { icon: '⛅', desc: 'Có mây' },
    3: { icon: '☁️', desc: 'Nhiều mây' },
    45: { icon: '🌫️', desc: 'Sương mù' },
    48: { icon: '🌫️', desc: 'Sương mù dày' },
    51: { icon: '🌦️', desc: 'Mưa phùn nhẹ' },
    53: { icon: '🌦️', desc: 'Mưa phùn' },
    55: { icon: '🌧️', desc: 'Mưa phùn nặng' },
    61: { icon: '🌧️', desc: 'Mưa nhẹ' },
    63: { icon: '🌧️', desc: 'Mưa vừa' },
    65: { icon: '🌧️', desc: 'Mưa to' },
    71: { icon: '❄️', desc: 'Tuyết nhẹ' },
    73: { icon: '❄️', desc: 'Tuyết vừa' },
    75: { icon: '❄️', desc: 'Tuyết dày' },
    80: { icon: '🌦️', desc: 'Mưa rào nhẹ' },
    81: { icon: '🌧️', desc: 'Mưa rào' },
    82: { icon: '⛈️', desc: 'Mưa rào mạnh' },
    95: { icon: '⛈️', desc: 'Giông bão' },
    96: { icon: '⛈️', desc: 'Giông kèm mưa đá' },
    99: { icon: '⛈️', desc: 'Giông mưa đá mạnh' },
};

function getWeatherInfo(code) {
    return WMO_MAP[code] || { icon: '🌡️', desc: 'Không xác định' };
}

// ============ DOM ============
const cityInput = document.getElementById('cityInput');
const searchBtn = document.getElementById('searchBtn');
const locateBtn = document.getElementById('locateBtn');
const suggestionsEl = document.getElementById('suggestions');
const weatherCard = document.getElementById('weatherCard');
const statusMessage = document.getElementById('statusMessage');
const cityNameEl = document.getElementById('cityName');
const weatherIconEl = document.getElementById('weatherIcon');
const temperatureEl = document.getElementById('temperature');
const descriptionEl = document.getElementById('description');
const humidityEl = document.getElementById('humidity');
const windEl = document.getElementById('wind');
const feelsLikeEl = document.getElementById('feelsLike');
const precipitationEl = document.getElementById('precipitation');
const forecastGrid = document.getElementById('forecastGrid');

// Chat
const chatToggle = document.getElementById('chatToggle');
const chatWindow = document.getElementById('chatWindow');
const chatClose = document.getElementById('chatClose');
const chatMessages = document.getElementById('chatMessages');
const chatInput = document.getElementById('chatInput');
const chatSend = document.getElementById('chatSend');

// Lưu dữ liệu thời tiết hiện tại cho chatbot
let currentWeatherData = null;

// ============ TIỆN ÍCH ============
function showStatus(msg, isError = false) {
    statusMessage.textContent = msg;
    statusMessage.className = 'status-message' + (isError ? ' error' : '');
}

function clearStatus() {
    statusMessage.textContent = '';
    statusMessage.className = 'status-message';
}

function getDayName(dateStr) {
    const days = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
    return days[new Date(dateStr).getDay()];
}

// ============ GEOCODING ============
async function searchCity(query) {
    if (!query.trim()) return [];
    try {
        const res = await fetch(`${GEO_API}?name=${encodeURIComponent(query)}&count=5&language=vi&format=json`);
        const data = await res.json();
        return data.results || [];
    } catch {
        return [];
    }
}

// Gợi ý khi gõ
let debounceTimer;
cityInput.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    const q = cityInput.value.trim();
    if (q.length < 2) {
        suggestionsEl.innerHTML = '';
        return;
    }
    debounceTimer = setTimeout(async () => {
        const results = await searchCity(q);
        suggestionsEl.innerHTML = results.map(r => 
            `<div class="suggestion-item" data-lat="${r.latitude}" data-lon="${r.longitude}" data-name="${r.name}, ${r.country || ''}">
                ${r.name}${r.admin1 ? ', ' + r.admin1 : ''} (${r.country || ''})
            </div>`
        ).join('');
    }, 300);
});

suggestionsEl.addEventListener('click', (e) => {
    const item = e.target.closest('.suggestion-item');
    if (!item) return;
    cityInput.value = item.dataset.name.split(',')[0];
    suggestionsEl.innerHTML = '';
    fetchWeather(parseFloat(item.dataset.lat), parseFloat(item.dataset.lon), item.dataset.name);
});

// ============ LẤY THỜI TIẾT ============
async function fetchWeather(lat, lon, name) {
    clearStatus();
    weatherCard.style.display = 'none';
    showStatus('⏳ Đang tải dữ liệu thời tiết...');

    try {
        const url = `${WEATHER_API}?latitude=${lat}&longitude=${lon}` +
            `&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m` +
            `&daily=weather_code,temperature_2m_max,temperature_2m_min` +
            `&timezone=auto&forecast_days=7`;

        const res = await fetch(url);
        if (!res.ok) throw new Error('Không thể lấy dữ liệu');
        const data = await res.json();

        // Lưu cho chatbot
        currentWeatherData = { name, lat, lon, data };

        renderWeather(name, data);
        clearStatus();
    } catch (err) {
        showStatus('😢 Không lấy được thời tiết. Thử lại nhé!', true);
    }
}

function renderWeather(name, data) {
    const current = data.current;
    const daily = data.daily;
    const info = getWeatherInfo(current.weather_code);

    cityNameEl.textContent = name;
    weatherIconEl.textContent = info.icon;
    temperatureEl.textContent = `${Math.round(current.temperature_2m)}°C`;
    descriptionEl.textContent = info.desc;
    humidityEl.textContent = `${current.relative_humidity_2m}%`;
    windEl.textContent = `${current.wind_speed_10m} km/h`;
    feelsLikeEl.textContent = `${Math.round(current.apparent_temperature)}°C`;
    precipitationEl.textContent = `${current.precipitation ?? 0} mm`;

    // Dự báo 7 ngày
    forecastGrid.innerHTML = daily.time.map((date, i) => {
        const dInfo = getWeatherInfo(daily.weather_code[i]);
        return `<div class="forecast-day">
            <div class="day-name">${getDayName(date)}</div>
            <div class="day-icon">${dInfo.icon}</div>
            <div class="day-temp">${Math.round(daily.temperature_2m_max[i])}° / ${Math.round(daily.temperature_2m_min[i])}°</div>
        </div>`;
    }).join('');

    weatherCard.style.display = 'block';
}

// ============ NÚT TÌM & VỊ TRÍ ============
searchBtn.addEventListener('click', async () => {
    const q = cityInput.value.trim();
    if (!q) return;
    suggestionsEl.innerHTML = '';
    const results = await searchCity(q);
    if (results.length === 0) {
        showStatus('Không tìm thấy thành phố này 😅', true);
        return;
    }
    const r = results[0];
    fetchWeather(r.latitude, r.longitude, `${r.name}, ${r.country || ''}`);
});

cityInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') searchBtn.click();
});

locateBtn.addEventListener('click', () => {
    if (!navigator.geolocation) {
        showStatus('Trình duyệt không hỗ trợ định vị 😢', true);
        return;
    }
    showStatus('📍 Đang xác định vị trí...');
    navigator.geolocation.getCurrentPosition(
        (pos) => {
            fetchWeather(pos.coords.latitude, pos.coords.longitude, 'Vị trí của bạn');
        },
        () => {
            showStatus('Không lấy được vị trí. Bạn cho phép truy cập nhé! 😊', true);
        }
    );
});

// ============ CHATBOT ============
chatToggle.addEventListener('click', () => {
    chatWindow.style.display = chatWindow.style.display === 'none' ? 'flex' : 'none';
});

chatClose.addEventListener('click', () => {
    chatWindow.style.display = 'none';
});

function addMessage(text, isUser = false) {
    const div = document.createElement('div');
    div.className = `message ${isUser ? 'user-message' : 'bot-message'}`;
    div.innerHTML = text;
    chatMessages.appendChild(div);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

// Logic chatbot đơn giản dựa trên từ khóa
function botReply(userText) {
    const text = userText.toLowerCase();

    // Nếu chưa có dữ liệu thời tiết
    if (!currentWeatherData) {
        return 'Bạn hãy tìm kiếm một thành phố trước nhé! Mình cần biết bạn đang quan tâm đến nơi nào. 😊<br><br>Ví dụ: gõ "Hà Nội" vào ô tìm kiếm phía trên.';
    }

    const { name, data } = currentWeatherData;
    const current = data.current;
    const daily = data.daily;
    const info = getWeatherInfo(current.weather_code);

    // Chào hỏi
    if (text.includes('chào') || text.includes('hello') || text.includes('hi')) {
        return `Chào bạn! 👋 Thời tiết ở <b>${name}</b> hiện tại là <b>${info.desc}</b>, ${Math.round(current.temperature_2m)}°C. Bạn muốn hỏi gì thêm không?`;
    }

    // Hỏi nhiệt độ
    if (text.includes('nhiệt độ') || text.includes('nóng') || text.includes('lạnh') || text.includes('bao nhiêu độ')) {
        return `🌡️ Ở <b>${name}</b> bây giờ là <b>${Math.round(current.temperature_2m)}°C</b> (cảm giác như ${Math.round(current.apparent_temperature)}°C). ${current.temperature_2m > 30 ? 'Nóng quá, nhớ uống nước nhé! 🥤' : current.temperature_2m < 18 ? 'Hơi lạnh, mặc ấm vào nha! 🧥' : 'Thời tiết dễ chịu đó! 😊'}`;
    }

    // Hỏi mưa
    if (text.includes('mưa') || text.includes('mai')) {
        // Tìm ngày mai trong daily
        const tomorrowCode = daily.weather_code[1];
        const tomorrowInfo = getWeatherInfo(tomorrowCode);
        const tomorrowMax = Math.round(daily.temperature_2m_max[1]);
        const tomorrowMin = Math.round(daily.temperature_2m_min[1]);
        const rainCodes = [51,53,55,61,63,65,80,81,82,95,96,99];
        const willRain = rainCodes.includes(tomorrowCode);
        return `📅 Mai ở <b>${name}</b>: ${tomorrowInfo.icon} <b>${tomorrowInfo.desc}</b>, ${tomorrowMin}° - ${tomorrowMax}°C.<br>${willRain ? '☔ Có khả năng mưa đó, mang áo mưa nhé!' : '🌞 Có vẻ không mưa, yên tâm nha!'}`;
    }

    // Hỏi độ ẩm
    if (text.includes('ẩm') || text.includes('humidity')) {
        return `💧 Độ ẩm ở <b>${name}</b> là <b>${current.relative_humidity_2m}%</b>. ${current.relative_humidity_2m > 80 ? 'Hơi ẩm đó, có thể hơi khó chịu. 😅' : 'Độ ẩm ổn định. 👌'}`;
    }

    // Hỏi gió
    if (text.includes('gió') || text.includes('wind')) {
        return `💨 Gió ở <b>${name}</b> đang thổi <b>${current.wind_speed_10m} km/h</b>. ${current.wind_speed_10m > 30 ? 'Gió mạnh đó, cẩn thận nha! 🌬️' : 'Gió nhẹ nhàng thôi. 🍃'}`;
    }

    // Hỏi dự báo chung
    if (text.includes('dự báo') || text.includes('7 ngày') || text.includes('tuần')) {
        let reply = `📅 Dự báo 7 ngày ở <b>${name}</b>:<br>`;
        for (let i = 0; i < 7; i++) {
            const dInfo = getWeatherInfo(daily.weather_code[i]);
            reply += `${getDayName(daily.time[i])}: ${dInfo.icon} ${Math.round(daily.temperature_2m_min[i])}°-${Math.round(daily.temperature_2m_max[i])}°<br>`;
        }
        return reply;
    }

    // Hỏi mặc gì
    if (text.includes('mặc') || text.includes('áo')) {
        const temp = current.temperature_2m;
        if (temp > 32) return '🥵 Trời nóng lắm! Mặc đồ thoáng mát, uống nhiều nước nhé!';
        if (temp > 25) return '👕 Thời tiết ấm áp, mặc áo ngắn tay là được rồi!';
        if (temp > 18) return '🧥 Hơi se lạnh, mang thêm áo khoác mỏng nhé!';
        return '🧣 Lạnh đó! Mặc áo ấm, quàng khăn vào nha!';
    }

    // Mặc định
    return `Mình chưa hiểu câu hỏi lắm. 😅 Bạn có thể hỏi về:<br>• Nhiệt độ<br>• Có mưa không<br>• Độ ẩm<br>• Gió<br>• Dự báo 7 ngày<br>• Nên mặc gì<br><br>Hoặc gõ tên thành phố khác vào ô tìm kiếm nhé!`;
}

function sendChat() {
    const text = chatInput.value.trim();
    if (!text) return;
    addMessage(text, true);
    chatInput.value = '';
    // Giả lập delay cho tự nhiên
    setTimeout(() => {
        addMessage(botReply(text));
    }, 400);
}

chatSend.addEventListener('click', sendChat);
chatInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') sendChat();
});

// ============ KHỞI TẠO ============
showStatus('👋 Nhập tên thành phố hoặc bấm 📍 để bắt đầu!');
