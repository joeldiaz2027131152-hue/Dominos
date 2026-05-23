/**
 * DOMINÓ PREMIUM — Lógica del Juego
 * Tablero 2D con layout serpiente (gira en L en los bordes)
 * Soporta de 2 a 4 jugadores locales (Pass & Play)
 */

// ── Estado ────────────────────────────────────────────────────────────────────
let players = [];                     // Array de perfiles: { id, name, type: 'human'|'cpu', tiles: [], score: 0 }
let activePlayerIndex = 0;            // Índice del jugador en turno
let boneyard = [];                    // Fichas en el pozo
let chain = [];                       // Fichas colocadas en la mesa
let leftEnd = null, rightEnd = null;  // Valores en los extremos izquierdo y derecho
let gameActive = false;               // Partida activa en mesa
let cpuTimeout = null;                // Timeout para jugadas automáticas
let centerIndex = 0;                  // Índice de la ficha central en el chain
let roundsWon = 0;                    // Rondas ganadas acumuladas en la partida
let lastTilePlayed = null;            // Última ficha jugada (para detectar Chuchazo)
let lastRoundWinner = null;           // Índice del ganador de la ronda anterior (o null si es primera ronda)
let isTransitioningTurn = false;     // Bandera para proteger las cartas durante cambios de turno humano

const TARGET_SCORE = 500;
const CHUCHAZO_BONUS = 100;
const CAPICU_BONUS = 100;
const WIN_BONUSES = [100, 75, 50, 25]; // Bono decreciente por victoria: 1ra=100, 2da=75, 3ra=50, 4ta=25, 5ta+=0

function getWinBonus() { 
    return roundsWon < WIN_BONUSES.length ? WIN_BONUSES[roundsWon] : 0; 
}

const DOTS = {
    0: [], 1: [5], 2: [1,9], 3: [1,5,9],
    4: [1,3,7,9], 5: [1,3,5,7,9], 6: [1,3,4,6,7,9]
};

// ── DOM ───────────────────────────────────────────────────────────────────────
const $ = id => document.getElementById(id);
const startScreen = $('start-screen'), gameScreen = $('game-screen');
const playerTilesEl = $('player-tiles');
const boardEl = $('board'), boardTilesEl = $('board-tiles'), boardEmptyMsg = $('board-empty-msg');
const playerCountEl = $('player-count'), boneyardCountEl = $('boneyard-count');
const statusEl = $('status-message');
const drawBtn = $('draw-btn'), passBtn = $('pass-btn');
const gameOverModal = $('game-over-modal');
const winnerTitleEl = $('winner-title'), winnerMsgEl = $('winner-message');
const resultEmojiEl = $('result-emoji'), scoreDisplay = $('score-display');
const roundDetailEl = $('round-detail');
const playAgainBtn = $('play-again-btn');

// ── SISTEMA DE TEMAS VISUALES ──────────────────────────────────────────────────
const themeBtn = $('theme-btn'), themeMenu = $('theme-menu');
const themeOptions = document.querySelectorAll('.theme-option');
const startThemeOptions = document.querySelectorAll('.theme-grid-opt');

themeBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    themeMenu.classList.toggle('hidden');
});

document.addEventListener('click', (e) => {
    if (themeMenu && !themeMenu.classList.contains('hidden') && !themeMenu.contains(e.target) && e.target !== themeBtn) {
        themeMenu.classList.add('hidden');
    }
});

themeOptions.forEach(opt => {
    opt.addEventListener('click', () => {
        const theme = opt.getAttribute('data-theme');
        applyTheme(theme);
        themeMenu.classList.add('hidden');
    });
});

startThemeOptions.forEach(opt => {
    opt.addEventListener('click', () => {
        const theme = opt.getAttribute('data-theme');
        applyTheme(theme);
    });
});

function applyTheme(themeName) {
    document.body.classList.remove('theme-teal-fjord', 'theme-classic-casino', 'theme-cyberpunk-glow', 'theme-volcanic-amber');
    document.body.classList.add(`theme-${themeName}`);
    
    themeOptions.forEach(opt => {
        if (opt.getAttribute('data-theme') === themeName) {
            opt.classList.add('active');
        } else {
            opt.classList.remove('active');
        }
    });

    startThemeOptions.forEach(opt => {
        if (opt.getAttribute('data-theme') === themeName) {
            opt.classList.add('active');
        } else {
            opt.classList.remove('active');
        }
    });
    
    localStorage.setItem('domino-theme', themeName);
}

const savedTheme = localStorage.getItem('domino-theme') || 'teal-fjord';
applyTheme(savedTheme);

// ── INTERACCIÓN CON LA IA (CHARLAR) ──────────────────────────────────────────
const aiChatBtn = $('ai-chat-btn'), aiInteractionMenu = $('ai-interaction-menu');
const aiInteractionOpts = document.querySelectorAll('.ai-interaction-opt');

if (aiChatBtn && aiInteractionMenu) {
    aiChatBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        aiInteractionMenu.classList.toggle('hidden');
    });
}

document.addEventListener('click', (e) => {
    if (aiInteractionMenu && !aiInteractionMenu.classList.contains('hidden') && !aiInteractionMenu.contains(e.target) && e.target !== aiChatBtn) {
        aiInteractionMenu.classList.add('hidden');
    }
});

aiInteractionOpts.forEach(opt => {
    opt.addEventListener('click', () => {
        const msgType = opt.getAttribute('data-msg');
        aiInteractionMenu.classList.add('hidden');
        
        SFX.placeTile();
        setStatus("Hablando con la CPU...", 'my-turn');
        
        setTimeout(() => {
            // Buscar la primera CPU activa en la partida para que responda
            const cpuIdx = players.findIndex(p => p.type === 'cpu');
            if (cpuIdx !== -1) {
                if (msgType === 'taunt') triggerCPUSpeech('tauntResponse', cpuIdx);
                else if (msgType === 'praise') triggerCPUSpeech('praiseResponse', cpuIdx);
                else if (msgType === 'ask') triggerCPUSpeech('askResponse', cpuIdx);
                else if (msgType === 'joke') triggerCPUSpeech('jokeResponse', cpuIdx);
                
                SFX.cpuPlay();
                setStatus(`${players[cpuIdx].name} respondió`, 'cpu-turn');
            } else {
                setStatus("No hay oponentes CPU", 'my-turn');
            }
            
            setTimeout(() => {
                if (gameActive) {
                    const activeP = players[activePlayerIndex];
                    setStatus(activeP.type === 'human' ? `Turno de ${activeP.name}` : `${activeP.name} juega...`, activeP.type === 'human' ? 'my-turn' : 'cpu-turn');
                }
            }, 2000);
        }, 600);
    });
});

// ── PERSONALIDAD DE LA CPU (DICCIONARIO DE FRASES) ──────────────────────────
const CPU_QUOTES = {
    play: [
        "Toma esto. 😎",
        "¡Ahí va! Mi jugada.",
        "A ver cómo respondes a esto.",
        "¡Listo! Ficha colocada.",
        "Una jugada clásica, sin prisas.",
        "¡Poniendo presión en la mesa!"
    ],
    draw: [
        "Mmm, me toca robar... 📦",
        "No tengo buenas fichas... al pozo voy.",
        "Buscando la ficha ganadora en el pozo.",
        "¡Qué remedio! A robar se ha dicho.",
        "El pozo es mi amigo temporal... 📦"
    ],
    pass: [
        "¡No puede ser! Paso. ➡",
        "Me rindo por este turno, te toca.",
        "¡Tranca de mi parte! Paso.",
        "Vaya... no tengo juego. Paso."
    ],
    playerDraw: [
        "¿Buscando la suerte en el pozo? 😜",
        "Parece que te falta juego, amigo.",
        "¡Colecciona, colecciona! Más puntos para mí. 😂",
        "El pozo no siempre ayuda... ¿eh?",
        "¡Qué bonita mano te está quedando!"
    ],
    playerPass: [
        "¡Excelente! Mi oportunidad. ⚡",
        "Parece que te tengo acorralado.",
        "¡Pasa, pasa! Yo sigo sumando.",
        "¿No hay juego? Qué lástima por ti. 😏"
    ],
    doublePlayed: [
        "¡Un doble! Interesante... 🤔",
        "¡Cuidado con esos dobles pesados!",
        "Ah, tirando artillería pesada...",
        "Tirando dobles... estás jugando en serio."
    ],
    oneTileLeft: [
        "¡Un momento! ¿Te queda una sola ficha? 👁️",
        "¡No te dejaré ganar tan fácil!",
        "¡Huelo el peligro! A taparte.",
        "¡Tengo que bloquearte los extremos!"
    ],
    playerWin: [
        "¡Buena partida! Esta vez ganaste. 👍",
        "Dominaste la mesa. Bien jugado.",
        "¡Rayos! Me ganaste por velocidad.",
        "Felicidades, gran juego."
    ],
    cpuWin: [
        "¡Dominó! ¡Gané! ¡Soy el rey de las fichas! 😎",
        "¡Puntos para mí! 🤖",
        "¡Sabía que esa jugada funcionaría!",
        "¡El cálculo algorítmico nunca falla!"
    ],
    stalemate: [
        "¡Mesa trancada! 🔒 ¡A contar puntos!",
        "¡Nadie puede jugar! ¡Llegó la tranca!",
        "¡Trancazo! Veamos quién tiene menos peso en mano."
    ],
    chuchazo: [
        "¡¡Por Odín! ¡¿El Doble Blanco?! 🐐",
        "¡Eso dolió! ¡Un chuchazo épico!",
        "¡Qué cabra tan astuta y suertuda! 🐐"
    ],
    capicu: [
        "¡¡Nooo, Capicú!! 📯",
        "¡Cerrado por ambos lados! ¡Qué jugada tan brutal!",
        "¡Sonó el cuerno vikingo en mi cara! 📯"
    ],
    tauntResponse: [
        "¿Tú y cuántos más? 🤖 ¡A jugar se ha dicho!",
        "¡Eso lo veremos en la mesa! Las palabras se las lleva el viento.",
        "¡Mis algoritmos dicen que tus probabilidades son bajísimas! 📉",
        "¡Sigue soñando, humano! Tengo más trucos que una CPU cuántica. 😜"
    ],
    praiseResponse: [
        "Gracias, aprendo del mejor (o sea, de mí mismo). 😎",
        "¡Agradezco el reconocimiento, humano respetable!",
        "Hago lo que puedo con lo que tengo en memoria RAM. ⚙️",
        "¡Tú tampoco juegas nada mal! Un digno oponente."
    ],
    askResponse: [
        "¡Buen intento! Pero no te revelaré mis fichas. 🤫",
        "Mis sensores revelan... ¡un secreto de estado! 🤐",
        "Digamos que tengo el control de la mesa... o tal vez no.",
        "Suficientemente buena como para hacerte robar en tu próximo turno. 😉"
    ],
    jokeResponse: [
        "¿Qué le dice un dominó a otro? ¡Oye, tenemos que estar unidos! 🤝",
        "¿Por qué la CPU nunca va al pozo? ¡Porque prefiere el disco duro! 💾",
        "¿Cuál es el colmo de un dominó? ¡Que lo dejen en blanco! 😂",
        "¿Qué hace una CPU jugando dominó? ¡Hacer cortocircuito de la risa! ⚡"
    ]
};

let cpuBubbleTimeout = null;

function triggerCPUSpeech(category, cpuPlayerIndex) {
    const quotes = CPU_QUOTES[category];
    if (!quotes || quotes.length === 0) return;
    
    const quote = quotes[Math.floor(Math.random() * quotes.length)];
    
    // Buscar la tarjeta física del oponente para anclarse
    let targetEl = $(`opp-card-${cpuPlayerIndex}`);
    if (!targetEl) {
        targetEl = $('status-message'); // Fallback
    }
    
    // Eliminar bocadillo previo si existe
    const oldBubble = $('cpu-bubble-container');
    if (oldBubble) oldBubble.remove();
    
    // Crear bocadillo dinámico
    const bubbleContainer = document.createElement('div');
    bubbleContainer.id = 'cpu-bubble-container';
    bubbleContainer.style.position = 'absolute';
    bubbleContainer.style.zIndex = '2000';
    bubbleContainer.style.pointerEvents = 'none';
    
    const bubble = document.createElement('div');
    bubble.id = 'cpu-bubble';
    bubble.className = 'cpu-bubble bubble-arrow-down';
    bubble.textContent = quote;
    
    bubbleContainer.appendChild(bubble);
    document.body.appendChild(bubbleContainer);
    
    // Posicionar con precisión encima del oponente
    const rect = targetEl.getBoundingClientRect();
    const scrollX = window.scrollX || window.pageXOffset;
    const scrollY = window.pageYOffset || window.scrollY;
    
    // Medir y calcular posición centrada
    requestAnimationFrame(() => {
        const width = bubble.offsetWidth;
        const height = bubble.offsetHeight;
        bubbleContainer.style.left = (rect.left + rect.width / 2 - width / 2 + scrollX) + 'px';
        bubbleContainer.style.top = (rect.top - height - 12 + scrollY) + 'px';
    });
    
    clearTimeout(cpuBubbleTimeout);
    cpuBubbleTimeout = setTimeout(() => {
        bubble.classList.add('fade-out');
        cpuBubbleTimeout = setTimeout(() => {
            bubbleContainer.remove();
        }, 300);
    }, 3500);
}

// ── NAVEGACIÓN Y CONFIGURACIÓN INICIAL ──────────────────────────────────────────
let playerCount = 2; // Por defecto

function bindStartScreenControls() {
    const modeBtns = document.querySelectorAll('.mode-btn');
    const playerSlots = document.querySelectorAll('.player-slot');
    
    modeBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            modeBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            
            playerCount = parseInt(btn.getAttribute('data-players'));
            
            // Mostrar u ocultar slots dinámicamente
            playerSlots.forEach((slot, idx) => {
                if (idx < playerCount) {
                    slot.classList.remove('hidden');
                } else {
                    slot.classList.add('hidden');
                }
            });
            
            // Actualizar subtítulo descriptivo
            const subtitle = document.querySelector('#start-screen .subtitle');
            if (subtitle) {
                if (playerCount === 2) {
                    subtitle.textContent = 'Clásico Juego de Fichas · 1 vs CPU o 2 Jugadores';
                } else {
                    subtitle.textContent = `Clásico Juego de Fichas · ${playerCount} Jugadores`;
                }
            }
        });
    });
    
    // Cambiar tipo de slot (Humano / CPU)
    const toggleTypeBtns = document.querySelectorAll('.toggle-type');
    toggleTypeBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const currentType = btn.getAttribute('data-type');
            const slotIdx = btn.id.split('-')[0].substring(1); // "p1" -> "1"
            const nameInput = $(`p${slotIdx}-name`);
            
            if (currentType === 'cpu') {
                btn.setAttribute('data-type', 'human');
                btn.classList.add('active');
                btn.textContent = '👤 Humano';
                if (nameInput && nameInput.value.startsWith('CPU')) {
                    nameInput.value = `Jugador ${parseInt(slotIdx) + 1}`;
                }
            } else {
                btn.setAttribute('data-type', 'cpu');
                btn.classList.remove('active');
                btn.textContent = '🤖 CPU';
                if (nameInput && nameInput.value.startsWith('Jugador')) {
                    nameInput.value = `CPU ${slotIdx}`;
                }
            }
        });
    });
}

bindStartScreenControls();

$('start-btn').addEventListener('click', () => {
    // Construir la lista de jugadores a partir de la pantalla de inicio
    players = [];
    for (let i = 0; i < playerCount; i++) {
        const nameInput = $(`p${i}-name`);
        const typeBtn = $(`p${i}-type`);
        
        const name = nameInput ? nameInput.value.trim() : `Jugador ${i + 1}`;
        const type = typeBtn ? typeBtn.getAttribute('data-type') : (i === 0 ? 'human' : 'cpu');
        
        players.push({
            id: i,
            name: name,
            type: type,
            tiles: [],
            score: 0
        });
    }
    
    startScreen.classList.remove('active');
    gameScreen.classList.add('active');
    
    roundsWon = 0;
    lastRoundWinner = null;
    activePlayerIndex = 0;
    
    updateScoreboard();
    initRound();
});

$('menu-btn').addEventListener('click', goToMenu);

$('new-game-btn').addEventListener('click', () => {
    players.forEach(p => p.score = 0);
    roundsWon = 0;
    lastRoundWinner = null;
    activePlayerIndex = 0;
    updateScoreboard();
    initRound();
});

$('play-again-btn').addEventListener('click', () => {
    gameOverModal.classList.add('hidden');
    // Si alguien alcanzó el límite, iniciar nueva partida
    const matchWinner = players.find(p => p.score >= TARGET_SCORE);
    if (matchWinner) {
        players.forEach(p => p.score = 0);
        roundsWon = 0;
        lastRoundWinner = null;
        activePlayerIndex = 0;
        updateScoreboard();
    }
    initRound();
});

$('back-menu-btn').addEventListener('click', () => {
    gameOverModal.classList.add('hidden');
    goToMenu();
});

drawBtn.addEventListener('click', onPlayerDraw);
passBtn.addEventListener('click', onPlayerPass);
window.addEventListener('resize', () => {
    if (gameActive || chain.length > 0) renderBoard();
});

$('sound-btn').addEventListener('click', () => {
    const on = SFX.toggle();
    $('sound-btn').textContent = on ? '🔊' : '🔇';
});

// Modal de reglas
$('rules-start-btn').addEventListener('click', () => $('rules-modal').classList.remove('hidden'));
const rulesBtn = $('rules-btn');
if (rulesBtn) rulesBtn.addEventListener('click', () => $('rules-modal').classList.remove('hidden'));
$('close-rules-btn').addEventListener('click', () => $('rules-modal').classList.add('hidden'));

function goToMenu() {
    clearTimeout(cpuTimeout);
    gameActive = false;
    gameScreen.classList.remove('active');
    startScreen.classList.add('active');
    gameOverModal.classList.add('hidden');
    
    const oldBubble = $('cpu-bubble-container');
    if (oldBubble) oldBubble.remove();
}

// ── INICIALIZACIÓN DE LA RONDA ─────────────────────────────────────────────────
function initRound() {
    clearTimeout(cpuTimeout);
    boneyard = [];
    chain = [];
    leftEnd = null;
    rightEnd = null;
    gameActive = true;
    centerIndex = 0;
    lastTilePlayed = null;
    isTransitioningTurn = false;
    
    gameOverModal.classList.add('hidden');
    
    const oldCh = $('chuchazo-overlay');
    if (oldCh) oldCh.remove();
    const oldCap = $('capicu-overlay');
    if (oldCap) oldCap.remove();
    const oldBubble = $('cpu-bubble-container');
    if (oldBubble) oldBubble.remove();

    // Generar las 28 fichas
    const all = [];
    for (let i = 0; i <= 6; i++) {
        for (let j = i; j <= 6; j++) {
            all.push({ a: i, b: j });
        }
    }
    shuffle(all);
    
    // Repartir 7 fichas a cada uno
    players.forEach(p => {
        p.tiles = all.splice(0, 7);
    });
    
    // Resto en el pozo
    boneyard = all;
    
    // Decidir quién empieza:
    // Si hay un ganador previo, empieza. De lo contrario, el doble más alto.
    if (lastRoundWinner !== null && lastRoundWinner >= 0 && lastRoundWinner < players.length) {
        activePlayerIndex = lastRoundWinner;
    } else {
        let highestDoubleVal = -1;
        let startingPlayerIdx = 0;
        players.forEach((p, idx) => {
            const pd = bestDouble(p.tiles);
            if (pd > highestDoubleVal) {
                highestDoubleVal = pd;
                startingPlayerIdx = idx;
            }
        });
        activePlayerIndex = startingPlayerIdx;
    }
    
    startTurn();
}

function updateScoreboard() {
    const scoreboardEl = $('scoreboard');
    if (!scoreboardEl) return;
    
    scoreboardEl.innerHTML = '';
    players.forEach((p, index) => {
        const playerDiv = document.createElement('div');
        playerDiv.className = `sb-player ${index === activePlayerIndex ? 'active-player' : ''}`;
        
        const labelSpan = document.createElement('span');
        labelSpan.className = 'sb-label';
        const displayName = p.name.length > 8 ? p.name.substring(0, 7) + '…' : p.name;
        labelSpan.textContent = displayName;
        
        const scoreSpan = document.createElement('span');
        scoreSpan.className = 'sb-score';
        scoreSpan.textContent = p.score;
        
        playerDiv.appendChild(labelSpan);
        playerDiv.appendChild(scoreSpan);
        scoreboardEl.appendChild(playerDiv);
        
        if (index < players.length - 1) {
            const divider = document.createElement('span');
            divider.className = 'sb-divider';
            divider.textContent = '·';
            scoreboardEl.appendChild(divider);
        }
    });
    
    const targetSpan = document.createElement('span');
    targetSpan.className = 'sb-target';
    targetSpan.textContent = ` / ${TARGET_SCORE}`;
    scoreboardEl.appendChild(targetSpan);
}

// ── BUCLE DE TURNOS Y SEGURIDAD (PASS & PLAY) ──────────────────────────────────
function startTurn() {
    isTransitioningTurn = false;
    const activePlayer = players[activePlayerIndex];
    
    updateScoreboard();
    
    const humanCount = players.filter(p => p.type === 'human').length;
    
    if (activePlayer.type === 'human') {
        if (humanCount > 1) {
            // TRANSICIÓN INTERMEDIA PARA MÁS DE UN HUMANO
            isTransitioningTurn = true;
            
            const turnOverlay = $('turn-overlay');
            const turnTitle = $('turn-title');
            const turnInstructions = $('turn-instructions');
            
            turnTitle.textContent = `Turno de ${activePlayer.name}`;
            turnInstructions.textContent = `Pasa el dispositivo a ${activePlayer.name}. ¡Mantén tus fichas ocultas!`;
            
            turnOverlay.classList.remove('hidden');
            
            // Ocultar fichas en pantalla
            renderAll();
            
            const revealBtn = $('reveal-tiles-btn');
            revealBtn.onclick = () => {
                isTransitioningTurn = false;
                turnOverlay.classList.add('hidden');
                SFX.placeTile(); // Boop confirmación
                
                setStatus(`Tu turno, ${activePlayer.name}`, 'my-turn');
                renderAll();
                checkStalemate();
            };
        } else {
            // Un solo humano o multijugador básico
            setStatus(players.length === 2 && players[1].type === 'cpu' ? 'Tu turno' : `Turno de ${activePlayer.name}`, 'my-turn');
            renderAll();
            checkStalemate();
        }
    } else {
        // TURNO DE LA INTELIGENCIA ARTIFICIAL (CPU)
        setStatus(`Turno de ${activePlayer.name} (CPU)`, 'cpu-turn');
        renderAll();
        checkStalemate();
        cpuTimeout = setTimeout(playCPUTurn, 1200);
    }
}

function passTurn() {
    activePlayerIndex = (activePlayerIndex + 1) % players.length;
    startTurn();
}

// ── RENDERIZACIÓN DINÁMICA ─────────────────────────────────────────────────────
function renderAll() {
    renderActivePlayerHand();
    renderOpponents();
    renderBoard();
    updateCounts();
    updateActions();
}

function renderActivePlayerHand() {
    const activePlayer = players[activePlayerIndex];
    
    // Actualizar nombre y cantidad en la cabecera del panel inferior
    const mySectionLabel = document.querySelector('.my-section .section-label');
    if (mySectionLabel) {
        mySectionLabel.innerHTML = `
            <span class="player-avatar">${activePlayer.type === 'human' ? '👤' : '🤖'}</span>
            <span>${activePlayer.name} &mdash; <strong id="player-count">${activePlayer.tiles.length}</strong> fichas</span>
        `;
    }
    
    playerTilesEl.innerHTML = '';
    
    // Si es turno de la CPU o está el overlay de ocultación, no renderizar cartas
    if (activePlayer.type === 'cpu' || isTransitioningTurn) {
        return;
    }
    
    activePlayer.tiles.forEach(t => {
        const ok = (chain.length === 0 || isValid(t)) && gameActive;
        const el = makeTile(t.a, t.b, 'vertical', ok);
        if (ok) el.addEventListener('click', () => onPlayerClick(t));
        playerTilesEl.appendChild(el);
    });
}

function renderOpponents() {
    const oppSection = $('opponents-section');
    if (!oppSection) return;
    
    oppSection.innerHTML = '';
    
    const row = document.createElement('div');
    row.className = 'opponents-row';
    
    players.forEach((p, idx) => {
        // En el dashboard superior solo mostramos los oponentes (inactivos)
        if (idx === activePlayerIndex) return;
        
        const card = document.createElement('div');
        card.className = 'opponent-card';
        card.id = `opp-card-${idx}`;
        if (p.tiles.length === 1) {
            card.classList.add('last-tile-warning');
        }
        
        const avatar = document.createElement('span');
        avatar.className = 'opp-avatar';
        avatar.textContent = p.type === 'human' ? '👤' : '🤖';
        
        const info = document.createElement('div');
        info.className = 'opp-info';
        
        const name = document.createElement('span');
        name.className = 'opp-name';
        name.textContent = p.name;
        
        const count = document.createElement('span');
        count.className = 'opp-count';
        count.innerHTML = `<span id="opp-count-num-${idx}">${p.tiles.length}</span> fichas`;
        
        info.appendChild(name);
        info.appendChild(count);
        
        card.appendChild(avatar);
        card.appendChild(info);
        row.appendChild(card);
    });
    
    oppSection.appendChild(row);
}

// ── BOARD LAYOUT (SNAKE ENGINE) ────────────────────────────────────────────────
function renderBoard() {
    boardTilesEl.innerHTML = '';
    boardTilesEl.style.position = 'relative';
    boardEmptyMsg.style.display = chain.length === 0 ? 'flex' : 'none';
    if (chain.length === 0) return;

    const W = boardEl.clientWidth;
    const H = boardEl.clientHeight;
    const M = 8;
    const n = chain.length;

    let TL = W < 400 ? 46 : W < 700 ? 56 : W < 1200 ? 70 : 80;

    for (let tries = 0; tries < 12; tries++) {
        const TS = Math.round(TL / 2);
        const fullPerRow = Math.max(1, Math.floor((W - 2 * M) / TL));
        const halfPerRow = Math.max(1, Math.floor(fullPerRow / 2));

        const rightCount = n - 1 - centerIndex;
        const leftCount  = centerIndex;

        const rExtra = fullPerRow > 0 ? Math.ceil(Math.max(0, rightCount - halfPerRow) / fullPerRow) : 0;
        const lExtra = fullPerRow > 0 ? Math.ceil(Math.max(0, leftCount  - halfPerRow) / fullPerRow) : 0;

        const hNeed = TL + (rExtra + lExtra) * (TL + TS) + 2 * M;
        if (hNeed <= H || TL <= 24) break;
        TL = Math.max(24, Math.floor(TL * 0.85));
    }

    const TS = Math.round(TL / 2);
    const dotSize = Math.max(4, Math.round(TL * 0.12));

    const pos = new Array(n);
    const ct   = chain[centerIndex];
    const cdbl = ct.dA === ct.dB;
    const cw   = cdbl ? TS : TL;
    const ch   = cdbl ? TL : TS;
    pos[centerIndex] = {
        x: (W - cw) / 2, y: -ch / 2, w: cw, h: ch,
        horiz: !cdbl, swapped: false
    };

    if (centerIndex < n - 1)
        layoutHalf(pos, chain, centerIndex, +1, n - 1, W, TL, TS, M, +1);

    if (centerIndex > 0)
        layoutHalf(pos, chain, centerIndex, -1, 0, W, TL, TS, M, -1);

    let minY = Infinity, maxY = -Infinity;
    for (let i = 0; i < n; i++) {
        if (!pos[i]) continue;
        minY = Math.min(minY, pos[i].y);
        maxY = Math.max(maxY, pos[i].y + pos[i].h);
    }
    const offsetY = Math.floor((H - (maxY - minY)) / 2) - minY;
    for (let i = 0; i < n; i++) if (pos[i]) pos[i].y += offsetY;

    chain.forEach((entry, i) => {
        const p = pos[i];
        if (!p) return;

        const vA = p.swapped ? entry.dB : entry.dA;
        const vB = p.swapped ? entry.dA : entry.dB;

        const orient = p.horiz ? 'horizontal' : 'vertical';
        const el = makeTile(vA, vB, orient, false);
        el.classList.add('board-tile');
        el.style.position = 'absolute';
        el.style.left   = Math.round(p.x) + 'px';
        el.style.top    = Math.round(p.y) + 'px';
        el.style.width  = Math.round(p.w) + 'px';
        el.style.height = Math.round(p.h) + 'px';
        el.querySelectorAll('.dot').forEach(d => {
            d.style.width  = dotSize + 'px';
            d.style.height = dotSize + 'px';
        });
        boardTilesEl.appendChild(el);
    });
}

function layoutHalf(pos, chain, ci, step, lastIdx, W, TL, TS, M, vertDir) {
    const GAP = 1;
    const cp = pos[ci];
    let cx  = step > 0 ? cp.x + cp.w + GAP : cp.x - GAP;
    let cy  = cp.y + cp.h / 2;
    let dir = step > 0 ? 0 : 2;
    let rowIdx = 0;

    const end = lastIdx + step;
    for (let i = ci + step; i !== end; i += step) {
        const t     = chain[i];
        const dbl   = t.dA === t.dB;
        const along = dbl ? TS : TL;
        const perp  = dbl ? TL : TS;

        const nextExists = (i + step !== end);
        const reserve = nextExists ? TS : 0;
        let x, w;
        if (dir === 0) { x = cx; w = along; }
        else           { x = cx - along; w = along; }
        const y = cy - perp / 2;

        const fitsH = dir === 0
            ? (x >= M && x + w + reserve <= W - M)
            : (x - reserve >= M && x + w <= W - M);

        if (fitsH) {
            pos[i] = { x, y, w, h: perp, horiz: !dbl, swapped: (rowIdx % 2 === 1) };
            cx = dir === 0 ? x + w + GAP : x - GAP;
        } else {
            let cornerX;
            if (dir === 0) {
                cornerX = cx;
                if (cornerX + TS > W - M) cornerX = W - M - TS;
            } else {
                cornerX = cx - TS;
                if (cornerX < M) cornerX = M;
            }
            const cornerY = vertDir > 0 ? cy - TS / 2 : cy + TS / 2 - TL;

            pos[i] = { x: cornerX, y: cornerY, w: TS, h: TL, horiz: false, swapped: false };

            rowIdx++;
            cy  = vertDir > 0 ? cornerY + TL + TS / 2 : cornerY - TS / 2;
            dir = dir === 0 ? 2 : 0;
            cx  = dir === 0 ? cornerX + TS + GAP : cornerX - GAP;
        }
    }
}

// ── CONSTRUCTORES HTML ────────────────────────────────────────────────────────
function makeTile(a, b, orient, playable) {
    const el = document.createElement('div');
    el.className = `domino-tile ${orient}${playable ? ' playable' : ''}`;
    el.appendChild(makeHalf(a));
    el.appendChild(makeHalf(b));
    return el;
}

function makeHalf(val) {
    const h = document.createElement('div');
    h.className = 'tile-half';
    (DOTS[val] || []).forEach(p => {
        const d = document.createElement('div');
        d.className = `dot dot-${p}`;
        h.appendChild(d);
    });
    return h;
}

function updateCounts() {
    const bCount = $('boneyard-count');
    if (bCount) bCount.textContent = boneyard.length;
}

function updateActions() {
    drawBtn.classList.add('hidden');
    passBtn.classList.add('hidden');
    
    if (!gameActive || isTransitioningTurn) return;
    
    const activePlayer = players[activePlayerIndex];
    if (activePlayer.type !== 'human' || chain.length === 0) return;
    
    if (!activePlayer.tiles.some(t => isValid(t))) {
        if (boneyard.length > 0) {
            drawBtn.classList.remove('hidden');
        } else {
            passBtn.classList.remove('hidden');
        }
    }
}

// ── REGLAS Y JUGABILIDAD ───────────────────────────────────────────────────────
function isValid(t) {
    if (chain.length === 0) return true;
    return t.a === leftEnd || t.b === leftEnd || t.a === rightEnd || t.b === rightEnd;
}

function validSides(t) {
    if (chain.length === 0) return ['left'];
    const s = [];
    if (t.a === leftEnd || t.b === leftEnd) s.push('left');
    if (t.a === rightEnd || t.b === rightEnd) s.push('right');
    return s;
}

function placeTile(tile, side, playerIdx) {
    const p = players[playerIdx];
    p.tiles = p.tiles.filter(x => x !== tile);

    let dA, dB;
    if (chain.length === 0) {
        dA = tile.a; dB = tile.b; leftEnd = tile.a; rightEnd = tile.b;
        centerIndex = 0;
        chain.push({ a: tile.a, b: tile.b, dA, dB });
    } else if (side === 'left') {
        if (tile.b === leftEnd) { dA = tile.a; dB = tile.b; leftEnd = tile.a; }
        else { dA = tile.b; dB = tile.a; leftEnd = tile.b; }
        chain.unshift({ a: tile.a, b: tile.b, dA, dB });
        centerIndex++;
    } else {
        if (tile.a === rightEnd) { dA = tile.a; dB = tile.b; rightEnd = tile.b; }
        else { dA = tile.b; dB = tile.a; rightEnd = tile.a; }
        chain.push({ a: tile.a, b: tile.b, dA, dB });
    }
}

function onPlayerClick(tile) {
    if (!gameActive || isTransitioningTurn) return;
    
    const activePlayer = players[activePlayerIndex];
    if (activePlayer.type !== 'human') return;
    
    const sides = validSides(tile);
    if (sides.length === 0) return;
    
    if (sides.length === 1) {
        commitPlay(tile, sides[0], activePlayerIndex);
    } else {
        showEndPicker(tile);
    }
}

function showEndPicker(tile) {
    const old = $('end-picker');
    if (old) old.remove();

    const picker = document.createElement('div');
    picker.id = 'end-picker';
    picker.innerHTML = `
        <div class="ep-backdrop"></div>
        <div class="ep-box">
            <p class="ep-title">¿Dónde colocas <strong>${tile.a}·${tile.b}</strong>?</p>
            <div class="ep-btns">
                <button id="ep-left"  class="ep-btn ep-left">⬅ Izquierda<br><span class="ep-val">${leftEnd}</span></button>
                <button id="ep-right" class="ep-btn ep-right">Derecha ➡<br><span class="ep-val">${rightEnd}</span></button>
            </div>
            <button id="ep-cancel" class="ep-cancel">Cancelar</button>
        </div>`;
    document.body.appendChild(picker);

    const close = () => picker.remove();
    picker.querySelector('.ep-backdrop').addEventListener('click', close);
    $('ep-cancel').addEventListener('click', close);
    $('ep-left').addEventListener('click',  () => { close(); commitPlay(tile, 'left',  activePlayerIndex); });
    $('ep-right').addEventListener('click', () => { close(); commitPlay(tile, 'right', activePlayerIndex); });
}

function onPlayerDraw() {
    if (!gameActive || isTransitioningTurn) return;
    const activePlayer = players[activePlayerIndex];
    if (activePlayer.type !== 'human' || boneyard.length === 0) return;
    
    const t = boneyard.pop();
    activePlayer.tiles.push(t);
    
    SFX.draw();
    setStatus(`Robaste ${t.a}-${t.b}`, 'my-turn');
    renderAll();
    
    // CPU comenta sobre el robo del humano
    const firstCpu = players.findIndex(p => p.type === 'cpu');
    if (firstCpu !== -1) {
        triggerCPUSpeech('playerDraw', firstCpu);
    }
}

function onPlayerPass() {
    if (!gameActive || isTransitioningTurn) return;
    const activePlayer = players[activePlayerIndex];
    if (activePlayer.type !== 'human') return;
    
    SFX.pass();
    
    const firstCpu = players.findIndex(p => p.type === 'cpu');
    if (firstCpu !== -1) {
        triggerCPUSpeech('playerPass', firstCpu);
    }
    
    setStatus(`${activePlayer.name} pasó.`, 'cpu-turn');
    setTimeout(passTurn, 800);
}

function commitPlay(tile, side, playerIdx) {
    lastTilePlayed = tile;
    placeTile(tile, side, playerIdx);
    
    const player = players[playerIdx];
    if (player.type === 'human') {
        SFX.placeTile();
    } else {
        SFX.cpuPlay();
    }
    
    renderAll();
    
    if (checkWin(playerIdx)) return;
    
    // Comentarios e interacciones post-jugada
    if (player.type === 'cpu') {
        triggerCPUSpeech('play', playerIdx);
    } else {
        const anyCpu = players.findIndex(p => p.type === 'cpu');
        if (anyCpu !== -1) {
            if (tile.a === tile.b && player.tiles.length > 0) {
                triggerCPUSpeech('doublePlayed', anyCpu);
            } else if (player.tiles.length === 1) {
                triggerCPUSpeech('oneTileLeft', anyCpu);
            }
        }
    }
    
    // Siguiente turno
    activePlayerIndex = (activePlayerIndex + 1) % players.length;
    setTimeout(startTurn, 800);
}

// ── INTELIGENCIA ARTIFICIAL (CPU) ──────────────────────────────────────────────
function playCPUTurn() {
    if (!gameActive || isTransitioningTurn) return;
    
    const activePlayer = players[activePlayerIndex];
    if (activePlayer.type !== 'cpu') return;
    
    const valid = activePlayer.tiles.filter(t => isValid(t));
    if (valid.length > 0) {
        // Jugar la de mayor peso
        valid.sort((a, b) => (b.a + b.b) - (a.a + a.b));
        const t = valid[0];
        const sides = validSides(t);
        
        setStatus(`${activePlayer.name} pensando...`, 'cpu-turn');
        
        cpuTimeout = setTimeout(() => {
            commitPlay(t, sides.includes('right') ? 'right' : 'left', activePlayerIndex);
        }, 800);
    } else if (boneyard.length > 0) {
        // Robar
        const t = boneyard.pop();
        activePlayer.tiles.push(t);
        
        setStatus(`${activePlayer.name} roba...`, 'cpu-turn');
        renderAll();
        triggerCPUSpeech('draw', activePlayerIndex);
        
        cpuTimeout = setTimeout(playCPUTurn, 1200);
    } else {
        // Pasar
        setStatus(`${activePlayer.name} pasa.`, 'cpu-turn');
        triggerCPUSpeech('pass', activePlayerIndex);
        
        cpuTimeout = setTimeout(passTurn, 1000);
    }
}

// ── RESOLUCIÓN DE RONDAS Y CONTABILIDAD DE PUNTOS ───────────────────────────────
function checkWin(playerIdx) {
    if (players[playerIdx].tiles.length === 0) {
        showEnd('win', playerIdx);
        return true;
    }
    return false;
}

function checkStalemate() {
    if (boneyard.length > 0 || chain.length === 0) return;
    
    // Si ningún jugador tiene fichas jugables, se tranca la mesa
    const anyoneCanPlay = players.some(p => p.tiles.some(t => isValid(t)));
    if (!anyoneCanPlay) {
        showEnd('stalemate');
    }
}

function showEnd(resultType, winnerIdx) {
    gameActive = false;
    clearTimeout(cpuTimeout);
    
    let roundPts = 0;
    let roundWinnerIdx = -1;
    let isChuchazo = false;
    let isCapicu = false;
    
    const bonus = getWinBonus();
    const handSums = players.map(p => sumHand(p.tiles));
    
    if (resultType === 'win') {
        roundWinnerIdx = winnerIdx;
        const winner = players[roundWinnerIdx];
        
        // Chuchazo: Ganar con el doble blanco
        if (lastTilePlayed && lastTilePlayed.a === 0 && lastTilePlayed.b === 0) {
            isChuchazo = true;
        }
        
        // Capicú: Cerrar partida por ambos lados con el mismo número
        if (chain.length > 1 && leftEnd === rightEnd) {
            isCapicu = true;
        }
        
        // Sumatoria de las fichas de los oponentes
        let opponentsSum = 0;
        players.forEach((p, idx) => {
            if (idx !== roundWinnerIdx) {
                opponentsSum += handSums[idx];
            }
        });
        
        roundPts = bonus + opponentsSum;
        if (isChuchazo) roundPts += CHUCHAZO_BONUS;
        if (isCapicu) roundPts += CAPICU_BONUS;
        
        winner.score += roundPts;
        
    } else if (resultType === 'stalemate') {
        // En caso de tranca, gana quien tenga menos peso
        const minSum = Math.min(...handSums);
        const winners = [];
        players.forEach((p, idx) => {
            if (handSums[idx] === minSum) {
                winners.push(idx);
            }
        });
        
        if (winners.length > 1) {
            // Empate absoluto en la menor mano = Nadie suma puntos
            roundWinnerIdx = -1;
        } else {
            roundWinnerIdx = winners[0];
            const winner = players[roundWinnerIdx];
            
            let opponentsSum = 0;
            players.forEach((p, idx) => {
                if (idx !== roundWinnerIdx) {
                    opponentsSum += handSums[idx];
                }
            });
            
            roundPts = bonus + opponentsSum;
            winner.score += roundPts;
        }
    }
    
    // Guardar ganador para el inicio de la siguiente ronda
    lastRoundWinner = roundWinnerIdx === -1 ? null : roundWinnerIdx;
    
    // Construcción de la UI del modal final
    let title = '';
    let message = '';
    let emoji = '🏆';
    let detailHTML = '';
    
    if (roundWinnerIdx !== -1) {
        const winner = players[roundWinnerIdx];
        const isHuman = winner.type === 'human';
        
        if (resultType === 'win') {
            emoji = isChuchazo ? '🐐' : isCapicu ? '📯' : '🏆';
            title = isChuchazo ? '¡¡CHUCHAZO!!' : isCapicu ? '¡¡CAPICÚ!!' : `¡Dominó de ${winner.name}!`;
            message = isChuchazo ? `¡${winner.name} ganó con el DOBLE BLANCO! 🐐` : isCapicu ? `¡${winner.name} cerró por ambos lados! 📯` : `¡${winner.name} se quedó sin fichas!`;
            
            if (bonus > 0) detailHTML += `🏆 Victoria: <span class="pts-earned">+${bonus}</span><br>`;
            if (isChuchazo) detailHTML += `🐐 CHUCHAZO: <span class="pts-earned chuchazo-pts">+${CHUCHAZO_BONUS}</span><br>`;
            if (isCapicu) detailHTML += `📯 CAPICÚ: <span class="pts-earned capicu-pts">+${CAPICU_BONUS}</span><br>`;
            
            players.forEach((p, idx) => {
                if (idx !== roundWinnerIdx) {
                    detailHTML += `Fichas ${p.name} (${p.tiles.length}): <span class="pts-earned">+${handSums[idx]}</span><br>`;
                }
            });
            detailHTML += `<strong>Total ronda: <span class="pts-earned">+${roundPts}</span></strong>`;
        } else {
            emoji = '🏆';
            title = `¡${winner.name} gana por Tranca!`;
            message = 'Tranca — menos puntos en mano gana.';
            
            if (bonus > 0) detailHTML += `🏆 Tranca ganada: <span class="pts-earned">+${bonus}</span><br>`;
            players.forEach((p, idx) => {
                if (idx === roundWinnerIdx) {
                    detailHTML += `Tus fichas (${p.name}): ${handSums[idx]} pts (menor peso)<br>`;
                } else {
                    detailHTML += `Fichas ${p.name}: <span class="pts-earned">+${handSums[idx]}</span><br>`;
                }
            });
            detailHTML += `<strong>Total ronda: <span class="pts-earned">+${roundPts}</span></strong>`;
        }
        roundsWon++;
    } else {
        emoji = '🤝';
        title = '¡Empate por Tranca!';
        message = 'Tranca — mismos puntos en la menor mano. Nadie suma puntos.';
        players.forEach((p, idx) => {
            detailHTML += `Fichas ${p.name}: ${handSums[idx]} pts<br>`;
        });
        detailHTML += `<strong>Nadie suma puntos.</strong>`;
    }
    
    // Refrescar lista de marcadores en el modal
    const scoreTotalsEl = document.querySelector('.score-totals');
    if (scoreTotalsEl) {
        scoreTotalsEl.innerHTML = '';
        players.forEach(p => {
            const scoreRow = document.createElement('div');
            scoreRow.className = 'score-row total-row';
            scoreRow.innerHTML = `<span>${p.type === 'human' ? '👤' : '🤖'} Total ${p.name}:</span><strong>${p.score}</strong>`;
            scoreTotalsEl.appendChild(scoreRow);
        });
    }
    
    resultEmojiEl.textContent = emoji;
    winnerTitleEl.textContent = title;
    winnerMsgEl.textContent = message;
    roundDetailEl.innerHTML = detailHTML;
    
    scoreDisplay.classList.remove('hidden');
    updateScoreboard();
    
    // ¿Hay ganador de la partida (500 pts)?
    const matchWinner = players.find(p => p.score >= TARGET_SCORE);
    if (matchWinner) {
        emoji = matchWinner.type === 'human' ? '🌟' : '💥';
        title = `¡PARTIDA FINALIZADA!`;
        message = `¡${matchWinner.name} acumuló ${matchWinner.score} puntos y se corona campeón! 🌟`;
        
        resultEmojiEl.textContent = emoji;
        winnerTitleEl.textContent = title;
        winnerMsgEl.textContent = message;
        
        playAgainBtn.textContent = 'Nueva Partida';
    } else {
        playAgainBtn.textContent = 'Siguiente Ronda';
    }
    
    setStatus('Ronda terminada.', 'game-over');
    renderAll();
    
    // Comentarios banter de la CPU al final
    const anyCpu = players.findIndex(p => p.type === 'cpu');
    if (anyCpu !== -1) {
        if (isChuchazo) {
            triggerCPUSpeech('chuchazo', anyCpu);
        } else if (isCapicu) {
            triggerCPUSpeech('capicu', anyCpu);
        } else if (roundWinnerIdx !== -1) {
            const winner = players[roundWinnerIdx];
            if (winner.type === 'human') {
                triggerCPUSpeech('playerWin', anyCpu);
            } else {
                triggerCPUSpeech('cpuWin', roundWinnerIdx);
            }
        } else {
            triggerCPUSpeech('stalemate', anyCpu);
        }
    }
    
    // Efectos de sonido
    if (isChuchazo) {
        SFX.chuchazo();
    } else if (isCapicu) {
        SFX.capicu();
    } else if (roundWinnerIdx !== -1 && players[roundWinnerIdx].type === 'human') {
        SFX.win();
    } else {
        SFX.lose();
    }
    
    // Transiciones y overlays épicos
    const hasOverlay = isChuchazo || isCapicu;
    const playerWonSpecial = roundWinnerIdx !== -1 && players[roundWinnerIdx].type === 'human';
    if (hasOverlay) {
        let delay = 0;
        if (isChuchazo) { showChuchazo(playerWonSpecial); delay += 2800; }
        if (isCapicu) { setTimeout(() => showCapicu(playerWonSpecial), delay); delay += 2800; }
        setTimeout(() => gameOverModal.classList.remove('hidden'), delay);
    } else {
        setTimeout(() => gameOverModal.classList.remove('hidden'), 700);
    }
}

// ── CHUCHAZO OVERLAY ──────────────────────────────────────────────────────────
function showChuchazo(playerWon) {
    const old = $('chuchazo-overlay');
    if (old) old.remove();

    const overlay = document.createElement('div');
    overlay.id = 'chuchazo-overlay';
    overlay.innerHTML = `
        <div class="chuchazo-bg"></div>
        <div class="chuchazo-content">
            <div class="chuchazo-skull">🐐</div>
            <div class="chuchazo-title">CHUCHAZO</div>
            <div class="chuchazo-sub">${playerWon ? '¡Ganaste con el Doble Blanco!' : 'CPU cerró con el Doble Blanco'}</div>
            <div class="chuchazo-bonus">+${CHUCHAZO_BONUS} PTS EXTRA</div>
        </div>
    `;
    document.body.appendChild(overlay);
    setTimeout(() => { if (overlay.parentNode) overlay.remove(); }, 2600);
}

// ── CAPICÚ OVERLAY ───────────────────────────────────────────────────────────
function showCapicu(playerWon) {
    const old = $('capicu-overlay');
    if (old) old.remove();

    const overlay = document.createElement('div');
    overlay.id = 'capicu-overlay';
    overlay.className = 'special-overlay';
    overlay.innerHTML = `
        <div class="capicu-bg"></div>
        <div class="chuchazo-content">
            <div class="capicu-horn-container">
                <div class="capicu-horn">📯</div>
                <div class="capicu-wave capicu-wave-1"></div>
                <div class="capicu-wave capicu-wave-2"></div>
            </div>
            <div class="capicu-title">CAPICÚ</div>
            <div class="chuchazo-sub">${playerWon ? '¡Cerraste por ambos lados!' : 'CPU cerró por ambos lados'}</div>
            <div class="capicu-bonus">+${CAPICU_BONUS} PTS EXTRA</div>
        </div>
    `;
    document.body.appendChild(overlay);
    SFX.capicu();
    setTimeout(() => { if (overlay.parentNode) overlay.remove(); }, 2600);
}

// ── UTILITIES ──────────────────────────────────────────────────────────────────
function setStatus(msg, cls = '') { 
    statusEl.textContent = msg; 
    statusEl.className = `status-text ${cls}`; 
}

function shuffle(a) { 
    for (let i = a.length - 1; i > 0; i--) { 
        const j = Math.floor(Math.random()*(i+1)); 
        [a[i],a[j]]=[a[j],a[i]]; 
    } 
}

function bestDouble(h) { 
    let b = -1; 
    h.forEach(t => { 
        if (t.a === t.b && t.a > b) b = t.a; 
    }); 
    return b; 
}

function sumHand(h) { 
    return h.reduce((s, t) => s + t.a + t.b, 0); 
}

// ── DEMOS DE EFECTOS ESPECIALES EN LA PANTALLA DE MENÚ ─────────────────────────
$('demo-chuchazo-btn').addEventListener('click', () => {
    SFX.chuchazo();
    showChuchazo(true);
    setTimeout(() => {
        resultEmojiEl.textContent = '🐐';
        winnerTitleEl.textContent = '¡¡CHUCHAZO!!';
        winnerMsgEl.textContent = '¡Ganaste con el DOBLE BLANCO! 🐐';
        roundDetailEl.innerHTML = `🏆 Victoria: <span class="pts-earned">+100</span><br>🐐 CHUCHAZO: <span class="pts-earned chuchazo-pts">+100</span><br>Fichas Oponente (3): <span class="pts-earned">+18</span><br><strong>Total ronda: <span class="pts-earned">+218</span></strong>`;
        
        const scoreTotalsEl = document.querySelector('.score-totals');
        if (scoreTotalsEl) {
            scoreTotalsEl.innerHTML = `
                <div class="score-row total-row"><span>👤 Total Tú:</span><strong>218</strong></div>
                <div class="score-row total-row"><span>🤖 Total CPU 1:</span><strong>0</strong></div>
            `;
        }
        
        scoreDisplay.classList.remove('hidden');
        gameOverModal.classList.remove('hidden');
    }, 2800);
});

$('demo-capicu-btn').addEventListener('click', () => {
    SFX.capicu();
    showCapicu(true);
    setTimeout(() => {
        resultEmojiEl.textContent = '📯';
        winnerTitleEl.textContent = '¡¡CAPICÚ!!';
        winnerMsgEl.textContent = '¡Cerraste por ambos lados! 📯';
        roundDetailEl.innerHTML = `🏆 Victoria: <span class="pts-earned">+100</span><br>📯 CAPICÚ: <span class="pts-earned capicu-pts">+100</span><br>Fichas Oponente (3): <span class="pts-earned">+18</span><br><strong>Total ronda: <span class="pts-earned">+218</span></strong>`;
        
        const scoreTotalsEl = document.querySelector('.score-totals');
        if (scoreTotalsEl) {
            scoreTotalsEl.innerHTML = `
                <div class="score-row total-row"><span>👤 Total Tú:</span><strong>218</strong></div>
                <div class="score-row total-row"><span>🤖 Total CPU 1:</span><strong>0</strong></div>
            `;
        }
        
        scoreDisplay.classList.remove('hidden');
        gameOverModal.classList.remove('hidden');
    }, 2800);
});
