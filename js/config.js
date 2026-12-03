// Константы: мана, способности

const MAX_MANA = 1000;
const START_MANA = 100;
const PASSIVE_MANA = 40;
const CHECK_BONUS = 35;
const CHECK_COOLDOWN_TURNS = 3;
const CASTLE_BONUS = 60;
const TIME_JUMP_PENALTY = 150;
const ABILITY_COOLDOWN = 3;

const CAPTURE_MANA = {
    p: { gain: 30, loss: 15 },
    n: { gain: 110, loss: 65 },
    b: { gain: 110, loss: 65 },
    r: { gain: 180, loss: 110 },
    q: { gain: 300, loss: 200 }
};

const ABILITIES = [
    { id: 'onlyUp', piece: 'Пешка', name: 'Only Up', cost: 140, desc: 'Прыжок пешки через вражескую фигуру перед ней' },
    { id: 'cowboy', piece: 'Конь', name: 'Cowboy', cost: 320, desc: 'После хода лассо захватывает соседних врагов на 1 ход' },
    { id: 'samurai', piece: 'Слон', name: 'Samurai', cost: 460, desc: 'Симметричная тень слона убивает врага и исчезает' },
    { id: 'timeJump', piece: 'Ферзь', name: 'Time jump', cost: 580, desc: 'Бессмертная копия, возврат через 2 хода (срыв: -150 маны)' },
    { id: 'closeTheDoor', piece: 'Ладья', name: 'Close the door', cost: 780, desc: '1/партию, не под шахом: щит короля на 3 хода врага' },
    { id: 'rebalance', piece: 'Король', name: 'Rebalance', cost: 920, desc: 'После вашего хода — ход переманенной фигурой врага' }
];

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
