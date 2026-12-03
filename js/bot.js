// Игра с ботом (Stockfish)

// ========== STOCKFISH (режим с ботом) ==========
try {
    stockfish = new Worker('stockfish-19-lite-single.js');
    stockfish.postMessage('setoption name Skill Level value 5');
    stockfish.onmessage = function (event) {
        const message = event.data;
        if (typeof message === 'string' && message.startsWith('bestmove')) {
            const bestMove = message.split(' ')[1];
            if (bestMove === '(none)') return;
            const botColor = game.turn();
            let from = bestMove.substring(0, 2);
            let to = bestMove.substring(2, 4);
            let promotion = bestMove.length > 4 ? bestMove[4] : 'q';

            const checkAllowed = isMoveAllowedByAbilities({ from, to, promotion }, botColor);
            if (!checkAllowed.ok) {
                const legal = game.moves({ verbose: true }).filter(m => isMoveAllowedByAbilities(m, botColor).ok);
                if (legal.length === 0) return;
                const chosen = legal[Math.floor(Math.random() * legal.length)];
                from = chosen.from;
                to = chosen.to;
                promotion = chosen.promotion || 'q';
            }

            const move = game.move({ from, to, promotion });
            if (move) {
                if (phantoms[botColor] && phantoms[botColor].currentQueenSquare === move.from) {
                    phantoms[botColor].currentQueenSquare = move.to;
                }
                checkTimeJumpQueenCaptured(getOpponentColor(botColor));

                const didCastle = move.flags.includes('k') || move.flags.includes('q');
                applyTurnManaBonuses(botColor, move.captured || null, didCastle, game.in_check());
                advanceTimersAfterTurn(botColor);

                playChessSound(move.captured ? 'capture' : 'move');
                board.position(game.fen());
                if (move && move.san) {
                    recordMove(move.san, moveCount);
                    moveCount++;
                }
                updateAbilityUI();
                renderBoardOverlays();
                checkGameOver();
            }
        }
    };
} catch (e) {
    console.error("Не удалось загрузить Stockfish:", e);
}

const makeSmartMove = () => {
    if (game.game_over() || !stockfish) return;
    stockfish.postMessage(`position fen ${game.fen()}`);
    stockfish.postMessage('go movetime 1000');
};
