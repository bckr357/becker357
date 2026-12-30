// Nach Aufgabenmodulen, vor MathJax und player.js laden.
(() => {
  const lab = window.MTGBruchlabor;
  const frac = (n, d) => '\\frac{' + n + '}{' + d + '}';
  const decimal = x => formatUtils.toDecimalComma(x).replace(',', '{,}');
  const math = expression => '\\(' + expression + '\\)';

  for (const box of document.querySelectorAll('[data-schriftlich]')) {
    const [operation, a, b] = box.dataset.schriftlich.split(' ');
    box.innerHTML = operation === 'div' ? writtenCalc.div(+a, +b, true) : writtenCalc.mul(+a, +b);
  }

  for (const box of document.querySelectorAll('[data-bruchbild]')) {
    const [model, n, d] = box.dataset.bruchbild.split(' ');
    box.innerHTML = lab.render({num: +n, den: +d}, {model, point: model === 'strecke'});
  }

  function task(kind) {
    if (['plus', 'minus', 'geteilt'].includes(kind)) {
      const type = kind === 'geteilt' ? 'multiplizieren_dividieren' : 'addieren_subtrahieren';
      const result = createTask('dezimalbrueche_' + type, 5, {
        worksheetColumn: {isLeft: kind === 'plus', gap: false}
      });
      const inline = html => html.replace('\\[', '\\(').replace('\\]', '\\)')
        .replace('\\boldsymbol', '\\mathbf').replace(/(\d),(\d)/g, '$1{,}$2');
      return [inline(result.textPrint), inline(result.solution)];
    }
    const k = randInt(2, 9);
    const a = randInt(11, 999);
    if (kind === 'mal') {
      return [math(decimal(a / 100) + ' \\cdot ' + k), math(decimal(a * k / 100))];
    }
    if (kind === 'mittel') {
      const values = Array.from({length: 4}, () => randInt(1, 12));
      const sum = values.reduce((x, y) => x + y);
      return [values.join(' | '), math(sum + ':4=' + decimal(sum / 4))];
    }
    if (kind === 'runden') {
      const places = randInt(1, 2);
      const value = a * 10 + k;
      return [math(decimal(value / 10 ** (places + 1))) + ' auf ' + (places === 1 ? 'Zehntel' : 'Hundertstel'),
        math((Math.round(value / 10) / 10 ** places).toFixed(places).replace('.', '{,}'))];
    }
    if (kind === 'zehner' || kind === 'komma') {
      const base = 10 ** randInt(1, 3);
      const pair = [math(frac(a, base)), math(decimal(a / base))];
      return kind === 'zehner' ? pair : pair.reverse();
    }
    if (kind === 'zehnmal' || kind === 'zehntel') {
      const power = randInt(1, 3);
      const times = kind === 'zehnmal';
      return [math(decimal(a / 10) + (times ? ' \\cdot ' : ' : ') + 10 ** power),
        math(decimal(times ? a * 10 ** (power - 1) : a / 10 ** (power + 1)))];
    }

    // Stufe 0 im Bruchlabor liefert bei + und − stets gleiche Nenner.
    if (kind === 'quantity') {
      const {n, d} = lab.generate('show');
      const whole = d * k;
      const {part} = lab.calculate(kind, {n, d, whole});
      return [math(frac(n,d)) + ' von ' + whole + ' m', math(whole + ':' + d + '\\cdot' + n + '=' + part) + ' m'];
    }
    const values = lab.generate(kind);
    const {n, d, m, e} = values;
    const {num, den} = lab.evaluate(values);
    const left = frac(n, d);
    const right = frac(m, e);
    const result = frac(num, den);
    switch (kind) {
      case 'compare': return [math(left + ' \\square ' + right), math(left + (num < 0 ? '<' : num > 0 ? '>' : '=') + right)];
      case 'add': return [math(left + '+' + right), math(frac(n + '+' + m, d) + '=' + result)];
      case 'subtract': return [math(left + '-' + right), math(frac(n + '-' + m, d) + '=' + result)];
      case 'scale': return [math(left + '\\cdot' + values.k), math(frac(n + '\\cdot' + values.k, d) + '=' + result)];
      case 'share': return [math(left + ':' + values.k), math(frac(n, d + '\\cdot' + values.k) + '=' + result)];
      case 'expand': return ['Erweitere ' + math(left) + ' mit ' + values.k, math(result)];
      case 'reduce': return ['Kürze ' + math(left) + ' durch ' + values.k, math(result)];
    }
  }

  for (const box of document.querySelectorAll('[data-aufgabenreihe]')) {
    const kinds = box.dataset.aufgabenreihe.split(/\s+/);
    const grid = document.createElement('div');
    grid.className = 'aufgabenreihe';
    const cells = Array.from({length: 6}, (_, i) => {
      const cell = document.createElement('div');
      cell.innerHTML = '<b>' + 'abcdef'[i] + ')</b> <span></span><div data-loesung><span></span></div>';
      grid.append(cell);
      return cell;
    });
    function fill() {
      const used = new Set();
      cells.forEach((cell, i) => {
        const kind = kinds[i % kinds.length];
        let pair = task(kind);
        for (let j = 0; j < 30 && used.has(pair[0]); j++) pair = task(kind);
        used.add(pair[0]);
        cell.querySelector('button[aria-expanded=true]')?.click();
        cell.querySelector(':scope > span').innerHTML = pair[0];
        cell.querySelector('[data-loesung] span').innerHTML = pair[1];
      });
    }
    fill();
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = '↻ Neue Aufgaben';
    button.onclick = async event => {
      event.stopPropagation();
      button.disabled = true;
      try {
        await window.MathJax?.startup?.promise;
        window.MathJax?.typesetClear?.([grid]);
        fill();
        await window.MathJax?.typesetPromise?.([grid]);
      } finally {
        button.disabled = false;
      }
    };
    box.append(grid, button);
  }
})();
