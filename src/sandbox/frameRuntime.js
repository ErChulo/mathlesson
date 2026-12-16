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

  // `Plotly` only notes what it was asked to draw; the app draws it with its own Plotly. A function
  // that handles the chart's events keeps this frame: the app sends each event here (`__event`), the
  // handlers change the chart, and the app draws it again.
  let chartState;

  function chart({ code }) {
    const list = (value) => (Array.isArray(value) ? value : [value]);
    const element = document.body.appendChild(document.createElement('div'));
    const state = (chartState = { drawn: undefined, handlers: {}, element });
    // "marker.color" and "shapes[0].x0" name a place inside, as in Plotly.
    const put = (target, path, value) => {
      const keys = path.replace(/\[(\d+)\]/g, '.$1').split('.');
      const last = keys.pop();
      let at = target;
      for (const key of keys) at = at[key] ??= {};
      at[last] = value;
    };
    const relayout = (update) => {
      for (const [path, value] of Object.entries(update || {})) put(state.drawn.layout, path, value);
    };
    // As Plotly.restyle: a list gives each chosen trace its own value.
    const restyle = (update, chosen) => {
      const traces = chosen === undefined ? state.drawn.traces.map((_, i) => i) : list(chosen);
      for (const [path, value] of Object.entries(update || {})) {
        traces.forEach((trace, i) => {
          if (state.drawn.traces[trace]) put(state.drawn.traces[trace], path, Array.isArray(value) ? value[i % value.length] : value);
        });
      }
    };
    // Every call answers with a promise of the element, since scripts chain `.then` on them.
    const call = (change) => (_, ...rest) => {
      change(...rest);
      element.data = state.drawn?.traces;
      element.layout = state.drawn?.layout;
      return Promise.resolve(element);
    };
    const draw = call((data = [], layout = {}, config = {}) => {
      state.drawn = { traces: list(data), layout, config };
    });
    const methods = {
      newPlot: draw,
      react: draw,
      plot: draw,
      addTraces: call((traces) => state.drawn?.traces.push(...list(traces))),
      deleteTraces: call((chosen) => {
        const gone = new Set(list(chosen).map((i) => (i < 0 ? state.drawn.traces.length + i : i)));
        state.drawn.traces = state.drawn.traces.filter((_, i) => !gone.has(i));
      }),
      restyle: call((update, chosen) => state.drawn && restyle(update, chosen)),
      relayout: call((update) => state.drawn && relayout(update)),
      update: call((traces, layout, chosen) => state.drawn && (restyle(traces, chosen), relayout(layout))),
    };
    window.Plotly = new Proxy(methods, { get: (target, name) => target[name] ?? (() => Promise.resolve(element)) });
    element.on = (name, handler) => {
      (state.handlers[name] ??= []).push(handler);
      return element;
    };
    const layout = { font: {}, margin: {}, xaxis: {}, yaxis: {}, legend: {} };
    evaluate(`(${code}\n)`)(layout, element);
    // After any `.then` of the script has run.
    setTimeout(() => {
      if (!state.drawn) return fail(new Error('The chart function draws nothing: it has to call Plotly.newPlot.'));
      report();
    });
  }

  function report() {
    const { drawn, handlers, element } = chartState;
    // What the script wrote beside the chart, or into its element.
    const beside = [...document.body.children].filter((child) => child !== element && child.tagName !== 'SCRIPT');
    const notes = (element.innerHTML + beside.map((child) => child.outerHTML).join('')).slice(0, 20000);
    // JSON leaves out functions and elements, and turns typed arrays into plain objects.
    const plain = (_, value) => (ArrayBuffer.isView(value) ? Array.from(value) : value);
    post({ done: JSON.parse(JSON.stringify({ ...drawn, events: Object.keys(handlers), notes }, plain)) });
  }

  window.__event = (name, data) => {
    try {
      for (const point of data.points ?? []) point.data = point.fullData = chartState.drawn.traces[point.curveNumber];
      for (const handler of chartState.handlers[name] ?? []) handler(data);
      setTimeout(report);
    } catch (error) {
      fail(error);
    }
  };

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
