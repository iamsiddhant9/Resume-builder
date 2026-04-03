import React, { useState, useRef, useCallback, memo } from "react";
import {
  FileText, Briefcase, Rocket, GraduationCap,
  Plus, X, Download, Loader2, Sparkles, User
} from "lucide-react";
import './ResumeBuilder.css';

/* ─── Toast ─────────────────────────────────────────────────── */
function useToast() {
  const [toast, setToast] = useState(null);

  const show = useCallback((msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  }, []);

  const Toast = toast ? (
    <div style={{
      position: 'fixed', bottom: 28, right: 28, zIndex: 9999,
      background: toast.type === 'success'
        ? 'linear-gradient(135deg,rgba(0,240,255,0.15),rgba(112,0,255,0.15))'
        : 'rgba(255,51,102,0.15)',
      border: `1px solid ${toast.type === 'success' ? 'rgba(0,240,255,0.3)' : 'rgba(255,51,102,0.3)'}`,
      color: '#fff', borderRadius: 12, padding: '12px 20px',
      fontSize: 13, fontWeight: 600, backdropFilter: 'blur(16px)',
      boxShadow: '0 8px 32px rgba(0,0,0,0.4)',
      animation: 'fadeUp 0.3s ease both',
    }}>
      {toast.type === 'success' ? '✓ ' : '✕ '}{toast.msg}
    </div>
  ) : null;

  return { success: (m) => show(m, 'success'), error: (m) => show(m, 'error'), Toast };
}

/* ─── API ────────────────────────────────────────────────────── */
async function generateResume(payload) {
  const resp = await fetch('http://localhost:5001/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!resp.ok) {
    const e = await resp.json().catch(() => ({}));
    throw new Error(e.error || `Server error ${resp.status}`);
  }
  return resp.json();
}

/* ─── Field (single line input) ─────────────────────────────── */
const Field = memo(function Field({ label, value, onChange }) {
  return (
    <input
      className="entry-input"
      placeholder={label}
      value={value}
      onChange={e => onChange(e.target.value)}
    />
  );
});

/* ─── EntryCard ──────────────────────────────────────────────── */
const EntryCard = memo(function EntryCard({ entry, labels, onUpdate, onRemove }) {
  const upd = (field) => useCallback((v) => onUpdate(entry.id, field, v), [entry.id, onUpdate]);

  return (
    <div className="entry-card">
      <Field label={labels[0]} value={entry.title} onChange={useCallback(v => onUpdate(entry.id, 'title', v), [entry.id, onUpdate])} />
      <Field label={labels[1]} value={entry.sub}   onChange={useCallback(v => onUpdate(entry.id, 'sub',   v), [entry.id, onUpdate])} />
      <Field label={labels[2]} value={entry.date}  onChange={useCallback(v => onUpdate(entry.id, 'date',  v), [entry.id, onUpdate])} />

      {/* Multi-line desc textarea */}
      <textarea
        className="entry-input"
        placeholder={labels[3]}
        value={entry.desc}
        onChange={e => onUpdate(entry.id, 'desc', e.target.value)}
        rows={2}
        style={{ resize: 'vertical', fontFamily: 'inherit', lineHeight: 1.5 }}
      />

      <span className="entry-remove" onClick={() => onRemove(entry.id)}>
        <X size={12} />
      </span>
    </div>
  );
});

/* ─── Section ────────────────────────────────────────────────── */
const Section = memo(function Section({ icon, title, entries, labels, onUpdate, onAdd, onRemove }) {
  return (
    <div className="section-card">
      <h3>{icon}{title}</h3>
      {entries.map(e => (
        <EntryCard key={e.id} entry={e} labels={labels} onUpdate={onUpdate} onRemove={onRemove} />
      ))}
      <button className="add-btn" onClick={onAdd}>
        <Plus size={13} /> Add {title}
      </button>
    </div>
  );
});

/* ─── Skills Editor ──────────────────────────────────────────── */
function SkillsEditor({ skills, onChange }) {
  const [raw, setRaw] = useState(skills.join(', '));

  const handleChange = (v) => {
    setRaw(v);
    onChange(v.split(',').map(s => s.trim()).filter(Boolean));
  };

  return (
    <div className="section-card">
      <h3><Sparkles size={15} />Technical Skills</h3>
      <input
        className="entry-input"
        style={{ width: '100%', marginBottom: 0 }}
        placeholder="React, Node.js, Python, Docker…  (comma-separated)"
        value={raw}
        onChange={e => handleChange(e.target.value)}
      />
      {skills.length > 0 && (
        <div style={{ marginTop: 10, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {skills.map((s, i) => (
            <span key={i} style={{
              background: 'rgba(0,240,255,0.08)', border: '1px solid rgba(0,240,255,0.2)',
              color: 'var(--accent)', borderRadius: 99, padding: '2px 10px', fontSize: 11, fontWeight: 600,
            }}>{s}</span>
          ))}
        </div>
      )}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
   Main Component
═══════════════════════════════════════════════════════════════ */
export default function ResumeBuilder() {
  const { success, error: toastError, Toast } = useToast();
  const previewRef = useRef(null);
  const [exporting, setExporting] = useState(false);

  /* AI drawer state */
  const [showAiDrawer, setShowAiDrawer] = useState(false);
  const [aiRole,    setAiRole]    = useState('');
  const [aiProject, setAiProject] = useState('');
  const [aiExp,     setAiExp]     = useState('');
  const [aiLoading, setAiLoading] = useState(false);

  /* Resume data */
  const [profile, setProfile] = useState({
    name: '', email: '', phone: '', github: '', linkedin: '', location: '',
    summary: '',
    skills: ['React', 'Node.js', 'TypeScript', 'Python'],
  });

  const newEntry  = () => ({ id: Date.now() + Math.random(), title: '', sub: '', date: '', desc: '' });
  const [experience, setExperience] = useState([newEntry()]);
  const [projects,   setProjects]   = useState([newEntry()]);
  const [education,  setEducation]  = useState([newEntry()]);

  /* Generic updater helpers */
  const makeUpdater = (setter) => useCallback(
    (id, field, v) => setter(prev => prev.map(e => e.id === id ? { ...e, [field]: v } : e)), []
  );
  const makeRemover = (setter) => useCallback(
    (id) => setter(prev => prev.length > 1 ? prev.filter(e => e.id !== id) : prev), []
  );
  const makeAdder = (setter) => useCallback(() => setter(prev => [...prev, newEntry()]), []);

  const updExp = useCallback((id, f, v) => setExperience(p => p.map(e => e.id===id ? {...e,[f]:v} : e)), []);
  const updProj= useCallback((id, f, v) => setProjects(p => p.map(e => e.id===id ? {...e,[f]:v} : e)), []);
  const updEdu = useCallback((id, f, v) => setEducation(p => p.map(e => e.id===id ? {...e,[f]:v} : e)), []);
  const rmExp  = useCallback((id) => setExperience(p => p.length>1 ? p.filter(e=>e.id!==id) : p), []);
  const rmProj = useCallback((id) => setProjects(p => p.length>1 ? p.filter(e=>e.id!==id) : p), []);
  const rmEdu  = useCallback((id) => setEducation(p => p.length>1 ? p.filter(e=>e.id!==id) : p), []);
  const addExp = useCallback(() => setExperience(p => [...p, newEntry()]), []);
  const addProj= useCallback(() => setProjects(p => [...p, newEntry()]), []);
  const addEdu = useCallback(() => setEducation(p => [...p, newEntry()]), []);

  /* AI Generate */
  const handleGenerate = async () => {
    if (!aiRole.trim() && !aiProject.trim()) {
      toastError('Please fill in at least a target role or project.');
      return;
    }
    setAiLoading(true);
    try {
      const result = await generateResume({
        target_role: aiRole || 'Software Engineer',
        highlight_project: aiProject,
        highlight_experience: aiExp,
      });

      if (result.summary)           setProfile(p => ({ ...p, summary: result.summary }));
      if (result.experience?.length) setExperience(result.experience.map((e, i) => ({ ...e, id: Date.now() + i })));
      if (result.projects?.length)   setProjects(result.projects.map((e, i) => ({ ...e, id: Date.now() + 100 + i })));
      if (result.education?.length)  setEducation(result.education.map((e, i) => ({ ...e, id: Date.now() + 200 + i })));

      setShowAiDrawer(false);
      success('Resume generated! Review and personalise the fields below.');
    } catch (err) {
      toastError(err?.message ?? 'AI generation failed. Try again.');
    } finally {
      setAiLoading(false);
    }
  };

  /* PDF Export */
  const handleExport = async () => {
    if (!previewRef.current) return;
    setExporting(true);
    try {
      const [{ default: html2canvas }, { default: jsPDF }] = await Promise.all([
        import('html2canvas'), import('jspdf'),
      ]);
      const canvas = await html2canvas(previewRef.current, {
        scale: 2, useCORS: true, backgroundColor: '#ffffff',
      });
      const pdf    = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageW  = pdf.internal.pageSize.getWidth();
      const pageH  = pdf.internal.pageSize.getHeight();
      const imgH   = (canvas.height * pageW) / canvas.width;
      let y = 0;
      while (y < imgH) {
        pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, -y, pageW, imgH);
        y += pageH;
        if (y < imgH) pdf.addPage();
      }
      pdf.save(`resume-${(profile.name || 'download').toLowerCase().replace(/\s+/g, '-')}.pdf`);
      success('PDF downloaded!');
    } catch {
      toastError('Export failed. Try again.');
    } finally {
      setExporting(false);
    }
  };

  const contactLine = [profile.email, profile.phone, profile.linkedin, profile.github, profile.location]
    .filter(Boolean).join(' | ');

  /* ─── Render ─────────────────────────────────────────────── */
  return (
    <>
      {/* Atmospheric orbs */}
      <div className="background-elements" aria-hidden="true">
        <div className="orb orb-1" />
        <div className="orb orb-2" />
      </div>

      {/* Toast */}
      {Toast}

      {/* AI Modal */}
      {showAiDrawer && (
        <div className="ai-overlay" onClick={() => setShowAiDrawer(false)}>
          <div className="ai-modal" onClick={e => e.stopPropagation()}>
            <h3><Sparkles size={16} color="var(--accent)" /> Generate with AI</h3>
            <p>Answer 3 quick questions and Groq will auto-fill a tailored resume for you instantly.</p>

            {[
              { label: 'Target Role *', placeholder: 'e.g. Backend Engineer Intern at Google', value: aiRole, set: setAiRole },
              { label: 'Best Project *', placeholder: 'e.g. Built a real-time chat app with 500+ users using React + Node', value: aiProject, set: setAiProject },
              { label: 'Work Experience (optional)', placeholder: 'e.g. Interned at a startup, built REST APIs and admin dashboards', value: aiExp, set: setAiExp },
            ].map(({ label, placeholder, value, set }) => (
              <div key={label} style={{ marginBottom: 14 }}>
                <label className="ai-field-label">{label}</label>
                <textarea
                  className="ai-field-textarea"
                  placeholder={placeholder}
                  value={value}
                  onChange={e => set(e.target.value)}
                  rows={2}
                />
              </div>
            ))}

            <div className="ai-modal-actions">
              <button className="ai-cancel-btn"   onClick={() => setShowAiDrawer(false)}>Cancel</button>
              <button
                className={`ai-generate-btn${aiLoading ? ' loading' : ''}`}
                onClick={handleGenerate}
                disabled={aiLoading}
              >
                {aiLoading
                  ? <><Loader2 size={14} style={{ animation: 'spin 0.8s linear infinite' }} /> Generating…</>
                  : <><Sparkles size={13} /> Generate Resume</>}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main content */}
      <div className="app-container">

        {/* Page Header */}
        <div className="resume-header">
          <div className="resume-header-left">
            <h1><FileText size={24} color="var(--accent)" /> Resume Builder</h1>
            <p>Build your resume section by section — then export it as a clean PDF.</p>
          </div>
          <button
            id="ai-generate-btn"
            className="resume-ai-btn"
            onClick={() => setShowAiDrawer(true)}
          >
            <Sparkles size={14} /> Generate with AI
          </button>
        </div>

        {/* Two-column layout */}
        <div className="resume-layout">

          {/* ── LEFT: Editor ── */}
          <div>
            {/* Personal Details */}
            <div className="section-card">
              <h3><User size={15} />Personal Details</h3>
              {[
                { label: 'Full Name',           key: 'name' },
                { label: 'Email',               key: 'email' },
                { label: 'Phone',               key: 'phone' },
                { label: 'GitHub URL',          key: 'github' },
                { label: 'LinkedIn URL',        key: 'linkedin' },
                { label: 'Location (City, ST)', key: 'location' },
              ].map(({ label, key }) => (
                <Field
                  key={key}
                  label={label}
                  value={profile[key]}
                  onChange={v => setProfile(p => ({ ...p, [key]: v }))}
                />
              ))}
              <label style={{ display: 'block', fontSize: 10, color: 'var(--muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8, margin: '10px 0 5px' }}>
                Summary / Objective
              </label>
              <textarea
                className="entry-input"
                style={{ resize: 'vertical', fontFamily: 'inherit', lineHeight: 1.55, width: '100%' }}
                placeholder="A 2-3 sentence career summary tailored to the role you want…"
                value={profile.summary}
                onChange={e => setProfile(p => ({ ...p, summary: e.target.value }))}
                rows={3}
              />
            </div>

            <Section
              icon={<GraduationCap size={15} />} title="Education"
              entries={education}
              labels={['Degree / Course', 'Institution · Location', 'Year Range', 'Details / GPA / Achievements']}
              onUpdate={updEdu} onAdd={addEdu} onRemove={rmEdu}
            />
            <Section
              icon={<Briefcase size={15} />} title="Experience"
              entries={experience}
              labels={['Job Title', 'Company · Location', 'Date Range', 'Achievements (one achievement per line)']}
              onUpdate={updExp} onAdd={addExp} onRemove={rmExp}
            />
            <Section
              icon={<Rocket size={15} />} title="Projects"
              entries={projects}
              labels={['Project Name', 'Tech Stack (comma-separated)', 'Date', 'Description & impact (one bullet per line)']}
              onUpdate={updProj} onAdd={addProj} onRemove={rmProj}
            />
            <SkillsEditor
              skills={profile.skills}
              onChange={s => setProfile(p => ({ ...p, skills: s }))}
            />
          </div>

          {/* ── RIGHT: Preview ── */}
          <div>
            <div className="preview-card">
              <h3>
                <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  <FileText size={15} /> Live Preview
                </span>
                <span className="ai-badge">Auto-updated</span>
              </h3>

              {/* ══ White paper resume ══ */}
              <div className="resume-preview" ref={previewRef}>

                {/* Header */}
                <div className="rp-header">
                  <div className="rp-name">{profile.name || 'YOUR NAME'}</div>
                  {contactLine && <div className="rp-contact">{contactLine}</div>}
                </div>
                <hr className="rp-hr" />

                {/* Summary */}
                {profile.summary && (
                  <>
                    <div className="rp-section-title">Summary</div>
                    <p className="rp-summary">{profile.summary}</p>
                  </>
                )}

                {/* Education */}
                {education.some(e => e.title) && (
                  <>
                    <div className="rp-section-title">Education</div>
                    {education.filter(e => e.title).map(e => (
                      <div className="rp-entry" key={e.id}>
                        <div className="rp-row">
                          <span className="rp-entry-title">{e.title}</span>
                          <span className="rp-entry-date">{e.date}</span>
                        </div>
                        {e.sub && <div className="rp-entry-sub">{e.sub}</div>}
                        {e.desc && <div className="rp-entry-desc">{e.desc}</div>}
                      </div>
                    ))}
                  </>
                )}

                {/* Experience */}
                {experience.some(e => e.title) && (
                  <>
                    <div className="rp-section-title">Experience</div>
                    {experience.filter(e => e.title).map(e => (
                      <div className="rp-entry" key={e.id}>
                        <div className="rp-row">
                          <span className="rp-entry-title">{e.title}</span>
                          <span className="rp-entry-date">{e.date}</span>
                        </div>
                        {e.sub && <div className="rp-entry-sub">{e.sub}</div>}
                        {e.desc && e.desc.split('\n').filter(Boolean).map((line, i) => (
                          <div className="rp-bullet" key={i}>• {line}</div>
                        ))}
                      </div>
                    ))}
                  </>
                )}

                {/* Projects */}
                {projects.some(e => e.title) && (
                  <>
                    <div className="rp-section-title">Projects</div>
                    {projects.filter(e => e.title).map(e => (
                      <div className="rp-entry" key={e.id}>
                        <div className="rp-row">
                          <span className="rp-entry-title">
                            {e.title}
                            {e.sub && <span className="rp-tech"> | {e.sub}</span>}
                          </span>
                          <span className="rp-entry-date">{e.date}</span>
                        </div>
                        {e.desc && e.desc.split('\n').filter(Boolean).map((line, i) => (
                          <div className="rp-bullet" key={i}>• {line}</div>
                        ))}
                      </div>
                    ))}
                  </>
                )}

                {/* Skills */}
                {profile.skills.length > 0 && (
                  <>
                    <div className="rp-section-title">Technical Skills</div>
                    <div className="rp-skills-line">
                      <strong>Skills: </strong>{profile.skills.join(', ')}
                    </div>
                  </>
                )}
              </div>
              {/* end .resume-preview */}

              <button
                id="export-pdf-btn"
                className="export-btn"
                onClick={handleExport}
                disabled={exporting}
              >
                {exporting
                  ? <><Loader2 size={14} style={{ animation: 'spin 0.8s linear infinite' }} /> Exporting…</>
                  : <><Download size={14} /> Export as PDF</>}
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
