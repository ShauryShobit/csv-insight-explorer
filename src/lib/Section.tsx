import { useEffect, useRef, type ReactNode } from 'react';

/** A card that can be collapsed. It opens itself for printing, so nothing is left out. */
export function Section({ title, children }: { title: string; children: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const expand = () => {
      if (ref.current) ref.current.open = true;
    };
    window.addEventListener('beforeprint', expand);
    return () => window.removeEventListener('beforeprint', expand);
  }, []);

  return (
    <details ref={ref} open className="mt-4 rounded-lg border border-gray-500/40">
      <summary className="cursor-pointer rounded-lg bg-gray-500/10 px-4 py-3">
        <h2 className="inline text-lg font-bold">{title}</h2>
      </summary>
      <div className="p-4">{children}</div>
    </details>
  );
}
