(() => {
  const host = document.getElementById('edit-insert-explorer');
  const cases = window.intrinsicEditInsertCases || [];
  if (!host || !cases.length) return;
  host.innerHTML = `<div class="ei-lab" aria-busy="true">
    <div class="ei-tabs" role="group" aria-label="Choose a material editing example"></div>
    <div class="ei-workspace">
      <div class="ei-source">
        <div class="ei-source-header"><h3></h3><span>Source foreground</span></div>
        <div class="ei-foreground"><span class="ei-foreground-items"></span></div>
        <p class="ei-drag-label">Click the material maps below</p>
        <div class="ei-edit-control" role="group" tabindex="0" aria-label="Source attribute bundle">
          <div class="ei-edit-heading"><span class="ei-map-state">Source attributes</span><span class="ei-edit-action-wrap"><button class="ei-edit-action" type="button" aria-pressed="false">Click to edit</button><span class="ei-click-guide" aria-hidden="true"><span class="ei-click-ring"></span><img src="assets/xp-drag-hand.svg" alt="" width="44" height="44" draggable="false"></span></span></div>
          <div class="ei-map-grid"></div>
          <div class="ei-unchanged"><p>Unchanged attributes</p><div class="ei-unchanged-groups"></div></div>
        </div>
      </div>
      <div class="ei-insert-bridge" aria-hidden="true">
        <div class="ei-flow-guide">
          <p>Drag these attributes<br>onto the background</p>
          <svg class="ei-guide-arrow" viewBox="0 0 160 60" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path class="ei-arrow-horizontal" d="M5 40C49 11 107 12 153 33M144 22L153 33L139 36"/><path class="ei-arrow-vertical" d="M80 5V53M72 44L80 53L88 44"/></svg>
          <span class="ei-hand-track"><img class="ei-drag-hand" src="assets/xp-drag-hand.svg" alt="" width="44" height="44" draggable="false"></span>
        </div>
        <div class="ei-insert-brand"><img src="assets/intrinsic-insert-logo.png" alt=""><span>IntrinsicInsert</span></div>
      </div>
      <div class="ei-destination">
        <div class="ei-target-header"><h3>Target background</h3><button class="ei-reset" type="button" hidden>Reset scene</button></div>
        <button class="ei-target" type="button"><img class="ei-target-background" alt=""><img class="ei-target-result" alt=""><span class="ei-drop-hint">Edit the attributes, then drag them here</span></button>
        <p class="ei-target-caption">Click a material map to begin.</p>
      </div>
    </div>
    <span class="explorer-sr-only ei-status" role="status" aria-live="polite"></span>
  </div>`;
  const $ = (selector) => host.querySelector(selector);
  const lab = $('.ei-lab'), tabs = $('.ei-tabs'), foreground = $('.ei-foreground');
  const foregroundItems = $('.ei-foreground-items'), edit = $('.ei-edit-control');
  const editAction = $('.ei-edit-action');
  const target = $('.ei-target'), reset = $('.ei-reset'), status = $('.ei-status');
  const preloads = new Map();
  let active = null, activeForegrounds = [], edited = false, ready = false, version = 0, drag = null;
  let suppressClickUntil = 0;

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
    $('.ei-target-caption').textContent = edited ? 'Drag the attribute bundle here, or click the background.' : 'Click a material map to begin.';
    target.setAttribute('aria-label', edited ? 'Insert the edited ' + foregroundLabel() + ' into the target background' : 'Apply the material edit before inserting');
  }

  function setEdited(value) {
    if (!ready) return;
    edited = value;
    lab.classList.toggle('is-edited', value);
    lab.classList.remove('is-edit-prompt');
    editAction.setAttribute('aria-pressed', String(value));
    editAction.setAttribute('aria-label', value ? 'Restore the original material attributes' : 'Apply the material edit');
    edit.setAttribute('aria-label', value ? 'Edited attribute bundle. Drag onto the background, or press Enter to insert.' : 'Source attribute bundle. Click a material map or press Enter to edit.');
    host.querySelectorAll('.ei-map-toggle').forEach((button) => {
      button.setAttribute('aria-pressed', String(value));
      button.setAttribute('aria-label', (value ? 'Restore' : 'Edit') + ' the ' + button.dataset.label + ' preset');
    });
    const label = foregroundLabel();
    const previewKind = value && activeForegrounds.every((item) => item.after) ? 'Edited ' : 'Source ';
    $('.ei-source-header > span').textContent = previewKind + label;
    $('.ei-map-state').textContent = value ? 'Edited attributes' : 'Source attributes';
    $('.ei-edit-action').textContent = value ? 'Click to restore' : 'Click to edit';
    $('.ei-drag-label').textContent = value ? 'Drag the attribute bundle below' : 'Click the material maps below';
    $('.ei-drop-hint').textContent = value ? 'Drop the attribute bundle here' : 'Edit the attributes, then drag them here';
    host.querySelectorAll('.ei-map-setting').forEach((node, index) => {
      node.textContent = value ? active.changes[index].afterLabel : (active.changes[index].beforeLabel || 'Original');
    });
    resetScene();
    requestAnimationFrame(alignGuide);
    status.textContent = value ? active.objectName + ': edited material attributes are ready to insert.' : 'Original material attributes restored.';
  }

  function insert() {
    if (!ready) return;
    if (!edited) {
      lab.classList.add('is-edit-prompt');
      editAction.focus({ preventScroll: true });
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
    if (previous.moved) suppressClickUntil = performance.now() + 500;
    cancelAnimationFrame(previous.scrollFrame);
    previous.ghost?.remove();
    edit.classList.remove('is-dragging');
    target.classList.remove('is-drop-ready');
    if (edit.hasPointerCapture(previous.id)) edit.releasePointerCapture(previous.id);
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
    ghost.className = 'ei-crop-ghost ei-attributes-ghost';
    ghost.setAttribute('aria-hidden', 'true');
    const heading = document.createElement('span');
    heading.className = 'ei-ghost-title'; heading.textContent = 'Edited attributes'; ghost.append(heading);
    const maps = document.createElement('div'); maps.className = 'ei-ghost-maps';
    maps.style.setProperty('--edit-count', active.changes.length);
    active.changes.forEach((item) => {
      const image = document.createElement('img');
      image.src = edited ? item.after : item.before;
      image.alt = '';
      image.draggable = false;
      maps.append(image);
    });
    ghost.append(maps);
    for (const group of active.unchangedGroups || []) {
      const row = document.createElement('div'); row.className = 'ei-ghost-unchanged';
      group.maps.forEach((map) => { const image = document.createElement('img'); image.src = map.src; image.alt = ''; image.draggable = false; row.append(image); });
      ghost.append(row);
    }
    document.body.append(ghost);
    return ghost;
  }

  edit.addEventListener('pointerdown', (event) => {
    if (!ready || !edited || event.button !== 0 || !event.isPrimary || drag || event.target.closest('.ei-edit-action')) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, clientX: event.clientX, clientY: event.clientY, version, toggle: event.target.closest('.ei-map-toggle'), moved: false, ghost: null, scrollFrame: 0 };
    edit.setPointerCapture(event.pointerId);
    event.preventDefault();
  });
  edit.addEventListener('pointermove', (event) => {
    if (!drag || drag.id !== event.pointerId) return;
    drag.clientX = event.clientX;
    drag.clientY = event.clientY;
    if (!drag.moved && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 6) return;
    if (!drag.moved) {
      drag.moved = true;
      drag.ghost = makeDragGhost();
      edit.classList.add('is-dragging');
      drag.scrollFrame = requestAnimationFrame(scrollDuringDrag);
    }
    const width = drag.ghost.offsetWidth, height = drag.ghost.offsetHeight;
    drag.ghost.style.left = Math.max(4, Math.min(innerWidth - width - 4, event.clientX - width / 2)) + 'px';
    drag.ghost.style.top = Math.max(4, Math.min(innerHeight - height - 4, event.clientY - height / 2)) + 'px';
    target.classList.toggle('is-drop-ready', isOverTarget(event));
    event.preventDefault();
  });
  edit.addEventListener('pointerup', (event) => {
    if (!drag || drag.id !== event.pointerId) return;
    const accepted = drag.moved && drag.version === version && isOverTarget(event);
    const toggle = !drag.moved && drag.toggle && drag.version === version;
    suppressClickUntil = performance.now() + 500;
    stopDrag();
    if (accepted) insert();
    else if (toggle) setEdited(!edited);
  });
  ['pointercancel', 'lostpointercapture'].forEach((type) => edit.addEventListener(type, () => {
    if (drag) suppressClickUntil = performance.now() + 500;
    stopDrag();
  }));
  edit.addEventListener('dragstart', (event) => event.preventDefault());
  edit.addEventListener('click', (event) => {
    if (event.detail !== 0 && performance.now() < suppressClickUntil) { event.preventDefault(); event.stopImmediatePropagation(); }
  }, true);
  edit.addEventListener('keydown', (event) => {
    if (event.target !== edit || !['Enter', ' '].includes(event.key)) return;
    event.preventDefault();
    if (!ready) return;
    if (!edited) setEdited(true);
    else {
      insert();
      target.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    }
  });
  editAction.addEventListener('click', () => { stopDrag(); setEdited(!edited); });
  target.addEventListener('click', insert);
  reset.addEventListener('click', resetScene);
  addEventListener('blur', stopDrag);
  addEventListener('keydown', (event) => { if (event.key === 'Escape') stopDrag(); });

  async function selectCase(item) {
    stopDrag();
    suppressClickUntil = 0;
    const request = ++version;
    ready = false;
    lab.classList.remove('is-edited', 'is-inserted');
    lab.setAttribute('aria-busy', 'true');
    lab.classList.remove('is-edit-prompt');
    tabs.querySelectorAll('button').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.case === item.id)));
    const itemForegrounds = caseForegrounds(item);
    try {
      await Promise.all([item.background, item.result, ...itemForegrounds.flatMap((object) => [object.before, object.after]), ...item.changes.flatMap((change) => [change.before, change.after]), ...(item.unchangedGroups || []).flatMap((group) => group.maps.map((map) => map.src))].filter(Boolean).map(preload));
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
      const toggle = document.createElement('button'); toggle.className = 'ei-map-toggle'; toggle.type = 'button'; toggle.dataset.label = change.label;
      toggle.addEventListener('click', () => { stopDrag(); setEdited(!edited); });
      const pair = document.createElement('span'); pair.className = 'ei-map-pair';
      for (const state of ['before', 'after']) {
        const image = document.createElement('img'); image.src = change[state]; image.alt = change.label + ' ' + state + ' editing'; image.className = 'ei-map-' + state; image.draggable = false; pair.append(image);
      }
      const caption = document.createElement('figcaption'); caption.append(change.label);
      const setting = document.createElement('span'); setting.className = 'ei-map-setting'; caption.append(setting);
      toggle.append(pair); figure.append(toggle, caption); return figure;
    }));
    const unchanged = $('.ei-unchanged-groups');
    unchanged.replaceChildren(...(item.unchangedGroups || []).map((group) => {
      const row = document.createElement('div'); row.className = 'ei-unchanged-group';
      if (activeForegrounds.length > 1) { const name = document.createElement('span'); name.className = 'ei-unchanged-object'; name.textContent = group.objectName; row.append(name); }
      const thumbnails = document.createElement('div'); thumbnails.className = 'ei-unchanged-grid';
      group.maps.forEach((map) => {
        const figure = document.createElement('figure'); figure.title = map.label;
        const image = document.createElement('img'); image.src = map.src; image.alt = group.objectName + ': unchanged ' + map.label; image.draggable = false;
        const caption = document.createElement('figcaption'); caption.textContent = ({ metalness: 'M', roughness: 'R', transmission: 'T', emission: 'E' })[map.id] || map.label;
        figure.append(image, caption); thumbnails.append(figure);
      });
      row.append(thumbnails); return row;
    }));
    $('.ei-unchanged').hidden = !unchanged.childElementCount;
    ready = true;
    lab.setAttribute('aria-busy', 'false');
    setEdited(false);
  }

  function alignGuide() {
    if (innerWidth <= 760) return;
    const workspace = $('.ei-workspace'), bridge = $('.ei-insert-bridge');
    const arrow = $('.ei-guide-arrow');
    const start = workspace.getBoundingClientRect().top + parseFloat(getComputedStyle(workspace).paddingTop);
    const arrowOffset = arrow.getBoundingClientRect().top - bridge.getBoundingClientRect().top + arrow.clientHeight / 2;
    const panel = edit.getBoundingClientRect();
    const offset = Math.max(0, panel.top - start + Math.min(110, panel.height * .32) - arrowOffset);
    bridge.style.setProperty('--ei-guide-offset', offset + 'px');
  }
  const guideObserver = new ResizeObserver(() => requestAnimationFrame(alignGuide));
  guideObserver.observe(edit);
  guideObserver.observe($('.ei-workspace'));

  for (const item of cases) {
    const button = document.createElement('button');
    button.type = 'button'; button.dataset.case = item.id; button.textContent = item.name; button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => selectCase(item)); tabs.append(button);
  }
  selectCase(cases[0]);
})();
