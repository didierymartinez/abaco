/*
 * Ábaco – tablas de multiplicar.
 *
 * Se aprenden en un orden evolutivo: primero las que se cuentan fácil (2, 10 y 5),
 * luego las que salen de ellas (3, 4 y 9) y al final las demás (6, 7 y 8), que
 * para entonces ya tienen la mayoría de sus resultados aprendidos al revés
 * (3 × 7 = 7 × 3). Cada tabla tiene tres pasos, como la ruta del ábaco:
 *   👀 Entiende  qué es multiplicar (grupos iguales, filas) y el truco de la tabla
 *   🔢 Cuenta    decir la tabla en orden, contando de n en n
 *   ⭐ Practica  los resultados salteados, de memoria
 *
 * Cada resultado («dato», p. ej. 3 × 4) tiene una caja de repaso, como las
 * tarjetas de Leitner: sube una caja cuando lo responde bien y rápido (una vez
 * por día como máximo) y vuelve a la caja 1 si se equivoca. Las cajas altas se
 * repasan cada vez menos seguido. 3 × 4 y 4 × 3 son el mismo dato.
 */
(function (global) {
  'use strict';

  const ORDER = [2, 10, 5, 3, 4, 9, 6, 7, 8];
  // Días de espera para volver a preguntar un dato, según su caja (0 a 5).
  const INTERVAL = [0, 0, 1, 2, 4, 7];
  const MASTER_BOX = 4;   // dato dominado
  const OPEN_BOX = 2;     // con 8 datos en esta caja se abre la tabla siguiente
  const OPEN_COUNT = 8;
  const FAST_SECONDS = 6; // bien y rápido = lo recordó, no lo contó

  const INFO = {
    2: { name: 'Los dobles', idea: 'Por 2 es el doble: sumar el número dos veces.', example: 4 },
    10: { name: 'Agrega un cero', idea: 'Por 10, el número pasa a las decenas: se le agrega un 0. En el ábaco, se corre una varilla a la izquierda.', example: 3 },
    5: { name: 'La mitad de 10', idea: 'Por 5 siempre termina en 0 o en 5. Es la mitad de por 10: 6 × 10 = 60, y la mitad de 60 es 30.', example: 3 },
    3: { name: 'Doble y uno más', idea: 'Por 3 es el doble y un grupo más: 3 × 4 = 4 + 4 + 4 = 8 + 4 = 12.', example: 4 },
    4: { name: 'El doble del doble', idea: 'Por 4 es el doble del doble: 4 × 6 → el doble de 6 es 12, y el doble de 12 es 24.', example: 3 },
    9: { name: 'Uno menos que 10', idea: 'Por 9 es por 10 quitando un grupo: 9 × 6 = 60 − 6 = 54. Fíjate: las cifras siempre suman 9 (5 + 4).', example: 3 },
    6: { name: 'Por 5 y uno más', idea: 'Por 6 es por 5 y un grupo más: 6 × 7 = 35 + 7 = 42.', example: 3 },
    7: { name: 'Por 5 y dos más', idea: 'Por 7 es por 5 y dos grupos más: 7 × 6 = 30 + 12 = 42.', example: 3 },
    8: { name: 'Doble, doble, doble', idea: 'Por 8 es el doble de por 4: 8 × 6 → 6, 12, 24, 48.', example: 3 }
  };

  const key = (a, b) => (a <= b ? `${a}x${b}` : `${b}x${a}`);
  const factsOf = n => Array.from({ length: 10 }, (_, i) => [n, i + 1]);

  function parseDay(d) {
    const [y, m, day] = d.split('-').map(Number);
    return Date.UTC(y, m - 1, day) / 86400000;
  }
  const daysBetween = (a, b) => Math.round(parseDay(b) - parseDay(a));

  function state(st, a, b) {
    return st.facts[key(a, b)] || { box: 0, last: null, up: null, right: 0, wrong: 0 };
  }

  // Registra una respuesta y devuelve el dato actualizado.
  function answer(st, a, b, ok, fast, date) {
    const f = Object.assign({}, state(st, a, b));
    if (ok) {
      f.right++;
      if (fast && f.up !== date && f.box < 5) { f.box++; f.up = date; }
    } else {
      f.wrong++;
      f.box = Math.min(f.box, 1);
    }
    f.last = date;
    st.facts[key(a, b)] = f;
    return f;
  }

  const isDue = (f, date) => !f.last || daysBetween(f.last, date) >= INTERVAL[f.box];

  // Cuántos datos de la tabla n están en cada estado.
  function progress(st, n) {
    const facts = factsOf(n).map(([a, b]) => state(st, a, b));
    return {
      mastered: facts.filter(f => f.box >= MASTER_BOX).length,
      open: facts.filter(f => f.box >= OPEN_BOX).length,
      seen: facts.filter(f => f.right || f.wrong).length
    };
  }

  const tableState = (st, n) => st.tables[n] || {};
  const started = (st, n) => !!tableState(st, n).lesson;
  const isMastered = (st, n) => progress(st, n).mastered === 10;

  // Una tabla se abre cuando la anterior tiene su práctica hecha y 8 datos en la caja 2.
  function isOpen(st, n) {
    const i = ORDER.indexOf(n);
    if (i <= 0) return true;
    const prev = ORDER[i - 1];
    return !!tableState(st, prev).practice && progress(st, prev).open >= OPEN_COUNT;
  }

  // La tabla en la que va: la última que se abrió. Las anteriores siguen en el repaso de cada día.
  function current(st) {
    const open = ORDER.filter(n => isOpen(st, n));
    return open[open.length - 1];
  }

  // Datos de la tabla n que ya sabe por otras tablas (3 × 2 = 2 × 3).
  function alreadyKnown(st, n) {
    return factsOf(n).filter(([a, b]) => b !== n && b !== 1 && state(st, a, b).box >= OPEN_BOX);
  }

  function shuffle(list, rng) {
    const r = rng || Math.random;
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // A veces se pregunta al revés (7 × 3 en vez de 3 × 7) para que sea el mismo dato.
  const maybeSwap = ([a, b], r) => ((r || Math.random)() < 0.4 ? [b, a] : [a, b]);

  // Práctica de una tabla: sus 10 datos salteados y 2 de repaso de tablas anteriores.
  function tableSet(st, n) {
    const own = shuffle(factsOf(n)).map(f => maybeSwap(f));
    const review = shuffle(ORDER.slice(0, ORDER.indexOf(n)).flatMap(factsOf).filter(([a, b]) => b !== 1)).slice(0, 2);
    const items = own.slice();
    review.forEach((f, i) => items.splice(3 + i * 5, 0, maybeSwap(f)));
    return items;
  }

  // Práctica de hoy: primero los datos que tocan repasar (los más débiles), luego la tabla actual.
  function dailySet(st, date, size) {
    const n = size || 15;
    const tables = ORDER.filter(t => started(st, t));
    const seen = new Set();
    const pool = [];
    tables.flatMap(factsOf).forEach(([a, b]) => {
      const k = key(a, b);
      if (seen.has(k) || a === 1 || b === 1) return;
      seen.add(k);
      pool.push([a, b]);
    });
    const due = shuffle(pool.filter(([a, b]) => isDue(state(st, a, b), date)))
      .sort((x, y) => state(st, x[0], x[1]).box - state(st, y[0], y[1]).box);
    const cur = current(st);
    const rest = shuffle(pool.filter(f => !due.includes(f) && (f[0] === cur || f[1] === cur)));
    const extra = shuffle(pool.filter(f => !due.includes(f) && !rest.includes(f)));
    return shuffle(due.concat(rest, extra).slice(0, n)).map(f => maybeSwap(f));
  }

  // Pista para recordar un resultado con lo que ya sabe.
  function hint(a, b) {
    const c = a * b;
    const pickOrder = [1, 10, 2, 5, 9, 4, 3, 6, 8, 7];
    const m = pickOrder.find(x => x === a || x === b);
    const o = m === a ? b : a;
    switch (m) {
      case 1: return `Por 1 queda igual: ${o} × 1 = ${o}.`;
      case 10: return `Por 10 se agrega un cero: ${o} → ${o}0.`;
      case 2: return `Es el doble de ${o}: ${o} + ${o} = ${c}.`;
      case 5: return `Es la mitad de ${o} × 10: la mitad de ${o * 10} es ${c}.`;
      case 9: return `Es ${o} × 10 menos ${o}: ${o * 10} − ${o} = ${c}.`;
      case 4: return `Es el doble del doble de ${o}: ${o * 2}, y luego ${c}.`;
      case 3: return `Es el doble de ${o} y uno más: ${o * 2} + ${o} = ${c}.`;
      case 6: return `Es ${o} × 5 y uno más: ${o * 5} + ${o} = ${c}.`;
      case 8: return `Es el doble de ${o} × 4: ${o * 4} + ${o * 4} = ${c}.`;
      default: return `Es ${o} × 5 y dos más: ${o * 5} + ${o * 2} = ${c}.`;
    }
  }

  // Tarjetas de la lección «Entiende». visual: grupos de bolitas, filas o la cuenta de n en n.
  function lesson(st, n) {
    const info = INFO[n];
    const cards = [];
    if (n === ORDER[0]) {
      cards.push(
        { text: 'Multiplicar es juntar grupos iguales. Aquí hay 3 grupos de 2 bolitas.', visual: { type: 'groups', groups: 3, size: 2 } },
        { text: 'El signo × se lee «por». 3 × 2 se lee «tres por dos»: 3 grupos de 2. Es lo mismo que sumar 2 + 2 + 2 = 6.', visual: { type: 'groups', groups: 3, size: 2, sum: true } },
        { text: 'También podemos poner las bolitas en filas: 3 filas de 2. Siguen siendo 6.', visual: { type: 'array', rows: 3, cols: 2 } },
        { text: 'Si giramos las filas vemos 2 filas de 3. ¡Da lo mismo! 3 × 2 = 2 × 3 = 6. Por eso, cuando aprendes uno, ya sabes el otro.', visual: { type: 'array', rows: 2, cols: 3 } },
        { text: 'Por 1 queda igual: 5 × 1 = 5 (un grupo de 5). Y por 0 da 0: si no hay grupos, no hay bolitas.', visual: { type: 'groups', groups: 1, size: 5 } }
      );
    }
    const ex = info.example;
    cards.push({ text: `La tabla del ${n}: ${info.name.toLowerCase()}. ${info.idea}`, visual: { type: n === 10 ? 'array' : 'groups', groups: ex, size: n, rows: ex, cols: n } });
    cards.push({ text: `Para decir la tabla del ${n} contamos de ${n} en ${n}: cada vez sumamos ${n} más.`, visual: { type: 'skip', n } });
    const known = alreadyKnown(st, n);
    if (known.length) {
      cards.push({
        text: `¡Ya sabes ${known.length} de esta tabla por otras tablas! ${known.map(([a, b]) => `${a} × ${b} = ${b} × ${a}`).join(', ')}.`,
        visual: { type: 'known', facts: known }
      });
    }
    return cards;
  }

  // Hoja imprimible: la tabla en orden para completar y datos salteados de repaso.
  function sheet(st, n, rng) {
    const r = rng || Math.random;
    const ordered = factsOf(n);
    const learned = ORDER.filter(t => started(st, t) || t === n);
    // Cada resultado distinto una vez (3 × 4 y 4 × 3 cuentan como uno) antes de repetir alguno.
    const seen = new Set();
    const pool = learned.flatMap(factsOf).filter(([a, b]) => {
      if (b === 1 || seen.has(key(a, b))) return false;
      seen.add(key(a, b));
      return true;
    });
    const mixed = [];
    while (mixed.length < 20) shuffle(pool, r).forEach(f => { if (mixed.length < 20) mixed.push(maybeSwap(f, r)); });
    return { ordered, mixed };
  }

  global.Tablas = {
    ORDER, INFO, INTERVAL, MASTER_BOX, OPEN_BOX, OPEN_COUNT, FAST_SECONDS,
    key, factsOf, state, answer, isDue, progress, started, isMastered, isOpen, current,
    alreadyKnown, tableSet, dailySet, hint, lesson, sheet, tableState
  };
})(window);
