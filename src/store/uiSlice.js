import { createSlice } from '@reduxjs/toolkit';
import { ancestorAt, depth } from '../lib/categories.js';
import { CHECKS } from '../lib/sampleData.js';
import { infopadApi } from './api.js';

const initialState = {
  open: {}, // expanded categories, as { [path]: true }
  adding: null, // parent path of the open name box, '' for a main category, null when closed
  lastMove: null, // { from, to } of the latest category move, so open pages can follow it
  checks: CHECKS, // sample checklist on the overview
};

/** Interface state that several screens share. */
const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    expanded(state, { payload: path }) {
      state.open[path] = true;
    },
    /** Opens every level above the path so it is visible. */
    revealed(state, { payload: path }) {
      for (let i = 0; i < depth(path) - 1; i++) state.open[ancestorAt(path, i)] = true;
    },
    toggled(state, { payload: path }) {
      if (state.open[path]) delete state.open[path];
      else state.open[path] = true;
    },
    addingStarted(state, { payload: parent }) {
      state.adding = parent;
      if (parent) state.open[parent] = true;
    },
    addingStopped(state) {
      state.adding = null;
    },
    categoryMoved(state, { payload: move }) {
      state.lastMove = move;
    },
    checkToggled(state, { payload: i }) {
      state.checks[i][1] = !state.checks[i][1];
    },
  },
  extraReducers: builder => builder
    .addMatcher(infopadApi.endpoints.login.matchFulfilled, () => initialState)
    .addMatcher(infopadApi.endpoints.logout.matchFulfilled, () => initialState),
});

export const { expanded, revealed, toggled, addingStarted, addingStopped, categoryMoved, checkToggled } = uiSlice.actions;
export default uiSlice.reducer;
