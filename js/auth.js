// Вход и регистрация

// ========== ВХОД ==========
const authScreen = document.getElementById('auth-screen');
const authError = document.getElementById('auth-error');

const authRequest = async (endpoint, login, password) => {
    const response = await fetch(`${BACKEND_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ login, password })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error);
    authToken = data.token;
    myLogin = data.login;
    localStorage.setItem('chess_token', authToken);
    localStorage.setItem('chess_login', myLogin);
    socket.emit('authenticate', authToken);
};

const showAuth = () => {
    authScreen.classList.remove('hidden');
    menuScreen.classList.add('hidden');
    authError.textContent = '';
    authError.style.color = 'red';
};
const showMenu = () => { authScreen.classList.add('hidden'); menuScreen.classList.remove('hidden'); };

authToken ? showMenu() : showAuth();

const authTitle = document.querySelector('#auth-screen h2');
const btnLogin = document.getElementById('btn-login');
const btnRegister = document.getElementById('btn-register');

const setAuthMode = (mode) => {
    authTitle.textContent = mode === 'register' ? 'Регистрация' : 'Вход в Best Chess';
    authError.textContent = '';
};

btnLogin.addEventListener('click', () => {
    setAuthMode('login');
    handleAuth('/api/login');
});

btnRegister.addEventListener('click', () => {
    setAuthMode('register');
    handleAuth('/api/register');
});

const handleAuth = async (endpoint) => {
    const login = document.getElementById('auth-login').value.trim();
    const password = document.getElementById('auth-password').value;

    btnLogin.disabled = true;
    btnRegister.disabled = true;
    authError.textContent = 'Отправляю...';

    try {
        await authRequest(endpoint, login, password);
        authError.textContent = 'Готово! Добро пожаловать.';
        authError.style.color = '#2c7454';
        setTimeout(showMenu, 600);
    } catch (e) {
        authError.textContent = e.message;
        authError.style.color = 'red';
    } finally {
        btnLogin.disabled = false;
        btnRegister.disabled = false;
    }
};

document.getElementById('btn-guest').addEventListener('click', () => {
    myLogin = null;
    authToken = null;
    localStorage.removeItem('chess_token');
    localStorage.removeItem('chess_login');
    socket.emit('authenticate', null);
    showMenu();
});
