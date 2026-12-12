import { infopadApi } from './api.js';

/** The super admin's requests. Loaded only together with the admin page. */
export const adminApi = infopadApi.injectEndpoints({
  endpoints: build => ({
    // { signedIn, remembered }
    adminMe: build.query({ query: () => '/admin/me', keepUnusedDataFor: 0 }),
    adminLogin: build.mutation({ query: body => ({ url: '/admin/login', method: 'POST', body }) }),
    adminResume: build.mutation({ query: () => ({ url: '/admin/resume', method: 'POST' }) }),
    adminLogout: build.mutation({ query: () => ({ url: '/admin/logout', method: 'POST' }) }),
    adminForget: build.mutation({ query: () => ({ url: '/admin/forget', method: 'POST' }) }),
    // Dropped from memory as soon as the dashboard closes.
    adminOverview: build.query({ query: days => ({ url: '/admin/overview', params: { days } }), keepUnusedDataFor: 0 }),
    adminUsers: build.query({ query: ({ search, page }) => ({ url: '/admin/users', params: { search, page } }), keepUnusedDataFor: 0 }),
  }),
});

export const {
  useAdminMeQuery, useAdminLoginMutation, useAdminResumeMutation, useAdminLogoutMutation, useAdminForgetMutation, useAdminOverviewQuery, useAdminUsersQuery,
} = adminApi;
