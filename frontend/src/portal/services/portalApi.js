import axios from 'axios';

const api = axios.create({
    baseURL: 'http://localhost:5000/api', // Changed from remote to local for development
});

// Request interceptor to add token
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

// Response interceptor for error handling
api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            localStorage.removeItem('token');
            window.location.href = '/login';
        }
        return Promise.reject(error);
    }
);

// Portal specific services
export const portalServices = {
    getParticipants: () => api.get('/participants'),
    createParticipant: (data) => api.post('/participants', data),
    updateParticipant: (id, data) => api.put(`/participants/${id}`, data),
    deleteParticipant: (id) => api.delete(`/participants/${id}`),

    getCompanies: () => api.get('/companies'),
    createCompany: (data) => api.post('/companies', data),
    updateCompany: (id, data) => api.put(`/companies/${id}`, data),
    deleteCompany: (id) => api.delete(`/companies/${id}`),

    getAssessments: () => api.get('/assessments'),
};
export default api;
