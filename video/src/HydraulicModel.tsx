import { useEffect, useState } from 'react';
import { ThreeCanvas } from '@remotion/three';
import { cancelRender, continueRender, delayRender, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { Box3, Group, Mesh, Vector3, ACESFilmicToneMapping } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

export function HydraulicModel() {
  const frame = useCurrentFrame();
  const [model, setModel] = useState<Group | null>(null);
  const [handle] = useState(() => delayRender('Memuat model hidrolik lokal'));
  useEffect(() => {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    let mounted = true;
    loader.loadAsync(staticFile('models/hydraulic-unit.glb')).then(gltf => {
      const object = gltf.scene;
      const box = new Box3().setFromObject(object), size = box.getSize(new Vector3()), center = box.getCenter(new Vector3());
      object.position.set(-center.x, -box.min.y, -center.z);
      const group = new Group();group.add(object);group.scale.setScalar(4.4 / Math.max(size.x, size.y, size.z));
      object.traverse(child => { if(child instanceof Mesh) {child.castShadow=true;child.receiveShadow=true;} });
      if(mounted) setModel(group);
      continueRender(handle);
    }).catch(cancelRender);
    return () => { mounted=false; };
  },[handle]);
  const rotation = interpolate(frame,[0,360],[-0.35,0.65],{extrapolateRight:'clamp'});
  return <ThreeCanvas width={940} height={920} orthographic camera={{position:[7,5.5,8],zoom:145}} shadows
    style={{position:'absolute',right:14,top:100}} gl={{alpha:true,antialias:true,toneMapping:ACESFilmicToneMapping,toneMappingExposure:1.15}}>
    <hemisphereLight args={['#dcecff','#33405b',2.5]}/><directionalLight position={[5,8,6]} intensity={4} castShadow shadow-mapSize={[1024,1024]}/>
    <directionalLight position={[-5,3,-4]} intensity={2.2} color="#4f9cff"/>
    <group position={[0,-1.2,0]} rotation={[0,rotation,0]}>{model && <primitive object={model}/>}<mesh position={[0,-0.08,0]} rotation={[-Math.PI/2,0,0]} receiveShadow><circleGeometry args={[2.65,64]}/><meshStandardMaterial color="#13213b" roughness={0.9}/></mesh></group>
  </ThreeCanvas>;
}
