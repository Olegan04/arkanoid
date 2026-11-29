(function () {
    const $ = (id) => document.getElementById(id);

    const startForm = $('start-form');
    const inputName = $('input-name');
    const inputTimer = $('input-timer');
    const inputLives = $('input-lives');
    const startBtn = $('btn-start');

    const hudName  = $('hud-name');
    const hudScore = $('hud-score');
    const hudLives = $('hud-lives');
    const hudTimer = $('hud-timer');
    const pauseBtn = $('btn-pause');
    const exitBtn  = $('btn-exit');

    const modal = $('game-over-modal');
    const endTitle = $('end-title');
    const endMessage = $('end-message');
    const endScore = $('end-score');
    const modalRestartBtn = $('btn-modal-restart');
    const modalCloseBtn = $('btn-modal-close');

    const canvas = $('canvas');
    const leaderboardList = $('leaderboard-list');
    const gameArea = $('game-area');
    const topMenu = $('top-menu');

    const btnSettings = $('btn-settings');
    const settingsModal = $('settings-modal');
    const btnSettingsClose = $('btn-settings-close');
    const keyInputs = {
        left: $('key-left'),
        right: $('key-right'),
        pause: $('key-pause'),
        restart: $('key-restart')
    };

    let game = null;
    let lastConfig = null;
    
    let customKeys = { left: 'ArrowLeft', right: 'ArrowRight', pause: 'Escape', restart: 'KeyR' };
    try {
        const saved = JSON.parse(localStorage.getItem('arkanoid_keys'));
        if (saved) customKeys = { ...customKeys, ...saved };
    } catch (e) {}

    function updateKeyInputs() {
        keyInputs.left.value = customKeys.left;
        keyInputs.right.value = customKeys.right;
        keyInputs.pause.value = customKeys.pause;
        keyInputs.restart.value = customKeys.restart;
    }
    updateKeyInputs();

    function listenForKey(inputEl, keyName) {
        inputEl.addEventListener('focus', () => {
            inputEl.value = 'Нажмите...';
            inputEl.style.color = 'var(--accent-2)';
        });

        inputEl.addEventListener('blur', () => {
            updateKeyInputs();
            inputEl.style.color = 'var(--accent)';
        });

        inputEl.addEventListener('keydown', (e) => {
            e.preventDefault();
            if (e.code === 'Escape') { inputEl.blur(); return; }
            
            customKeys[keyName] = e.code;
            localStorage.setItem('arkanoid_keys', JSON.stringify(customKeys));
            updateKeyInputs();
            if (game && (keyName === 'left' || keyName === 'right')) {
                game.setKeys({ left: customKeys.left, right: customKeys.right });
            }
            inputEl.blur();
        });
    }

    listenForKey(keyInputs.left, 'left');
    listenForKey(keyInputs.right, 'right');
    listenForKey(keyInputs.pause, 'pause');
    listenForKey(keyInputs.restart, 'restart');

    btnSettings.addEventListener('click', () => {
        if (game && game.state === 'playing') togglePause();
        settingsModal.hidden = false;
    });
    btnSettingsClose.addEventListener('click', () => { settingsModal.hidden = true; });

    // --- ВАЛИДАЦИЯ ФОРМЫ ---
    function parseTimer(str) {
        str = str.trim();
        if (/^\d+$/.test(str)) return parseInt(str, 10) * 1000;
        const m = /^(\d{1,3}):([0-5]?\d)$/.exec(str);
        return m ? (parseInt(m[1], 10) * 60 + parseInt(m[2], 10)) * 1000 : null;
    }
    function formatTimer(ms) {
        const total = Math.max(0, Math.ceil(ms / 1000));
        return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
    }
    function validateForm() {
        const name = inputName.value.trim();
        const timerMs = parseTimer(inputTimer.value);
        const lives = parseInt(inputLives.value, 10);
        startBtn.disabled = !(name && timerMs > 0 && lives >= 1 && lives <= 10);
    }
    [inputName, inputTimer, inputLives].forEach((el) => el.addEventListener('input', validateForm));

    // --- СТАРТ ИГРЫ ---
    startForm.addEventListener('submit', (e) => {
        e.preventDefault();
        if (startBtn.disabled) return;
        startBtn.blur();
        modal.hidden = true;
        startGame({
            name: inputName.value.trim(),
            timerMs: parseTimer(inputTimer.value),
            lives: parseInt(inputLives.value, 10),
        });
        // Скролл к игровому полю
        gameArea.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });

    // --- УПРАВЛЕНИЕ ПАУЗОЙ ---
    function togglePause() {
        if (!game) return;
        game.pause();
        refreshGameButtons();
    }
    pauseBtn.addEventListener('click', () => { pauseBtn.blur(); togglePause(); });

    canvas.addEventListener('mousedown', () => {
        if (game && game.ball && game.ball.attached && game.state === 'playing') {
            game._launchBall();
        }
    });

    function refreshGameButtons() {
        const paused = !!(game && game.isPaused());
        pauseBtn.textContent = paused ? 'Продолжить' : 'Пауза';
        exitBtn.disabled = !paused;
    }

    function exitGame() {
        if (!game) return;

        game.destroy();
        game = null;
        pauseBtn.disabled = true;
        pauseBtn.textContent = 'Пауза';
        exitBtn.disabled = true;
        const name   = inputName.value.trim();
        const timer  = parseTimer(inputTimer.value);
        const lives  = parseInt(inputLives.value, 10);

        hudName.textContent  = name || '—';
        hudScore.textContent = '0';
        hudLives.textContent = Number.isFinite(lives) && lives >= 1 ? String(lives) : '—';
        hudTimer.textContent = timer && timer > 0 ? formatTimer(timer) : '—';
        Array.from(startForm.elements).forEach(el => el.disabled = false);

        topMenu.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

exitBtn.addEventListener('click', () => { exitBtn.blur(); exitGame(); });

    // --- ГЛОБАЛЬНЫЕ КЛАВИШИ ---
    document.addEventListener('keydown', (e) => {
        if (!settingsModal.hidden) {
            if (e.code === 'Escape') settingsModal.hidden = true;
            return;
        }
        if (!modal.hidden || !game) return;

        if (e.code === customKeys.restart) {
            e.preventDefault();
            if (lastConfig) { modal.hidden = true; startGame(lastConfig); }
            return;
        }

        if (e.code === customKeys.pause && e.code !== 'Space') {
            e.preventDefault();
            if (['playing', 'paused', 'countdown'].includes(game.state)) togglePause();
            return;
        }

        if (e.code === 'Space') {
            e.preventDefault();
            if (game.ball.attached && game.state === 'playing') game._launchBall();
            else if (['playing', 'paused', 'countdown'].includes(game.state)) togglePause();
            return;
        }

        game.handleKeyDown(e);
    });

    document.addEventListener('keyup', (e) => game?.handleKeyUp(e));

    // --- ИНИЦИАЛИЗАЦИЯ ИГРЫ ---
    function startGame(cfg) {
        lastConfig = cfg;
        const isTest = cfg.name.toLowerCase() === 'tester';

        hudName.textContent = isTest ? 'TEST MODE' : cfg.name;
        hudScore.textContent = '0';
        hudLives.textContent = String(cfg.lives);
        hudTimer.textContent = formatTimer(cfg.timerMs);
        pauseBtn.textContent = 'Пауза';
        pauseBtn.disabled = false;
        exitBtn.disabled = true;

        Array.from(startForm.elements).forEach(el => el.disabled = true);

        if (game) game.destroy();

        game = new Game(canvas, {
            name: cfg.name, totalMs: cfg.timerMs, lives: cfg.lives, isTest,
            keyLeft: customKeys.left, keyRight: customKeys.right,
            onTick: ({ score, lives, remainingMs }) => {
                hudScore.textContent = String(score);
                hudLives.textContent = String(lives);
                hudTimer.textContent = formatTimer(remainingMs);
            },
            onEnd: async ({ result, reason, score, lives_spent, elapsedMs }) => {
                game = null;
                pauseBtn.disabled = true;
                exitBtn.disabled  = true;
                const elapsedSec = Math.max(1, Math.round(elapsedMs / 1000));

                if (result === 'win') {
                    endTitle.textContent = 'Победа!';
                    endMessage.textContent = 'Все плиты успешно уничтожены!';
                } else if (reason === 'Время вышло') {
                    endTitle.textContent = 'Игра окончена';
                    endMessage.textContent = 'Время вышло!';
                } else {
                    endTitle.textContent = 'Игра окончена';
                    endMessage.textContent = 'Потрачены все жизни!';
                }
                
                endScore.textContent = String(score);
                modal.hidden = false;
                Array.from(startForm.elements).forEach(el => el.disabled = false);

                try {
                    await API.saveResult({ 
                        name: cfg.name, 
                        score: score, 
                        duration_sec: elapsedSec, 
                        lives_spent: lives_spent,
                        is_test: isTest 
                    });
                } catch (e) { console.warn('save result failed:', e); }
                loadLeaderboard();
            },
        });
        game.start();
    }

    // --- КНОПКИ В МОДАЛКЕ РЕЗУЛЬТАТОВ ---
    modalRestartBtn.addEventListener('click', () => {
        modal.hidden = true;
        if (lastConfig) {
            startGame(lastConfig);
            gameArea.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    });
    modalCloseBtn.addEventListener('click', () => {
        modal.hidden = true;
        topMenu.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    // --- РЕЙТИНГ ---
    async function loadLeaderboard() {
        try {
            const data = await API.leaderboard(10);
            leaderboardList.innerHTML = '';
            if (!data.length) {
                leaderboardList.innerHTML = '<div class="lb-muted">Пока нет результатов</div>';
                return;
            }

            data.forEach((item, index) => {
                const row = document.createElement('div');
                row.className = 'lb-row';

                const name = document.createElement('div');
                name.className = 'name';
                name.textContent = `${index + 1}. ${item.player_name || 'Аноним'}`;

                const score = document.createElement('div');
                score.className = 'score';
                score.textContent = String(item.score);

                const time = document.createElement('div');
                time.className = 'time';
                time.textContent = formatTimer(item.duration_sec * 1000);

                const lives = document.createElement('div');
                lives.className = 'lives';
                lives.textContent = String(item.lives_spent);

                row.append(name, score, time, lives);
                leaderboardList.appendChild(row);
            });
        } catch (e) { console.warn('leaderboard failed:', e); }
    }

    validateForm();
    loadLeaderboard();
})();