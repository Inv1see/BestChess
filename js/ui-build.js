// Создание панели маны и способностей (HTML; стили лежат в style.css)

function setWideGameLayout(enabled) {
    const gs = document.getElementById('game-screen');
    if (!gs) return;
    gs.classList.toggle('game-wide-mode', enabled);
    if (gs.parentElement && gs.parentElement !== document.body) {
        gs.parentElement.classList.toggle('game-wide-mode', enabled);
    }
}

function injectManaAndAbilitiesUI() {
    if (document.getElementById('abilities-sidebar')) return;

    const boardEl = document.getElementById('board');
    if (!boardEl) return;
    const boardParent = boardEl.parentNode;

    const arena = document.createElement('div');
    arena.className = 'chess-arena';

    const boardCol = document.createElement('div');
    boardCol.className = 'board-column';

    const oppBar = document.createElement('div');
    oppBar.className = 'opponent-bar';
    oppBar.id = 'opponent-mana-bar';
    oppBar.innerHTML = `
        <div class="opponent-identity">
            <div class="opponent-avatar tier-1" id="opponent-avatar-glow">♟</div>
            <div>
                <div id="opponent-label">Соперник</div>
                <div class="opponent-tier-label" id="opponent-tier-text">Мана: 0–250</div>
            </div>
        </div>
        <div id="active-effects-text"></div>
    `;

    const manaWrap = document.createElement('div');
    manaWrap.className = 'mana-bar-wrapper';
    manaWrap.innerHTML = `
        <div class="mana-bar-fill" id="player-mana-fill"></div>
        <div class="mana-bar-spend" id="player-mana-spend"></div>
        <div class="mana-bar-text"><span id="player-mana-text">100 / 1000</span></div>
    `;

    const banner = document.createElement('div');
    banner.className = 'ability-banner hidden';
    banner.id = 'ability-banner';
    banner.innerHTML = `
        <span id="ability-banner-text"></span>
        <button type="button" id="ability-banner-cancel">Отмена</button>
    `;

    const sidebar = document.createElement('div');
    sidebar.className = 'abilities-sidebar';
    sidebar.id = 'abilities-sidebar';
    sidebar.innerHTML = `<div class="abilities-sidebar-title">Способности</div>`;

    ABILITIES.forEach(ab => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ability-btn';
        btn.id = `ab-btn-${ab.id}`;
        btn.innerHTML = `
            <div class="ability-btn-top">
                <span>${ab.piece} — ${ab.name}</span>
                <span class="ability-cost-badge">${ab.cost} маны</span>
            </div>
            <div class="ability-btn-desc">${ab.desc}</div>
            <div class="ability-cd-badge" id="ab-cd-${ab.id}"></div>
        `;
        btn.addEventListener('click', () => handleAbilityButtonClick(ab.id));
        btn.addEventListener('mouseenter', () => {
            if (!btn.disabled) {
                hoveredAbilityId = ab.id;
                updateManaBarPreview();
            }
        });
        btn.addEventListener('mouseleave', () => {
            if (hoveredAbilityId === ab.id) {
                hoveredAbilityId = null;
                updateManaBarPreview();
            }
        });
        sidebar.appendChild(btn);
    });

    const resignBtn = document.createElement('button');
    resignBtn.type = 'button';
    resignBtn.id = 'btn-resign-online';
    resignBtn.textContent = 'Сдаться';
    resignBtn.addEventListener('click', () => {
        if (!isOnlineMode || !currentRoomId || onlineGameEnded) return;
        if (confirm('Вы уверены, что хотите сдаться?')) {
            if (!socket.connected) {
                showToast('Нет соединения с сервером. Сдача не отправлена.');
                return;
            }

            resignBtn.disabled = true;
            resignBtn.textContent = 'Отправляем...';
            socket.timeout(5000).emit('resign', { roomId: currentRoomId }, (error, response) => {
                if (!error && response && response.ok) return;
                if (onlineGameEnded) return;

                resignBtn.disabled = false;
                resignBtn.textContent = 'Сдаться';
                showToast(error
                    ? 'Сервер не подтвердил сдачу. Попробуйте ещё раз.'
                    : 'Сдача не принята сервером. Игра продолжится.');
            });
        }
    });
    sidebar.appendChild(resignBtn);

    boardParent.insertBefore(arena, boardEl);
    boardCol.appendChild(oppBar);
    boardCol.appendChild(boardEl);
    boardCol.appendChild(manaWrap);
    boardCol.appendChild(banner);
    arena.appendChild(boardCol);
    arena.appendChild(sidebar);
    const historyEl = document.getElementById('move-history');
    if (historyEl) {
        boardCol.appendChild(historyEl);
    }

    document.getElementById('ability-banner-cancel').addEventListener('click', () => {
        if (rebalanceState && rebalanceState.phase === 'needCharmedMove') {
            skipCharmedMove();
            return;
        }
        armedAbility = null;
        hoveredAbilityId = null;
        updateAbilityUI();
        renderBoardOverlays();
    });

    if (!document.getElementById('ranked-search-modal')) {
        const rankedModal = document.createElement('div');
        rankedModal.id = 'ranked-search-modal';
        rankedModal.innerHTML = `
            <div class="ranked-search-box">
                <h3>Поиск рейтинговой игры</h3>
                <p id="ranked-search-info">Подбираем соперника по вашему рейтингу...</p>
                <button type="button" id="cancel-ranked-btn">Отмена</button>
            </div>
        `;
        document.body.appendChild(rankedModal);

        document.getElementById('cancel-ranked-btn').addEventListener('click', () => {
            socket.emit('cancelRanked');
            rankedModal.style.display = 'none';
        });
    }
}
