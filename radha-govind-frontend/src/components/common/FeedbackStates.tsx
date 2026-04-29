"use client";
import React from "react";

// ===== API ERROR STATE =====
export function ApiError({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-6">
      <div className="w-16 h-16 bg-red-50 dark:bg-red-900/20 rounded-full flex items-center justify-center mb-4">
        <svg className="w-8 h-8 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
        </svg>
      </div>
      <p className="text-sm font-semibold text-gray-800 dark:text-gray-200 mb-1">Something went wrong</p>
      <p className="text-xs text-gray-500 dark:text-gray-400 text-center max-w-sm mb-4">{message}</p>
      {onRetry && (
        <button onClick={onRetry} className="px-4 py-2 text-xs font-semibold bg-gray-900 dark:bg-white text-white dark:text-gray-900 rounded-lg hover:opacity-90 transition-opacity">
          Try Again
        </button>
      )}
    </div>
  );
}

// ===== EMPTY STATE =====
export function EmptyState({ icon, title, description }: { icon?: string; title: string; description?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-6">
      <div className="w-16 h-16 bg-gray-50 dark:bg-gray-800 rounded-full flex items-center justify-center mb-4 text-2xl">
        {icon || "📭"}
      </div>
      <p className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1">{title}</p>
      {description && <p className="text-xs text-gray-400 text-center max-w-sm">{description}</p>}
    </div>
  );
}

// ===== SKELETON ROWS =====
export function SkeletonRows({ cols = 6, rows = 5 }: { cols?: number; rows?: number }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, ri) => (
        <tr key={ri} className="animate-pulse">
          {Array.from({ length: cols }).map((_, ci) => (
            <td key={ci} className="px-4 py-3">
              <div className={`h-3 bg-gray-200 dark:bg-gray-700 rounded-full ${ci === 0 ? "w-12" : ci === cols - 1 ? "w-16" : "w-24"}`} />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

// ===== INLINE STATUS BADGE =====
export function StatusBadge({ type, label }: { type: "success" | "warning" | "error" | "info"; label: string }) {
  const styles = {
    success: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
    warning: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400",
    error: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
    info: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  };
  return (
    <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${styles[type]}`}>
      {label}
    </span>
  );
}

// ===== TOAST NOTIFICATION =====
export function useToast() {
  const [toasts, setToasts] = React.useState<Array<{ id: number; message: string; type: "success" | "error" | "info" }>>([]);

  const addToast = React.useCallback((message: string, type: "success" | "error" | "info" = "info") => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 4000);
  }, []);

  const ToastContainer = React.useCallback(() => (
    <div className="fixed bottom-6 right-6 z-[9999] space-y-2">
      {toasts.map(t => (
        <div key={t.id} className={`px-5 py-3 rounded-xl shadow-lg text-sm font-medium animate-in slide-in-from-right duration-300 border ${
          t.type === "success" ? "bg-green-50 text-green-800 border-green-200 dark:bg-green-900/80 dark:text-green-200 dark:border-green-700" :
          t.type === "error" ? "bg-red-50 text-red-800 border-red-200 dark:bg-red-900/80 dark:text-red-200 dark:border-red-700" :
          "bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-900/80 dark:text-blue-200 dark:border-blue-700"
        }`}>
          {t.type === "success" ? "✅" : t.type === "error" ? "❌" : "ℹ️"} {t.message}
        </div>
      ))}
    </div>
  ), [toasts]);

  return { addToast, ToastContainer };
}
