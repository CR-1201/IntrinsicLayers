(() => {
  'use strict';
  const mount = document.getElementById('results-explorer');
  const groups = window.intrinsicResultsData?.groups || [];
  if (!mount || !groups.length) return;
  const labels = { albedo: 'Albedo', metalness: 'Metalness', roughness: 'Roughness', transmission: 'Transmission', emission: 'Emission', normal: 'Normal' };
  const titles = { layering: 'Layering', removal: 'Removal', intrinsic: 'Intrinsic Maps', normals: 'Normals' };
  const hints = {
    layering: 'Drag each foreground to inspect the background beneath it.',
    removal: 'Drag the divider to compare the original scene on the left with the removal result on the right.',
    intrinsic: 'Switch the attribute to compare the same property across methods.',
    normals: 'Choose 2× detail, then move over or tap a map to inspect the same position across methods.'
  };
  const create = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const button = (className, text) => { const node = create('button', className, text); node.type = 'button'; return node; };
  const clamp = (value, min, max) => max < min ? (min + max) / 2 : Math.max(min, Math.min(max, value));
  const memory = new Map();
  let group = groups[0];
  let example = null;
  let channel = null;
  let baseline = null;
  let version = 0;
  let layers = [];
  let normalViews = [];
  let removalViews = [];
  let inputTargets = [];
  let activeDrag = null;
  let activeRemovalDrag = null;
  let zoom = false;
  let center = { x: .5, y: .5 };
  let zoomButton = null;
  let zoomReset = null;

  mount.classList.add('rx-explorer');
  const tabs = create('div', 'rx-task-tabs');
  tabs.setAttribute('role', 'group');
  tabs.setAttribute('aria-label', 'Choose a comparison task');
  const caseBar = create('div', 'rx-case-bar');
  const picker = create('div', 'rx-case-picker');
  picker.setAttribute('role', 'group');
  picker.setAttribute('aria-label', 'Choose a paper example');
  caseBar.append(create('span', 'rx-case-label', 'Cases'), picker);
  const toolbar = create('div', 'rx-toolbar');
  const instruction = create('p', 'rx-instruction');
  const actions = create('div', 'rx-actions');
  toolbar.append(instruction, actions);
  const track = create('div', 'rx-method-track');
  track.setAttribute('role', 'region');
  track.setAttribute('aria-label', 'Method comparisons; scroll horizontally for more methods');
  track.tabIndex = 0;
  const empty = create('p', 'rx-empty', 'No comparison images are available for this selection.');
  empty.hidden = true;
  const announcement = create('span', 'rx-sr-only');
  announcement.setAttribute('role', 'status');
  // Derive the decoration from alpha; keep the model's original RGBA untouched.
  // Threshold only the decorative mask so low-alpha canvas noise has no border.
  const decoration = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  decoration.setAttribute('class', 'rx-sticker-defs');
  decoration.setAttribute('aria-hidden', 'true');
  decoration.setAttribute('width', '0');
  decoration.setAttribute('height', '0');
  decoration.innerHTML = `<defs><filter id="rx-sticker-decoration" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">
    <feComponentTransfer in="SourceAlpha" result="shape"><feFuncA type="linear" slope="255" intercept="-5"/></feComponentTransfer>
    <feMorphology in="shape" operator="dilate" radius="2" result="expanded"/>
    <feComposite in="expanded" in2="shape" operator="out" result="rim"/>
    <feFlood flood-color="#fff" result="white"/>
    <feComposite in="white" in2="rim" operator="in" result="whiteRim"/>
    <feGaussianBlur in="expanded" stdDeviation="3" result="blur"/>
    <feOffset in="blur" dx="0" dy="4" result="offset"/>
    <feFlood flood-color="#000" flood-opacity="0.5" result="shade"/>
    <feComposite in="shade" in2="offset" operator="in" result="shadow"/>
    <feComposite in="shadow" in2="shape" operator="out" result="outerShadow"/>
    <feMerge><feMergeNode in="outerShadow"/><feMergeNode in="whiteRim"/><feMergeNode in="SourceGraphic"/></feMerge>
  </filter></defs>`;
  const noisyDecoration = decoration.querySelector('filter').cloneNode(true);
  noisyDecoration.id = 'rx-sticker-noisy-decoration';
  noisyDecoration.querySelector('feFuncA').setAttribute('slope', '64');
  noisyDecoration.querySelector('feFuncA').setAttribute('intercept', '-8');
  decoration.querySelector('defs').append(noisyDecoration);
  mount.replaceChildren(decoration, tabs, caseBar, toolbar, track, empty, announcement);

  function image(url, alt, className = '') {
    const img = create('img', className);
    img.alt = alt;
    img.draggable = false;
    img.decoding = 'async';
    if (url) img.src = url;
    return img;
  }

  function endDrag() {
    if (!activeDrag) return;
    const drag = activeDrag;
    activeDrag = null;
    drag.layer.sticker.classList.remove('is-dragging');
    if (drag.layer.sticker.hasPointerCapture(drag.id)) drag.layer.sticker.releasePointerCapture(drag.id);
  }

  function endRemovalDrag() {
    if (!activeRemovalDrag) return;
    const drag = activeRemovalDrag;
    activeRemovalDrag = null;
    drag.view.stage.classList.remove('is-dragging');
    if (drag.view.stage.hasPointerCapture(drag.id)) drag.view.stage.releasePointerCapture(drag.id);
  }

  function stopInteractions() { endDrag(); endRemovalDrag(); }

  function containedRect(stage, width, height) {
    const rect = stage.getBoundingClientRect();
    const scale = Math.min(rect.width / width, rect.height / height);
    return { x: (rect.width - width * scale) / 2, y: (rect.height - height * scale) / 2,
      width: width * scale, height: height * scale, scale, rect };
  }

  function layoutInputTarget(target) {
    const r = containedRect(target.stage, target.width, target.height);
    const [x, y, width, height] = target.box;
    Object.assign(target.outline.style, {
      left: (r.x + x * r.scale) + 'px', top: (r.y + y * r.scale) + 'px',
      width: width * r.scale + 'px', height: height * r.scale + 'px'
    });
  }

  function markLayeringInput(stage) {
    // The reference foreground box is documented in original source-pixel xywh coordinates.
    const box = example.methods?.find((method) => method.isGroundTruth)?.foregroundBox;
    if (!Array.isArray(box) || box.length !== 4 || !box.every(Number.isFinite) || box[2] <= 0 || box[3] <= 0) return;
    const outline = create('span', 'rx-target-outline');
    outline.setAttribute('aria-hidden', 'true');
    stage.append(outline);
    const target = { stage, outline, box, width: example.sourceWidth, height: example.sourceHeight };
    inputTargets.push(target);
    resizeObserver.observe(stage);
    layoutInputTarget(target);
  }

  function layoutRemoval(view) {
    const r = containedRect(view.stage, view.width, view.height);
    const value = clamp(Number(view.range.value), 0, 100);
    const split = r.x + r.width * value / 100;
    // Both images remain full-sized and contained; only the result's visible region changes.
    view.output.style.clipPath = `inset(0 0 0 ${split}px)`;
    Object.assign(view.divider.style, { left: split + 'px', top: r.y + 'px', height: r.height + 'px' });
    Object.assign(view.originalLabel.style, { left: (r.x + 9) + 'px', top: (r.y + 9) + 'px' });
    Object.assign(view.removedLabel.style, { right: (r.rect.width - r.x - r.width + 9) + 'px', top: (r.y + 9) + 'px' });
    view.range.setAttribute('aria-valuetext', `${value}% original, ${100 - value}% removed`);
  }

  function updateRemoval() { removalViews.forEach(layoutRemoval); }

  function placeLayer(layer, x, y, moved = false) {
    const width = layer.stage.clientWidth;
    const height = layer.stage.clientHeight;
    x = clamp(x, layer.width / 2 + 2, width - layer.width / 2 - 2);
    y = clamp(y, layer.height / 2 + 2, height - layer.height / 2 - 2);
    layer.sticker.style.left = x + 'px';
    layer.sticker.style.top = y + 'px';
    layer.position = { x, y, u: x / width, v: y / height, moved };
  }

  function layoutLayer(layer, reset = false) {
    if (!layer.img.complete || !layer.img.naturalWidth) return;
    const rect = containedRect(layer.stage, example.sourceWidth || 1, example.sourceHeight || 1);
    const box = layer.method.foregroundBox;
    const canvas = layer.method.foregroundCanvas;
    const hasBox = Array.isArray(box) && box.length === 4 && box.every(Number.isFinite) && box[2] > 0 && box[3] > 0;
    const fullCanvas = hasBox && Array.isArray(canvas) && canvas.length === 2 && canvas.every((size) => Number.isFinite(size) && size > 0);
    layer.sticker.classList.toggle('rx-full-canvas', fullCanvas);
    Object.assign(layer.img.style, fullCanvas ? {
      left: -box[0] * rect.scale + 'px', top: -box[1] * rect.scale + 'px',
      width: canvas[0] * rect.scale + 'px', height: canvas[1] * rect.scale + 'px'
    } : { left: '', top: '', width: '', height: '' });
    let x, y;
    if (hasBox) {
      layer.width = box[2] * rect.scale;
      layer.height = box[3] * rect.scale;
      x = rect.x + 12 + layer.width / 2;
      y = rect.y + 12 + layer.height / 2;
    } else {
      const scale = Math.min(layer.stage.clientWidth * .45 / layer.img.naturalWidth,
        layer.stage.clientHeight * .65 / layer.img.naturalHeight);
      layer.width = layer.img.naturalWidth * scale;
      layer.height = layer.img.naturalHeight * scale;
      x = 12 + layer.width / 2;
      y = 12 + layer.height / 2;
    }
    layer.sticker.style.width = layer.width + 'px';
    layer.sticker.style.height = layer.height + 'px';
    if (!reset && layer.position?.moved) placeLayer(layer, layer.position.u * layer.stage.clientWidth, layer.position.v * layer.stage.clientHeight, true);
    else placeLayer(layer, x, y);
  }

  const resizeObserver = new ResizeObserver(() => {
    layers.forEach((layer) => layoutLayer(layer));
    inputTargets.forEach(layoutInputTarget);
    updateRemoval();
  });

  function makeLayer(stage, method) {
    const background = image(method.channels.background, method.label + ': background layer', 'rx-image');
    const sticker = button('rx-layer-foreground', '');
    if (method.id === 'omnialpha') sticker.style.setProperty('--rx-sticker-filter', 'url(#rx-sticker-noisy-decoration)');
    sticker.setAttribute('aria-label', method.label + ': drag the foreground; arrow keys move it, Home resets');
    const foreground = image(method.channels.foreground, method.label + ': foreground layer');
    sticker.append(foreground);
    stage.append(background, sticker);
    const layer = { stage, sticker, img: foreground, method, width: 0, height: 0, position: null };
    layers.push(layer);
    const current = version;
    foreground.addEventListener('load', () => { if (version === current) layoutLayer(layer, true); });
    if (foreground.complete && foreground.naturalWidth) requestAnimationFrame(() => { if (version === current) layoutLayer(layer, true); });
    resizeObserver.observe(stage);
    sticker.addEventListener('dragstart', (event) => event.preventDefault());
    sticker.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || activeDrag || !layer.position) return;
      const rect = stage.getBoundingClientRect();
      activeDrag = { layer, id: event.pointerId, dx: event.clientX - rect.left - layer.position.x, dy: event.clientY - rect.top - layer.position.y };
      sticker.focus({ preventScroll: true });
      sticker.setPointerCapture(event.pointerId);
      sticker.classList.add('is-dragging');
      event.preventDefault();
    });
    sticker.addEventListener('pointermove', (event) => {
      if (!activeDrag || activeDrag.layer !== layer || activeDrag.id !== event.pointerId) return;
      const rect = stage.getBoundingClientRect();
      placeLayer(layer, event.clientX - rect.left - activeDrag.dx, event.clientY - rect.top - activeDrag.dy, true);
      event.preventDefault();
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((name) => sticker.addEventListener(name, (event) => {
      if (activeDrag?.layer === layer && activeDrag.id === event.pointerId) endDrag();
    }));
    sticker.addEventListener('keydown', (event) => {
      if (event.key === 'Home' || event.key === 'Escape') { endDrag(); layoutLayer(layer, true); event.preventDefault(); return; }
      const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
      if (!direction || !layer.position) return;
      const distance = event.shiftKey ? 20 : 5;
      placeLayer(layer, layer.position.x + direction[0] * distance, layer.position.y + direction[1] * distance, true);
      event.preventDefault();
    });
    return [background, foreground];
  }

  function makeRemoval(stage, method) {
    const source = image(example.source, example.title + ': original scene', 'rx-image rx-original');
    const output = image(method.channels.background, method.label + ': object removed', 'rx-image rx-output');
    const originalLabel = create('span', 'rx-comparison-label rx-original-label', 'Original');
    const removedLabel = create('span', 'rx-comparison-label rx-removed-label', 'Removed');
    const divider = create('span', 'rx-comparison-divider');
    divider.setAttribute('aria-hidden', 'true');
    const grip = create('span', 'rx-comparison-grip');
    divider.append(grip);
    const range = create('input', 'rx-comparison-range');
    range.type = 'range';
    range.min = '0'; range.max = '100'; range.step = '1'; range.value = '50';
    range.disabled = true;
    range.setAttribute('aria-label', method.label + ': original and removed comparison; use arrow keys to move the divider');
    stage.append(source, output, originalLabel, removedLabel, divider, range);
    stage.classList.add('rx-removal');
    const view = { stage, source, output, originalLabel, removedLabel, divider, range, ready: false,
      width: example.sourceWidth || 1, height: example.sourceHeight || 1 };
    removalViews.push(view);
    resizeObserver.observe(stage);
    const current = version;
    const loaded = () => {
      if (current !== version) return;
      view.ready = source.complete && source.naturalWidth > 0 && output.complete && output.naturalWidth > 0;
      range.disabled = !view.ready;
      stage.classList.toggle('is-ready', view.ready);
      layoutRemoval(view);
    };
    source.addEventListener('load', loaded);
    output.addEventListener('load', loaded);
    loaded();
    range.addEventListener('input', () => layoutRemoval(view));
    const moveDivider = (event) => {
      const r = containedRect(stage, view.width, view.height);
      if (!r.width) return;
      range.value = String(Math.round(clamp((event.clientX - r.rect.left - r.x) / r.width * 100, 0, 100)));
      layoutRemoval(view);
    };
    stage.addEventListener('pointerdown', (event) => {
      if (!view.ready || event.button !== 0 || activeRemovalDrag) return;
      activeRemovalDrag = { view, id: event.pointerId };
      range.focus({ preventScroll: true });
      stage.setPointerCapture(event.pointerId);
      stage.classList.add('is-dragging');
      moveDivider(event);
      event.preventDefault();
    });
    stage.addEventListener('pointermove', (event) => {
      if (activeRemovalDrag?.view !== view || activeRemovalDrag.id !== event.pointerId) return;
      moveDivider(event);
      event.preventDefault();
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((name) => stage.addEventListener(name, (event) => {
      if (activeRemovalDrag?.view === view && activeRemovalDrag.id === event.pointerId) endRemovalDrag();
    }));
    range.addEventListener('blur', () => { if (activeRemovalDrag?.view === view) endRemovalDrag(); });
    return [source, output];
  }

  function updateZoom() {
    normalViews.forEach((view) => {
      view.img.style.transform = zoom ? 'scale(2)' : 'none';
      view.img.style.transformOrigin = (center.x * 100) + '% ' + (center.y * 100) + '%';
      const r = containedRect(view.stage, view.img.naturalWidth || example.sourceWidth || 1, view.img.naturalHeight || example.sourceHeight || 1);
      view.marker.style.left = (r.x + center.x * r.width) + 'px';
      view.marker.style.top = (r.y + center.y * r.height) + 'px';
      view.marker.hidden = !zoom;
      view.stage.setAttribute('aria-pressed', zoom);
    });
    if (zoomButton) zoomButton.setAttribute('aria-pressed', zoom);
    if (zoomReset) zoomReset.disabled = !zoom && center.x === .5 && center.y === .5;
  }

  function setCenter(view, event) {
    const r = containedRect(view.stage, view.img.naturalWidth || example.sourceWidth || 1, view.img.naturalHeight || example.sourceHeight || 1);
    center = { x: clamp((event.clientX - r.rect.left - r.x) / r.width, 0, 1), y: clamp((event.clientY - r.rect.top - r.y) / r.height, 0, 1) };
    updateZoom();
  }

  function makeNormal(stage, method) {
    const img = image(method.channels.normal, method.label + ': surface normals', 'rx-image rx-normal-image');
    const marker = create('span', 'rx-zoom-marker');
    marker.hidden = true;
    marker.setAttribute('aria-hidden', 'true');
    stage.append(img, marker);
    stage.classList.add('rx-normal-view');
    stage.setAttribute('aria-label', method.label + ': click to inspect this point at 2 times magnification; arrow keys move the shared detail center');
    const view = { stage, img, marker };
    normalViews.push(view);
    stage.addEventListener('pointermove', (event) => {
      if (zoom && event.pointerType !== 'touch') setCenter(view, event);
    });
    stage.addEventListener('click', (event) => {
      if (event.detail === 0) { zoom = !zoom; updateZoom(); }
      else { zoom = true; setCenter(view, event); }
    });
    stage.addEventListener('keydown', (event) => {
      if (event.key === 'Home' || event.key === 'Escape') { zoom = false; center = { x: .5, y: .5 }; updateZoom(); event.preventDefault(); return; }
      const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
      if (!direction) return;
      zoom = true;
      center = { x: clamp(center.x + direction[0] * .05, 0, 1), y: clamp(center.y + direction[1] * .05, 0, 1) };
      updateZoom();
      event.preventDefault();
    });
    const current = version;
    img.addEventListener('load', () => { if (current === version) updateZoom(); });
    return [img];
  }

  function methodHasOutput(method) {
    const maps = method.channels || {};
    if (group.id === 'layering') return !!(maps.background && maps.foreground);
    if (group.id === 'removal') return !!(example.source && maps.background);
    if (group.id === 'normals') return !!maps.normal;
    return !!maps[channel];
  }

  function renderMethods() {
    const focusedBaseline = document.activeElement?.classList.contains('rx-baseline-select');
    const focusedAttribute = document.activeElement?.dataset.rxAttribute;
    stopInteractions();
    ++version;
    resizeObserver.disconnect();
    layers = []; normalViews = []; removalViews = []; inputTargets = [];
    zoomButton = null; zoomReset = null;
    actions.replaceChildren();
    actions.removeAttribute('aria-label');
    track.replaceChildren();
    track.scrollLeft = 0;
    instruction.textContent = hints[group.id] || '';
    const availableMethods = (example?.methods || []).filter(methodHasOutput).map((method, index) => ({ method, index }))
      .sort((a, b) => (a.method.isOurs ? 0 : a.method.isGroundTruth ? 1 : 2) - (b.method.isOurs ? 0 : b.method.isGroundTruth ? 1 : 2) || a.index - b.index)
      .map((item) => item.method);
    const baselines = group.id === 'removal' ? [] : availableMethods.filter((method) => !method.isOurs && !method.isGroundTruth);
    if (baselines.length && !baselines.some((method) => method.id === baseline)) baseline = baselines[0].id;
    const methods = group.id === 'removal' ? availableMethods : availableMethods.filter((method) => method.isOurs || method.isGroundTruth || method.id === baseline);
    remember();
    empty.hidden = !!methods.length;
    track.hidden = !methods.length;
    if (!methods.length) return;
    track.style.setProperty('--rx-aspect', (example.sourceWidth || 1) + ' / ' + (example.sourceHeight || 1));
    if (group.id === 'layering') {
      const reset = button('rx-action', 'Reset layers');
      reset.addEventListener('click', () => { endDrag(); layers.forEach((layer) => layoutLayer(layer, true)); });
      actions.append(reset);
    } else if (group.id === 'removal') {
      const reset = button('rx-action', 'Reset comparison');
      reset.addEventListener('click', () => {
        endRemovalDrag();
        removalViews.forEach((view) => { view.range.value = '50'; layoutRemoval(view); });
      });
      actions.append(reset);
    } else if (group.id === 'normals') {
      zoomButton = button('rx-action', '2× detail');
      zoomButton.setAttribute('aria-pressed', zoom);
      zoomButton.addEventListener('click', () => { zoom = !zoom; updateZoom(); });
      zoomReset = button('rx-action', 'Reset view');
      zoomReset.addEventListener('click', () => { zoom = false; center = { x: .5, y: .5 }; updateZoom(); });
      actions.append(zoomButton, zoomReset);
    } else {
      const channels = (group.channels || []).filter((key) => labels[key] && (example.methods || []).some((method) => method.channels?.[key]));
      actions.setAttribute('aria-label', 'Choose an intrinsic attribute');
      channels.forEach((key) => {
        const choice = button('rx-action', labels[key]);
        choice.dataset.rxAttribute = key;
        choice.setAttribute('aria-pressed', key === channel);
        choice.addEventListener('click', () => { channel = key; remember(); renderMethods(); });
        actions.append(choice);
      });
    }
    if (baselines.length) {
      const comparison = create('label', 'rx-baseline');
      comparison.append(create('span', '', 'Compare with'));
      const select = create('select', 'rx-baseline-select');
      baselines.forEach((method) => {
        const option = create('option', '', method.label);
        option.value = method.id;
        select.append(option);
      });
      select.value = baseline;
      select.addEventListener('change', () => { baseline = select.value; remember(); renderMethods(); });
      comparison.append(select);
      actions.append(comparison);
    }
    if (example.source && group.id !== 'removal') {
      const card = create('article', 'rx-method-card rx-input');
      const heading = create('div', 'rx-method-heading');
      heading.append(create('h3', '', 'Input scene'));
      const stage = create('div', 'rx-media');
      stage.append(image(example.source, example.title + ': input scene', 'rx-image'));
      card.append(heading, stage);
      track.append(card);
      if (group.id === 'layering') markLayeringInput(stage);
    }
    methods.forEach((method) => {
      const card = create('article', 'rx-method-card' + (method.isOurs ? ' rx-ours' : '') + (method.isGroundTruth ? ' rx-ground-truth' : ''));
      card.dataset.rxMethod = method.id;
      const heading = create('div', 'rx-method-heading');
      const name = method.isOurs && /^(ours|our method)$/i.test(method.label.trim()) ? 'IntrinsicLayers' : method.label;
      heading.append(create('h3', '', name));
      if (method.isOurs || method.isGroundTruth) heading.append(create('span', 'rx-method-badge', method.isOurs ? 'Ours' : 'Reference'));
      const interactive = group.id === 'normals';
      const stage = interactive ? button('rx-media', '') : create('div', 'rx-media');
      card.append(heading, stage);
      track.append(card);
      let images;
      if (group.id === 'layering') images = makeLayer(stage, method);
      else if (group.id === 'removal') images = makeRemoval(stage, method);
      else if (group.id === 'normals') images = makeNormal(stage, method);
      else { const img = image(method.channels[channel], method.label + ': ' + (labels[channel] || channel), 'rx-image'); stage.append(img); images = [img]; }
      const current = version;
      images.forEach((img) => img.addEventListener('error', () => {
        if (current !== version) return;
        card.hidden = true;
        const view = removalViews.find((item) => item.stage === stage);
        if (view) { removalViews = removalViews.filter((item) => item !== view); updateRemoval(); }
        if (![...track.children].some((item) => !item.hidden)) { track.hidden = true; empty.hidden = false; }
      }));
    });
    updateRemoval();
    if (group.id === 'normals') updateZoom();
    if (focusedBaseline) actions.querySelector('.rx-baseline-select')?.focus({ preventScroll: true });
    else if (focusedAttribute) [...actions.querySelectorAll('[data-rx-attribute]')].find((item) => item.dataset.rxAttribute === focusedAttribute)?.focus({ preventScroll: true });
    announcement.textContent = (titles[group.id] || group.title) + ', ' + example.title + ': ' + methods.length + ' methods.';
  }

  function remember() { memory.set(group.id, { caseId: example?.id, channel, baseline }); }

  function selectCase(id) {
    const next = group.cases?.find((item) => item.id === id);
    if (!next) return;
    example = next;
    zoom = false; center = { x: .5, y: .5 };
    if (!(group.channels || []).includes(channel) || !example.methods.some((method) => method.channels?.[channel])) {
      channel = (group.channels || []).find((key) => labels[key] && example.methods.some((method) => method.channels?.[key])) || null;
    }
    picker.querySelectorAll('[data-rx-case]').forEach((item) => item.setAttribute('aria-pressed', item.dataset.rxCase === id));
    remember();
    renderMethods();
  }

  function selectGroup(id) {
    const next = groups.find((item) => item.id === id);
    if (!next) return;
    stopInteractions();
    group = next;
    mount.dataset.rxTask = group.id;
    const stored = memory.get(group.id);
    channel = stored?.channel || null;
    baseline = stored?.baseline || null;
    tabs.querySelectorAll('[data-rx-task]').forEach((item) => item.setAttribute('aria-pressed', item.dataset.rxTask === id));
    picker.replaceChildren();
    (group.cases || []).forEach((item) => {
      const choice = button('rx-case', '');
      choice.dataset.rxCase = item.id;
      choice.setAttribute('aria-pressed', 'false');
      if (item.source) { const thumb = image(item.source, ''); thumb.loading = 'lazy'; choice.append(thumb); }
      choice.append(create('span', '', item.title));
      choice.addEventListener('click', () => selectCase(item.id));
      picker.append(choice);
    });
    const first = group.cases?.find((item) => item.id === stored?.caseId) || group.cases?.[0];
    if (first) selectCase(first.id);
    else { example = null; renderMethods(); }
  }

  groups.forEach((item) => {
    const choice = button('rx-task', titles[item.id] || item.title);
    choice.dataset.rxTask = item.id;
    choice.addEventListener('click', () => selectGroup(item.id));
    tabs.append(choice);
  });
  [tabs, picker].forEach((bar) => bar.addEventListener('keydown', (event) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    const buttons = [...bar.querySelectorAll('button')];
    const index = buttons.indexOf(event.target);
    if (index < 0) return;
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length;
    event.preventDefault();
    buttons[next].focus();
    buttons[next].click();
  }));
  addEventListener('blur', stopInteractions);
  addEventListener('keydown', (event) => { if (event.key === 'Escape') stopInteractions(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopInteractions(); });
  addEventListener('resize', () => { if (group.id === 'normals') updateZoom(); });
  selectGroup(groups[0].id);
})();
