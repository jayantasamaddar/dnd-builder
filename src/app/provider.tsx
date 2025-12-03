"use client";

import { FormBuilderProvider } from "@/components/FormBuilder";
import { createContext, ReactNode } from "react";

export const AppContext = createContext({});

/** Provides all context to the application. Add other top-level contexts here.  */
export const AppProvider = ({ children }: { children: ReactNode }) => {
  return (
    <AppContext.Provider value={{}}>
      <FormBuilderProvider>{children}</FormBuilderProvider>
    </AppContext.Provider>
  );
};
