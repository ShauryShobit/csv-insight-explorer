import { create } from 'zustand';
import type { Target } from '../profile/types';
import { changeType, loadAndProfile, stopDatabase } from '../../workers/duckdb.worker';
import type { Profile } from '../profile/profile';

interface State {
  status: 'idle' | 'loading' | 'done' | 'error';
  fileName: string;
  message: string;
  profile?: Profile;
  load: (file: File) => Promise<void>;
  cancel: () => void;
  typeError: string;
  setType: (name: string, target: Target) => Promise<void>;
}

// Raised on cancel, so a stopped load cannot overwrite the screen later.
let run = 0;

export const useStore = create<State>((set, get) => ({
  status: 'idle',
  fileName: '',
  message: '',
  typeError: '',
  setType: async (name, target) => {
    const mine = run;
    set({ typeError: '' });
    try {
      const profile = await changeType(name, target);
      if (mine === run) set({ profile });
    } catch (error) {
      if (mine === run) set({ typeError: error instanceof Error ? error.message : '' });
    }
  },
  cancel: () => {
    run++;
    void stopDatabase();
    set({ status: 'idle', profile: undefined });
  },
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
    set({
      typeError: '',
      status: 'loading',
      fileName: file.name,
      message: '',
      profile: undefined,
    });
    const mine = ++run;
    try {
      const profile = await loadAndProfile(file);
      if (mine === run) set({ status: 'done', profile });
    } catch (error) {
      if (mine === run)
        fail(`Could not read this file. ${error instanceof Error ? error.message : ''}`);
    }
  },
}));
