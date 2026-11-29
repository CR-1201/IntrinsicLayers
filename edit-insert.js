(() => {
  const host = document.getElementById('edit-insert-explorer');
  const cases = window.intrinsicEditInsertCases || [];
  if (!host || !cases.length) return;
  host.innerHTML = `<div class="ei-lab" aria-busy="true">
    <div class="ei-tabs" role="group" aria-label="Choose a material editing example"></div>
    <div class="ei-workspace">
      <div class="ei-source">
        <div class="ei-source-header"><h3></h3><span>Source foreground</span></div>
        <button class="ei-foreground" type="button" aria-disabled="true"><span class="ei-foreground-items"></span></button>
        <p class="ei-drag-label">Click the material maps below</p>
        <button class="ei-edit-control" type="button" aria-pressed="false">
          <span class="ei-edit-heading"><span class="ei-map-state">Source attributes</span><span class="ei-edit-action">Click to edit</span></span>
          <span class="ei-map-grid"></span>
        </button>
      </div>
      <div class="ei-insert-bridge" aria-hidden="true">
        <div class="ei-flow-guide">
          <p>Drag onto the background<br>to reveal the result</p>
          <svg class="ei-guide-arrow" viewBox="0 0 160 60" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path class="ei-arrow-horizontal" d="M5 40C49 11 107 12 153 33M144 22L153 33L139 36"/><path class="ei-arrow-vertical" d="M80 5V53M72 44L80 53L88 44"/></svg>
          <span class="ei-hand-track"><img class="ei-drag-hand" src="assets/xp-drag-hand.svg" alt="" width="44" height="44" draggable="false"></span>
        </div>
        <div class="ei-insert-brand"><img src="assets/intrinsic-insert-logo.png" alt=""><span>IntrinsicInsert</span></div>
      </div>
      <div class="ei-destination">
        <div class="ei-target-header"><h3>Target background</h3><button class="ei-reset" type="button" hidden>Reset scene</button></div>
        <button class="ei-target" type="button"><img class="ei-target-background" alt=""><img class="ei-target-result" alt=""><span class="ei-drop-hint">Apply the edit, then drag the foreground here</span></button>
        <p class="ei-target-caption">Click a material map to begin.</p>
      </div>
    </div>
    <span class="explorer-sr-only ei-status" role="status" aria-live="polite"></span>
  </div>`;
  const $ = (selector) => host.querySelector(selector);
  const lab = $('.ei-lab'), tabs = $('.ei-tabs'), foreground = $('.ei-foreground');
  const foregroundItems = $('.ei-foreground-items'), edit = $('.ei-edit-control');
  const target = $('.ei-target'), reset = $('.ei-reset'), status = $('.ei-status');
  const preloads = new Map();
  let active = null, activeForegrounds = [], edited = false, ready = false, version = 0, drag = null;

  function caseForegrounds(item) {
    if (item.foregrounds?.length) return item.foregrounds;
    return [{ id: item.id, name: item.objectName, before: item.foreground, after: item.editedForeground || null }];
  }

  function foregroundLabel() {
    return activeForegrounds.length > 1 ? 'foregrounds' : 'foreground';
  }

  function preload(url) {
    if (!preloads.has(url)) {
      const image = new Image();
      image.src = url;
      preloads.set(url, image.decode().catch((error) => { preloads.delete(url); throw error; }));
    }
    return preloads.get(url);
  }

  function resetScene() {
    lab.classList.remove('is-inserted');
    reset.hidden = true;
    $('.ei-target-header h3').textContent = 'Target background';
    $('.ei-target-caption').textContent = edited ? 'Drag the ' + foregroundLabel() + ' here, or click the background.' : 'Click a material map to begin.';
    target.setAttribute('aria-label', edited ? 'Insert the edited ' + foregroundLabel() + ' into the target background' : 'Apply the material edit before inserting');
  }

  function setEdited(value) {
    if (!ready) return;
    edited = value;
    lab.classList.toggle('is-edited', value);
    lab.classList.remove('is-edit-prompt');
    edit.setAttribute('aria-pressed', String(value));
    edit.setAttribute('aria-label', value ? 'Restore the original material attributes' : 'Apply the material edit');
    foreground.setAttribute('aria-disabled', String(!value));
    const label = foregroundLabel();
    foreground.setAttribute('aria-label', value ? 'Drag the ' + label + ' into the target background, or press Enter to insert' : 'Select the material edit below the ' + label);
    const previewKind = value && activeForegrounds.every((item) => item.after) ? 'Edited ' : 'Source ';
    $('.ei-source-header > span').textContent = previewKind + label;
    $('.ei-map-state').textContent = value ? 'Edited attributes' : 'Source attributes';
    $('.ei-edit-action').textContent = value ? 'Click to restore' : 'Click to edit';
    $('.ei-drag-label').textContent = value ? 'Drag the ' + label + ' to the background' : 'Click the material maps below';
    $('.ei-drop-hint').textContent = value ? 'Drop the ' + label + ' here' : 'Apply the edit, then drag the ' + label + ' here';
    host.querySelectorAll('.ei-map-setting').forEach((node, index) => {
      node.textContent = value ? active.changes[index].afterLabel : (active.changes[index].beforeLabel || 'Original');
    });
    resetScene();
    status.textContent = value ? active.objectName + ': edited material attributes are ready to insert.' : 'Original material attributes restored.';
  }

  function insert() {
    if (!ready) return;
    if (!edited) {
      lab.classList.add('is-edit-prompt');
      edit.focus({ preventScroll: true });
      status.textContent = 'Click the material maps to apply the edit first.';
      return;
    }
    lab.classList.add('is-inserted');
    reset.hidden = false;
    $('.ei-target-header h3').textContent = 'Inserted result';
    $('.ei-target-caption').textContent = active.objectName + ' in the new scene';
    target.setAttribute('aria-label', 'Inserted result for ' + active.objectName);
    status.textContent = 'Showing the edited ' + active.objectName.toLowerCase() + ' inserted into the target background.';
  }

  function stopDrag() {
    if (!drag) return;
    const previous = drag;
    drag = null;
    cancelAnimationFrame(previous.scrollFrame);
    previous.ghost?.remove();
    foreground.classList.remove('is-dragging');
    target.classList.remove('is-drop-ready');
    if (foreground.hasPointerCapture(previous.id)) foreground.releasePointerCapture(previous.id);
  }

  function isOverTarget(event) {
    const rect = target.getBoundingClientRect();
    return event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
  }

  function scrollDuringDrag() {
    if (!drag?.moved) return;
    const edge = 70;
    const step = drag.clientY > innerHeight - edge ? 10 : drag.clientY < edge ? -10 : 0;
    if (step) scrollBy({ top: step, behavior: 'instant' });
    target.classList.toggle('is-drop-ready', isOverTarget(drag));
    drag.scrollFrame = requestAnimationFrame(scrollDuringDrag);
  }

  function makeDragGhost() {
    const ghost = document.createElement('div');
    ghost.className = 'ei-crop-ghost';
    ghost.classList.toggle('is-pair', activeForegrounds.length > 1);
    ghost.style.setProperty('--foreground-count', activeForegrounds.length);
    ghost.setAttribute('aria-hidden', 'true');
    activeForegrounds.forEach((item) => {
      const image = document.createElement('img');
      image.src = edited && item.after ? item.after : item.before;
      image.alt = '';
      image.draggable = false;
      ghost.append(image);
    });
    document.body.append(ghost);
    return ghost;
  }

  foreground.addEventListener('pointerdown', (event) => {
    if (!ready || event.button !== 0 || drag) return;
    if (!edited) { insert(); return; }
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, clientX: event.clientX, clientY: event.clientY, version, moved: false, ghost: null, scrollFrame: 0 };
    foreground.setPointerCapture(event.pointerId);
    event.preventDefault();
  });
  foreground.addEventListener('pointermove', (event) => {
    if (!drag || drag.id !== event.pointerId) return;
    drag.clientX = event.clientX;
    drag.clientY = event.clientY;
    if (!drag.moved && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 6) return;
    if (!drag.moved) {
      drag.moved = true;
      drag.ghost = makeDragGhost();
      foreground.classList.add('is-dragging');
      drag.scrollFrame = requestAnimationFrame(scrollDuringDrag);
    }
    const width = drag.ghost.offsetWidth, height = drag.ghost.offsetHeight;
    drag.ghost.style.left = Math.max(4, Math.min(innerWidth - width - 4, event.clientX - width / 2)) + 'px';
    drag.ghost.style.top = Math.max(4, Math.min(innerHeight - height - 4, event.clientY - height / 2)) + 'px';
    target.classList.toggle('is-drop-ready', isOverTarget(event));
    event.preventDefault();
  });
  foreground.addEventListener('pointerup', (event) => {
    if (!drag || drag.id !== event.pointerId) return;
    const accepted = drag.moved && drag.version === version && isOverTarget(event);
    stopDrag();
    if (accepted) insert();
  });
  ['pointercancel', 'lostpointercapture'].forEach((type) => foreground.addEventListener(type, stopDrag));
  foreground.addEventListener('dragstart', (event) => event.preventDefault());
  foreground.addEventListener('click', (event) => {
    if (event.detail !== 0) return;
    insert();
    if (ready && edited) target.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  });
  edit.addEventListener('click', () => { stopDrag(); setEdited(!edited); });
  target.addEventListener('click', insert);
  reset.addEventListener('click', resetScene);
  addEventListener('blur', stopDrag);
  addEventListener('keydown', (event) => { if (event.key === 'Escape') stopDrag(); });

  async function selectCase(item) {
    stopDrag();
    const request = ++version;
    ready = false;
    lab.setAttribute('aria-busy', 'true');
    lab.classList.remove('is-edit-prompt');
    tabs.querySelectorAll('button').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.case === item.id)));
    const itemForegrounds = caseForegrounds(item);
    try {
      await Promise.all([item.background, item.result, ...itemForegrounds.flatMap((object) => [object.before, object.after]), ...item.changes.flatMap((change) => [change.before, change.after])].filter(Boolean).map(preload));
    } catch {
      if (request === version) {
        lab.setAttribute('aria-busy', 'false');
        $('.ei-target-caption').textContent = 'This example could not be loaded. Please choose another scene.';
        status.textContent = $('.ei-target-caption').textContent;
      }
      return;
    }
    if (request !== version) return;
    active = item;
    activeForegrounds = itemForegrounds;
    lab.classList.toggle('has-pair', activeForegrounds.length > 1);
    $('.ei-source-header h3').textContent = item.objectName;
    foregroundItems.style.setProperty('--foreground-count', activeForegrounds.length);
    foregroundItems.replaceChildren(...activeForegrounds.map((object) => {
      const entry = document.createElement('span');
      entry.className = 'ei-foreground-item';
      entry.dataset.object = object.id;
      const images = document.createElement('span');
      images.className = 'ei-foreground-image';
      images.classList.toggle('has-edited-preview', !!object.after);
      for (const state of ['before', 'after']) {
        if (!object[state]) continue;
        const image = document.createElement('img');
        image.src = object[state];
        image.alt = (state === 'after' ? 'Edited foreground of the ' : 'Source foreground of the ') + object.name.toLowerCase();
        image.className = 'ei-foreground-' + state;
        image.draggable = false;
        images.append(image);
      }
      entry.append(images);
      if (activeForegrounds.length > 1) {
        const name = document.createElement('span');
        name.className = 'ei-foreground-name';
        name.textContent = object.name;
        entry.append(name);
      }
      return entry;
    }));
    $('.ei-target-background').src = item.background;
    $('.ei-target-background').alt = 'Target background for the ' + item.objectName.toLowerCase();
    $('.ei-target-result').src = item.result;
    $('.ei-target-result').alt = 'Edited ' + item.objectName.toLowerCase() + ' inserted into the target background';
    const [backgroundWidth, backgroundHeight] = item.backgroundSize || [1, 1];
    target.style.aspectRatio = backgroundWidth > 0 && backgroundHeight > 0 ? backgroundWidth + ' / ' + backgroundHeight : '1';
    const grid = $('.ei-map-grid');
    grid.style.setProperty('--edit-count', item.changes.length);
    grid.replaceChildren(...item.changes.map((change) => {
      const figure = document.createElement('figure');
      if (activeForegrounds.length > 1) {
        const objectName = document.createElement('span');
        objectName.className = 'ei-map-object';
        objectName.textContent = change.objectName || activeForegrounds.find((object) => object.id === change.objectId)?.name || '';
        figure.append(objectName);
      }
      const pair = document.createElement('span'); pair.className = 'ei-map-pair'; pair.style.display = 'block';
      for (const state of ['before', 'after']) {
        const image = document.createElement('img'); image.src = change[state]; image.alt = change.label + ' ' + state + ' editing'; image.className = 'ei-map-' + state; image.draggable = false; pair.append(image);
      }
      const caption = document.createElement('figcaption'); caption.append(change.label);
      const setting = document.createElement('span'); setting.className = 'ei-map-setting'; caption.append(setting);
      figure.append(pair, caption); return figure;
    }));
    ready = true;
    lab.setAttribute('aria-busy', 'false');
    setEdited(false);
  }

  for (const item of cases) {
    const button = document.createElement('button');
    button.type = 'button'; button.dataset.case = item.id; button.textContent = item.name; button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => selectCase(item)); tabs.append(button);
  }
  selectCase(cases[0]);
})();
