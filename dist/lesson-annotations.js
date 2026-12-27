/* Live presentation annotations. In-memory only; the room authenticates the sender. */
(() => {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const LIMIT = {objects: 200, points: 400, totalPoints: 8000, pages: 24, text: 240, packet: 7000, undo: 20};
  const EMOJI = ['👍', '👏', '❤️', '⭐', '❓', '🎉', '😊', '💡'];
  const validId = value => typeof value === 'string' && /^[a-zA-Z0-9_.:-]{1,100}$/.test(value);
  const validPage = value => typeof value === 'string' && value.length > 0 && value.length <= 100;
  const point = value => Array.isArray(value) && value.length === 2 && value.every(n => Number.isFinite(n) && n >= 0 && n <= 1);
  const round = value => Math.round(value * 10000) / 10000;
  const cleanPoints = value => Array.isArray(value) && value.length > 0 && value.length <= LIMIT.points && value.every(point) ? value.map(p => p.map(round)) : null;
  const clone = value => JSON.parse(JSON.stringify(value));
  function object(value) {
    if (!value || typeof value !== 'object' || !validId(value.id)) return null;
    const {id, kind} = value;
    if (value.owner !== undefined && (typeof value.owner !== 'string' || !/^[a-zA-Z0-9_.:-]{1,64}$/.test(value.owner))) return null;
    const ownership = value.owner === undefined ? {} : {owner: value.owner};
    if (kind === 'pen' || kind === 'marker') {
      const points = cleanPoints(value.points);
      if (!points || !/^#[\da-f]{6}$/i.test(value.color) || !Number.isFinite(value.width) || value.width < 1 || value.width > 12) return null;
      return {id, kind, ...ownership, color: value.color, width: value.width, points};
    }
    if (kind !== 'text' && kind !== 'emoji') return null;
    if (!point([value.x, value.y]) || typeof value.text !== 'string' || !value.text.trim() || value.text.length > LIMIT.text) return null;
    if (kind === 'emoji' && !EMOJI.includes(value.text)) return null;
    if (!/^#[\da-f]{6}$/i.test(value.color)) return null;
    return {id, kind, ...ownership, color: value.color, x: round(value.x), y: round(value.y), text: value.text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')};
  }
  function packet(value) {
    if (!value || typeof value !== 'object' || value.v !== 1 || !validPage(value.page)) return null;
    try { if (JSON.stringify(value).length > LIMIT.packet) return null; } catch { return null; }
    const base = {v: 1, page: value.page, type: value.type};
    if (value.type === 'clear') return base;
    if (value.type === 'remove' && validId(value.id)) return {...base, id: value.id};
    if (value.type === 'upsert') { const entry = object(value.object); return entry ? {...base, object: entry} : null; }
    if (value.type === 'append' && validId(value.id) && Number.isInteger(value.start) && value.start >= 1 && value.start < LIMIT.points) {
      const points = cleanPoints(value.points);
      return points && value.start + points.length <= LIMIT.points ? {...base, id: value.id, start: value.start, points} : null;
    }
    return null;
  }
  // Measure in visible CSS pixels. A fast drag can cross a line between pointer events.
  const ERASER_RADIUS = 10;
  const eraserCursor = 'url("data:image/svg+xml,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"><circle cx="12" cy="12" r="10" stroke="white" stroke-width="3" fill="white" fill-opacity=".3"/><circle cx="12" cy="12" r="10" fill="none" stroke="#312a57" stroke-width="1.5"/></svg>'
  ) + '") 12 12, crosshair';
  function pointDistance(p, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const u = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1);
    const t = Math.max(0, Math.min(1, u));
    return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
  }
  function side(a, b, p) {
    return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
  }
  function segmentDistance(a, b, c, d) {
    if (side(a,b,c) * side(a,b,d) < 0 && side(c,d,a) * side(c,d,b) < 0) return 0;
    return Math.min(pointDistance(a,c,d), pointDistance(b,c,d), pointDistance(c,a,b), pointDistance(d,a,b));
  }
  function strokeDistance(entry, rect, scale, a, b) {
    const half = entry.width * (entry.kind === 'marker' ? 2 : .5) * scale;
    const pad = half + ERASER_RADIUS;
    const left = Math.min(a[0],b[0]) - pad, right = Math.max(a[0],b[0]) + pad;
    const top = Math.min(a[1],b[1]) - pad, bottom = Math.max(a[1],b[1]) + pad;
    let previous, distance = Infinity;
    for (const [x,y] of entry.points) {
      const p = [rect.left + x * rect.width, rect.top + y * rect.height];
      const q = previous || p;
      previous = p;
      if (Math.max(p[0],q[0]) < left || Math.min(p[0],q[0]) > right ||
          Math.max(p[1],q[1]) < top || Math.min(p[1],q[1]) > bottom) continue;
      distance = Math.min(distance, segmentDistance(a,b,p,q) - half);
      if (distance <= 0) return 0;
    }
    return distance;
  }
  function textDistance(rect, a, b) {
    if (!rect?.width || !rect.height) return Infinity;
    const {left, top, width, height} = rect;
    const tl = [left, top], tr = [left + width, top], bl = [left, top + height], br = [tr[0],bl[1]];
    if (a[0] >= left && a[0] <= br[0] && a[1] >= top && a[1] <= br[1]) return 0;
    return Math.min(segmentDistance(a,b,tl,tr), segmentDistance(a,b,tr,br),
      segmentDistance(a,b,br,bl), segmentDistance(a,b,bl,tl));
  }
  function attach({container, canEdit = () => false, identity = () => 'local', canEditObject = () => true, canClearAll = () => true, send = () => {}, onStatus = () => {}} = {}) {
    if (!container || typeof container.append !== 'function') throw new TypeError('Informe a área da apresentação.');
    let dead = false, pageId = 'screen', tool = '', color = '#ed533c', width = 4, chosenEmoji = EMOJI[0];
    let shape = null, erasing = null;
    let drawing = null, flushTimer = null, editPosition = null, sequence = 0;
    let dimensions = {width: 1, height: 1};
    const pages = new Map(), removers = [], rendered = new Map(), prefix = `a${Date.now().toString(36)}${Math.random().toString(36).slice(2, 9)}`;
    const allowed = () => { try { return !dead && !!canEdit(); } catch { return false; } };
    const status = message => { try { onStatus(message); } catch {} };
    const el = (tag, attrs = {}, text) => {
      const node = document.createElement(tag);
      Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, value));
      if (text !== undefined) node.textContent = text;
      return node;
    };
    const svgEl = (tag, attrs = {}) => { const node = document.createElementNS(NS, tag); Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, value)); return node; };
    const listen = (node, event, callback, options) => { node.addEventListener(event, callback, options); removers.push(() => node.removeEventListener(event, callback, options)); };
    function state() {
      if (!pages.has(pageId)) {
        if (pages.size >= LIMIT.pages) pages.delete(pages.keys().next().value);
        pages.set(pageId, {objects: new Map(), undo: [], redo: []});
      }
      return pages.get(pageId);
    }
    const pointsIn = entries => Array.from(entries.values()).reduce((sum, entry) => sum + (entry.points?.length || 0), 0);
    const owner = () => { const value = String(identity()); return /^[a-zA-Z0-9_.:-]{1,64}$/.test(value) ? value : 'local'; };
    const id = () => `${owner()}:${prefix}-${++sequence}`;
    const editable = entry => { try { return !!entry && !!canEditObject(entry); } catch { return false; } };
    const mayClearAll = () => { try { return !!canClearAll(); } catch { return false; } };
    function mayMutate(value) {
      if (!allowed()) return false;
      if (value.type === 'clear') return mayClearAll();
      if (value.type === 'upsert') return editable(value.object) && (!state().objects.has(value.object.id) || editable(state().objects.get(value.object.id)));
      return editable(state().objects.get(value.id));
    }
    const wrap = (type, data = {}) => ({v: 1, page: pageId, type, ...data});
    function transmit(value) {
      if (!allowed()) return false;
      const safe = packet(value);
      if (!safe) { status('A anotação excedeu o limite permitido.'); return false; }
      try {
        const result = send(safe);
        if (result === false) status('Não foi possível enviar a anotação.');
        if (result?.then) result.then(ok => { if (ok === false && !dead) status('Não foi possível enviar a anotação.'); }, () => { if (!dead) status('Não foi possível enviar a anotação. Verifique a conexão.'); });
        return result !== false;
      } catch { status('Não foi possível enviar a anotação. Verifique a conexão.'); return false; }
    }
    const style = el('style');
    style.textContent = `.lesson-annotations-toolbar{position:absolute;left:10px;top:10px;z-index:8;display:flex;flex-wrap:wrap;align-items:center;gap:5px;max-width:calc(100% - 20px);padding:6px;background:rgba(255,255,255,.97);border:1px solid #d9e1ec;border-radius:12px;box-shadow:0 3px 18px #0f172a1a;color:#18243a;font:13px system-ui,sans-serif;pointer-events:auto}.lesson-annotations-toolbar[hidden],.lesson-annotations-text[hidden],.lesson-annotations-palette[hidden]{display:none!important}.lesson-annotations-toolbar button{font:inherit;min-height:32px;border:1px solid transparent;border-radius:7px;background:#f2f5fa;color:inherit;padding:4px 8px;cursor:pointer}.lesson-annotations-toolbar button[aria-pressed=true]{background:#dbeafe;border-color:#93b7fa;color:#174fae}.lesson-annotations-toolbar button:focus-visible,.lesson-annotations-text textarea:focus-visible{outline:2px solid #2563eb;outline-offset:2px}.lesson-annotations-toolbar input[type=color]{width:30px;height:30px;padding:2px;border:0;background:transparent}.lesson-annotations-toolbar select{font:inherit;max-width:65px;border:1px solid #d9e1ec;border-radius:6px;padding:4px}.lesson-annotations-palette{display:flex;gap:3px;flex-wrap:wrap;flex-basis:100%;border-top:1px solid #e2e8f0;padding-top:5px}.lesson-annotations-text{position:absolute;z-index:9;display:flex;flex-wrap:wrap;gap:5px;width:240px;max-width:calc(100% - 12px);background:white;border:1px solid #cbd5e1;border-radius:10px;padding:8px;box-shadow:0 4px 18px #0f172a26;pointer-events:auto}.lesson-annotations-text textarea{width:100%;height:74px;resize:vertical;font:16px system-ui,sans-serif;color:#0f172a;background:white;border:1px solid #cbd5e1;border-radius:5px}.lesson-annotations-text button{padding:5px 10px;background:#eaf1ff;border:0;border-radius:5px;color:#1d4ed8;cursor:pointer}.lesson-annotations-surface{position:absolute;inset:0;z-index:6;width:100%;height:100%;overflow:hidden;touch-action:none;pointer-events:none}.lesson-annotations-surface[data-editing=true]{pointer-events:auto;cursor:crosshair}`;
    const surface = svgEl('svg', {'class': 'lesson-annotations-surface', 'aria-label': 'Anotações da apresentação'});
    const toolbar = el('div', {'class': 'lesson-annotations-toolbar', 'role': 'toolbar', 'aria-label': 'Anotar apresentação'});
    const controls = new Map();
    const tools = [
      ['', 'Navegar', 'M4 3l16 9-7 1 4 7-3 1-4-7-4 5z'],
      ['pen', 'Caneta', 'M3 21l5-1L21 7l-4-4L4 16l-1 5zm11-15 4 4'],
      ['marker', 'Marca-texto', 'm6 14 9-11 6 5-9 11-6-5zM7 16l-3 2 3 2 2-2M3 22h13'],
      ['eraser', 'Apagar', 'm3 14 11-11 7 7-11 11H8l-5-5Zm5-5 7 7m-6 5h12'],
      ['circle', 'Círculo', 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0'],
      ['arrow', 'Seta', 'M5 19 19 5M7 5h12v12'],
      ['text', 'Texto', 'M5 7V4h14v3M12 4v16M8 20h8'],
      ['emoji', 'Emojis', 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M8.5 14q3.5 5 7 0M9 9h.2m5.6 0h.2']
    ];
    function toolButton(name, title, path, label = title) {
      const button = el('button', {'type':'button','data-note':name,'title':title,'aria-label':label});
      const icon = svgEl('svg', {viewBox:'0 0 24 24', 'width':20, 'height':20, 'aria-hidden':'true', fill:'none', stroke:'currentColor', 'stroke-width':1.85, 'stroke-linecap':'round', 'stroke-linejoin':'round'});
      icon.append(svgEl('path', {d:path}));
      button.append(icon);
      return button;
    }
    function closeText() { editor.hidden = true; textarea.value = ''; editPosition = null; }
    function selectTool(next) {
      finish(); finishErase(); cancelShape(); closeText(); tool = allowed() && controls.has(next) ? next : '';
      surface.setAttribute('data-editing', String(!!tool));
      surface.style.cursor = tool === 'eraser' ? eraserCursor : '';
      controls.forEach((button, key) => button.setAttribute('aria-pressed', String(tool === key)));
      palette.hidden = tool !== 'emoji';
    }
    tools.forEach(([key, title, path]) => {
      const button = toolButton(key || 'cursor', title, path);
      button.setAttribute('aria-pressed', String(!key));
      controls.set(key, button); toolbar.append(button); listen(button, 'click', () => selectTool(key));
    });
    const colorInput = el('input', {'type': 'color', 'value': color, 'aria-label': 'Cor das anotações', 'title': 'Cor'});
    const widthInput = el('select', {'aria-label': 'Espessura da caneta', 'title': 'Espessura'});
    [2, 4, 7, 10].forEach(value => { const option = el('option', {'value': String(value)}, value + ' px'); option.selected = value === width; widthInput.append(option); });
    const undo = toolButton('undo','Desfazer','m8 4-5 5 5 5m-5-5h12a5.5 5.5 0 010 11h-4','Desfazer última anotação');
    const redo = toolButton('redo','Refazer','m16 4 5 5-5 5m5-5H9a5.5 5.5 0 000 11h4','Refazer última anotação');
    const clear = toolButton('clear','Limpar','M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15m-8 4v7m4-7v7','Limpar anotações desta página');
    const colors = el('div', {class:'annotation-colors',role:'group','aria-label':'Cor das anotações'});
    const swatches = new Map();
    const setColor = value => {
      color = colorInput.value = value;
      swatches.forEach((button, key) => button.setAttribute('aria-pressed', String(key === value)));
      if (!tool || tool === 'eraser') selectTool('pen');
    };
    for (const [value, title] of [['#ed533c','Vermelho'],['#255fef','Azul'],['#078964','Verde'],['#842bcc','Violeta'],['#1a2032','Preto'],['#ff8a19','Laranja'],['#f5cc18','Amarelo'],['#ec408c','Rosa'],['#08bcca','Turquesa'],['#ffffff','Branco'],['#865033','Marrom'],['#8691a5','Cinza']]) {
      const button = el('button', {'type':'button','title':title,'aria-label':title,'aria-pressed':String(color === value),'style':'--swatch:'+value});
      colors.append(button); swatches.set(value, button); listen(button,'click',()=>setColor(value));
    }
    toolbar.append(colors, colorInput, widthInput, undo, redo, clear);
    listen(colorInput, 'input', () => setColor(colorInput.value));
    listen(widthInput, 'change', () => { width = Number(widthInput.value); });
    const palette = el('div', {'class': 'lesson-annotations-palette', 'role': 'group', 'aria-label': 'Escolher emoji'}); palette.hidden = true;
    EMOJI.forEach(emoji => {
      const button = el('button', {'type': 'button', 'aria-label': emoji, 'aria-pressed': String(emoji === chosenEmoji)}, emoji);
      listen(button, 'click', () => { chosenEmoji = emoji; Array.from(palette.children).forEach(item => item.setAttribute('aria-pressed', String(item === button))); });
      palette.append(button);
    });
    toolbar.append(palette);
    const editor = el('div', {'class': 'lesson-annotations-text'}); editor.hidden = true;
    const textarea = el('textarea', {'maxlength': String(LIMIT.text), 'aria-label': 'Texto da anotação', 'placeholder': 'Escreva na apresentação…'});
    const addText = el('button', {'type': 'button'}, 'Adicionar');
    const cancelText = el('button', {'type': 'button'}, 'Cancelar');
    editor.append(textarea, addText, cancelText);
    container.append(style, surface, toolbar, editor);
    function syncPermission() {
      toolbar.hidden = !allowed();
      if (!allowed()) { finish(false); finishErase(); cancelShape(); closeText(); tool = ''; surface.style.cursor = ''; surface.setAttribute('data-editing', 'false'); controls.forEach((button, key) => button.setAttribute('aria-pressed', String(!key))); palette.hidden = true; }
    }
    function draw(entry) {
      const {width: w, height: h} = dimensions;
      if (entry.points) {
        const points = entry.points;
        const d = points.map((p, i) => `${i ? 'L' : 'M'}${(p[0] * w).toFixed(2)},${(p[1] * h).toFixed(2)}`).join(' ');
        const line = svgEl('path', {'d': points.length === 1 ? `${d} l.01,0` : d, 'fill': 'none', 'stroke': entry.color, 'stroke-width': entry.width * (entry.kind === 'marker' ? 4 : 1), 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'opacity': entry.kind === 'marker' ? '.32' : '1', 'data-annotation-id': entry.id});
        surface.append(line); rendered.set(entry.id, line);
      } else {
        const text = svgEl('text', {'x': entry.x * w, 'y': entry.y * h, 'fill': entry.color, 'font-family': 'system-ui, sans-serif', 'font-size': entry.kind === 'emoji' ? '34' : '22', 'dominant-baseline': 'hanging', 'data-annotation-id': entry.id});
        entry.text.split('\n').slice(0, 10).forEach((line, i) => { const span = svgEl('tspan', {'x': entry.x * w, 'dy': i ? '1.2em' : '0'}); span.textContent = line; text.append(span); });
        surface.append(text); rendered.set(entry.id, text);
      }
    }
    function paint(entry) { rendered.get(entry.id)?.remove(); draw(entry); }
    function render() {
      if (dead) return;
      surface.replaceChildren(); rendered.clear(); state().objects.forEach(draw); syncPermission();
      undo.disabled = !state().undo.length; redo.disabled = !state().redo.length;
      clear.disabled = !Array.from(state().objects.values()).some(editable);
    }
    function resize() {
      const rect = container.getBoundingClientRect();
      dimensions = {width: Math.max(1, rect.width), height: Math.max(1, rect.height)};
      surface.setAttribute('viewBox', `0 0 ${dimensions.width} ${dimensions.height}`); render();
    }
    function remember(inverse, history = state().undo, fresh = true) {
      if (fresh) state().redo.length = 0;
      history.push(inverse);
      while (history.length > LIMIT.undo || history.reduce((sum, batch) => sum + batch.reduce((n, p) => n + (p.object?.points?.length || 0), 0), 0) > LIMIT.totalPoints * 2) history.shift();
    }
    function apply(value, remote = false) {
      const safe = packet(value);
      if (dead || !safe || safe.page !== pageId) return false;
      if (remote && drawing && (safe.type === 'clear' || safe.type === 'remove' && safe.id === drawing.id)) finish(false);
      const entries = state().objects;
      if (safe.type === 'clear') { entries.clear(); surface.replaceChildren(); rendered.clear(); }
      if (safe.type === 'remove') { entries.delete(safe.id); rendered.get(safe.id)?.remove(); rendered.delete(safe.id); }
      if (safe.type === 'upsert') {
        const old = entries.get(safe.object.id);
        if ((!old && entries.size >= LIMIT.objects) || pointsIn(entries) - (old?.points?.length || 0) + (safe.object.points?.length || 0) > LIMIT.totalPoints) return false;
        entries.set(safe.object.id, safe.object); paint(safe.object);
      }
      if (safe.type === 'append') {
        const old = entries.get(safe.id);
        if (!old?.points || old.points.length !== safe.start || pointsIn(entries) + safe.points.length > LIMIT.totalPoints) return false;
        old.points.push(...safe.points); paint(old);
      }
      syncPermission(); undo.disabled = !state().undo.length; redo.disabled = !state().redo.length;
      clear.disabled = !Array.from(entries.values()).some(editable);
      return true;
    }
    function local(value) { if (!mayMutate(value)) return false; if (!apply(value)) { status('Limite de anotações atingido. Limpe a página para continuar.'); return false; } transmit(value); return true; }
    function coordinates(event) {
      const rect = surface.getBoundingClientRect();
      const round = n => Math.round(Math.max(0, Math.min(1, n)) * 10000) / 10000;
      return [round((event.clientX - rect.left) / Math.max(1, rect.width)), round((event.clientY - rect.top) / Math.max(1, rect.height))];
    }
    function flush() {
      clearTimeout(flushTimer); flushTimer = null;
      if (!drawing?.pending.length) return;
      if (!allowed()) { drawing.pending = []; return; }
      const pending = drawing.pending.splice(0);
      const start = drawing.sent;
      drawing.sent += pending.length;
      transmit(wrap('append', {id: drawing.id, start, points: pending}));
    }
    function finish(commit = true) {
      if (!drawing) return;
      const active = drawing;
      if (commit && allowed()) { flush(); remember([wrap('remove', {id: active.id})]); }
      else { clearTimeout(flushTimer); flushTimer = null; }
      drawing = null;
      try { if (surface.hasPointerCapture(active.pointerId)) surface.releasePointerCapture(active.pointerId); } catch {}
      render();
    }
    function create(entry) {
      entry.owner = owner();
      if (local(wrap('upsert', {object: entry}))) remember([wrap('remove', {id: entry.id})]);
      render();
    }
    function removeMark(entry) {
      if (entry && local(wrap('remove', {id: entry.id}))) {
        erasing.inverse.push(wrap('upsert', {object: clone(entry)}));
      }
    }
    function erase(event, start = false) {
      const a = erasing.last, b = [event.clientX, event.clientY];
      erasing.last = b;
      if (start) {
        // A direct tap must not pass through a protected mark to another one.
        const hit = event.target?.closest?.('[data-annotation-id]');
        if (hit) { removeMark(state().objects.get(hit.getAttribute('data-annotation-id'))); return; }
      } else if (a[0] === b[0] && a[1] === b[1]) return;
      const rect = surface.getBoundingClientRect();
      const scale = Math.min(rect.width / dimensions.width, rect.height / dimensions.height);
      const hits = [];
      let nearest = ERASER_RADIUS, picked;
      for (const entry of state().objects.values()) {
        if (!editable(entry)) continue;
        const distance = entry.points ? strokeDistance(entry, rect, scale, a, b)
          : textDistance(rendered.get(entry.id)?.getBoundingClientRect(), a, b);
        if (distance > ERASER_RADIUS) continue;
        if (!start) hits.push(entry);
        else if (distance <= nearest) { nearest = distance; picked = entry; }
      }
      if (start) removeMark(picked);
      else hits.forEach(removeMark);
    }
    function finishErase() {
      if (!erasing) return;
      const {inverse, pointerId} = erasing;
      erasing = null;
      if (inverse.length) {
        remember(inverse);
        undo.disabled = false;
        redo.disabled = true;
      }
      if (surface.hasPointerCapture?.(pointerId)) surface.releasePointerCapture(pointerId);
    }
    // Use the existing normalized pen packet so all peers can display the shape.
    function shapePoints(start, end) {
      const [x0, y0] = start, [x, y] = end;
      if (tool === 'circle') {
        return Array.from({length: 65}, (_, step) => {
          const angle = step * Math.PI / 32;
          return [(x + x0 + (x - x0) * Math.cos(angle)) / 2, (y + y0 + (y - y0) * Math.sin(angle)) / 2]
            .map(n => round(Math.min(1, Math.max(0, n))));
        });
      }
      const {width:w, height:h} = dimensions;
      const dx = (x - x0)*w, dy = (y - y0)*h, angle = Math.atan2(dy, dx);
      const size = Math.min(Math.hypot(dx,dy) * .42, 13 + width * 2);
      const wing = offset => [x - size * Math.cos(angle+offset)/w, y - size * Math.sin(angle+offset)/h]
        .map(n => round(Math.min(1, Math.max(0, n))));
      return [start, end, wing(.55), end, wing(-.55)];
    }
    function cancelShape() {
      if (!shape) return;
      const {key, pointerId} = shape;
      shape = null;
      rendered.get(key)?.remove(); rendered.delete(key);
      if (surface.hasPointerCapture?.(pointerId)) surface.releasePointerCapture(pointerId);
    }
    listen(surface, 'pointerdown', event => {
      if (!tool || !allowed() || event.button !== 0) return;
      event.preventDefault(); event.stopPropagation?.(); closeText();
      if (shape || drawing || erasing) return;
      const [x, y] = coordinates(event);
      if (tool === 'eraser') {
        erasing = {pointerId: event.pointerId, last: [event.clientX, event.clientY], inverse: []};
        try { surface.setPointerCapture(event.pointerId); } catch {}
        erase(event, true);
        return;
      }
      if (tool === 'emoji') { create({id: id(), kind: 'emoji', color, x, y, text: chosenEmoji}); return; }
      if (tool === 'text') {
        editPosition = {x, y}; editor.hidden = false;
        editor.style.left = `${Math.max(6, Math.min(x * dimensions.width, dimensions.width - 258))}px`;
        editor.style.top = `${Math.max(6, Math.min(y * dimensions.height, dimensions.height - 140))}px`;
        textarea.focus(); return;
      }
      if (tool === 'circle' || tool === 'arrow') {
        shape = {key:id(), start:[x,y], pointerId:event.pointerId};
        try { surface.setPointerCapture(event.pointerId); } catch {}
        return;
      }
      const entry = {id: id(), owner: owner(), kind: tool, color, width, points: [[x, y]]};
      if (!local(wrap('upsert', {object: entry}))) return;
      drawing = {id: entry.id, pointerId: event.pointerId, pending: [], sent: 1};
      try { surface.setPointerCapture(event.pointerId); } catch {}
    });
    listen(surface, 'pointermove', event => {
      if (erasing?.pointerId === event.pointerId) {
        if (!allowed()) { finishErase(); return; }
        event.preventDefault();
        erase(event);
        return;
      }
      if (shape?.pointerId === event.pointerId) {
        if (!allowed()) { cancelShape(); return; }
        event.preventDefault();
        paint({id:shape.key, kind:'pen', color, width, points:shapePoints(shape.start,coordinates(event))});
        return;
      }
      if (!drawing || drawing.pointerId !== event.pointerId) return;
      if (!allowed()) { finish(false); return; }
      event.preventDefault();
      const entry = state().objects.get(drawing.id);
      if (!entry || entry.points.length >= LIMIT.points || pointsIn(state().objects) >= LIMIT.totalPoints) { finish(); status('Traço concluído. Continue com um novo traço.'); return; }
      const next = coordinates(event), previous = entry.points.at(-1);
      if (Math.hypot((next[0] - previous[0]) * dimensions.width, (next[1] - previous[1]) * dimensions.height) < 1.5) return;
      entry.points.push(next); drawing.pending.push(next); paint(entry);
      if (drawing.pending.length >= 12) flush(); else if (!flushTimer) flushTimer = setTimeout(flush, 60);
    });
    listen(surface, 'pointerup', event => {
      if (erasing?.pointerId === event.pointerId) {
        if (allowed()) erase(event);
        finishErase();
        return;
      }
      if (drawing?.pointerId === event.pointerId) finish();
      if (shape?.pointerId !== event.pointerId) return;
      const {key,start} = shape, end = coordinates(event);
      cancelShape();
      if (allowed() && (start[0] !== end[0] || start[1] !== end[1]))
        create({id:key, kind:'pen', color, width, points:shapePoints(start,end)});
    });
    for (const type of ['pointercancel','lostpointercapture']) listen(surface, type, event => {
      if (erasing?.pointerId === event.pointerId) finishErase();
      if (shape?.pointerId === event.pointerId) cancelShape();
      if (drawing?.pointerId === event.pointerId) finish();
    });
    // Keep the viewport's zoom/pan shortcuts away from the text editor.
    for (const type of ['pointerdown','keydown','wheel']) listen(editor, type, event => {
      event.stopPropagation?.();
      if (event.key === 'Escape') closeText();
    });
    listen(addText, 'click', () => {
      if (!allowed() || !editPosition || !textarea.value.trim()) return;
      create({id: id(), kind: 'text', color, ...editPosition, text: textarea.value.slice(0, LIMIT.text)}); closeText();
    });
    listen(cancelText, 'click', closeText);
    function replay(from, to) {
      if (!allowed()) return; finish(); finishErase(); cancelShape(); closeText();
      const steps = state()[from].pop(); if (!steps) return;
      const reverse = [];
      steps.forEach(value => {
        if (!mayMutate(value)) return;
        const key = value.object?.id || value.id, current = state().objects.get(key);
        if (value.type === 'upsert' && current) return;
        if (!apply(value)) return;
        transmit(value);
        reverse.push(current ? wrap('upsert', {object:clone(current)}) : wrap('remove', {id:key}));
      });
      if (reverse.length) remember(reverse, state()[to], false);
      render();
    }
    listen(undo, 'click', () => replay('undo','redo'));
    listen(redo, 'click', () => replay('redo','undo'));
    listen(clear, 'click', () => {
      if (!allowed()) return; finish(); finishErase(); cancelShape(); closeText();
      const selected = Array.from(state().objects.values()).filter(editable);
      const inverse = selected.map(entry => wrap('upsert', {object: clone(entry)}));
      if (inverse.length) {
        if (mayClearAll()) { if (local(wrap('clear'))) remember(inverse); }
        else { selected.forEach(entry => local(wrap('remove', {id: entry.id}))); remember(inverse); }
      }
      render();
    });
    listen(document, 'keydown', event => { if (event.key === 'Escape' && (tool || !editor.hidden)) selectTool(''); });
    let observer;
    if (typeof ResizeObserver !== 'undefined') { observer = new ResizeObserver(resize); observer.observe(container); }
    else listen(window, 'resize', resize);
    resize();
    return {
      toolbar,
      surface,
      selectTool,
      refreshPermission: syncPermission,
      getObject(key) { if (dead) return null; const entry = state().objects.get(key); return entry ? clone(entry) : null; },
      receive(value) { return apply(value, true); },
      snapshot() { finish(); return [wrap('clear'), ...Array.from(state().objects.values(), entry => wrap('upsert', {object: clone(entry)}))]; },
      restore(values) {
        if (dead || !Array.isArray(values) || values.length > LIMIT.objects + 1) return false;
        const packets = values.map(packet);
        if (packets.some(value => !value || value.page !== pageId)) return false;
        // Validate the complete snapshot against a detached map before replacing live state.
        const entries = new Map();
        for (const value of packets) {
          if (value.type === 'clear') entries.clear();
          else if (value.type === 'upsert') entries.set(value.object.id, value.object);
          else return false;
        }
        if (entries.size > LIMIT.objects || pointsIn(entries) > LIMIT.totalPoints) return false;
        finish(false); finishErase(); cancelShape(); closeText(); state().objects = entries; state().undo = []; state().redo = []; render(); return true;
      },
      setPage(value) {
        if (dead || !validPage(String(value ?? ''))) return false;
        finish(); finishErase(); cancelShape(); closeText(); pageId = String(value); render(); return true;
      },
      destroy() {
        if (dead) return; finish(); finishErase(); cancelShape(); dead = true; clearTimeout(flushTimer); observer?.disconnect();
        removers.splice(0).forEach(remove => remove()); pages.clear(); rendered.clear();
        [style, surface, toolbar, editor].forEach(node => node.remove());
      }
    };
  }
  window.lessonAnnotations = Object.freeze({attach, normalizePacket: packet});
})();
