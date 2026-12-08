/*
 * Ábaco – juegos para después de practicar.
 *
 * Con el ábaco físico (la app dicta o muestra, cronometra y revisa):
 *   Pon el número      ver un número y ponerlo rápido en su ábaco
 *   Escucha y calcula  Mapi dicta una cuenta en cadena y ella la hace en su ábaco
 *   Mira y calcula     los números aparecen uno por uno y los va sumando en su ábaco
 *
 * Con las tablas de multiplicar (solo con las tablas que ya empezó en «Tablas»):
 *   Revienta el globo  tocar el globo con el resultado (o el número que falta)
 *   Carrera de tablas  un minuto para responder todas las que pueda, escribiendo
 *   Parejas de tablas  memorama: unir cada multiplicación con su resultado
 *   Saltos de rana     tocar en orden los números de una tabla (3, 6, 9…)
 *
 * De concentración y memoria (solo en pantalla):
 *   Tabla de Schulte   encontrar los números en orden (atención y rapidez visual)
 *   Recuerda el número ver un número unos segundos y escribirlo (memoria de trabajo)
 *   Recuerda el ábaco  ver un número en el ábaco y decir cuál era (anzan, visualizar)
 *   Luces en orden     repetir el orden en que se encienden bloques (bloques de Corsi)
 *
 * Cada juego tiene niveles, como la ruta del ábaco. Una partida se juega siempre
 * en el nivel actual y queda registrada. El nivel solo sube cuando hay dominio:
 * al menos MIN_PLAYS partidas en ese nivel y las últimas STREAK_UP dentro de la
 * meta, logradas en al menos MIN_DAYS días distintos (que no sea una racha de
 * una sola tarde). Si hay HARD_DOWN partidas seguidas muy difíciles, baja un
 * nivel para no frustrar.
 */
(function (global) {
  'use strict';

  const MIN_PLAYS = 4;
  const STREAK_UP = 3;
  const HARD_DOWN = 3;
  const MIN_DAYS = 2;

  const SCHULTE_GOAL = { 3: 20, 4: 40, 5: 70 };
  // Segundos para poner los 8 números (solo cuenta el tiempo hasta tocar «¡Listo!»).
  const PONER_GOAL = { 1: 45, 2: 70, 3: 100 };
  // Tiempo para mover las bolitas después de cada número de una cuenta en cadena.
  const CHAIN_PAUSE = 2600;
  // Revienta el globo: globos, segundos para tocarlo y si se pregunta el número que falta.
  const GLOBOS = {
    1: { opts: 3, ms: 9000, missing: false, name: '3 globos, con calma' },
    2: { opts: 4, ms: 7000, missing: false, name: '4 globos' },
    3: { opts: 4, ms: 5000, missing: false, name: '4 globos más rápidos' },
    4: { opts: 4, ms: 8000, missing: true, name: '¿qué número falta?' },
    5: { opts: 5, ms: 6000, missing: true, name: '¿qué número falta?, más rápido' }
  };
  // Carrera de tablas: respuestas bien en 60 segundos.
  const CARRERA_GOAL = { 1: 6, 2: 9, 3: 12, 4: 15, 5: 18, 6: 22 };
  const CARRERA_SECONDS = 60;
  // Saltos de rana: saltos, piedras (casillas) y segundos.
  const SALTOS = {
    1: { count: 5, cells: 9, cols: 3, sec: 20, near: false, name: '5 saltos' },
    2: { count: 10, cells: 16, cols: 4, sec: 35, near: false, name: '10 saltos' },
    3: { count: 10, cells: 20, cols: 4, sec: 35, near: true, name: '10 saltos y piedras trampa' },
    4: { count: 10, cells: 25, cols: 5, sec: 30, near: true, name: '10 saltos, más rápido' }
  };
  const lower = (a, b) => a < b;
  const higher = (a, b) => a > b;

  const GROUPS = [
    { id: 'abaco', icon: '🧮', name: 'Con tu ábaco', note: 'Ten tu ábaco a la mano: aquí calculas con tus dedos.' },
    { id: 'tablas', icon: '✖️', name: 'Con las tablas', note: 'Con las tablas que ya empezaste. Las que te cuestan salen más.' },
    { id: 'mente', icon: '🧠', name: 'Atención y memoria', note: 'Solo con tus ojos y tu cabeza.' }
  ];

  // from: nivel de la ruta desde el que se abre el juego.
  const GAMES = [
    {
      id: 'poner', group: 'abaco', icon: '✋', name: 'Pon el número', short: 'Mira el número y ponlo rápido en tu ábaco.',
      levels: [1, 2, 3], start: 1, rounds: 8, need: 7, better: lower,
      levelName: l => (l === 1 ? 'números de 1 cifra' : `números de ${l} cifras`),
      levelShort: l => (l === 1 ? '1 cifra' : `${l} cifras`),
      goal: l => `poner bien 7 de 8 en ${PONER_GOAL[l]} segundos o menos`,
      scoreText: s => `${s} s`,
      intro: () => 'Ten tu ábaco en 0. Va a salir un número: límpialo, pon el número en tu ábaco y toca «¡Listo!». Después revisamos si se ve igual.'
    },
    {
      id: 'escucha', group: 'abaco', from: 'B1', icon: '🎧', name: 'Escucha y calcula', short: 'Mapi dicta una cuenta: hazla en tu ábaco.',
      levels: [2, 3, 4, 5, 6, 7, 8], start: 2, rounds: 5, need: 4, better: higher, chain: true,
      levelName: l => `cuentas de ${l} números`,
      levelShort: l => `${l} números`,
      goal: () => 'acertar 4 de 5',
      scoreText: s => `${s} de 5`,
      intro: () => 'Ten tu ábaco en 0. Te voy a dictar una cuenta: «Pon 3… más 4… menos 2». Ve moviendo las bolitas mientras escuchas y al final escribe lo que te dio.'
    },
    {
      id: 'mira', group: 'abaco', from: 'B1', icon: '👀', name: 'Mira y calcula', short: 'Los números salen uno por uno: súmalos en tu ábaco.',
      levels: [2, 3, 4, 5, 6, 7, 8], start: 2, rounds: 5, need: 4, better: higher, chain: true,
      levelName: l => `cuentas de ${l} números`,
      levelShort: l => `${l} números`,
      goal: () => 'acertar 4 de 5',
      scoreText: s => `${s} de 5`,
      intro: () => 'Ten tu ábaco en 0. Los números van a salir uno por uno. Ve haciendo la cuenta en tu ábaco y al final escribe lo que te dio.'
    },
    {
      id: 'globos', group: 'tablas', tablas: true, icon: '🎈', name: 'Revienta el globo', short: 'Toca el globo con el resultado antes de que se escape.',
      levels: [1, 2, 3, 4, 5], start: 1, rounds: 10, need: 8, better: higher,
      levelName: l => GLOBOS[l].name,
      levelShort: l => `Nivel ${l}`,
      goal: () => 'acertar 8 de 10',
      scoreText: s => `${s} de 10`,
      intro: () => 'Sale una multiplicación y suben globos con números. ¡Revienta el que tiene el resultado antes de que se escape!'
    },
    {
      id: 'carrera', group: 'tablas', tablas: true, icon: '⏱️', name: 'Carrera de tablas', short: 'Un minuto: ¿cuántas respondes bien?',
      levels: [1, 2, 3, 4, 5, 6], start: 1, better: higher,
      levelName: l => `meta de ${CARRERA_GOAL[l]} en un minuto`,
      levelShort: l => `Meta ${CARRERA_GOAL[l]}`,
      goal: l => `${CARRERA_GOAL[l]} bien en ${CARRERA_SECONDS} segundos`,
      scoreText: s => `${s} ✓`,
      intro: () => `Tienes ${CARRERA_SECONDS} segundos. Escribe el resultado y toca ✓. ¡Las que sabes de memoria van rapidísimo!`
    },
    {
      id: 'memorama', group: 'tablas', tablas: true, icon: '🃏', name: 'Parejas de tablas', short: 'Une cada multiplicación con su resultado.',
      levels: [3, 4, 5, 6, 8], start: 3, better: lower,
      levelName: l => `${l} parejas`,
      levelShort: l => `${l} parejas`,
      goal: l => `terminar en ${l * 2 + 2} turnos o menos`,
      scoreText: s => `${s} turnos`,
      intro: () => 'Toca dos cartas. Si una multiplicación y su resultado son pareja, se quedan boca arriba. ¡Recuerda dónde estaba cada carta!'
    },
    {
      id: 'saltos', group: 'tablas', tablas: true, icon: '🐸', name: 'Saltos de rana', short: 'Toca los números de la tabla en orden, de piedra en piedra.',
      levels: [1, 2, 3, 4], start: 1, better: lower,
      levelName: l => SALTOS[l].name,
      levelShort: l => `Nivel ${l}`,
      goal: l => `llegar en ${SALTOS[l].sec} segundos o menos, con máximo 2 errores`,
      scoreText: s => `${s} s`,
      intro: () => 'La rana salta de tantos en tantos. Toca las piedras de la tabla en orden: la primera, la segunda… ¡Cuidado con las piedras trampa!'
    },
    {
      id: 'schulte', group: 'mente', icon: '🔢', name: 'Tabla de Schulte', short: 'Encuentra los números en orden, rápido.',
      levels: [3, 4, 5], start: 3, better: lower,
      levelName: l => `la tabla de ${l}×${l}`,
      levelShort: l => `${l}×${l}`,
      goal: l => `terminar en ${SCHULTE_GOAL[l]} segundos o menos`,
      scoreText: s => `${s} s`,
      intro: () => 'Toca los números en orden: 1, 2, 3… Mira toda la tabla con calma.'
    },
    {
      id: 'span', group: 'mente', icon: '🧠', name: 'Recuerda el número', short: 'Mira un número, guárdalo en tu cabeza y escríbelo.',
      levels: [2, 3, 4, 5, 6, 7, 8], start: 3, rounds: 5, need: 4, better: higher,
      levelName: l => `números de ${l} cifras`,
      levelShort: l => `${l} cifras`,
      goal: () => 'acertar 4 de 5',
      scoreText: s => `${s} de 5`,
      intro: () => 'Te voy a mostrar un número por unos segundos. Míralo bien, repítelo en tu cabeza y, cuando se esconda, escríbelo.'
    },
    {
      id: 'flash', group: 'mente', icon: '🧮', name: 'Recuerda el ábaco', short: 'Mira el ábaco un momento y di qué número era.',
      levels: [1, 2, 3], start: 1, rounds: 8, need: 7, better: higher,
      levelName: l => (l === 1 ? 'números de 1 cifra' : `números de ${l} cifras`),
      levelShort: l => (l === 1 ? '1 cifra' : `${l} cifras`),
      goal: () => 'acertar 7 de 8',
      scoreText: s => `${s} de 8`,
      intro: () => 'El ábaco va a aparecer un momento. Fíjate en las bolitas que tocan la barra y, cuando se esconda, escribe el número.'
    },
    {
      id: 'corsi', group: 'mente', icon: '💡', name: 'Luces en orden', short: 'Mira cómo se encienden las luces y repítelas.',
      levels: [2, 3, 4, 5, 6, 7, 8], start: 3, rounds: 5, need: 4, better: higher,
      levelName: l => `${l} luces`,
      levelShort: l => `${l} luces`,
      goal: () => 'acertar 4 de 5',
      scoreText: s => `${s} de 5`,
      intro: () => 'Algunas luces se van a encender, una por una. Mira bien el orden y después tócalas igual.'
    }
  ];
  const BY_ID = Object.fromEntries(GAMES.map(g => [g.id, g]));

  /* ---------- Niveles, registro y dominio ---------- */

  // Estado guardado de un juego. Los datos de la versión anterior (que subía de
  // nivel de inmediato) se convierten volviendo al nivel inicial.
  function normalize(id, st) {
    const def = BY_ID[id];
    if (st && st.v === 2) return st;
    const best = {};
    if (id === 'schulte' && st && st.best) Object.assign(best, st.best);
    return { v: 2, level: def.start, count: 0, streak: 0, streakDays: [], hard: 0, best, plays: [] };
  }

  function topLevel(def, maxLevel) {
    const last = def.levels[def.levels.length - 1];
    return maxLevel ? Math.min(maxLevel, last) : last;
  }

  function stepLevel(def, level, dir) {
    const i = def.levels.indexOf(level);
    return def.levels[Math.max(0, Math.min(def.levels.length - 1, i + dir))];
  }

  // Registra una partida y decide si el nivel sube, baja o se mantiene.
  function applyResult(id, st, result, maxLevel, date) {
    const def = BY_ID[id];
    const level = st.level;
    st.count++;
    st.streak = result.ok ? st.streak + 1 : 0;
    st.streakDays = result.ok ? Array.from(new Set((st.streakDays || []).concat(date))) : [];
    st.hard = result.stars === 1 ? st.hard + 1 : 0;
    const prev = st.best[level];
    // Un tiempo rápido con muchos errores no cuenta como marca.
    const record = !result.noRecord && (prev === undefined || def.better(result.score, prev));
    if (record) st.best[level] = result.score;
    st.plays = st.plays.concat({ date, level, score: result.score, ok: result.ok, stars: result.stars }).slice(-40);

    let change = 0;
    const mastered = st.count >= MIN_PLAYS && st.streak >= STREAK_UP && st.streakDays.length >= MIN_DAYS;
    if (mastered && level < topLevel(def, maxLevel)) change = 1;
    else if (st.hard >= HARD_DOWN && level > def.levels[0]) change = -1;
    if (change) {
      st.level = stepLevel(def, level, change);
      st.count = 0;
      st.streak = 0;
      st.streakDays = [];
      st.hard = 0;
    }

    let message;
    if (change > 0) message = `¡Dominaste este nivel! La próxima vez: ${def.levelName(st.level)}.`;
    else if (change < 0) message = `Para ganar confianza, la próxima vez jugamos con ${def.levelName(st.level)}.`;
    else if (result.ok && st.streak >= STREAK_UP && st.streakDays.length < MIN_DAYS) message = 'Hoy ya lo dominas. ¡Si mañana también lo logras, subes de nivel!';
    else if (result.ok && st.streak >= STREAK_UP && level < topLevel(def, maxLevel)) message = 'Ya lo dominas. Unas partidas más y subes de nivel.';
    else if (result.ok && st.streak >= STREAK_UP) message = '¡Lo dominas! Sigue así para mejorar tu marca.';
    else if (result.ok) message = `¡Meta cumplida! Llevas ${st.streak} de ${STREAK_UP} seguidas.`;
    else message = `La meta es ${def.goal(level)}. ¡Tú puedes!`;
    return { change, record: record && prev !== undefined, message };
  }

  // Últimas partidas del nivel actual, para que vea cómo va mejorando.
  function recent(st, n) {
    return st.plays.filter(p => p.level === st.level).slice(-(n || 5));
  }

  /* ---------- Utilidades ---------- */

  // Posiciones fijas de los 9 bloques, repartidas como en el tablero de Corsi.
  const CORSI_BLOCKS = [
    [0.08, 0.66], [0.40, 0.80], [0.74, 0.72], [0.04, 0.34], [0.36, 0.48],
    [0.68, 0.40], [0.24, 0.10], [0.56, 0.16], [0.82, 0.06]
  ];

  function shuffle(list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function randomNumber(digits) {
    if (digits <= 1) return Math.floor(Math.random() * 10);
    return Math.floor(10 ** (digits - 1) + Math.random() * 9 * 10 ** (digits - 1));
  }

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  // Estrellas de una partida por rondas: meta cumplida = 3 estrellas.
  function roundStars(def, score) {
    return score >= def.need ? 3 : score >= Math.ceil(def.rounds * 0.6) ? 2 : 1;
  }

  // Controla el ciclo de vida: al salir del juego, las esperas pendientes se cancelan.
  function lifecycle() {
    let alive = true;
    const timers = new Set();
    return {
      get alive() { return alive; },
      wait(ms) {
        return new Promise(resolve => {
          const t = setTimeout(() => { timers.delete(t); if (alive) resolve(); }, ms);
          timers.add(t);
        });
      },
      stop() { alive = false; timers.forEach(clearTimeout); timers.clear(); }
    };
  }

  /* ---------- Tabla de Schulte ---------- */

  function schulte(env, life) {
    const size = env.level;
    const total = size * size;
    const numbers = shuffle(Array.from({ length: total }, (_, i) => i + 1));
    let next = 1;
    let errors = 0;
    let start = 0;

    env.board.innerHTML = '';
    const target = el('p', 'game-target', 'Busca el 1');
    const grid = el('div', 'schulte s' + size);
    numbers.forEach(n => {
      const b = el('button', 'schulte-cell', String(n));
      b.type = 'button';
      b.addEventListener('click', () => {
        if (!life.alive || !start) return;
        if (n !== next) {
          errors++;
          env.sounds.bad();
          b.classList.remove('is-wrong');
          void b.offsetWidth;
          b.classList.add('is-wrong');
          return;
        }
        b.classList.add('is-found');
        b.disabled = true;
        env.sounds.tick();
        next++;
        if (next > total) {
          const secs = Math.max(1, Math.round((Date.now() - start) / 1000));
          const goal = SCHULTE_GOAL[size];
          const ok = secs <= goal && errors <= 2;
          const stars = ok ? 3 : secs <= goal * 1.5 ? 2 : 1;
          env.finish({
            score: secs, ok, stars,
            text: `Terminaste en ${secs} ${secs === 1 ? 'segundo' : 'segundos'}` +
              (errors ? ` con ${errors} ${errors === 1 ? 'error' : 'errores'}.` : ' sin errores.')
          });
          return;
        }
        target.textContent = `Busca el ${next}`;
      });
      grid.appendChild(b);
    });
    env.board.appendChild(target);
    env.board.appendChild(grid);

    // Cuenta regresiva corta para que empiece mirando la tabla.
    (async () => {
      for (const n of ['3', '2', '1']) {
        env.status(n);
        await life.wait(600);
      }
      start = Date.now();
      env.say('¡Ya! Busca el 1.');
      const tick = () => {
        if (!life.alive || next > total) return;
        env.status(`${Math.round((Date.now() - start) / 1000)} s`);
        life.wait(500).then(tick);
      };
      tick();
    })();
  }

  /* ---------- Recuerda el número (memoria de cifras) ---------- */

  async function span(env, life) {
    const def = BY_ID.span;
    const len = env.level;
    let score = 0;
    for (let round = 1; round <= def.rounds && life.alive; round++) {
      env.status(`${round} de ${def.rounds}`);
      const value = String(randomNumber(len));
      env.board.innerHTML = '';
      const show = el('p', 'memory-number', value.split('').join(' '));
      env.board.appendChild(el('p', 'game-target', `Recuerda ${len} cifras`));
      env.board.appendChild(show);
      env.say('¡Mira bien!', null, '');
      await life.wait(800 + 750 * len);
      if (!life.alive) return;
      show.textContent = '? '.repeat(len).trim();
      show.classList.add('is-hidden');
      env.say('¿Qué número era?');
      const answer = await env.ask(len);
      if (!life.alive) return;
      if (answer === value) {
        score++;
        env.sounds.ok();
        env.say(`¡Sí! Era ${value}.`, 'ok');
      } else {
        env.sounds.bad();
        env.say(`Era ${value}.`, 'try');
      }
      await life.wait(1400);
    }
    if (!life.alive) return;
    env.finish({ score, ok: score >= def.need, stars: roundStars(def, score), text: `Acertaste ${score} de ${def.rounds}.` });
  }

  /* ---------- Recuerda el ábaco (flash) ---------- */

  async function flash(env, life) {
    const def = BY_ID.flash;
    const digits = env.level;
    let score = 0;
    for (let round = 1; round <= def.rounds && life.alive; round++) {
      env.status(`${round} de ${def.rounds}`);
      // Solo números que ya sabe leer en el ábaco (0–4, luego 0–5, luego 0–9; decenas…).
      const value = env.number(digits);
      env.board.innerHTML = '';
      const holder = el('div', 'exercise-abacus game-abacus');
      env.board.appendChild(holder);
      new env.Soroban(holder, { rods: Math.max(3, digits + 1), value, interactive: false, animate: false, showLabels: false });
      env.say('¡Mira!', null, '');
      await life.wait(1500 + 1000 * digits);
      if (!life.alive) return;
      holder.classList.add('is-hidden');
      env.say('¿Qué número era?');
      const answer = await env.ask(String(value).length);
      if (!life.alive) return;
      if (Number(answer) === value) {
        score++;
        env.sounds.ok();
        env.say(`¡Sí! Era el ${value}.`, 'ok');
      } else {
        env.sounds.bad();
        holder.classList.remove('is-hidden');
        env.say(`Era el ${value}. ¡Mira las bolitas!`, 'try');
        await life.wait(1200);
      }
      await life.wait(1200);
    }
    if (!life.alive) return;
    env.finish({ score, ok: score >= def.need, stars: roundStars(def, score), text: `Acertaste ${score} de ${def.rounds}.` });
  }

  /* ---------- Luces en orden (bloques de Corsi) ---------- */

  async function corsi(env, life) {
    const def = BY_ID.corsi;
    const len = env.level;
    env.board.innerHTML = '';
    const board = el('div', 'corsi');
    const blocks = CORSI_BLOCKS.map(([x, y], i) => {
      const b = el('button', 'corsi-block');
      b.type = 'button';
      b.style.left = (x * 100) + '%';
      b.style.top = (y * 100) + '%';
      b.setAttribute('aria-label', `Luz ${i + 1}`);
      board.appendChild(b);
      return b;
    });
    env.board.appendChild(board);

    const light = async (i, ms) => {
      blocks[i].classList.add('is-on');
      await life.wait(ms);
      blocks[i].classList.remove('is-on');
    };

    let score = 0;
    for (let round = 1; round <= def.rounds && life.alive; round++) {
      env.status(`${round} de ${def.rounds}`);
      const seq = shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8]).slice(0, len);
      board.classList.add('is-showing');
      env.say('Mira bien…', null, '');
      await life.wait(700);
      for (const i of seq) {
        if (!life.alive) return;
        await light(i, 650);
        await life.wait(250);
      }
      board.classList.remove('is-showing');
      env.say('¡Ahora tú!');
      const ok = await new Promise(resolve => {
        let k = 0;
        const handlers = blocks.map((b, i) => {
          const h = () => {
            if (!life.alive) return;
            light(i, 250);
            if (i !== seq[k]) { cleanup(); resolve(false); return; }
            env.sounds.tick();
            if (++k === seq.length) { cleanup(); resolve(true); }
          };
          b.addEventListener('click', h);
          return h;
        });
        function cleanup() { blocks.forEach((b, i) => b.removeEventListener('click', handlers[i])); }
      });
      if (!life.alive) return;
      if (ok) {
        score++;
        env.sounds.ok();
        env.say('¡Muy bien!', 'ok');
      } else {
        env.sounds.bad();
        env.say('Casi. ¡La siguiente!', 'try');
      }
      await life.wait(1200);
    }
    if (!life.alive) return;
    env.finish({ score, ok: score >= def.need, stars: roundStars(def, score), text: `Acertaste ${score} de ${def.rounds}.` });
  }

  /* ---------- Pon el número (ábaco físico) ---------- */

  // Espera a que toque uno de los botones; devuelve el índice del botón.
  function tap(buttons) {
    return new Promise(resolve => buttons.forEach((b, i) => b.addEventListener('click', () => resolve(i), { once: true })));
  }

  function button(cls, text) {
    const b = el('button', 'btn ' + cls, text);
    b.type = 'button';
    return b;
  }

  async function poner(env, life) {
    const def = BY_ID.poner;
    const digits = env.level;
    let correct = 0;
    let ms = 0;
    let prev = null;
    for (let round = 1; round <= def.rounds && life.alive; round++) {
      // Sin el 0 (sería solo limpiar) y sin repetir el anterior.
      let value = env.number(digits);
      for (let k = 0; k < 20 && (value === 0 || value === prev); k++) value = env.number(digits);
      prev = value;
      env.board.innerHTML = '';
      env.board.appendChild(el('p', 'game-target', 'Pon en tu ábaco:'));
      env.board.appendChild(el('p', 'memory-number', String(value)));
      const ready = button('btn-primary btn-xl', '✋ ¡Listo!');
      env.board.appendChild(ready);
      env.say(`Pon el ${value}.`);
      const start = Date.now();
      let waiting = true;
      const tick = () => {
        if (!life.alive || !waiting) return;
        env.status(`${round} de ${def.rounds} · ${Math.round((ms + Date.now() - start) / 1000)} s`);
        life.wait(500).then(tick);
      };
      tick();
      await tap([ready]);
      waiting = false;
      if (!life.alive) return;
      ms += Date.now() - start;
      env.status(`${round} de ${def.rounds} · ${Math.round(ms / 1000)} s`);

      // Revisión: el ábaco de la pantalla al lado del suyo.
      env.board.innerHTML = '';
      env.board.appendChild(el('p', 'game-target', '¿Tu ábaco se ve así?'));
      const holder = el('div', 'exercise-abacus game-abacus');
      env.board.appendChild(holder);
      new env.Soroban(holder, { rods: Math.max(3, digits + 1), value, interactive: false, animate: false, showLabels: false });
      const row = el('div', 'row center');
      const same = button('btn-primary btn-xl', '✓ ¡Igual!');
      const diff = button('btn-soft', '✗ No');
      row.appendChild(same);
      row.appendChild(diff);
      env.board.appendChild(row);
      env.say(`¿Tu ábaco se ve así? Es el ${value}.`, null, '¿Tu ábaco se ve así?');
      const answer = await tap([same, diff]);
      if (!life.alive) return;
      if (answer === 0) {
        correct++;
        env.sounds.ok();
        env.say('¡Muy bien!', 'ok');
        await life.wait(700);
      } else {
        env.sounds.bad();
        env.say(`Arréglalo en tu ábaco: mira las bolitas del ${value}.`, 'try');
        await life.wait(2600);
      }
    }
    if (!life.alive) return;
    const secs = Math.max(1, Math.round(ms / 1000));
    const goal = PONER_GOAL[digits];
    const ok = correct >= def.need && secs <= goal;
    const stars = ok ? 3 : correct >= def.need - 1 && secs <= goal * 1.5 ? 2 : 1;
    env.finish({
      score: secs, ok, stars, noRecord: correct < def.need,
      text: `Pusiste ${correct} de ${def.rounds} bien en ${secs} ${secs === 1 ? 'segundo' : 'segundos'}.`
    });
  }

  /* ---------- Escucha y calcula / Mira y calcula (ábaco físico) ---------- */

  // «3 + 4 − 2» para la pantalla y «Pon 3. Más 4. Menos 2.» para la voz.
  function chainText(terms) {
    return terms.map((t, i) => (i === 0 ? String(t) : (t < 0 ? ' − ' : ' + ') + Math.abs(t))).join('');
  }

  function termShown(t, i) {
    return i === 0 ? String(t) : (t < 0 ? '− ' : '+ ') + Math.abs(t);
  }

  function termSpoken(t, i) {
    return i === 0 ? `Pon ${t}.` : (t < 0 ? 'Menos ' : 'Más ') + Math.abs(t) + '.';
  }

  async function chainGame(env, life, def) {
    const count = env.level;
    // Sin voz en español, «Escucha y calcula» muestra los números como «Mira y calcula».
    const listen = def.id === 'escucha' && env.canSpeak;
    let score = 0;
    for (let round = 1; round <= def.rounds && life.alive; round++) {
      env.status(`${round} de ${def.rounds}`);
      const terms = env.chain(count);
      const total = terms.reduce((s, t) => s + t, 0);
      env.board.innerHTML = '';
      const hero = el('p', 'game-hero chain-hero', listen ? '🎧' : '👀');
      env.board.appendChild(hero);
      const shown = el('p', 'chain-term', '');
      env.board.appendChild(shown);
      const dots = el('div', 'chain-dots');
      terms.forEach(() => dots.appendChild(el('span', 'dot')));
      env.board.appendChild(dots);
      env.say('Limpia tu ábaco… ¡Atención!', null, '');
      if (listen) await env.speak(round === 1 ? 'Limpia tu ábaco. ¡Atención!' : 'Limpia tu ábaco. ¡La siguiente!');
      await life.wait(1600);
      for (let k = 0; k < terms.length; k++) {
        if (!life.alive) return;
        dots.children[k].classList.add('is-on');
        if (listen) {
          await env.speak(termSpoken(terms[k], k));
          if (!life.alive) return;
          await life.wait(CHAIN_PAUSE);
        } else {
          shown.textContent = termShown(terms[k], k);
          env.sounds.tick();
          await life.wait(CHAIN_PAUSE);
          shown.textContent = '';
          await life.wait(400);
        }
      }
      if (!life.alive) return;
      shown.textContent = '= ?';
      hero.hidden = true;
      env.say('¿Cuánto te dio?');
      const answer = await env.ask(env.answerLength);
      if (!life.alive) return;
      shown.textContent = `${chainText(terms)} = ${total}`;
      shown.classList.add('is-small');
      if (Number(answer) === total) {
        score++;
        env.sounds.ok();
        env.say(`¡Sí! Te dio ${total}.`, 'ok');
        await life.wait(1600);
      } else {
        env.sounds.bad();
        env.say(`Era ${total}. Mira la cuenta: ${chainText(terms)}.`, 'try');
        await life.wait(3600);
      }
      shown.classList.remove('is-small');
    }
    if (!life.alive) return;
    env.finish({ score, ok: score >= def.need, stars: roundStars(def, score), text: `Acertaste ${score} de ${def.rounds}.` });
  }

  const escucha = (env, life) => chainGame(env, life, BY_ID.escucha);
  const mira = (env, life) => chainGame(env, life, BY_ID.mira);

  /* ---------- Juegos con las tablas ---------- */

  // Resultados parecidos al correcto (los errores típicos: un grupo de más o de menos).
  function nearProducts(a, b, n) {
    const c = a * b;
    const cand = shuffle([a * (b + 1), a * (b - 1), (a + 1) * b, (a - 1) * b, c + 1, c - 1, c + 2, c + 10, c - 10]);
    const out = [];
    cand.forEach(x => { if (x > 0 && x !== c && !out.includes(x) && out.length < n) out.push(x); });
    return out;
  }

  async function globos(env, life) {
    const def = BY_ID.globos;
    const spec = GLOBOS[env.level];
    const facts = env.facts(def.rounds);
    let score = 0;
    for (let round = 0; round < facts.length && life.alive; round++) {
      const [a, b] = facts[round];
      env.status(`${round + 1} de ${facts.length}`);
      const right = spec.missing ? b : a * b;
      const others = spec.missing
        ? shuffle([b - 1, b + 1, b - 2, b + 2, b + 3, b - 3, b + 4].filter(x => x >= 1 && x <= 10 && x !== b)).slice(0, spec.opts - 1)
        : nearProducts(a, b, spec.opts - 1);
      const options = shuffle([right].concat(others));
      env.board.innerHTML = '';
      env.board.appendChild(el('p', 'gm-question', spec.missing ? `${a} × ? = ${a * b}` : `${a} × ${b} = ?`));
      const sky = el('div', 'balloons');
      sky.style.setProperty('--fly', `${spec.ms}ms`);
      const colors = ['#ff5d6c', '#3d7bff', '#ffb02e', '#22c08b', '#9b6bff'];
      const balloons = options.map((o, i) => {
        const bl = el('button', 'balloon', String(o));
        bl.type = 'button';
        bl.style.left = `${8 + (84 / options.length) * i}%`;
        bl.style.background = colors[i % colors.length];
        bl.style.animationDelay = `${i * 120}ms`;
        sky.appendChild(bl);
        return bl;
      });
      env.board.appendChild(sky);
      if (round === 0) env.say(spec.missing ? '¿Qué número falta?' : '¿Cuál es el resultado?', null, '');
      const picked = await Promise.race([tap(balloons), life.wait(spec.ms).then(() => -1)]);
      if (!life.alive) return;
      balloons.forEach(bl => { bl.disabled = true; bl.classList.add('is-stopped'); });
      const ok = picked >= 0 && options[picked] === right;
      const fact = `${a} × ${b} = ${a * b}`;
      balloons[options.indexOf(right)].classList.add('is-right');
      if (ok) {
        score++;
        balloons[picked].classList.add('is-pop');
        env.sounds.ok();
        env.say(`¡Pum! ${fact}.`, 'ok', `${a} por ${b}, ${a * b}`);
      } else {
        if (picked >= 0) balloons[picked].classList.add('is-wrong');
        env.sounds.bad();
        env.say(picked < 0 ? `¡Se escapó! ${fact}.` : `Era ${right}: ${fact}.`, 'try', `${a} por ${b}, ${a * b}`);
      }
      await life.wait(ok ? 900 : 1800);
    }
    if (!life.alive) return;
    env.finish({ score, ok: score >= def.need, stars: roundStars(def, score), text: `Reventaste ${score} de ${facts.length} globos.` });
  }

  async function carrera(env, life) {
    const goal = CARRERA_GOAL[env.level];
    let right = 0, wrong = 0, ended = false;
    env.board.innerHTML = '';
    const q = el('p', 'gm-question', '¡Prepárate…!');
    env.board.appendChild(q);
    await life.wait(1200);
    if (!life.alive) return;
    const end = Date.now() + CARRERA_SECONDS * 1000;
    const finish = () => {
      if (ended || !life.alive) return;
      ended = true;
      const ok = right >= goal;
      env.finish({
        score: right, ok, stars: ok ? 3 : right >= Math.ceil(goal * 0.7) ? 2 : 1,
        text: `Respondiste ${right} bien` + (wrong ? ` y ${wrong} con error.` : ', ¡sin errores!')
      });
    };
    const clock = () => {
      if (ended || !life.alive) return;
      const left = Math.ceil((end - Date.now()) / 1000);
      if (left <= 0) { finish(); return; }
      env.status(`⏱ ${left} s · ${right} ✓`);
      life.wait(250).then(clock);
    };
    clock();
    env.say('¡Ya!', null, '');
    let pool = [];
    while (life.alive && !ended) {
      if (!pool.length) pool = env.facts(12);
      const [a, b] = pool.shift();
      q.textContent = `${a} × ${b} =`;
      q.className = 'gm-question';
      const answer = await env.ask(3);
      if (!life.alive || ended) return;
      if (Number(answer) === a * b) { right++; env.sounds.tick(); q.classList.add('is-ok'); } else {
        wrong++;
        env.sounds.bad();
        q.textContent = `${a} × ${b} = ${a * b}`;
        q.classList.add('is-wrong');
        env.say(`${a} × ${b} = ${a * b}`, 'try', '');
        await life.wait(900);
        if (!life.alive || ended) return;
      }
      [...env.board.querySelectorAll('.answer-row')].forEach(r => r.remove());
    }
  }

  async function memorama(env, life) {
    const pairs = env.level;
    // Parejas con resultados distintos, para que cada carta tenga una sola pareja.
    const chosen = [];
    for (let k = 0; k < 6 && chosen.length < pairs; k++) {
      env.facts(pairs * 3).forEach(([a, b]) => { if (chosen.length < pairs && !chosen.some(([x, y]) => x * y === a * b)) chosen.push([a, b]); });
    }
    const cards = shuffle(chosen.flatMap(([a, b], i) => [{ pair: i, text: `${a} × ${b}`, kind: 'op' }, { pair: i, text: String(a * b), kind: 'res' }]));
    env.board.innerHTML = '';
    const grid = el('div', 'memo-grid');
    grid.style.gridTemplateColumns = `repeat(${cards.length <= 6 ? 3 : 4}, 1fr)`;
    env.board.appendChild(grid);
    let open = [];
    let turns = 0, found = 0, busy = false;
    const start = Date.now();
    await new Promise(resolve => {
      cards.forEach(card => {
        const b = el('button', 'memo-card');
        b.type = 'button';
        b.appendChild(el('span', 'memo-back', '?'));
        b.appendChild(el('span', 'memo-front ' + card.kind, card.text));
        b.addEventListener('click', () => {
          if (!life.alive || busy || b.classList.contains('is-open') || b.classList.contains('is-done')) return;
          b.classList.add('is-open');
          env.sounds.tick();
          open.push({ b, card });
          if (open.length < 2) return;
          turns++;
          env.status(`${turns} ${turns === 1 ? 'turno' : 'turnos'} · ${found} de ${pairs}`);
          const [x, y] = open;
          open = [];
          if (x.card.pair === y.card.pair) {
            x.b.classList.add('is-done');
            y.b.classList.add('is-done');
            found++;
            env.sounds.ok();
            env.say(`¡Pareja! ${chosen[x.card.pair][0]} × ${chosen[x.card.pair][1]} = ${chosen[x.card.pair][0] * chosen[x.card.pair][1]}.`, 'ok', '');
            env.status(`${turns} ${turns === 1 ? 'turno' : 'turnos'} · ${found} de ${pairs}`);
            if (found === pairs) resolve();
          } else {
            busy = true;
            env.sounds.bad();
            life.wait(900).then(() => { x.b.classList.remove('is-open'); y.b.classList.remove('is-open'); busy = false; });
          }
        });
        grid.appendChild(b);
      });
      env.say('Toca dos cartas…', null, '');
    });
    if (!life.alive) return;
    await life.wait(700);
    if (!life.alive) return;
    const goal = pairs * 2 + 2;
    const ok = turns <= goal;
    const secs = Math.max(1, Math.round((Date.now() - start) / 1000));
    env.finish({ score: turns, ok, stars: ok ? 3 : turns <= Math.round(goal * 1.4) ? 2 : 1, text: `Encontraste las ${pairs} parejas en ${turns} turnos (${secs} segundos).` });
  }

  function saltos(env, life) {
    const spec = SALTOS[env.level];
    // La tabla: de las que ya empezó, más seguido la más nueva.
    const tables = env.tables;
    const n = Math.random() < 0.5 ? tables[tables.length - 1] : tables[Math.floor(Math.random() * tables.length)];
    const multiples = Array.from({ length: spec.count }, (_, i) => n * (i + 1));
    const max = n * (spec.count + 1);
    const traps = new Set();
    const near = spec.near ? shuffle(multiples.flatMap(m => [m - 1, m + 1, m + 2, m - 2])) : [];
    near.forEach(x => { if (traps.size < spec.cells - spec.count && x > 0 && x % n !== 0) traps.add(x); });
    for (let k = 0; k < 400 && traps.size < spec.cells - spec.count; k++) {
      const x = 1 + Math.floor(Math.random() * max);
      if (x % n !== 0) traps.add(x);
    }
    const stones = shuffle(multiples.concat([...traps]));
    let next = 0, errors = 0;
    const start = Date.now();
    env.board.innerHTML = '';
    const path = el('p', 'frog-path', `🐸 De ${n} en ${n}:`);
    env.board.appendChild(path);
    const grid = el('div', 'frog-grid');
    grid.style.gridTemplateColumns = `repeat(${spec.cols}, 1fr)`;
    env.board.appendChild(grid);
    stones.forEach(v => {
      const b = el('button', 'frog-stone', String(v));
      b.type = 'button';
      b.addEventListener('click', () => {
        if (!life.alive || b.disabled || next >= multiples.length) return;
        if (v === multiples[next]) {
          b.disabled = true;
          b.classList.add('is-found');
          path.textContent = `🐸 De ${n} en ${n}: ${multiples.slice(0, next + 1).join(', ')}`;
          env.sounds.tick();
          next++;
          if (next === multiples.length) {
            const secs = Math.max(1, Math.round((Date.now() - start) / 1000));
            const ok = secs <= spec.sec && errors <= 2;
            env.say(`¡Llegó! La tabla del ${n}: ${multiples.join(', ')}.`, 'ok', '');
            life.wait(600).then(() => env.finish({
              score: secs, ok, stars: ok ? 3 : secs <= spec.sec * 1.5 && errors <= 4 ? 2 : 1, noRecord: errors > 2,
              text: `Saltaste de ${n} en ${n} en ${secs} ${secs === 1 ? 'segundo' : 'segundos'}` + (errors ? ` con ${errors} ${errors === 1 ? 'error' : 'errores'}.` : ' sin caer al agua.')
            }));
          }
        } else {
          errors++;
          env.sounds.bad();
          b.classList.remove('is-wrong');
          void b.offsetWidth;
          b.classList.add('is-wrong');
          env.say(v % n === 0 ? `El ${v} es de la tabla, pero todavía no: primero el ${multiples[next]}.` : `¡Splash! El ${v} no es de la tabla del ${n}.`, 'try', '');
        }
      });
      grid.appendChild(b);
    });
    env.say(`Salta de ${n} en ${n}. Primero el ${n}.`);
    const tick = () => {
      if (!life.alive || next >= multiples.length) return;
      env.status(`${Math.round((Date.now() - start) / 1000)} s`);
      life.wait(500).then(tick);
    };
    tick();
  }

  const ENGINES = { poner, escucha, mira, globos, carrera, memorama, saltos, schulte, span, flash, corsi };

  // Arranca un juego en el nivel indicado. Devuelve una función para detenerlo.
  function start(id, env) {
    const life = lifecycle();
    ENGINES[id](env, life);
    return () => life.stop();
  }

  // Juego sugerido del día: cambia cada día, entre los que ya están abiertos.
  function gameOfDay(dayNumber, list) {
    const games = list && list.length ? list : GAMES;
    return games[((dayNumber % games.length) + games.length) % games.length];
  }

  global.Juegos = { GAMES, GROUPS, BY_ID, MIN_PLAYS, STREAK_UP, HARD_DOWN, MIN_DAYS, PONER_GOAL, start, gameOfDay, normalize, applyResult, recent, topLevel };
})(window);
