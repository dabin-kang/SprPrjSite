
import axios from 'axios';

const API_BASE_URL = (process.env.REACT_APP_API_URL || 'http://localhost:8080').replace(/\/+$/, '');

const api = axios.create({
  baseURL: `${API_BASE_URL}/api`,
  timeout: 10000,
  headers: { 'Content-Type': 'application/json' },
});

// 요청 인터셉터 - JWT 토큰 자동 주입
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// 응답 인터셉터 - 오류 처리
api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(
      error.response?.data?.message || '서버 오류가 발생했습니다'
    );
  }
);

// Auth API
export const authApi = {
  login: (data) => api.post('/auth/login', data),
  signup: (data) => api.post('/auth/signup', data),
  checkId: (id) => api.get(`/auth/check-id?id=${id}`),
  checkEmail: (email) => api.get(`/auth/check-email?email=${email}`),
};

// Event API
export const eventApi = {
  getEvents: (page = 1, size = 9) => api.get(`/events?page=${page}&size=${size}`),
  getAdminEvents: (page = 1, size = 20) =>
    api.get(`/events/admin?page=${page}&size=${size}`),
  getEvent: (id) => api.get(`/events/${id}`),
  createEvent: (data) => api.post('/events', data),
  updateEvent: (id, data) => api.put(`/events/${id}`, data),
  deleteEvent: (id) => api.delete(`/events/${id}`),
};

// Project API

// Project API
export const projectApi = {
  getProjects: (page = 1, size = 9) =>
    api.get(`/projects?page=${page}&size=${size}`),

  // 관리자 전체 프로젝트 조회
  getAdminProjects: (page = 1, size = 20) =>
    api.get(`/projects/admin?page=${page}&size=${size}`),

  getAdminProject: (id) => api.get(`/projects/admin/${id}`),

  getProject: (id) => api.get(`/projects/${id}`),

  createProject: (data) =>
    api.post('/projects', data, { timeout: 120000 }),

  updateProject: (id, data) =>
    api.put(`/projects/${id}`, data, { timeout: 120000 }),

  deleteProject: (id) =>
    api.delete(`/projects/${id}`, { timeout: 120000 }),

  // 백엔드를 통한 관리자 이미지 업로드
  uploadProjectImage: (file, slug) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('slug', slug);

    return api.post('/projects/upload-image', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
  },
};


// Project attachment API. Draft file uploads/preview require administrator authentication.
export const projectAttachmentApi = {
  upload: (file) => {
    const data = new FormData();
    data.append('file', file);
    return api.post('/projects/admin/attachments/upload', data, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 120000,
    });
  },
  discard: (fileId) => api.delete(`/projects/admin/attachments/${encodeURIComponent(fileId)}`),
  downloadAdmin: (fileId) => api.get(`/projects/admin/attachments/${encodeURIComponent(fileId)}/download`, {
    responseType: 'blob', timeout: 120000,
  }),
  downloadPublic: (projectId, fileId) => api.get(`/projects/${encodeURIComponent(projectId)}/attachments/${encodeURIComponent(fileId)}/download`, {
    responseType: 'blob', timeout: 120000,
  }),
};

// Dedicated monthly-cover archive (only the existing ydimage project).
const coverPath = (projectId, admin = false) => `/projects/${admin ? 'admin/' : ''}${encodeURIComponent(projectId)}/cover-images`;
export const projectCoverApi = {
  getProject: () => api.get('/projects/admin/cover-images/project'),
  list: (projectId, admin = false) => api.get(coverPath(projectId, admin)),
  save: (projectId, year, month, file, previousId) => {
    const data = new FormData();
    data.append('year', year);
    data.append('month', month);
    data.append('file', file);
    if (previousId) data.append('previousId', previousId);
    return api.post(coverPath(projectId, true), data, {
      headers: { 'Content-Type': 'multipart/form-data' }, timeout: 120000,
    });
  },
  remove: (projectId, id) => api.delete(`${coverPath(projectId, true)}/${encodeURIComponent(id)}`, { timeout: 120000 }),
  thumbnailUrl: (projectId, id) => `${API_BASE_URL}/api${coverPath(projectId)}/${encodeURIComponent(id)}/thumbnail`,
  adminThumbnail: (projectId, id) => api.get(`${coverPath(projectId, true)}/${encodeURIComponent(id)}/thumbnail`, {
    responseType: 'blob', timeout: 120000,
  }),
  download: (projectId, id, admin = false) => api.get(`${coverPath(projectId, admin)}/${encodeURIComponent(id)}/download`, {
    responseType: 'blob', timeout: 120000,
  }),
};

// Inquiry API
export const inquiryApi = {
  createInquiry: (data) => api.post('/inquiries', data),
  getInquiries: (page = 1, size = 10) => api.get(`/inquiries?page=${page}&size=${size}`),
  getInquiry: (id) => api.get(`/inquiries/${id}`),
  answerInquiry: (id, answer) => api.post(`/inquiries/${id}/answer`, { answer }),
  deleteInquiry: (id) => api.delete(`/inquiries/${id}`),
};

// Lantern API
export const lanternApi = {
  // 전체 연등 조회
  getLanterns: () =>
    api.get('/lanterns'),

  // 연등 하나 조회
  getLantern: (id) =>
    api.get(`/lanterns/${id}`),

  // 연등 만들기
  createLantern: (data) =>
    api.post('/lanterns', data),

  // 연등 삭제
  deleteLantern: (id) =>
    api.delete(`/lanterns/${id}`),
};

// Magazine API
export const magazineApi = {
  getMagazines: (page = 1, size = 9, category = '', year = '', month = '') => {
    const params = new URLSearchParams({ page, size });
    if (category) params.set('category', category);
    if (year) params.set('year', year);
    if (month) params.set('month', month);
    return api.get(`/magazines?${params.toString()}`);
  },
  getPublishedYears: () => api.get('/magazines/years'),
  getAdminMagazines: (page = 1, size = 20) =>
    api.get(`/magazines/admin?page=${page}&size=${size}`),
  getAdminMagazine: (id) => api.get(`/magazines/admin/${id}`),
  getMyMagazines: (page = 1, size = 20) => api.get(`/magazines/mine?page=${page}&size=${size}`),
  getMyMagazine: (id) => api.get(`/magazines/mine/${id}`),
  getMagazine: (id) => api.get(`/magazines/${id}`),
  createMagazine: (data) => api.post('/magazines', data),
  updateMagazine: (id, data) => api.put(`/magazines/${id}`, data),
  deleteMagazine: (id) => api.delete(`/magazines/${id}`),
};

// Home banner API
export const homeBannerApi = {
  getPublic: () => api.get('/home-banner'),
  getAdmin: () => api.get('/admin/home-banner'),
  save: (data) => api.put('/admin/home-banner', data),
  upload: (file) => {
    const data = new FormData();
    data.append('file', file);
    return api.post('/admin/home-banner/upload', data, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 120000,
    });
  },
};

// Home YouTube API
// Home project selection (independent of the full project list).
export const homeProjectsApi = {
  getPublic: () => api.get('/home-projects'),
  getAdmin: () => api.get('/admin/home-projects'),
  save: settings => api.put('/admin/home-projects', settings),
};

export const homeYoutubeApi = {
  getPublic: () => api.get('/home-youtube'),
  getAdmin: () => api.get('/admin/home-youtube'),
  save: (settings) => api.put('/admin/home-youtube', settings),
};

// Admin API
export const adminApi = {
  getUsers: (page = 1, size = 10) => api.get(`/admin/users?page=${page}&size=${size}`),
  getUser: (id) => api.get(`/admin/users/${id}`),
  createUser: (data) => api.post('/admin/users', data),
  updateUser: (id, data) => api.put(`/admin/users/${id}`, data),
  updateUserStatus: (id, status) => api.patch(`/admin/users/${id}/status`, { status }),
  updateUserRole: (id, role) => api.patch(`/admin/users/${id}/role`, { role }),
  deleteUser: (id) => api.delete(`/admin/users/${id}`),
  getStats: () => api.get('/admin/stats'),
};

export default api;
