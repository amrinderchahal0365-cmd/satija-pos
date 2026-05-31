'use client';

import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export function CopyButtonClient({ code }: { code: string }): JSX.Element {
  const [copied, setCopied] = useState(false);

  async function copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Older browsers — fall back to text selection so the user can copy manually
      const range = document.createRange();
      const span = document.createElement('span');
      span.textContent = code;
      document.body.appendChild(span);
      range.selectNode(span);
      window.getSelection()?.removeAllRanges();
      window.getSelection()?.addRange(range);
      document.body.removeChild(span);
    }
  }

  return (
    <Button
      variant="secondary"
      size="sm"
      onClick={copy}
      aria-label={copied ? 'Code copied' : `Copy code ${code}`}
    >
      {copied ? <><Check size={14} aria-hidden="true" /> Copied</> : <><Copy size={14} aria-hidden="true" /> Copy code</>}
    </Button>
  );
}
