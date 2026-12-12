import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';

const request = fetchBaseQuery({
  baseUrl: '/api',
  // The server refuses changes without this header. Other websites cannot send it.
  prepareHeaders: headers => headers.set('x-requested-with', 'infopad'),
});

/** When the session has ended, loading data shows the login page. Saving only reports it, so nothing typed is lost. */
async function requestWithSession(args, api, extra) {
  const result = await request(args, api, extra);
  if (result.error?.status === 401 && api.type === 'query' && !api.endpoint.startsWith('admin')) api.dispatch(infopadApi.util.upsertQueryData('me', undefined, null));
  return result;
}

/** Server data: who is logged in, and their categories and notes. */
export const infopadApi = createApi({
  reducerPath: 'api',
  baseQuery: requestWithSession,
  endpoints: build => ({
    me: build.query({ query: () => '/auth/me', transformResponse: r => r.user?.username ?? null, keepUnusedDataFor: 3600 }),
    usernameAvailable: build.query({ query: name => `/auth/usernames/${encodeURIComponent(name)}`, transformResponse: r => r.available, keepUnusedDataFor: 10 }),
    signup: build.mutation({ query: body => ({ url: '/auth/signup', method: 'POST', body }) }),
    login: build.mutation({
      query: body => ({ url: '/auth/login', method: 'POST', body }),
      transformResponse: r => r.user.username,
    }),
    logout: build.mutation({ query: () => ({ url: '/auth/logout', method: 'POST' }) }),
    // Dropped from memory as soon as the app closes, so the next person to log in never sees it.
    workspace: build.query({ query: () => '/workspace', keepUnusedDataFor: 0 }),
    countUse: build.mutation({ query: feature => ({ url: '/usage', method: 'POST', body: { feature } }) }),
    addCategory: build.mutation({ query: names => ({ url: '/categories', method: 'POST', body: { names } }) }),
    moveCategory: build.mutation({ query: ({ id, parentId }) => ({ url: `/categories/${id}`, method: 'PATCH', body: { parentId } }) }),
    addNote: build.mutation({ query: body => ({ url: '/notes', method: 'POST', body }) }),
    updateNote: build.mutation({ query: ({ id, ...body }) => ({ url: `/notes/${id}`, method: 'PATCH', body }) }),
    trashNote: build.mutation({ query: id => ({ url: `/notes/${id}/trash`, method: 'POST' }) }),
    restoreNote: build.mutation({ query: ({ id, undo }) => ({ url: `/notes/${id}/restore`, method: 'POST', body: { undo } }) }),
    destroyNote: build.mutation({ query: id => ({ url: `/notes/${id}`, method: 'DELETE' }) }),
    emptyTrash: build.mutation({ query: () => ({ url: '/trash', method: 'DELETE' }) }),
    readReminders: build.mutation({ query: ids => ({ url: '/reminders/read', method: 'POST', body: { ids } }) }),
    removeVoice: build.mutation({ query: id => ({ url: `/voices/${id}`, method: 'DELETE' }) }),
    addVoice: build.mutation({
      query: ({ noteId, blob, duration, peaks }) => ({
        url: `/notes/${noteId}/voices`, method: 'POST', body: blob,
        headers: { 'content-type': blob.type || 'application/octet-stream', 'x-voice-meta': JSON.stringify({ duration, peaks }) },
      }),
    }),
  }),
});

export const { useMeQuery, useUsernameAvailableQuery, useSignupMutation, useLoginMutation, useLogoutMutation, useWorkspaceQuery, useCountUseMutation } = infopadApi;

export const errorMessage = error =>
  error?.data?.error?.message || 'InfoPad could not reach its server. Check that it is running, then try again.';
