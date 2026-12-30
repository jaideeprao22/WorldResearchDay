// Use the server's time remaining so an incorrect phone clock cannot open the site early.
let remaining = Number(document.body.dataset.delay);
const started = performance.now();
function checkTime() {
  const delay = remaining - (performance.now() - started);
  if (delay <= 0) location.reload();
  else setTimeout(checkTime, Math.min(2147483647, delay + 250));
}
checkTime();
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && performance.now() - started >= remaining) location.reload();
});
