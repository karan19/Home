// The wall menu, shelf labels and 3D stock all use the same order.
export const bakery = [
  { id:'croissant_b01', label:'Butter croissant', price:4, scale:1.46, yaw:1.57 },
  { id:'donut_a01', label:'Chocolate donut', price:4, scale:1.74, yaw:.36 },
  { id:'bagel_e01', label:'Sesame bagel', price:3, scale:1.69, yaw:-.4 },
  { id:'cake_h01', label:'Mocha cake', price:6, scale:1.64, yaw:0 },
  { id:'cake_e01', label:'Strawberry cake', price:6, scale:1.67, yaw:-.4 },
  { id:'cake_g01', label:'Cookies & cream', price:5, scale:1.76, yaw:.1 },
];

export const cafeCasePosition = [1.94,1.0745,-1.46];

// Dimensions in metres, relative to the centre of the countertop footprint.
// Keep the serving sizes natural in the shallower, single-tier office case.
export function displayLayout(compact) {
  const width = compact ? .94 : 1.76, depth = compact ? .43 : .68;
  const bays = (width-.1)/3;
  const servings = compact
    ? [[-.012,-.081,.19],[.012,.081,-.10]]
    : [[.008,-.111,.26],[-.118,.094,-.14],[.115,.119,.045]];
  const trays = bakery.slice(0,compact ? 3 : 6).map(({id,scale,yaw},i) => {
    const x = (i%3-1)*bays, y = i<3 ? .092 : .394;
    const items = servings.map(([dx,z,turn],j) => {
      const s = scale * (compact ? .75 : 1) * (j===1 ? .97 : 1);
      return [x+dx,y,z,s,s,s,'#fff',yaw+turn];
    });
    return {id,x,y,items};
  });
  return {width,depth,height:compact ? .37 : .73, trayWidth:bays-.048,trayDepth:depth-.09,trays};
}
