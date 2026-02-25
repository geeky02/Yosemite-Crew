"use client";
import React, { useEffect } from "react";

import Header from "@/app/ui/layout/Header/Header";
import { useAuthStore } from "@/app/stores/authStore";
import Sidebar from "@/app/ui/layout/Sidebar/Sidebar";
import "@stripe/connect-js";

const isAuthGuardDisabled = process.env.NEXT_PUBLIC_DISABLE_AUTH_GUARD === "true";

const SessionInitializer = ({ children }: { children: React.ReactNode }) => {
  const status = useAuthStore((s) => s.status);

  useEffect(() => {
    if (isAuthGuardDisabled) return;
    void useAuthStore.getState().checkSession();
  }, []);

  const isChecking = !isAuthGuardDisabled && (status === "idle" || status === "checking");

  return (
    <div className="flex h-screen flex-1 lg:overflow-hidden">
      <Sidebar />

      <div className="flex flex-col flex-1">
        <Header user />

        <div className="pt-20 flex-1 lg:pt-0 lg:overflow-y-scroll">
          {isChecking ? null : children}
        </div>
      </div>
    </div>
  );
};

export default SessionInitializer;
