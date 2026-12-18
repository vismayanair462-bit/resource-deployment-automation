
import axios from "axios";

const API = axios.create({
  baseURL: "http://127.0.0.1:8000",
});

// Attach JWT token to every API request
API.interceptors.request.use(
  (config) => {
    const token = sessionStorage.getItem("access_token");

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Handle expired or invalid JWT tokens
API.interceptors.response.use(
  (response) => response,
  (error) => {
    const isLoginRequest = error.config?.url?.includes("/login");

    if (error.response?.status === 401 && !isLoginRequest) {
      sessionStorage.removeItem("access_token");
      sessionStorage.removeItem("user");

      window.location.reload();
    }

    return Promise.reject(error);
  }
);

export const getUsers = () => API.get("/users");
export const createUser = (data) => API.post("/users", data);
export const updateUser = (userId, data) =>
  API.put(`/users/${userId}`, data);
export const deleteUser = (userId) =>
  API.delete(`/users/${userId}`);

// User login
export const loginUser = (credentials) => {
  return API.post("/login", credentials);
};

// Fetch processing history
export const getProcessingHistory = () => {
  return API.get("/processing-history");
};

// Fetch email logs
export const getEmailLogs = () => {
  return API.get("/email-logs");
};

// Fetch saved employee mappings
export const getEmployeeMappings = () => {
  return API.get("/employee-mappings");
};

// Update an employee mapping
export const updateEmployeeMapping = (id, data) => {
  return API.put(`/employee-mappings/${id}`, data);
};

// Delete an employee mapping
export const deleteEmployeeMapping = (id) => {
  return API.delete(`/employee-mappings/${id}`);
};

// Fetch saved email configuration
export const getEmailConfiguration = () =>
  API.get("/email-configuration");

// Save email configuration
export const saveEmailConfiguration = (data) =>
  API.put("/email-configuration", data);

// Fetch application preferences
export const getApplicationPreferences = () => {
  return API.get("/application-preferences");
};

// Save application preferences
export const saveApplicationPreferences = (data) => {
  return API.put("/application-preferences", data);
};

export default API;
