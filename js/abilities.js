// Активация и выполнение способностей

function handleAbilityButtonClick(abId) {
    if (game.game_over() || onlineGameEnded || game.turn() !== userColor) return;
    const ab = ABILITIES.find(a => a.id === abId);
    if (!ab || mana[userColor] < ab.cost || cooldowns[userColor][abId] > 0) return;

    if (armedAbility === abId ||
        (abId === 'timeJump' && armedAbility === 'timeJumpSelect') ||
        (abId === 'rebalance' && armedAbility === 'rebalanceSelect')) {
        armedAbility = null;
        updateAbilityUI();
        renderBoardOverlays();
        return;
    }

    if (abId === 'onlyUp') {
        const pawns = getSquaresOfPiece('p', userColor);
        const hasValidJump = pawns.some(sq => getOnlyUpTarget(sq, userColor) !== null);
        if (!hasValidJump) {
            showToast('Нет пешки с вражеской фигурой перед ней и свободной клеткой за ней.');
            return;
        }
        armedAbility = 'onlyUp';
    } else if (abId === 'cowboy') {
        if (getSquaresOfPiece('n', userColor).length === 0) {
            showToast('У вас нет коней на доске.');
            return;
        }
        armedAbility = 'cowboy';
    } else if (abId === 'samurai') {
        if (getSquaresOfPiece('b', userColor).length === 0) {
            showToast('У вас нет слонов на доске.');
            return;
        }
        armedAbility = 'samurai';
    } else if (abId === 'timeJump') {
        if (phantoms[userColor]) return;
        const queens = getSquaresOfPiece('q', userColor);
        if (queens.length === 0) {
            showToast('У вас нет ферзя на доске.');
            return;
        }
        if (queens.length === 1) {
            activateTimeJumpOnSquare(queens[0]);
            return;
        }
        armedAbility = 'timeJumpSelect';
    } else if (abId === 'closeTheDoor') {
        if (usedCloseTheDoor[userColor]) return;
        if (game.in_check()) {
            showToast('Нельзя активировать «Close the door», пока король под шахом!');
            return;
        }
        if (getSquaresOfPiece('r', userColor).length === 0) {
            showToast('Для активации нужна хотя бы одна ладья на доске.');
            return;
        }
        mana[userColor] = clampMana(mana[userColor] - ab.cost);
        usedCloseTheDoor[userColor] = true;
        doors[userColor] = { turnsLeft: 3 };
        hoveredAbilityId = null;
        showToast('«Close the door» активирован! Король защищён на 3 хода врага.');
        syncAbilityStateOnline({ kind: 'buffOnly' });
    } else if (abId === 'rebalance') {
        const opp = getOpponentColor(userColor);
        const hasTargets = ['p', 'n', 'b', 'r', 'q'].some(t => getSquaresOfPiece(t, opp).length > 0);
        if (!hasTargets) {
            showToast('У противника нет фигур для переманивания.');
            return;
        }
        armedAbility = 'rebalanceSelect';
    }

    updateAbilityUI();
    renderBoardOverlays();
}

function activateTimeJumpOnSquare(qSq) {
    const ab = ABILITIES.find(a => a.id === 'timeJump');
    mana[userColor] = clampMana(mana[userColor] - ab.cost);
    cooldowns[userColor].timeJump = ABILITY_COOLDOWN;
    phantoms[userColor] = {
        square: qSq,
        currentQueenSquare: qSq,
        turnsLeft: 2
    };
    armedAbility = null;
    hoveredAbilityId = null;
    showToast(`Фантомная копия создана на ${qSq}! Возврат через 2 хода.`);
    updateAbilityUI();
    renderBoardOverlays();
    syncAbilityStateOnline({ kind: 'buffOnly' });
}

function finishPlayerTurn(moverColor, extraSync = {}) {
    hoveredAbilityId = null;
    advanceTimersAfterTurn(moverColor);
    updateAbilityUI();
    renderBoardOverlays();
    checkGameOver();

    if (isOnlineMode && currentRoomId) {
        syncAbilityStateOnline(extraSync);
    } else if (!game.game_over() && game.turn() !== userColor) {
        window.setTimeout(makeSmartMove, 250);
    }
}

function skipCharmedMove() {
    if (!rebalanceState || rebalanceState.phase !== 'needCharmedMove') return;
    const parts = game.fen().split(' ');
    parts[1] = rebalanceState.originalOwner;
    parts[3] = '-';
    if (rebalanceState.controller === 'b') parts[5] = String(parseInt(parts[5], 10) + 1);
    game.load(parts.join(' '));
    rebalanceState = null;
    board.position(game.fen());
    finishPlayerTurn(userColor, { kind: 'customMove', san: '🔄(пропуск)', sound: 'move' });
}

function executeCharmedMove(source, target) {
    if (!rebalanceState || rebalanceState.phase !== 'needCharmedMove' || source !== rebalanceState.targetSquare) {
        return false;
    }
    const allowedTargets = getCharmedMoves(source);
    if (!allowedTargets.includes(target)) return false;

    const movingPiece = game.get(source);
    const capturedPiece = game.get(target);
    const controller = rebalanceState.controller;
    const origOwner = rebalanceState.originalOwner;

    const temp = new Chess(game.fen());
    temp.remove(source);
    temp.put({ type: movingPiece.type, color: origOwner }, target);

    const parts = temp.fen().split(' ');
    parts[1] = origOwner;
    parts[3] = '-';
    if (controller === 'b') parts[5] = String(parseInt(parts[5], 10) + 1);

    const newFen = parts.join(' ');
    if (!game.load(newFen)) return false;
    clearLassoIfKnightGone();

    if (capturedPiece) {
        checkTimeJumpQueenCaptured(origOwner);
        if (CAPTURE_MANA[capturedPiece.type]) {
            addMana(controller, CAPTURE_MANA[capturedPiece.type].gain);
            addMana(origOwner, CAPTURE_MANA[capturedPiece.type].loss);
        }
    }

    rebalanceState = null;
    const sanLabel = `🔄${source}→${target}`;
    playChessSound(capturedPiece ? 'capture' : 'move');
    recordMove(sanLabel, moveCount);
    moveCount++;
    window.setTimeout(() => board.position(game.fen()), 0);
    finishPlayerTurn(controller, {
        kind: 'customMove',
        san: sanLabel,
        sound: capturedPiece ? 'capture' : 'move'
    });
    return true;
}

function executeOnlyUpJump(source, target) {
    const jumpTarget = getOnlyUpTarget(source, userColor);
    if (jumpTarget !== target) return false;

    const ab = ABILITIES.find(a => a.id === 'onlyUp');
    if (mana[userColor] < ab.cost) return false;

    const temp = new Chess(game.fen());
    temp.remove(source);
    const promoted = (target[1] === '8' || target[1] === '1') ? 'q' : 'p';
    temp.put({ type: promoted, color: userColor }, target);

    const opp = getOpponentColor(userColor);
    const parts = temp.fen().split(' ');
    parts[1] = opp;
    parts[3] = '-';
    if (userColor === 'b') parts[5] = String(parseInt(parts[5], 10) + 1);

    if (!game.load(parts.join(' '))) return false;

    mana[userColor] = clampMana(mana[userColor] - ab.cost);
    cooldowns[userColor].onlyUp = ABILITY_COOLDOWN;
    armedAbility = null;

    applyTurnManaBonuses(userColor, null, false, game.in_check());
    const sanLabel = `${source}→${target}⚡`;
    playChessSound('move');
    recordMove(sanLabel, moveCount);
    moveCount++;
    window.setTimeout(() => board.position(game.fen()), 0);
    finishPlayerTurn(userColor, { kind: 'customMove', san: sanLabel, sound: 'move' });
    return true;
}
