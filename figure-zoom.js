const figureDialog = document.querySelector('#lightbox');
const fullImage = document.querySelector('#lightbox-image');
const viewport = fullImage.parentElement;
const zoom = document.querySelector('#lightbox-zoom');
function resetZoom() {
  fullImage.classList.remove('large');
  fullImage.dataset.zoomable = '';
  zoom.setAttribute('aria-pressed', 'false');
  zoom.textContent = 'Zoom in';
  viewport.scrollTo(0, 0);
}
function toggleZoom(relativeX, relativeY) {
  if (fullImage.classList.contains('large')) {
    resetZoom();
    return;
  }
  fullImage.classList.add('large');
  zoom.setAttribute('aria-pressed', 'true');
  zoom.textContent = 'Fit figure';
  viewport.scrollTo(relativeX * fullImage.clientWidth - viewport.clientWidth / 2,
                  relativeY * fullImage.clientHeight - viewport.clientHeight / 2);
}
zoom.addEventListener('click', () => toggleZoom(.5, .5));
fullImage.addEventListener('click', (event) => {
  const rect = fullImage.getBoundingClientRect();
  toggleZoom((event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height);
});
figureDialog.addEventListener('close', resetZoom);
resetZoom();
