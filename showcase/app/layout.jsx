import "@fontsource-variable/manrope";
import "@fontsource-variable/jetbrains-mono";
import { ThemeProvider } from "next-themes";
import { CursorTrail } from "./cursor-trail.jsx";
import "./theme.css";
import "./showcase.css";
import "./docs.css";
import "./benchmarks/benchmarks.css";
import "./motion.css";

const defaultTheme = "dark";

export const metadata = {
  title: { default: "React Statelane — React State Management", template: "%s | React Statelane" },
  description: "A React state management library with optimistic updates, scoped providers, and versioned persistence.",
  icons: { icon: `${process.env.REACT_STATELANE_BASE_PATH ?? ""}/icon.png` },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-scroll-behavior="smooth" data-theme={defaultTheme} suppressHydrationWarning>
      <body>
        <ThemeProvider defaultTheme={defaultTheme} storageKey="react-statelane-theme" disableTransitionOnChange>
          {children}
          <CursorTrail />
        </ThemeProvider>
      </body>
    </html>
  );
}
