// A small set of solid bounds in a room's own axes. Floors and trim
// are below the walker's shins. Ignore shelves entirely above the head.
export function solid(x,z,width,depth,height,base=0) {
  return [x-width/2,base,z-depth/2,x+width/2,base+height,z+depth/2];
}

export function blocked(boxes,x,y,z,radius=.245) {
  for (const [left,bottom,near,right,top,far] of boxes) {
    if (top<=y+.13 || bottom>y+1.78) continue;
    const dx=Math.max(0,left-x,x-right), dz=Math.max(0,near-z,z-far);
    if (dx*dx+dz*dz<radius*radius) return true;
  }
  return false;
}

// A thin ray can flicker through the gaps between treads or railings.
// Use the distance to the nearest box along the camera line instead.
// Allow a longer boom for near misses, continuously, and keep a 23 cm
// margin in front of a direct hit. Vertical clearance is a little softer.
const gap=new Float64Array(7),slope=new Float64Array(7);
export function clearance(boxes,x,y,z,yaw,pitch,reach) {
  const scale=Math.max(1,reach/4.25);
  const horizontal=13*scale,vertical=7*scale;
  slope[0]=1;
  slope[1]=1+horizontal*Math.cos(yaw);slope[2]=2-slope[1];
  slope[3]=1-vertical*Math.tan(pitch);slope[4]=2-slope[3];
  slope[5]=1+horizontal*Math.sin(yaw);slope[6]=2-slope[5];
  for(const [left,bottom,near,right,top,far] of boxes) {
    if (x<left-reach-1 || x>right+reach+1 || z<near-reach-1 || z>far+reach+1) continue;
    gap[1]=horizontal*(left-x);gap[2]=horizontal*(x-right);
    gap[3]=vertical*(bottom-y);gap[4]=vertical*(y-top);
    gap[5]=horizontal*(near-z);gap[6]=horizontal*(z-far);
    // At distance t the cost is t + the largest positive face gap.
    // Each bound is linear in t. Its minimum over t >= 0 occurs at
    // the origin or where a falling bound meets a rising one.
    let bound=0;
    for(let i=0;i<7 && bound<reach+.23;i++) {
      if(slope[i]<0) continue;
      // A wall in front of the resident recedes along the camera ray.
      // Fade out that influence over the first 12 cm of the boom so
      // approaching a window doesn't pull the camera in from behind.
      const receding=i===1 || i===2 || i===5 || i===6;
      const relief=receding ? Math.max(0,Math.min((slope[i]-1)*.12,gap[i]*.53)) : 0;
      bound=Math.max(bound,gap[i]+relief);
      for(let j=1;j<7;j++) {
        if(slope[j]>=0 || gap[j]<=bound) continue;
        const t=(gap[j]-gap[i])/(slope[i]-slope[j]);
        bound=Math.max(bound,gap[i]+slope[i]*t);
      }
    }
    reach=Math.min(reach,Math.max(.06,bound-.23));
  }
  return reach;
}
