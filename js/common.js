// Звуки, конец партии, запись ходов

// ========== ЗВУКИ ==========
function playChessSound(actionType) {
    let audioPath = actionType === 'capture' ? 'sounds/capture.mp3' : 'sounds/move.mp3';
    const audio = new Audio(audioPath);
    audio.play().catch(error => console.log("звук заблокирован", error));
}

// ========== ОБЩИЕ ФУНКЦИИ ==========
const checkGameOver = () => {
    if (!game.game_over()) return;
    armedAbility = null;
    hoveredAbilityId = null;
    rebalanceState = null;
    updateAbilityUI();

    if (isOnlineMode && currentRoomId) {
        if (!gameEndReported) {
            gameEndReported = true;
            let reason = 'draw';
            let winnerColor = null;
            if (game.in_checkmate()) {
                reason = 'checkmate';
                winnerColor = game.turn() === 'w' ? 'b' : 'w';
            } else if (game.in_stalemate()) {
                reason = 'stalemate';
            }
            socket.emit('gameOver', { roomId: currentRoomId, reason, winnerColor });
        }
        return;
    }

    setTimeout(() => {
        if (game.in_checkmate()) {
            alert(game.turn() === 'w'
                ? "Шах и мат! Победили черные."
                : "Шах и мат! Победили белые.");
        } else if (game.in_stalemate()) {
            alert("Пат! Ничья.");
        } else if (game.in_draw()) {
            alert("Ничья!");
        }
    }, 200);
};

const recordMove = (move, count) => {
    const formattedMove = count % 2 === 1 ? `${Math.ceil(count / 2)}. ${move}` : `${move} -`;
    moveHistory.textContent += formattedMove + ' ';
    moveHistory.scrollTop = moveHistory.scrollHeight;
};
