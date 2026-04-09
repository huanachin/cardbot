/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, ReactNode } from "react";

interface UserContextType {
  userName: string;
  setUserName: (name: string) => void;
}

const UserContext = createContext<UserContextType | undefined>(undefined);

const STORAGE_KEY = "card_app_user_name";

export function UserProvider({ children }: { children: ReactNode }) {
  const [userName, setUserNameState] = useState<string>(
    () => localStorage.getItem(STORAGE_KEY) ?? "",
  );

  const setUserName = (name: string) => {
    localStorage.setItem(STORAGE_KEY, name);
    setUserNameState(name);
  };

  return (
    <UserContext.Provider value={{ userName, setUserName }}>
      {children}
    </UserContext.Provider>
  );
}

export function useUser() {
  const ctx = useContext(UserContext);
  if (!ctx) throw new Error("useUser must be used within a UserProvider");
  return ctx;
}
