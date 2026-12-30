// One HTML overlay spans the initial document, React.lazy and the first
// painted WebGL frame. The other scenes keep their own loading screens.
export function createStreetOpening(element, root, preview = false) {
  const track = element.querySelector('[role="progressbar"]');
  const caption = element.querySelector('[role="status"]');
  const percent = caption.nextElementSibling;
  const button = element.querySelector('button');
  const flight=element.dataset.flight;
  let state = element.hidden ? 'closed' : 'loading';
  let progress = 0;
  let fade;

  function update(value) {
    if (state !== 'loading' || value <= progress) return;
    progress = value;
    element.style.setProperty('--progress',value/100);
    track.setAttribute('aria-valuenow',value);
    percent.textContent = value+'%';
  }

  function fail() {
    if (state === 'closed' || state === 'failed') return;
    state = 'failed';
    fade?.cancel();
    element.dataset.error = '';
    caption.textContent = (flight||'Street 19')+' couldn’t load.';
    button.textContent = 'Try again';
    button.hidden = false;
    button.onclick = () => window.location.reload();
  }

  function complete(onReveal) {
    if (state !== 'loading') return;
    update(100);
    state = 'ready';
    caption.textContent = flight ? 'Flight systems ready' : 'Welcome to the neighborhood';
    function reveal() {
      if (state !== 'ready') return;
      state = 'leaving';
      button.hidden = true;
      function close() {
        if (state !== 'leaving') return;
        state = 'closed';
        window.removeEventListener('house-asset-error',fail);
        element.hidden = true;
        button.onclick = null;
        root.inert = false;
        onReveal(true);
      }
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return close();
      fade = element.animate([{opacity:1},{opacity:0}],{duration:460,easing:'ease-in-out'});
      fade.onfinish = close;
    }
    if (!preview) return reveal();
    button.textContent = 'Enter '+(flight||'Street 19');
    button.hidden = false;
    button.onclick = reveal;
  }

  if (state === 'loading') window.addEventListener('house-asset-error',fail);
  return {update, complete, fail, get closed() { return state === 'closed'; }};
}
