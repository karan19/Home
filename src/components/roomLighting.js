import { Matrix4 } from 'three';
import { BACK, EAST, FRONT, WEST } from '../config/footprint.js';
import { ROOF } from '../config/loft.js';

// Approximate each downlight's pool on the timber floor as a broad diffuse
// reflector. Reuse the renderer's lights so layout edits move the bounce too.
// Only the interior faces of the shell need this pass.
export function roomLighting(shader, frame) {
  shader.uniforms??={};
  shader.uniforms.worldToRoom=frame?.value?.isMatrix4 ? frame : {value:new Matrix4()};
  shader.fragmentShader = 'uniform mat4 worldToRoom;\n'+shader.fragmentShader.replace('#include <lights_fragment_maps>', `
    #include <lights_fragment_maps>
    vec3 worldPoint = cameraPosition - vViewPosition * mat3(viewMatrix);
    vec3 roomPoint = (worldToRoom * vec4(worldPoint, 1.)).xyz;
    // The geometric normal remains level when the wood has fine relief.
    vec3 roomNormal = normalize(mat3(worldToRoom)*inverseTransformDirection(nonPerturbedNormal, viewMatrix));
    float backGap = roomPoint.z - ${BACK + .25};
    float sideGap = ${EAST - .25} - roomPoint.x;
    float roofY = ${(ROOF.position[1] - ROOF.size[1] / 2).toFixed(3)};
    bool wall = (backGap < .001 && roomNormal.z > .99) || (sideGap < .001 && roomNormal.x < -.99);
    bool slab = abs(roomNormal.y) > .99;
    if ((wall || slab) && roomPoint.y >= .099 && roomPoint.y <= roofY + .001 &&
        backGap >= -.001 && sideGap >= -.001) {
      float floorY = roomPoint.y < 2.85 ? .1 : (roomPoint.y < 5.85 ? 3. : 6.);
      float ceilingY = floorY < 1. ? 2.7 : (floorY < 4. ? 5.7 : roofY);
      float height = roomPoint.y - floorY;
      #if NUM_SPOT_LIGHTS > 0
        float opening = min(roomPoint.x - (${WEST}), ${FRONT.toFixed(3)} - roomPoint.z);
        float bounce = (wall ? .72 : .38) * smoothstep(-.25, .85, opening);
        for (int i = 0; i < NUM_SPOT_LIGHTS; ++i) {
          vec3 delta = mat3(worldToRoom)*((spotLights[i].position + vViewPosition) * mat3(viewMatrix));
          if (abs(roomPoint.y + delta.y - ceilingY) > .1) continue;
          vec3 toPool = vec3(delta.x, -height, delta.z);
          float inverseDistance = inversesqrt(dot(toPool, toPool) + 4.);
          float facing = max(dot(roomNormal, toPool) * inverseDistance, 0.);
          irradiance += spotLights[i].color * vec3(1., .86, .72)
                      * bounce * facing * inverseDistance * inverseDistance;
        }
      #endif
      // Reduce skylight and bounce at junctions, excluding the surface itself.
      float gap = min(backGap + abs(roomNormal.z), sideGap + abs(roomNormal.x));
      gap = min(gap, min(height, ceilingY - roomPoint.y) + abs(roomNormal.y));
      irradiance *= 1. - .52 * exp(-5. * max(gap, 0.));
    }
  `);
}
