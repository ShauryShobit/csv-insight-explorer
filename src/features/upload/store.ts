import { create } from 'zustand';
import { loadAndProfile } from '../../workers/duckdb.worker';
import type { Profile } from '../profile/profile';

interface State {
  status: 'idle' | 'loading' | 'done' | 'error';
  fileName: string;
  message: string;
  profile?: Profile;
  load: (file: File) => Promise<void>;
}

export const useStore = create<State>((set, get) => ({
  status: 'idle',
  fileName: '',
  message: '',
  load: async (file) => {
    if (get().status === 'loading') return;
    const fail = (message: string) =>
      set({ status: 'error', message, profile: undefined });
    if (!/\.(csv|tsv|txt)$/i.test(file.name))
      return fail('Choose a .csv, .tsv or .txt file.');
    if (file.size === 0) return fail('This file is empty.');
    // 50 MB is a starting guess. Measure on your laptop and record the result.
    if (
      file.size > 50e6 &&
      !window.confirm('This file is large and may run slowly. Continue?')
    )
      return;
    set({ status: 'loading', fileName: file.name, message: '', profile: undefined });
    try {
      set({ status: 'done', profile: await loadAndProfile(file) });
    } catch (error) {
      fail(`Could not read this file. ${error instanceof Error ? error.message : ''}`);
    }
  },
}));
