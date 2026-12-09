import { useAtom, useAtomValue } from "jotai";
import { useCallback, useEffect, useRef, useState } from "react";
import { albumAtom, pageAtom, sheetsAtom } from "../state";
import { BackgroundPicker } from "./BackgroundPicker";
import { Editor } from "./Editor";

const words = [
  "My Love",
  "Жүрегім",
  "Счастьем",
  "Я съем тебя",
  "Моя жизнь",
  "Красавицам",
  "Муми",
  "Любовьм",
  "жаанннымммм меніңңңңң",
];

const wordStyles = [
  "text-white text-10xl font-black",
  "text-white text-8xl italic font-light",
  "text-white text-12xl font-bold",
  "text-transparent text-12xl font-bold italic outline-text",
  "text-white text-9xl font-medium",
  "text-white text-9xl font-extralight italic",
  "text-white text-13xl font-bold",
  "text-transparent text-13xl font-bold outline-text italic",
];

export const UI = () => {
  const pages = useAtomValue(sheetsAtom);
  const pageCount = useAtomValue(albumAtom).length;
  const [editing, setEditing] = useState(false);
  const [page, setPage] = useAtom(pageAtom);
  const [picking, setPicking] = useState(false);
  const closePicker = useCallback(() => setPicking(false), []);

  const sound = useRef(null);
  const [muted, setMuted] = useState(() => {
    try {
      return localStorage.getItem("lovest-love-muted") === "true";
    } catch {
      return false;
    }
  });
  const soundLabel = muted ? "Unmute site" : "Mute site";

  function toggleSound() {
    if (!muted) sound.current.pause();
    setMuted(!muted);
    try {
      localStorage.setItem("lovest-love-muted", String(!muted));
    } catch {
      // Muting still works when browser storage is unavailable.
    }
  }

  useEffect(() => {
    const audio = sound.current;
    if (audio.muted) return;
    audio.currentTime = 0;
    audio.play().catch(() => {});
  }, [page]);

  return (
    <>
      <main className=" pointer-events-none select-none z-10 fixed  inset-0  flex justify-between flex-col">
        <audio ref={sound} muted={muted} src="/audios/page-flip-01a.mp3" preload="none" />
        <div className="book-tools">
          <button aria-label={soundLabel} title={soundLabel} onClick={toggleSound}>
            <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M11 4.5 5.5 9H2v6h3.5l5.5 4.5z" />
              {muted
                ? <path d="m16 9 6 6m0-6-6 6" />
                : <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5a9.5 9.5 0 0 1 0 14" />}
            </svg>
          </button>
          <button aria-label="Change background" title="Change background" aria-expanded={picking}
            data-background-toggle onClick={() => setPicking(!picking)}>
            <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="4" width="18" height="16" rx="2" />
              <circle cx="9" cy="9.5" r="1.8" />
              <path d="m21 15-4.5-4.5L7 20" />
            </svg>
          </button>
          <button className="settings" aria-label="Edit album" title="Edit album" onClick={() => setEditing(true)}>
            <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round">
              <path d="m9.5 3 .5-1h4l.7 2.5 2 .94 2.5-.75 2 3.45-1.8 1.9v3.92l1.8 1.9-2 3.45-2.5-.75-2 .94L14 22h-4l-.7-2.5-2-.94-2.5.75-2-3.45 1.8-1.9v-3.92l-1.8-1.9 2-3.45 2.5.75 2-.94Z" />
              <circle cx="12" cy="12" r="3.5"/>
            </svg>
          </button>
        </div>
        {picking && <BackgroundPicker close={closePicker} />}
        {editing && <Editor spread={page} close={index => {
          setPage(1 + Math.floor(index / 2));
          setEditing(false);
        }} />}
        <div className="book-nav">
          <div>
            {pages.map((_, index) => (
              <button
                key={index}
                className={`${
                  index === page
                    ? "bg-white/90 text-black"
                    : "bg-black/30 text-white"
                }`}
                onClick={() => setPage(index)}
              >
                {index === 0 ? "Cover" : 2 * index > pageCount
                  ? `Page ${pageCount}` : `Pages ${2 * index - 1}–${2 * index}`}
              </button>
            ))}
            <button
              className={`${
                page === pages.length
                  ? "bg-white/90 text-black"
                  : "bg-black/30 text-white"
              }`}
              onClick={() => setPage(pages.length)}
            >
              Back Cover
            </button>
          </div>
        </div>
      </main>

      <div className="fixed inset-0 flex items-center -rotate-2 select-none">
        <div className="relative">
          <div className="bg-white/0  animate-horizontal-scroll flex items-center gap-8 w-max px-8">
            {words.map((word, i) => (
              <h2 key={i} className={`shrink-0 ${wordStyles[i % wordStyles.length]}`}>
                {word}
              </h2>
            ))}
          </div>
          <div className="absolute top-0 left-0 bg-white/0 animate-horizontal-scroll-2 flex items-center gap-8 px-8 w-max">
            {words.map((word, i) => (
              <h2 key={i} className={`shrink-0 ${wordStyles[i % wordStyles.length]}`}>
                {word}
              </h2>
            ))}
          </div>
        </div>
      </div>
    </>
  );
};
