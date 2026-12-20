# World Cup replay motion

The [CMU Graphics Lab motion capture database](https://mocap.cs.cmu.edu/) supplied the run (02_03) and right-foot football kick (10_01). Collection was supported by NSF grant 0196217. The [cgspeed BVH conversion](https://github.com/una-dinosauria/cmu-mocap) is the input to the retargeting script. These are generic performers.

To regenerate the compact rotation tracks from the two BVHs, run the following from the repository root.

```sh
node scripts/bake-football-mocap.mjs /path/to/02_03.bvh /path/to/10_01.bvh
```

Each row holds 11 local quaternions in XYZW order scaled by 10,000. The torso is followed by the right and left arm, forearm, thigh, shin and ankle. Samples are 1/60 second apart. Run frames 52–150 close into one stride. Kick frame 600 is the strike. The player rig mirrors it for left-foot finishes. Planted feet and the impact frame follow the existing contact solver.

The keeper track comes from the supplied WorldCupFinal behind-goal replay. MediaPipe Pose estimated landmarks from 168.60 s plus frames 24–82 at 50 fps. A rotated crop kept the keeper upright during estimation. After undoing crop rotation for torso lean, the track stores lean, two knee bends and two shoulder angles in radians at 25 Hz, smoothed over adjacent samples. The paired bends are sorted by angle because the net and overlapping limbs cause left/right swaps. Only the visible push and flight are captured. Glove targeting, depth and ground recovery are solved on the rig.

## Broadcast highlights

The optional local clips use the same source. Opening ceremony 0–26 s, low save 229–243 s, stoppage-time save 515–535 s, trophy lift 694–715.8 s. They load separately from the 3D replay.
