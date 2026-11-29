const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
document.documentElement.classList.add('js-ready');
const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-visible'); revealObserver.unobserve(e.target); } });
}, { threshold: 0.08 });
$$('.reveal').forEach((el) => revealObserver.observe(el));
const film = $('#film');
const video = $('#teaser-video');
const toggle = $('#video-toggle');
const progress = $('#video-progress');
const chapters = $$('[data-chapter]');
const clock = (seconds) => new Date(Math.floor(seconds || 0) * 1000).toISOString().slice(14, 19);
let requestedStart = null;
let resumeAfterSeek = false;
let seekCheck = null;
let seekableSourcePromise = null;
let seekableSourceURL = null;
const originalVideoURL = new URL(video.querySelector('source').getAttribute('src'), location.href).href;

function updateFilm() {
  const started = film.classList.contains('show-film');
  const playing = started && !video.paused;
  film.classList.toggle('playing', playing);
  $('.video-action').textContent = requestedStart !== null ? 'Loading…' : playing ? 'Pause' : started ? 'Resume' : 'Play film';
  const time = requestedStart ?? (video.currentTime || 0);
  $('#video-time').textContent = clock(time);
  progress.value = time;
  progress.style.setProperty('--played', (video.duration ? time / video.duration * 100 : 0) + '%');
  chapters.forEach((button, i) => {
    const next = chapters[i + 1];
    const end = next ? Number(next.dataset.time) : Number(button.dataset.end);
    const current = started && time >= Number(button.dataset.time) && time < end;
    if (current) button.setAttribute('aria-current', 'step');
    else button.removeAttribute('aria-current');
  });
}
function completeSeek() {
  if (requestedStart === null || video.seeking || Math.abs(video.currentTime - requestedStart) > .2) return false;
  clearTimeout(seekCheck);
  requestedStart = null;
  film.removeAttribute('aria-busy');
  if (resumeAfterSeek) video.play().catch(updateFilm);
  updateFilm();
  return true;
}
function loadSeekableSource() {
  // Some static hosts ignore byte-range requests. A local Blob gives the browser
  // a fully addressable movie while preserving the requested chapter and pause state.
  if (!seekableSourcePromise) {
    seekableSourcePromise = fetch(originalVideoURL, { credentials: 'same-origin' })
      .then((response) => {
        if (!response.ok) throw new Error('Video request failed');
        return response.blob();
      })
      .then((blob) => {
        seekableSourceURL = URL.createObjectURL(blob);
        return seekableSourceURL;
      })
      .catch(() => {
        seekableSourcePromise = null;
        requestedStart = null;
        film.removeAttribute('aria-busy');
        updateFilm();
        return null;
      });
  }
  seekableSourcePromise.then((url) => {
    if (!url || requestedStart === null || video.src === url) return;
    video.src = url;
    video.load();
  });
}
function applyRequestedSeek() {
  if (requestedStart === null || video.readyState < 1) return;
  clearTimeout(seekCheck);
  video.currentTime = Math.min(requestedStart, video.duration || requestedStart);
  if (completeSeek()) return;
  seekCheck = setTimeout(() => {
    if (requestedStart !== null && !completeSeek() && video.currentSrc !== seekableSourceURL) loadSeekableSource();
  }, 700);
}
function seekFilm(time, resume) {
  requestedStart = Math.max(0, Number(time));
  resumeAfterSeek = resume;
  film.setAttribute('aria-busy', 'true');
  video.pause();
  updateFilm();
  applyRequestedSeek();
}
function startFilm(time) {
  film.classList.add('show-film');
  progress.hidden = false;
  if (Number.isFinite(time)) seekFilm(time, true);
  else if (requestedStart !== null) resumeAfterSeek = true;
  else video.play().catch(updateFilm);
}
function showFigure() {
  clearTimeout(seekCheck);
  requestedStart = null;
  resumeAfterSeek = false;
  video.pause();
  film.removeAttribute('aria-busy');
  film.classList.remove('show-film');
  progress.hidden = true;
  if (video.readyState >= 1) video.currentTime = 0;
  updateFilm();
}
video.addEventListener('loadedmetadata', () => {
  progress.max = video.duration;
  applyRequestedSeek();
  updateFilm();
});
['seeked', 'canplay'].forEach((event) => video.addEventListener(event, completeSeek));
['play', 'pause', 'timeupdate', 'seeked'].forEach((event) => video.addEventListener(event, updateFilm));
video.addEventListener('ended', showFigure);
toggle.addEventListener('click', () => {
  if (requestedStart !== null) {
    resumeAfterSeek = !resumeAfterSeek;
  } else if (!video.paused) video.pause();
  else startFilm(film.classList.contains('show-film') ? undefined : 0);
});
chapters.forEach((button) => button.addEventListener('click', () => startFilm(Number(button.dataset.time))));
progress.addEventListener('input', () => seekFilm(Number(progress.value), requestedStart !== null ? resumeAfterSeek : !video.paused));
$('[data-watch]').addEventListener('click', () => {
  film.scrollIntoView({ behavior: reducedMotion ? 'instant' : 'smooth', block: 'center' });
  startFilm(0);
});
$('#video-fullscreen').addEventListener('click', async () => {
  if (document.fullscreenElement) await document.exitFullscreen();
  else if (film.requestFullscreen) await film.requestFullscreen();
  else if (video.webkitEnterFullscreen) { startFilm(); video.webkitEnterFullscreen(); }
});
video.muted = true;
startFilm(0);
updateFilm();
const sectionObserver = new IntersectionObserver((entries) => {
  entries.forEach((e) => { if (e.isIntersecting) { $$('.site-header nav a').forEach((a) => a.classList.toggle('active', a.hash === `#${e.target.id}`)); } });
}, { rootMargin: '-15% 0px -65% 0px' });
['assets', 'method', 'results'].forEach((id) => sectionObserver.observe(document.getElementById(id)));
addEventListener('scroll', () => { const h = document.documentElement.scrollHeight - innerHeight; $('.scroll-progress').style.width = `${h ? scrollY / h * 100 : 0}%`; }, { passive: true });
const explorerScenes = window.intrinsicExplorerScenes || [];
let currentScene = null;
let objects = {};
let selectedObject = null;
let objectRegions = $$('[data-region]');
const sceneTabs = $('#explorer-scenes');
const explorerSource = $('#explorer-source');
const sourceImage = $('#figure-source');
const dropTarget = $('#explorer-drop');
const explorerResults = $('#explorer-results');
const backgroundImage = $('#explorer-background');
const outputLabels = { background: 'Background prediction for the', foreground: 'Foreground prediction of the', albedo: 'Albedo of the', normal: 'Normal map of the', metalness: 'Metalness of the', roughness: 'Roughness of the', transmission: 'Transmission of the', emission: 'Emission of the' };
let explorerDrag = null;
let sourceReady = false;
let sceneVersion = 0;
let resultVersion = 0;
let layerReveal = null;

function selectObject(key) {
  if (!objects[key] || explorerDrag) return;
  selectedObject = key;
  const object = objects[key];
  const label = key + ' · ' + object.name;
  objectRegions.forEach((region) => {
    const selected = region.dataset.region === key;
    region.classList.toggle('is-selected', selected);
    region.setAttribute('aria-pressed', selected);
  });
  $('#explorer-selection').textContent = label;
  $('#explorer-model-target').textContent = label;
  dropTarget.setAttribute('aria-label', 'Reveal layers for ' + label + ' in ' + currentScene.name);
  dropTarget.style.setProperty('--object-color', object.color);
}

async function revealObject(key) {
  const object = objects[key];
  if (!sourceReady || !object) return;
  cancelLayerReveal();
  endStickerDrag();
  const version = ++resultVersion;
  const scene = currentScene;
  const activeSceneVersion = sceneVersion;
  const isCurrent = () => version === resultVersion && activeSceneVersion === sceneVersion && scene === currentScene;
  const reveal = { animations: new Set(), isCurrent };
  layerReveal = reveal;
  explorerResults.classList.add('is-revealing');
  explorerResults.dataset.revealPhase = 'source';
  explorerResults.setAttribute('aria-busy', 'true');
  foregroundSticker.disabled = true;
  const overlay = $('#explorer-source-overlay');
  overlay.src = sourceImage.currentSrc || sourceImage.src;
  overlay.hidden = false;
  $('.explorer-background-label').textContent = 'Source';
  const channelsReady = Object.entries(outputLabels).map(async ([channel, description]) => {
    const img = $('#explorer-' + channel);
    img.alt = description + ' ' + object.name.toLowerCase() + ' in ' + scene.name;
    img.hidden = true;
    img.parentElement.classList.remove('is-unavailable');
    if (channel === 'background') $('.explorer-background-note').hidden = true;
    const unavailable = () => {
      if (!isCurrent()) return;
      img.hidden = true;
      img.parentElement.classList.add('is-unavailable');
      if (channel === 'background') $('.explorer-background-note').hidden = false;
    };
    const url = object.maps?.[channel];
    if (!url) { unavailable(); return false; }
    // Decode offscreen, then commit only the latest scene/object request.
    const incoming = new Image();
    incoming.src = url;
    try {
      await incoming.decode();
      if (!isCurrent()) return false;
      img.src = incoming.src;
      await img.decode();
      if (!isCurrent()) return false;
      img.hidden = false;
      img.parentElement.classList.remove('is-unavailable');
      if (channel === 'background') $('.explorer-background-note').hidden = true;
      return true;
    } catch { unavailable(); return false; }
  });
  $('#explorer-result-letter').textContent = key;
  $('#explorer-result-letter').style.setProperty('--object-color', object.color);
  $('#explorer-result-name').textContent = object.name;
  explorerResults.dataset.scene = scene.id;
  explorerResults.dataset.object = key;
  explorerResults.hidden = false;
  $('#explorer-empty').hidden = true;
  dropTarget.classList.add('has-result');
  requestAnimationFrame(() => {
    if (isCurrent() && !revealStageIsVisible()) {
      explorerResults.scrollIntoView({ behavior: reducedMotion ? 'instant' : 'smooth', block: 'start' });
    }
  });
  await Promise.all([...channelsReady, overlay.decode().catch(() => {})]);
  if (!isCurrent() || layerReveal !== reveal) return;
  if (reducedMotion || backgroundImage.hidden || $('#explorer-foreground').hidden) {
    cancelLayerReveal(true);
    return;
  }
  await waitForRevealVisibility(reveal);
  if (!isCurrent() || layerReveal !== reveal) return;
  await animateLayerReveal(reveal, object);
}

function revealStageIsVisible() {
  const rect = foregroundStage.getBoundingClientRect();
  const visible = Math.max(0, Math.min(rect.bottom, innerHeight) - Math.max(rect.top, 80));
  return visible >= Math.min(rect.height * .6, innerHeight * .5);
}

function waitForRevealVisibility(reveal) {
  if (revealStageIsVisible()) return Promise.resolve();
  return new Promise((resolve) => {
    reveal.resolveVisibility = resolve;
    reveal.visibilityObserver = new IntersectionObserver(() => {
      if (!revealStageIsVisible()) return;
      reveal.visibilityObserver.disconnect();
      reveal.resolveVisibility = null;
      resolve();
    }, { threshold: [0, .25, .5, .6, .75, 1] });
    reveal.visibilityObserver.observe(foregroundStage);
  });
}

function cancelLayerReveal(finish = false) {
  const reveal = layerReveal;
  layerReveal = null;
  reveal?.visibilityObserver?.disconnect();
  reveal?.resolveVisibility?.();
  reveal?.animations.forEach((animation) => animation.cancel());
  if (stickerFrame) cancelAnimationFrame(stickerFrame);
  stickerFrame = 0;
  stickerResetQueued = false;
  $('#explorer-source-overlay').hidden = true;
  $('#explorer-origin-foreground').hidden = true;
  explorerResults.classList.remove('is-revealing');
  explorerResults.dataset.revealPhase = 'ready';
  explorerResults.removeAttribute('aria-busy');
  foregroundSticker.disabled = false;
  $('.explorer-background-label').textContent = 'Background';
  if (finish && !explorerResults.hidden) {
    resetSticker();
    $('#explorer-announcement').textContent = 'Showing the background, foreground, and all six intrinsic maps for ' + $('#explorer-result-name').textContent + '.';
  }
}

function animateRevealPart(reveal, element, frames, options) {
  const animation = element.animate(frames, { fill: 'both', ...options });
  reveal.animations.add(animation);
  return animation.finished.then(() => true, () => false);
}

async function animateLayerReveal(reveal, object) {
  const active = () => layerReveal === reveal && reveal.isCurrent();
  const overlay = $('#explorer-source-overlay');
  const origin = $('#explorer-origin-foreground');
  origin.src = $('#explorer-foreground').currentSrc;
  try { await origin.decode(); } catch { if (active()) cancelLayerReveal(true); return; }
  if (!active()) return;
  updateStickerSize();
  const stage = foregroundStage.getBoundingClientRect();
  const bounds = stickerGeometry();
  const box = object.sticker.box;
  // Register the complete foreground to the same centered cover projection.
  const scale = Math.max(stage.width / currentScene.width, stage.height / currentScene.height);
  const left = (stage.width - currentScene.width * scale) / 2 + box[0] * scale;
  const top = (stage.height - currentScene.height * scale) / 2 + box[1] * scale;
  Object.assign(origin.style, { left: left + 'px', top: top + 'px', width: box[2] * scale + 'px', height: box[3] * scale + 'px' });
  origin.hidden = false;
  const start = { x: stage.left - bounds.originX + left + box[2] * scale / 2,
    y: stage.top - bounds.originY + top + box[3] * scale / 2 };
  explorerResults.dataset.revealPhase = 'dissolve';
  // Reveal the complete sticker, including its outline, while it stays registered
  // to the source scene. Both fades finish before any movement begins.
  const dissolve = { delay: 150, duration: 2000, easing: 'ease-in-out' };
  await Promise.all([
    animateRevealPart(reveal, overlay, [{ opacity: 1 }, { opacity: 0 }], dissolve),
    animateRevealPart(reveal, origin, [{ opacity: 0 }, { opacity: 1 }], dissolve)
  ]);
  if (!active()) return;
  overlay.hidden = true;
  $('.explorer-background-label').textContent = 'Background';
  explorerResults.dataset.revealPhase = 'separated';
  await animateRevealPart(reveal, origin, [{ opacity: 1 }, { opacity: 1 }], { duration: 500 });
  if (!active()) return;
  // Commit the destination beneath the animation so cancelling its fill restores drag control.
  resetSticker();
  const destination = { ...stickerPosition };
  explorerResults.dataset.revealPhase = 'move';
  origin.hidden = true;
  await animateRevealPart(reveal, foregroundSticker, [
    { left: start.x + 'px', top: start.y + 'px' },
    { left: destination.x + 'px', top: destination.y + 'px' }
  ], { duration: 1300, easing: 'ease-in-out' });
  if (!active()) return;
  explorerResults.dataset.revealPhase = 'maps';
  const cards = $$('.explorer-geometry > figure, .explorer-materials > figure');
  await Promise.all(cards.map((card, index) => animateRevealPart(reveal, card, [
    { opacity: 0, transform: 'translateY(12px)' },
    { opacity: 1, transform: 'translateY(0)' }
  ], { delay: index * 170, duration: 380, easing: 'ease-out' })));
  if (active()) cancelLayerReveal(true);
}

function overDropTarget(event) {
  const rect = dropTarget.getBoundingClientRect();
  return !dropTarget.disabled && event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
}

function makeCropGhost(key) {
  if (!sourceReady || !sourceImage.complete || !sourceImage.naturalWidth || !objects[key]) return null;
  const [x, y, width, height] = objects[key].box;
  const crop = document.createElement('canvas');
  crop.width = Math.max(1, Math.round(sourceImage.naturalWidth * width / 100));
  crop.height = Math.max(1, Math.round(sourceImage.naturalHeight * height / 100));
  // Preserve the original rectangular RGB crop, including its occluders.
  crop.getContext('2d').drawImage(sourceImage, sourceImage.naturalWidth * x / 100,
    sourceImage.naturalHeight * y / 100, sourceImage.naturalWidth * width / 100,
    sourceImage.naturalHeight * height / 100, 0, 0, crop.width, crop.height);
  const scale = Math.min(1, 170 / crop.width, 170 / crop.height);
  crop.style.width = Math.round(crop.width * scale) + 'px';
  crop.style.height = Math.round(crop.height * scale) + 'px';
  crop.style.setProperty('--object-color', objects[key].color);
  crop.className = 'explorer-crop-ghost';
  crop.setAttribute('aria-hidden', 'true');
  document.body.append(crop);
  return crop;
}

function moveExplorerDrag(event) {
  if (!explorerDrag || event.pointerId !== explorerDrag.id) return;
  if (!explorerDrag.moved && Math.hypot(event.clientX - explorerDrag.x, event.clientY - explorerDrag.y) < 5) return;
  if (!explorerDrag.moved) {
    explorerDrag.moved = true;
    explorerDrag.ghost = makeCropGhost(explorerDrag.key);
    explorerSource.classList.add('is-dragging');
  }
  const ghost = explorerDrag.ghost;
  if (ghost) {
    ghost.style.left = Math.max(8, Math.min(innerWidth - ghost.offsetWidth - 8, event.clientX + 14)) + 'px';
    ghost.style.top = Math.max(8, Math.min(innerHeight - ghost.offsetHeight - 8, event.clientY + 14)) + 'px';
  }
  dropTarget.classList.toggle('is-drop-ready', overDropTarget(event));
  event.preventDefault();
}

function finishExplorerDrag(event, cancelled = false) {
  if (!explorerDrag || (event && event.pointerId !== explorerDrag.id)) return;
  const drag = explorerDrag;
  explorerDrag = null;
  drag.ghost?.remove();
  explorerSource.classList.remove('is-dragging');
  dropTarget.classList.remove('is-drop-ready');
  if (drag.region.hasPointerCapture(drag.id)) drag.region.releasePointerCapture(drag.id);
  if (cancelled || !event || drag.scene !== currentScene?.id || !sourceReady) return;
  const moved = drag.moved || Math.hypot(event.clientX - drag.x, event.clientY - drag.y) >= 5;
  if (moved ? overDropTarget(event) : objectAtPointer(event) === drag.key) revealObject(drag.key);
}

function objectAtPointer(event) {
  if (!sourceReady) return null;
  const rect = explorerSource.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width * 100;
  const y = (event.clientY - rect.top) / rect.height * 100;
  const hits = Object.entries(objects).filter(([, object]) => {
    const [left, top, width, height] = object.box;
    return x >= left && x <= left + width && y >= top && y <= top + height;
  });
  hits.sort((a, b) => a[1].box[2] * a[1].box[3] - b[1].box[2] * b[1].box[3]);
  return hits[0]?.[0] || null;
}

function renderObjectRegions() {
  objectRegions.forEach((region) => region.remove());
  objectRegions = Object.entries(objects).map(([key, object]) => {
    const region = document.createElement('button');
    region.type = 'button';
    region.className = 'object-region';
    region.dataset.region = key;
    region.hidden = true;
    region.disabled = true;
    region.setAttribute('aria-label', 'View layers of ' + object.name + ' in ' + currentScene.name);
    const letter = document.createElement('span');
    letter.textContent = key;
    region.append(letter);
    const [x, y, width, height] = object.box;
    Object.assign(region.style, { left: x + '%', top: y + '%', width: width + '%', height: height + '%' });
    region.style.setProperty('--object-color', object.color);
    region.style.setProperty('--region-order', String(100 - Math.round(width * height / 100)));
    region.addEventListener('focus', () => selectObject(key));
    region.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || explorerDrag || !sourceReady) return;
      const picked = objectAtPointer(event) || key;
      selectObject(picked);
      explorerDrag = { id: event.pointerId, key: picked, scene: currentScene.id, region,
        x: event.clientX, y: event.clientY, moved: false, ghost: null };
      region.setPointerCapture(event.pointerId);
      event.preventDefault();
    });
    // Native keyboard/assistive clicks have detail=0; pointer clicks are handled
    // by pointerup so a completed drag cannot accidentally reveal twice.
    region.addEventListener('click', (event) => {
      if (event.detail !== 0 || !sourceReady || explorerDrag) return;
      selectObject(key);
      revealObject(key);
    });
    region.addEventListener('pointermove', moveExplorerDrag);
    region.addEventListener('pointerup', (event) => finishExplorerDrag(event));
    region.addEventListener('pointercancel', (event) => finishExplorerDrag(event, true));
    region.addEventListener('lostpointercapture', (event) => finishExplorerDrag(event, true));
    explorerSource.append(region);
    return region;
  });
}

function selectScene(id) {
  const scene = explorerScenes.find((item) => item.id === id);
  if (!scene) return;
  finishExplorerDrag(null, true);
  cancelLayerReveal();
  if (typeof endStickerDrag === 'function') endStickerDrag();
  const version = ++sceneVersion;
  ++resultVersion;
  sourceReady = false;
  currentScene = scene;
  objects = scene.objects || {};
  selectedObject = null;
  sourceImage.hidden = true;
  dropTarget.disabled = true;
  dropTarget.classList.remove('has-result');
  explorerSource.setAttribute('aria-busy', 'true');
  explorerResults.hidden = true;
  explorerResults.dataset.scene = scene.id;
  delete explorerResults.dataset.object;
  $('#explorer-empty').hidden = false;
  $('#explorer-empty').textContent = 'Choose an object to explore its intrinsic layers.';
  $('#explorer-announcement').textContent = '';
  Object.keys(outputLabels).forEach((channel) => { $('#explorer-' + channel).hidden = true; });
  $('.explorer-background-note').hidden = true;
  sceneTabs?.querySelectorAll('[data-scene]').forEach((button) => {
    const selected = button.dataset.scene === id;
    button.setAttribute('aria-pressed', selected);
    button.classList.toggle('is-selected', selected);
  });
  $('.explorer-source-heading > span:first-child').textContent = scene.name;
  const aspect = scene.width / scene.height;
  explorerResults.dataset.aspect = String(aspect);
  explorerResults.style.setProperty('--scene-bg-column', aspect > 1.3 ? '1.65fr' : '1.15fr');
  explorerResults.style.setProperty('--scene-geo-column', aspect > 1.3 ? '1.5fr' : '2fr');
  explorerSource.style.aspectRatio = scene.width + ' / ' + scene.height;
  sourceImage.width = scene.width;
  sourceImage.height = scene.height;
  sourceImage.alt = scene.name + ': select an object to explore its layers';
  renderObjectRegions();
  const firstObject = objects[scene.defaultObject] ? scene.defaultObject : Object.keys(objects)[0];
  if (firstObject) selectObject(firstObject);
  else {
    $('#explorer-selection').textContent = 'No objects available';
    $('#explorer-model-target').textContent = 'No objects available';
  }
  const incoming = new Image();
  incoming.onload = async () => {
    if (version !== sceneVersion) return;
    sourceImage.src = incoming.src;
    try { await sourceImage.decode(); } catch { unavailable(); return; }
    if (version !== sceneVersion) return;
    // Match the actual decoded bitmap; no fixed 1024px assumptions or letterbox hit areas.
    sourceImage.width = incoming.naturalWidth;
    sourceImage.height = incoming.naturalHeight;
    explorerSource.style.aspectRatio = incoming.naturalWidth + ' / ' + incoming.naturalHeight;
    sourceImage.hidden = false;
    sourceReady = true;
    explorerSource.removeAttribute('aria-busy');
    objectRegions.forEach((region) => { region.hidden = false; region.disabled = false; });
    dropTarget.disabled = !firstObject;
  };
  const unavailable = () => {
    if (version !== sceneVersion) return;
    sourceImage.hidden = true;
    explorerSource.removeAttribute('aria-busy');
    $('#explorer-empty').textContent = 'Scene preview unavailable.';
  };
  incoming.onerror = unavailable;
  incoming.src = scene.source;
}

explorerSource.addEventListener('pointermove', (event) => {
  if (explorerDrag || event.pointerType === 'touch') return;
  const key = objectAtPointer(event);
  if (key && key !== selectedObject) selectObject(key);
});
dropTarget.addEventListener('click', () => revealObject(selectedObject));
addEventListener('keydown', (event) => { if (event.key === 'Escape') finishExplorerDrag(null, true); });
addEventListener('blur', () => finishExplorerDrag(null, true));
if (sceneTabs) {
  sceneTabs.setAttribute('role', 'group');
  sceneTabs.setAttribute('aria-label', 'Choose an example scene');
  sceneTabs.replaceChildren(...explorerScenes.map((scene) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.scene = scene.id;
    button.textContent = scene.name;
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => selectScene(scene.id));
    return button;
  }));
  sceneTabs.addEventListener('keydown', (event) => {
    const buttons = [...sceneTabs.querySelectorAll('[data-scene]')];
    const index = buttons.indexOf(event.target);
    if (index < 0 || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1
      : (index + (event.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length;
    buttons[next].focus();
    selectScene(buttons[next].dataset.scene);
  });
}
// The sticker's state is declared later in this script. Initialize after that
// synchronous setup has completed so scene cancellation never enters its TDZ.
requestAnimationFrame(() => {
  if (explorerScenes.length) selectScene(explorerScenes[0].id);
  else dropTarget.disabled = true;
});

const modal = $('#lightbox');
$$('[data-lightbox]').forEach((button) => button.addEventListener('click', () => {
  $('#lightbox-image').src = button.dataset.lightbox; $('#lightbox-image').alt = button.dataset.title;
  $('#lightbox-title').textContent = button.dataset.title;
  modal.dataset.figureTheme = button.dataset.figureTheme || '';
  modal.showModal(); document.body.style.overflow = 'hidden';
}));
$('#lightbox-close').addEventListener('click', () => modal.close());
modal.addEventListener('close', () => { document.body.style.overflow = ''; });
modal.addEventListener('click', (e) => { if (e.target === modal) modal.close(); });

// The foreground is a movable overlay; it never participates in the map grid.
const foregroundSticker = $('#explorer-sticker');
const foregroundStage = $('.explorer-layer-stage');
let stickerPosition = null;
let stickerPointer = null;
let stickerFrame = 0;
let stickerResetQueued = false;

function updateStickerSize() {
  const object = currentScene?.objects[explorerResults.dataset.object];
  const box = object?.sticker?.box;
  if (!box || explorerResults.hidden) return;
  const stage = foregroundStage.getBoundingClientRect();
  // The background uses object-fit: cover. Keep exactly the same pixel scale.
  const scale = Math.max(stage.width / currentScene.width, stage.height / currentScene.height);
  foregroundSticker.style.width = (box[2] * scale) + 'px';
  foregroundSticker.style.height = (box[3] * scale) + 'px';
}

function stickerGeometry() {
  const panel = explorerResults.getBoundingClientRect();
  const grid = $('.explorer-output-grid').getBoundingClientRect();
  const width = foregroundSticker.offsetWidth;
  const height = foregroundSticker.offsetHeight;
  const labelNode = foregroundSticker.querySelector('span');
  const label = labelNode.offsetHeight + 4;
  const horizontalHalf = Math.max(width, labelNode.offsetWidth) / 2;
  return {
    originX: panel.left + explorerResults.clientLeft,
    originY: panel.top + explorerResults.clientTop,
    width: explorerResults.clientWidth,
    height: explorerResults.clientHeight,
    minX: horizontalHalf + 8,
    maxX: explorerResults.clientWidth - horizontalHalf - 8,
    minY: grid.top - panel.top - explorerResults.clientTop + height / 2 + 8,
    maxY: explorerResults.clientHeight - height / 2 - label - 8
  };
}

function placeSticker(x, y, moved = false) {
  const bounds = stickerGeometry();
  x = bounds.minX > bounds.maxX ? bounds.width / 2 : Math.max(bounds.minX, Math.min(bounds.maxX, x));
  y = bounds.minY > bounds.maxY ? (bounds.minY + bounds.maxY) / 2 : Math.max(bounds.minY, Math.min(bounds.maxY, y));
  foregroundSticker.style.left = x + 'px';
  foregroundSticker.style.top = y + 'px';
  stickerPosition = { x, y, moved, width: bounds.width, height: bounds.height };
}

function resetSticker() {
  if (explorerResults.hidden) return;
  updateStickerSize();
  const stage = foregroundStage.getBoundingClientRect();
  const bounds = stickerGeometry();
  placeSticker(stage.right - bounds.originX - 8, stage.bottom - bounds.originY - 8);
}

function queueStickerLayout(reset = false) {
  if (layerReveal) return;
  stickerResetQueued ||= reset;
  if (stickerFrame) return;
  stickerFrame = requestAnimationFrame(() => {
    stickerFrame = 0;
    const needsReset = stickerResetQueued;
    stickerResetQueued = false;
    if (explorerResults.hidden || layerReveal) return;
    updateStickerSize();
    if (needsReset || !stickerPosition?.moved) resetSticker();
    else {
      const bounds = stickerGeometry();
      placeSticker(stickerPosition.x * bounds.width / stickerPosition.width,
        stickerPosition.y * bounds.height / stickerPosition.height, true);
    }
  });
}

function endStickerDrag() {
  if (!stickerPointer) return;
  const pointer = stickerPointer;
  stickerPointer = null;
  foregroundSticker.classList.remove('is-dragging');
  if (foregroundSticker.hasPointerCapture(pointer.id)) foregroundSticker.releasePointerCapture(pointer.id);
}

foregroundSticker.addEventListener('pointerdown', (event) => {
  if (event.button !== 0 || stickerPointer || layerReveal) return;
  if (!stickerPosition) resetSticker();
  const bounds = stickerGeometry();
  stickerPointer = { id: event.pointerId,
    offsetX: event.clientX - bounds.originX - stickerPosition.x,
    offsetY: event.clientY - bounds.originY - stickerPosition.y };
  foregroundSticker.focus({ preventScroll: true });
  foregroundSticker.setPointerCapture(event.pointerId);
  foregroundSticker.classList.add('is-dragging');
  event.preventDefault();
});
foregroundSticker.addEventListener('pointermove', (event) => {
  if (!stickerPointer || event.pointerId !== stickerPointer.id) return;
  const bounds = stickerGeometry();
  placeSticker(event.clientX - bounds.originX - stickerPointer.offsetX,
    event.clientY - bounds.originY - stickerPointer.offsetY, true);
  event.preventDefault();
});
['pointerup', 'pointercancel', 'lostpointercapture'].forEach((name) => {
  foregroundSticker.addEventListener(name, (event) => {
    if (stickerPointer && event.pointerId === stickerPointer.id) endStickerDrag();
  });
});
foregroundSticker.addEventListener('dragstart', (event) => event.preventDefault());
foregroundSticker.addEventListener('dblclick', () => { endStickerDrag(); resetSticker(); });
foregroundSticker.addEventListener('keydown', (event) => {
  if (layerReveal) return;
  if (event.key === 'Escape' || event.key === 'Home') {
    endStickerDrag(); resetSticker(); event.preventDefault(); return;
  }
  const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  const direction = directions[event.key];
  if (!direction) return;
  if (!stickerPosition) resetSticker();
  const distance = event.shiftKey ? 40 : 10;
  placeSticker(stickerPosition.x + direction[0] * distance, stickerPosition.y + direction[1] * distance, true);
  event.preventDefault();
});
addEventListener('blur', endStickerDrag);
addEventListener('resize', () => {
  if (layerReveal) cancelLayerReveal(true);
});
new MutationObserver(() => { endStickerDrag(); queueStickerLayout(true); }).observe(explorerResults, { attributes: true, attributeFilter: ['data-object', 'data-scene', 'hidden'] });
const stickerResizeObserver = new ResizeObserver(() => queueStickerLayout());
stickerResizeObserver.observe(explorerResults);
stickerResizeObserver.observe(foregroundStage);
queueStickerLayout(true);

backgroundImage.addEventListener('load', () => queueStickerLayout());
$('#explorer-foreground').addEventListener('load', () => queueStickerLayout());
