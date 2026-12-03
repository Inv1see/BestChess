// Онлайн: комнаты, рейтинг, события сокета

// ========== ОНЛАЙН-СОБЫТИЯ ==========
socket.on('roomCreated', (roomId) => {
    console.log('Комната создана:', roomId);
    currentRoomId = roomId;
    isOnlineMode = true;

    const link = `${window.location.origin}${window.location.pathname}?room=${roomId}`;
    const input = document.getElementById('share-link');
    const modal = document.getElementById('link-modal');
    if (input) input.value = link;
    if (modal) modal.classList.remove('hidden');
    else console.error('link-modal не найден!');
});

document.getElementById('copy-link-btn').addEventListener('click', () => {
    const link = document.getElementById('share-link').value;
    navigator.clipboard.writeText(link).then(() => {
        document.getElementById('copy-link-btn').textContent = 'Скопировано!';
        setTimeout(() => {
            document.getElementById('copy-link-btn').textContent = 'Копировать';
        }, 1500);
    }).catch(() => {
        document.getElementById('share-link').select();
        document.execCommand('copy');
    });
});

document.getElementById('close-modal-btn').addEventListener('click', () => {
    document.getElementById('link-modal').classList.add('hidden');
});

socket.on('opponentJoined', () => {
    const waiting = document.getElementById('waiting-text');
    if (waiting) {
        waiting.textContent = 'Соперник подключился! Игра началась.';
        waiting.style.color = '#2c7454';
    }
    setTimeout(() => {
        document.getElementById('link-modal').classList.add('hidden');
    }, 1500);
});

socket.on('rankedSearching', ({ rating }) => {
    const modal = document.getElementById('ranked-search-modal');
    const info = document.getElementById('ranked-search-info');
    if (info) info.textContent = `Ваш рейтинг: ${rating}. Ищем соперника...`;
    if (modal) modal.style.display = 'flex';
});

socket.on('rankedError', (msg) => {
    const modal = document.getElementById('ranked-search-modal');
    if (modal) modal.style.display = 'none';
    alert(msg);
});

socket.on('gameStarted', ({ color, fen, roomId, isRanked, players }) => {
    if (roomId) currentRoomId = roomId;
    isOnlineMode = true;
    isRankedMatch = !!isRanked;
    matchPlayers = players || null;
    gameEndReported = false;
    onlineGameEnded = false;
    userColor = color;
    const resignBtn = document.getElementById('btn-resign-online');
    if (resignBtn) {
        resignBtn.disabled = false;
        resignBtn.textContent = 'Сдаться';
    }

    const rankedModal = document.getElementById('ranked-search-modal');
    if (rankedModal) rankedModal.style.display = 'none';

    startGame();
    if (fen && fen !== 'start') {
        game.load(fen);
        board.position(fen);
    } else {
        game.reset();
        board.start();
    }

    board.orientation(color === 'w' ? 'white' : 'black');
    moveHistory.textContent = '';
    moveCount = 1;
    resetManaAndAbilities();
    document.getElementById('link-modal').classList.add('hidden');
});

socket.on('errorMsg', (msg) => {
    const rankedModal = document.getElementById('ranked-search-modal');
    if (rankedModal) rankedModal.style.display = 'none';
    alert(msg);
    setWideGameLayout(false);
    document.getElementById('game-screen').classList.add('hidden');
    document.getElementById('main-menu').classList.remove('hidden');
});

socket.on('opponentMove', ({ move, fen }) => {
    if (fen) {
        if (game.fen() !== fen) {
            game.load(fen);
            board.position(fen);
        }
    } else if (move && !move.stateOnly) {
        game.move(move);
    }
    if (move && move.abilityState) {
        applySerializedAbilityState(move.abilityState);
    }
    clearLassoIfKnightGone();
    if (move && move.san) {
        recordMove(move.san, moveCount);
        moveCount++;
    }
    checkGameOver();
    if (!move || !move.stateOnly) {
        playChessSound(move && move.captured ? 'capture' : 'move');
    }
    updateAbilityUI();
    renderBoardOverlays();
});

socket.on('abilitySync', (data) => {
    if (!data) return;
    applySerializedAbilityState(data.state);

    if (data.fen) {
        if (game.fen() !== data.fen) game.load(data.fen);
        board.position(data.fen);
    }
    clearLassoIfKnightGone();

    if (data.kind === 'customMove' || data.kind === 'midRebalance') {
        if (data.san) {
            recordMove(data.san, moveCount);
            moveCount++;
        }
        playChessSound(data.sound || 'move');
        checkGameOver();
    } else if (data.kind === 'stateSync') {
        checkGameOver();
    }

    updateAbilityUI();
    renderBoardOverlays();
});

socket.on('gameEnded', ({ reason, winnerColor, ratingChanges }) => {
    onlineGameEnded = true;
    armedAbility = null;
    hoveredAbilityId = null;
    rebalanceState = null;
    updateAbilityUI();

    let title = 'Ничья!';
    if (reason === 'abort') {
        title = 'Партия отменена (соперник вышел до первого хода). Рейтинг не изменился.';
    } else if (winnerColor) {
        const iWon = winnerColor === userColor;
        const reasonMap = {
            checkmate: 'Шах и мат!',
            resign: iWon ? 'Соперник сдался!' : 'Вы сдались.',
            abandon: iWon ? 'Соперник покинул игру!' : 'Вы покинули игру.'
        };
        title = `${reasonMap[reason] || 'Игра окончена!'} ${iWon ? 'Вы победили!' : 'Вы проиграли.'}`;
    } else if (reason === 'stalemate') {
        title = 'Пат! Ничья.';
    }

    if (ratingChanges && ratingChanges[userColor]) {
        const rc = ratingChanges[userColor];
        const sign = rc.delta >= 0 ? '+' : '';
        title += `\n\nВаш рейтинг: ${rc.oldRating} → ${rc.newRating} (${sign}${rc.delta})`;
    }

    setTimeout(() => alert(title), 150);
});

socket.on('opponentLeft', () => {
    alert('Соперник покинул игру.');
    isOnlineMode = false;
    isRankedMatch = false;
    matchPlayers = null;
    currentRoomId = null;
    onlineGameEnded = false;
    setWideGameLayout(false);
    document.getElementById('game-screen').classList.add('hidden');
    document.getElementById('main-menu').classList.remove('hidden');
});
