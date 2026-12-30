import { Box3, Frustum, Matrix4, Vector3 } from 'three';

// The directional map stays in the same world coordinates when the viewer
// moves. Clear and redraw just the texels covered by BOTH poses, so the old
// silhouette disappears and the background behind it is restored.
export function createStreetShadowCache(shadow, model) {
  const bounds = new Box3(), clip = new Matrix4(), frustum = new Frustum();
  const low = new Vector3(), high = new Vector3(), position = new Vector3();
  const deliveries = ['Flying_Letter', 'Rolled_Newspaper']
    .map(name => model.getObjectByName(name)).filter(Boolean)
    .map(node => ({ node, last: new Vector3(), visible: false }));
  let previous, lastRun, region;
  const auto = shadow.autoUpdate;
  const getFrustum = shadow.getFrustum;
  shadow.autoUpdate = false;
  shadow.needsUpdate = true;

  function include(motion) {
    const { x, y, z, activityTime } = motion;
    // At a station also cover the pulled-out chair, weights or the barista
    // on the other side of the counter. The resident faces +Z or -Z there.
    if (motion.angle != null) {
      // The head can be to either side or below the feet on the loop.
      bounds.expandByPoint(low.set(x-2.2,y-2.2,z-1));
      bounds.expandByPoint(high.set(x+2.2,y+2.2,z+1));
      return;
    }
    const reach = activityTime == null ? 1 : 2.55;
    bounds.expandByPoint(low.set(x - 1, y - .2, z - reach));
    bounds.expandByPoint(high.set(x + 1, y + 2.1, z + 1.1));
  }

  function resetRegion() {
    if (!region) return;
    region.scissorTest = false;
    region.scissor.set(0, 0, region.width, region.height);
    region = null;
    shadow.getFrustum = getFrustum;
  }

  function redrawRegion() {
    const { width, height } = shadow.map;
    // shadow.matrix takes world points to [0,1] in the light's view.
    bounds.applyMatrix4(shadow.matrix);
    const x = Math.max(0, Math.floor(bounds.min.x * width) - 2);
    const y = Math.max(0, Math.floor(bounds.min.y * height) - 2);
    const w = Math.min(width, Math.ceil(bounds.max.x * width) + 2) - x;
    const h = Math.min(height, Math.ceil(bounds.max.y * height) + 2) - y;
    if (w <= 0 || h <= 0) return;
    clip.set(
      2 * width / w, 0, 0, -1 - 2 * x / w,
      0, 2 * height / h, 0, -1 - 2 * y / h,
      0, 0, 2, -1,
      0, 0, 0, 1,
    ).multiply(shadow.matrix);
    frustum.setFromProjectionMatrix(clip);
    region = shadow.map;
    region.scissor.set(x, y, w, h);
    region.scissorTest = true;
    // Three r180 binds the target (copying its scissor into GPU state),
    // clears it, then asks the light for the caster frustum. Limit those
    // draws too, leaving the actual shadow camera and sampling matrix intact.
    shadow.getFrustum = () => {
      resetRegion();
      return frustum;
    };
    shadow.needsUpdate = true;
  }

  function update(run) {
    resetRegion();
    const motion = run?.motion;
    const full = shadow.needsUpdate || !shadow.map || lastRun !== run;
    bounds.makeEmpty();
    if (motion && previous && motion.t !== previous.t) {
      include(previous);
      include(motion);
    }
    previous = motion;
    lastRun = run;
    for (const parcel of deliveries) {
      const { node, last, visible } = parcel;
      if (node.visible) node.getWorldPosition(position);
      if (node.visible !== visible || (visible && !last.equals(position))) {
        if (visible) bounds.expandByPoint(last);
        if (node.visible) bounds.expandByPoint(last.copy(position));
        bounds.expandByScalar(.4);
        parcel.visible = node.visible;
      }
    }
    if (full) shadow.needsUpdate = true;
    else if (!bounds.isEmpty()) redrawRegion();
  }

  return { shadow, model, update, dispose() {
    resetRegion();
    shadow.autoUpdate = auto;
    shadow.needsUpdate = true;
  } };
}
