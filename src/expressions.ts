import * as THREE from 'three';

export const faceExpressions: Record<string, { file: string; label: string }> = {
  faceHappy: { file: 'happy.png', label: 'Feliz' }, faceAngry: { file: 'angry.png', label: 'Enojado' },
  faceScared: { file: 'scared.png', label: 'Asustado' }, faceLaugh: { file: 'laugh.png', label: 'Riendo' },
  faceHuh: { file: 'huh.png', label: '¿Qué?' }, facePlease: { file: 'please.png', label: 'Por favor' },
  faceBro: { file: 'bro.png', label: 'Bro' }, faceDead: { file: 'dead.png', label: 'Muerto de risa' },
  faceSup: { file: 'sup.png', label: '¿Qué onda?' }, faceYay: { file: 'yay.png', label: '¡Siii!' },
  faceAaaa: { file: 'aaaah.png', label: '¡Aaaah!' }, faceReset: { file: 'sup.png', label: 'Normal' }
};

const textures = new Map<string, THREE.Texture>();
const materials = new Map<string, THREE.MeshBasicMaterial>();
export function isFaceExpression(id: string) { return Object.hasOwn(faceExpressions, id); }

export function setFaceExpression(avatar: THREE.Group, id: string) {
  const face = avatar.getObjectByName('face-expression') as THREE.Mesh | undefined;
  const expression = faceExpressions[id];
  if (!face || !expression) return;
  if (!expression.file) { face.visible = false; return; }
  const textureId = id === 'faceReset' ? 'faceSup' : id;
  let material = materials.get(textureId);
  if (!material) {
    let texture = textures.get(textureId);
    if (!texture) {
      texture = new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}expressions/${expression.file}`);
      texture.colorSpace = THREE.SRGBColorSpace;
      textures.set(textureId, texture);
    }
    material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    materials.set(textureId, material);
  }
  face.material = material;
  face.visible = true;
}
