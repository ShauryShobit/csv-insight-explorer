import { create } from 'zustand';
import { changeType, loadFiles, stopDatabase } from '../../workers/duckdb.worker';
import type { Join } from '../join/suggest';
import type { Profile } from '../profile/profile';
import type { Target } from '../profile/types';

interface State {
  status: 'idle' | 'loading' | 'done' | 'error';
  files: File[];
  tables: string[];
  joins: Join[];
  fileName: string;
  message: string;
  typeError: string;
  profile?: Profile;
  load: (files: File[], add?: boolean) => Promise<void>;
  show: (index: number) => Promise<void>;
  setType: (name: string, target: Target) => Promise<void>;
  cancel: () => void;
}

// Raised on each load or cancel, so an old load cannot overwrite the screen later.
let run = 0;
const empty = { files: [], tables: [], joins: [], profile: undefined };

export const useStore = create<State>((set, get) => {
  const open = async (files: File[], active: File) => {
    const mine = ++run;
    set({ status: 'loading', fileName: active.name, message: '', typeError: '' });
    set({ profile: undefined });
    try {
      const result = await loadFiles(files, active);
      if (mine === run) set({ status: 'done', files, ...result });
    } catch (error) {
      if (mine !== run) return;
      const reason = error instanceof Error ? error.message : '';
      set({ status: 'error', message: `Could not read this file. ${reason}`, ...empty });
    }
  };

  return {
    status: 'idle',
    fileName: '',
    message: '',
    typeError: '',
    ...empty,
    load: async (added, add = false) => {
      if (get().status === 'loading' || added.length === 0) return;
      const bad = added.find((f) => !/\.(csv|tsv|txt)$/i.test(f.name) || f.size === 0);
      if (bad) {
        set({ message: `${bad.name} is empty or is not a .csv, .tsv or .txt file.` });
        set({ status: 'error' });
        return;
      }
      const files = add ? [...get().files, ...added] : added;
      // 50 MB is a starting guess. Measure on your laptop and record the result.
      const size = files.reduce((sum, f) => sum + f.size, 0);
      if (
        size > 50e6 &&
        !window.confirm('These files are large and may run slowly. Continue?')
      )
        return;
      await open(files, added[0]!);
    },
    show: async (index) => {
      const { files, status } = get();
      if (status !== 'loading') await open(files, files[index]!);
    },
    setType: async (name, target) => {
      const mine = run;
      set({ typeError: '' });
      try {
        const result = await changeType(name, target);
        if (mine === run) set(result);
      } catch (error) {
        if (mine === run) set({ typeError: error instanceof Error ? error.message : '' });
      }
    },
    cancel: () => {
      run++;
      void stopDatabase();
      set({ status: 'idle', ...empty });
    },
  };
});
