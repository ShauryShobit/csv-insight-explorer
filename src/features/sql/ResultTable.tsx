import { useVirtualizer } from '@tanstack/react-virtual';
import { useRef } from 'react';
import type { Row } from '../profile/profile';

/** Only the rows in view are put in the page; spacer rows keep the scroll bar honest. */
export function ResultTable({ headers, rows }: { headers: string[]; rows: Row[] }) {
  const box = useRef<HTMLDivElement>(null);
  // The React Compiler is not used here, so its memoisation warning does not apply.
  // eslint-disable-next-line react-hooks/incompatible-library
  const virtual = useVirtualizer({
    count: rows.length,
    getScrollElement: () => box.current,
    estimateSize: () => 37,
    overscan: 10,
  });
  const items = virtual.getVirtualItems();
  const before = items[0]?.start ?? 0;
  const after = virtual.getTotalSize() - (items.at(-1)?.end ?? 0);

  return (
    <div ref={box} tabIndex={0} className="max-h-96 overflow-auto">
      <table className="text-left text-sm" aria-rowcount={rows.length + 1}>
        <thead className="sticky top-0 bg-[Canvas]">
          <tr>
            {headers.map((h) => (
              <th key={h} className="border-b p-2">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr style={{ height: before }} aria-hidden="true" />
          {items.map(({ index }) => (
            <tr key={index} className="h-[37px] border-b" aria-rowindex={index + 2}>
              {headers.map((h) => (
                <td key={h} className="max-w-xs truncate p-2 whitespace-nowrap">
                  {rows[index]![h] === null ? 'NULL' : String(rows[index]![h])}
                </td>
              ))}
            </tr>
          ))}
          <tr style={{ height: after }} aria-hidden="true" />
        </tbody>
      </table>
    </div>
  );
}
