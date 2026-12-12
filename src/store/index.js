import { configureStore } from '@reduxjs/toolkit';
import { infopadApi } from './api.js';
import ui from './uiSlice.js';

export const store = configureStore({
  reducer: { ui, [infopadApi.reducerPath]: infopadApi.reducer },
  // Audio blobs pass through actions on their way to the server, so that check is off.
  middleware: defaults => defaults({ serializableCheck: false }).concat(infopadApi.middleware),
  devTools: import.meta.env.DEV,
});
