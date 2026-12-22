import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import type { Usuario, AuthContextType } from '../types/auth.types';
import { tokenStorage, onSessionExpired } from '../services/tokenStorage';
import { verificarSesionTraccar, logoutTraccar, obtenerSesionLocal } from '../services/traccarAuth';

const AuthContext = createContext<AuthContextType | null>(null);

interface AuthProviderProps {
  children: React.ReactNode;
}

/**
 * Proveedor Global de Autenticación (`AuthProvider`).
 *
 * Administra el estado de la sesión validado contra el backend de Traccar,
 * sincronizándolo con `tokenStorage` y escuchando expiraciones o cierres de sesión.
 */
export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [token, setToken] = useState<string | null>(() => tokenStorage.getToken());
  const [user, setUser] = useState<Usuario | null>(() => tokenStorage.getUser());
  const [sessionExpiredFlag, setSessionExpiredFlag] = useState(false);
  const [comprobada, setComprobada] = useState(false);

  // Verificar la sesión con el backend de Traccar al montar la aplicación
  useEffect(() => {
    let activo = true;

    const comprobarSesion = async () => {
      // Modo local (servidor sin Traccar): entrar sin login
      const local = await obtenerSesionLocal();
      if (!activo) return;
      if (local) {
        tokenStorage.setSession(local.token, local.user);
        setToken(local.token);
        setUser(local.user);
        setComprobada(true);
        return;
      }

      // Si hay datos locales o cookies de sesión previas, validar contra Traccar
      if (tokenStorage.getUser() || tokenStorage.getToken()) {
        const usuarioTraccar = await verificarSesionTraccar();
        if (!activo) return;

        if (usuarioTraccar) {
          setUser(usuarioTraccar);
          tokenStorage.setUser(usuarioTraccar);
        } else {
          // Sesión no válida en Traccar
          tokenStorage.clear();
          setToken(null);
          setUser(null);
        }
      }
      setComprobada(true);
    };

    comprobarSesion();

    return () => {
      activo = false;
    };
  }, []);

  // Suscribirse a eventos de expiración de sesión (ej. 401 detectado a mitad de uso)
  useEffect(() => {
    const unsubscribe = onSessionExpired(() => {
      setToken(null);
      setUser(null);
      setSessionExpiredFlag(true);
    });
    return unsubscribe;
  }, []);

  const login = (newToken: string, usuario: Usuario) => {
    tokenStorage.setSession(newToken, usuario);
    setToken(newToken);
    setUser(usuario);
    setSessionExpiredFlag(false);
  };

  const logout = () => {
    logoutTraccar();
    setToken(null);
    setUser(null);
  };

  const value: AuthContextType = useMemo(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(user),
      isAdmin: user?.rol === 'ADMIN' || Boolean(user?.administrator),
      sessionExpiredFlag,
      login,
      logout,
    }),
    [user, token, sessionExpiredFlag]
  );

  // No renderizar rutas hasta saber si hay sesión (evita el salto a /login en modo local)
  if (!comprobada) return null;

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

/**
 * Hook personalizado para consumir el contexto de autenticación en cualquier componente.
 *
 * @throws Error si se invoca fuera de un `AuthProvider`.
 */
export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth debe utilizarse dentro de un AuthProvider.');
  }
  return context;
};

export default AuthContext;
