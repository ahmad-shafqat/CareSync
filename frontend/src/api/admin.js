import axios from "axios";

const BASE = `${import.meta.env.VITE_API_URL || "http://localhost:5000/api"}/admin`;

export const getPendingDoctors = (token) => {
  return axios.get(`${BASE}/doctors/pending`, {
    headers: { Authorization: `Bearer ${token}` },
  });
};

export const approveDoctor = (id, token) => {
  return axios.patch(
    `${BASE}/doctors/${id}/approve`,
    {},
    { headers: { Authorization: `Bearer ${token}` } },
  );
};

export const rejectDoctor = (id, token) => {
  return axios.patch(
    `${BASE}/doctors/${id}/reject`,
    {},
    { headers: { Authorization: `Bearer ${token}` } },
  );
};
