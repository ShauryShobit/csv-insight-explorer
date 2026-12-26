import { useStore } from './store';

export function Dropzone() {
  const load = useStore((s) => s.load);
  const take = (files: FileList | null) => {
    if (files?.length) void load([...files]);
  };
  return (
    <label
      className="mt-6 block cursor-pointer rounded-lg border-2 border-dashed p-8 text-center focus-within:ring-2"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        take(e.dataTransfer.files);
      }}
    >
      Drop CSV files here, or press to choose
      <input
        type="file"
        multiple
        accept=".csv,.tsv,.txt"
        className="sr-only"
        onChange={(e) => {
          take(e.target.files);
          e.target.value = '';
        }}
      />
    </label>
  );
}
