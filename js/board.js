// Доска: перетаскивание, клики, кнопки, тач

// ========== ОБРАБОТЧИКИ ДОСКИ ==========
const onDragStart = (source, piece) => {
    if (game.game_over() || onlineGameEnded) return false;
    if (armedAbility === 'timeJumpSelect' || armedAbility === 'rebalanceSelect') return false;

    if (rebalanceState && rebalanceState.controller === userColor && rebalanceState.phase === 'needCharmedMove') {
        return source === rebalanceState.targetSquare;
    }

    if (game.turn() !== userColor || piece.search(userColor) !== 0) return false;

    if (doors[userColor] && piece[1] === 'K') {
        showToast('«Close the door»: ваш король заблокирован щитом!');
        return false;
    }
    return true;
};

const onDrop = (source, target) => {
    if (source === target) return 'snapback';

    if (rebalanceState && rebalanceState.controller === userColor && rebalanceState.phase === 'needCharmedMove') {
        return executeCharmedMove(source, target) ? undefined : 'snapback';
    }

    if (armedAbility === 'onlyUp') {
        return executeOnlyUpJump(source, target) ? undefined : 'snapback';
    }

    const movingPiece = game.get(source);
    if (!movingPiece) return 'snapback';

    if (armedAbility === 'cowboy' && movingPiece.type !== 'n') {
        showToast('Активирован «Cowboy» — нужно походить конём (или нажмите Отмена).');
        return 'snapback';
    }
    if (armedAbility === 'samurai' && movingPiece.type !== 'b') {
        showToast('Активирован «Samurai» — нужно походить слоном (или нажмите Отмена).');
        return 'snapback';
    }

    const allowed = isMoveAllowedByAbilities({ from: source, to: target, promotion: 'q' }, userColor);
    if (!allowed.ok) {
        showToast(allowed.reason);
        return 'snapback';
    }

    const move = game.move({ from: source, to: target, promotion: 'q' });
    if (move === null) return 'snapback';
    clearLassoIfKnightGone();

    const opp = getOpponentColor(userColor);
    let extraCapturedType = null;
    let samuraiKilledSq = null;

    if (phantoms[userColor] && phantoms[userColor].currentQueenSquare === source) {
        phantoms[userColor].currentQueenSquare = target;
    }
    checkTimeJumpQueenCaptured(opp);

    if (armedAbility === 'cowboy' && movingPiece.type === 'n') {
        const ab = ABILITIES.find(a => a.id === 'cowboy');
        mana[userColor] = clampMana(mana[userColor] - ab.cost);
        cooldowns[userColor].cowboy = ABILITY_COOLDOWN;
        const { f, r } = sqToCoords(target);
        const trapped = [];
        for (let df = -1; df <= 1; df++) {
            for (let dr = -1; dr <= 1; dr++) {
                if (df === 0 && dr === 0) continue;
                const adj = coordsToSq(f + df, r + dr);
                if (!adj) continue;
                const p = game.get(adj);
                if (p && p.color === opp) trapped.push(adj);
            }
        }
        lassoState = {
            knightSquare: target,
            ownerColor: userColor,
            trappedColor: opp,
            trappedSquares: trapped,
            turnsLeft: 1
        };
        armedAbility = null;
        showToast(trapped.length ? `Cowboy: захвачено фигур лассо — ${trapped.length}!` : 'Cowboy: рядом нет вражеских фигур.');
    }

    if (armedAbility === 'samurai' && movingPiece.type === 'b') {
        const ab = ABILITIES.find(a => a.id === 'samurai');
        mana[userColor] = clampMana(mana[userColor] - ab.cost);
        cooldowns[userColor].samurai = ABILITY_COOLDOWN;
        armedAbility = null;

        const cFrom = sqToCoords(source);
        const cTo = sqToCoords(target);
        const df = cTo.f - cFrom.f;
        const dr = cTo.r - cFrom.r;
        const shadowTarget = coordsToSq(cFrom.f - df, cFrom.r + dr);

        if (shadowTarget) {
            const steps = Math.abs(df);
            const stepF = -Math.sign(df);
            const stepR = Math.sign(dr);
            let pathClear = true;
            for (let s = 1; s < steps; s++) {
                const midSq = coordsToSq(cFrom.f + stepF * s, cFrom.r + stepR * s);
                if (game.get(midSq)) {
                    pathClear = false;
                    break;
                }
            }
            setSamuraiFlashSquares([shadowTarget]);

            if (pathClear) {
                const victim = game.get(shadowTarget);
                if (victim && victim.color === opp && victim.type !== 'k') {
                    const temp = new Chess(game.fen());
                    temp.remove(shadowTarget);
                    if (game.load(temp.fen())) {
                        extraCapturedType = victim.type;
                        samuraiKilledSq = shadowTarget;
                        clearLassoIfKnightGone();
                        checkTimeJumpQueenCaptured(opp);
                        showToast(`Samurai: тень уничтожила фигуру на ${shadowTarget}!`);
                    }
                }
            }
        }
    }

    const didCastle = move.flags.includes('k') || move.flags.includes('q');
    applyTurnManaBonuses(userColor, move.captured || null, didCastle, game.in_check());
    if (extraCapturedType && CAPTURE_MANA[extraCapturedType]) {
        addMana(userColor, CAPTURE_MANA[extraCapturedType].gain);
        addMana(opp, CAPTURE_MANA[extraCapturedType].loss);
    }

    const sanText = samuraiKilledSq ? `${move.san}⚔️${samuraiKilledSq}` : move.san;
    playChessSound(move.captured || extraCapturedType ? 'capture' : 'move');
    recordMove(sanText, moveCount);
    moveCount++;

    if (rebalanceState && rebalanceState.controller === userColor && rebalanceState.phase === 'needOwnMove') {
        if (target === rebalanceState.targetSquare || !game.get(rebalanceState.targetSquare) || game.game_over()) {
            rebalanceState = null;
        } else {
            const parts = game.fen().split(' ');
            parts[1] = userColor;
            parts[3] = '-';
            if (userColor === 'b') parts[5] = String(Math.max(1, parseInt(parts[5], 10) - 1));
            game.load(parts.join(' '));
            rebalanceState.phase = 'needCharmedMove';
            updateAbilityUI();
            renderBoardOverlays();
            if (isOnlineMode && currentRoomId) {
                syncAbilityStateOnline({ kind: 'midRebalance', san: sanText, sound: move.captured ? 'capture' : 'move' });
            }
            return;
        }
    }

    if (isOnlineMode && currentRoomId && !samuraiKilledSq) {
        socket.emit('move', {
            roomId: currentRoomId,
            move: { ...move, abilityState: serializeAbilityState() },
            fen: game.fen()
        });
        finishPlayerTurn(userColor, { kind: 'stateSync' });
    } else if (isOnlineMode && currentRoomId && samuraiKilledSq) {
        finishPlayerTurn(userColor, { kind: 'customMove', san: sanText, sound: 'capture' });
    } else {
        finishPlayerTurn(userColor);
    }
};

const onSnapEnd = () => {
    board.position(game.fen());
    renderBoardOverlays();
};

const boardConfig = {
    showNotation: true,
    draggable: true,
    position: 'start',
    onDragStart,
    onDrop,
    onSnapEnd,
    moveSpeed: 'fast',
    snapBackSpeed: 500,
    snapSpeed: 100,
};

injectManaAndAbilitiesUI();
board = Chessboard('board', boardConfig);
updateAbilityUI();
renderBoardOverlays();

$('#board').on('click', '.square-55d63', function () {
    if (game.game_over() || onlineGameEnded || game.turn() !== userColor) return;
    const sqMatch = this.className.match(/square-([a-h][1-8])/);
    if (!sqMatch) return;
    const sq = sqMatch[1];

    if (armedAbility === 'timeJumpSelect') {
        const p = game.get(sq);
        if (p && p.type === 'q' && p.color === userColor) {
            activateTimeJumpOnSquare(sq);
        }
        return;
    }

    if (armedAbility === 'rebalanceSelect') {
        const p = game.get(sq);
        const opp = getOpponentColor(userColor);
        if (p && p.color === opp && p.type !== 'k') {
            const ab = ABILITIES.find(a => a.id === 'rebalance');
            mana[userColor] = clampMana(mana[userColor] - ab.cost);
            cooldowns[userColor].rebalance = ABILITY_COOLDOWN;
            rebalanceState = {
                controller: userColor,
                originalOwner: opp,
                targetSquare: sq,
                phase: 'needOwnMove'
            };
            armedAbility = null;
            hoveredAbilityId = null;
            showToast(`Фигура на ${sq} переманена! Сначала походите своей фигурой.`);
            updateAbilityUI();
            renderBoardOverlays();
            syncAbilityStateOnline({ kind: 'buffOnly' });
        }
        return;
    }

    if (armedAbility === 'onlyUp') {
        const pawns = getSquaresOfPiece('p', userColor);
        const src = pawns.find(pSq => getOnlyUpTarget(pSq, userColor) === sq);
        if (src) executeOnlyUpJump(src, sq);
        return;
    }

    if (rebalanceState && rebalanceState.controller === userColor && rebalanceState.phase === 'needCharmedMove') {
        if (getCharmedMoves(rebalanceState.targetSquare).includes(sq)) {
            executeCharmedMove(rebalanceState.targetSquare, sq);
        }
    }
});

// ========== КНОПКИ В ИГРЕ ==========
document.querySelector('.play-again').addEventListener('click', () => {
    if (isOnlineMode) {
        alert('В онлайн-режиме реванш пока не поддерживается. Создайте новую игру.');
        return;
    }
    game.reset();
    board.start();
    if (board.orientation() !== 'white') board.orientation('white');
    moveHistory.textContent = '';
    moveCount = 1;
    userColor = 'w';
    resetManaAndAbilities();
});

document.querySelector('.flip-board').addEventListener('click', () => {
    if (isOnlineMode && !isRankedMatch) return;
    board.flip();
    if (!isOnlineMode) {
        userColor = userColor === 'w' ? 'b' : 'w';
        updateAbilityUI();
        if (game.turn() !== userColor) makeSmartMove();
    }
    renderBoardOverlays();
});

window.addEventListener('resize', () => {
    board.resize();
    renderBoardOverlays();
});

// ========== ТАЧ-СОБЫТИЯ ==========
let isTouchingPiece = false;
$('#board').on('touchstart', '[class*="piece-"]', () => { isTouchingPiece = true; });
$('#board').on('touchmove', (e) => { if (isTouchingPiece) e.preventDefault(); });
$('#board').on('touchend touchcancel', () => { isTouchingPiece = false; });
