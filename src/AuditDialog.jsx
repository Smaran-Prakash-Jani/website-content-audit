import React, { useState } from 'react';
import { ExternalLink, Eye, EyeOff, Sparkles, X } from 'lucide-react';
import './audit.css';

const providerInfo = {
  openai: { label: 'OpenAI', modelUrl: 'https://platform.openai.com/docs/models', keyUrl: 'https://platform.openai.com/api-keys' },
  anthropic: { label: 'Claude (Anthropic)', modelUrl: 'https://platform.claude.com/docs/en/about-claude/models/overview', keyUrl: 'https://platform.claude.com/settings/keys' },
  gemini: { label: 'Gemini (Google)', modelUrl: 'https://ai.google.dev/gemini-api/docs/models', keyUrl: 'https://aistudio.google.com/api-keys' },
};

export default function AuditDialog({ page, onClose }) {
  const [provider, setProvider] = useState('openai');
  const [model, setModel] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const [running, setRunning] = useState(false);
  const info = providerInfo[provider];

  async function run(event) {
    event.preventDefault();
    setError('');
    setRunning(true);
    try {
      const response = await fetch('/api/audit', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ url: page.url, provider, model: model.trim(), apiKey: apiKey.trim() }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not complete the audit.');
      setApiKey('');
      setReport(data);
    } catch (failure) {
      setError(failure.message || 'Could not complete the audit.');
    } finally {
      setRunning(false);
    }
  }

  return <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget && !running) onClose(); }}>
    <div className="modal audit-modal" role="dialog" aria-modal="true" aria-labelledby="audit-title">
      <div className="modal-head">
        <div><span className="eyebrow">AI CONTENT AUDIT</span><h2 id="audit-title">{report ? 'Audit report' : 'Choose your AI model'}</h2><p>{page.title} · {page.url}</p></div>
        <button className="close-button" onClick={onClose} disabled={running} aria-label="Close"><X size={20}/></button>
      </div>
      {report ? <>
        <div className="audit-report-meta"><Sparkles size={17}/><span>{providerInfo[report.provider]?.label || report.provider} · {report.model}</span></div>
        <div className="audit-report">{report.report}</div>
        <div className="modal-actions"><button className="cancel-button" onClick={onClose}>Done</button><button className="primary-button" onClick={() => setReport(null)}><Sparkles size={16}/> Run another audit</button></div>
      </> : <form onSubmit={run}>
        <div className="audit-intro"><Sparkles size={18}/><span>Use your own AI account to review this page’s content and get practical recommendations.</span></div>
        <label>AI provider <span>*</span><select value={provider} onChange={event => { setProvider(event.target.value); setModel(''); setError(''); }}>
          {Object.entries(providerInfo).map(([value, item]) => <option key={value} value={value}>{item.label}</option>)}
        </select></label>
        <label>Model ID <span>*</span><input value={model} onChange={event => setModel(event.target.value)} placeholder="Enter a model available to your API key" autoComplete="off" required/></label>
        <a className="audit-help-link" href={info.modelUrl} target="_blank" rel="noopener noreferrer">See {info.label} models <ExternalLink size={13}/></a>
        <label>API key <span>*</span><div className="audit-key-field"><input type={showKey ? 'text' : 'password'} value={apiKey} onChange={event => setApiKey(event.target.value)} placeholder={`Paste your ${info.label} API key`} autoComplete="off" required/><button type="button" onClick={() => setShowKey(value => !value)} aria-label={showKey ? 'Hide API key' : 'Show API key'}>{showKey ? <EyeOff size={17}/> : <Eye size={17}/>}</button></div></label>
        <a className="audit-help-link" href={info.keyUrl} target="_blank" rel="noopener noreferrer">Get a {info.label} API key <ExternalLink size={13}/></a>
        <p className="audit-privacy">Your key is sent through this site’s server to {info.label} for this audit. It is not saved in the page inventory or your browser.</p>
        {error && <div className="form-error" role="alert">{error}</div>}
        <div className="modal-actions"><button type="button" className="cancel-button" onClick={onClose} disabled={running}>Skip for now</button><button className="primary-button" type="submit" disabled={running}>{running ? 'Auditing page...' : 'Run AI audit'}</button></div>
      </form>}
    </div>
  </div>;
}
