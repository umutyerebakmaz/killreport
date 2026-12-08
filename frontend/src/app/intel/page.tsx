'use client';

import { IntelResultView, IntelShareBar } from '@/components/Intel';
import {
  IntelReportTtl,
  useIntelAnalysisLazyQuery,
  useShareIntelReportMutation,
} from '@/generated/graphql';
import { useEffect, useState } from 'react';

const DEBOUNCE_MS = 400;

/**
 * Paste a D-scan, a Local list or both; the report updates as you type and
 * can be shared through a link that expires.
 */
export default function IntelPage() {
  const [text, setText] = useState('');
  const [link, setLink] = useState<string | null>(null);
  const [analyze, { data, error, loading }] = useIntelAnalysisLazyQuery({
    fetchPolicy: 'no-cache',
  });
  const [share, { loading: sharing, error: shareError }] =
    useShareIntelReportMutation();

  useEffect(() => {
    if (text.trim() === '') return;
    const timer = setTimeout(
      () => void analyze({ variables: { text } }),
      DEBOUNCE_MS,
    );
    return () => clearTimeout(timer);
  }, [text, analyze]);

  const onShare = async (ttl: IntelReportTtl) => {
    const result = await share({ variables: { text, ttl } });
    const id = result.data?.shareIntelReport.id;
    if (id) setLink(`${window.location.origin}/intel/${id}`);
  };

  const result = text.trim() === '' ? null : data?.intelAnalysis;

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-xl font-semibold">Intel Report</h1>
      <textarea
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          // A link belongs to the text it was shared from.
          setLink(null);
        }}
        placeholder="Paste a D-scan, a Local member list, or both"
        aria-label="D-scan or Local paste"
        rows={8}
        className="input font-mono text-xs"
      />
      {error && <p className="text-sm text-danger">{error.message}</p>}
      {loading && !result && (
        <p className="text-sm text-ink-muted">Analysing…</p>
      )}
      {result && (
        <>
          <IntelShareBar onShare={onShare} sharing={sharing} link={link} />
          {shareError && (
            <p className="text-sm text-danger">{shareError.message}</p>
          )}
          <IntelResultView result={result} />
        </>
      )}
    </div>
  );
}
