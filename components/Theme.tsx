"use client";

export default function ThemeButton() {
  const flip = () => {
    const root = document.documentElement;
    const next = root.dataset.theme === "light" ? "dark" : "light";
    const apply = () => { root.dataset.theme = next; };
    try { localStorage.setItem("theme", next); } catch {}
    if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) document.startViewTransition(apply);
    else apply();
  };
  return (
    <button type="button" className="theme" onClick={flip} aria-label="Switch between dark and light theme" title="Switch theme">
      <svg className="sun" viewBox="0 0 20 20" aria-hidden><circle cx="10" cy="10" r="3.6" /><path d="M10 1.8v2M10 16.2v2M1.8 10h2M16.2 10h2M4.2 4.2l1.4 1.4M14.4 14.4l1.4 1.4M15.8 4.2l-1.4 1.4M5.6 14.4l-1.4 1.4" /></svg>
      <svg className="moon" viewBox="0 0 20 20" aria-hidden><path d="M16.6 11.9A7 7 0 0 1 8.1 3.4a7 7 0 1 0 8.5 8.5z" /></svg>
    </button>
  );
}
