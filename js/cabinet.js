// Личный кабинет и аватар

// ========== МЕНЮ ==========
const gameScreen = document.getElementById('game-screen');

const cabinetScreen = document.getElementById('cabinet-screen');
const btnCabinet = document.getElementById('btn-cabinet');
const btnCabinetBack = document.getElementById('btn-cabinet-back');
const avatarBox = document.getElementById('avatar-box');
const avatarInput = document.getElementById('avatar-input');

if (btnCabinet) {
    btnCabinet.addEventListener('click', async () => {
        if (!authToken) {
            showAuth();
            authError.textContent = 'Личный кабинет доступен только зарегистрированным игрокам';
            authError.style.color = '#b3261e';
            return;
        }

        cabinetScreen.classList.remove('hidden');
        menuScreen.classList.add('hidden');

        const response = await fetch(`${BACKEND_URL}/api/profile`, {
            headers: { 'Authorization': authToken }
        });

        if (!response.ok) {
            authToken = null;
            localStorage.removeItem('chess_token');
            localStorage.removeItem('chess_login');
            socket.emit('authenticate', null);
            showAuth();
            return;
        }
        const data = await response.json();

        cabinetScreen.querySelector('.player-name').textContent = data.login;
        document.getElementById('stat-rating').textContent = data.rating;
        document.getElementById('stat-wins').textContent = data.wins;
        document.getElementById('stat-losses').textContent = data.losses;
        if (data.avatar) {
            avatarBox.style.background = `url(${data.avatar}) center/cover`;
        }
    });
}
if (btnCabinetBack) {
    btnCabinetBack.addEventListener('click', () => {
        cabinetScreen.classList.add('hidden');
        menuScreen.classList.remove('hidden');
    });
}
const btnLogout = document.getElementById('btn-logout');
if (btnLogout) {
    btnLogout.addEventListener('click', () => {
        authToken = null;
        myLogin = null;
        localStorage.removeItem('chess_token');
        localStorage.removeItem('chess_login');
        socket.emit('authenticate', null);

        cabinetScreen.querySelector('.player-name').textContent = 'Игрок';
        document.getElementById('stat-rating').textContent = '0';
        document.getElementById('stat-wins').textContent = '0';
        document.getElementById('stat-losses').textContent = '0';
        avatarBox.style.background = '';

        cabinetScreen.classList.add('hidden');
        showAuth();
    });
}

avatarBox.addEventListener('click', () => {
    if (authToken) avatarInput.click();
});

avatarInput.addEventListener('change', () => {
    const file = avatarInput.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = 256;
            canvas.height = 256;
            const ctx = canvas.getContext('2d');

            const side = Math.min(img.width, img.height);
            ctx.drawImage(img,
                (img.width - side) / 2, (img.height - side) / 2, side, side,
                0, 0, 256, 256);

            const dataUrl = canvas.toDataURL('image/jpeg', 0.85);

            fetch(`${BACKEND_URL}/api/avatar`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': authToken
                },
                body: JSON.stringify({ image: dataUrl })
            }).then(() => {
                avatarBox.style.background = `url(${dataUrl}) center/cover`;
            });
        };
        img.src = e.target.result;
    };
    reader.readAsDataURL(file);
});
