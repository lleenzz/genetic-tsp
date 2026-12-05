import React from "react";
import "./Button.scss";

const Button = ({ text, icon, variant = "", onClick, disabled = false, className = "", ariaLabel }) => {
  return (
    <button type="button" className={`btn ${variant} ${className}`} onClick={onClick} disabled={disabled} aria-label={ariaLabel}>
      {icon && <span className="btn__icon">{icon}</span>}
      <span>{text}</span>
    </button>
  );
};

export default Button;
