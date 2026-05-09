"use client"

import React, { useState, useEffect, useRef } from 'react';
import Chart from 'chart.js/auto';
import { jsPDF } from 'jspdf';
import './App.css'; // Make sure to import the CSS file

const RAW_BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL?.trim();
const BACKEND_BASE_URL = RAW_BACKEND_URL?.replace(/\/+$/, '');
const BACKEND_WS_BASE_URL = BACKEND_BASE_URL?.replace(/^http/, 'ws');
const LAST_RESULT_STORAGE_KEY = 'structai:lastPrediction';
const REPORTS_STORAGE_KEY = 'structai:reports';
const HISTORY_STORAGE_KEY = 'structai:analysisHistory';

// --- REUSABLE CHART COMPONENT ---
const CanvasChart = ({ config, height = "190px" }) => {
  const chartRef = useRef(null);
  const chartInstance = useRef(null);

  useEffect(() => {
    if (chartInstance.current) {
      chartInstance.current.destroy();
    }
    if (chartRef.current) {
      chartInstance.current = new Chart(chartRef.current, config);
    }
    return () => {
      if (chartInstance.current) chartInstance.current.destroy();
    };
  }, [config]);

  return (
    <div style={{ height, width: '100%', position: 'relative' }}>
      <canvas ref={chartRef}></canvas>
    </div>
  );
};

// --- DATA CONFIGURATIONS ---
const degData = {
  labels: ['2024', '2028', '2032', '2036', '2040', '2044', '2048', '2052', '2056', '2060'],
  data: [78, 72, 65, 58, 51, 43, 36, 28, 20, 12]
};

const dashboardDegConfig = {
  type: 'line',
  data: {
    labels: degData.labels,
    datasets: [{ label: 'Health %', data: degData.data, borderColor: '#f59e0b', backgroundColor: 'rgba(245,158,11,0.1)', fill: true, tension: 0.4, pointRadius: 3, pointBackgroundColor: '#f59e0b' }]
  },
  options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { grid: { color: '#1c2a3f' }, ticks: { color: '#4a5e78', font: { size: 10 } } }, y: { grid: { color: '#1c2a3f' }, ticks: { color: '#4a5e78', font: { size: 10 } }, min: 0, max: 100 } } }
};

const dashboardCorrConfig = {
  type: 'bar',
  data: {
    labels: ['Beams', 'Columns', 'Foundation', 'Slabs', 'Joints'],
    datasets: [
      { label: 'Corrosion %', data: [18, 12, 28, 8, 35], backgroundColor: 'rgba(239,68,68,0.7)', borderRadius: 3, barThickness: 10 },
      { label: 'Moisture %', data: [42, 35, 58, 29, 62], backgroundColor: 'rgba(59,130,246,0.5)', borderRadius: 3, barThickness: 10 }
    ]
  },
  options: { responsive: true, maintainAspectRatio: false, indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { grid: { color: '#1c2a3f' }, ticks: { color: '#4a5e78', font: { size: 10 } } }, y: { grid: { color: '#1c2a3f' }, ticks: { color: '#4a5e78', font: { size: 10 } } } } }
};

const radarConfig = {
  type: 'radar',
  data: { labels: ['Dead Load', 'Live Load', 'Wind Load', 'Seismic', 'Dynamic'], datasets: [{ label: 'Load %', data: [80, 65, 45, 70, 35], borderColor: '#f59e0b', backgroundColor: 'rgba(245,158,11,0.2)', pointBackgroundColor: '#f59e0b', pointRadius: 4 }] },
  options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { r: { grid: { color: '#1c2a3f' }, angleLines: { color: '#1c2a3f' }, ticks: { color: '#4a5e78', font: { size: 9 }, backdropColor: 'transparent' }, pointLabels: { color: '#8aa0bb', font: { size: 10 } } } } }
};

const resultsDegConfig = {
  ...dashboardDegConfig,
  data: { ...dashboardDegConfig.data, datasets: [{ ...dashboardDegConfig.data.datasets[0], borderColor: '#ef4444', backgroundColor: 'rgba(239,68,68,0.1)', pointBackgroundColor: '#ef4444' }] }
};

const crackChartConfig = {
  type: 'line',
  data: { labels: ['2018', '2019', '2020', '2021', '2022', '2023', '2024'], datasets: [{ label: 'Crack (mm)', data: [0.15, 0.22, 0.30, 0.38, 0.42, 0.45, 0.48], borderColor: '#ef4444', backgroundColor: 'rgba(239,68,68,0.1)', fill: true, tension: 0.4, pointRadius: 4, pointBackgroundColor: '#ef4444' }] },
  options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { grid: { color: '#1c2a3f' }, ticks: { color: '#4a5e78', font: { size: 10 } } }, y: { grid: { color: '#1c2a3f' }, ticks: { color: '#4a5e78', font: { size: 10 } } } } }
};

// --- MAIN APPLICATION COMPONENT ---
export default function App() {
  const [activePage, setActivePage] = useState('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [analysisStep, setAnalysisStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [predictionResult, setPredictionResult] = useState(null);
  const [lastRunMeta, setLastRunMeta] = useState(null);

  const [formData, setFormData] = useState({
    building_info: { building_name: 'City Tower A', building_type: 'Commercial', construction_year: 2000, floors: 10, total_area: 5000, location: 'Downtown' },
    structural_model: { concrete_grade: '30', steel_grade: 'Fe500', crack_width: 0.2, corrosion_level: 15, reinforcement_diameter: 16 },
    environmental_model: { temperature: 28, humidity: 65, rainfall: 120, pollution_level: 'High', coastal_exposure: false },
    load_model: { dead_load: 120, live_load: 50, wind_load: 30, seismic_load: 20, vibration_load: 5 }
  });

  useEffect(() => {
    try {
      const saved = localStorage.getItem(LAST_RESULT_STORAGE_KEY);
      if (!saved) return;
      const parsed = JSON.parse(saved);
      if (!parsed?.result || !parsed?.formData) return;
      setPredictionResult(parsed.result);
      setFormData(parsed.formData);
      setLastRunMeta({
        testId: parsed.testId || 'N/A',
        generatedAt: parsed.generatedAt || new Date().toISOString()
      });
    } catch (error) {
      console.error('Failed to load last prediction from localStorage', error);
    }
  }, []);

  const createTestId = () => {
    const stamp = new Date().toISOString().replace(/[-:TZ.]/g, '').slice(0, 14);
    const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
    return `TEST-${stamp}-${suffix}`;
  };

  const handleRunAnalysis = async () => {
    if (!BACKEND_BASE_URL) {
      alert("Missing NEXT_PUBLIC_BACKEND_URL. Add it in your environment file to enable predictions.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${BACKEND_BASE_URL}/api/predict-lifespan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      const data = await res.json();
      if (data.status === 'success') {
        setPredictionResult(data.data);
        const runMeta = {
          testId: createTestId(),
          generatedAt: new Date().toISOString()
        };
        setLastRunMeta(runMeta);
        
        // Save to localStorage
        const storageData = {
          ...runMeta,
          result: data.data,
          formData
        };
        localStorage.setItem(LAST_RESULT_STORAGE_KEY, JSON.stringify(storageData));
        
        // Save to reports
        try {
          const reports = JSON.parse(localStorage.getItem(REPORTS_STORAGE_KEY) || '[]');
          reports.unshift({ ...storageData, savedAt: new Date().toISOString() });
          localStorage.setItem(REPORTS_STORAGE_KEY, JSON.stringify(reports.slice(0, 50))); // Keep last 50
        } catch (e) {
          console.error('Failed to save report', e);
        }
        
        // Save to history
        try {
          const history = JSON.parse(localStorage.getItem(HISTORY_STORAGE_KEY) || '[]');
          history.unshift({
            testId: runMeta.testId,
            buildingName: formData.building_info.building_name,
            buildingType: formData.building_info.building_type,
            generatedAt: runMeta.generatedAt,
            lifespan: data.data.estimated_lifespan_years,
            healthScore: data.data.structural_health_score,
            failureProbability: data.data.failure_probability_pct,
            riskLevel: data.data.structural_risk_level
          });
          localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history.slice(0, 100))); // Keep last 100
        } catch (e) {
          console.error('Failed to save history', e);
        }
        
        setActivePage('results');
      } else {
        alert("Error analyzing data: " + data.message);
      }
    } catch (err) {
      console.error(err);
      alert("Failed to connect to backend. Check NEXT_PUBLIC_BACKEND_URL and make sure the API server is running.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="app">
      <Sidebar
        activePage={activePage}
        setActivePage={setActivePage}
        mobileNavOpen={mobileNavOpen}
        setMobileNavOpen={setMobileNavOpen}
      />
      <div className="main">
        {activePage === 'dashboard' && <Dashboard />}
        {activePage === 'analysis' && <NewAnalysis step={analysisStep} setStep={setAnalysisStep} onRun={handleRunAnalysis} formData={formData} setFormData={setFormData} loading={loading} />}
        {activePage === 'results' && <Results result={predictionResult} formData={formData} runMeta={lastRunMeta} />}
        {activePage === 'monitoring' && <Monitoring />}
        {activePage === 'reports' && <Reports />}
        {activePage === 'history' && <History />}
      </div>
    </div>
  );
}

// --- SIDEBAR COMPONENT ---
const Sidebar = ({ activePage, setActivePage, mobileNavOpen, setMobileNavOpen }) => {
  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: <path d="M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z" /> },
    { id: 'analysis', label: 'New Analysis', icon: <><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="16" /><line x1="8" y1="12" x2="16" y2="12" /></> },
    { id: 'results', label: 'Results', icon: <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" /> },
    { id: 'monitoring', label: 'Monitoring', icon: <><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M4.22 4.22l2.12 2.12M17.66 17.66l2.12 2.12M2 12h3M19 12h3M4.22 19.78l2.12-2.12M17.66 6.34l2.12-2.12" /></> },
    { id: 'reports', label: 'Reports', icon: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /><polyline points="10 9 9 9 8 9" /></> },
    { id: 'history', label: 'History', icon: <><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></> }
  ];

  return (
    <div className={`sidebar ${mobileNavOpen ? 'open' : ''}`}>
      <div className="logo">
        <div className="logo-icon">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2"><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /></svg>
        </div>
        <div>
          <div className="logo-title">StructAI</div>
          <div className="logo-sub">PREDICTION SYSTEM</div>
        </div>
        <button
          className="mobile-nav-toggle"
          onClick={() => setMobileNavOpen(prev => !prev)}
          aria-label="Toggle navigation"
        >
          ☰
        </button>
      </div>
      <nav className="nav">
        <div className="nav-label">NAVIGATION</div>
        {navItems.map(item => (
          <button
            key={item.id}
            className={`nav-btn ${activePage === item.id ? 'active' : ''}`}
            onClick={() => {
              setActivePage(item.id);
              setMobileNavOpen(false);
            }}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">{item.icon}</svg>
            {item.label}
          </button>
        ))}
      </nav>
      <div className="status-panel">
        <div className="status-label">SYSTEM STATUS</div>
        <div className="status-row"><div className="dot on"></div><span className="status-name">AI Engine</span><span className="status-val">ONLINE</span></div>
        <div className="status-row"><div className="dot on"></div><span className="status-name">Sensors</span><span className="status-val">ONLINE</span></div>
        <div className="status-row"><div className="dot on"></div><span className="status-name">Database</span><span className="status-val">ONLINE</span></div>
      </div>
    </div>
  );
};

// --- PAGE COMPONENTS ---

const Dashboard = () => (
  <div>
    <div className="page-title">Structural Intelligence Dashboard</div>
    <div className="page-sub">Real-time structural overview · Last updated just now</div>
    <div className="grid4">
      <div className="stat-card">
        <div className="stat-top">
          <span className="stat-label">Buildings Analyzed</span>
          <div className="stat-icon" style={{ background: 'rgba(59,130,246,0.15)' }}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" strokeWidth="2"><rect x="4" y="2" width="16" height="20" rx="2" ry="2" /><line x1="9" y1="22" x2="9" y2="2" /><line x1="15" y1="2" x2="15" y2="22" /></svg></div>
        </div>
        <div className="stat-value">247</div>
        <div className="stat-sub">+12 this month</div>
      </div>
      <div className="stat-card">
        <div className="stat-top">
          <span className="stat-label">Critical Structures</span>
          <div className="stat-icon" style={{ background: 'rgba(239,68,68,0.15)' }}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" /></svg></div>
        </div>
        <div className="stat-value" style={{ color: '#ef4444' }}>18</div>
        <div className="stat-sub">7.3% of total</div>
      </div>
      <div className="stat-card">
        <div className="stat-top">
          <span className="stat-label">Avg Lifespan</span>
          <div className="stat-icon" style={{ background: 'rgba(16,185,129,0.15)' }}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg></div>
        </div>
        <div className="stat-value" style={{ color: '#10b981' }}>68y</div>
        <div className="stat-sub">Across all buildings</div>
      </div>
      <div className="stat-card">
        <div className="stat-top">
          <span className="stat-label">Active Alerts</span>
          <div className="stat-icon" style={{ background: 'rgba(245,158,11,0.15)' }}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 0 1-3.46 0" /></svg></div>
        </div>
        <div className="stat-value" style={{ color: '#f59e0b' }}>34</div>
        <div className="stat-sub">5 urgent</div>
      </div>
    </div>
    <div className="grid2">
      <div className="card">
        <div className="card-title">Structural Degradation Trend</div>
        <div className="card-sub">Predicted health score over building lifespan</div>
        <CanvasChart config={dashboardDegConfig} />
      </div>
      <div className="card">
        <div className="card-title">Corrosion Analysis by Component</div>
        <div className="card-sub">Steel corrosion % across structural elements</div>
        <CanvasChart config={dashboardCorrConfig} />
      </div>
    </div>
    <div className="card">
      <div className="card-title" style={{ marginBottom: '14px' }}>Recent Building Analyses</div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>BUILDING</th><th>TYPE</th><th>BUILT</th><th>HEALTH SCORE</th><th>RISK LEVEL</th><th>EST. LIFESPAN</th></tr>
          </thead>
          <tbody>
            <tr><td style={{ color: 'var(--text)', fontWeight: 500 }}>City Tower A</td><td>Commercial</td><td style={{ fontFamily: 'monospace' }}>1998</td><td><div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><div className="bar-track" style={{ width: '70px' }}><div className="bar-fill" style={{ width: '62%', background: '#f59e0b' }}></div></div><span style={{ fontFamily: 'monospace', fontSize: '11px' }}>62%</span></div></td><td><span className="badge" style={{ background: 'rgba(245,158,11,0.15)', color: '#f59e0b' }}>MODERATE</span></td><td style={{ fontFamily: 'monospace' }}>75 yrs</td></tr>
            <tr><td style={{ color: 'var(--text)', fontWeight: 500 }}>Harbor Bridge</td><td>Bridge</td><td style={{ fontFamily: 'monospace' }}>1985</td><td><div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><div className="bar-track" style={{ width: '70px' }}><div className="bar-fill" style={{ width: '38%', background: '#ef4444' }}></div></div><span style={{ fontFamily: 'monospace', fontSize: '11px' }}>38%</span></div></td><td><span className="badge" style={{ background: 'rgba(239,68,68,0.15)', color: '#ef4444' }}>CRITICAL</span></td><td style={{ fontFamily: 'monospace' }}>55 yrs</td></tr>
            <tr><td style={{ color: 'var(--text)', fontWeight: 500 }}>Skyline Residency</td><td>Residential</td><td style={{ fontFamily: 'monospace' }}>2005</td><td><div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><div className="bar-track" style={{ width: '70px' }}><div className="bar-fill" style={{ width: '84%', background: '#10b981' }}></div></div><span style={{ fontFamily: 'monospace', fontSize: '11px' }}>84%</span></div></td><td><span className="badge" style={{ background: 'rgba(16,185,129,0.15)', color: '#10b981' }}>SAFE</span></td><td style={{ fontFamily: 'monospace' }}>90 yrs</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
);

const NewAnalysis = ({ step, setStep, onRun, formData, setFormData, loading }) => {
  const updateInfo = (field, value) => {
    setFormData(prev => ({ ...prev, building_info: { ...prev.building_info, [field]: value } }));
  };
  const updateStruct = (field, value) => {
    setFormData(prev => ({ ...prev, structural_model: { ...prev.structural_model, [field]: value } }));
  };
  const updateEnv = (field, value) => {
    setFormData(prev => ({ ...prev, environmental_model: { ...prev.environmental_model, [field]: value } }));
  };
  const updateLoad = (field, value) => {
    setFormData(prev => ({ ...prev, load_model: { ...prev.load_model, [field]: value } }));
  };

  return (
    <div>
      <div className="page-title">New Building Analysis</div>
      <div className="page-sub">Enter structural parameters for AI-powered lifespan prediction</div>
      <div className="step-tabs">
        <button className={`step-tab ${step === 0 ? 'active' : ''}`} onClick={() => setStep(0)}><small>Step 1</small>General Info</button>
        <button className={`step-tab ${step === 1 ? 'active' : ''}`} onClick={() => setStep(1)}><small>Step 2</small>Structural</button>
        <button className={`step-tab ${step === 2 ? 'active' : ''}`} onClick={() => setStep(2)}><small>Step 3</small>Environmental</button>
        <button className={`step-tab ${step === 3 ? 'active' : ''}`} onClick={() => setStep(3)}><small>Step 4</small>Load Analysis</button>
      </div>

      {step === 0 && (
        <div className="card">
          <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text)', marginBottom: '16px', paddingBottom: '12px', borderBottom: '1px solid var(--border)' }}>General Building Information</div>
          <div className="two-col-grid">
            <div className="form-row" style={{ gridColumn: '1/-1' }}><label className="form-label">BUILDING NAME</label><input className="form-input" value={formData.building_info.building_name} onChange={e => updateInfo('building_name', e.target.value)} placeholder="e.g. City Tower A" /></div>
            <div className="form-row"><label className="form-label">BUILDING TYPE</label><select className="form-input" value={formData.building_info.building_type} onChange={e => updateInfo('building_type', e.target.value)}><option>Residential</option><option>Commercial</option><option>Industrial</option></select></div>
            <div className="form-row"><label className="form-label">CONSTRUCTION YEAR</label><input type="number" className="form-input" value={formData.building_info.construction_year} onChange={e => updateInfo('construction_year', e.target.value === '' ? '' : parseInt(e.target.value))} /></div>
            <div className="form-row"><label className="form-label">NUMBER OF FLOORS</label><input type="number" className="form-input" value={formData.building_info.floors} onChange={e => updateInfo('floors', e.target.value === '' ? '' : parseInt(e.target.value))} /></div>
            <div className="form-row"><label className="form-label">TOTAL AREA (sq m)</label><input type="number" className="form-input" value={formData.building_info.total_area} onChange={e => updateInfo('total_area', e.target.value === '' ? '' : parseFloat(e.target.value))} /></div>
          </div>
          <div className="action-row end">
            <button className="btn-primary" onClick={() => setStep(1)}>Continue →</button>
          </div>
        </div>
      )}

      {step === 1 && (
        <div className="card">
          <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text)', marginBottom: '16px', paddingBottom: '12px', borderBottom: '1px solid var(--border)' }}>Structural Parameters</div>
          <div className="section-head" style={{ color: 'var(--amber)' }}>▸ CONCRETE & STEEL</div>
          <div className="two-col-grid" style={{ marginBottom: '20px' }}>
            <div className="form-row"><label className="form-label">CONCRETE GRADE</label><input type="text" className="form-input" value={formData.structural_model.concrete_grade} onChange={e => updateStruct('concrete_grade', e.target.value)} /></div>
            <div className="form-row"><label className="form-label">CRACK WIDTH (mm)</label><input type="number" className="form-input" step="0.01" value={formData.structural_model.crack_width} onChange={e => updateStruct('crack_width', e.target.value === '' ? '' : parseFloat(e.target.value))} /></div>
            <div className="form-row"><label className="form-label">CORROSION LEVEL (%)</label><input type="number" className="form-input" step="0.1" value={formData.structural_model.corrosion_level} onChange={e => updateStruct('corrosion_level', e.target.value === '' ? '' : parseFloat(e.target.value))} /></div>
            <div className="form-row"><label className="form-label">STEEL GRADE</label><input type="text" className="form-input" value={formData.structural_model.steel_grade} onChange={e => updateStruct('steel_grade', e.target.value)} /></div>
          </div>
          <div className="action-row">
            <button className="btn-secondary" onClick={() => setStep(0)}>← Back</button>
            <button className="btn-primary" onClick={() => setStep(2)}>Continue →</button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="card">
          <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text)', marginBottom: '16px', paddingBottom: '12px', borderBottom: '1px solid var(--border)' }}>Environmental Parameters</div>
          <div className="two-col-grid" style={{ marginBottom: '22px' }}>
            <div className="form-row"><label className="form-label" style={{ color: '#ef4444' }}>AVG TEMPERATURE (°C)</label><input type="number" className="form-input" value={formData.environmental_model.temperature} onChange={e => updateEnv('temperature', e.target.value === '' ? '' : parseFloat(e.target.value))} /></div>
            <div className="form-row"><label className="form-label" style={{ color: '#3b82f6' }}>HUMIDITY (%)</label><input type="number" className="form-input" value={formData.environmental_model.humidity} onChange={e => updateEnv('humidity', e.target.value === '' ? '' : parseFloat(e.target.value))} /></div>
            <div className="form-row"><label className="form-label">COASTAL EXPOSURE</label><select className="form-input" value={formData.environmental_model.coastal_exposure} onChange={e => updateEnv('coastal_exposure', e.target.value === 'true')}><option value="false">No</option><option value="true">Yes</option></select></div>
          </div>
          <div className="action-row">
            <button className="btn-secondary" onClick={() => setStep(1)}>← Back</button>
            <button className="btn-primary" onClick={() => setStep(3)}>Continue →</button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="card">
          <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text)', marginBottom: '16px', paddingBottom: '12px', borderBottom: '1px solid var(--border)' }}>Load Parameters</div>
          <div className="two-col-grid" style={{ marginBottom: '20px' }}>
            <div className="form-row"><label className="form-label">DEAD LOAD (kN)</label><input type="number" className="form-input" value={formData.load_model.dead_load} onChange={e => updateLoad('dead_load', e.target.value === '' ? '' : parseFloat(e.target.value))} /></div>
            <div className="form-row"><label className="form-label">LIVE LOAD (kN)</label><input type="number" className="form-input" value={formData.load_model.live_load} onChange={e => updateLoad('live_load', e.target.value === '' ? '' : parseFloat(e.target.value))} /></div>
            <div className="form-row"><label className="form-label">WIND LOAD (kN)</label><input type="number" className="form-input" value={formData.load_model.wind_load} onChange={e => updateLoad('wind_load', e.target.value === '' ? '' : parseFloat(e.target.value))} /></div>
            <div className="form-row"><label className="form-label">SEISMIC LOAD (kN)</label><input type="number" className="form-input" value={formData.load_model.seismic_load} onChange={e => updateLoad('seismic_load', e.target.value === '' ? '' : parseFloat(e.target.value))} /></div>
          </div>
          <div style={{ textAlign: 'center', marginBottom: '8px' }}>
            <div style={{ fontSize: '11px', color: 'var(--muted)', marginBottom: '10px' }}>Load Distribution Preview</div>
            <CanvasChart config={{ ...radarConfig, data: { ...radarConfig.data, datasets: [{ ...radarConfig.data.datasets[0], data: [formData.load_model.dead_load, formData.load_model.live_load, formData.load_model.wind_load, formData.load_model.seismic_load, formData.load_model.vibration_load] }] } }} height="200px" />
          </div>
          <div className="action-row">
            <button className="btn-secondary" onClick={() => setStep(2)}>← Back</button>
            <button className="btn-primary" onClick={onRun} disabled={loading}>{loading ? '⚡ ANALYZING...' : '⚡ RUN AI PREDICTION'}</button>
          </div>
        </div>
      )}
    </div>
  );
};

const Results = ({ result, formData, runMeta }) => {
  if (!result) return <div style={{ padding: '24px', color: 'var(--muted)' }}>No prediction data available. Please run an analysis first.</div>;

  const currentYear = new Date().getFullYear();
  const builtYear = formData.building_info.construction_year;
  const lifespan = result.estimated_lifespan_years || 0;
  const remainingLife = Math.max(0, lifespan - (currentYear - builtYear));
  const remainingLifeDisplay = remainingLife.toFixed(2);
  const dynamicDegConfig = {
    ...resultsDegConfig,
    data: {
      labels: result.lifespan_graph?.years?.map(String) || [],
      datasets: [{
        ...resultsDegConfig.data.datasets[0],
        data: result.lifespan_graph?.health_score || [],
      }]
    }
  };

  const dynamicRadarConfig = {
    ...radarConfig,
    data: {
      ...radarConfig.data,
      datasets: [{
        ...radarConfig.data.datasets[0],
        data: [formData.load_model.dead_load, formData.load_model.live_load, formData.load_model.wind_load, formData.load_model.seismic_load, formData.load_model.vibration_load]
      }]
    }
  };

  const exportPdf = () => {
    const doc = new jsPDF();
    const testId = runMeta?.testId || 'N/A';
    const generatedAt = runMeta?.generatedAt ? new Date(runMeta.generatedAt).toLocaleString() : new Date().toLocaleString();

    let y = 16;
    const ensurePage = (extra = 8) => {
      if (y + extra > 280) {
        doc.addPage();
        y = 16;
      }
    };
    const addTitle = (text) => {
      ensurePage(10);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.text(text, 14, y);
      y += 8;
    };
    const addLine = (label, value) => {
      ensurePage(8);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.text(`${label}:`, 14, y);
      doc.setFont('helvetica', 'normal');
      const wrapped = doc.splitTextToSize(String(value ?? 'N/A'), 130);
      doc.text(wrapped, 64, y);
      y += Math.max(6, wrapped.length * 5);
    };
    const addTable = (title, rows) => {
      addTitle(title);

      const tableX = 14;
      const keyColW = 72;
      const valueColW = 112;
      const rowPaddingY = 3;

      const drawHeader = () => {
        ensurePage(16);
        doc.setFillColor(245, 245, 245);
        doc.rect(tableX, y, keyColW + valueColW, 8, 'F');
        doc.rect(tableX, y, keyColW, 8);
        doc.rect(tableX + keyColW, y, valueColW, 8);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.text('Field', tableX + 2, y + 5.5);
        doc.text('Value', tableX + keyColW + 2, y + 5.5);
        y += 8;
      };

      drawHeader();
      rows.forEach(([field, value]) => {
        const valueText = String(value ?? 'N/A');
        const wrappedValue = doc.splitTextToSize(valueText, valueColW - 4);
        const lineCount = Math.max(1, wrappedValue.length);
        const rowHeight = Math.max(8, lineCount * 5 + rowPaddingY);

        ensurePage(rowHeight + 2);
        if (y + rowHeight > 280) {
          doc.addPage();
          y = 16;
          drawHeader();
        }

        doc.rect(tableX, y, keyColW, rowHeight);
        doc.rect(tableX + keyColW, y, valueColW, rowHeight);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        const wrappedField = doc.splitTextToSize(field, keyColW - 4);
        doc.text(wrappedField, tableX + 2, y + 5);

        doc.setFont('helvetica', 'normal');
        doc.text(wrappedValue, tableX + keyColW + 2, y + 5);
        y += rowHeight;
      });

      y += 6;
    };

    addTitle('StructAI Detailed Building Assessment Report');
    addLine('Test ID', testId);
    addLine('Building Name', formData.building_info.building_name);
    addLine('Building Type', formData.building_info.building_type);
    addLine('Report Generated', generatedAt);

    addTable('Input Summary', [
      ['Construction Year', formData.building_info.construction_year],
      ['Floors', formData.building_info.floors],
      ['Total Area (sq m)', formData.building_info.total_area],
      ['Concrete Grade', formData.structural_model.concrete_grade],
      ['Steel Grade', formData.structural_model.steel_grade],
      ['Crack Width (mm)', formData.structural_model.crack_width],
      ['Corrosion Level (%)', formData.structural_model.corrosion_level],
      ['Temperature (C)', formData.environmental_model.temperature],
      ['Humidity (%)', formData.environmental_model.humidity],
      ['Coastal Exposure', formData.environmental_model.coastal_exposure ? 'Yes' : 'No'],
      ['Dead Load (kN)', formData.load_model.dead_load],
      ['Live Load (kN)', formData.load_model.live_load],
      ['Wind Load (kN)', formData.load_model.wind_load],
      ['Seismic Load (kN)', formData.load_model.seismic_load],
      ['Vibration Load (kN)', formData.load_model.vibration_load]
    ]);

    addTitle('Processing Logic');
    addLine('Step 1', 'Structural indicators are combined to estimate baseline health and degradation velocity.');
    addLine('Step 2', 'Environmental and load factors are weighted against the structural context.');
    addLine('Step 3', 'AI-assisted risk reasoning generates risk classification and maintenance recommendations.');
    addLine('Step 4', 'Final outputs include lifespan estimate, failure probability, and trend projections.');

    addTable('Output Summary', [
      ['Estimated Lifespan (years)', result.estimated_lifespan_years],
      ['Remaining Useful Life (years)', remainingLifeDisplay],
      ['Failure Probability (%)', result.failure_probability_pct],
      ['Structural Health Score', result.structural_health_score],
      ['Risk Level', result.structural_risk_level],
      ['Maintenance Priority', result.maintenance_priority],
      ['Corrosion Severity', result.corrosion_severity],
      ['Crack Growth Trend', result.crack_growth_trend],
      ['Predicted Timeline (years)', (result.lifespan_graph?.years || []).join(', ')],
      ['Predicted Health Scores', (result.lifespan_graph?.health_score || []).join(', ')]
    ]);

    addTitle('Recommendations');
    if (result.recommendations?.length) {
      result.recommendations.forEach((rec, index) => addLine(`R${index + 1}`, rec));
    } else {
      addLine('R1', 'No recommendations returned by model.');
    }

    const safeName = String(formData.building_info.building_name || 'building').replace(/[^a-zA-Z0-9-_]/g, '_');
    doc.save(`structai-report-${safeName}-${testId}.pdf`);
  };

  return (
    <div>
      <div className="results-header">
        <div>
          <div className="page-title">Prediction Results</div>
          <div className="page-sub">{formData.building_info.building_name} · {formData.building_info.building_type} · Built {builtYear} · AI Analysis Complete</div>
        </div>
        <button className="btn-secondary export-btn" onClick={exportPdf}>Download Detailed PDF</button>
      </div>

      {result.recommendations && result.recommendations.length > 0 && (
        <div style={{ marginBottom: '20px' }}>
          <div className="card-title">AI Recommendations</div>
          <ul style={{ fontSize: '12px', color: 'var(--light)', paddingLeft: '20px', marginTop: '8px', lineHeight: '1.6' }}>
            {result.recommendations.map((rec, i) => <li key={i}>{rec}</li>)}
          </ul>
        </div>
      )}

      <div className="grid3" style={{ marginBottom: '16px' }}>
        <div className="metric-big" style={{ borderTop: '3px solid #10b981' }}>
          <div className="metric-lbl">ESTIMATED LIFESPAN</div>
          <div className="metric-num" style={{ color: '#10b981' }}>{lifespan} Years</div>
          <div className="metric-sub">From construction date ({builtYear})</div>
        </div>
        <div className="metric-big" style={{ borderTop: '3px solid #f59e0b' }}>
          <div className="metric-lbl">REMAINING USEFUL LIFE</div>
          <div className="metric-num" style={{ color: '#f59e0b' }}>{remainingLifeDisplay} Years</div>
          <div className="metric-sub">From today · Est. end {currentYear + remainingLife}</div>
        </div>
        <div className="metric-big" style={{ borderTop: '3px solid #ef4444' }}>
          <div className="metric-lbl">FAILURE PROBABILITY</div>
          <div className="metric-num" style={{ color: '#ef4444' }}>{result.failure_probability_pct}%</div>
          <div className="metric-sub">Within next 10 years</div>
        </div>
      </div>
      <div className="grid2">
        <div className="card">
          <div className="card-title">Predicted Degradation Curve</div>
          <div className="card-sub">Structural health % over remaining lifespan</div>
          <CanvasChart config={dynamicDegConfig} height="170px" />
        </div>
        <div className="card">
          <div className="card-title">Load Distribution Radar</div>
          <div className="card-sub">Structural load stress analysis</div>
          <CanvasChart config={dynamicRadarConfig} height="170px" />
        </div>
      </div>
    </div>
  );
};

const Monitoring = () => {
  const [sensors, setSensors] = useState({
    crack: { val: 0.48, thresh: 0.50, unit: 'mm', label: 'CRACK WIDTH', color: '#f59e0b', status: 'WARNING' },
    vib: { val: 2.4, thresh: 5.0, unit: 'mm/s', label: 'VIBRATION', color: '#10b981', status: 'NORMAL' },
    moist: { val: 34, thresh: 60, unit: '%', label: 'MOISTURE', color: '#10b981', status: 'NORMAL' },
    corr: { val: 18, thresh: 20, unit: '%', label: 'CORROSION', color: '#f59e0b', status: 'WARNING' },
    temp: { val: 28, thresh: 40, unit: '°C', label: 'TEMPERATURE', color: '#10b981', status: 'NORMAL' },
    tilt: { val: 0.02, thresh: 0.10, unit: '°', label: 'TILT ANGLE', color: '#10b981', status: 'NORMAL' },
  });

  const [wsStatus, setWsStatus] = useState(BACKEND_WS_BASE_URL ? 'CONNECTING' : 'OFFLINE');
  const [alerts, setAlerts] = useState([
    { time: '14:32:08', type: 'WARN', source: 'Crack Sensor', message: 'Crack width approaching threshold' },
    { time: '13:15:22', type: 'INFO', source: 'Vibration Sensor', message: 'Abnormal vibration pattern' }
  ]);

  useEffect(() => {
    let ws;
    if (!BACKEND_WS_BASE_URL) {
      console.warn("Missing NEXT_PUBLIC_BACKEND_URL. Live monitoring websocket is disabled.");
      return () => {};
    }

    try {
      ws = new WebSocket(`${BACKEND_WS_BASE_URL}/api/live-monitoring`);

      ws.onopen = () => setWsStatus('LIVE');

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.alert) {
            setAlerts(prev => [
              { time: new Date().toLocaleTimeString(), type: data.alert.severity === 'Critical' ? 'CRIT' : 'WARN', source: data.alert.type, message: 'Threshold exceeded' },
              ...prev
            ].slice(0, 5));
          }
        } catch (e) {
          console.error("WS Parse error", e);
        }
      };

      ws.onclose = () => setWsStatus('OFFLINE');
    } catch (e) {
      console.error("WS connect error", e);
    }

    const interval = setInterval(() => {
      setSensors(prev => {
        const next = { ...prev };
        Object.keys(next).forEach(key => {
          const item = next[key];
          const fluctuation = (Math.random() - 0.5) * item.val * 0.04;
          const newVal = Number((item.val + fluctuation).toFixed(key === 'moist' || key === 'corr' || key === 'temp' ? 0 : 2));
          next[key] = { ...item, val: newVal };
        });

        // Push to WS if open
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({
            crack_sensor: next.crack.val,
            vibration_sensor: next.vib.val,
            tilt_sensor: next.tilt.val,
            moisture_sensor: next.moist.val,
            corrosion_sensor: next.corr.val
          }));
        }

        return next;
      });
    }, 2000);

    return () => {
      clearInterval(interval);
      if (ws) ws.close();
    };
  }, []);

  return (
    <div>
      <div className="monitoring-head">
        <div>
          <div className="page-title">Real-Time Monitoring</div>
          <div className="page-sub">City Tower A · Live sensor feed · Auto-refreshing</div>
        </div>
        <div className="ws-status">
          <div className="ws-dot" style={{ background: wsStatus === 'LIVE' ? '#10b981' : '#ef4444', boxShadow: `0 0 8px ${wsStatus === 'LIVE' ? '#10b981' : '#ef4444'}`, animation: wsStatus === 'LIVE' ? 'pulse 2s infinite' : 'none' }}></div>
          <span style={{ color: wsStatus === 'LIVE' ? '#10b981' : '#ef4444' }}>{wsStatus}</span>
        </div>
      </div>
      <div className="grid3">
        {Object.entries(sensors).map(([key, s]) => {
          const percent = Math.min(100, Math.round((s.val / s.thresh) * 100));
          return (
            <div key={key} className="sensor-card" style={{ borderTopColor: s.color }}>
              <div className="sensor-head">
                <div style={{ fontSize: '10px', color: 'var(--muted)', letterSpacing: '1px' }}>{s.label}</div>
                <span className="badge" style={{ background: `${s.color}26`, color: s.color }}>{s.status}</span>
              </div>
              <div className="live-val" style={{ color: s.color }}>
                {s.val} <span style={{ fontSize: '13px', fontWeight: 400, color: 'var(--muted)' }}>{s.unit}</span>
              </div>
              <div style={{ margin: '10px 0' }}>
                <div className="bar-track">
                  <div className="bar-fill" style={{ width: `${percent}%`, background: s.color, transition: 'width 0.5s' }}></div>
                </div>
              </div>
              <div style={{ fontSize: '10px', color: 'var(--muted)' }}>Threshold: {s.thresh} {s.unit}</div>
            </div>
          );
        })}
      </div>
      <div className="grid2">
        <div className="card">
          <div className="card-title">Crack Propagation History</div>
          <div className="card-sub">Crack width growth trend and projection</div>
          <CanvasChart config={crackChartConfig} height="180px" />
        </div>
        <div className="card">
          <div className="card-title" style={{ marginBottom: '14px' }}>Active Alert Log</div>
          {alerts.map((a, i) => (
            <div key={i} className="alert-row">
              <span className="alert-time">{a.time}</span>
              <span className="badge" style={{ background: a.type === 'CRIT' || a.type === 'WARN' ? 'rgba(245,158,11,0.15)' : 'rgba(59,130,246,0.15)', color: a.type === 'CRIT' || a.type === 'WARN' ? '#f59e0b' : '#3b82f6', flexShrink: 0 }}>{a.type}</span>
              <div>
                <div className="alert-src">{a.source}</div>
                <div className="alert-msg">{a.message}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

const Reports = () => {
  const [reports, setReports] = React.useState([]);

  React.useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(REPORTS_STORAGE_KEY) || '[]');
      setReports(stored);
    } catch (e) {
      console.error('Failed to load reports', e);
    }
  }, []);

  const exportReportPdf = (report) => {
    const doc = new jsPDF();
    const testId = report.testId || 'N/A';
    const result = report.result;
    const formData = report.formData;

    let y = 16;
    const ensurePage = (extra = 8) => {
      if (y + extra > 280) {
        doc.addPage();
        y = 16;
      }
    };
    const addTitle = (text) => {
      ensurePage(10);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.text(text, 14, y);
      y += 8;
    };
    const addLine = (label, value) => {
      ensurePage(8);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.text(`${label}:`, 14, y);
      doc.setFont('helvetica', 'normal');
      const wrapped = doc.splitTextToSize(String(value ?? 'N/A'), 130);
      doc.text(wrapped, 64, y);
      y += Math.max(6, wrapped.length * 5);
    };

    addTitle('StructAI Building Assessment Report');
    addLine('Test ID', testId);
    addLine('Building Name', formData.building_info.building_name);
    addLine('Building Type', formData.building_info.building_type);
    addLine('Report Generated', new Date(report.generatedAt).toLocaleString());

    addTitle('Results Summary');
    addLine('Estimated Lifespan', `${result.estimated_lifespan_years} years`);
    addLine('Structural Health Score', result.structural_health_score);
    addLine('Failure Probability', `${result.failure_probability_pct}%`);
    addLine('Risk Level', result.structural_risk_level);
    addLine('Maintenance Priority', result.maintenance_priority);
    addLine('Corrosion Severity', result.corrosion_severity);
    addLine('Crack Growth Trend', result.crack_growth_trend);

    if (result.recommendations?.length) {
      addTitle('Recommendations');
      result.recommendations.forEach((rec, index) => addLine(`R${index + 1}`, rec));
    }

    const safeName = String(formData.building_info.building_name || 'building').replace(/[^a-zA-Z0-9-_]/g, '_');
    doc.save(`structai-report-${safeName}-${testId}.pdf`);
  };

  const deleteReport = (index) => {
    const updated = reports.filter((_, i) => i !== index);
    setReports(updated);
    localStorage.setItem(REPORTS_STORAGE_KEY, JSON.stringify(updated));
  };

  const clearAllReports = () => {
    if (confirm('Clear all saved reports? This cannot be undone.')) {
      setReports([]);
      localStorage.setItem(REPORTS_STORAGE_KEY, JSON.stringify([]));
    }
  };

  return (
    <div style={{ padding: '20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <div>
          <div className="page-title">Saved Reports</div>
          <div className="page-sub">Previously generated analysis reports ({reports.length} total)</div>
        </div>
        {reports.length > 0 && <button className="btn-secondary" onClick={clearAllReports} style={{ background: '#ef4444', color: 'white' }}>Clear All</button>}
      </div>

      {reports.length === 0 ? (
        <div className="placeholder">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="var(--muted)" strokeWidth="1.5">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
          </svg>
          <div style={{ fontSize: '16px', color: 'var(--muted)' }}>No Reports</div>
          <div style={{ fontSize: '12px', color: 'var(--muted)' }}>Complete an analysis to generate and save reports</div>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '16px' }}>
          {reports.map((report, index) => (
            <div key={index} className="card" style={{ display: 'flex', flexDirection: 'column' }}>
              <div className="card-title" style={{ fontSize: '13px', marginBottom: '8px' }}>{report.formData.building_info.building_name}</div>
              <div className="card-sub" style={{ fontSize: '11px', marginBottom: '12px' }}>{report.formData.building_info.building_type}</div>
              <div style={{ fontSize: '12px', color: 'var(--muted)', marginBottom: '12px' }}>
                <div>Health: <strong>{report.result.structural_health_score}</strong></div>
                <div>Lifespan: <strong>{report.result.estimated_lifespan_years} years</strong></div>
                <div>Risk: <strong>{report.result.structural_risk_level}</strong></div>
                <div style={{ fontSize: '10px', marginTop: '8px', color: 'var(--muted)' }}>{new Date(report.generatedAt).toLocaleString()}</div>
              </div>
              <div style={{ display: 'flex', gap: '8px', marginTop: 'auto' }}>
                <button className="btn-secondary" onClick={() => exportReportPdf(report)} style={{ flex: 1, fontSize: '12px' }}>Download PDF</button>
                <button className="btn-secondary" onClick={() => deleteReport(index)} style={{ flex: 1, fontSize: '12px', background: '#ef4444', color: 'white' }}>Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const History = () => {
  const [history, setHistory] = React.useState([]);
  const [selectedIndices, setSelectedIndices] = React.useState([]);

  React.useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(HISTORY_STORAGE_KEY) || '[]');
      setHistory(stored);
    } catch (e) {
      console.error('Failed to load history', e);
    }
  }, []);

  const deleteHistoryItem = (index) => {
    const updated = history.filter((_, i) => i !== index);
    setHistory(updated);
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(updated));
    setSelectedIndices(selectedIndices.filter(i => i !== index));
  };

  const clearAllHistory = () => {
    if (confirm('Clear all analysis history? This cannot be undone.')) {
      setHistory([]);
      setSelectedIndices([]);
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify([]));
    }
  };

  const toggleSelection = (index) => {
    if (selectedIndices.includes(index)) {
      setSelectedIndices(selectedIndices.filter(i => i !== index));
    } else {
      setSelectedIndices([...selectedIndices, index]);
    }
  };

  return (
    <div style={{ padding: '20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <div>
          <div className="page-title">Analysis History</div>
          <div className="page-sub">Previous building assessments ({history.length} total)</div>
        </div>
        {history.length > 0 && <button className="btn-secondary" onClick={clearAllHistory} style={{ background: '#ef4444', color: 'white' }}>Clear All</button>}
      </div>

      {history.length === 0 ? (
        <div className="placeholder">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="var(--muted)" strokeWidth="1.5">
            <circle cx="12" cy="12" r="10" />
            <polyline points="12 6 12 12 16 14" />
          </svg>
          <div style={{ fontSize: '16px', color: 'var(--muted)' }}>No History</div>
          <div style={{ fontSize: '12px', color: 'var(--muted)' }}>Analysis history will appear here</div>
        </div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid var(--border)' }}>
                <th style={{ padding: '12px', textAlign: 'left', color: 'var(--muted)' }}>Building</th>
                <th style={{ padding: '12px', textAlign: 'left', color: 'var(--muted)' }}>Type</th>
                <th style={{ padding: '12px', textAlign: 'center', color: 'var(--muted)' }}>Health</th>
                <th style={{ padding: '12px', textAlign: 'center', color: 'var(--muted)' }}>Lifespan</th>
                <th style={{ padding: '12px', textAlign: 'center', color: 'var(--muted)' }}>Failure %</th>
                <th style={{ padding: '12px', textAlign: 'left', color: 'var(--muted)' }}>Risk Level</th>
                <th style={{ padding: '12px', textAlign: 'left', color: 'var(--muted)' }}>Date</th>
                <th style={{ padding: '12px', textAlign: 'center', color: 'var(--muted)' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {history.map((item, index) => (
                <tr key={index} style={{ borderBottom: '1px solid var(--border)' }}>
                  <td style={{ padding: '12px' }}>{item.buildingName}</td>
                  <td style={{ padding: '12px' }}>{item.buildingType}</td>
                  <td style={{ padding: '12px', textAlign: 'center', color: item.healthScore >= 80 ? '#10b981' : item.healthScore >= 60 ? '#f59e0b' : '#ef4444' }}>{item.healthScore}</td>
                  <td style={{ padding: '12px', textAlign: 'center' }}>{item.lifespan} yrs</td>
                  <td style={{ padding: '12px', textAlign: 'center' }}>{item.failureProbability}%</td>
                  <td style={{ padding: '12px' }}>
                    <span style={{ background: item.riskLevel === 'Safe' ? 'rgba(16,185,129,0.15)' : item.riskLevel === 'Moderate' ? 'rgba(245,158,11,0.15)' : item.riskLevel === 'Risky' ? 'rgba(59,130,246,0.15)' : 'rgba(239,68,68,0.15)', color: item.riskLevel === 'Safe' ? '#10b981' : item.riskLevel === 'Moderate' ? '#f59e0b' : item.riskLevel === 'Risky' ? '#3b82f6' : '#ef4444', padding: '4px 8px', borderRadius: '4px', fontSize: '10px' }}>
                      {item.riskLevel}
                    </span>
                  </td>
                  <td style={{ padding: '12px', fontSize: '11px', color: 'var(--muted)' }}>{new Date(item.generatedAt).toLocaleDateString()}</td>
                  <td style={{ padding: '12px', textAlign: 'center' }}>
                    <button className="btn-secondary" onClick={() => deleteHistoryItem(index)} style={{ fontSize: '11px', background: '#ef4444', color: 'white', padding: '4px 8px' }}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

const Placeholder = ({ title, sub, icon }) => (
  <div className="placeholder">
    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="var(--muted)" strokeWidth="1.5">
      {icon === 'reports' ? <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /></> : <><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></>}
    </svg>
    <div style={{ fontSize: '16px', color: 'var(--muted)' }}>{title}</div>
    <div style={{ fontSize: '12px', color: 'var(--muted)' }}>{sub}</div>
  </div>
);