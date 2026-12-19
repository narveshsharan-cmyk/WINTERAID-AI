import { createContext, useCallback, useContext, useState } from 'react';
import { setApiRole } from '../services/api';
import { ROLE_PERMISSIONS } from '../utils/formatters';

const AppContext = createContext(null);

const ROLE_PROFILES = {
  Administrator: {
    name: 'Dr. Sarah Vance',
    title: 'Operations Director',
    initials: 'SV',
    email: 'admin@winteraid.org',
  },
  'NGO Manager': {
    name: 'Tariq Jamil',
    title: 'Regional Logistics Lead',
    initials: 'TJ',
    email: 'manager@winteraid.org',
  },
  Volunteer: {
    name: 'Zainab Khan',
    title: 'Field Convoy Volunteer',
    initials: 'ZK',
    email: 'volunteer@winteraid.org',
  },
};

export function AppProvider({ children }) {
  const [role, setRoleState] = useState('Administrator');
  const [globalSearch, setGlobalSearch] = useState('');
  const [toasts, setToasts] = useState([]);

  const setRole = useCallback((nextRole) => {
    setApiRole(nextRole);
    setRoleState(nextRole);
  }, []);

  const addToast = useCallback((message, type = 'success') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const value = {
    role,
    setRole,
    profile: ROLE_PROFILES[role],
    permissions: ROLE_PERMISSIONS[role],
    globalSearch,
    setGlobalSearch,
    toasts,
    addToast,
    dismissToast,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
