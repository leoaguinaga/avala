"use client";

import { useCallback, useEffect, useLayoutEffect, useRef } from "react";

/** Fila de chips con «pulgar» deslizante, como en los prototipos. */
export function Chips({
  options,
  value,
  onChange,
  label,
}: {
  options: string[];
  value: string;
  onChange: (v: string) => void;
  label: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const thumb = useRef<HTMLSpanElement>(null);

  const place = useCallback(() => {
    const el = ref.current;
    if (!el || !thumb.current) return;
    el.classList.toggle("over", el.scrollWidth > el.clientWidth + 2);
    const b = el.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
    if (!b) return;
    thumb.current.style.width = `${b.offsetWidth}px`;
    thumb.current.style.transform = `translateX(${b.offsetLeft}px)`;
  }, []);

  useLayoutEffect(place, [place, value]);
  useEffect(() => {
    window.addEventListener("resize", place);
    document.fonts?.ready.then(place);
    return () => window.removeEventListener("resize", place);
  }, [place]);

  return (
    <div
      className="chips"
      ref={ref}
      role="group"
      aria-label={label}
      onScroll={(e) => {
        const el = e.currentTarget;
        el.classList.toggle("end", el.scrollLeft + el.clientWidth >= el.scrollWidth - 4);
      }}
    >
      <span className="chip-thumb" aria-hidden="true" ref={thumb} />
      {options.map((c) => (
        <button
          key={c}
          type="button"
          className="chip"
          aria-pressed={c === value}
          onClick={(e) => {
            onChange(c);
            const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
            e.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest", behavior: reduce ? "auto" : "smooth" });
          }}
        >
          {c}
        </button>
      ))}
    </div>
  );
}
