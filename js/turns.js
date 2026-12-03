// Мана, таймеры, сброс и синхронизация состояния

function checkTimeJumpQueenCaptured(victimColor) {
    const ph = phantoms[victimColor];
    if (!ph) return;
    const q = game.get(ph.currentQueenSquare);
    if (!q || q.type !== 'q' || q.color !== victimColor) {
        phantoms[victimColor] = null;
        mana[victimColor] = clampMana(mana[victimColor] - TIME_JUMP_PENALTY);
        showToast(`Ферзь уничтожен до возврата! Фантом исчез (-${TIME_JUMP_PENALTY} маны).`);
    }
}

function applyTurnManaBonuses(moverColor, capturedPieceType, didCastle, gaveCheck) {
    turnCounter[moverColor]++;
    addMana(moverColor, PASSIVE_MANA);

    if (capturedPieceType && CAPTURE_MANA[capturedPieceType]) {
        const opp = getOpponentColor(moverColor);
        addMana(moverColor, CAPTURE_MANA[capturedPieceType].gain);
        addMana(opp, CAPTURE_MANA[capturedPieceType].loss);
    }

    if (didCastle && !castledBonusUsed[moverColor]) {
        castledBonusUsed[moverColor] = true;
        addMana(moverColor, CASTLE_BONUS);
    }

    if (gaveCheck && (turnCounter[moverColor] - lastCheckBonusTurn[moverColor] >= CHECK_COOLDOWN_TURNS)) {
        lastCheckBonusTurn[moverColor] = turnCounter[moverColor];
        addMana(moverColor, CHECK_BONUS);
    }
}

function advanceTimersAfterTurn(moverColor) {
    const opp = getOpponentColor(moverColor);

    Object.keys(cooldowns[moverColor]).forEach(k => {
        if (cooldowns[moverColor][k] > 0) cooldowns[moverColor][k]--;
    });

    if (lassoState && lassoState.trappedColor === moverColor) {
        lassoState = null;
    }

    if (doors[opp]) {
        doors[opp].turnsLeft--;
        if (doors[opp].turnsLeft <= 0) {
            doors[opp] = null;
            showToast('Действие «Close the door» закончилось.');
        }
    }

    if (phantoms[moverColor]) {
        phantoms[moverColor].turnsLeft--;
        if (phantoms[moverColor].turnsLeft <= 0) {
            const ph = phantoms[moverColor];
            const qNow = game.get(ph.currentQueenSquare);
            if (qNow && qNow.type === 'q' && qNow.color === moverColor) {
                if (ph.currentQueenSquare === ph.square) {
                    phantoms[moverColor] = null;
                } else if (!game.get(ph.square)) {
                    const temp = new Chess(game.fen());
                    temp.remove(ph.currentQueenSquare);
                    temp.put({ type: 'q', color: moverColor }, ph.square);
                    const parts = temp.fen().split(' ');
                    parts[1] = moverColor;
                    const chk = new Chess();
                    if (chk.load(parts.join(' ')) && !chk.in_check()) {
                        parts[1] = opp;
                        game.load(parts.join(' '));
                        board.position(game.fen());
                        phantoms[moverColor] = null;
                        recordMove(`♛↩${ph.square}`, moveCount);
                        showToast(`Time jump: ферзь вернулся на ${ph.square}!`);
                    } else {
                        phantoms[moverColor].turnsLeft = 1;
                    }
                } else {
                    phantoms[moverColor] = null;
                }
            } else {
                phantoms[moverColor] = null;
            }
        }
    }
}

function resetManaAndAbilities() {
    mana = { w: START_MANA, b: START_MANA };
    turnCounter = { w: 0, b: 0 };
    lastCheckBonusTurn = { w: -99, b: -99 };
    castledBonusUsed = { w: false, b: false };
    usedCloseTheDoor = { w: false, b: false };
    cooldowns = {
        w: { onlyUp: 0, cowboy: 0, samurai: 0, timeJump: 0, closeTheDoor: 0, rebalance: 0 },
        b: { onlyUp: 0, cowboy: 0, samurai: 0, timeJump: 0, closeTheDoor: 0, rebalance: 0 }
    };
    armedAbility = null;
    hoveredAbilityId = null;
    lassoState = null;
    phantoms = { w: null, b: null };
    doors = { w: null, b: null };
    rebalanceState = null;
    setSamuraiFlashSquares([]);
    updateAbilityUI();
    renderBoardOverlays();
}

function serializeAbilityState() {
    return {
        mana,
        turnCounter,
        lastCheckBonusTurn,
        castledBonusUsed,
        usedCloseTheDoor,
        cooldowns,
        lassoState,
        phantoms,
        doors,
        rebalanceState,
        samuraiFlashSquares
    };
}

function applySerializedAbilityState(state) {
    if (!state) return;
    mana = state.mana || mana;
    turnCounter = state.turnCounter || turnCounter;
    lastCheckBonusTurn = state.lastCheckBonusTurn || lastCheckBonusTurn;
    castledBonusUsed = state.castledBonusUsed || castledBonusUsed;
    usedCloseTheDoor = state.usedCloseTheDoor || usedCloseTheDoor;
    cooldowns = state.cooldowns || cooldowns;
    lassoState = state.lassoState || null;
    phantoms = state.phantoms || { w: null, b: null };
    doors = state.doors || { w: null, b: null };
    rebalanceState = state.rebalanceState || null;
    setSamuraiFlashSquares(state.samuraiFlashSquares || []);
}

function syncAbilityStateOnline(extra = {}) {
    if (!isOnlineMode || !currentRoomId) return;

    const state = serializeAbilityState();
    if (['buffOnly', 'customMove', 'midRebalance', 'stateSync'].includes(extra.kind)) {
        socket.emit('move', {
            roomId: currentRoomId,
            move: { stateOnly: true, abilityState: state },
            fen: game.fen()
        });
    }

    socket.emit('abilitySync', {
        roomId: currentRoomId,
        fen: game.fen(),
        state,
        ...extra
    });
}
