import axios from 'axios';

export const BASE_URL =
  (window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1')
    ? '/api-external'
    : 'https://api.digiready.thepotentia.com';

const api = axios.create({
  baseURL: BASE_URL,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

/* 🔥 ADD THIS INTERCEPTOR */
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token'); // 👈 token ka key check karo

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// 1. Start Session
export const startSession = async (data) => {
  const response = await api.post('/session/start', data);
  return response.data;
};

// baaki sab same
export const getCaselet = async (sessionId) =>
  (await api.get(`/session/${sessionId}/caselet`)).data;

export const getBEIQuestions = async (sessionId) =>
  (await api.get(`/session/${sessionId}/bei-questions`)).data;

export const getNextBEIQuestion = async (sessionId, previousAnswer) =>
  (await api.post(`/session/${sessionId}/bei-next-question`, {
    previous_answer: previousAnswer,
  })).data;

export const getTimeLeft = async (sessionId) =>
  (await api.get(`/session/${sessionId}/time-left`)).data;

export const submitAssessment = async (sessionId, data) =>
  (await api.post(`/session/${sessionId}/submit`, data)).data;

export const getSessionStatus = async (sessionId) =>
  (await api.get(`/session/${sessionId}/status`)).data;

export const getResults = async (sessionId, scoringJobId) =>
  (await api.get(`/session/${sessionId}/results/${scoringJobId}`)).data;

export default api;
