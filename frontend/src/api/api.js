import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5001/api';

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add token to requests
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('lms_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
    console.log(`api.js: Request ${config.method.toUpperCase()} ${config.url} with token: ...${token.substring(token.length - 10)}`);
  } else {
    console.log(`api.js: Request ${config.method.toUpperCase()} ${config.url} without token`);
  }
  return config;
});

// Handle unauthorized responses
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      console.warn('api.js: Received 401 Unauthorized. Clearing local storage and redirecting.');
      localStorage.removeItem('lms_token');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;
