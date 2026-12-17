export default function Card({ children, className = "", ...rest }) {
  return (
    <div
      className={`bg-white rounded-lg border border-line-subtle shadow-card ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}