export function supportsWebGL2(documentRef: Document = document): boolean {
  const canvas = documentRef.createElement('canvas');
  return canvas.getContext('webgl2') !== null;
}

