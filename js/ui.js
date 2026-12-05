// Обновление интерфейса и подсветки на доске

const getManaTier = (val) => {
    if (val <= 250) return 1;
    if (val <= 500) return 2;
    if (val <= 750) return 3;
    return 4;
};

function showToast(msg) {
    const banner = document.getElementById('ability-banner');
    const text = document.getElementById('ability-banner-text');
    const cancelBtn = document.getElementById('ability-banner-cancel');
    if (!banner || !text) return;
    text.textContent = msg;
    cancelBtn.style.display = 'none';
    banner.classList.remove('hidden');
    clearTimeout(statusToastTimeout);
    statusToastTimeout = setTimeout(() => {
        if (!armedAbility && !rebalanceState) banner.classList.add('hidden');
    }, 2800);
}

function getPreviewCost() {
    let activeId = null;
    if (armedAbility === 'timeJumpSelect') activeId = 'timeJump';
    else if (armedAbility === 'rebalanceSelect') activeId = 'rebalance';
    else if (armedAbility) activeId = armedAbility;
    else if (hoveredAbilityId) activeId = hoveredAbilityId;

    if (!activeId) return 0;
    const ab = ABILITIES.find(a => a.id === activeId);
    return ab ? ab.cost : 0;
}

function updateManaBarPreview() {
    const fill = document.getElementById('player-mana-fill');
    const spend = document.getElementById('player-mana-spend');
    const text = document.getElementById('player-mana-text');
    if (!fill || !spend || !text) return;

    const myMana = mana[userColor];
    const previewCost = getPreviewCost();

    if (previewCost > 0 && myMana >= previewCost) {
        const afterMana = Math.max(0, myMana - previewCost);
        const remainPct = (afterMana / MAX_MANA) * 100;
        const spendPct = ((myMana - afterMana) / MAX_MANA) * 100;
        fill.style.width = `${remainPct}%`;
        spend.style.left = `${remainPct}%`;
        spend.style.width = `${spendPct}%`;
        text.textContent = `${myMana} → ${afterMana} / ${MAX_MANA}`;
    } else {
        fill.style.width = `${(myMana / MAX_MANA) * 100}%`;
        spend.style.left = '0%';
        spend.style.width = '0%';
        text.textContent = `${myMana} / ${MAX_MANA}`;
    }
}

function updateAbilityUI() {
    const oppColor = getOpponentColor(userColor);
    const oppMana = mana[oppColor];
    const tier = getManaTier(oppMana);
    const tierRanges = { 1: '0–250', 2: '251–500', 3: '501–750', 4: '751–1000' };
    const oppGlow = document.getElementById('opponent-avatar-glow');
    const oppTierText = document.getElementById('opponent-tier-text');
    const oppLabel = document.getElementById('opponent-label');
    if (oppGlow && oppTierText && oppLabel) {
        oppGlow.className = `opponent-avatar tier-${tier}`;
        oppTierText.textContent = `Уровень маны: ${tierRanges[tier]}`;
        if (isRankedMatch && matchPlayers && matchPlayers[oppColor]) {
            const oppInfo = matchPlayers[oppColor];
            oppLabel.textContent = `${oppInfo.login} (${oppInfo.rating})`;
        } else {
            oppLabel.textContent = isOnlineMode ? 'Соперник (Онлайн)' : 'Бот (Stockfish)';
        }
    }

    const resignBtn = document.getElementById('btn-resign-online');
    if (resignBtn) {
        resignBtn.style.display = (isOnlineMode && !onlineGameEnded) ? 'block' : 'none';
    }

    const fxEl = document.getElementById('active-effects-text');
    if (fxEl) {
        const parts = [];
        if (phantoms[userColor]) parts.push(`Фантом: ${phantoms[userColor].turnsLeft} х.`);
        if (phantoms[oppColor]) parts.push(`Фантом врага: ${phantoms[oppColor].turnsLeft} х.`);
        if (doors[userColor]) parts.push(`Ваш щит: ${doors[userColor].turnsLeft} х.`);
        if (doors[oppColor]) parts.push(`Щит врага: ${doors[oppColor].turnsLeft} х.`);
        if (lassoState) parts.push(`Лассо на ${lassoState.knightSquare}`);
        if (samuraiFlashSquares.length) parts.push(`Тень самурая: ${samuraiFlashSquares.join(', ')}`);
        fxEl.textContent = parts.join(' | ');
    }

    const isMyTurn = !game.game_over() && !onlineGameEnded && game.turn() === userColor;
    const myCooldowns = cooldowns[userColor];
    ABILITIES.forEach(ab => {
        const btn = document.getElementById(`ab-btn-${ab.id}`);
        const cdEl = document.getElementById(`ab-cd-${ab.id}`);
        if (!btn || !cdEl) return;

        const cd = myCooldowns[ab.id];
        let disabled = !isMyTurn || mana[userColor] < ab.cost || cd > 0;
        let extraText = cd > 0 ? `Перезарядка: ${cd} ход(а)` : '';

        if (rebalanceState && rebalanceState.phase === 'needCharmedMove') {
            disabled = true;
        }
        if (ab.id === 'timeJump' && phantoms[userColor]) {
            disabled = true;
            extraText = `Копия активна (${phantoms[userColor].turnsLeft} х.)`;
        }
        if (ab.id === 'closeTheDoor') {
            if (usedCloseTheDoor[userColor]) {
                disabled = true;
                extraText = 'Использовано (1/партию)';
            } else if (game.in_check()) {
                disabled = true;
                extraText = 'Нельзя под шахом';
            }
        }
        if (ab.id === 'rebalance' && rebalanceState) {
            disabled = true;
        }

        btn.disabled = disabled;
        if (disabled && hoveredAbilityId === ab.id) hoveredAbilityId = null;

        btn.classList.toggle('active',
            armedAbility === ab.id ||
            (ab.id === 'timeJump' && armedAbility === 'timeJumpSelect') ||
            (ab.id === 'rebalance' && armedAbility === 'rebalanceSelect')
        );
        cdEl.textContent = extraText;
    });

    updateManaBarPreview();

    const banner = document.getElementById('ability-banner');
    const bannerText = document.getElementById('ability-banner-text');
    const cancelBtn = document.getElementById('ability-banner-cancel');
    if (banner && bannerText && cancelBtn) {
        if (rebalanceState && rebalanceState.controller === userColor) {
            banner.classList.remove('hidden');
            if (rebalanceState.phase === 'needOwnMove') {
                bannerText.textContent = `Rebalance (${rebalanceState.targetSquare}): сделайте ход своей фигурой.`;
                cancelBtn.style.display = 'none';
            } else {
                bannerText.textContent = `Rebalance: походите переманенной фигурой (${rebalanceState.targetSquare})!`;
                cancelBtn.textContent = 'Пропустить';
                cancelBtn.style.display = 'inline-block';
            }
        } else if (armedAbility) {
            banner.classList.remove('hidden');
            cancelBtn.textContent = 'Отмена';
            cancelBtn.style.display = 'inline-block';
            const hints = {
                onlyUp: 'Only Up: переместите пешку через вражескую фигуру перед ней.',
                cowboy: 'Cowboy: походите конём — он захватит лассо соседние фигуры врага.',
                samurai: 'Samurai: походите слоном — его тень атакует симметрично.',
                timeJumpSelect: 'Time jump: выберите ферзя для создания фантомной копии.',
                rebalanceSelect: 'Rebalance: кликните по вражеской фигуре (кроме короля).'
            };
            bannerText.textContent = hints[armedAbility] || '';
        } else {
            banner.classList.add('hidden');
        }
    }
}

function renderBoardOverlays() {
    $('#board .ability-overlay').remove();

    const addOverlay = (sq, cls, text = '') => {
        const el = $(`#board .square-${sq}`);
        if (!el.length) return;
        el.css('position', 'relative');
        const div = $(`<div class="ability-overlay ${cls}">${text}</div>`);
        el.append(div);
    };

    ['w', 'b'].forEach(c => {
        if (phantoms[c]) addOverlay(phantoms[c].square, 'overlay-phantom', 'Ф');
    });

    ['w', 'b'].forEach(c => {
        if (doors[c]) {
            const kSq = getSquaresOfPiece('k', c)[0];
            if (kSq) {
                addOverlay(kSq, 'overlay-door-king');
                const { f, r } = sqToCoords(kSq);
                for (let df = -1; df <= 1; df++) {
                    for (let dr = -1; dr <= 1; dr++) {
                        if (df === 0 && dr === 0) continue;
                        const adj = coordsToSq(f + df, r + dr);
                        if (adj) addOverlay(adj, 'overlay-door-ring');
                    }
                }
            }
        }
    });

    if (lassoState) {
        addOverlay(lassoState.knightSquare, 'overlay-lasso-knight');
        lassoState.trappedSquares.forEach(sq => addOverlay(sq, 'overlay-lasso-trapped'));
    }

    if (armedAbility === 'onlyUp') {
        const teamClass = userColor === 'w'
            ? 'magic-team-white'
            : 'magic-team-black';

        getSquaresOfPiece('p', userColor).forEach(pSq => {
            const jSq = getOnlyUpTarget(pSq, userColor);

            if (jSq) {
                const particles = `
                    <span class="magic-particle particle-1">✦</span>
                    <span class="magic-particle particle-2">✧</span>
                    <span class="magic-particle particle-3">✦</span>
                    <span class="magic-particle particle-4">✧</span>
                    <span class="magic-particle particle-5">✦</span>
                `;

                addOverlay(
                    pSq,
                    `overlay-onlyup-source ${teamClass}`,
                    particles
                );

                addOverlay(
                    jSq,
                    `overlay-onlyup-target ${teamClass}`
                );
            }
        });
    }

    if (armedAbility === 'rebalanceSelect') {
        const opp = getOpponentColor(userColor);
        ['p', 'n', 'b', 'r', 'q'].forEach(t => {
            getSquaresOfPiece(t, opp).forEach(sq => addOverlay(sq, 'overlay-rebalance-target'));
        });
    }
    if (rebalanceState) {
        addOverlay(rebalanceState.targetSquare, 'overlay-rebalance-target');
        if (rebalanceState.phase === 'needCharmedMove' && rebalanceState.controller === userColor) {
            getCharmedMoves(rebalanceState.targetSquare).forEach(mSq => {
                addOverlay(mSq, 'overlay-rebalance-move');
            });
        }
    }

    samuraiFlashSquares.forEach(sq => addOverlay(sq, 'overlay-samurai-flash', '✕'));
}
