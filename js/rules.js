// Правила способностей: допустимые ходы и проверки

function setSamuraiFlashSquares(squares) {
    samuraiFlashSquares = squares;
    if (samuraiFlashTimeout !== null) clearTimeout(samuraiFlashTimeout);
    samuraiFlashTimeout = null;
    if (squares.length > 0) {
        samuraiFlashTimeout = window.setTimeout(() => {
            samuraiFlashSquares = [];
            samuraiFlashTimeout = null;
            updateAbilityUI();
            renderBoardOverlays();
        }, 900);
    }
}

function clearLassoIfKnightGone() {
    if (!lassoState) return;
    const knight = game.get(lassoState.knightSquare);
    if (!knight || knight.type !== 'n' || knight.color !== lassoState.ownerColor) {
        lassoState = null;
    }
}

function getSquaresOfPiece(type, color) {
    const res = [];
    for (const f of FILES) {
        for (let r = 1; r <= 8; r++) {
            const sq = `${f}${r}`;
            const p = game.get(sq);
            if (p && p.type === type && p.color === color) res.push(sq);
        }
    }
    return res;
}

function isCustomMoveSafeForOwnKing(fromSq, toSq, color, newType) {
    const temp = new Chess(game.fen());
    const moving = temp.get(fromSq);
    if (!moving) return false;
    temp.remove(fromSq);
    temp.put({ type: newType || moving.type, color: moving.color }, toSq);
    const parts = temp.fen().split(' ');
    parts[1] = color;
    parts[3] = '-';
    const checkBoard = new Chess();
    if (!checkBoard.load(parts.join(' '))) return false;
    return !checkBoard.in_check();
}

function getOnlyUpTarget(fromSq, color) {
    const p = game.get(fromSq);
    if (!p || p.type !== 'p' || p.color !== color) return null;
    const { f, r } = sqToCoords(fromSq);
    const dir = color === 'w' ? 1 : -1;
    const frontSq = coordsToSq(f, r + dir);
    const jumpSq = coordsToSq(f, r + 2 * dir);
    if (!frontSq || !jumpSq) return null;

    const frontPiece = game.get(frontSq);
    if (!frontPiece || frontPiece.color === color) return null;
    if (game.get(jumpSq) || isPhantomSquare(jumpSq)) return null;

    const promoted = (jumpSq[1] === '8' || jumpSq[1] === '1') ? 'q' : 'p';
    if (!isCustomMoveSafeForOwnKing(fromSq, jumpSq, color, promoted)) return null;
    return jumpSq;
}

function getCharmedMoves(fromSq) {
    const p = game.get(fromSq);
    if (!p || !rebalanceState) return [];
    const controller = rebalanceState.controller;
    const origOwner = rebalanceState.originalOwner;
    const { f, r } = sqToCoords(fromSq);
    const candidates = [];

    const tryPush = (nf, nr) => {
        const tSq = coordsToSq(nf, nr);
        if (!tSq || isPhantomSquare(tSq)) return false;
        const occupant = game.get(tSq);
        if (occupant) {
            if (occupant.color === controller) return false;
            if (occupant.type === 'k') return false;
            candidates.push(tSq);
            return false;
        } else {
            candidates.push(tSq);
            return true;
        }
    };

    if (p.type === 'n') {
        [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]].forEach(([df, dr]) => tryPush(f + df, r + dr));
    } else if (p.type === 'b' || p.type === 'q') {
        [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([df, dr]) => {
            for (let s = 1; s < 8; s++) if (!tryPush(f + df * s, r + dr * s)) break;
        });
    }
    if (p.type === 'r' || p.type === 'q') {
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([df, dr]) => {
            for (let s = 1; s < 8; s++) if (!tryPush(f + df * s, r + dr * s)) break;
        });
    }
    if (p.type === 'p') {
        const dir = origOwner === 'w' ? 1 : -1;
        const startRank = origOwner === 'w' ? 1 : 6;
        const oneAhead = coordsToSq(f, r + dir);
        if (oneAhead && oneAhead[1] !== '1' && oneAhead[1] !== '8' && !game.get(oneAhead) && !isPhantomSquare(oneAhead)) {
            candidates.push(oneAhead);
            if (r === startRank) {
                const twoAhead = coordsToSq(f, r + 2 * dir);
                if (twoAhead && !game.get(twoAhead) && !isPhantomSquare(twoAhead)) candidates.push(twoAhead);
            }
        }
        [-1, 1].forEach(df => {
            const diag = coordsToSq(f + df, r + dir);
            if (diag && diag[1] !== '1' && diag[1] !== '8') {
                const occ = game.get(diag);
                if (occ && occ.color === origOwner && occ.type !== 'k' && !isPhantomSquare(diag)) {
                    candidates.push(diag);
                }
            }
        });
    }

    return candidates.filter(tSq => {
        const sim1 = new Chess(game.fen());
        sim1.remove(fromSq);
        sim1.put({ type: p.type, color: controller }, tSq);
        const p1 = sim1.fen().split(' ');
        p1[1] = origOwner;
        p1[3] = '-';
        const chkOrig = new Chess();
        if (chkOrig.load(p1.join(' ')) && chkOrig.in_check()) return false;

        const sim2 = new Chess(game.fen());
        sim2.remove(fromSq);
        sim2.put({ type: p.type, color: origOwner }, tSq);
        const p2 = sim2.fen().split(' ');
        p2[1] = controller;
        p2[3] = '-';
        const chkCtrl = new Chess();
        if (!chkCtrl.load(p2.join(' ')) || chkCtrl.in_check()) return false;

        return true;
    });
}

function moveChecksColor(moveObj, targetKingColor) {
    const temp = new Chess(game.fen());
    const m = temp.move({ from: moveObj.from, to: moveObj.to, promotion: moveObj.promotion || 'q' });
    if (!m) return false;
    const parts = temp.fen().split(' ');
    parts[1] = targetKingColor;
    const checkBoard = new Chess();
    if (!checkBoard.load(parts.join(' '))) return true;
    return checkBoard.in_check();
}

function isMoveAllowedByAbilities(moveObj, movingColor) {
    if (isPhantomSquare(moveObj.to)) {
        return { ok: false, reason: 'Нельзя занять клетку бессмертной фантомной копии!' };
    }
    if (doors[movingColor]) {
        const piece = game.get(moveObj.from);
        if (piece && piece.type === 'k') {
            return { ok: false, reason: '«Close the door»: ваш король не может двигаться!' };
        }
    }
    const opp = getOpponentColor(movingColor);
    if (doors[opp] && moveChecksColor(moveObj, opp)) {
        return { ok: false, reason: '«Close the door»: щит ладьи блокирует атаку на короля!' };
    }
    if (lassoState && lassoState.trappedColor === movingColor && lassoState.trappedSquares.includes(moveObj.from)) {
        if (moveObj.to === lassoState.knightSquare) {
            return { ok: false, reason: 'Пойманная фигура не может съесть коня ;)' };
        }
        const kC = sqToCoords(lassoState.knightSquare);
        const tC = sqToCoords(moveObj.to);
        if (Math.max(Math.abs(kC.f - tC.f), Math.abs(kC.r - tC.r)) > 1) {
            return { ok: false, reason: 'Фигура в лассо Ковбоя: ход только вокруг коня!' };
        }
    }
    return { ok: true };
}
