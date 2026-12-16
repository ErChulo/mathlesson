// Runs INSIDE the sandboxed frame (ADR-0037), never in the app. It is sent there as text, after the
// libraries the job needs. Everything it posts back is untrusted.
(() => {
  const post = (message) => parent.postMessage(message, '*');
  const fail = (error) => post({ error: String((error && error.message) || error) });
  const evaluate = (source) => (0, eval)(source);

  // v4.9.22's table: numbers with two decimals, everything else as written.
  window.renderAqTable = (table, caption) => {
    const columns = table.columnNames();
    const cell = (value) => (typeof value === 'number' ? value.toFixed(2) : String(value));
    const rows = table.objects().map((row) => `<tr>${columns.map((name) => `<td>${cell(row[name])}</td>`).join('')}</tr>`);
    const head = caption ? `<p class="aq-caption">${caption}</p>` : '';
    return `${head}<table><thead><tr>${columns.map((name) => `<th>${name}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`;
  };

  function table({ code, isFunction }) {
    let result = isFunction ? evaluate(`(${code}\n)`)() : new Function('aq', 'renderAqTable', code)(window.aq, window.renderAqTable);
    if (window.aq && result instanceof window.aq.ColumnTable) result = window.renderAqTable(result);
    post({ done: result === null || result === undefined ? '' : String(result) });
  }

  // `Plotly` only notes what it was asked to draw; the app draws it with its own Plotly.
  function chart({ code }) {
    let drawn;
    const list = (value) => (Array.isArray(value) ? value : [value]);
    const draw = (_, data = [], layout = {}, config = {}) => {
      drawn = { traces: list(data), layout, config };
    };
    const methods = {
      newPlot: draw,
      react: draw,
      plot: draw,
      addTraces: (_, traces) => void drawn?.traces.push(...list(traces)),
      relayout: (_, update) => void (drawn && Object.assign(drawn.layout, update)),
    };
    window.Plotly = new Proxy(methods, { get: (target, name) => target[name] ?? (() => {}) });
    const element = document.body.appendChild(document.createElement('div'));
    const layout = { font: {}, margin: {}, xaxis: {}, yaxis: {}, legend: {} };
    evaluate(`(${code}\n)`)(layout, element);
    if (!drawn) throw new Error('The chart function draws nothing: it has to call Plotly.newPlot.');
    // JSON leaves out functions and elements, and turns typed arrays into plain objects.
    const plain = (_, value) => (ArrayBuffer.isView(value) ? Array.from(value) : value);
    post({ done: JSON.parse(JSON.stringify(drawn, plain)) });
  }

  // The values of an exploration's formula. A point that throws is a gap on a curve and 0 on a
  // surface, as in v4.9.22.
  function sample({ code, surface, xs, ys, params }) {
    const fn = evaluate(`(${code}\n)`);
    const at = (x, y) => {
      try {
        const z = surface ? fn(x, y, params) : fn(x, params);
        return Number.isFinite(z) ? z : null;
      } catch {
        return surface ? 0 : null;
      }
    };
    post({ done: ys.map((y) => xs.map((x) => at(x, y))) });
  }

  function board({ code, height, colors }) {
    document.body.style.color = colors.text;
    document.body.style.font = '14px system-ui, sans-serif';
    const wrap = document.body.appendChild(document.createElement('div'));
    const box = wrap.appendChild(document.createElement('div'));
    box.id = 'board';
    box.className = 'jxgbox';
    box.style.cssText = `position:relative;width:${window.innerWidth}px;height:${height}px;overflow:hidden;touch-action:none`;
    const { JXG } = window;
    JXG.Options.text.cssDefaultStyle = `position:absolute;white-space:nowrap;color:${colors.text};`;
    // JSXGraph draws these black, which the dark theme cannot show.
    for (const part of [JXG.Options.text, JXG.Options.label]) Object.assign(part, { strokeColor: colors.text, highlightStrokeColor: colors.text });
    Object.assign(JXG.Options.slider, { strokeColor: colors.text, fillColor: colors.text });
    Object.assign(JXG.Options.slider.baseline, { strokeColor: colors.muted, highlightStrokeColor: colors.muted });
    Object.assign(JXG.Options.slider.highline, { strokeColor: colors.text, highlightStrokeColor: colors.text });
    const sliderParts = (JXG.Options.slider.label ??= {});
    const sliderTicks = (JXG.Options.slider.ticks ??= {});
    for (const part of [sliderParts, sliderTicks]) Object.assign(part, { strokeColor: colors.text, highlightStrokeColor: colors.text });
    const axis = { strokeColor: colors.muted, ticks: { strokeColor: colors.muted } };
    const made = JXG.JSXGraph.initBoard('board', {
      boundingbox: [-5, 5, 5, -5],
      axis: true,
      keepAspectRatio: false,
      showCopyright: false,
      showNavigation: false,
      pan: { enabled: true, needTwoFingers: true },
      zoom: { enabled: true, wheel: true, needCtrl: false, min: 0.1, max: 10 },
      defaultAxes: { x: axis, y: axis },
    });
    new Function('board', 'JXG', 'wrap', code)(made, JXG, wrap);
    made.update();
    window.addEventListener('resize', () => made.resizeContainer(window.innerWidth, height));
    post({ done: true });
  }

  window.__run = (job) => {
    try {
      ({ table, chart, sample, board })[job.kind](job);
    } catch (error) {
      fail(error);
    }
  };
})();
