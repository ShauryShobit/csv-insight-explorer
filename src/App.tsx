import { ProfileView } from './features/profile/ProfileView';
import { Dropzone } from './features/upload/Dropzone';
import { useStore } from './features/upload/store';

export function App() {
  const { status, fileName, message, profile } = useStore();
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
      {profile && <ProfileView profile={profile} />}
    </main>
  );
}
