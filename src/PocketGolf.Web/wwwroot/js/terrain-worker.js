import { courseMesh, courseRigs } from './world.js';

// Build one hole ahead. Transfer the buffer storage itself, never a scene
// graph or GPU resources. The camera and club also need each prop's bounds.
self.onmessage = ({ data: { id, theme, hole } }) => {
  const mesh = courseMesh(theme, hole, false, courseRigs(hole).staticProps);
  const { attributes, index, boundingSphere } = mesh.geometry;
  const buffers = { index: index.array };
  for (const [name, attribute] of Object.entries(attributes)) buffers[name] = attribute.array;
  self.postMessage(
    { id, buffers, boundingSphere, ranges: mesh.userData.occluders },
    Object.values(buffers).map((array) => array.buffer),
  );
};
