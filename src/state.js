import { atom } from "jotai";
import { bookSheets, initialAlbum } from "./album";

export const pageAtom = atom(0);
export const albumAtom = atom(initialAlbum);
export const sheetsAtom = atom(get => bookSheets(get(albumAtom)));
