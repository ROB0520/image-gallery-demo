import { useEffect } from 'react'

export default function FlashMessage({ flash, onDismiss }) {
  useEffect(() => {
    if (flash) {
      const timer = setTimeout(onDismiss, 5000);
      return () => clearTimeout(timer);
    }
  }, [flash, onDismiss]);

  if (!flash) return null;

  const isSuccess = flash.type === 'success';

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-4">
      <div
        className={`px-4 py-3 rounded-lg text-sm font-medium flex items-center gap-2 ${
          isSuccess
            ? 'bg-green-50 text-green-700 border border-green-200'
            : 'bg-red-50 text-red-700 border border-red-200'
        }`}
      >
        {isSuccess ? (
          <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        ) : (
          <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        )}
        <span>{flash.message}</span>
        <button onClick={onDismiss} className="ml-auto text-current opacity-60 hover:opacity-100 transition-opacity">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  );
}
