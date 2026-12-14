import * as T from '../lib/three/three.module.js';

// Reuse a single tile of random values across all holes. Each sample of grass
// or wood grain used to compute four hashes per pixel, even for distant grass.
const noise = new Uint8Array(256 * 256);
let seed = 0x6ab163f;
for (let i = 0; i < noise.length; i++) {
  seed ^= seed << 13;
  seed ^= seed >>> 17;
  seed ^= seed << 5;
  noise[i] = seed & 255;
}
const texture = new T.DataTexture(noise, 256, 256, T.RedFormat);
texture.magFilter = texture.minFilter = T.LinearFilter;
texture.wrapS = texture.wrapT = T.RepeatWrapping;
texture.needsUpdate = true;

// All static surfaces share a draw call. Use continuous world coordinates so
// seams don't show up when the player aims across a bend or changes elevation.
export function finishFairway(material, hole) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.grainMap = { value: texture };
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

      uniform sampler2D grainMap;

      float grain(vec2 pos){
        return texture2D(grainMap, (pos+.5)/256.).r;
      }
    ` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 ground = landPos.xz;
        float pixel = length(fwidth(ground));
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
            float blade = grain(floor(cut*vec2(63.,35.))) - .5;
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
