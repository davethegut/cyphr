import { useCallback, useMemo, useRef, useState } from 'react';
import type { DissectionToken } from '../types';
import './DissectionEditor.css';

interface DissectionEditorProps {
  value: string;
  onChange: (value: string) => void;
  dissection?: DissectionToken[];
  readOnly?: boolean;
  scanning?: boolean;
  placeholder?: string;
  lineNumbers?: boolean;
}

interface Segment {
  text: string;
  token?: DissectionToken;
}

function buildSegments(command: string, tokens: DissectionToken[]): Segment[] {
  if (!command) return [{ text: '' }];
  const sorted = [...tokens].sort((a, b) => a.start - b.start);
  const segments: Segment[] = [];
  let cursor = 0;

  for (const token of sorted) {
    if (token.start < cursor) continue;
    if (token.start > cursor) {
      segments.push({ text: command.slice(cursor, token.start) });
    }
    segments.push({
      text: command.slice(token.start, token.end),
      token,
    });
    cursor = token.end;
  }
  if (cursor < command.length) {
    segments.push({ text: command.slice(cursor) });
  }
  return segments.length ? segments : [{ text: command }];
}

export function DissectionEditor({
  value,
  onChange,
  dissection = [],
  readOnly = false,
  scanning = false,
  placeholder = '',
  lineNumbers = true,
}: DissectionEditorProps) {
  const [tooltip, setTooltip] = useState<DissectionToken | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const segments = useMemo(() => buildSegments(value, dissection), [value, dissection]);
  const lines = Math.max(value.split('\n').length, 1);

  const syncScroll = useCallback((e: React.UIEvent<HTMLTextAreaElement>) => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = e.currentTarget.scrollTop;
      scrollRef.current.scrollLeft = e.currentTarget.scrollLeft;
    }
  }, []);

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => onChange(e.target.value),
    [onChange],
  );

  const interactiveDissection = dissection.length > 0 && !scanning;

  return (
    <div
      className={`dissection-editor ${scanning ? 'dissection-editor--scanning' : ''} ${interactiveDissection ? 'dissection-editor--interactive' : ''}`}
    >
      {lineNumbers && (
        <div className="dissection-editor__gutter" aria-hidden>
          {Array.from({ length: lines }, (_, i) => (
            <span key={i}>{i + 1}</span>
          ))}
        </div>
      )}
      <div className="dissection-editor__body">
        <div className="dissection-editor__scroll" ref={scrollRef} aria-hidden>
          <pre className="dissection-editor__code">
            <code>
              {segments.map((seg, i) =>
                seg.token ? (
                  <mark
                    key={i}
                    className={`dissection-token dissection-token--${seg.token.severity}`}
                    onMouseEnter={() => setTooltip(seg.token ?? null)}
                    onMouseLeave={() => setTooltip(null)}
                    onFocus={() => setTooltip(seg.token ?? null)}
                    onBlur={() => setTooltip(null)}
                    tabIndex={0}
                  >
                    {seg.text}
                  </mark>
                ) : (
                  <span key={i}>{seg.text}</span>
                ),
              )}
              {'\n'}
            </code>
          </pre>
        </div>
        <textarea
          className="dissection-editor__input"
          value={value}
          onChange={handleChange}
          onScroll={syncScroll}
          readOnly={readOnly}
          placeholder={placeholder}
          spellCheck={false}
          aria-label="Command input"
        />
        {scanning && <div className="dissection-editor__sweep" aria-hidden />}
      </div>
      {tooltip && (
        <div className="dissection-tooltip" role="tooltip">
          <strong>{tooltip.token}</strong>
          <p>{tooltip.note}</p>
        </div>
      )}
    </div>
  );
}
