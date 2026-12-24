// Keep one non-pointer activation across a Display screen change. Handle
// both key/click echoes and a second complete press with repeat=false.
export const displayHost = isDisplayHost();
function isDisplayHost() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return;
  const ua = navigator.userAgent;
  const square =
    (window.innerWidth === 600 && window.innerHeight === 600) ||
    (window.screen?.width === 600 && window.screen?.height === 600);
  const display =
    /Greatwhite|MRBD|Ray.?Ban Display/i.test(ua) || (square && !/Windows NT|Macintosh|X11|CrOS/i.test(ua));
  return display;
}

(function filterDisplaySelect() {
  if (!displayHost) return;

  // Use an anchored interval: rejected events never extend it. A separate
  // directional gesture or physical pointer starts a new action immediately.
  // A single physical pinch produced two fresh Enter presses 456 ms apart.
  // Restrict the longer interval to echoes of keyboard selects on this device.
  const enterPairMs = 650;
  const clickPairMs = 380;
  let last = null;
  let pointer = false;
  function reset() {
    last = null;
    pointer = false;
  }
  function select(e) {
    const key = e.type === 'keydown';
    if (
      (key && e.key !== 'Enter' && e.key !== ' ') ||
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      e.isComposing ||
      e.target?.isContentEditable ||
      e.target?.matches?.('input, textarea, select')
    ) {
      if (key && /^(Arrow|Escape|Backspace|Tab|GoBack|BrowserBack)/.test(e.key)) reset();
      return;
    }
    // The synchronous .click() inside the key handler IS the requested action.
    if (!key && last?.event.eventPhase) {
      last.handled = true;
      return;
    }
    if (!key && pointer && e.detail > 0) {
      reset();
      return;
    }
    pointer = false;
    // Let a native button's default click complete an unhandled Enter.
    if (!key && last?.event.type === 'keydown' && !last.event.defaultPrevented && !last.handled) {
      last.handled = true;
      return;
    }
    const now = performance.now();
    const elapsed = last ? now - last.start : Infinity;
    const keyPair = last?.event.type === 'keydown';
    const duplicate =
      e.repeat ||
      elapsed < (keyPair ? enterPairMs : clickPairMs) ||
      (!key && last?.released != null && now - last.released < 260);
    if (duplicate) {
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    last = { event: e, start: now, released: null, handled: false };
  }
  window.addEventListener('keydown', select, true);
  window.addEventListener('click', select, true);
  window.addEventListener(
    'keyup',
    (e) => {
      if (last?.event.type === 'keydown' && last.event.key === e.key && last.released === null)
        last.released = performance.now();
    },
    true,
  );
  window.addEventListener(
    'pointerdown',
    (e) => {
      pointer = !!e.pointerType && (e.clientX !== 0 || e.clientY !== 0);
    },
    true,
  );
  window.addEventListener('blur', reset);
  document.addEventListener('visibilitychange', reset);
})();
