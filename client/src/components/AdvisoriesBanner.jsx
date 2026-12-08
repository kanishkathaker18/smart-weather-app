import React from 'react';

const SEVERITY_BADGE = {
  danger: 'ALERT',
  warning: 'WATCH',
  info: 'TIP',
  good: 'CLEAR',
};

export function AdvisoriesBanner({ advisories = [], clothingTip = '' }) {
  if (!advisories.length && !clothingTip) return null;

  return (
    <section className="advisories-section">
      {clothingTip && (
        <div className="glass-card clothing-bar">
          <span className="clothing-tag">What to Wear &amp; Carry</span>
          <p className="clothing-text">{clothingTip}</p>
        </div>
      )}

      {advisories.length > 0 && (
        <div className="advisory-grid">
          {advisories.map((item) => (
            <article key={item.id} className={`glass-card advisory-card sev-${item.severity}`}>
              <div className="advisory-top">
                <span className={`advisory-pill sev-${item.severity}`}>
                  {SEVERITY_BADGE[item.severity] || 'INFO'}
                </span>
                <span className="advisory-action">{item.action}</span>
              </div>
              <h3>{item.title}</h3>
              <p>{item.detail}</p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
