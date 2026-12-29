import { useEffect, useMemo } from 'react';
import { MeshStandardMaterial, Vector3 } from 'three';

export function useStairWood(color, roughness, railFoot, dayMode) {
  const wood = useMemo(() => {
    const material = new MeshStandardMaterial({ color, roughness });
    if (dayMode) return material;

    // Approximate warm light scattered around the foot of the rail. Fade it
    // into the overhead light and keep the risers darker than the tread tops.
    material.onBeforeCompile = shader => {
      shader.uniforms.railFoot = { value: new Vector3(...railFoot) };
      shader.fragmentShader = 'uniform vec3 railFoot;\n' + shader.fragmentShader.replace(
        '#include <lights_fragment_maps>', `
        #include <lights_fragment_maps>
        vec3 offsetFromRail = cameraPosition - vViewPosition * mat3(viewMatrix) - railFoot;
        float along = 1. - smoothstep(.15, 3., length(offsetFromRail.yz));
        float across = 1. / (1. + .6 * offsetFromRail.x * offsetFromRail.x);
        float up = inverseTransformDirection(geometryNormal, viewMatrix).y;
        irradiance += vec3(1., .68, .4) * along * across * (1.22 + .72 * up);
      `);
    };
    return material;
  }, [color, roughness, railFoot, dayMode]);
  useEffect(() => () => wood.dispose(), [wood]);
  return wood;
}
