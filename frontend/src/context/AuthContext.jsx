
import { createContext, useContext, useState } from "react";
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const savedUser = sessionStorage.getItem("user");
    return savedUser ? JSON.parse(savedUser) : null;
  });

  const [token, setToken] = useState(() => {
    return sessionStorage.getItem("access_token");
  });

  function login(loginData) {
    setToken(loginData.access_token);
    setUser(loginData.user);

    sessionStorage.setItem("access_token", loginData.access_token);
    sessionStorage.setItem("user", JSON.stringify(loginData.user));
  }

  function logout() {
    setUser(null);
    setToken(null);

    sessionStorage.removeItem("access_token");
    sessionStorage.removeItem("user");
  }

  return (
    <AuthContext.Provider
      value={{ user, token, login, logout, isAuthenticated: !!token && !!user }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
