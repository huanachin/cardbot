import React from "react";
import { ThemeContext } from "./themeContext";
import type { ThemeConfig } from "./themeTypes";

export function ThemeProvider({
  config,
  children,
}: {
  config: ThemeConfig;
  children: React.ReactNode;
}) {
  return (
    <ThemeContext.Provider value={config}>{children}</ThemeContext.Provider>
  );
}
