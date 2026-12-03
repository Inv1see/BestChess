// Общее состояние партии и мелкие помощники

let board = null;
const menuScreen = document.getElementById('main-menu');
const game = new Chess();

const moveHistory = document.getElementById('move-history');
let moveCount = 1;
let userColor = 'w';

let stockfish = null;

let mana = { w: START_MANA, b: START_MANA };
let turnCounter = { w: 0, b: 0 };
let lastCheckBonusTurn = { w: -99, b: -99 };
let castledBonusUsed = { w: false, b: false };
let usedCloseTheDoor = { w: false, b: false };
let cooldowns = {
    w: { onlyUp: 0, cowboy: 0, samurai: 0, timeJump: 0, closeTheDoor: 0, rebalance: 0 },
    b: { onlyUp: 0, cowboy: 0, samurai: 0, timeJump: 0, closeTheDoor: 0, rebalance: 0 }
};

let armedAbility = null;
let hoveredAbilityId = null;
let lassoState = null;
let phantoms = { w: null, b: null };
let doors = { w: null, b: null };
let rebalanceState = null;
let samuraiFlashSquares = [];
let samuraiFlashTimeout = null;
let statusToastTimeout = null;

// ========== СОСТОЯНИЕ ОНЛАЙН И РЕЙТИНГОВОЙ ИГРЫ ==========
let currentRoomId = null;
let isOnlineMode = false;
let isRankedMatch = false;
let matchPlayers = null;
let gameEndReported = false;
let onlineGameEnded = false;

const sqToCoords = (sq) => ({ f: FILES.indexOf(sq[0]), r: parseInt(sq[1], 10) - 1 });
const coordsToSq = (f, r) => (f >= 0 && f < 8 && r >= 0 && r < 8) ? `${FILES[f]}${r + 1}` : null;
const isPhantomSquare = (sq) => (phantoms.w && phantoms.w.square === sq) || (phantoms.b && phantoms.b.square === sq);
const getOpponentColor = (c) => (c === 'w' ? 'b' : 'w');

const clampMana = (val) => Math.max(0, Math.min(MAX_MANA, val));
const addMana = (color, amount) => { mana[color] = clampMana(mana[color] + amount); };
