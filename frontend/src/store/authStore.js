import { create } from "zustand";
import axios from "axios";

const useAuthStore = create((set, get) => ({
  user: null,
  token: localStorage.getItem("token") || null,
  loading: true,

  login: (user, token) => {
    localStorage.setItem("token", token);
    set({ user, token });
  },

  setUser: (user) => {
    set({ user });
  },

  logout: () => {
    localStorage.removeItem("token");
    set({ user: null, token: null });
  },

// Fetch user details using the token
  fetchUser: async () => {
    try {
      const token = get().token;

      if (!token) {
        set({ user: null, loading: false });
        return;
      }

      const res = await axios.get("http://localhost:5000/api/users/profile", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      set({ user: res.data.user, loading: false });
    } catch (err) {
      // If the server explicitly rejected the token (401), clear it.
      if (err?.response?.status === 401) {
        set({ user: null, token: null, loading: false });
        localStorage.removeItem("token");
      } else {
        // For other errors (network, 5xx), don't remove token immediately.
        set({ user: null, loading: false });
      }
    }
  },
}));

export default useAuthStore;