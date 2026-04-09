import { createContext } from "react";
import type { ThemeConfig } from "./themeTypes";

export const ThemeContext = createContext<ThemeConfig | null>(null);
