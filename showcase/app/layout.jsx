import "@fontsource-variable/manrope";
import "@fontsource-variable/jetbrains-mono";
import "./showcase.css";
import "./docs.css";
import "./motion.css";

export const metadata = {
  title: { default: "React Statelane — React State Management", template: "%s | React Statelane" },
  description: "A React state management library with optimistic updates, scoped providers, and versioned persistence.",
  icons: { icon: `${process.env.REACT_STATELANE_BASE_PATH ?? ""}/icon.png` },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>{children}</body>
    </html>
  );
}
