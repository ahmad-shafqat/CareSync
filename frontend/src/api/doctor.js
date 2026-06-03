import axios from "axios";

const BASE = `${import.meta.env.VITE_API_URL || "http://localhost:5000/api"}/doctors`;

export const saveDoctorProfile = (data, token) => {
  return axios.post(`${BASE}/profile`, data, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
};

export const saveOnboardingProgress = (data, token) => {
  return axios.post(`${BASE}/onboarding/progress`, data, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
};

export const getMyDoctorProfile = (token) => {
  return axios.get(`${BASE}/profile/me`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
};

export const getSpecializations = () => {
  return axios.get(`${BASE}/specializations`);
};
