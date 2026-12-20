// Operate on the shooter's private geometry after personalization. The same
// skeleton drives both views, including the shoulders, elbows, knees and toes.
export function prepareFirstPerson({geometry,material},keeper=false){
  const indices=geometry.index.array, position=geometry.attributes.position;
  const body=[];
  for(let k=0;k<indices.length;k+=3){
    const a=indices[k],b=indices[k+1],c=indices[k+2];
    if(keeper && Math.min(...[a,b,c].map(i=>Math.abs(position.getX(i))))<.19) continue;
    if(Math.max(position.getY(a),position.getY(b),position.getY(c))<1.475)
      body.push(a,b,c);
  }
  geometry.setIndex(body);
  if(keeper){
    // The glove comes within a forearm of the lens. Tuck only the shoulder
    // seam out of view, leaving the palm on the simulated ball trajectory.
    material.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        mvPosition.z += .24 * (1.0 - smoothstep(.20,.33,abs(position.x)));
        gl_Position = projectionMatrix * mvPosition;
      `);
    };
    return;
  }

  // Reserve space for the lens when leaning and jumping. Ease the chest
  // behind the eye in view space without moving the boots off the ball.
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      float torso = smoothstep(0.59, 1.35, position.y);
      float shoulder = 1.0 - smoothstep(0.20, 0.43, abs(position.x));
      mvPosition.z += torso * mix(0.14, 0.46, shoulder);
      gl_Position = projectionMatrix * mvPosition;
    `);
  };
}
