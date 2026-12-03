// Главное меню и запуск партии

const startGame = () => {
    menuScreen.classList.add('hidden');
    gameScreen.classList.remove('hidden');
    const flipBoardButton = document.querySelector('.flip-board');
    if (flipBoardButton) {
        flipBoardButton.style.display = (isOnlineMode && !isRankedMatch) ? 'none' : '';
    }
    setWideGameLayout(true);
    setTimeout(() => {
        board.resize();
        renderBoardOverlays();
    }, 60);
};

document.getElementById('btn-bot').addEventListener('click', () => {
    isOnlineMode = false;
    isRankedMatch = false;
    matchPlayers = null;
    currentRoomId = null;
    gameEndReported = false;
    onlineGameEnded = false;
    startGame();
    game.reset();
    board.start();
    userColor = 'w';
    if (board.orientation() !== 'white') board.orientation('white');
    moveHistory.textContent = '';
    moveCount = 1;
    resetManaAndAbilities();
});

document.getElementById('btn-online').addEventListener('click', () => {
    console.log('Быстрый: открываю модалку');
    isRankedMatch = false;
    matchPlayers = null;
    gameEndReported = false;
    onlineGameEnded = false;
    document.getElementById('share-link').value = 'Создаём игру...';
    document.getElementById('link-modal').classList.remove('hidden');
    socket.emit('createRoom');
});

document.getElementById('btn-ranked').addEventListener('click', () => {
    if (!authToken) {
        alert('Для рейтинговой игры нужно войти в аккаунт!');
        return;
    }
    socket.emit('authenticate', authToken);
    socket.emit('findRanked');
});
