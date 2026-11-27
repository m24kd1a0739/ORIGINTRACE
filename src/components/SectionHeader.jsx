import React from 'react';
import './SectionHeader.css';

export function SectionHeader({
  eyebrow,
  title,
  description,
  align = 'center',
  theme = 'light',
}) {
  return (
    <div className={`ot-sec-header ot-sec-header--${align} ot-sec-header--${theme}`}>
      {eyebrow && (
        <span className="ot-sec-header__eyebrow">
          <span className="ot-sec-header__dot" aria-hidden="true" />
          {eyebrow}
        </span>
      )}
      <h2 className="ot-sec-header__title">{title}</h2>
      {description && <p className="ot-sec-header__desc">{description}</p>}
    </div>
  );
}
