import { Charts } from './features/charts/Charts';
import { ExportBar } from './features/export/ExportBar';
import { ProfileView } from './features/profile/ProfileView';
import { Dropzone } from './features/upload/Dropzone';
import { useStore } from './features/upload/store';
import { SqlBox } from './features/sql/SqlBox';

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
      {profile && (
        <div key={fileName}>
          <ExportBar profile={profile} fileName={fileName} />
          <ProfileView profile={profile} />
          <Charts profile={profile} />
          <SqlBox profile={profile} />
        </div>
      )}
    </main>
  );
}
