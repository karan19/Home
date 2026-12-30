// A direct flight link should not decode the furniture, cars and trees
// while the player is approaching the station or jumping on the Moon.
// Start loading on course selection, or well above the 226 m handoff if
// they choose to fly back manually. Keep everything mounted thereafter.
export function approachingHome(flight) {
  return !flight || flight.zone==='home' || flight.route?.destination==='home' ||
    flight.homeHeight<462 || (flight.earthAssets===2 && !flight.earthAvailable);
}

// Exclude only surface drawables beyond the atmosphere. Groups, daylight,
// the sky and all shader light counts stay stable while crossing the
// transition. Preserve picking layers and restore only what we changed.
export function surfaceVisibility() {
  const suspended=new Set();
  function mute(node) {
    if(node.userData.flightRoot) return;
    if((node.isMesh || node.isSprite || node.isLine || node.isPoints) && node.layers.isEnabled(0)) {
      suspended.add(node);
      node.layers.disable(0);
    }
    for(const child of node.children) mute(child);
  }
  function restore() {
    for(const node of suspended) node.layers.enable(0);
    suspended.clear();
  }
  return {mute,restore};
}
