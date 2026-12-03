// Старт: проверка ссылки на комнату, кнопка «Назад»

// ========== ПРОВЕРКА URL ==========
const urlParams = new URLSearchParams(window.location.search);
const roomFromUrl = urlParams.get('room');

if (roomFromUrl) {
    currentRoomId = roomFromUrl;

    authScreen.classList.add('hidden');
    menuScreen.classList.add('hidden');

    const tryJoin = () => {
        if (!socket.connected) return;
        socket.emit('joinRoom', roomFromUrl);
    };

    if (socket.connected) tryJoin();
    socket.on('connect', tryJoin);
} else {
    authToken ? showMenu() : showAuth();
}

const btnBack = document.getElementById('btn-back');
if (btnBack) {
    btnBack.addEventListener('click', () => {
        if (isOnlineMode) {
            window.location.href = window.location.pathname;
            return;
        }
        setWideGameLayout(false);
        gameScreen.classList.add('hidden');
        menuScreen.classList.remove('hidden');
    });
}
