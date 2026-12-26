import { lazy, Suspense } from 'react';
import { ExportBar } from './features/export/ExportBar';
import { FileBar } from './features/join/FileBar';
import { ProfileView } from './features/profile/ProfileView';
import { Dropzone } from './features/upload/Dropzone';
import { useStore } from './features/upload/store';

// Charts and the SQL editor are large, so they download only after a file is loaded.
const Charts = lazy(() =>
  import('./features/charts/Charts').then((m) => ({ default: m.Charts })),
);
const SqlBox = lazy(() =>
  import('./features/sql/SqlBox').then((m) => ({ default: m.SqlBox })),
);

export function App() {
  const { status, fileName, message, profile, cancel } = useStore();
  return (
    <main className="mx-auto max-w-5xl p-6">
      <h1 className="text-3xl font-bold">CSV Insight Explorer</h1>
      <p className="mt-2">Your file is processed in this browser and is not uploaded.</p>
      <Dropzone />
      <p className="mt-4" role="status">
        {status === 'loading' && `Reading ${fileName}…`}
        {status === 'done' && `Loaded ${fileName}`}
        {status === 'error' && message}
      </p>
      {status === 'loading' && (
        <button type="button" className="rounded border px-3 py-1" onClick={cancel}>
          Cancel
        </button>
      )}
      {status === 'done' && <FileBar />}
      {profile && (
        <div key={fileName}>
          <ExportBar profile={profile} fileName={fileName} />
          <ProfileView profile={profile} />
          <Suspense fallback={<p>Loading charts and SQL…</p>}>
            <Charts profile={profile} />
            <SqlBox profile={profile} />
          </Suspense>
        </div>
      )}
    </main>
  );
}
