import { surfaceLibrary, surfaceUniforms } from '../shared/surfaceLibrary.js';

// Finishes for the room linings that used to be drawn into one canvas
// per wall. Distances, grout and grain are in metres at every aspect.
export const roomFinishes=new Set(['oakBoards','glazedTile','stoneFlags','clayBrick','quartz','gymMat','turf','solarGlass','cushion']);

const joints=`
  vec2 units=measure/tile;
  vec2 filterSize=clamp(fwidth(measure)*.48,vec2(.00019),vec2(.06));
  units.x+=mod(floor(units.y),rows)/rows;
  vec2 cell=floor(units);
  float toneRoom=fract(52.982*fract(dot(cell,vec2(.06711,.00584))));
  vec2 localRoom=fract(units)-.5;
  vec2 inset=(.5-abs(localRoom))*tile;
  vec2 cut=(1.-smoothstep(grout-filterSize,grout+filterSize,inset))*grout/max(vec2(grout),filterSize);
  float seamRoom=max(cut.x,cut.y);
  vec2 roundRoom=1.-smoothstep(vec2(grout),vec2(grout+radiusRoom)+filterSize,inset);
  roundRoom*=sign(localRoom)*radiusRoom/max(vec2(radiusRoom),filterSize);
`;

const recipes={
  cushion:`
    // A washed-linen shell with two woven bands near the side seams.
    // Work in cushion space so the weave follows a tilted, plumped face.
    vec2 stRoom=roomSurface.xy;
    float aaCloth=max(.0005,fwidth(stRoom.x)*.58);
    float bandRoom=abs(abs(stRoom.x)-.349);
    float stripeRoom=1.-smoothstep(.018-aaCloth,.018+aaCloth,bandRoom);
    float threadRoom=1.-smoothstep(.003-aaCloth,.003+aaCloth,abs(bandRoom-.034));
    vec4 clothRoom=materialAt(3.,stRoom*vec2(1.71,1.52));
    vec4 weaveRoom=materialAt(3.,stRoom.yx*vec2(4.02,3.79));
    float stitchRoom=(.49*stripeRoom+.79*threadRoom*min(.003/aaCloth,1.))*smoothstep(.03,.15,abs(roomSurface.z));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.82,.747,.565),stitchRoom);
    diffuseColor.rgb*=max(.35,1.+1.37*clothRoom.b+.49*weaveRoom.b)*(.652+.348*smoothstep(-.494,-.207,stRoom.y));
    reliefRoom=clothRoom.rg+weaveRoom.gr*.48;
  `,
  solarGlass:`
    // Six by nine cells under one sheet of low-iron glass. Thin busbars
    // converge to their mean coverage as the camera backs away.
    vec2 tile=vec2(2.078,2.89)/vec2(6.,9.);
    float rows=1.,grout=.0031,radiusRoom=.001;
    ${joints}
    float bevelCell=.015-dot(inset,vec2(1.));
    float aaCell=max(filterSize.x,filterSize.y);
    float clipCell=smoothstep(-aaCell,aaCell,bevelCell)*min(1.,.013/aaCell);
    float wireCell=abs(fract(units.x*4.+.5)-.5)*tile.x*.25;
    float barsCell=(1.-smoothstep(.0009-filterSize.x,.0009+filterSize.x,wireCell))*.0009/max(filterSize.x,.0009);
    float silverRoom=max(max(clipCell,seamRoom),barsCell*.69);
    diffuseColor.rgb=mix(diffuseColor.rgb*(.74+.39*toneRoom),vec3(.29,.361,.383),.63*silverRoom);
    vec4 filmRoom=materialAt(2.,measure*.68);
    roughnessFactor=.169+.041*toneRoom+.13*filmRoom.a;
    reliefRoom=filmRoom.rg*.093;
  `,
  oakBoards:`
    vec2 tile=vec2(2.065,.165);
    float rows=4.,grout=.00087,radiusRoom=.0019;
    ${joints}
    vec2 grainRoom=measure.yx*vec2(1.27,.435);
    vec4 oakRoom=materialAt(0.,grainRoom+vec2(2.217,3.91)*toneRoom);
    vec4 poreRoom=materialAt(0.,grainRoom*2.93);
    float tintRoom=1.+.29*(toneRoom-.5)+oakRoom.b*1.34+poreRoom.b*.42;
    diffuseColor.rgb*=max(.35,tintRoom)*(1.-.86*seamRoom-.18*length(roundRoom));
    roughnessFactor=clamp(.428+oakRoom.a*.38+.22*seamRoom,.29,.88);
    reliefRoom=(oakRoom.gr+.45*poreRoom.gr)*.98+roundRoom*.52;
  `,
  glazedTile:`
    vec2 tile=vec2(.214,.108);
    float rows=2.,grout=.00166,radiusRoom=.0064;
    ${joints}
    vec4 glazeRoom=materialAt(1.,measure*.994);
    vec2 bulgeRoom=localRoom*vec2(.056,.095);
    vec3 kilnRoom=mix(vec3(.724,.733,.773),vec3(1.309,1.203,1.16),toneRoom);
    vec3 bodyRoom=diffuseColor.rgb*kilnRoom*(1.+glazeRoom.b*.45);
    diffuseColor.rgb=mix(bodyRoom,vec3(.064,.075,.063),.79*seamRoom);
    roughnessFactor=mix(.208+.07*toneRoom,.74,seamRoom);
    reliefRoom=bulgeRoom+roundRoom*.32+glazeRoom.rg*.107;
  `,
  stoneFlags:`
    vec2 tile=vec2(1.18,.787);
    float rows=1.,grout=.0023,radiusRoom=.0032;
    ${joints}
    vec4 graniteRoom=materialAt(5.,measure*.725);
    vec4 sandRoom=materialAt(6.,measure*2.163);
    float mottleRoom=1.+.132*(toneRoom-.5)+.87*graniteRoom.b+.33*sandRoom.b;
    diffuseColor.rgb*=mottleRoom*(1.-.69*seamRoom);
    roughnessFactor=.455+.18*graniteRoom.a+.22*seamRoom;
    reliefRoom=roundRoom*.52+graniteRoom.rg*.79+sandRoom.rg*.39;
  `,
  clayBrick:`
    vec2 tile=vec2(.224,.071);
    float rows=2.,grout=.0044,radiusRoom=.0054;
    ${joints}
    vec4 clayRoom=materialAt(5.,measure*2.17);
    vec4 firedRoom=materialAt(7.,measure*1.39);
    float mineralRoom=clayRoom.b*1.2+firedRoom.b*.89;
    vec3 firingRoom=mix(vec3(.51,.45,.43),vec3(1.55,1.71,1.93),toneRoom);
    vec3 brickRoom=diffuseColor.rgb*firingRoom*max(.31,1.+mineralRoom);
    diffuseColor.rgb=mix(brickRoom,vec3(.207,.185,.156)*(.83+.93*clayRoom.b),seamRoom);
    roughnessFactor=.79+.18*clayRoom.a;
    reliefRoom=clayRoom.rg*.91+firedRoom.rg*.68+roundRoom*.97;
  `,
  quartz:`
    vec4 grainRoom=materialAt(5.,measure*1.36);
    vec4 flecksRoom=materialAt(7.,measure*4.78);
    diffuseColor.rgb*=1.+.57*grainRoom.b+.39*flecksRoom.b;
    roughnessFactor=.265+grainRoom.a*.195;
    reliefRoom=grainRoom.rg*.26+flecksRoom.rg*.32;
  `,
  gymMat:`
    vec4 speckRoom=materialAt(5.,measure*4.08);
    diffuseColor.rgb*=max(.39,1.+1.86*speckRoom.b);
    roughnessFactor=.81+speckRoom.a*.19;
    reliefRoom=speckRoom.rg*1.61;
  `,
  turf:`
    vec4 grassRoom=materialAt(3.,measure*vec2(5.3,2.1));
    diffuseColor.rgb*=1.+grassRoom.b*1.98+.042*cos(measure.y*6.283);
    roughnessFactor=.89;
    reliefRoom=grassRoom.rg*2.05;
  `,
};

export function finishRoomSurface(shader,kind) {
  Object.assign(shader.uniforms,surfaceUniforms);
  const varying='varying vec3 roomSurface;\n';
  shader.vertexShader=varying+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    vec3 localSurface=position;
    #ifdef USE_INSTANCING
      localSurface=(instanceMatrix*vec4(position,1.)).xyz;
    #endif
    ${kind==='solarGlass' || kind==='cushion'?'roomSurface=position;':
      'roomSurface=localSurface*vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),length(modelMatrix[2].xyz));'}
  `);
  shader.fragmentShader=varying+surfaceLibrary+shader.fragmentShader
    .replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      vec2 measure=${kind==='solarGlass'?'(roomSurface.xz+.5)*vec2(2.078,2.89)':'projectFace(roomSurface)'};
      vec2 reliefRoom=vec2(0.);
      ${recipes[kind]}
    `)
    .replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      normal=finishNormal(normal,-vViewPosition,measure,reliefRoom);
    `);
}
