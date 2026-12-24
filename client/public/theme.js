// Runs before first paint so the page never flashes the wrong theme.
try {
  var t = localStorage.getItem('iq:theme');
  if (t === 'system') t = matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  if (t === 'light') document.documentElement.dataset.theme = 'light';
} catch (e) {
  // Storage can be blocked; the dark theme is already in the markup.
}
