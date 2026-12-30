// Use the server's time remaining. The server always checks the date again.
const remaining=Number(document.body.dataset.delay);
const start=performance.now();
const wallClock=Date.now();
let timer;
function checkTime() {
  clearTimeout(timer);
  // On some phones the monotonic clock stops while the device sleeps.
  const elapsed=Math.max(performance.now()-start,Date.now()-wallClock);
  const delay=remaining-elapsed;
  if(delay<=0) location.reload();
  else timer=setTimeout(checkTime,Math.min(2147483647,delay+250));
}
checkTime();
document.addEventListener('visibilitychange',()=>{ if(!document.hidden) checkTime(); });
window.addEventListener('pageshow',event=>{ if(event.persisted) checkTime(); });
