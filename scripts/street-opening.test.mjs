import test from 'node:test';
import assert from 'node:assert/strict';
import { createStreetOpening } from '../src/street/opening.js';

function setup(t, { reduced=false, preview=false, flight }={}) {
  const previous = globalThis.window;
  globalThis.window = Object.assign(new EventTarget(), {
    matchMedia: () => ({ matches:reduced }),
    location: { reload: t.mock.fn() },
  });
  t.after(() => {
    if (previous===undefined) delete globalThis.window;
    else globalThis.window = previous;
  });
  const bar = { setAttribute(name,value) { this[name] = value; } };
  const status = { nextElementSibling:{} };
  const button = { hidden:true };
  const nodes = { '[role="progressbar"]':bar, '[role="status"]':status, button };
  const fade = { cancel:t.mock.fn() };
  const element = {
    hidden:false, dataset:{flight}, style:{setProperty(name,value) { this[name] = value; }},
    querySelector: selector => nodes[selector], animate:t.mock.fn(()=>fade),
  };
  const root = { inert:true };
  const opening = createStreetOpening(element,root,preview);
  return {opening,root,element,bar,status,button,fade,reveal:t.mock.fn()};
}

test('asset remounts never reverse the car and the scene unlocks only after the fade', t=>{
  const {opening,root,element,bar,status,fade,reveal} = setup(t);
  for (const value of [9,45,45,36]) opening.update(value);
  assert.equal(bar['aria-valuenow'],45);
  assert.equal(status.nextElementSibling.textContent,'45%');
  assert.equal(element.style['--progress'],.45);
  opening.complete(reveal);
  opening.complete(reveal);
  assert.equal(bar['aria-valuenow'],100);
  assert.equal(element.animate.mock.callCount(),1);
  assert.equal(root.inert,true);
  assert.equal(reveal.mock.callCount(),0);
  fade.onfinish();
  assert.equal(element.hidden,true);
  assert.equal(root.inert,false);
  assert.equal(reveal.mock.callCount(),1);
  window.dispatchEvent(new Event('house-asset-error'));
  assert.equal(opening.closed,true);
});

test('a failed asset cancels a pending reveal and offers a working retry', t=>{
  const {opening,root,element,fade,button,reveal} = setup(t);
  opening.complete(reveal);
  window.dispatchEvent(new Event('house-asset-error'));
  assert.equal(fade.cancel.mock.callCount(),1);
  fade.onfinish();
  assert.equal(reveal.mock.callCount(),0);
  assert.equal(element.hidden,false);
  assert.equal(root.inert,true);
  assert.equal(button.hidden,false);
  button.onclick();
  assert.equal(window.location.reload.mock.callCount(),1);
});

test('reduced motion enters immediately without a fade', t=>{
  const run = setup(t,{reduced:true});
  run.opening.complete(run.reveal);
  assert.equal(run.opening.closed,true);
  assert.equal(run.element.animate.mock.callCount(),0);
});

test('only explicit previews wait for an enter button', t=>{
  const preview = setup(t,{reduced:true,preview:true});
  preview.opening.complete(preview.reveal);
  assert.equal(preview.opening.closed,false);
  assert.equal(preview.button.hidden,false);
  preview.button.onclick();
  assert.equal(preview.opening.closed,true);
});

test('flight links name their destination through preview, readiness and error recovery',t=>{
  const {opening,button,status}=setup(t,{preview:true,flight:'Meridian'});
  opening.complete(()=>{});
  assert.equal(status.textContent,'Flight systems ready');
  assert.equal(button.textContent,'Enter Meridian');
  opening.fail();
  assert.equal(status.textContent,'Meridian couldn’t load.');
  assert.equal(button.textContent,'Try again');
});
