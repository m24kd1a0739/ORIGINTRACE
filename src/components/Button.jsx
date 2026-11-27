import React from 'react';
import './Button.css';

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  type = 'button',
  href,
  className = '',
  iconRight = null,
  iconLeft = null,
  ...props
}) {
  const classes = `ot-btn ot-btn--${variant} ot-btn--${size} ${className}`.trim();

  if (href) {
    return (
      <a href={href} className={classes} {...props}>
        {iconLeft && <span className="ot-btn__icon">{iconLeft}</span>}
        <span>{children}</span>
        {iconRight && <span className="ot-btn__icon">{iconRight}</span>}
      </a>
    );
  }

  return (
    <button type={type} className={classes} {...props}>
      {iconLeft && <span className="ot-btn__icon">{iconLeft}</span>}
      <span>{children}</span>
      {iconRight && <span className="ot-btn__icon">{iconRight}</span>}
    </button>
  );
}
