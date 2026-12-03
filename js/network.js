// Адрес сервера, токен и сокет

let authToken = localStorage.getItem('chess_token') || null;
let myLogin = localStorage.getItem('chess_login') || null;

// ========== СОКЕТ ==========
const BACKEND_URL = 'https://chess-server-nnkd.onrender.com';
const socket = io(BACKEND_URL, { transports: ['websocket', 'polling'] });

socket.on('connect', () => {
    if (authToken) socket.emit('authenticate', authToken);
});
