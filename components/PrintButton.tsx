'use client';

import React, { useEffect } from 'react';
import { Printer } from 'lucide-react';

interface PrintButtonProps {
  documentTitle?: string;
  className?: string;
  style?: React.CSSProperties;
}

export default function PrintButton({
  documentTitle,
  className = "statement-print-btn",
  style,
}: PrintButtonProps) {
  useEffect(() => {
    if (documentTitle) {
      document.title = documentTitle;
    }

    const handleBeforePrint = () => {
      if (documentTitle) {
        document.title = documentTitle;
      }
    };

    window.addEventListener('beforeprint', handleBeforePrint);
    return () => {
      window.removeEventListener('beforeprint', handleBeforePrint);
    };
  }, [documentTitle]);

  const handlePrint = () => {
    if (documentTitle) {
      document.title = documentTitle;
    }
    window.print();
  };

  return (
    <button
      type="button"
      className={className}
      style={style}
      onClick={handlePrint}
    >
      <Printer size={15} />
      Print / Save as PDF
    </button>
  );
}
