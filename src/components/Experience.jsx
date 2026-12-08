import { Float, OrbitControls } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { useLayoutEffect } from "react";
import { Book } from "./Book";
export const Experience = () => {
  const { camera, size } = useThree();
  useLayoutEffect(() => {
    camera.position.set(-0.18, 0.65, Math.max(3.35, 3.55 * size.height / size.width));
    camera.lookAt(0, 0, 0);
  }, [camera, size.width, size.height]);

  return (
    <>
      <Float
        rotation-x={-Math.PI / 7}
        floatIntensity={0.45}
        speed={2}
        rotationIntensity={0.8}
      >
        <Book />
      </Float>
      <OrbitControls />
      <hemisphereLight intensity={1.65} groundColor="#ffe2eb" />
      <directionalLight
        position={[2, 5, 2]}
        intensity={2.5}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-bias={-0.0001}
      />
      <mesh position-y={-1.5} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[100, 100]} />
        <shadowMaterial transparent opacity={0.2} />
      </mesh>
    </>
  );
};
