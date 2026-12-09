import { atom } from "jotai";
import { bookSheets, initialAlbum } from "./album";

export const DEFAULT_GRADIENT = ["#e75a9f", "#232323"];
export const DEFAULT_BACKGROUND = "gradient:" + DEFAULT_GRADIENT.join(",");
export const PRESET_PHOTO = "/textures/background.jpg";

export const gradientColors = value =>
  value?.startsWith("gradient:") ? value.slice(9).split(",") : null;

export const pageAtom = atom(0);
export const albumAtom = atom(initialAlbum);
export const backgroundAtom = atom(DEFAULT_BACKGROUND);
export const sheetsAtom = atom(get => bookSheets(get(albumAtom)));
