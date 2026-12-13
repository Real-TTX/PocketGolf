import * as T from '../lib/three/three.module.js';

// All static surfaces share a draw call. Use continuous world coordinates so
// seams don't show up when the player aims across a bend or changes elevation.
export function finishFairway(material, hole) {
  material.userData.cutaway = new T.Vector4(0, 0, 0, 0);
  material.onBeforeCompile = (shader) => {
    shader.uniforms.cutaway = { value: material.userData.cutaway };
    shader.uniforms.cupCenter = { value: new T.Vector2(hole.cup.x, hole.cup.z) };
    shader.uniforms.cupRadius = { value: hole.cupRadius };
    shader.uniforms.halfLength = { value: hole.length * 0.5 };
    shader.vertexShader =
      `
      attribute vec3 surface;
      varying vec3 lane;
      varying vec3 landPos;
    ` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nlandPos=position; lane=surface;',
      );
    shader.fragmentShader =
      `
      varying vec3 lane;
      varying vec3 landPos;
      uniform float halfLength;
      uniform vec2 cupCenter;
      uniform float cupRadius;
      uniform vec4 cutaway;

      float speck(vec2 cell) {
        vec3 p=fract(vec3(cell.xyx)*vec3(.1031,.103,.0973));
        p+=dot(p,p.yzx+33.33);
        return fract((p.x+p.y)*p.z);
      }

      float grain(vec2 pos){
        vec2 cell=floor(pos), f=fract(pos);
        f=f*f*(3.-2.*f);
        return mix(mix(speck(cell),speck(cell+vec2(1.,0.)),f.x),
                   mix(speck(cell+vec2(0.,1.)),speck(cell+vec2(1.)),f.x),f.y);
      }
    ` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 ground = landPos.xz;
        float pixel = length(fwidth(ground));
        // Cut a soft-edged sightline through foreground scenery only. Rails
        // and posts in front of the player remain visible for aiming.
        if (cutaway.w > .5 && abs(lane.x) < .5) {
          vec3 ray = cutaway.xyz - cameraPosition;
          vec3 offset = landPos - cameraPosition;
          float t = dot(offset,ray)/max(dot(ray,ray),.01);
          if (t > .0 && t < .99) {
            float radius = mix(.36, 1.18, t);
            float edge = length(offset - ray*t) / radius;
            if (edge < .78 || (edge < 1. && smoothstep(.78,1.,edge) < speck(floor(gl_FragCoord.xy)))) discard;
          }
        }
        // Cut the green and plank seams, leaving overlap under the bevel.
        float cupDistance = distance(ground,cupCenter);
        if (abs(lane.x) > .5 && cupDistance < cupRadius + .025) discard;
        if (lane.x > .5) {
          float border = min(min(lane.y, lane.z), halfLength-abs(ground.y));
          float occlusion = mix(.53,1.,smoothstep(0.,.37,border));
          if (lane.x < 1.5) {
            vec2 cut = mat2(.866,-.5,.5,.866)*ground;
            // Two passes of a mower leave a crossgrain. Degenerate the edges of
            // distant checks smoothly so the camera never catches a shimmering line.
            vec2 stripe = smoothstep(vec2(-.04-pixel),vec2(.04+pixel),sin(cut * 1.39));
            float mowing = 1.+.085*(stripe.x + stripe.y - 1.);
            float mottling = grain(ground*1.6)*.085 + grain(ground*.48)*.09;
            float tuft = grain(cut*vec2(30.,18.)) - .5;
            float blade = speck(floor(cut*vec2(63.,35.))) - .5;
            float pile = .35*tuft*(1.-smoothstep(.017,.072,pixel))
                       + .30*blade*(1.-smoothstep(.009,.034,pixel));
            float green = smoothstep(1.6,1.76,cupDistance);
            float fringe = smoothstep(.29-pixel,.32+pixel,border);
            vec3 cutColor = diffuseColor.rgb * mowing;
            cutColor = mix(diffuseColor.rgb * vec3(1.09,1.19,1.13),cutColor,green);
            cutColor = mix(diffuseColor.rgb * vec3(.51,.68,.69),cutColor,fringe);
            diffuseColor.rgb=occlusion*cutColor*(.91+mottling+pile);
          } else {
            float drift=sin(ground.x*1.86+sin(ground.y*1.59))*.086;
            float wood=grain(vec2(ground.x*1.1,(ground.y+drift)*28.))-.5;
            diffuseColor.rgb*=occlusion*(1.+wood*.42*(1.-smoothstep(.025,.11,pixel)));
          }
          diffuseColor.rgb *= mix(.58,1.,smoothstep(cupRadius+.045,cupRadius+.18,cupDistance));
        } else if (landPos.y < -.90) {
          diffuseColor.rgb*=.89+.18*grain(ground*.42)+.085*(grain(ground*3.1)-.5);
        }
      `,
      );
  };
}
