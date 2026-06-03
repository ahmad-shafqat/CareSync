import axios from "axios";

const BASE = `${import.meta.env.VITE_API_URL || "http://localhost:5000/api"}/appointments`;

export const bookAppointment = (data, token) => {
  return axios.post(`${BASE}/`, data, { headers: { Authorization: `Bearer ${token}` } });
};

export const getPatientAppointments = (token) => {
  return axios.get(`${BASE}/patient`, { headers: { Authorization: `Bearer ${token}` } });
};

export const getDoctorAppointments = (token) => {
  return axios.get(`${BASE}/doctor`, { headers: { Authorization: `Bearer ${token}` } });
};

export const updateAppointmentStatus = (id, status, token) => {
  return axios.patch(`${BASE}/${id}/status`, { status }, { headers: { Authorization: `Bearer ${token}` } });
};

export const createReview = (data, token) => {
  const REVIEW_BASE = `${import.meta.env.VITE_API_URL || "http://localhost:5000/api"}/reviews`;
  return axios.post(`${REVIEW_BASE}/`, data, { headers: { Authorization: `Bearer ${token}` } });
};
