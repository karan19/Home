// Water sounds use the street's existing Web Audio bus. Precompute a
// short bank of splashes and a low, filtered underwater wash on entry.
export function swimSound(context) {
  const rate=24000;
  function clip(seconds,fill) {
    const buffer=context.createBuffer(2,Math.round(seconds*rate),rate);
    for (let i=0;i<2;i++) fill(buffer.getChannelData(i),i);
    return buffer;
  }
  function channel() {
    const gain=context.createGain();
    gain.gain.value=0;
    gain.connect(context.destination);
    return gain;
  }
  function play(buffer,bus,speed,loop=false) {
    const source=context.createBufferSource();
    source.buffer=buffer;
    source.loop=loop;
    source.playbackRate.value=speed;
    source.connect(bus);
    source.start();
  }
  function impact(size,side) {
    return clip(.56*size,(data,i)=>{
      let low=0,high=0,bloom=0;
      const balance=i===side?.78:.48;
      for(let j=0;j<data.length;j++) {
        const u=j/data.length;
        const noise=2*Math.random()-1;
        low+=.056*(noise-low);
        high+=.41*(noise-high);
        bloom=Math.random()<.0026?Math.random():.988*bloom;
        const foam=(1-Math.exp(-80*u))*Math.exp(-5*u);
        const slap=Math.exp(-((u-.079)**2)/.0034);
        const swish=foam*(.61+.38*Math.sin(u*16+1)+bloom);
        data[j]=balance*((1.37*low+.33*high)*swish+slap*.57*low)*(1-u);
      }
    });
  }
  const wash=clip(4,data=>{
    let current=0,deep=0,amplitude=0,phase=0,pitch=0;
    for(let j=0;j<data.length;j++) {
      current+=.061*(2*Math.random()-1-current);
      deep+=.036*(current-deep);
      // A randomly spaced train of rising air bubbles.
      if(Math.random()<.00083) {amplitude=Math.random()*.07;pitch=.072+Math.random()*.276;phase=0;}
      phase+=pitch;
      pitch*=1.00035;
      amplitude*=.996;
      data[j]=(1.55*deep+.106*current+amplitude*Math.sin(phase))*Math.min(1,j/210,(data.length-1-j)/210);
    }
  });
  const strokes=[impact(1,0),impact(1.12,1)], entry=impact(2,0);
  const surface=channel(),below=channel();
  play(wash,below,.85,true);
  let previous,beat,wasUnder=false,wet=false;
  return (w,volume)=>{
    const now=context.currentTime;
    const under=!!w && w.depth>.31;
    const water=!!w && w.drop<-.06;
    if (under!==wasUnder || volume!==previous) {
      below.gain.setTargetAtTime(under?volume*.99:0,now,.115);
      previous=volume;
    }
    if (water && !wet || wasUnder!==under && w) {
      surface.gain.setTargetAtTime(volume*1.4,now,.02);
      play(entry,surface,under?.71:.87);
    }
    if (water && !under && beat!=null && beat!==Math.floor(2*(w.stroke+.041))) {
      const side=Math.floor(2*(w.stroke+.041))%2;
      const strength=Math.min(1.46,.38+1.08*w.effort);
      surface.gain.setTargetAtTime(volume*strength,now,.034);
      play(strokes[side],surface,.84+.19*strength);
    }
    if (!w || !volume) surface.gain.setTargetAtTime(0,now,.035);
    beat=w?Math.floor(2*(w.stroke+.041)):null;
    wasUnder=under;
    wet=water;
  };
}
