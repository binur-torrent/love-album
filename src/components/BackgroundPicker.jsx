import { useAtom } from "jotai";
import { useEffect, useRef, useState } from "react";
import { DEFAULT_BACKGROUND, DEFAULT_GRADIENT, PRESET_PHOTO, backgroundAtom, gradientColors } from "../state";
import { saveBackground, uploadBackground } from "../storage";

export function BackgroundPicker({ close }) {
  const [background, setBackground] = useAtom(backgroundAtom);
  const [colors, setColors] = useState(() => gradientColors(background) ?? DEFAULT_GRADIENT);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef();
  const panel = useRef();
  const timer = useRef();

  useEffect(() => {
    const outside = e => !panel.current.contains(e.target) && !e.target.closest("[data-background-toggle]") && close();
    const escape = e => e.key === "Escape" && close();
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [close]);

  async function apply(value, delay = 0) {
    setBackground(value);
    setError("");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => saveBackground(value).catch(error => {
      console.error(error);
      setError("Couldn’t save the background. Check the connection.");
    }), delay);
  }

  function pickColor(index, color) {
    const next = colors.map((c, i) => i === index ? color : c);
    setColors(next);
    apply("gradient:" + next.join(","), 400);
  }

  async function pickPhoto(file) {
    if (!file) return;
    setBusy(true);
    try {
      await apply(await uploadBackground(file));
    } catch (error) {
      console.error(error);
      setError("Couldn’t use that photo. Try JPEG, PNG or HEIC.");
    } finally {
      setBusy(false);
    }
  }

  const gradient = gradientColors(background);
  return (
    <div className="background-picker" ref={panel} role="dialog" aria-label="Background">
      <h2>Background</h2>
      <div className="background-options">
        <button aria-pressed={!!gradient} onClick={() => apply("gradient:" + colors.join(","))}
          style={{ backgroundImage: `radial-gradient(${colors[0]}, ${colors[1]} 80%)` }}>Gradient</button>
        <button aria-pressed={background === PRESET_PHOTO} onClick={() => apply(PRESET_PHOTO)}
          style={{ backgroundImage: `url("${PRESET_PHOTO}")` }}>Istanbul</button>
        {!gradient && background !== PRESET_PHOTO && <button aria-pressed="true"
          style={{ backgroundImage: `url("${background}")` }}>Your photo</button>}
      </div>
      <div className="background-colors">
        <label>Center<input type="color" value={colors[0]} onChange={e => pickColor(0, e.target.value)} /></label>
        <label>Edge<input type="color" value={colors[1]} onChange={e => pickColor(1, e.target.value)} /></label>
        <button disabled={background === DEFAULT_BACKGROUND} onClick={() => {
          setColors(DEFAULT_GRADIENT);
          apply(DEFAULT_BACKGROUND);
        }}>Reset</button>
      </div>
      <button className="background-upload" disabled={busy} onClick={() => input.current.click()}>
        {busy ? "Uploading…" : "Use a photo…"}
      </button>
      <input hidden type="file" accept="image/*,.heic,.heif" ref={input}
        onChange={e => { pickPhoto(e.target.files[0]); e.target.value = ""; }} />
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
