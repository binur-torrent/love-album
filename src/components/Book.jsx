import { drawText } from "../text";
import { useCursor } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useAtom } from "jotai";
import { easing } from "maath";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bone,
  BoxGeometry,
  CanvasTexture,
  Color,
  Float32BufferAttribute,
  MathUtils,
  MeshStandardMaterial,
  Skeleton,
  SkinnedMesh,
  SRGBColorSpace,
  Uint16BufferAttribute,
  Vector3,
} from "three";
import { degToRad } from "three/src/math/MathUtils.js";
import { pageAtom, sheetsAtom } from "../state";
import { rect, PAPER } from "../album";

const easingFactor = 0.5; 
const easingFactorFold = 0.3; 
const insideCurveStrength = 0.05;
const outsideCurveStrength = 0.011;
const turningCurveStrength = 0.09; 

const PAGE_WIDTH = 1.28;
const PAGE_HEIGHT = 1.71; 
const PAGE_DEPTH = 0.003;
const PAGE_SEGMENTS = 30;
const SEGMENT_WIDTH = PAGE_WIDTH / PAGE_SEGMENTS;

const pageGeometry = new BoxGeometry(
  PAGE_WIDTH,
  PAGE_HEIGHT,
  PAGE_DEPTH,
  PAGE_SEGMENTS,
  2
);

pageGeometry.translate(PAGE_WIDTH / 2, 0, 0);

const position = pageGeometry.attributes.position;
const vertex = new Vector3();
const skinIndexes = [];
const skinWeights = [];

for (let i = 0; i < position.count; i++) {
  // ALL VERTICES
  vertex.fromBufferAttribute(position, i);
  const x = vertex.x; 

  const skinIndex = Math.max(0, Math.floor(x / SEGMENT_WIDTH)); 
  let skinWeight = (x % SEGMENT_WIDTH) / SEGMENT_WIDTH; 

  skinIndexes.push(skinIndex, skinIndex + 1, 0, 0); 
  skinWeights.push(1 - skinWeight, skinWeight, 0, 0); 
}

pageGeometry.setAttribute(
  "skinIndex",
  new Uint16BufferAttribute(skinIndexes, 4)
);
pageGeometry.setAttribute(
  "skinWeight",
  new Float32BufferAttribute(skinWeights, 4)
);

const whiteColor = new Color("white");
const emissiveColor = new Color("orange");

const pageMaterials = [
  new MeshStandardMaterial({
    color: whiteColor,
  }),
  new MeshStandardMaterial({
    color: "#111",
  }),
  new MeshStandardMaterial({
    color: whiteColor,
  }),
  new MeshStandardMaterial({
    color: whiteColor,
  }),
];

const COVER_TITLE = ["Lovest", "Love"];
const COVER_COLORS = ["#2a1a22", "#e75a9f"];

const drawCover = (withTitle) => {
  const width = 1024;
  const height = Math.round((width * PAGE_HEIGHT) / PAGE_WIDTH);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, COVER_COLORS[0]);
  gradient.addColorStop(1, COVER_COLORS[1]);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  if (withTitle) {
    ctx.fillStyle = "white";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "900 190px Poppins, sans-serif";
    const lineHeight = 210;
    const startY = height / 2 - ((COVER_TITLE.length - 1) * lineHeight) / 2;
    COVER_TITLE.forEach((line, i) => {
      ctx.fillText(line, width / 2, startY + i * lineHeight);
    });
  }

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
};

const COVER_PATTERN_WORD = "love";

// roughness map: black = glossy, white = matte, so the word shows up as a shiny pattern
const drawCoverRoughness = () => {
  const width = 1024;
  const height = Math.round((width * PAGE_HEIGHT) / PAGE_WIDTH);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = "black";
  ctx.textBaseline = "middle";
  ctx.font = "900 110px Poppins, sans-serif";
  const stepX = ctx.measureText(COVER_PATTERN_WORD).width + 60;
  const stepY = 170;
  for (let row = 0; row * stepY < height + stepY; row++) {
    const offset = row % 2 ? -stepX / 2 : 0;
    for (let x = offset; x < width; x += stepX) {
      ctx.fillText(COVER_PATTERN_WORD, x, row * stepY + 60);
    }
  }

  return new CanvasTexture(canvas);
};

let coverRoughness;
const getCoverRoughness = () =>
  (coverRoughness ??= drawCoverRoughness());

function usePageTexture(face) {
  const texture = useMemo(() => {
    if (typeof face === "string") return drawCover(face === "book-cover");
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = Math.round(canvas.width * PAGE_HEIGHT / PAGE_WIDTH);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 8;
    return map;
  }, [face]);

  useEffect(() => {
    let active = true;
    const canvas = texture.image;
    const ctx = canvas.getContext("2d");
    if (Array.isArray(face)) {
      for (const photo of face) {
        const box = rect(photo);
        if (photo.type === "text") {
          drawText(ctx, photo, canvas.width * box.left, canvas.height * box.top);
          texture.needsUpdate = true;
          continue;
        }
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
          if (!active) return;
          const w = canvas.width * box.width, h = canvas.height * box.height;
          const scale = Math.max(w / img.width, h / img.height);
          const sw = w / scale, sh = h / scale;
          ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2,
            sw, sh, canvas.width * box.left, canvas.height * box.top, w, h);
          texture.needsUpdate = true;
        };
        img.src = photo.src;
      }
    }
    return () => { active = false; texture.dispose(); };
  }, [face, texture]);
  return texture;
}

const Page = ({ number, front, back, page, opened, bookClosed, ...props }) => {
  const pictureRoughness = getCoverRoughness();
  const picture = usePageTexture(front);
  const picture2 = usePageTexture(back);
  const group = useRef();
  const turnedAt = useRef(0);
  const lastOpened = useRef(opened);

  const skinnedMeshRef = useRef();

  const manualSkinnedMesh = useMemo(() => {
    const bones = [];
    for (let i = 0; i <= PAGE_SEGMENTS; i++) {
      let bone = new Bone();
      bones.push(bone);
      if (i === 0) {
        bone.position.x = 0;
      } else {
        bone.position.x = SEGMENT_WIDTH;
      }
      if (i > 0) {
        bones[i - 1].add(bone); 
      }
    }
    const skeleton = new Skeleton(bones);

    const materials = [
      ...pageMaterials,
      new MeshStandardMaterial({
        color: whiteColor,
        map: picture,
        ...(number === 0
          ? {
              roughnessMap: pictureRoughness,
            }
          : {
              roughness: 0.8,
            }),
        emissive: emissiveColor,
        emissiveIntensity: 0,
      }),
      new MeshStandardMaterial({
        color: whiteColor,
        map: picture2,
        ...(back === "book-back"
          ? {
              roughnessMap: pictureRoughness,
            }
          : {
              roughness: 0.8,
            }),
        emissive: emissiveColor,
        emissiveIntensity: 0,
      }),
    ];
    const mesh = new SkinnedMesh(pageGeometry, materials);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.add(skeleton.bones[0]);
    mesh.bind(skeleton);
    return mesh;
  }, [picture, picture2, pictureRoughness, number, back]);

  useEffect(() => () => {
    manualSkinnedMesh.material.slice(4).forEach(m => m.dispose());
    manualSkinnedMesh.skeleton.dispose();
  }, [manualSkinnedMesh]);

  useFrame((_, delta) => {
    if (!skinnedMeshRef.current) {
      return;
    }

    const emissiveIntensity = highlighted ? 0.22 : 0;
    skinnedMeshRef.current.material[4].emissiveIntensity =
      skinnedMeshRef.current.material[5].emissiveIntensity = MathUtils.lerp(
        skinnedMeshRef.current.material[4].emissiveIntensity,
        emissiveIntensity,
        0.1
      );

    if (lastOpened.current !== opened) {
      turnedAt.current = +new Date();
      lastOpened.current = opened;
    }
    let turningTime = Math.min(400, new Date() - turnedAt.current) / 400;
    turningTime = Math.sin(turningTime * Math.PI);

    let targetRotation = opened ? -Math.PI / 2 : Math.PI / 2;
    if (!bookClosed) {
      targetRotation += degToRad((number - page) * 0.55);
    }

    const bones = skinnedMeshRef.current.skeleton.bones;
    for (let i = 0; i < bones.length; i++) {
      const target = i === 0 ? group.current : bones[i];

      const insideCurveIntensity = i < 8 ? Math.sin(i * 0.2 + 0.25) : 0;
      const outsideCurveIntensity = i >= 8 ? Math.cos(i * 0.3 + 0.09) : 0;
      const turningIntensity =
        Math.sin(i * Math.PI * (1 / bones.length)) * turningTime;
      let rotationAngle =
        ((i === 0 ? 0.72 : 0) + insideCurveStrength * insideCurveIntensity) * targetRotation -
        outsideCurveStrength * outsideCurveIntensity * targetRotation +
        turningCurveStrength * turningIntensity * targetRotation;
      let foldRotationAngle = degToRad(Math.sign(targetRotation) * 2);
      if (bookClosed) {
        if (i === 0) {
          rotationAngle = targetRotation;
          foldRotationAngle = 0;
        } else {
          rotationAngle = 0;
          foldRotationAngle = 0;
        }
      }
      easing.dampAngle(
        target.rotation,
        "y",
        rotationAngle,
        easingFactor,
        delta
      );

      const foldIntensity =
        i > 8
          ? Math.sin(i * Math.PI * (1 / bones.length) - 0.5) * turningTime
          : 0;
      easing.dampAngle(
        target.rotation,
        "x",
        foldRotationAngle * foldIntensity,
        easingFactorFold,
        delta
      );
    }
  });

  const [_, setPage] = useAtom(pageAtom);
  const [highlighted, setHighlighted] = useState(false);
  useCursor(highlighted);

  return (
    <group
      {...props}
      ref={group}
      onPointerEnter={(e) => {
        e.stopPropagation();
        setHighlighted(true);
      }}
      onPointerLeave={(e) => {
        e.stopPropagation();
        setHighlighted(false);
      }}
      onClick={(e) => {
        e.stopPropagation();
        setPage(opened ? number : number + 1);
        setHighlighted(false);
      }}
    >
      <primitive
        object={manualSkinnedMesh}
        ref={skinnedMeshRef}
        position-z={-number * PAGE_DEPTH + page * PAGE_DEPTH}
      />
    </group>
  );
};

export const Book = ({ ...props }) => {
  const [page] = useAtom(pageAtom);
  const [pages] = useAtom(sheetsAtom);
  const [delayedPage, setDelayedPage] = useState(page);

  const center = useRef();
  useFrame((_, delta) => {
    const offset = page === 0 ? -PAGE_WIDTH / 2 : page === pages.length ? PAGE_WIDTH / 2 : 0;
    easing.damp(center.current.position, "x", offset, 0.36, delta);
  });

  useEffect(() => {
    if (page === delayedPage) return;
    const timeout = setTimeout(() => {
      setDelayedPage(delayedPage + Math.sign(page - delayedPage));
    }, Math.abs(page - delayedPage) > 2 ? 50 : 100);
    return () => clearTimeout(timeout);
  }, [page, delayedPage]);

  return (
    <group ref={center} {...props} rotation-y={-Math.PI / 2}>
      {pages.map((pageData, index) => (
        <Page
          key={index}
          page={delayedPage}
          number={index}
          opened={delayedPage > index}
          bookClosed={delayedPage === 0 || delayedPage === pages.length}
          {...pageData}
        />
      ))}
    </group>
  );
};
