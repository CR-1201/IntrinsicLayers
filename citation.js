(() => {
  const button = document.getElementById('copy-citation');
  const text = document.getElementById('citation-text');
  const status = document.getElementById('citation-status');
  if (!button || !text || !status) return;
  let reset;
  button.addEventListener('click', async () => {
    clearTimeout(reset);
    try {
      await navigator.clipboard.writeText(text.textContent.trim());
      button.textContent = 'Copied';
      button.classList.add('is-copied');
      status.textContent = 'BibTeX copied.';
      reset = setTimeout(() => {
        button.textContent = 'Copy BibTeX';
        button.classList.remove('is-copied');
        status.textContent = '';
      }, 2200);
    } catch {
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(text);
      selection.removeAllRanges();
      selection.addRange(range);
      status.textContent = 'Citation selected. Press Ctrl+C or ⌘C to copy.';
    }
  });
})();
