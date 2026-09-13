"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

/** Keep wide data tables readable and make horizontal scrolling discoverable. */
export function TableScroll({
  children,
  label,
  className = "",
}: {
  children: ReactNode;
  label: string;
  className?: string;
}) {
  const container = useRef<HTMLDivElement>(null);
  const hintId = useId();
  const [overflow, setOverflow] = useState(false);
  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const observer = new ResizeObserver(() =>
      setOverflow(element.scrollWidth > element.clientWidth + 1),
    );
    observer.observe(element);
    if (element.firstElementChild) observer.observe(element.firstElementChild);
    return () => observer.disconnect();
  }, []);
  return (
    <div className={className}>
      {overflow && (
        <p id={hintId} className="mb-2 text-sm text-muted">
          Scroll across to see all columns <span aria-hidden="true">→</span>
        </p>
      )}
      <div
        ref={container}
        className="overflow-x-auto"
        role="region"
        aria-label={label}
        aria-describedby={overflow ? hintId : undefined}
        tabIndex={overflow ? 0 : undefined}
      >
        {children}
      </div>
    </div>
  );
}
