import { Loader } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { useAtomValue } from "jotai";
import { Suspense } from "react";
import { Experience } from "./components/Experience";
import { UI } from "./components/UI";
import { backgroundAtom, gradientColors } from "./state";

function App() {
  const background = useAtomValue(backgroundAtom);
  const gradient = gradientColors(background);
  return (
    <>
      <div className="backdrop" style={{ backgroundImage: gradient
        ? `radial-gradient(${gradient[0]}, ${gradient[1]} 80%)` : `url("${background}")` }} />
      <UI />
      <Loader />
      <Canvas shadows camera={{
          position: [-0.5, 1, window.innerWidth > 800 ? 4 : 9],
          fov: 45,
        }}>
        <group position-y={0}>
          <Suspense fallback={null}>
            <Experience />
          </Suspense>
        </group>
      </Canvas>
    </>
  );
}

export default App;
