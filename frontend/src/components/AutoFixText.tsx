import { useRef, useLayoutEffect } from "preact/hooks";
import { FunctionComponent } from "preact";

interface AutoFitTextProps {
  text: string;
  maxFontSize?: number; // Starting/default size in px
  minFontSize?: number; // Smallest allowed size in px
  className?: string;
}

export const AutoFitText: FunctionComponent<AutoFitTextProps> = ({
  text,
  maxFontSize = 14.4,
  minFontSize = 7,
  className = "",
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const container = containerRef.current;
    const textEl = textRef.current;
    if (!container || !textEl) return;

    let currentSize = maxFontSize;
    textEl.style.fontSize = `${currentSize}px`;

    // Step down by 1px until the text fits inside the container width
    while (
      textEl.scrollWidth > container.clientWidth &&
      currentSize > minFontSize
    ) {
      currentSize -= 1;
      textEl.style.fontSize = `${currentSize}px`;
    }
  }, [text, maxFontSize, minFontSize]);

  return (
    <div
      ref={containerRef}
      className={className}
      style={{
        width: "100%",
        overflow: "hidden",
        whiteSpace: "nowrap",
      }}
    >
      <span ref={textRef} style={{ display: "inline-block" }}>
        {text}
      </span>
    </div>
  );
};
