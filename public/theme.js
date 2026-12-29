// Runs before the first paint, so a chosen theme never flashes the other one.
try {
  document.documentElement.dataset.theme = JSON.parse(localStorage.getItem('learn-app:ui')).theme
} catch {}
