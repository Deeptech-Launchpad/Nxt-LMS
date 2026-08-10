import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../api/api';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('lms_token');
    if (token) {
      checkAuth();
    } else {
      setLoading(false);
    }
  }, []);

  const checkAuth = async () => {
    try {
      console.log('checkAuth: Fetching /auth/me');
      const res = await api.get('/auth/me');
      console.log('checkAuth: Success, setting user:', res.data);
      setUser(res.data);
    } catch (err) {
      console.error('checkAuth: Failed', err);
      localStorage.removeItem('lms_token');
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  const login = async (userId, password) => {
    const res = await api.post('/auth/login', { userId, password });
    const token = res.data.token;
    localStorage.setItem('lms_token', token);
    api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    setUser(res.data.user);
    return res.data.user;
  };

  const requestOtp = async (email) => {
    const res = await api.post('/auth/request-otp', { email });
    return res.data;
  };

  const verifyOtp = async (email, otp) => {
    const res = await api.post('/auth/verify-otp', { email, otp });
    const token = res.data.token;
    localStorage.setItem('lms_token', token);
    api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    setUser(res.data.user);
    return res.data.user;
  };

  const googleLogin = async (idToken) => {
    const res = await api.post('/auth/google-login', { idToken });
    const token = res.data.token;
    localStorage.setItem('lms_token', token);
    api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    setUser(res.data.user);
    return res.data.user;
  };

  const logout = () => {
    localStorage.removeItem('lms_token');
    delete api.defaults.headers.common['Authorization'];
    setUser(null);
    window.location.href = '/login';
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, requestOtp, verifyOtp, googleLogin, logout, checkAuth }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
export default AuthContext;
