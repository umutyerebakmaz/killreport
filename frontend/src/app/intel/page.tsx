'use client';

import { IntelTtlPicker } from '@/components/Intel';
import {
  IntelReportTtl,
  useShareIntelReportMutation,
} from '@/generated/graphql';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

/**
 * Paste a D-scan, a Local list or both: the report is saved at once and its
 * page opens, so the address bar holds the link to share.
 */
export default function IntelPage() {
  const router = useRouter();
  const [text, setText] = useState('');
  const [ttl, setTtl] = useState(IntelReportTtl.OneDay);
  const [share, { loading, error }] = useShareIntelReportMutation();

  const createReport = async (paste: string) => {
    if (paste.trim() === '' || loading) return;
    // A failed share is shown through `error`; there is nowhere to go.
    const result = await share({ variables: { text: paste, ttl } }).catch(
      () => null,
    );
    const id = result?.data?.shareIntelReport.id;
    if (id) router.push(`/intel/${id}`);
  };

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-xl font-semibold">Intel Report</h1>
      <IntelTtlPicker value={ttl} onChange={setTtl} />
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        onPaste={(e) => {
          // The pasted text replaces the selection, so build what the box
          // will hold rather than reading state that has not updated yet.
          const box = e.currentTarget;
          const pasted = e.clipboardData.getData('text');
          void createReport(
            box.value.slice(0, box.selectionStart) +
              pasted +
              box.value.slice(box.selectionEnd),
          );
        }}
        placeholder="Paste a D-scan, a Local member list, or both"
        aria-label="D-scan or Local paste"
        rows={12}
        disabled={loading}
        className="input font-mono text-xs"
      />
      <div className="flex items-center gap-3">
        <button
          type="button"
          disabled={loading || text.trim() === ''}
          onClick={() => void createReport(text)}
          className="button button-sm button-primary"
        >
          Create report
        </button>
        {loading && <p className="text-sm text-ink-muted">Analysing…</p>}
      </div>
      {error && <p className="text-sm text-danger">{error.message}</p>}
    </div>
  );
}
