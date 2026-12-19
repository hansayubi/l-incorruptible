// Tema layar tulis (dipakai /journal dan /timeline/write): gelap bawaan, seperti editor Medium; pilihan disimpan di browser.
import { useState } from "react";

export const THEME_KEY = "jr-theme";
export const readDark = (): boolean => (typeof window === "undefined" ? true : localStorage.getItem(THEME_KEY) !== "light");

/** [gelap?, tukar] — pilihan ikut tersimpan. */
export function useDarkTheme(): [boolean, () => void] {
  const [dark, setDark] = useState(readDark);
  const toggle = () =>
    setDark((v) => {
      localStorage.setItem(THEME_KEY, v ? "light" : "dark");
      return !v;
    });
  return [dark, toggle];
}
