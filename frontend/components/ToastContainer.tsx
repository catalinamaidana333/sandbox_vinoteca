"use client";

import React from "react";
import { useSandbox } from "@/context/SandboxContext";

export function ToastContainer() {
  const { toasts, dismissToast } = useSandbox();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0"
    >
      {toasts.map((toast) => {
        const accent =
          toast.type === "success"
            ? "border-[#1E3F32]/30 bg-white text-[#1E3F32]"
            : toast.type === "error"
              ? "border-[#6B1D2F]/35 bg-white text-[#6B1D2F]"
              : "border-[#B8860B]/35 bg-white text-[#8A6305]";

        const dot =
          toast.type === "success"
            ? "bg-[#1E3F32]"
            : toast.type === "error"
              ? "bg-[#6B1D2F]"
              : "bg-[#B8860B]";

        return (
          <div
            key={toast.id}
            className={`flex items-start justify-between gap-3 rounded-xl border p-3.5 shadow-lg ${accent}`}
          >
            <div className="flex items-start gap-2.5">
              <span
                className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${dot}`}
              />
              <div>
                <p className="text-xs font-semibold text-[#2A1F1D]">
                  {toast.title}
                </p>
                {toast.description && (
                  <p className="mt-0.5 text-xs leading-relaxed text-[#6B5B57]">
                    {toast.description}
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="cursor-pointer rounded p-1 text-[#6B5B57] hover:bg-[#F3EDE4] hover:text-[#2A1F1D]"
              aria-label="Cerrar notificación"
            >
              <svg
                viewBox="0 0 20 20"
                fill="currentColor"
                className="h-3.5 w-3.5"
              >
                <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
              </svg>
            </button>
          </div>
        );
      })}
    </div>
  );
}
