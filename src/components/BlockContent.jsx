import { memo, useLayoutEffect, useRef } from "react";
import { drawText, textBox } from "../text";

function TextCanvas({ block, ...props }) {
  const ref = useRef();
  const { width, height } = textBox(block);
  useLayoutEffect(() => {
    const ctx = ref.current.getContext("2d");
    ctx.clearRect(0, 0, width, height);
    drawText(ctx, block);
  }, [block, width, height]);
  return <canvas {...props} ref={ref} width={width} height={height} />;
}

export const BlockContent = memo(function BlockContent({ block, ...props }) {
  return block.type === "text"
    ? <TextCanvas block={block} {...props} />
    : <img {...props} src={block.src} draggable={false} alt="" />;
});
