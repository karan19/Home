// The shared quality setting describes the cost of moving frames.
// Inspecting a room on a Retina screen should not inherit a previous
// slow walk's pixel ratio. Limit the cost of a single stationary frame.
export function displayScale({width,height,native,quality,automatic,moving,flight=false,motionLimit=Infinity}) {
  const device=Math.max(1,native||1);
  const limited=quality.dpr<=1 && !automatic;
  if(limited) return 1;
  const high=automatic || quality.dpr>=1.5;
  const resting=high ? Math.min(2,Math.max(1.4,device)) : Math.min(1.45,device);
  const active=Math.min(device,quality.dpr,automatic ? motionLimit : Infinity);
  const cap=moving?2700000:flight?3200000:4400000;
  const budget=Math.sqrt(cap/Math.max(1,width*height));
  return Math.max(1,Math.floor(20*Math.min(moving?active:resting,budget))/20);
}

// Changing shadow resolution reallocates the map. First try a smaller
// moving image for this walk alone, and retain the full map and sharp
// resting view. Ignore the first resize and one hitch per sample window.
export function walkingPixelLimit() {
  let limit=Infinity, elapsed=0, frames=0, peak=0, settle=.22;
  function reset() {
    elapsed=frames=peak=0;
    settle=.22;
  }
  return (dt,moved,ratio)=>{
    if(!moved || !(dt>0) || dt>.25) { reset(); return limit; }
    if(settle>0) { settle-=dt; return limit; }
    elapsed+=dt;
    peak=Math.max(peak,dt);
    frames++;
    if(elapsed<.72 || frames<12) return limit;
    const fps=(frames-1)/(elapsed-peak);
    if(fps<58 && ratio>1) {
      const step=fps<50 ? .5 : fps<55 ? .35 : .2;
      limit=Math.max(1,Math.min(limit,Math.round((ratio-step)*20)/20));
    }
    reset();
    return limit;
  };
}
