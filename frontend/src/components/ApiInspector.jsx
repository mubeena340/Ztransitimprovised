import React, { useState } from 'react';
import { Code2, ChevronDown, ChevronUp } from 'lucide-react';

export default function ApiInspector({ apiMeta }) {
  const [open, setOpen] = useState(false);
  if (!apiMeta) return null;

  return (
    <div className="api-inspector">
      <button type="button" className="api-inspector-toggle" onClick={() => setOpen((v) => !v)}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Code2 size={16} />
          <span>Live Open-Source API Response</span>
        </span>
        {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>
      {open && <pre className="api-inspector-pre">{JSON.stringify(apiMeta, null, 2)}</pre>}
    </div>
  );
}
